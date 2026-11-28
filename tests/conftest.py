from __future__ import annotations

import importlib.util
import pathlib
import sys

import numpy as np
import pandas as pd
import pytest

PROJECT_ROOT = pathlib.Path(__file__).resolve().parents[1]
ML_DIR = PROJECT_ROOT / "ml"
if str(ML_DIR) not in sys.path:
    sys.path.insert(0, str(ML_DIR))


def load_ml_module(filename: str, module_name: str):
    """Load an ML script module by path even when its name starts with digits."""
    spec = importlib.util.spec_from_file_location(module_name, ML_DIR / filename)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@pytest.fixture()
def synthetic_raw_dir(tmp_path: pathlib.Path) -> pathlib.Path:
    """Create a minimal synthetic raw data directory mimicking Kaggle + LOS schemas."""
    import common

    rng = np.random.default_rng(42)
    n_providers = 40
    providers = [f"PRV{i:04d}" for i in range(n_providers)]
    fraud_flags = ["Yes" if i < 8 else "No" for i in range(n_providers)]
    pd.DataFrame({"Provider": providers, "PotentialFraud": fraud_flags}).to_csv(
        tmp_path / f"Train{common.TRAIN_SUFFIX}", index=False
    )
    pd.DataFrame({"Provider": ["PRV9999", "PRV9998"]}).to_csv(
        tmp_path / f"Test{common.TEST_SUFFIX}", index=False
    )

    n_bene = 120
    benes = [f"BENE{i:05d}" for i in range(n_bene)]
    bene_rows: dict[str, object] = {
        "BeneID": benes,
        "DOB": [f"{1930 + (i % 45)}-0{(i % 9) + 1}-15" for i in range(n_bene)],
        "DOD": ["2009-06-01" if i % 15 == 0 else np.nan for i in range(n_bene)],
        "Gender": [1 if i % 2 == 0 else 2 for i in range(n_bene)],
        "Race": [1 for _ in range(n_bene)],
        "RenalDiseaseIndicator": ["Y" if i % 6 == 0 else "0" for i in range(n_bene)],
        "State": [(i % 10) + 1 for i in range(n_bene)],
        "County": [(i % 20) + 100 for i in range(n_bene)],
        "IPAnnualReimbursementAmt": [
            30000 if i < 25 else (2000 if i < 60 else 0) for i in range(n_bene)
        ],
        "OPAnnualReimbursementAmt": [
            4000 if i < 25 else 500 for i in range(n_bene)
        ],
    }
    for idx, col in enumerate(common.CHRONIC_COLS):
        bene_rows[col] = [
            1 if (i < 25 or (i + idx) % 4 == 0) else 2 for i in range(n_bene)
        ]
    pd.DataFrame(bene_rows).to_csv(
        tmp_path / f"Train_Beneficiarydata{common.TRAIN_SUFFIX}", index=False
    )
    pd.DataFrame(bene_rows).iloc[:20].to_csv(
        tmp_path / f"Test_Beneficiarydata{common.TEST_SUFFIX}", index=False
    )

    inp_rows = []
    outp_rows = []
    claim_idx = 0
    for p_idx, prv in enumerate(providers):
        is_fraud = p_idx < 8
        n_ip = 4 if is_fraud else 1
        for k in range(n_ip):
            claim_idx += 1
            stay_days = int(10 + rng.integers(1, 12)) if is_fraud else int(1 + rng.integers(1, 4))
            start = pd.Timestamp("2009-02-01") + pd.Timedelta(days=(claim_idx % 90))
            end = start + pd.Timedelta(days=stay_days)
            inp_rows.append(
                {
                    "ClaimID": f"CLM_IP_{claim_idx}",
                    "BeneID": benes[(p_idx * 3 + k) % n_bene],
                    "Provider": prv,
                    "ClaimStartDt": start.strftime("%Y-%m-%d"),
                    "ClaimEndDt": end.strftime("%Y-%m-%d"),
                    "AdmissionDt": start.strftime("%Y-%m-%d"),
                    "DischargeDt": end.strftime("%Y-%m-%d"),
                    "InscClaimAmtReimbursed": float(18000 + stay_days * 1200)
                    if is_fraud
                    else float(2000 + stay_days * 300),
                    "DeductibleAmtPaid": 1068.0 if k % 2 == 0 else 0.0,
                    "AttendingPhysician": "PHY1",
                    "OperatingPhysician": "PHY2" if is_fraud else np.nan,
                    "OtherPhysician": np.nan,
                    "ClmAdmitDiagnosisCode": "V5789" if k % 2 == 0 else "41401",
                    "DiagnosisGroupCode": "OTH" if k % 3 == 0 else "247",
                }
            )
        n_op = 6 if is_fraud else 3
        for k in range(n_op):
            claim_idx += 1
            start = pd.Timestamp("2009-03-01") + pd.Timedelta(days=(claim_idx % 120))
            outp_rows.append(
                {
                    "ClaimID": f"CLM_OP_{claim_idx}",
                    "BeneID": benes[(p_idx * 5 + k) % n_bene],
                    "Provider": prv,
                    "ClaimStartDt": start.strftime("%Y-%m-%d"),
                    "ClaimEndDt": start.strftime("%Y-%m-%d"),
                    "InscClaimAmtReimbursed": float(900 if is_fraud else (0 if k == 0 else 120)),
                    "DeductibleAmtPaid": 50.0 if k % 2 == 0 else 0.0,
                    "ClmAdmitDiagnosisCode": "4019",
                }
            )

    pd.DataFrame(inp_rows).to_csv(
        tmp_path / f"Train_Inpatientdata{common.TRAIN_SUFFIX}", index=False
    )
    pd.DataFrame(outp_rows).to_csv(
        tmp_path / f"Train_Outpatientdata{common.TRAIN_SUFFIX}", index=False
    )
    pd.DataFrame(inp_rows).iloc[:4].assign(Provider="PRV9999").to_csv(
        tmp_path / f"Test_Inpatientdata{common.TEST_SUFFIX}", index=False
    )
    pd.DataFrame(outp_rows).iloc[:6].assign(Provider="PRV9998").to_csv(
        tmp_path / f"Test_Outpatientdata{common.TEST_SUFFIX}", index=False
    )

    n_los = 200
    rcount_vals = rng.choice(["0", "1", "2", "3", "4", "5+"], size=n_los)
    genders = rng.choice(["F", "M"], size=n_los)
    facids = rng.choice(["A", "B", "C", "D", "E"], size=n_los)
    hematocrit = rng.normal(12.0, 2.0, size=n_los)
    rcount_num = np.where(rcount_vals == "5+", 5, rcount_vals.astype(object)).astype(float)
    fac_effect = np.where(facids == "E", 2.0, np.where(facids == "A", -0.5, 0.5))
    gen_effect = np.where(genders == "M", 0.5, 0.0)
    los = np.clip(
        np.round(1.5 + 0.9 * rcount_num + fac_effect + gen_effect + 0.1 * hematocrit),
        1,
        17,
    ).astype(int)
    pd.DataFrame(
        {
            "eid": np.arange(1, n_los + 1),
            "vdate": ["1/1/2012"] * n_los,
            "rcount": rcount_vals,
            "gender": genders,
            "facid": facids,
            "hematocrit": np.round(hematocrit, 2),
            "bmi": np.round(rng.normal(28.0, 4.0, size=n_los), 1),
            "discharged": ["1/5/2012"] * n_los,
            "lengthofstay": los,
        }
    ).to_csv(tmp_path / "LengthOfStay.csv", index=False)

    return tmp_path
