# Power BI Desktop Build & Investigator Triage Guide

This specification defines the **HealthFraud** Power BI semantic model, star-schema relationships, What-If threshold parameter, four analytical report pages, and visual accessibility standards consuming the Gold CSV exports in `data/gold/`.

> **Platform note:** Power BI Desktop runs natively on Windows (matching the host workspace at `data\gold\`). On Linux or macOS workstations, build the `.pbix` inside a Windows VM or upload the Gold CSVs to Power BI Service.

---

## 1. Data Ingestion (`data/gold/*.csv`)

Load the following nine CSV tables via **Home > Get data > Text/CSV** (`UTF-8`, comma-delimited, promote first row as headers):

| CSV File (`data/gold/`) | Power BI Table Name | Grain & Source |
|---|---|---|
| `fact_claims.csv` | `Fact Claims` | 693,603 rows, 13 columns (`Inpatient` + `Outpatient` across Train & Test, Hive `gold.fact_claims`) |
| `dim_provider.csv` | `Dim Provider` | 6,763 rows, 7 columns (`is_fraud`: `1` = 506 Fraud, `0` = 4,904 Legit, `-1` = 1,353 Unlabelled, Hive `gold.dim_provider`) |
| `dim_beneficiary.csv` | `Dim Beneficiary` | 148,072 rows, 25 columns (deduplicated Train + Test beneficiaries, Hive `gold.dim_beneficiary`) |
| `dim_date.csv` | `Dim Date` | 399 rows, 9 columns (distinct claim start dates `2008-11-27` to `2009-12-31`, Hive `gold.dim_date`) |
| `fact_provider_features.csv` | `Provider Features` | 6,763 rows, 21 columns (`provider` + 20 SQL aggregates, Hive `gold.fact_provider_features`) |
| `fact_provider_risk.csv` | `Provider Risk` | 5,410 Train providers with 21 features, `fraud_score`, `fraud_flag`, `money_at_stake`, `split` (ML classification) |
| `fact_los_predictions.csv` | `Fact LOS Predictions` | 6,072 held-out Medicare inpatient test stays with `actual_los` and `predicted_los` (ML regression) |
| `dim_beneficiary_clusters.csv` | `Dim Beneficiary Clusters` | 138,556 Train beneficiaries with K-Means `cluster` assignment (ML clustering) |
| `dim_cluster_profiles.csv` | `Cluster Profiles` | 3 cluster summary profiles with mean spend and chronic disease prevalences (ML clustering) |

> `dim_provider_ml.csv` (5,410 rows, 23 columns) contains the raw ML training matrix and is already superseded in Power BI by `fact_provider_risk.csv`.

### 1.1 Power Query Type Enforcement

Before applying queries (`Transform Data`), verify data types explicitly:

- **Date:** `'Fact Claims'[claim_start]`, `'Dim Provider'[first_claim_date]`, `'Dim Provider'[last_claim_date]`, `'Dim Beneficiary'[dob]`, `'Dim Beneficiary'[death_date]`, `'Dim Date'[full_date]`, `'Fact LOS Predictions'[admission]`.
- **Fixed decimal number (Currency):** `'Fact Claims'[reimbursed]`, `'Fact Claims'[deductible_paid]`, `'Dim Beneficiary'[annual_reimbursed]`, `'Provider Features'[total_reimbursed]`, `'Provider Features'[total_deductible]`, `'Provider Risk'[total_reimbursed]`, `'Provider Risk'[money_at_stake]`, `'Dim Beneficiary Clusters'[annual_reimb]`, `'Dim Beneficiary Clusters'[ip_reimb]`, `'Dim Beneficiary Clusters'[op_reimb]`.
- **Whole number:** `claim_date_key`, `date_key`, `is_fraud`, `los_days`, `n_physicians`, `has_deductible`, `cluster`, `n_chronic`, `is_deceased`.
- Keep `'Dim Provider'[is_fraud]` intact (integer `1`, `0`, `-1`) and create the DAX calculated column `Fraud Status` (`"Fraud"`, `"Legit"`, `"Unlabelled"`) per [DAX_measures.md](DAX_measures.md).

---

## 2. Star Schema Relationships (Model View)

Configure single-direction filtering with zero many-to-many bridges and zero circular paths:

| From (Many / Child) | To (One / Dimension) | Cardinality | Cross-Filter Direction |
|---|---|---|---|
| `'Fact Claims'[provider]` | `'Dim Provider'[provider]` | Many to one (`*:1`) | Single |
| `'Fact Claims'[bene_id]` | `'Dim Beneficiary'[bene_id]` | Many to one (`*:1`) | Single |
| `'Fact Claims'[claim_date_key]` | `'Dim Date'[date_key]` | Many to one (`*:1`) | Single |
| `'Provider Features'[provider]` | `'Dim Provider'[provider]` | One to one (`1:1`) | Single (`Dim Provider` -> `Provider Features`) |
| `'Provider Risk'[Provider]` | `'Dim Provider'[provider]` | Many to one (`*:1`) | Single |
| `'Fact LOS Predictions'[Provider]` | `'Dim Provider'[provider]` | Many to one (`*:1`) | Single |
| `'Fact LOS Predictions'[admission]` | `'Dim Date'[full_date]` | Many to one (`*:1`) | Single |
| `'Dim Beneficiary Clusters'[BeneID]` | `'Dim Beneficiary'[bene_id]` | Many to one (`*:1`) | Single |
| `'Dim Beneficiary Clusters'[cluster]` | `'Cluster Profiles'[cluster]` | Many to one (`*:1`) | Single |

Model hygiene rules:

1. Hide foreign keys in **Report view** (`claim_date_key`, `bene_id`, `date_key`, and numeric `cluster` key when `profile` is shown).
2. If you create the contiguous `Dim Date Full` DAX table from [DAX_measures.md](DAX_measures.md), mark it as a date table (`Table tools > Mark as date table`) and map `'Fact Claims'[claim_date_key]` -> `'Dim Date Full'[Date Key]` and `'Fact LOS Predictions'[admission]` -> `'Dim Date Full'[Date]`.

---

## 3. What-If Decision Threshold Parameter

1. Open **Modeling > New parameter > Numeric range**.
2. Set Name = `Threshold`, Data type = **Decimal number**, Minimum = `0.00`, Maximum = `1.00`, Increment = `0.01`, Default = `0.85`.
3. Enable **Add slicer to this page** on Page 2.
4. Implement every measure and calculated column from [DAX_measures.md](DAX_measures.md).

---

## 4. Four Report Pages & Investigator Workflow

### Page 1 — Fraud Overview (Executive Summary)

| Visual | Fields & Configuration |
|---|---|
| 4 KPI Cards | `[Total Reimbursed]`, `[Total Claims]`, `[Providers]`, `[Fraud Rate %]` |
| Donut Chart | Legend = `'Dim Provider'[Fraud Status]`, Values = `[Total Reimbursed]` |
| Clustered Bar Chart | Top 10 `'Dim Provider'[provider]` by `[Total Reimbursed]`, Legend = `'Dim Provider'[Fraud Status]` |
| Line Chart | X-axis = `'Dim Date'[year]` + `'Dim Date'[month_name]` (or `'Dim Date Full'[Year-Month]`), Y-axis = `[Total Reimbursed]` |
| Slicers | `'Dim Provider'[state]`, `'Dim Date'[year]`, `'Fact Claims'[claim_type]` |

### Page 2 — ML Detection & What-If Triage

| Visual | Fields & Configuration |
|---|---|
| Slider Slicer | `Threshold` numeric-range parameter (`0.00`–`1.00`, default `0.85`) |
| 6 KPI Cards | `[Flagged Providers]`, `[Money Flagged]`, `[Expected Risk Stake]`, `[Precision At Threshold (Test)]`, `[Recall At Threshold (Test)]`, `[F1 At Threshold (Test)]` |
| Scatter Chart | X = `'Provider Risk'[total_reimbursed]`, Y = `'Provider Risk'[fraud_score]`, Legend = `'Dim Provider'[Fraud Status]`, Details = `'Provider Risk'[Provider]` |
| Triage Worklist Table | `'Provider Risk'[Provider]`, `fraud_score`, `Risk Band`, `total_reimbursed`, `money_at_stake`, `max_los`, `reimb_per_beneficiary`, `split` (sorted descending by `money_at_stake`) |
| Slicers | `'Provider Risk'[Risk Band]`, `'Provider Risk'[split]` |

**Investigator operational workflow:** Start at the validation-optimal threshold `0.85` (test Precision `0.642`, Recall `0.684`, F1 `0.662`, ROC-AUC `0.949`), filter `Risk Band = "1 - Critical"`, and sort the triage table by `money_at_stake` descending. Lowering the threshold expands recall at the expense of investigator false-positive workload; raising it concentrates limited audit capacity on the highest-probability billing anomalies.

### Page 3 — Hospital Stay & Capacity Analysis

| Visual | Fields & Configuration |
|---|---|
| 4 KPI Cards | `[Bed Days]`, `[Avg LOS (days)]`, `[LOS MAE (days)]`, `[Reimbursement per Bed Day]` |
| Dual-Line Chart | X = `'Fact LOS Predictions'[admission]` (Year-Month), Y = `[Actual LOS (days)]` and `[Predicted LOS (days)]` |
| Column Histogram | `'Fact Claims'[los_days]` grouped into `01-02`, `03-05`, `06-10`, `11-20`, `21+` days by `[Inpatient Claims]` |
| Horizontal Bar Chart | Top 15 `'Fact Claims'[diagnosis_group]` by `[Avg LOS (days)]` |

### Page 4 — Patient Risk Profiles (Unsupervised Stratification)

| Visual | Fields & Configuration |
|---|---|
| 4 KPI Cards | `[Profiled Patients]`, `[High-Risk Patients]`, `[High-Risk Share %]`, `[Cohort Annual Inpatient Spend]` |
| Scatter Chart | X = `'Dim Beneficiary Clusters'[n_chronic]`, Y = `'Dim Beneficiary Clusters'[annual_reimb]`, Legend = `'Cluster Profiles'[profile]` |
| Cohort Profile Matrix | Rows = `'Cluster Profiles'[profile]`, Values = `n_patients`, `mean_age`, `mean_n_chronic`, `mean_ip_reimb`, `mean_op_reimb`, `pct_deceased`, `pct_renal` |
| Bar Chart | Chronic condition prevalence (`pct_Diabetes`, `pct_IschemicHeart`, `pct_Heartfailure`, `pct_KidneyDisease`, `pct_Alzheimer`) by `'Cluster Profiles'[profile]` |

---

## 5. Theme & Accessibility Checklist

1. Import **`powerbi/theme_healthfraud.json`** via **View > Themes > Browse for themes** (clinical teal `#0F766E` primary, risk red `#E11D48` alert, Segoe UI hierarchy, crisp `#FFFFFF` card backgrounds on `#F8FAFC` canvas).
2. Disable unnecessary gridlines and redundant axis titles; avoid 3-D effects and keep donut/pie legends at or below 3 categories.
3. Add **Format > General > Alt text** to every visual and verify keyboard tab sequence under **View > Accessibility > Selection & Tab order**.
4. Export **`HealthFraud.pbix`** and **`HealthFraud.pdf`** (**File > Export > Export to PDF**) for cross-platform archival and clinical review.
