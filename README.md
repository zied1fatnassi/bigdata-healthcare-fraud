# Healthcare Provider Fraud & Hospital Stay BI

**End-to-End Lakehouse, Machine Learning, Interactive Isometric Explorer, and Clinical Business Intelligence Platform**

---

## Executive & Clinical Summary

Healthcare payers reimburse millions of inpatient and outpatient claims annually, where a small minority of providers generate disproportionate financial exposure through phantom billing, upcoded diagnostic severity, excessive stay durations, and fragmented outpatient churn. Manual chart audit at scale is operationally infeasible: across the **5,410** labelled Medicare providers analyzed here (**558,211** claims totaling **$556,543,140**), the **506** providers flagged for potential fraud (**9.35%**) account for **$295.68M** (**53.1%**) of all labelled reimbursements—an **11.0x** per-provider spend asymmetry (**$584,350** vs. **$53,194**).

This platform integrates five verified subsystems into a fully reproducible, cross-platform engineering stack designed for **physicians, healthcare auditors, academic researchers, and data/ML engineers**:

1. **Distributed Big Data Lakehouse (Docker · HDFS · YARN · Apache Hive 2.3.2):** A 9-container cluster ingesting **9 raw CSV datasets** (**136.1 MB** decimal / **129.8 MiB** in HDFS with **2x block replication**) through a three-tier **Medallion architecture** (`bronze` external CSV -> `silver` deduplicated ORC -> `gold` partitioned Star Schema across **693,603** combined Train+Test claims and **$689.4M** in reimbursements), verified by automated SQL integrity gates and live DataNode failover recovery.
2. **Leakage-Free Machine Learning (`scikit-learn` 1.9.1):** Three complementary paradigms evaluated on strict stratified **70% / 15% / 15%** splits:
   - **Supervised Fraud Classification** (`LogisticRegression` vs. `RandomForestClassifier`, validation-tuned threshold `0.85`): **0.9493 ROC-AUC**, **0.6624 F1**, identifying **$416.4M** in expected risk-weighted portfolio stake.
   - **Supervised Length-of-Stay Regression** (`HistGradientBoostingRegressor` on real Medicare inpatient claims vs. `RandomForestRegressor` on the Microsoft clinical benchmark): **3.212 days MAE** (**R² 0.2269**) vs. **0.421 days MAE** (**R² 0.9147**), quantifying the predictive gap between administrative claims and bedside clinical acuity.
   - **Unsupervised Beneficiary Risk Stratification** (K-Means across **138,556** patients, optimal `k = 3`, silhouette **0.5511**): isolating **11,374** high-risk multi-chronic patients (**8.2%**) driving **~$313.0M** in annual inpatient spend.
3. **Interactive 3D Isometric Anatomy Explorer ([`healthcare-fraud-anatomy.html`](healthcare-fraud-anatomy.html)):** A self-contained, zero-network **568.9 KiB** (`582,524` bytes) interactive architectural console (**Model HF-8V**, **10 subsystems / 20 inspectable parts**) featuring exploded disassembly (`E`), an empirical 101-step What-If threshold potentiometer, live DataNode failover simulation, dark/light WCAG AA themes, and keyboard navigation.
4. **Power BI Decision-Support Model ([`powerbi/`](powerbi/POWERBI_BUILD.md)):** A cycle-free star-schema data model uniting Hive Gold exports and ML scoring CSVs (`data/gold/`), complete with What-If threshold triage measures, risk tiering, and four executive/clinical pages.
5. **Automated Verification Suites (`tests/`, `scripts/test_e2e_anatomy.mjs`, `scripts/20_run_sql.sh`):** **16/16** Python `pytest` checks, **135/135** headless Chrome Playwright E2E assertions (plus **135/135** `--self-test`), and **7** Hive Gold integrity & uniqueness gates.

**Complete Technical & Clinical Monograph:** [`GUIDE.md`](GUIDE.md) | Printable [`GUIDE.pdf`](GUIDE.pdf) | Editable [`GUIDE.docx`](GUIDE.docx) | One-page [`README.pdf`](README.pdf)

---

## Verified Metrics & Live Pipeline Results

All figures below were directly observed in live pipeline executions in this workspace (`reports/*.json`, `data/gold/*.csv`, Hive KPI outputs, `pytest`, and Playwright E2E).

| Subsystem & Metric | Observed Value | Artifact / Verification Source |
|---|---|---|
| Labelled Medicare cohort (`Train` split) | **558,211** claims (**40,474** IP / **517,737** OP), **$556,543,140**, **5,410** providers (**506** fraud = **9.35%**), **138,556** patients | `reports/data_profile.json` |
| Combined Hive Warehouse (`Train + Test`) | **693,603** claims (**50,025** IP / **643,578** OP), **$689.4M** total (**$295.68M** fraud, **$260.86M** legit, **$132.86M** test), **6,763** providers, **148,072** deduplicated patients, **399** dates | `sql/03_gold_star_schema.hql`, `sql/04_kpis_and_export.hql` |
| Hive Gold integrity & uniqueness gates | **0** orphan keys, **0** negative amounts, **0** invalid LOS, **0** unmatched dims, **0** duplicate keys | `scripts/20_run_sql.sh` |
| HDFS Bronze storage & fault tolerance | **129.8 MiB** raw (**259.6 MiB** at `2x` replication), live `datanode2` stop/read/recovery -> **0** missing/under-replicated blocks | `scripts/10_ingest_hdfs.sh`, `scripts/99_demo_fault_tolerance.sh` |
| Fraud classification (`LogisticRegression`, 812 test providers) | Threshold **0.85**, ROC-AUC **0.9493**, PR-AUC **0.7246**, F1 **0.6624**, Prec **0.6420**, Rec **0.6842**, CM `[[707, 29], [24, 52]]` | `reports/classification_metrics.json` |
| Expected risk-weighted portfolio stake (`5,410` providers) | **$416,396,009.41** (`$416.4M`); at `t = 0.85`: **538** flagged (**9.94%**), **$342.1M** billed spend | `data/gold/fact_provider_risk.csv` |
| LOS regression — Medicare inpatient (`40,474` claims) | Test MAE **3.212 d**, RMSE **4.999 d**, R² **0.2269** (`6,072` test predictions exported) | `reports/regression_metrics.json` |
| LOS regression — Microsoft benchmark (`100,000` stays) | Test MAE **0.421 d**, RMSE **0.685 d**, R² **0.9147** | `reports/regression_metrics.json` |
| Patient risk clustering (`138,556` patients) | K-Means **`k = 3`**, silhouette **0.5511** (`125,761` watch-list / `11,374` high-risk **$313M** IP / `1,421` deceased) | `reports/clustering_metrics.json` |
| Automated testing | **16/16** Python `pytest` + **135/135** Playwright E2E (`9.81s–11.35s`, 0 errors) + **135/135** `--self-test` | `tests/`, `scripts/test_e2e_anatomy.mjs` |

---

## Repository Structure

```text
bigdata-healthcare-fraud/
├── GUIDE.md                         Comprehensive technical & clinical monograph
├── GUIDE.pdf / GUIDE.docx / README.pdf  Compiled print and Word deliverables
├── healthcare-fraud-anatomy.html    Offline interactive 3D isometric explorer (568.9 KiB)
├── Makefile                         Linux/WSL orchestration targets
├── requirements.txt                 Pinned cross-platform Python dependencies
├── data/
│   ├── raw/                         8 CMS Medicare CSVs + Microsoft LengthOfStay.csv (git-ignored)
│   └── gold/                        10 exported CSVs: 5 Hive Star Schema + 5 ML outputs (git-ignored)
├── docker/
│   ├── docker-compose.yml           9-container Hadoop 3.2.1 + Hive 2.3.2 + PostgreSQL stack
│   ├── hadoop.env                   HDFS 128 MB / 2x replication, YARN 6,144 MB, MRAppMaster envs
│   └── hive.env                     PostgreSQL metastore JDBC, Thrift URI, MapReduce engine
├── sql/
│   ├── 00_databases.hql             Medallion schemas: bronze, silver, gold
│   ├── 01_bronze_tables.hql         9 external STRING tables (OpenCSVSerde, skip header)
│   ├── 02_silver_tables.hql         Deduplicated ORC layer, 1/2->1/0 recoding, LOS derivation
│   ├── 03_gold_star_schema.hql      Star schema + 20-feature SQL table + 7 quality gates
│   └── 04_kpis_and_export.hql       6 executive/audit KPIs + HDFS CSV directory exports
├── ml/
│   ├── common.py                    Schema-validated ingestion & Silver/Gold feature parity
│   ├── 02_classification.py         Stratified 70/15/15 LR & RF training, val threshold tuning
│   ├── 03_regression_los.py         Leakage-free ColumnTransformer LOS regressors
│   └── 04_clustering.py             Standardized K-Means (k=2..8) cohort profiling
├── tests/                           Automated pytest suite (unit, leakage, schema, invariants)
├── reports/                         Verified JSON metric artifacts & feature_importance.csv
├── powerbi/
│   ├── POWERBI_BUILD.md             9-table star schema model, relationships, 4 report pages
│   ├── DAX_measures.md              Production DAX measures, calculated columns & date table
│   └── theme_healthfraud.json       Clinical teal (#0F766E) & risk red (#E11D48) Power BI theme
├── docs/print.css                   A4 WeasyPrint stylesheet for GUIDE.pdf & README.pdf
└── scripts/
    ├── 00_check_prereqs.sh          Cross-platform Docker, RAM, disk, port & CSV checks
    ├── 10_ingest_hdfs.sh            HDFS Bronze upload (128m or 16m block demo) & fsck map
    ├── 20_run_sql.sh                Hive 00..04 execution + automated quality/uniqueness gates
    ├── 30_export_gold.sh            HDFS Gold directory merge + column-validated CSV export
    ├── 40_run_ml.sh / 40_run_ml.ps1 Cross-platform ML pipeline runners
    ├── 50_build_docs.sh / build_docs.ps1  Pandoc + WeasyPrint PDF/DOCX builders
    ├── 99_demo_fault_tolerance.sh   Live DataNode failover, read verification & auto-recovery
    ├── run_pipeline.ps1             Windows PowerShell master orchestrator (WSL2 / Git Bash)
    ├── build_anatomy.mjs            Deterministic generator for healthcare-fraud-anatomy.html
    ├── test_e2e_anatomy.mjs         Playwright headless Chrome 4-tier E2E suite (135 checks)
    └── anatomy_kit/                 Isometric projection, lathe, tube, WebGL & audit primitives
```

---

## Cross-Platform Quickstart

### Prerequisites

- **Compute & Memory:** 8 GB free RAM recommended (>= 6 GB available for the 9-container Hadoop/Hive stack).
- **Containers:** Docker Engine + Docker Compose v2 (Docker Desktop on Windows/WSL2 or native Docker CE on Linux).
- **Python & Node.js:** Python 3.12+ (`.venv` via `requirements.txt`) for ML/pytest; Node.js 18+ for rebuilding/testing the interactive Anatomy HTML; `uv` (or `pandoc` + `weasyprint`) for PDF/DOCX compilation.
- **Power BI Desktop:** Native Windows installation for opening/authoring `.pbix` dashboards from `data/gold/`.

### Windows (PowerShell + WSL2 Ubuntu)

```powershell
.\scripts\run_pipeline.ps1 -Step check
.\scripts\run_pipeline.ps1 -Step all
.\scripts\40_run_ml.ps1 -RunTests
node scripts/build_anatomy.mjs
node scripts/test_e2e_anatomy.mjs
.\scripts\build_docs.ps1
```

### Linux / WSL2 / Git Bash

```bash
make check
make up
make ingest
make sql
make export
make fault
./scripts/40_run_ml.sh
.venv/bin/python -m pytest tests -v
node scripts/build_anatomy.mjs
node scripts/test_e2e_anatomy.mjs
./scripts/50_build_docs.sh
```

> Open [`healthcare-fraud-anatomy.html`](healthcare-fraud-anatomy.html) directly in any modern browser (`file://`) for offline exploration—zero server or internet access required.
