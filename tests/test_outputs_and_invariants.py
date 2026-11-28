from __future__ import annotations

import json
import pathlib

import pandas as pd
import pytest

import common

PROJECT_ROOT = pathlib.Path(__file__).resolve().parents[1]
GOLD_DIR = PROJECT_ROOT / "data" / "gold"
REPORTS_DIR = PROJECT_ROOT / "reports"


def _require_outputs() -> None:
    required = [
        REPORTS_DIR / "data_profile.json",
        REPORTS_DIR / "classification_metrics.json",
        REPORTS_DIR / "regression_metrics.json",
        REPORTS_DIR / "clustering_metrics.json",
        REPORTS_DIR / "feature_importance.csv",
        GOLD_DIR / "dim_provider_ml.csv",
        GOLD_DIR / "fact_provider_risk.csv",
        GOLD_DIR / "fact_los_predictions.csv",
        GOLD_DIR / "dim_beneficiary_clusters.csv",
        GOLD_DIR / "dim_cluster_profiles.csv",
    ]
    missing = [str(p) for p in required if not p.is_file()]
    if missing:
        pytest.fail(f"Missing expected pipeline outputs: {missing}")


def test_data_profile_report_invariants() -> None:
    _require_outputs()
    profile = json.loads((REPORTS_DIR / "data_profile.json").read_text(encoding="utf-8"))
    assert profile["claims_total"] == profile["claims_inpatient"] + profile["claims_outpatient"]
    assert profile["claims_total"] == 558211
    assert profile["claims_inpatient"] == 40474
    assert profile["claims_outpatient"] == 517737
    assert profile["providers_in_claims"] == 5410
    assert profile["beneficiaries_dim"] == 138556
    assert profile["claims_null_provider"] == 0
    assert profile["los_null"] == 0
    assert profile["los_mean"] == pytest.approx(6.67, abs=0.01)
    assert profile["los_max"] == 36


def test_classification_outputs_and_schemas() -> None:
    _require_outputs()
    metrics = json.loads(
        (REPORTS_DIR / "classification_metrics.json").read_text(encoding="utf-8")
    )
    assert metrics["rows_train"] + metrics["rows_val"] + metrics["rows_test"] == 5410
    assert metrics["rows_train"] == 3787
    assert metrics["rows_val"] == 811
    assert metrics["rows_test"] == 812
    assert metrics["fraud_rate"] == pytest.approx(0.0935, abs=0.001)
    best_name = metrics["best_model"]
    best = metrics["metrics"][best_name]
    assert sum(best["tn_fp_fn_tp"]) == metrics["rows_test"]
    assert best["roc_auc"] >= 0.90
    assert best["f1"] >= 0.60

    dim_ml = pd.read_csv(GOLD_DIR / "dim_provider_ml.csv")
    assert list(dim_ml.columns) == ["Provider", *common.FEATURES, "is_fraud"]
    assert len(dim_ml) == 5410
    assert dim_ml["Provider"].is_unique

    risk = pd.read_csv(GOLD_DIR / "fact_provider_risk.csv")
    expected_risk_cols = [
        "Provider",
        "is_fraud",
        *common.FEATURES,
        "fraud_score",
        "fraud_flag",
        "money_at_stake",
        "split",
    ]
    assert list(risk.columns) == expected_risk_cols
    assert len(risk) == 5410
    assert ((risk["fraud_score"] >= 0.0) & (risk["fraud_score"] <= 1.0)).all()
    assert set(risk["fraud_flag"].unique()).issubset({0, 1})
    assert (risk["money_at_stake"] >= 0.0).all()
    assert risk["split"].value_counts().to_dict() == {
        "train": 3787,
        "test": 812,
        "val": 811,
    }
    assert risk["money_at_stake"].sum() == pytest.approx(
        metrics["money_at_stake_total"], abs=0.5
    )

    fi = pd.read_csv(REPORTS_DIR / "feature_importance.csv", index_col=0)
    assert len(fi) == len(common.FEATURES)
    assert set(fi.index) == set(common.FEATURES)


def test_regression_outputs_and_schemas() -> None:
    _require_outputs()
    metrics = json.loads(
        (REPORTS_DIR / "regression_metrics.json").read_text(encoding="utf-8")
    )
    med = metrics["medicare_inpatient"]
    ms = metrics["microsoft_los"]
    assert med["n_claims"] == 40474
    assert med["test"]["mae_days"] < 3.5
    assert ms["n_rows"] == 100000
    assert ms["test"]["r2"] >= 0.90
    assert ms["test"]["mae_days"] < 0.5

    los_pred = pd.read_csv(GOLD_DIR / "fact_los_predictions.csv")
    assert list(los_pred.columns) == [
        "ClaimID",
        "Provider",
        "admission",
        "actual_los",
        "predicted_los",
    ]
    assert len(los_pred) == 6072
    assert (los_pred["actual_los"] >= 1).all()
    assert (los_pred["predicted_los"] >= 0).all()


def test_clustering_outputs_and_schemas() -> None:
    _require_outputs()
    metrics = json.loads(
        (REPORTS_DIR / "clustering_metrics.json").read_text(encoding="utf-8")
    )
    assert metrics["n_patients"] == 138556
    assert metrics["chosen_k"] >= 2
    assert metrics["silhouette"] > 0.50

    clusters = pd.read_csv(GOLD_DIR / "dim_beneficiary_clusters.csv")
    assert list(clusters.columns) == [
        "BeneID",
        "cluster",
        "age",
        "n_chronic",
        "annual_reimb",
        "ip_reimb",
        "op_reimb",
        "renal_disease",
        "is_deceased",
    ]
    assert len(clusters) == 138556
    assert clusters["BeneID"].is_unique

    profiles = pd.read_csv(GOLD_DIR / "dim_cluster_profiles.csv")
    assert len(profiles) == metrics["chosen_k"]
    assert int(profiles["n_patients"].sum()) == 138556
    assert "profile" in profiles.columns
