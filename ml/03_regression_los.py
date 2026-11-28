from __future__ import annotations

import argparse
import json
import logging
import pathlib
import sys
from typing import Any

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, OrdinalEncoder

from common import (
    GOLD,
    RANDOM_SEED,
    REPORTS,
    clean_beneficiary,
    clean_inpatient,
    configure_logging,
    load_length_of_stay,
    load_raw,
    validate_dataframe,
    write_csv,
    write_json,
)

LOGGER = configure_logging("ml.regression")

MEDICARE_NUM_COLS = [
    "reimbursed",
    "deductible",
    "age",
    "n_chronic",
    "gender_male",
    "is_deceased",
]
MEDICARE_CAT_COLS = ["DiagnosisGroupCode", "ClmAdmitDiagnosisCode"]
MS_CAT_COLS = ["gender", "facid"]


def compute_regression_metrics(
    y_true: pd.Series | np.ndarray, y_pred: np.ndarray
) -> dict[str, float]:
    """Compute MAE, RMSE, and R-squared for length-of-stay predictions."""
    return {
        "mae_days": round(float(mean_absolute_error(y_true, y_pred)), 3),
        "rmse_days": round(float(root_mean_squared_error(y_true, y_pred)), 3),
        "r2": round(float(r2_score(y_true, y_pred)), 4),
    }


def prepare_medicare_los_frame(
    raw_dir: pathlib.Path | None = None,
) -> tuple[pd.DataFrame, pd.Series, pd.DataFrame]:
    """Build the Medicare inpatient LOS feature matrix, target, and metadata."""
    tables = load_raw("Train", raw_dir=raw_dir)
    inp = clean_inpatient(tables["inp"])
    bene = clean_beneficiary(tables["bene"])

    merged = inp.dropna(subset=["los_days", "reimbursed"]).merge(
        bene[["BeneID", "age", "n_chronic", "gender_male", "is_deceased"]],
        on="BeneID",
        how="left",
    )
    validate_dataframe(
        merged, [*MEDICARE_NUM_COLS, *MEDICARE_CAT_COLS, "los_days"], "medicare_los"
    )
    for col in MEDICARE_CAT_COLS:
        merged[col] = merged[col].fillna("MISSING").astype(str)

    X = merged[[*MEDICARE_NUM_COLS, *MEDICARE_CAT_COLS]].copy()
    y = merged["los_days"].astype(float)
    meta = merged[["ClaimID", "Provider", "AdmissionDt"]].copy()
    return X, y, meta


def build_medicare_pipeline(random_state: int = RANDOM_SEED) -> Pipeline:
    """Create a leakage-free preprocessing and HGBR pipeline for Medicare LOS."""
    preprocessor = ColumnTransformer(
        transformers=[
            (
                "num",
                SimpleImputer(strategy="constant", fill_value=-1.0),
                MEDICARE_NUM_COLS,
            ),
            (
                "cat",
                OrdinalEncoder(
                    handle_unknown="use_encoded_value",
                    unknown_value=-1,
                    encoded_missing_value=-1,
                ),
                MEDICARE_CAT_COLS,
            ),
        ]
    )
    return Pipeline(
        [
            ("pre", preprocessor),
            (
                "reg",
                HistGradientBoostingRegressor(
                    max_iter=300, learning_rate=0.06, random_state=random_state
                ),
            ),
        ]
    )


def run_medicare_los(
    raw_dir: pathlib.Path | None = None,
    gold_dir: pathlib.Path | None = None,
    random_state: int = RANDOM_SEED,
) -> dict[str, Any]:
    """Train and evaluate the Medicare inpatient length-of-stay model."""
    gold = gold_dir if gold_dir is not None else GOLD
    X, y, meta = prepare_medicare_los_frame(raw_dir=raw_dir)

    X_tr, X_tmp, y_tr, y_tmp = train_test_split(
        X, y, test_size=0.30, random_state=random_state
    )
    X_val, X_te, y_val, y_te = train_test_split(
        X_tmp, y_tmp, test_size=0.50, random_state=random_state
    )

    LOGGER.info(
        "Fitting Medicare HistGradientBoostingRegressor on %d claims", len(X_tr)
    )
    model = build_medicare_pipeline(random_state=random_state)
    model.fit(X_tr, y_tr)

    pred_val = model.predict(X_val)
    pred_te = model.predict(X_te)
    res: dict[str, Any] = {
        "n_claims": int(len(X)),
        "mean_los": round(float(y.mean()), 2),
        "max_los": int(y.max()),
        "validation": compute_regression_metrics(y_val, pred_val),
        "test": compute_regression_metrics(y_te, pred_te),
    }

    test_meta = meta.loc[X_te.index]
    predictions = pd.DataFrame(
        {
            "ClaimID": test_meta["ClaimID"].values,
            "Provider": test_meta["Provider"].values,
            "admission": test_meta["AdmissionDt"].dt.date.astype(str).values,
            "actual_los": y_te.values,
            "predicted_los": np.round(pred_te, 2),
        }
    )
    write_csv(predictions, gold / "fact_los_predictions.csv", index=False)
    return res


def prepare_microsoft_los_frame(
    raw_dir: pathlib.Path | None = None,
) -> tuple[pd.DataFrame, pd.Series]:
    """Prepare the Microsoft LengthOfStay feature matrix without categorical loss."""
    df = load_length_of_stay(raw_dir=raw_dir)
    y = pd.to_numeric(df["lengthofstay"], errors="coerce")
    valid = y.notna() & (y > 0)
    df = df.loc[valid].copy()
    y = y.loc[valid].astype(float)

    drop_cols = [c for c in ["eid", "vdate", "discharged", "lengthofstay"] if c in df.columns]
    X = df.drop(columns=drop_cols).copy()
    if "rcount" in X.columns:
        X["rcount"] = pd.to_numeric(
            X["rcount"].astype(str).str.replace("+", "", regex=False),
            errors="coerce",
        )
    for col in MS_CAT_COLS:
        if col in X.columns:
            X[col] = X[col].fillna("MISSING").astype(str)
    for col in X.columns:
        if col not in MS_CAT_COLS:
            X[col] = pd.to_numeric(X[col], errors="coerce")
    return X, y


def build_microsoft_pipeline(
    feature_columns: list[str], random_state: int = RANDOM_SEED
) -> Pipeline:
    """Create a leakage-free preprocessing and RandomForest pipeline for Microsoft LOS."""
    cat_cols = [c for c in MS_CAT_COLS if c in feature_columns]
    num_cols = [c for c in feature_columns if c not in cat_cols]
    preprocessor = ColumnTransformer(
        transformers=[
            ("num", SimpleImputer(strategy="median"), num_cols),
            (
                "cat",
                OneHotEncoder(drop="first", handle_unknown="ignore"),
                cat_cols,
            ),
        ]
    )
    return Pipeline(
        [
            ("pre", preprocessor),
            (
                "reg",
                RandomForestRegressor(
                    n_estimators=300,
                    min_samples_leaf=5,
                    random_state=random_state,
                    n_jobs=-1,
                ),
            ),
        ]
    )


def run_microsoft_los(
    raw_dir: pathlib.Path | None = None, random_state: int = RANDOM_SEED
) -> dict[str, Any]:
    """Train and evaluate the Microsoft LengthOfStay benchmark regressor."""
    X, y = prepare_microsoft_los_frame(raw_dir=raw_dir)
    X_tr, X_tmp, y_tr, y_tmp = train_test_split(
        X, y, test_size=0.30, random_state=random_state
    )
    X_val, X_te, y_val, y_te = train_test_split(
        X_tmp, y_tmp, test_size=0.50, random_state=random_state
    )

    LOGGER.info("Fitting Microsoft RandomForestRegressor on %d rows", len(X_tr))
    model = build_microsoft_pipeline(list(X.columns), random_state=random_state)
    model.fit(X_tr, y_tr)

    return {
        "n_rows": int(len(X)),
        "mean_los": round(float(y.mean()), 2),
        "max_los": int(y.max()),
        "validation": compute_regression_metrics(y_val, model.predict(X_val)),
        "test": compute_regression_metrics(y_te, model.predict(X_te)),
    }


def run_regression(
    raw_dir: pathlib.Path | None = None,
    gold_dir: pathlib.Path | None = None,
    reports_dir: pathlib.Path | None = None,
    random_state: int = RANDOM_SEED,
) -> dict[str, Any]:
    """Execute both length-of-stay regression tasks and persist metrics."""
    reports = reports_dir if reports_dir is not None else REPORTS
    payload = {
        "medicare_inpatient": run_medicare_los(
            raw_dir=raw_dir, gold_dir=gold_dir, random_state=random_state
        ),
        "microsoft_los": run_microsoft_los(
            raw_dir=raw_dir, random_state=random_state
        ),
    }
    write_json(reports / "regression_metrics.json", payload)
    return payload


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    """Parse CLI arguments for length-of-stay regression."""
    parser = argparse.ArgumentParser(
        description="Train and evaluate length-of-stay regression models."
    )
    parser.add_argument("--raw-dir", type=pathlib.Path, default=None)
    parser.add_argument("--gold-dir", type=pathlib.Path, default=None)
    parser.add_argument("--reports-dir", type=pathlib.Path, default=None)
    parser.add_argument("--seed", type=int, default=RANDOM_SEED)
    parser.add_argument(
        "--log-level",
        default="INFO",
        choices=["DEBUG", "INFO", "WARNING", "ERROR"],
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    """Run regression tasks and print verified metrics as JSON."""
    args = parse_args(argv)
    LOGGER.setLevel(getattr(logging, args.log_level))
    try:
        payload = run_regression(
            raw_dir=args.raw_dir,
            gold_dir=args.gold_dir,
            reports_dir=args.reports_dir,
            random_state=args.seed,
        )
    except Exception as exc:
        LOGGER.exception("Regression pipeline failed: %s", exc)
        return 1
    print(json.dumps(payload, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
