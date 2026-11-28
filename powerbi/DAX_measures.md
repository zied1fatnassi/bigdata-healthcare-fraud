# Power BI DAX Measures & Calculated Columns

Create all measures in **Power BI Desktop** (`Modeling > New measure`), except where explicitly marked as a **Calculated Column** (`Modeling > New column`) or **Calculated Table** (`Modeling > New table`) so slicers and date relationships function natively.

## 1. Base Claims & Utilization Measures (`Fact Claims`)

```dax
Total Reimbursed = SUM ( 'Fact Claims'[reimbursed] )

Total Deductible = SUM ( 'Fact Claims'[deductible_paid] )

Total Claims = COUNTROWS ( 'Fact Claims' )

Inpatient Claims =
CALCULATE ( [Total Claims], 'Fact Claims'[claim_type] = "Inpatient" )

Outpatient Claims =
CALCULATE ( [Total Claims], 'Fact Claims'[claim_type] = "Outpatient" )

Providers = DISTINCTCOUNT ( 'Fact Claims'[provider] )

Patients = DISTINCTCOUNT ( 'Fact Claims'[bene_id] )

Avg Reimbursement = DIVIDE ( [Total Reimbursed], [Total Claims] )

Avg LOS (days) = AVERAGE ( 'Fact Claims'[los_days] )

Bed Days = SUM ( 'Fact Claims'[los_days] )

Reimbursement per Bed Day =
DIVIDE (
    CALCULATE ( [Total Reimbursed], 'Fact Claims'[claim_type] = "Inpatient" ),
    [Bed Days]
)
```

> Note: `Avg LOS (days)` evaluates only over inpatient records because `los_days` is `NULL` on outpatient visits. `Reimbursement per Bed Day` restricts the numerator to inpatient claims so outpatient clinic spend does not inflate hospital bed-day cost.

## 2. Fraud Label Measures & Status Column (`Dim Provider`)

Add **Calculated Column** on `'Dim Provider'`:

```dax
Fraud Status =
SWITCH (
    'Dim Provider'[is_fraud],
    1, "Fraud",
    0, "Legit",
    "Unlabelled"
)
```

Add **Measures** on `'Dim Provider'`:

```dax
Labelled Providers =
CALCULATE ( COUNTROWS ( 'Dim Provider' ), 'Dim Provider'[is_fraud] >= 0 )

Fraud Providers =
CALCULATE ( COUNTROWS ( 'Dim Provider' ), 'Dim Provider'[is_fraud] = 1 )

Fraud Rate % =
DIVIDE ( [Fraud Providers], [Labelled Providers] )
```

## 3. Decision Threshold & What-If Measures (`Provider Risk`)

Requires a **Numeric Range Parameter** named `Threshold` (`Modeling > New parameter > Numeric range`: Decimal, Min `0.00`, Max `1.00`, Increment `0.01`, Default `0.85`). Power BI automatically generates `[Threshold Value]`.

`fact_provider_risk.csv` includes the `split` column (`train`, `val`, `test`) so portfolio volume measures operate over all 5,410 scored providers while validation/test accuracy measures evaluate strictly on the held-out `test` split (812 providers, 76 fraudulent).

```dax
Flagged Providers =
VAR t = [Threshold Value]
RETURN
    CALCULATE (
        COUNTROWS ( 'Provider Risk' ),
        'Provider Risk'[fraud_score] >= t
    )

Money Flagged =
VAR t = [Threshold Value]
RETURN
    CALCULATE (
        SUM ( 'Provider Risk'[total_reimbursed] ),
        'Provider Risk'[fraud_score] >= t
    )

Expected Risk Stake =
VAR t = [Threshold Value]
RETURN
    CALCULATE (
        SUM ( 'Provider Risk'[money_at_stake] ),
        'Provider Risk'[fraud_score] >= t
    )

Exposure Share % =
DIVIDE (
    [Money Flagged],
    CALCULATE (
        SUM ( 'Provider Risk'[total_reimbursed] ),
        REMOVEFILTERS ( 'Provider Risk' )
    )
)

Precision At Threshold (Test) =
VAR t = [Threshold Value]
VAR tp =
    CALCULATE (
        COUNTROWS ( 'Provider Risk' ),
        'Provider Risk'[split] = "test",
        'Provider Risk'[fraud_score] >= t,
        'Provider Risk'[is_fraud] = 1
    )
VAR fp =
    CALCULATE (
        COUNTROWS ( 'Provider Risk' ),
        'Provider Risk'[split] = "test",
        'Provider Risk'[fraud_score] >= t,
        'Provider Risk'[is_fraud] = 0
    )
RETURN
    DIVIDE ( tp, tp + fp )

Recall At Threshold (Test) =
VAR t = [Threshold Value]
VAR tp =
    CALCULATE (
        COUNTROWS ( 'Provider Risk' ),
        'Provider Risk'[split] = "test",
        'Provider Risk'[fraud_score] >= t,
        'Provider Risk'[is_fraud] = 1
    )
VAR fn =
    CALCULATE (
        COUNTROWS ( 'Provider Risk' ),
        'Provider Risk'[split] = "test",
        'Provider Risk'[fraud_score] < t,
        'Provider Risk'[is_fraud] = 1
    )
RETURN
    DIVIDE ( tp, tp + fn )

F1 At Threshold (Test) =
VAR p = [Precision At Threshold (Test)]
VAR r = [Recall At Threshold (Test)]
RETURN
    DIVIDE ( 2 * p * r, p + r )
```

> Verified benchmark (`reports/classification_metrics.json`): at threshold **0.85** on the held-out `test` split (812 providers), Logistic Regression achieves Precision **0.6420** (52/81), Recall **0.6842** (52/76), F1 **0.6624**, ROC-AUC **0.9493**, and PR-AUC **0.7246**; across all 5,410 scored providers, expected risk-weighted stake (`SUM(money_at_stake)`) totals **$416,396,009.41** ($416.4M).

## 4. Risk Band Tiering (`Provider Risk`)

Create as a **Calculated Column** on `'Provider Risk'` so it can drive slicers and stacked bar legends directly:

```dax
Risk Band =
SWITCH (
    TRUE (),
    'Provider Risk'[fraud_score] >= 0.85, "1 - Critical",
    'Provider Risk'[fraud_score] >= 0.65, "2 - High",
    'Provider Risk'[fraud_score] >= 0.40, "3 - Medium",
    "4 - Low"
)
```

## 5. Length-of-Stay Regression Measures (`Fact LOS Predictions`)

Operates on `fact_los_predictions.csv` (6,072 held-out Medicare inpatient test stays):

```dax
Actual LOS (days) = AVERAGE ( 'Fact LOS Predictions'[actual_los] )

Predicted LOS (days) = AVERAGE ( 'Fact LOS Predictions'[predicted_los] )

LOS MAE (days) =
AVERAGEX (
    'Fact LOS Predictions',
    ABS ( 'Fact LOS Predictions'[actual_los] - 'Fact LOS Predictions'[predicted_los] )
)

LOS Bias (days) = [Predicted LOS (days)] - [Actual LOS (days)]
```

> Verified benchmark (`reports/regression_metrics.json`): on the held-out Medicare test split, HistGradientBoostingRegressor yields MAE **3.212 days**, RMSE **4.999 days**, and R2 **0.2269** (reflecting the absence of inpatient vitals and laboratory acuity in claims data).

## 6. Patient Cohort Clustering Measures (`Dim Beneficiary Clusters` & `Cluster Profiles`)

```dax
Profiled Patients = COUNTROWS ( 'Dim Beneficiary Clusters' )

High-Risk Patients =
CALCULATE (
    [Profiled Patients],
    'Cluster Profiles'[profile] = "High-risk multi-chronic (heavy inpatient)"
)

High-Risk Share % = DIVIDE ( [High-Risk Patients], [Profiled Patients] )

Cohort Annual Inpatient Spend = SUM ( 'Dim Beneficiary Clusters'[ip_reimb] )

Cohort Annual Outpatient Spend = SUM ( 'Dim Beneficiary Clusters'[op_reimb] )
```

## 7. Optional Full Calendar Table

If you prefer a contiguous calendar covering every day across the verified Medicare claims window (`2008-11-27` through `2009-12-31`) instead of the sparse claim-date table exported by Hive (`dim_date.csv`), create a **Calculated Table**:

```dax
Dim Date Full =
ADDCOLUMNS (
    CALENDAR ( DATE ( 2008, 11, 27 ), DATE ( 2009, 12, 31 ) ),
    "Date Key", YEAR ( [Date] ) * 10000 + MONTH ( [Date] ) * 100 + DAY ( [Date] ),
    "Year", YEAR ( [Date] ),
    "Month Number", MONTH ( [Date] ),
    "Month", FORMAT ( [Date], "MMMM" ),
    "Year-Month", FORMAT ( [Date], "YYYY-MM" ),
    "Weekday", FORMAT ( [Date], "dddd" ),
    "Is Weekend", IF ( WEEKDAY ( [Date], 2 ) >= 6, 1, 0 )
)
```

Mark `Dim Date Full` as a date table (`Table tools > Mark as date table` using `[Date]`) and link `'Fact Claims'[claim_date_key]` to `'Dim Date Full'[Date Key]` (many-to-one, single direction).
