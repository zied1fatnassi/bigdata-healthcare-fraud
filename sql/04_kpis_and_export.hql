SELECT
  COUNT(*) AS total_claims,
  SUM(CASE WHEN claim_type = 'Inpatient' THEN 1 ELSE 0 END) AS inpatient_claims,
  SUM(CASE WHEN claim_type = 'Outpatient' THEN 1 ELSE 0 END) AS outpatient_claims,
  ROUND(SUM(reimbursed) / 1000000.0, 2) AS total_reimbursed_millions,
  ROUND(AVG(reimbursed), 2) AS avg_reimbursement,
  ROUND(AVG(CASE WHEN claim_type = 'Inpatient' THEN los_days END), 2) AS avg_stay_days,
  COUNT(DISTINCT provider) AS providers,
  COUNT(DISTINCT bene_id) AS patients
FROM gold.fact_claims;

SELECT
  is_fraud,
  COUNT(*) AS providers,
  ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 2) AS pct_of_providers
FROM gold.dim_provider
WHERE is_fraud >= 0
GROUP BY is_fraud;

SELECT
  p.is_fraud,
  COUNT(DISTINCT p.provider) AS providers,
  ROUND(SUM(f.total_reimbursed) / 1000000.0, 2) AS reimbursed_millions,
  ROUND(AVG(f.total_reimbursed), 0) AS avg_per_provider
FROM gold.dim_provider p
JOIN gold.fact_provider_features f ON p.provider = f.provider
GROUP BY p.is_fraud;

SELECT
  d.year,
  d.month,
  COUNT(*) AS claims,
  ROUND(SUM(f.reimbursed) / 1000000.0, 3) AS reimbursed_millions,
  ROUND(AVG(f.los_days), 2) AS avg_los_days
FROM gold.fact_claims f
JOIN gold.dim_date d ON f.claim_date_key = d.date_key
GROUP BY d.year, d.month
ORDER BY d.year, d.month;

SELECT
  CASE WHEN los_days <= 2  THEN '01-02 days'
       WHEN los_days <= 5  THEN '03-05 days'
       WHEN los_days <= 10 THEN '06-10 days'
       WHEN los_days <= 20 THEN '11-20 days'
       ELSE '21+ days' END AS los_bucket,
  COUNT(*) AS claims,
  ROUND(AVG(reimbursed), 0) AS avg_reimbursed
FROM gold.fact_claims
WHERE claim_type = 'Inpatient' AND los_days IS NOT NULL
GROUP BY
  CASE WHEN los_days <= 2  THEN '01-02 days'
       WHEN los_days <= 5  THEN '03-05 days'
       WHEN los_days <= 10 THEN '06-10 days'
       WHEN los_days <= 20 THEN '11-20 days'
       ELSE '21+ days' END
ORDER BY los_bucket;

SELECT
  p.provider,
  p.state,
  p.county,
  p.is_fraud,
  f.n_claims,
  f.n_beneficiaries,
  ROUND(f.total_reimbursed, 0) AS total_reimbursed,
  ROUND(f.reimb_per_beneficiary, 0) AS reimb_per_patient,
  ROUND(f.inpatient_ratio, 3) AS inpatient_ratio,
  f.mean_los
FROM gold.dim_provider p
JOIN gold.fact_provider_features f ON p.provider = f.provider
ORDER BY total_reimbursed DESC
LIMIT 20;

INSERT OVERWRITE DIRECTORY '/data/gold/export/fact_claims'
ROW FORMAT DELIMITED FIELDS TERMINATED BY ',' NULL DEFINED AS ''
SELECT claim_id, bene_id, provider, claim_date_key, claim_start, reimbursed,
       deductible_paid, los_days, n_physicians, admit_diagnosis, diagnosis_group,
       has_deductible, claim_type
FROM gold.fact_claims;

INSERT OVERWRITE DIRECTORY '/data/gold/export/dim_provider'
ROW FORMAT DELIMITED FIELDS TERMINATED BY ',' NULL DEFINED AS ''
SELECT * FROM gold.dim_provider;

INSERT OVERWRITE DIRECTORY '/data/gold/export/dim_beneficiary'
ROW FORMAT DELIMITED FIELDS TERMINATED BY ',' NULL DEFINED AS ''
SELECT * FROM gold.dim_beneficiary;

INSERT OVERWRITE DIRECTORY '/data/gold/export/dim_date'
ROW FORMAT DELIMITED FIELDS TERMINATED BY ',' NULL DEFINED AS ''
SELECT * FROM gold.dim_date;

INSERT OVERWRITE DIRECTORY '/data/gold/export/fact_provider_features'
ROW FORMAT DELIMITED FIELDS TERMINATED BY ',' NULL DEFINED AS ''
SELECT * FROM gold.fact_provider_features;
