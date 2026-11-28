from __future__ import annotations

import json
import logging
import pathlib
from collections.abc import Iterable
from typing import Any

import numpy as np
import pandas as pd

RANDOM_SEED = 42
PROJECT_ROOT = pathlib.Path(__file__).resolve().parents[1]
RAW = PROJECT_ROOT / "data" / "raw"
GOLD = PROJECT_ROOT / "data" / "gold"
REPORTS = PROJECT_ROOT / "reports"

TRAIN_SUFFIX = "-1542865627584.csv"
TEST_SUFFIX = "-1542969243754.csv"
REFERENCE_DATE = pd.Timestamp("2009-12-31")
MAX_VALID_LOS_DAYS = 365

CHRONIC_COLS = [
    "ChronicCond_Alzheimer",
    "ChronicCond_Heartfailure",
    "ChronicCond_KidneyDisease",
    "ChronicCond_Cancer",
    "ChronicCond_ObstrPulmonary",
    "ChronicCond_Depression",
    "ChronicCond_Diabetes",
    "ChronicCond_IschemicHeart",
    "ChronicCond_Osteoporasis",
    "ChronicCond_rheumatoidarthritis",
    "ChronicCond_stroke",
]

FEATURES = [
    "n_claims",
    "n_inpatient",
    "n_outpatient",
    "total_reimbursed",
    "mean_reimbursed",
    "std_reimbursed",
    "max_reimbursed",
    "median_reimbursed",
    "total_deductible",
    "pct_zero_reimbursed",
    "n_beneficiaries",
    "mean_age",
    "mean_n_chronic",
    "pct_deceased",
    "mean_los",
    "max_los",
    "pct_with_deductible",
    "claims_per_beneficiary",
    "reimb_per_beneficiary",
    "reimb_per_claim",
    "inpatient_ratio",
]

REQUIRED_COLUMNS: dict[str, tuple[str, ...]] = {
    "labels_train": ("Provider", "PotentialFraud"),
    "labels_test": ("Provider",),
    "bene": (
        "BeneID",
        "DOB",
        "DOD",
        "Gender",
        "RenalDiseaseIndicator",
        "State",
        "County",
        "IPAnnualReimbursementAmt",
        "OPAnnualReimbursementAmt",
        *CHRONIC_COLS,
    ),
    "inp": (
        "ClaimID",
        "BeneID",
        "Provider",
        "ClaimStartDt",
        "ClaimEndDt",
        "AdmissionDt",
        "DischargeDt",
        "InscClaimAmtReimbursed",
        "DeductibleAmtPaid",
        "AttendingPhysician",
        "OperatingPhysician",
        "OtherPhysician",
        "ClmAdmitDiagnosisCode",
        "DiagnosisGroupCode",
    ),
    "outp": (
        "ClaimID",
        "BeneID",
        "Provider",
        "ClaimStartDt",
        "ClaimEndDt",
        "InscClaimAmtReimbursed",
        "DeductibleAmtPaid",
        "ClmAdmitDiagnosisCode",
    ),
    "los": (
        "eid",
        "vdate",
        "rcount",
        "gender",
        "facid",
        "discharged",
        "lengthofstay",
    ),
}


def configure_logging(name: str, level: int = logging.INFO) -> logging.Logger:
    """Return a consistently formatted logger without duplicate handlers."""
    logger = logging.getLogger(name)
    logger.setLevel(level)
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(
            logging.Formatter("%(asctime)s | %(levelname)s | %(name)s | %(message)s")
        )
        logger.addHandler(handler)
    logger.propagate = False
    return logger


def validate_dataframe(df: pd.DataFrame, required: Iterable[str], source: str) -> None:
    """Ensure a DataFrame is non-empty and contains every required column."""
    missing = sorted(set(required) - set(df.columns))
    if missing:
        raise ValueError(f"{source} is missing required columns: {missing}")
    if df.empty:
        raise ValueError(f"{source} contains zero rows")


def read_csv_checked(
    path: pathlib.Path, required: Iterable[str], source: str
) -> pd.DataFrame:
    """Load a CSV file from disk and validate its schema."""
    if not path.is_file():
        raise FileNotFoundError(f"Missing required input file for {source}: {path}")
    df = pd.read_csv(path, low_memory=False)
    validate_dataframe(df, required, source)
    return df


def load_raw(
    split: str = "Train", raw_dir: pathlib.Path | None = None
) -> dict[str, pd.DataFrame]:
    """Load and validate the four relational Medicare tables for one split."""
    if split not in {"Train", "Test"}:
        raise ValueError(f"split must be 'Train' or 'Test', got {split!r}")
    base = raw_dir if raw_dir is not None else RAW
    suffix = TRAIN_SUFFIX if split == "Train" else TEST_SUFFIX
    label_key = "labels_train" if split == "Train" else "labels_test"
    return {
        "labels": read_csv_checked(
            base / f"{split}{suffix}", REQUIRED_COLUMNS[label_key], f"{split}.labels"
        ),
        "bene": read_csv_checked(
            base / f"{split}_Beneficiarydata{suffix}",
            REQUIRED_COLUMNS["bene"],
            f"{split}.bene",
        ),
        "inp": read_csv_checked(
            base / f"{split}_Inpatientdata{suffix}",
            REQUIRED_COLUMNS["inp"],
            f"{split}.inp",
        ),
        "outp": read_csv_checked(
            base / f"{split}_Outpatientdata{suffix}",
            REQUIRED_COLUMNS["outp"],
            f"{split}.outp",
        ),
    }


def load_length_of_stay(raw_dir: pathlib.Path | None = None) -> pd.DataFrame:
    """Load and validate the Microsoft LengthOfStay benchmark CSV."""
    base = raw_dir if raw_dir is not None else RAW
    return read_csv_checked(
        base / "LengthOfStay.csv", REQUIRED_COLUMNS["los"], "LengthOfStay"
    )


def clean_beneficiary(bene: pd.DataFrame) -> pd.DataFrame:
    """Normalize beneficiary demographics, chronic flags, and annual spend."""
    validate_dataframe(bene, REQUIRED_COLUMNS["bene"], "clean_beneficiary")
    b = bene.copy()
    for col in CHRONIC_COLS:
        b[col] = (pd.to_numeric(b[col], errors="coerce") == 1).astype(int)

    b["DOB"] = pd.to_datetime(b["DOB"], errors="coerce")
    b["DOD"] = pd.to_datetime(b["DOD"], errors="coerce")
    b["age"] = ((REFERENCE_DATE - b["DOB"]).dt.days / 365.25).round(1)
    b["is_deceased"] = b["DOD"].notna().astype(int)
    b["renal_disease"] = (
        b["RenalDiseaseIndicator"].astype(str).str.strip() == "Y"
    ).astype(int)
    b["gender_male"] = (pd.to_numeric(b["Gender"], errors="coerce") == 1).astype(int)
    b["n_chronic"] = b[CHRONIC_COLS].sum(axis=1)
    b["ip_reimb"] = pd.to_numeric(
        b["IPAnnualReimbursementAmt"], errors="coerce"
    ).fillna(0.0)
    b["op_reimb"] = pd.to_numeric(
        b["OPAnnualReimbursementAmt"], errors="coerce"
    ).fillna(0.0)
    b["annual_reimb"] = b["ip_reimb"] + b["op_reimb"]
    keep = [
        "BeneID",
        "age",
        "gender_male",
        "renal_disease",
        "is_deceased",
        "n_chronic",
        "ip_reimb",
        "op_reimb",
        "annual_reimb",
        "State",
        "County",
        *CHRONIC_COLS,
    ]
    return b[keep]


def clean_inpatient(inp: pd.DataFrame) -> pd.DataFrame:
    """Normalize inpatient claim dates, financial fields, and length of stay."""
    validate_dataframe(inp, REQUIRED_COLUMNS["inp"], "clean_inpatient")
    i = inp.copy()
    for col in ["ClaimStartDt", "ClaimEndDt", "AdmissionDt", "DischargeDt"]:
        i[col] = pd.to_datetime(i[col], errors="coerce")
    i["reimbursed"] = pd.to_numeric(i["InscClaimAmtReimbursed"], errors="coerce")
    i["deductible"] = pd.to_numeric(i["DeductibleAmtPaid"], errors="coerce")
    i["los_days"] = (i["DischargeDt"] - i["AdmissionDt"]).dt.days + 1
    invalid_los = (i["los_days"] <= 0) | (i["los_days"] > MAX_VALID_LOS_DAYS)
    i.loc[invalid_los, "los_days"] = np.nan
    i["n_physicians"] = (
        i[["AttendingPhysician", "OperatingPhysician", "OtherPhysician"]]
        .notna()
        .sum(axis=1)
    )
    i["reimb_per_day"] = np.where(
        i["los_days"].notna() & (i["los_days"] > 0),
        i["reimbursed"] / i["los_days"],
        np.nan,
    )
    return i


def clean_outpatient(outp: pd.DataFrame) -> pd.DataFrame:
    """Normalize outpatient claim dates and financial fields."""
    validate_dataframe(outp, REQUIRED_COLUMNS["outp"], "clean_outpatient")
    o = outp.copy()
    for col in ["ClaimStartDt", "ClaimEndDt"]:
        o[col] = pd.to_datetime(o[col], errors="coerce")
    o["reimbursed"] = pd.to_numeric(o["InscClaimAmtReimbursed"], errors="coerce")
    o["deductible"] = pd.to_numeric(o["DeductibleAmtPaid"], errors="coerce")
    return o


def build_claim_fact(tables: dict[str, pd.DataFrame]) -> pd.DataFrame:
    """Combine cleaned inpatient and outpatient claims into a unified fact table."""
    inp = clean_inpatient(tables["inp"])
    outp = clean_outpatient(tables["outp"])

    cols = ["ClaimID", "BeneID", "Provider", "ClaimStartDt", "reimbursed", "deductible"]
    ip = inp[cols + ["los_days", "n_physicians", "ClmAdmitDiagnosisCode"]].copy()
    ip["claim_type"] = "Inpatient"
    op = outp[cols + ["ClmAdmitDiagnosisCode"]].copy()
    op["los_days"] = np.nan
    op["n_physicians"] = np.nan
    op["claim_type"] = "Outpatient"

    fact = pd.concat([ip, op], ignore_index=True)
    fact["claim_month"] = fact["ClaimStartDt"].dt.to_period("M").astype(str)
    fact["claim_year"] = fact["ClaimStartDt"].dt.year
    fact["has_deductible"] = (fact["deductible"].fillna(0.0) > 0).astype(int)
    return fact


def build_provider_features(
    split: str = "Train", raw_dir: pathlib.Path | None = None
) -> pd.DataFrame:
    """Aggregate claim and beneficiary features at the provider grain."""
    tables = load_raw(split, raw_dir=raw_dir)
    labels = tables["labels"].copy()
    if labels["Provider"].duplicated().any():
        raise ValueError(f"{split}.labels contains duplicate Provider identifiers")

    bene = clean_beneficiary(tables["bene"])
    fact = build_claim_fact(tables)
    fact = fact.merge(
        bene[["BeneID", "age", "n_chronic", "is_deceased", "annual_reimb"]],
        on="BeneID",
        how="left",
    )
    fact["is_inpatient"] = (fact["claim_type"] == "Inpatient").astype(int)
    fact["is_outpatient"] = (fact["claim_type"] == "Outpatient").astype(int)
    fact["is_zero_reimbursed"] = (fact["reimbursed"].fillna(0.0) == 0).astype(float)

    grouped = fact.groupby("Provider", sort=False)
    feats = grouped.agg(
        n_claims=("ClaimID", "size"),
        n_inpatient=("is_inpatient", "sum"),
        n_outpatient=("is_outpatient", "sum"),
        total_reimbursed=("reimbursed", "sum"),
        mean_reimbursed=("reimbursed", "mean"),
        std_reimbursed=("reimbursed", "std"),
        max_reimbursed=("reimbursed", "max"),
        median_reimbursed=("reimbursed", "median"),
        total_deductible=("deductible", "sum"),
        pct_zero_reimbursed=("is_zero_reimbursed", "mean"),
        n_beneficiaries=("BeneID", "nunique"),
        mean_age=("age", "mean"),
        mean_n_chronic=("n_chronic", "mean"),
        pct_deceased=("is_deceased", "mean"),
        mean_los=("los_days", "mean"),
        max_los=("los_days", "max"),
        pct_with_deductible=("has_deductible", "mean"),
    )
    feats["claims_per_beneficiary"] = np.where(
        feats["n_beneficiaries"] > 0,
        feats["n_claims"] / feats["n_beneficiaries"],
        0.0,
    )
    feats["reimb_per_beneficiary"] = np.where(
        feats["n_beneficiaries"] > 0,
        feats["total_reimbursed"] / feats["n_beneficiaries"],
        0.0,
    )
    feats["reimb_per_claim"] = np.where(
        feats["n_claims"] > 0,
        feats["total_reimbursed"] / feats["n_claims"],
        0.0,
    )
    feats["inpatient_ratio"] = np.where(
        feats["n_claims"] > 0,
        feats["n_inpatient"] / feats["n_claims"],
        0.0,
    )
    feats = feats.reset_index()

    df = labels.merge(feats, on="Provider", how="left")
    if "PotentialFraud" in df.columns:
        df["is_fraud"] = (df["PotentialFraud"].astype(str).str.strip() == "Yes").astype(
            int
        )
        df = df.drop(columns=["PotentialFraud"])
    else:
        df["is_fraud"] = -1
    ordered = ["Provider", *FEATURES, "is_fraud"]
    return df[ordered]


def compute_data_profile(
    split: str = "Train", raw_dir: pathlib.Path | None = None
) -> dict[str, Any]:
    """Compute summary statistics and quality counts for the raw Medicare split."""
    tables = load_raw(split, raw_dir=raw_dir)
    bene = clean_beneficiary(tables["bene"])
    fact = build_claim_fact(tables)
    ip_mask = fact["claim_type"] == "Inpatient"
    op_mask = fact["claim_type"] == "Outpatient"
    ip_los = fact.loc[ip_mask, "los_days"]
    return {
        "claims_total": int(len(fact)),
        "claims_inpatient": int(ip_mask.sum()),
        "claims_outpatient": int(op_mask.sum()),
        "reimbursed_total": float(fact["reimbursed"].sum()),
        "reimbursed_inpatient": float(fact.loc[ip_mask, "reimbursed"].sum()),
        "reimbursed_outpatient": float(fact.loc[op_mask, "reimbursed"].sum()),
        "providers_in_claims": int(fact["Provider"].nunique()),
        "beneficiaries_in_claims": int(fact["BeneID"].nunique()),
        "beneficiaries_dim": int(bene["BeneID"].nunique()),
        "beneficiaries_without_claims": int(
            len(set(bene["BeneID"]) - set(fact["BeneID"]))
        ),
        "states": int(bene["State"].nunique()),
        "counties": int(bene["County"].nunique()),
        "claims_zero_reimbursed": int((fact["reimbursed"].fillna(0.0) == 0).sum()),
        "claims_null_provider": int(fact["Provider"].isna().sum()),
        "los_mean": round(float(ip_los.mean()), 2),
        "los_max": int(ip_los.max()),
        "los_null": int(ip_los.isna().sum()),
        "date_min": fact["ClaimStartDt"].min().strftime("%Y-%m-%d"),
        "date_max": fact["ClaimStartDt"].max().strftime("%Y-%m-%d"),
        "deductible_zero_share": round(
            float((fact["deductible"].fillna(0.0) == 0).mean()), 4
        ),
    }


def write_json(path: pathlib.Path, payload: dict[str, Any]) -> None:
    """Serialize a dictionary to JSON, creating parent directories if needed."""
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2, default=str), encoding="utf-8")


def write_csv(df: pd.DataFrame, path: pathlib.Path, index: bool = False) -> None:
    """Write a DataFrame to CSV, creating parent directories if needed."""
    path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(path, index=index)
