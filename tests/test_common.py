from __future__ import annotations

import pathlib

import numpy as np
import pandas as pd
import pytest

import common


def test_load_raw_rejects_invalid_split(synthetic_raw_dir: pathlib.Path) -> None:
    with pytest.raises(ValueError, match="split must be"):
        common.load_raw("Validation", raw_dir=synthetic_raw_dir)


def test_load_raw_missing_file_raises(tmp_path: pathlib.Path) -> None:
    with pytest.raises(FileNotFoundError):
        common.load_raw("Train", raw_dir=tmp_path)


def test_load_raw_missing_columns_raises(synthetic_raw_dir: pathlib.Path) -> None:
    bad_path = synthetic_raw_dir / f"Train{common.TRAIN_SUFFIX}"
    pd.DataFrame({"Provider": ["PRV0001"]}).to_csv(bad_path, index=False)
    with pytest.raises(ValueError, match="missing required columns"):
        common.load_raw("Train", raw_dir=synthetic_raw_dir)


def test_clean_beneficiary_recodes_and_computes_deterministic_fields() -> None:
    row: dict[str, object] = {
        "BeneID": ["B1", "B2"],
        "DOB": ["1939-12-31", "1959-12-31"],
        "DOD": ["2009-05-01", "NA"],
        "Gender": [1, 2],
        "RenalDiseaseIndicator": ["Y", "0"],
        "State": [10, 20],
        "County": [100, 200],
        "IPAnnualReimbursementAmt": [5000, np.nan],
        "OPAnnualReimbursementAmt": [1200, 300],
    }
    for idx, col in enumerate(common.CHRONIC_COLS):
        row[col] = [1 if idx < 3 else 2, 2]
    df = common.clean_beneficiary(pd.DataFrame(row))

    assert list(df["gender_male"]) == [1, 0]
    assert list(df["renal_disease"]) == [1, 0]
    assert list(df["is_deceased"]) == [1, 0]
    assert list(df["n_chronic"]) == [3, 0]
    assert list(df["ip_reimb"]) == [5000.0, 0.0]
    assert list(df["op_reimb"]) == [1200.0, 300.0]
    assert list(df["annual_reimb"]) == [6200.0, 300.0]
    assert df.loc[0, "age"] == pytest.approx(70.0, abs=0.2)
    assert df.loc[1, "age"] == pytest.approx(50.0, abs=0.2)


def test_clean_inpatient_los_rules_and_physician_counts() -> None:
    df = pd.DataFrame(
        {
            "ClaimID": ["C1", "C2", "C3"],
            "BeneID": ["B1", "B2", "B3"],
            "Provider": ["P1", "P1", "P2"],
            "ClaimStartDt": ["2009-01-01", "2009-01-05", "2009-01-01"],
            "ClaimEndDt": ["2009-01-01", "2009-01-03", "2010-06-01"],
            "AdmissionDt": ["2009-01-01", "2009-01-05", "2009-01-01"],
            "DischargeDt": ["2009-01-01", "2009-01-03", "2010-06-01"],
            "InscClaimAmtReimbursed": [1000, 500, 2000],
            "DeductibleAmtPaid": [1068, 0, 1068],
            "AttendingPhysician": ["A1", "A2", np.nan],
            "OperatingPhysician": ["O1", np.nan, np.nan],
            "OtherPhysician": [np.nan, np.nan, np.nan],
            "ClmAdmitDiagnosisCode": ["41401", "V5789", "4019"],
            "DiagnosisGroupCode": ["247", "OTH", "100"],
        }
    )
    cleaned = common.clean_inpatient(df)
    assert cleaned.loc[0, "los_days"] == 1
    assert pd.isna(cleaned.loc[1, "los_days"])
    assert pd.isna(cleaned.loc[2, "los_days"])
    assert list(cleaned["n_physicians"]) == [2, 1, 0]
    assert cleaned.loc[0, "reimb_per_day"] == 1000.0
    assert pd.isna(cleaned.loc[1, "reimb_per_day"])


def test_build_provider_features_train_and_test_splits(
    synthetic_raw_dir: pathlib.Path,
) -> None:
    train_df = common.build_provider_features("Train", raw_dir=synthetic_raw_dir)
    assert list(train_df.columns) == ["Provider", *common.FEATURES, "is_fraud"]
    assert len(train_df) == 40
    assert set(train_df["is_fraud"].unique()) == {0, 1}
    assert (train_df["n_claims"] == train_df["n_inpatient"] + train_df["n_outpatient"]).all()
    assert (train_df["inpatient_ratio"] >= 0).all()
    assert (train_df["inpatient_ratio"] <= 1).all()

    test_df = common.build_provider_features("Test", raw_dir=synthetic_raw_dir)
    assert len(test_df) == 2
    assert (test_df["is_fraud"] == -1).all()


def test_compute_data_profile_consistency(synthetic_raw_dir: pathlib.Path) -> None:
    profile = common.compute_data_profile("Train", raw_dir=synthetic_raw_dir)
    assert profile["claims_total"] == profile["claims_inpatient"] + profile["claims_outpatient"]
    assert profile["reimbursed_total"] == pytest.approx(
        profile["reimbursed_inpatient"] + profile["reimbursed_outpatient"]
    )
    assert profile["claims_null_provider"] == 0
    assert profile["los_null"] == 0
