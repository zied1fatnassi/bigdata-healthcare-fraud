---
title: "Healthcare Provider Fraud & Hospital Stay BI"
subtitle: "Technical & Clinical Monograph — HDFS · YARN · Hive Medallion · Machine Learning · Interactive Anatomy · Power BI"
author: "Big Data Healthcare Analytics Engineering Platform"
date: "Verified Production Release"
lang: en
---

## 1. Executive & Clinical Overview

Healthcare reimbursement systems process hundreds of thousands of institutional and ambulatory claims annually under asymmetric information: payers observe diagnostic codes, billing amounts, and dates of service, whereas clinical severity resides inside hospital charts. Within this environment, a small subset of billing entities accounts for outsized financial leakage through **phantom procedures** (billing services never rendered), **upcoding** (inflating Diagnosis-Related Group complexity or inpatient stay durations), **duplicate or impossible episodes**, and **excessive per-beneficiary outpatient churn**.

Across the **5,410** labelled Medicare providers in the CMS benchmark cohort (**558,211** claims totaling **$556,543,140**), empirical audit profiling demonstrates extreme concentration:

- **506** providers flagged as potentially fraudulent (**9.35%**) generate **$295.68M** in reimbursed spend (**$584,350** per provider), representing **53.1%** of total labelled expenditures.
- **4,904** non-fraudulent providers (**90.65%**) generate **$260.86M** (**$53,194** per provider)—an **11.0x** per-provider financial asymmetry.

Manual retrospective chart review cannot scale to hundreds of thousands of claims, yet naïve automated flagging creates severe clinical and operational harm by overwhelming Special Investigations Units (SIUs) with false positives on legitimate tertiary-care centers treating complex, multimorbid patients. Accordingly, this platform unifies five production subsystems:

1. **Fault-Tolerant Big Data Lakehouse (`docker/`, `sql/`, `scripts/`):** A 9-container Hadoop 3.2.1 + Apache Hive 2.3.2 stack implementing HDFS block replication (`2x`) and a three-tier **Medallion architecture** (`bronze` -> `silver` -> `gold` Star Schema) over **693,603** combined Train and Test Medicare claims (**$689.4M** total reimbursed) plus **100,000** clinical stay episodes.
2. **Leakage-Free Machine Learning (`ml/`, `reports/`):** Stratified **70% / 15% / 15%** modelling across all three core ML paradigms—supervised provider fraud classification (**ROC-AUC 0.9493**, **F1 0.6624** at validation-tuned threshold **0.85**), supervised length-of-stay regression comparing claims-only administrative limits (**MAE 3.212 days**, **R² 0.2269**) against clinical EHR features (**MAE 0.421 days**, **R² 0.9147**), and unsupervised K-Means patient risk stratification (`k = 3`, silhouette **0.5511**).
3. **Interactive 3D Isometric Anatomy Explorer (`healthcare-fraud-anatomy.html`):** A self-contained, zero-network **568.9 KiB** architectural inspection console (**Model HF-8V**, **10 subsystems / 20 precision components**) connecting live telemetry, exploded disassembly, DataNode failover simulation, and an empirical **101-step What-If threshold potentiometer**.
4. **Power BI Decision-Support Semantic Model (`powerbi/`):** A cycle-free star schema combining Hive Gold exports and ML risk scores with DAX accuracy/exposure measures, calculated risk tiers, and four clinical/investigative pages.
5. **Automated Verification Suites (`tests/`, `scripts/test_e2e_anatomy.mjs`, `scripts/20_run_sql.sh`):** **16/16** Python `pytest` invariants, **135/135** headless Chrome Playwright E2E assertions (`+ 135/135 --self-test`), and **7** Hive Gold integrity & duplicate-key checks.

---

## 2. System Architecture & the 8 Vs of Big Data

### 2.1 End-to-End Platform Topology

```text
+---------------------------------------------------------------------------------+
|                         HOST WORKSTATION (Windows + WSL2 / Linux)               |
|                                                                                 |
|  data/raw/ (9 CSVs, 136.1 MB)                                                   |
|     |                                                                           |
|     +---> [HDFS /data/bronze] ---> [Hive Silver ORC] ---> [Hive Gold Star]      |
|     |      2 DataNodes (2x repl)    Dedup + 1/2->1/0       5 ORC Tables         |
|     |      128 MB / 16 MB blocks    LOS + Type Casting     7 Quality Gates      |
|     |                                                           |               |
|     +---> [Python ML Pipeline (scikit-learn)]                   v               |
|     |      Classification · Regression · Clustering -----> data/gold/*.csv      |
|     |                                                      (10 CSVs total)      |
|     v                                                           |               |
|  reports/*.json + feature_importance.csv                        v               |
|     |                                                  Power BI Desktop         |
|     +---> [scripts/build_anatomy.mjs] ---------> healthcare-fraud-anatomy.html  |
+---------------------------------------------------------------------------------+
```

### 2.2 Mapping the 8 Vs of Big Data

| Dimension | Empirical Evidence in This Platform | Subsystem Anchor |
|---|---|---|
| **Volume** | **693,603** combined Medicare claims (**558,211** Train + **135,392** Test) plus **100,000** clinical stay records; **136.1 MB** decimal (**129.8 MiB** in HDFS) stored across **2x** replicas (**259.6 MiB** physical cluster footprint; **14 blocks x 2 replicas = 28 replicas** under `16m` splitting). | `scripts/10_ingest_hdfs.sh` |
| **Variety** | Relational multi-table Medicare claims (inpatient, outpatient, beneficiary demographics, provider labels), clinical laboratory/vital encounter data (`LengthOfStay.csv`), compressed columnar ORC warehouse partitions, structured JSON metric artifacts, and standalone interactive SVG/HTML telemetry. | `sql/01_bronze_tables.hql`, `sql/02_silver_tables.hql` |
| **Velocity** | Temporal claim arrival spanning **14 monthly cohorts** (`2008-11` through `2009-12`, **399** active service dates), processed through idempotent batch ingestion pipelines extensible to Kafka/Structured Streaming. | `sql/04_kpis_and_export.hql` |
| **Veracity** | Systematic remediation of raw clinical data anomalies: **1/2 -> 1/0** chronic flag recoding, **54,452** cross-split duplicate `BeneID` records eliminated in Silver, `'NA'`/`'5+'` string normalization, **20,653** zero-reimbursement claims (**3.70%**), and **89.14%** zero-deductible claims. | `sql/02_silver_tables.hql`, `ml/common.py` |
| **Value** | Isolating **506** fraudulent providers accounting for **$295.68M** (**53.1%** of labelled spend), quantifying **$416.4M** in expected risk-weighted portfolio stake, and identifying **11,374** high-risk beneficiaries (**8.2%**) concentrating **~$313.0M** in annual inpatient costs. | `reports/*.json`, `powerbi/` |
| **Visualization** | Four-page Power BI semantic cockpit with interactive What-If threshold slider (`0.00..1.00`) paired with the offline **Model HF-8V** 3D isometric explorer (`healthcare-fraud-anatomy.html`). | `powerbi/POWERBI_BUILD.md`, `scripts/build_anatomy.mjs` |
| **Variability** | Supporting three distinct analytical paradigms over shared Gold entities while letting investigator workload and precision/recall vary dynamically with the operating threshold. | `ml/02..04_*.py`, `powerbi/DAX_measures.md` |
| **Validity** | Leakage-free stratified **70/15/15** validation, pipeline-scoped preprocessing, **7** Hive Gold referential/domain gates (`0` errors), **0** duplicate keys, **16/16** `pytest` invariants, and **135/135** Playwright E2E assertions. | `tests/`, `scripts/20_run_sql.sh`, `scripts/test_e2e_anatomy.mjs` |

---

## 3. Dataset Inventory & Raw Quality Remediation

### 3.1 Verified Raw Dataset Inventory (`data/raw/`)

All row counts below were measured directly from `data/raw/*.csv` by `scripts/00_check_prereqs.sh` and verified inside `bronze.*` Hive external tables:

| File (`data/raw/`) | Data Rows | Columns | Domain Role |
|---|---|---|---|
| `Train-1542865627584.csv` | **5,410** | 2 | Labelled providers (`Yes` = **506** / **9.35%**, `No` = **4,904** / **90.65%**) |
| `Train_Beneficiarydata-1542865627584.csv` | **138,556** | 25 | Beneficiary demographics, 11 chronic conditions, annual IP/OP spend |
| `Train_Inpatientdata-1542865627584.csv` | **40,474** | 30 | Hospital admissions, discharge dates, DRG/ICD-9 codes, physicians, spend |
| `Train_Outpatientdata-1542865627584.csv` | **517,737** | 27 | Ambulatory clinic visits without admission/discharge dates |
| `Test-1542969243754.csv` | **1,353** | 1 | Unlabelled evaluation provider IDs (`is_fraud = -1` in Gold) |
| `Test_Beneficiarydata-1542969243754.csv` | **63,968** | 25 | Test cohort beneficiaries (shares **54,452** IDs with Train) |
| `Test_Inpatientdata-1542969243754.csv` | **9,551** | 30 | Test cohort inpatient admissions |
| `Test_Outpatientdata-1542969243754.csv` | **125,841** | 27 | Test cohort outpatient visits |
| `LengthOfStay.csv` | **100,000** | 28 | Microsoft clinical encounter benchmark (labs, vitals, comorbidities, LOS `1–17 d`) |

### 3.2 Cohort Scope: Labelled ML Cohort vs. Combined Warehouse

Understanding the distinction between the **Train ML cohort** and the **combined Hive Gold warehouse** prevents misinterpreting downstream tables:

- **Labelled Medicare Cohort (`Train` split — `reports/data_profile.json`, `ml/*.py`):** Covers **558,211** claims (**40,474** inpatient totaling **$408,297,020**; **517,737** outpatient totaling **$148,246,120**; grand total **$556,543,140**), **5,410** providers, and **138,556** beneficiaries across **52** states and **314** counties (`2008-11-27` to `2009-12-31`, inpatient mean LOS **6.67** days, max **36** days, **20,653** zero-reimbursed claims = **3.70%**, **89.14%** zero-deductible claims).
- **Combined Medicare Warehouse (`Train + Test` — Hive `silver.*` & `gold.*`):** Unions Train and Test sources into **693,603** claims (**50,025** inpatient totaling **$504.81M**, mean LOS **6.69** days, min **1**, max **36**; **643,578** outpatient) across **6,763** providers (**5,410** labelled + **1,353** unlabelled `-1`), **148,072** deduplicated beneficiaries, and **399** claim dates totaling **$689.4M**.

### 3.3 Critical Data-Quality Remediations

1. **Chronic Condition Coding (`1 / 2` -> `1 / 0`):** CMS encodes chronic conditions as `1 = Present`, `2 = Absent`. Without recoding (`CASE WHEN trim(col) = '1' THEN 1 ELSE 0 END`), summing the 11 indicators assigns healthy beneficiaries scores of 11–22. Both `sql/02_silver_tables.hql` and `ml/common.py` normalize all 11 flags to binary `1 / 0`.
2. **Cross-Split Beneficiary Deduplication (`202,524` -> `148,072`):** Because **54,452** beneficiaries appear in both `Train_Beneficiarydata` and `Test_Beneficiarydata`, a naive `UNION ALL` creates duplicate primary keys in `dim_beneficiary` and invalidates Power BI `*:1` joins. `sql/02_silver_tables.hql` resolves this via `ROW_NUMBER() OVER (PARTITION BY u.beneid ORDER BY u.split_priority ASC) WHERE rn = 1`.
3. **CSV Quote Stripping & Header Retention on `LIKE` Tables:** Raw CSVs quote text fields (`"CLM46614"`), requiring `OpenCSVSerde`. Furthermore, Hive `CREATE TABLE ... LIKE` does not reliably inherit `skip.header.line.count=1` across all versions, which was explicitly standardized so Bronze counts match raw CSV line counts exactly.
4. **Length-of-Stay Semantics & String Null Normalization:** Inpatient stay duration is defined as `datediff(discharge_date, admission_date) + 1` (same-day admission/discharge = `1` day, bounded to `1..365`, and strictly `NULL` on outpatient claims so clinic visits never bias average stay calculations). Literal `'NA'` tokens in physician IDs and diagnosis codes are converted to `NULL` before counting distinct signing physicians (`n_physicians`), and `rcount='5+'` in `LengthOfStay.csv` is stripped via `regexp_replace(..., '\\+', '')`.
5. **Reproducible Age Reference Date:** Beneficiary age is anchored to `2009-12-31` (the final date of the claims window) rather than `CURRENT_DATE()`, ensuring deterministic reproducibility across execution years.

---

## 4. Big Data Stack, HDFS Block Storage & Fault Tolerance

### 4.1 Containerized Cluster Topology (`docker/docker-compose.yml`)

The cluster runs **9 coordinated services** on a dedicated bridge network (`healthfraud`):

| Container | Role | Host Port | Key Configuration (`hadoop.env` / `hive.env`) |
|---|---|---|---|
| `namenode` | HDFS Master (metadata: `fsimage` + edits) | `9870` (UI) | `fs.defaultFS=hdfs://namenode:9000` (RPC kept internal to avoid host port `9000` collision) |
| `datanode1` | HDFS Storage Worker 1 | Internal (`9864`/`9866`) | Persistent volume `datanode1:/hadoop/dfs/data`; `dfs.replication=2`; `1s` heartbeat |
| `datanode2` | HDFS Storage Worker 2 | Internal (`9864`/`9866`) | Persistent volume `datanode2:/hadoop/dfs/data`; `dfs.namenode.heartbeat.recheck-interval=3000` |
| `resourcemanager` | YARN Cluster Scheduler (`CapacityScheduler`) | `8088` (UI) | `FileSystemRMStateStore`; `start_period: 60s` healthcheck |
| `nodemanager` | YARN Compute Worker | Internal | `6,144 MB` container RAM; `2,048 MB` Map & Reduce containers; `-Xmx1536m` child opts |
| `historyserver` | YARN MapReduce History & Timeline Service | `19888` -> `8188` | LevelDB timeline store (`historyserver:10200` / `8188`) |
| `hive-metastore-postgresql` | Relational Catalog Store (PostgreSQL) | Internal (`5432`) | `pg_isready -U hive -d metastore` healthcheck |
| `hive-metastore` | Hive Metadata Thrift Server | Internal (`9083`) | `thrift://hive-metastore:9083`; `warehouse_dir=hdfs://namenode:9000/user/hive/warehouse` |
| `hiveserver2` | Hive JDBC / Beeline Execution Endpoint | `10000` (JDBC) | `hive.execution.engine=mr`; mounts `../sql:/sql:ro` and `../data/gold:/data/gold` |

Critical cluster hardening applied and verified on Hadoop 3.2.1 / Hive 2.3.2:

- Added `HADOOP_MAPRED_HOME=/opt/hadoop-3.2.1` to `yarn.app.mapreduce.am.env`, `mapreduce.map.env`, and `mapreduce.reduce.env` so YARN `MRAppMaster` containers resolve their runtime classpath cleanly.
- Configured `CORE_CONF_hadoop_proxyuser_root_hosts=*` and `groups=*` plus `mapreduce.client.submit.file.replication=2` matching the two-DataNode topology.
- Converted `depends_on` conditions across `resourcemanager`, `nodemanager`, `historyserver`, `hive-metastore`, and `hiveserver2` to deterministic healthchecks paired with active readiness polling in `scripts/10_ingest_hdfs.sh`, `20_run_sql.sh`, and `30_export_gold.sh`.

### 4.2 HDFS Block Arithmetic & Live Fault-Tolerance Verification

Running `./scripts/10_ingest_hdfs.sh 128m` uploads all 9 raw CSVs to `/data/bronze/<table>/part-000.csv` (**129.8 MiB** logical payload -> **259.6 MiB** physical usage under `dfs.replication=2`). The largest input, `Train_Outpatientdata` (**77,391,090 bytes**), fits inside **1 block** at `128m` (`Live_repl=2`, `HEALTHY`). Under `./scripts/10_ingest_hdfs.sh 16m`, that file splits into **5 blocks** (`ceil(77,391,090 / 16,777,216) = 5`), expanding the Bronze layer to **14 blocks** (**28 block replicas** across `datanode1` and `datanode2`).

`scripts/99_demo_fault_tolerance.sh` executes a live automated resilience test against `/data/bronze/train_outpatient/part-000.csv`:

1. **Baseline:** Confirms `Live datanodes (2)` and `Live_repl=2` (`HEALTHY`).
2. **Induced Node Failure (`docker stop datanode2`):** Waits until `Live datanodes (1)` and `Dead datanodes (1)` are detected via fast 1s heartbeats (`recheck-interval=3000`). `hdfs fsck` reports `Missing internal blocks: 0` because `datanode1` retains a complete replica.
3. **Read Continuity:** `hdfs dfs -cat /data/bronze/train_outpatient/part-000.csv` succeeds with zero interruption while `datanode2` is offline.
4. **Self-Healing Recovery (`docker start datanode2`):** Waits for `Live datanodes (2)` and verifies `Under-replicated blocks: 0`, `Missing blocks: 0`, and `/data` status `HEALTHY`.

---

## 5. Medallion SQL Pipeline, Star Schema & Quality Gates

### 5.1 Three-Layer Medallion Execution (`sql/00..04.hql`)

| Layer | Script | Storage & SerDe | Verified Tables & Row Counts |
|---|---|---|---|
| **Databases** | `00_databases.hql` | HDFS `/data/bronze`, `/data/silver`, `/data/gold` | `bronze`, `silver`, `gold` |
| **Bronze** | `01_bronze_tables.hql` | `EXTERNAL TABLE`, `STRING`, `OpenCSVSerde` | `train_labels` (**5,410**), `test_labels` (**1,353**), `train_beneficiary` (**138,556**), `test_beneficiary` (**63,968**), `train_inpatient` (**40,474**), `test_inpatient` (**9,551**), `train_outpatient` (**517,737**), `test_outpatient` (**125,841**), `length_of_stay` (**100,000**) |
| **Silver** | `02_silver_tables.hql` | Typed, cleaned, deduplicated **ORC** | `beneficiary` (**148,072**), `inpatient_claims` (**50,025**), `outpatient_claims` (**643,578**), `provider_label` (**5,410**), `hospital_stay` (**100,000**) |
| **Gold** | `03_gold_star_schema.hql` | Star Schema **ORC** (`fact_claims` partitioned by `claim_type`) | `fact_claims` (**693,603**), `dim_beneficiary` (**148,072**), `dim_provider` (**6,763**), `dim_date` (**399**), `fact_provider_features` (**6,763**) |

### 5.2 Gold Star Schema Design & Partitioning Rationale

```text
                      dim_date (399 rows)
                             |
dim_beneficiary (148,072) -- fact_claims (693,603) -- dim_provider (6,763)
                             |
                   fact_provider_features (6,763 rows x 21 cols)
```

Separating facts and dimensions delivers three architectural benefits:

1. **Prevention of Target Amplification & Leakage:** `is_fraud` is a provider-level audit label (`1` = Fraud, `0` = Legit, `-1` = Unlabelled Test). Storing it exclusively on `dim_provider` avoids replicating provider labels across hundreds of thousands of claim lines.
2. **Partition Pruning (`claim_type`):** Partitioning `fact_claims` into `Inpatient` (**50,025** rows) and `Outpatient` (**643,578** rows) allows inpatient capacity queries to skip 92.8% of records at the HDFS directory level.
3. **Columnar Compression & Dictionary Encoding (ORC):** Eliminates wide denormalized CSV scans during analytical aggregations while exporting clean `NULL DEFINED AS ''` CSVs for Power BI via `scripts/30_export_gold.sh`.

> **Schema Note (`fact_provider_features` vs. `dim_provider_ml`):** Hive `gold.fact_provider_features` exports **21 columns** (`provider` + **20** SQL aggregates), whereas `ml/common.py` computes **21** features (adding `median_reimbursed`) in `dim_provider_ml.csv` (**23** columns) and `fact_provider_risk.csv` (**27** columns).

### 5.3 Automated Quality Gates & Verified Hive KPIs

`scripts/20_run_sql.sh` enforces **7 integrity assertions** and **5 table-level uniqueness checks** on `gold.*` (`0\t0\t0\t0\t0\t0\t0` and `DUP_OUT=0`):

- `orphan_bene = 0`, `orphan_provider = 0`, `orphan_date = 0`, `negative_amounts = 0`, `bad_los = 0`, `unmatched_bene = 0`, `unmatched_provider = 0`.
- `COUNT(*) - COUNT(DISTINCT key) = 0` across `fact_claims`, `dim_beneficiary`, `dim_provider`, `dim_date`, and `fact_provider_features`.

Verified KPI summary from `sql/04_kpis_and_export.hql`:

| KPI | Verified Live Result |
|---|---|
| **KPI 1 (Warehouse Totals)** | **693,603** claims (**50,025** IP / **643,578** OP), **$689.4M** reimbursed (**$993.95** avg/claim), **6.69d** avg IP stay, **6,763** providers, **148,072** patients |
| **KPI 2 (Label Balance)** | `is_fraud = 1`: **506** (**9.35%**); `is_fraud = 0`: **4,904** (**90.65%**) |
| **KPI 3 (Exposure by Label)** | Fraud (`1`): **$295.68M** (**$584,350**/provider); Legit (`0`): **$260.86M** (**$53,194**/provider); Test (`-1`): **$132.86M** (**$98,198**/provider) |
| **KPI 4 (Monthly Series)** | **14** monthly cohorts (`2008-11` through `2009-12`) summing to **693,603** claims / **$689.40M** |
| **KPI 5 (IP LOS Buckets)** | `01-02d`: **6,476** (**$7,196** avg); `03-05d`: **22,134** (**$8,024**); `06-10d`: **13,936** (**$10,989**); `11-20d`: **5,673** (**$16,111**); `21+d`: **1,806** (**$19,972**) |
| **KPI 6 (Top-Spend Providers)** | Highest overall: `PRV53866` (`is_fraud=-1`, **859** claims, **$6,097,440**); highest labelled fraud: `PRV52019` (`is_fraud=1`, **1,961** claims, **$5,996,050**) |

---

## 6. Machine Learning Methodology & Clinical Interpretation

All three ML pipelines (`ml/02_classification.py`, `ml/03_regression_los.py`, `ml/04_clustering.py`) enforce deterministic seeding (`RANDOM_SEED = 42`), schema validation (`ml/common.py`), and zero train/test contamination via `sklearn.pipeline.Pipeline` and `ColumnTransformer`.

### 6.1 Supervised Fraud Classification (`ml/02_classification.py`)

**Experimental Design:** The **5,410** labelled providers are split using stratified sampling into **3,787 train (70%)**, **811 validation (15%)**, and **812 test (15%)**, preserving the **9.35%** minority fraud rate in every partition. `SimpleImputer(fill_value=0.0)` and `StandardScaler` are fit strictly on `train`. Decision thresholds (`0.05` to `0.95`, step `0.01`) are selected exclusively by maximizing **validation F1**, leaving the test set completely untouched until final scoring.

**Verified Test Results (812 providers, 76 fraudulent — `reports/classification_metrics.json`):**

| Model | Val Threshold | Accuracy | Precision | Recall | F1 | ROC-AUC | PR-AUC | Confusion Matrix `[TN, FP, FN, TP]` |
|---|---|---|---|---|---|---|---|---|
| **LogisticRegression** (`balanced`) | **0.85** | **0.9347** | **0.6420** | **0.6842** | **0.6624** | **0.9493** | **0.7246** | `[707, 29, 24, 52]` |
| `RandomForest` (400 trees) | `0.62` | `0.9384` | `0.7031` | `0.5921` | `0.6429` | `0.9490` | `0.7194` | `[717, 19, 31, 45]` |

**Clinical & Forensic Interpretation:**

- **Why Accuracy Fails:** A trivial classifier predicting "legitimate" for every provider achieves **90.65%** accuracy while recovering **$0** of fraudulent billing. Precision (**0.6420** -> ~2 of 3 flagged investigations productive) and Recall (**0.6842** -> >2 of 3 fraudulent providers captured) directly quantify SIU workload versus recovery yield.
- **Why Logistic Regression Wins:** With 5,410 provider rows and 21 collinear volume/spend aggregates, regularized linear separation generalizes better to the minority class than axis-aligned trees (`F1 0.6624` vs. `0.6429`) while offering directly auditable standardized weights (`reports/feature_importance.csv`):
  1. `max_los` (**1.7641**): Extreme maximum inpatient length of stay is the single strongest statistical marker of institutional billing anomaly.
  2. `median_reimbursed` (**1.1132**): Elevated typical claim reimbursement signals systematic upcoding rather than isolated catastrophic outliers.
  3. `reimb_per_beneficiary` (**0.7705**), `n_outpatient` (**0.7394**), `n_claims` (**0.7123**), and `mean_los` (**0.7065**): Capture high-frequency ambulatory churning and prolonged inpatient utilization per beneficiary.
- **Portfolio Risk Stake:** Across all **5,410** scored providers in `data/gold/fact_provider_risk.csv`, expected risk-weighted spend (`SUM(fraud_score * total_reimbursed)`) equals **$416,396,009.41** (`$416.4M`). At `threshold = 0.85`, **538** providers (**9.94%**) cross the triage gate, representing **$342.1M** in billed spend and capturing **354** of **506** fraudulent providers across the full portfolio.

### 6.2 Supervised Length-of-Stay Regression (`ml/03_regression_los.py`)

Both datasets follow the identical **70 / 15 / 15** split (`seed = 42`) with `ColumnTransformer` preprocessing fit solely on `train` (`OrdinalEncoder` with `unknown_value=-1` for ICD-9/DRG codes on Medicare; `OneHotEncoder(drop="first", handle_unknown="ignore")` for `gender` and `facid` on Microsoft LOS):

| Dataset | Cohort Size | Mean / Max LOS | Model | Validation (MAE / RMSE / R²) | Test (MAE / RMSE / R²) |
|---|---|---|---|---|---|
| **Medicare Inpatient** (real claims) | **40,474** | `6.67 d` / `36 d` | `HistGradientBoostingRegressor` | `3.133 d` / `4.873 d` / `0.2432` | **`3.212 d`** / **`4.999 d`** / **`0.2269`** |
| **Microsoft `LengthOfStay`** (clinical EHR) | **100,000** | `4.00 d` / `17 d` | `RandomForestRegressor` | `0.407 d` / `0.659 d` / `0.9224` | **`0.421 d`** / **`0.685 d`** / **`0.9147`** |

**Clinical Explanation of the Variance Gap (`R² 0.2269` vs. `0.9147`):** Medicare claims omit physiologic severity—there are no admission vitals (heart rate, respiration, BMI), laboratory panels (hematocrit, neutrophils, sodium, glucose, BUN, creatinine), or prior readmission counts. Because ~77% of true inpatient stay variance reflects acute clinical status and social discharge readiness absent from billing records, **~3.21 days MAE** represents an honest administrative ceiling. Conversely, `LengthOfStay.csv` encodes clinical physiology and facility IDs directly, enabling accurate bed-capacity prediction (`0.421 days MAE`). Notice also why LOS anomalies serve fraud detection better than bed-planning: when actual stay length sharply diverges from DRG/age expectations without clinical acuity, investigators can flag potential upcoding or phantom days (`fact_los_predictions.csv`, **6,072** test inpatient claims).

### 6.3 Unsupervised Patient Risk Stratification (`ml/04_clustering.py`)

K-Means (`k = 2..8`, `n_init = 10`) over 7 standardized beneficiary features (`age`, `n_chronic`, `annual_reimb`, `ip_reimb`, `op_reimb`, `renal_disease`, `is_deceased`) across **138,556** Train patients peaks cleanly at **`k = 3`** with silhouette score **`0.5511`** (`k=2: 0.5302`, `k=3: 0.5511`, `k=4: 0.3202`, `k=5: 0.2836`, `k=6: 0.2969`, `k=7: 0.3192`, `k=8: 0.3208`):

| Cluster | Profile Name | Patients (% Cohort) | Mean Age | Mean Chronic | Mean Annual IP / OP Spend | Deceased | Renal |
|---|---|---|---|---|---|---|---|
| `0` | **Chronic watch-list** | **125,761** (**90.8%**) | `73.59` | `3.52` | `$1,514` / `$1,049` | `0.0%` | `11.3%` |
| `1` | **High-risk multi-chronic (heavy inpatient)** | **11,374** (**8.2%**) | `74.39` | **`6.16`** | **`$27,519`** / `$4,102` | `0.0%` | **`45.9%`** |
| `2` | **End-of-life / deceased cohort** | **1,421** (**1.0%**) | `75.03` | `4.09` | `$2,637` / `$939` | **`100.0%`** | `14.4%` |

**Clinical & Audit Synthesis:** Cohort `1` comprises **8.2%** of patients (**11,374**) yet concentrates **~$313.0M** in annual inpatient reimbursement (`91.2%` ischemic heart disease, `86.9%` diabetes, `80.6%` heart failure, `76.7%` kidney disease). For clinicians, this cohort warrants proactive care coordination and transitional-care management; for fraud auditors, it provides essential **clinical risk adjustment**—distinguishing high spending justified by multimorbidity from anomalous provider billing among lower-acuity `Cluster 0` beneficiaries, and flagging post-mortem billing anomalies in `Cluster 2`.

---

## 7. Interactive 3D Isometric Anatomy Explorer (`healthcare-fraud-anatomy.html`)

Built via `node scripts/build_anatomy.mjs` from `scripts/anatomy_kit/` (`iso-kit.mjs`, `lathe.mjs`, `tube.mjs`, `inline-kit.mjs`, `iso.css`), [`healthcare-fraud-anatomy.html`](healthcare-fraud-anatomy.html) renders **Model HF-8V** as a single offline **568.9 KiB** (`582,524` bytes) interactive HTML document with **zero external network dependencies**.

### 7.1 Mechanical Subsystem & Component Map (10 Subsystems / 20 Parts)

1. **Foundation & Ingestion:** `chassis` (560x360 mm alloy bedplate), `hopper` (9-cassette CSV feeder), `serde` (`OpenCSVSerde` quote-stripping optical scanner).
2. **HDFS Storage & Failover:** `bronze_vault` (`/data/bronze/`), `namenode` (master metadata turret, ports `9870`/`9000`), `datanode1` & `datanode2` (dual storage silos with 14 cooling fins, `128 MB` / `2x` replicas), `breaker` (interactive `docker stop datanode2` live failover interrupter).
3. **Compute & Medallion Refining:** `yarn_gantry` (`6,144 MB` NodeManager crane), `hive_bronze` (9 external table valves), `silver_cyclone` (hydro-cyclone ORC cleaner, LOS & `1/2 -> 1/0` recoding), `gold_column` (partitioned inpatient/outpatient Star Schema tower), `metastore` (PostgreSQL + Thrift `9083` pedestal), `quality_gate` (5-weight integrity sentinel).
4. **ML Forensic Bench & Executive BI:** `fraud_dial` (`LogisticRegression` rheostat @ `0.85` with standardized top-5 feature bars), `fraud_flag` (`$416.4M` risk exposure tripwire), `los_vernier` (Medicare `3.21d` vs. Microsoft `0.42d` dual manometer), `patient_prism` (K-Means `k=3` dispersion prism), `bi_console` (4-CRT Power BI cockpit), `whatif_slider` (empirical 101-step potentiometer built directly from `data/gold/fact_provider_risk.csv`).

### 7.2 Interactive Controls & Accessibility

- **Exploded View (`E` key or toolbar button):** Translates every solid along calibrated 3D explosion vectors while keeping parent/child pipeline relationships inspectable.
- **20-Part Roster & Slide-Out Inspector Drawer:** Click, `Tab`, or jump to any component to inspect verified metrics, upstream inputs, and downstream outputs with non-occluding desktop layout shift (`>= 1120px`), `Tab`/`Shift+Tab` drawer focus trapping, `Escape` focus restoration, and `aria-live="polite"` announcements.
- **Empirical What-If Triage Slider (`0.00` to `1.00`):** At baseline `0.85`, displays **538** flagged providers (**9.94%**), **$342.1M** flagged spend, and **354/506** true frauds captured; triggers visual red tripwire alarm at aggressive thresholds (`<= 0.30`).
- **Offline Theme & Motion Hygiene:** Supports Dark/Light switching (measured WCAG AA `>= 4.5` contrast), `prefers-reduced-motion`, and Page Visibility animation pausing.

---

## 8. Power BI Semantic Model, DAX & Investigator Triage Workflow

Full step-by-step instructions live in [`powerbi/POWERBI_BUILD.md`](powerbi/POWERBI_BUILD.md), copy-paste DAX definitions in [`powerbi/DAX_measures.md`](powerbi/DAX_measures.md), and the visual palette in [`powerbi/theme_healthfraud.json`](powerbi/theme_healthfraud.json).

### 8.1 Unified 9-Table Star Schema (`data/gold/*.csv`)

| Source CSV | Power BI Table | Rows / Cols | Key Linkages (`*:1`, Single Direction) |
|---|---|---|---|
| `fact_claims.csv` | `Fact Claims` | **693,603** / 13 | -> `Dim Provider[provider]`, `Dim Beneficiary[bene_id]`, `Dim Date[date_key]` |
| `dim_provider.csv` | `Dim Provider` | **6,763** / 7 | Primary provider dimension (`is_fraud`: `1` / `0` / `-1`) |
| `dim_beneficiary.csv` | `Dim Beneficiary` | **148,072** / 25 | Primary deduplicated patient dimension |
| `dim_date.csv` | `Dim Date` | **399** / 9 | Claim service date dimension (`2008-11-27`..`2009-12-31`) |
| `fact_provider_features.csv` | `Provider Features` | **6,763** / 21 | `1:1` (`Dim Provider` -> `Provider Features`) |
| `fact_provider_risk.csv` | `Provider Risk` | **5,410** / 27 | `*:1` -> `Dim Provider[provider]` (carries `fraud_score`, `money_at_stake`, `split`) |
| `fact_los_predictions.csv` | `Fact LOS Predictions` | **6,072** / 5 | `*:1` -> `Dim Provider[provider]` & `Dim Date[full_date]` |
| `dim_beneficiary_clusters.csv` | `Dim Beneficiary Clusters` | **138,556** / 9 | `*:1` -> `Dim Beneficiary[bene_id]` & `Cluster Profiles[cluster]` |
| `dim_cluster_profiles.csv` | `Cluster Profiles` | **3** / 20 | Cohort summary dimension (`profile`, mean spend, chronic `%`) |

### 8.2 Key DAX Engineering & Triage Workflow

- **Leakage-Free Test Accuracy Measures:** `Precision At Threshold (Test)`, `Recall At Threshold (Test)`, and `F1 At Threshold (Test)` filter `'Provider Risk'[split] = "test"` so What-If slider metrics evaluate strictly on the 812 held-out test providers while `[Flagged Providers]` and `[Money Flagged]` project workload across all 5,410 scored entities.
- **Correct Row-Level MAE & Inpatient Costing:** `LOS MAE (days)` uses `AVERAGEX ( 'Fact LOS Predictions', ABS ( actual_los - predicted_los ) )` (avoiding mean-error cancellation), and `Reimbursement per Bed Day` restricts the numerator to `'Fact Claims'[claim_type] = "Inpatient"`.
- **Slicer-Ready Calculated Columns:** `Fraud Status` (`Fraud` / `Legit` / `Unlabelled`) and `Risk Band` (`1 - Critical >= 0.85`, `2 - High >= 0.65`, `3 - Medium >= 0.40`, `4 - Low`) are defined as calculated columns so slicers filter visuals natively.
- **Four-Page Operational Flow:** (1) *Fraud Overview* (executive exposure & monthly trends), (2) *ML Detection & What-If Triage* (interactive `Threshold` parameter slider & prioritized SIU worklist sorted by `money_at_stake`), (3) *Hospital Stay & Capacity Analysis* (`Actual` vs. `Predicted LOS`, duration histogram, top DRGs), and (4) *Patient Risk Profiles* (chronic comorbidity clustering).

---

## 9. Automated Testing & Quality Assurance

| Suite | Command | Verified Coverage & Result |
|---|---|---|
| **Python ML & Invariants** | `.venv\Scripts\python.exe -m pytest tests -v` (Windows) or `.venv/bin/python -m pytest tests -v` (Linux/WSL) | **16/16 passed**: schema enforcement, `clean_beneficiary` & `clean_inpatient` rules, stratified split disjointness, zero leakage in `StandardScaler` / `OrdinalEncoder` / `OneHotEncoder`, deterministic synthetic end-to-end runs, and verified invariants on all `reports/*` and ML `data/gold/*.csv`. |
| **Playwright Anatomy E2E** | `node scripts/test_e2e_anatomy.mjs` and `--self-test` | **135/135 passed** primary (`9.81s–11.35s`) + **135/135 passed** `--self-test` (`4.08s–4.36s`) on headless Chrome: 65 feature tests, 50 boundary/WCAG AA contrast/320px–375px responsive checks, 15 pairwise interaction tests, 5 multi-step journeys, **0** console/page errors, **0** external network requests. |
| **Hive Gold Integrity** | `./scripts/20_run_sql.sh` | **7/7** zero-orphan/domain checks (`0\t0\t0\t0\t0\t0\t0`) and **0** duplicate keys across all 5 Gold tables. |
| **Documentation Build** | `./scripts/50_build_docs.sh` or `.\scripts\build_docs.ps1` | Rebuilds `GUIDE.pdf`, `GUIDE.docx`, and `README.pdf` cleanly via Pandoc + WeasyPrint (`docs/print.css`), verifying non-empty outputs. |

---

## 10. Cross-Platform Operations, Troubleshooting & Limitations

### 10.1 Command Reference (Windows PowerShell & Linux/WSL)

| Operation | Windows PowerShell | Linux / WSL / Git Bash |
|---|---|---|
| Preflight checks | `.\scripts\run_pipeline.ps1 -Step check` | `make check` or `./scripts/00_check_prereqs.sh` |
| Start cluster | `.\scripts\run_pipeline.ps1 -Step up` | `make up` |
| Ingest Bronze (`128m` / `16m`) | `.\scripts\run_pipeline.ps1 -Step ingest` / `ingest-small` | `make ingest` / `make ingest-small` |
| Run Hive Medallion & Gates | `.\scripts\run_pipeline.ps1 -Step sql` | `make sql` |
| Export Gold CSVs | `.\scripts\run_pipeline.ps1 -Step export` | `make export` |
| Live Fault-Tolerance Demo | `.\scripts\run_pipeline.ps1 -Step fault` | `make fault` |
| Full Big Data Run | `.\scripts\run_pipeline.ps1 -Step all` | `make up && make ingest && make sql && make export && make fault` |
| Train ML + Run Pytest | `.\scripts\40_run_ml.ps1 -RunTests` | `./scripts/40_run_ml.sh && .venv/bin/python -m pytest tests -v` |
| Build & Test Anatomy | `node scripts/build_anatomy.mjs; node scripts/test_e2e_anatomy.mjs` | `node scripts/build_anatomy.mjs && node scripts/test_e2e_anatomy.mjs` |
| Compile PDF & DOCX | `.\scripts\build_docs.ps1` | `./scripts/50_build_docs.sh` |

### 10.2 Troubleshooting Reference

| Symptom | Root Cause | Resolution |
|---|---|---|
| Host port `9000` conflict | Local service listening on host `127.0.0.1:9000` | Intentional design: `docker-compose.yml` does not publish `9000`; run HDFS commands inside `namenode`. |
| `Live datanodes (1)` on startup | Slow initial heartbeat or stale DFS volume | Wait for `docker compose up -d --wait`; if migrating cluster IDs, run `reset` (`docker compose down -v`) and re-ingest. |
| YARN job stalls or `MRAppMaster` fails | Missing `HADOOP_MAPRED_HOME` or insufficient container RAM | Verified fixed in `docker/hadoop.env` (`HADOOP_MAPRED_HOME=/opt/hadoop-3.2.1`, `6,144 MB` NodeManager). Ensure >= 6 GB host RAM free. |
| Hive `Connection refused` on `10000` | `hiveserver2` still initializing | Covered by `wait_for_hive` polling in `20_run_sql.sh` and `30_export_gold.sh`. |
| CRLF breaks bash scripts in WSL | Windows checkout line endings (`\r\n`) | `scripts/run_pipeline.ps1` normalizes scripts automatically (`sed -i 's/\r$//'`), and `20_run_sql.sh` strips `\r` before streaming `.hql`. |
| WeasyPrint missing on Windows | GTK3/Pango libraries absent natively on Windows | `scripts/build_docs.ps1` invokes WSL `50_build_docs.sh` (`uvx` Pandoc + WeasyPrint) automatically, with native Windows Edge/Chrome headless fallback. |

### 10.3 Honest Limitations & Clinical Governance

1. **Single-Host Emulated Topology:** Although master/worker separation (`namenode`, `2x datanode`, `resourcemanager`, `nodemanager`, `hive-metastore`, `hiveserver2`) faithfully exercises HDFS replication and YARN scheduling, all containers share one host machine. Production deployment separates master and worker nodes across distinct VMs/hosts and adds NameNode High Availability (`ZKFC` + `JournalNodes`).
2. **Provider-Level Label Granularity:** `PotentialFraud` is audited at the provider level; an individual claim billed by a flagged provider may still be medically necessary, and unflagged providers may harbor isolated improper claims.
3. **Claims-Only Acuity Ceiling:** Medicare administrative claims lack vital signs, laboratory results, and clinical notes, bounding inpatient LOS prediction to `R² = 0.2269`. Integrating HL7/FHIR EHR feeds or unstructured clinical NLP is required for bedside capacity forecasting.
4. **Human-in-the-Loop Audit Ethics & Governance:** The dataset is de-identified public benchmark data. In clinical operations, algorithmic risk scores must serve strictly as **triage prioritization signals** for qualified medical auditors and SIU investigators—never automated reimbursement denial—accompanied by periodic demographic fairness and temporal concept-drift monitoring.
