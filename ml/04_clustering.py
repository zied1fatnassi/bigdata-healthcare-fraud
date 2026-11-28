from __future__ import annotations

import argparse
import json
import logging
import pathlib
import sys
from typing import Any

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.impute import SimpleImputer
from sklearn.metrics import silhouette_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from common import (
    CHRONIC_COLS,
    GOLD,
    RANDOM_SEED,
    REPORTS,
    clean_beneficiary,
    configure_logging,
    load_raw,
    write_csv,
    write_json,
)

LOGGER = configure_logging("ml.clustering")

FEATS = [
    "age",
    "n_chronic",
    "annual_reimb",
    "ip_reimb",
    "op_reimb",
    "renal_disease",
    "is_deceased",
]


def label_cluster_profile(row: pd.Series) -> str:
    """Assign a clinical profile name from cluster summary statistics."""
    if row["pct_deceased"] > 0.5:
        return "End-of-life / deceased cohort"
    if row["mean_n_chronic"] >= 5 and row["mean_ip_reimb"] > 5000:
        return "High-risk multi-chronic (heavy inpatient)"
    if row["mean_n_chronic"] >= 3:
        return "Chronic watch-list"
    if row["mean_ip_reimb"] > 2000:
        return "Sporadic high-cost"
    return "Low-risk routine"


def summarize_clusters(b: pd.DataFrame) -> pd.DataFrame:
    """Compute per-cluster patient counts, spend averages, and condition prevalences."""
    prof = b.groupby("cluster").agg(
        n_patients=("BeneID", "size"),
        mean_age=("age", "mean"),
        mean_n_chronic=("n_chronic", "mean"),
        mean_ip_reimb=("ip_reimb", "mean"),
        mean_op_reimb=("op_reimb", "mean"),
        pct_deceased=("is_deceased", "mean"),
        pct_renal=("renal_disease", "mean"),
    )
    for col in CHRONIC_COLS:
        prof[f"pct_{col.replace('ChronicCond_', '')}"] = b.groupby("cluster")[col].mean()
    prof = prof.round(3).reset_index()
    prof["profile"] = prof.apply(label_cluster_profile, axis=1)
    return prof


def run_clustering(
    raw_dir: pathlib.Path | None = None,
    gold_dir: pathlib.Path | None = None,
    reports_dir: pathlib.Path | None = None,
    k_min: int = 2,
    k_max: int = 8,
    random_state: int = RANDOM_SEED,
    sample_size: int = 20000,
) -> dict[str, Any]:
    """Cluster Medicare beneficiaries with K-Means and choose k via silhouette score."""
    if k_min < 2 or k_max < k_min:
        raise ValueError("Require 2 <= k_min <= k_max")
    gold = gold_dir if gold_dir is not None else GOLD
    reports = reports_dir if reports_dir is not None else REPORTS

    LOGGER.info("Loading and cleaning Train beneficiary dimension")
    bene = clean_beneficiary(load_raw("Train", raw_dir=raw_dir)["bene"])
    b = bene.dropna(subset=["age"]).copy()
    if len(b) < k_max:
        raise ValueError(f"Need at least {k_max} valid beneficiaries, got {len(b)}")

    raw_features = b[FEATS].replace([np.inf, -np.inf], np.nan)
    scaler = Pipeline(
        [
            ("imputer", SimpleImputer(strategy="constant", fill_value=0.0)),
            ("scaler", StandardScaler()),
        ]
    )
    X = scaler.fit_transform(raw_features)

    sil_sample = min(sample_size, len(b))
    scores: dict[int, float] = {}
    models: dict[int, KMeans] = {}
    for k in range(k_min, k_max + 1):
        km = KMeans(n_clusters=k, random_state=random_state, n_init=10).fit(X)
        score = silhouette_score(
            X, km.labels_, sample_size=sil_sample, random_state=random_state
        )
        scores[k] = round(float(score), 4)
        models[k] = km
        LOGGER.info("Evaluated k=%d silhouette=%.4f", k, scores[k])

    best_k = max(scores, key=lambda k: scores[k])
    b["cluster"] = models[best_k].labels_
    prof = summarize_clusters(b)

    write_csv(
        b[["BeneID", "cluster", *FEATS]],
        gold / "dim_beneficiary_clusters.csv",
        index=False,
    )
    write_csv(prof, gold / "dim_cluster_profiles.csv", index=False)

    payload: dict[str, Any] = {
        "n_patients": int(len(b)),
        "silhouette_by_k": {str(k): v for k, v in scores.items()},
        "chosen_k": int(best_k),
        "silhouette": scores[best_k],
        "profiles": prof.to_dict(orient="records"),
    }
    write_json(reports / "clustering_metrics.json", payload)
    return payload


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    """Parse CLI arguments for patient risk clustering."""
    parser = argparse.ArgumentParser(
        description="Cluster Medicare beneficiaries into clinical risk profiles."
    )
    parser.add_argument("--raw-dir", type=pathlib.Path, default=None)
    parser.add_argument("--gold-dir", type=pathlib.Path, default=None)
    parser.add_argument("--reports-dir", type=pathlib.Path, default=None)
    parser.add_argument("--k-min", type=int, default=2)
    parser.add_argument("--k-max", type=int, default=8)
    parser.add_argument("--seed", type=int, default=RANDOM_SEED)
    parser.add_argument(
        "--log-level",
        default="INFO",
        choices=["DEBUG", "INFO", "WARNING", "ERROR"],
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    """Run beneficiary clustering and print verified metrics as JSON."""
    args = parse_args(argv)
    LOGGER.setLevel(getattr(logging, args.log_level))
    try:
        payload = run_clustering(
            raw_dir=args.raw_dir,
            gold_dir=args.gold_dir,
            reports_dir=args.reports_dir,
            k_min=args.k_min,
            k_max=args.k_max,
            random_state=args.seed,
        )
    except Exception as exc:
        LOGGER.exception("Clustering pipeline failed: %s", exc)
        return 1
    print(json.dumps(payload, indent=2, default=str))
    return 0


if __name__ == "__main__":
    sys.exit(main())
