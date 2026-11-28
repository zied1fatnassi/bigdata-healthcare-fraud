from __future__ import annotations

import argparse
import json
import logging
import pathlib
import sys
from typing import Any

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from common import (
    FEATURES,
    GOLD,
    RANDOM_SEED,
    REPORTS,
    build_provider_features,
    compute_data_profile,
    configure_logging,
    validate_dataframe,
    write_csv,
    write_json,
)

LOGGER = configure_logging("ml.classification")


def sanitize_features(df: pd.DataFrame, features: list[str]) -> pd.DataFrame:
    """Select feature columns and convert infinities to NaN for pipeline imputation."""
    validate_dataframe(df, features, "provider_features")
    return df[features].replace([np.inf, -np.inf], np.nan)


def split_provider_data(
    X: pd.DataFrame,
    y: np.ndarray,
    test_size: float = 0.30,
    val_fraction_of_holdout: float = 0.50,
    random_state: int = RANDOM_SEED,
) -> tuple[
    pd.DataFrame,
    pd.DataFrame,
    pd.DataFrame,
    np.ndarray,
    np.ndarray,
    np.ndarray,
    pd.Series,
]:
    """Perform stratified 70/15/15 train, validation, and test splitting."""
    if len(X) != len(y):
        raise ValueError("Feature matrix and target vector must have equal length")
    unique_classes = np.unique(y)
    if len(unique_classes) < 2:
        raise ValueError("Target vector must contain at least two classes")

    X_tr, X_tmp, y_tr, y_tmp = train_test_split(
        X, y, test_size=test_size, random_state=random_state, stratify=y
    )
    X_val, X_te, y_val, y_te = train_test_split(
        X_tmp,
        y_tmp,
        test_size=val_fraction_of_holdout,
        random_state=random_state,
        stratify=y_tmp,
    )
    split_labels = pd.Series("train", index=X.index, dtype="object")
    split_labels.loc[X_val.index] = "val"
    split_labels.loc[X_te.index] = "test"
    return X_tr, X_val, X_te, y_tr, y_val, y_te, split_labels


def build_candidate_models(random_state: int = RANDOM_SEED) -> dict[str, Pipeline]:
    """Construct leakage-safe classification pipelines with deterministic seeds."""
    return {
        "LogisticRegression": Pipeline(
            [
                ("imputer", SimpleImputer(strategy="constant", fill_value=0.0)),
                ("scaler", StandardScaler()),
                (
                    "clf",
                    LogisticRegression(
                        max_iter=2000,
                        class_weight="balanced",
                        random_state=random_state,
                    ),
                ),
            ]
        ),
        "RandomForest": Pipeline(
            [
                ("imputer", SimpleImputer(strategy="constant", fill_value=0.0)),
                (
                    "clf",
                    RandomForestClassifier(
                        n_estimators=400,
                        min_samples_leaf=3,
                        class_weight="balanced_subsample",
                        random_state=random_state,
                        n_jobs=-1,
                    ),
                ),
            ]
        ),
    }


def tune_threshold(y_val: np.ndarray, proba_val: np.ndarray) -> float:
    """Select the probability threshold maximizing validation F1 score."""
    grid = np.arange(0.05, 0.96, 0.01)
    scores = [
        f1_score(y_val, (proba_val >= threshold).astype(int), zero_division=0)
        for threshold in grid
    ]
    return float(grid[int(np.argmax(scores))])


def evaluate_classifier(
    y_true: np.ndarray, proba: np.ndarray, threshold: float
) -> dict[str, Any]:
    """Compute classification metrics and confusion matrix at a fixed threshold."""
    y_hat = (proba >= threshold).astype(int)
    cm = confusion_matrix(y_true, y_hat, labels=[0, 1])
    return {
        "threshold": round(float(threshold), 2),
        "accuracy": round(float(accuracy_score(y_true, y_hat)), 4),
        "precision": round(float(precision_score(y_true, y_hat, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_hat, zero_division=0)), 4),
        "f1": round(float(f1_score(y_true, y_hat, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_true, proba)), 4),
        "pr_auc": round(float(average_precision_score(y_true, proba)), 4),
        "confusion_matrix": cm.tolist(),
        "tn_fp_fn_tp": [int(cm[0, 0]), int(cm[0, 1]), int(cm[1, 0]), int(cm[1, 1])],
    }


def extract_feature_importance(model: Pipeline, features: list[str]) -> pd.Series:
    """Extract sorted feature importance or absolute standardized coefficients."""
    clf = model.named_steps["clf"] if isinstance(model, Pipeline) else model
    if hasattr(clf, "feature_importances_"):
        raw = clf.feature_importances_
    else:
        raw = np.abs(clf.coef_[0])
    return pd.Series(raw, index=features).sort_values(ascending=False)


def run_classification(
    raw_dir: pathlib.Path | None = None,
    gold_dir: pathlib.Path | None = None,
    reports_dir: pathlib.Path | None = None,
    random_state: int = RANDOM_SEED,
) -> dict[str, Any]:
    """Train, validate, evaluate, and export the provider fraud classifiers."""
    gold = gold_dir if gold_dir is not None else GOLD
    reports = reports_dir if reports_dir is not None else REPORTS

    LOGGER.info("Building provider feature matrix for Train split")
    df = build_provider_features("Train", raw_dir=raw_dir)
    if (df["is_fraud"] < 0).any():
        raise ValueError("Train provider features contain unlabelled providers")
    write_csv(df, gold / "dim_provider_ml.csv", index=False)

    X = sanitize_features(df, FEATURES)
    y = df["is_fraud"].to_numpy()
    X_tr, X_val, X_te, y_tr, y_val, y_te, split_labels = split_provider_data(
        X, y, random_state=random_state
    )

    models = build_candidate_models(random_state=random_state)
    results: dict[str, dict[str, Any]] = {}
    fitted: dict[str, Pipeline] = {}

    for name, model in models.items():
        LOGGER.info("Fitting %s on %d training providers", name, len(X_tr))
        model.fit(X_tr, y_tr)
        p_val = model.predict_proba(X_val)[:, 1]
        best_threshold = tune_threshold(y_val, p_val)
        p_te = model.predict_proba(X_te)[:, 1]
        results[name] = evaluate_classifier(y_te, p_te, best_threshold)
        fitted[name] = model

    best_name = max(results, key=lambda k: results[k]["f1"])
    best_model = fitted[best_name]
    importance = extract_feature_importance(best_model, FEATURES)
    write_csv(importance.round(4), reports / "feature_importance.csv", index=True)

    proba = best_model.predict_proba(X)[:, 1]
    scored = df[["Provider", "is_fraud", *FEATURES]].copy()
    scored["fraud_score"] = np.round(proba, 4)
    scored["fraud_flag"] = (proba >= results[best_name]["threshold"]).astype(int)
    scored["money_at_stake"] = (
        scored["fraud_score"] * scored["total_reimbursed"]
    ).round(2)
    scored["split"] = split_labels.values
    write_csv(
        scored.sort_values("fraud_score", ascending=False),
        gold / "fact_provider_risk.csv",
        index=False,
    )

    profile = compute_data_profile("Train", raw_dir=raw_dir)
    write_json(reports / "data_profile.json", profile)

    payload: dict[str, Any] = {
        "rows_train": int(len(X_tr)),
        "rows_val": int(len(X_val)),
        "rows_test": int(len(X_te)),
        "fraud_rate": round(float(y.mean()), 4),
        "best_model": best_name,
        "metrics": results,
        "top_features": importance.head(10).round(4).to_dict(),
        "money_at_stake_total": round(float(scored["money_at_stake"].sum()), 2),
    }
    write_json(reports / "classification_metrics.json", payload)
    return payload


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    """Parse CLI arguments for provider fraud classification."""
    parser = argparse.ArgumentParser(
        description="Train and evaluate provider fraud classification models."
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
    """Run provider fraud classification and print verified metrics as JSON."""
    args = parse_args(argv)
    LOGGER.setLevel(getattr(logging, args.log_level))
    try:
        payload = run_classification(
            raw_dir=args.raw_dir,
            gold_dir=args.gold_dir,
            reports_dir=args.reports_dir,
            random_state=args.seed,
        )
    except Exception as exc:
        LOGGER.exception("Classification pipeline failed: %s", exc)
        return 1
    print(json.dumps(payload, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
