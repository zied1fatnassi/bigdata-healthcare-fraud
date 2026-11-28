from __future__ import annotations

import pathlib

import numpy as np
import pandas as pd
import pytest

import common
from conftest import load_ml_module

cls_mod = load_ml_module("02_classification.py", "ml_classification")
reg_mod = load_ml_module("03_regression_los.py", "ml_regression")
clu_mod = load_ml_module("04_clustering.py", "ml_clustering")


def test_stratified_split_disjoint_and_preserves_fraud_rate(
    synthetic_raw_dir: pathlib.Path,
) -> None:
    df = common.build_provider_features("Train", raw_dir=synthetic_raw_dir)
    X = cls_mod.sanitize_features(df, common.FEATURES)
    y = df["is_fraud"].to_numpy()
    X_tr, X_val, X_te, y_tr, y_val, y_te, split_labels = cls_mod.split_provider_data(
        X, y, random_state=42
    )
    assert len(X_tr) + len(X_val) + len(X_te) == len(df)
    assert set(X_tr.index).isdisjoint(X_val.index)
    assert set(X_tr.index).isdisjoint(X_te.index)
    assert set(X_val.index).isdisjoint(X_te.index)
    assert float(y.mean()) == pytest.approx(float(y_tr.mean()), abs=0.05)
    assert float(y.mean()) == pytest.approx(float(y_val.mean()), abs=0.05)
    assert float(y.mean()) == pytest.approx(float(y_te.mean()), abs=0.05)
    assert set(split_labels.unique()) == {"train", "val", "test"}


def test_classification_scaler_fits_only_on_train_no_leakage(
    synthetic_raw_dir: pathlib.Path,
) -> None:
    df = common.build_provider_features("Train", raw_dir=synthetic_raw_dir)
    X = cls_mod.sanitize_features(df, common.FEATURES)
    y = df["is_fraud"].to_numpy()
    X_tr, _, _, y_tr, _, _, _ = cls_mod.split_provider_data(X, y, random_state=42)

    lr_pipe = cls_mod.build_candidate_models(random_state=42)["LogisticRegression"]
    lr_pipe.fit(X_tr, y_tr)
    scaler = lr_pipe.named_steps["scaler"]
    expected_train_means = X_tr.fillna(0.0).mean(axis=0).to_numpy()
    global_means = X.fillna(0.0).mean(axis=0).to_numpy()
    np.testing.assert_allclose(scaler.mean_, expected_train_means, rtol=1e-6, atol=1e-6)
    assert not np.allclose(scaler.mean_, global_means)


def test_classification_end_to_end_synthetic_and_deterministic(
    synthetic_raw_dir: pathlib.Path, tmp_path: pathlib.Path
) -> None:
    gold_1 = tmp_path / "gold_1"
    rep_1 = tmp_path / "rep_1"
    gold_2 = tmp_path / "gold_2"
    rep_2 = tmp_path / "rep_2"

    res_1 = cls_mod.run_classification(
        raw_dir=synthetic_raw_dir, gold_dir=gold_1, reports_dir=rep_1, random_state=42
    )
    res_2 = cls_mod.run_classification(
        raw_dir=synthetic_raw_dir, gold_dir=gold_2, reports_dir=rep_2, random_state=42
    )
    assert res_1 == res_2
    assert (gold_1 / "dim_provider_ml.csv").is_file()
    assert (gold_1 / "fact_provider_risk.csv").is_file()
    assert (rep_1 / "classification_metrics.json").is_file()
    assert (rep_1 / "feature_importance.csv").is_file()
    assert (rep_1 / "data_profile.json").is_file()

    scored = pd.read_csv(gold_1 / "fact_provider_risk.csv")
    assert len(scored) == 40
    assert ((scored["fraud_score"] >= 0.0) & (scored["fraud_score"] <= 1.0)).all()
    assert (scored["money_at_stake"] >= 0.0).all()


def test_regression_pipelines_encode_categoricals_without_leakage(
    synthetic_raw_dir: pathlib.Path, tmp_path: pathlib.Path
) -> None:
    X_ms, y_ms = reg_mod.prepare_microsoft_los_frame(raw_dir=synthetic_raw_dir)
    assert "gender" in X_ms.columns and "facid" in X_ms.columns
    assert set(X_ms["gender"].unique()).issubset({"F", "M"})
    assert set(X_ms["facid"].unique()).issubset({"A", "B", "C", "D", "E"})

    ms_pipe = reg_mod.build_microsoft_pipeline(list(X_ms.columns), random_state=42)
    X_tr = X_ms.iloc[:120]
    y_tr = y_ms.iloc[:120]
    ms_pipe.fit(X_tr, y_tr)
    transformed = ms_pipe.named_steps["pre"].transform(X_ms.iloc[120:])
    assert transformed.shape[1] > len(X_ms.columns) - 2

    X_unseen = X_ms.iloc[120:125].copy()
    X_unseen["facid"] = "Z_UNSEEN"
    preds_unseen = ms_pipe.predict(X_unseen)
    assert np.isfinite(preds_unseen).all()

    X_med, y_med, _ = reg_mod.prepare_medicare_los_frame(raw_dir=synthetic_raw_dir)
    med_pipe = reg_mod.build_medicare_pipeline(random_state=42)
    med_pipe.fit(X_med.iloc[:40], y_med.iloc[:40])
    X_med_unseen = X_med.iloc[40:45].copy()
    X_med_unseen["ClmAdmitDiagnosisCode"] = "Z9999"
    med_preds = med_pipe.predict(X_med_unseen)
    assert np.isfinite(med_preds).all()

    reg_res = reg_mod.run_regression(
        raw_dir=synthetic_raw_dir,
        gold_dir=tmp_path / "gold",
        reports_dir=tmp_path / "reports",
        random_state=42,
    )
    assert (tmp_path / "gold" / "fact_los_predictions.csv").is_file()
    assert (tmp_path / "reports" / "regression_metrics.json").is_file()
    assert reg_res["medicare_inpatient"]["n_claims"] > 0
    assert reg_res["microsoft_los"]["n_rows"] == 200


def test_clustering_synthetic_profiles_and_determinism(
    synthetic_raw_dir: pathlib.Path, tmp_path: pathlib.Path
) -> None:
    res_1 = clu_mod.run_clustering(
        raw_dir=synthetic_raw_dir,
        gold_dir=tmp_path / "g1",
        reports_dir=tmp_path / "r1",
        k_min=2,
        k_max=4,
        random_state=42,
    )
    res_2 = clu_mod.run_clustering(
        raw_dir=synthetic_raw_dir,
        gold_dir=tmp_path / "g2",
        reports_dir=tmp_path / "r2",
        k_min=2,
        k_max=4,
        random_state=42,
    )
    assert res_1 == res_2
    assert res_1["n_patients"] == 120
    assert 2 <= res_1["chosen_k"] <= 4
    assert res_1["silhouette"] > 0.2
    profiles = pd.read_csv(tmp_path / "g1" / "dim_cluster_profiles.csv")
    assert profiles["n_patients"].sum() == 120
    clusters = pd.read_csv(tmp_path / "g1" / "dim_beneficiary_clusters.csv")
    assert len(clusters) == 120
