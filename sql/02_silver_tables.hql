USE silver;
SET hive.exec.dynamic.partition=true;
SET hive.exec.dynamic.partition.mode=nonstrict;
SET hive.exec.compress.output=true;
SET mapreduce.map.output.compress=true;

DROP TABLE IF EXISTS beneficiary;
CREATE TABLE beneficiary
STORED AS ORC
AS
SELECT
  beneid,
  dob,
  death_date,
  gender_male,
  race,
  renal_disease,
  state,
  county,
  months_part_a,
  months_part_b,
  alzheimer,
  heart_failure,
  kidney_disease,
  cancer,
  copd,
  depression,
  diabetes,
  ischemic_heart,
  osteoporosis,
  rheumatoid_arthritis,
  stroke,
  ip_annual_reimbursed,
  ip_annual_deductible,
  op_annual_reimbursed,
  op_annual_deductible
FROM (
  SELECT
    u.*,
    ROW_NUMBER() OVER (PARTITION BY u.beneid ORDER BY u.split_priority ASC) AS rn
  FROM (
    SELECT
      trim(beneid) AS beneid,
      to_date(CASE WHEN trim(dob) IN ('', 'NA') THEN NULL ELSE trim(dob) END) AS dob,
      to_date(CASE WHEN trim(dod) IN ('', 'NA') THEN NULL ELSE trim(dod) END) AS death_date,
      CASE WHEN trim(gender) = '1' THEN 1 ELSE 0 END AS gender_male,
      CAST(CASE WHEN trim(race) IN ('', 'NA') THEN NULL ELSE trim(race) END AS INT) AS race,
      CASE WHEN trim(renaldiseaseindicator) = 'Y' THEN 1 ELSE 0 END AS renal_disease,
      CAST(CASE WHEN trim(state) IN ('', 'NA') THEN NULL ELSE trim(state) END AS INT) AS state,
      CAST(CASE WHEN trim(county) IN ('', 'NA') THEN NULL ELSE trim(county) END AS INT) AS county,
      CAST(CASE WHEN trim(noofmonths_partacov) IN ('', 'NA') THEN NULL ELSE trim(noofmonths_partacov) END AS INT) AS months_part_a,
      CAST(CASE WHEN trim(noofmonths_partbcov) IN ('', 'NA') THEN NULL ELSE trim(noofmonths_partbcov) END AS INT) AS months_part_b,
      CASE WHEN trim(chroniccond_alzheimer) = '1' THEN 1 ELSE 0 END AS alzheimer,
      CASE WHEN trim(chroniccond_heartfailure) = '1' THEN 1 ELSE 0 END AS heart_failure,
      CASE WHEN trim(chroniccond_kidneydisease) = '1' THEN 1 ELSE 0 END AS kidney_disease,
      CASE WHEN trim(chroniccond_cancer) = '1' THEN 1 ELSE 0 END AS cancer,
      CASE WHEN trim(chroniccond_obstrpulmonary) = '1' THEN 1 ELSE 0 END AS copd,
      CASE WHEN trim(chroniccond_depression) = '1' THEN 1 ELSE 0 END AS depression,
      CASE WHEN trim(chroniccond_diabetes) = '1' THEN 1 ELSE 0 END AS diabetes,
      CASE WHEN trim(chroniccond_ischemicheart) = '1' THEN 1 ELSE 0 END AS ischemic_heart,
      CASE WHEN trim(chroniccond_osteoporasis) = '1' THEN 1 ELSE 0 END AS osteoporosis,
      CASE WHEN trim(chroniccond_rheumatoidarthritis) = '1' THEN 1 ELSE 0 END AS rheumatoid_arthritis,
      CASE WHEN trim(chroniccond_stroke) = '1' THEN 1 ELSE 0 END AS stroke,
      CAST(CASE WHEN trim(ipannualreimbursementamt) IN ('', 'NA') THEN NULL ELSE trim(ipannualreimbursementamt) END AS DOUBLE) AS ip_annual_reimbursed,
      CAST(CASE WHEN trim(ipannualdeductibleamt) IN ('', 'NA') THEN NULL ELSE trim(ipannualdeductibleamt) END AS DOUBLE) AS ip_annual_deductible,
      CAST(CASE WHEN trim(opannualreimbursementamt) IN ('', 'NA') THEN NULL ELSE trim(opannualreimbursementamt) END AS DOUBLE) AS op_annual_reimbursed,
      CAST(CASE WHEN trim(opannualdeductibleamt) IN ('', 'NA') THEN NULL ELSE trim(opannualdeductibleamt) END AS DOUBLE) AS op_annual_deductible,
      1 AS split_priority
    FROM bronze.train_beneficiary
    UNION ALL
    SELECT
      trim(beneid) AS beneid,
      to_date(CASE WHEN trim(dob) IN ('', 'NA') THEN NULL ELSE trim(dob) END) AS dob,
      to_date(CASE WHEN trim(dod) IN ('', 'NA') THEN NULL ELSE trim(dod) END) AS death_date,
      CASE WHEN trim(gender) = '1' THEN 1 ELSE 0 END AS gender_male,
      CAST(CASE WHEN trim(race) IN ('', 'NA') THEN NULL ELSE trim(race) END AS INT) AS race,
      CASE WHEN trim(renaldiseaseindicator) = 'Y' THEN 1 ELSE 0 END AS renal_disease,
      CAST(CASE WHEN trim(state) IN ('', 'NA') THEN NULL ELSE trim(state) END AS INT) AS state,
      CAST(CASE WHEN trim(county) IN ('', 'NA') THEN NULL ELSE trim(county) END AS INT) AS county,
      CAST(CASE WHEN trim(noofmonths_partacov) IN ('', 'NA') THEN NULL ELSE trim(noofmonths_partacov) END AS INT) AS months_part_a,
      CAST(CASE WHEN trim(noofmonths_partbcov) IN ('', 'NA') THEN NULL ELSE trim(noofmonths_partbcov) END AS INT) AS months_part_b,
      CASE WHEN trim(chroniccond_alzheimer) = '1' THEN 1 ELSE 0 END AS alzheimer,
      CASE WHEN trim(chroniccond_heartfailure) = '1' THEN 1 ELSE 0 END AS heart_failure,
      CASE WHEN trim(chroniccond_kidneydisease) = '1' THEN 1 ELSE 0 END AS kidney_disease,
      CASE WHEN trim(chroniccond_cancer) = '1' THEN 1 ELSE 0 END AS cancer,
      CASE WHEN trim(chroniccond_obstrpulmonary) = '1' THEN 1 ELSE 0 END AS copd,
      CASE WHEN trim(chroniccond_depression) = '1' THEN 1 ELSE 0 END AS depression,
      CASE WHEN trim(chroniccond_diabetes) = '1' THEN 1 ELSE 0 END AS diabetes,
      CASE WHEN trim(chroniccond_ischemicheart) = '1' THEN 1 ELSE 0 END AS ischemic_heart,
      CASE WHEN trim(chroniccond_osteoporasis) = '1' THEN 1 ELSE 0 END AS osteoporosis,
      CASE WHEN trim(chroniccond_rheumatoidarthritis) = '1' THEN 1 ELSE 0 END AS rheumatoid_arthritis,
      CASE WHEN trim(chroniccond_stroke) = '1' THEN 1 ELSE 0 END AS stroke,
      CAST(CASE WHEN trim(ipannualreimbursementamt) IN ('', 'NA') THEN NULL ELSE trim(ipannualreimbursementamt) END AS DOUBLE) AS ip_annual_reimbursed,
      CAST(CASE WHEN trim(ipannualdeductibleamt) IN ('', 'NA') THEN NULL ELSE trim(ipannualdeductibleamt) END AS DOUBLE) AS ip_annual_deductible,
      CAST(CASE WHEN trim(opannualreimbursementamt) IN ('', 'NA') THEN NULL ELSE trim(opannualreimbursementamt) END AS DOUBLE) AS op_annual_reimbursed,
      CAST(CASE WHEN trim(opannualdeductibleamt) IN ('', 'NA') THEN NULL ELSE trim(opannualdeductibleamt) END AS DOUBLE) AS op_annual_deductible,
      2 AS split_priority
    FROM bronze.test_beneficiary
  ) u
) d
WHERE rn = 1;

DROP TABLE IF EXISTS inpatient_claims;
CREATE TABLE inpatient_claims
STORED AS ORC
AS
SELECT
  trim(claimid) AS claimid,
  trim(beneid) AS beneid,
  trim(provider) AS provider,
  to_date(CASE WHEN trim(claimstartdt) IN ('', 'NA') THEN NULL ELSE trim(claimstartdt) END) AS claim_start,
  to_date(CASE WHEN trim(claimenddt) IN ('', 'NA') THEN NULL ELSE trim(claimenddt) END) AS claim_end,
  to_date(CASE WHEN trim(admissiondt) IN ('', 'NA') THEN NULL ELSE trim(admissiondt) END) AS admission_date,
  to_date(CASE WHEN trim(dischargedt) IN ('', 'NA') THEN NULL ELSE trim(dischargedt) END) AS discharge_date,
  CAST(CASE WHEN trim(inscclaimamtreimbursed) IN ('', 'NA') THEN NULL ELSE trim(inscclaimamtreimbursed) END AS DOUBLE) AS reimbursed,
  CAST(CASE WHEN trim(deductibleamtpaid) IN ('', 'NA') THEN NULL ELSE trim(deductibleamtpaid) END AS DOUBLE) AS deductible_paid,
  CASE WHEN trim(clmadmitdiagnosiscode) IN ('', 'NA') THEN NULL ELSE trim(clmadmitdiagnosiscode) END AS admit_diagnosis_code,
  CASE WHEN trim(diagnosisgroupcode) IN ('', 'NA') THEN NULL ELSE trim(diagnosisgroupcode) END AS diagnosis_group_code,
  datediff(
    to_date(CASE WHEN trim(dischargedt) IN ('', 'NA') THEN NULL ELSE trim(dischargedt) END),
    to_date(CASE WHEN trim(admissiondt) IN ('', 'NA') THEN NULL ELSE trim(admissiondt) END)
  ) + 1 AS los_days,
  (CASE WHEN attendingphysician IS NOT NULL AND trim(attendingphysician) NOT IN ('', 'NA') THEN 1 ELSE 0 END
 + CASE WHEN operatingphysician IS NOT NULL AND trim(operatingphysician) NOT IN ('', 'NA') THEN 1 ELSE 0 END
 + CASE WHEN otherphysician IS NOT NULL AND trim(otherphysician) NOT IN ('', 'NA') THEN 1 ELSE 0 END) AS n_physicians,
  CASE WHEN trim(clmdiagnosiscode_1) IN ('', 'NA') THEN NULL ELSE trim(clmdiagnosiscode_1) END AS diag_1,
  CASE WHEN trim(clmdiagnosiscode_2) IN ('', 'NA') THEN NULL ELSE trim(clmdiagnosiscode_2) END AS diag_2,
  CASE WHEN trim(clmdiagnosiscode_3) IN ('', 'NA') THEN NULL ELSE trim(clmdiagnosiscode_3) END AS diag_3,
  CASE WHEN trim(clmdiagnosiscode_4) IN ('', 'NA') THEN NULL ELSE trim(clmdiagnosiscode_4) END AS diag_4,
  CASE WHEN trim(clmdiagnosiscode_5) IN ('', 'NA') THEN NULL ELSE trim(clmdiagnosiscode_5) END AS diag_5
FROM bronze.train_inpatient
UNION ALL
SELECT
  trim(claimid),
  trim(beneid),
  trim(provider),
  to_date(CASE WHEN trim(claimstartdt) IN ('', 'NA') THEN NULL ELSE trim(claimstartdt) END),
  to_date(CASE WHEN trim(claimenddt) IN ('', 'NA') THEN NULL ELSE trim(claimenddt) END),
  to_date(CASE WHEN trim(admissiondt) IN ('', 'NA') THEN NULL ELSE trim(admissiondt) END),
  to_date(CASE WHEN trim(dischargedt) IN ('', 'NA') THEN NULL ELSE trim(dischargedt) END),
  CAST(CASE WHEN trim(inscclaimamtreimbursed) IN ('', 'NA') THEN NULL ELSE trim(inscclaimamtreimbursed) END AS DOUBLE),
  CAST(CASE WHEN trim(deductibleamtpaid) IN ('', 'NA') THEN NULL ELSE trim(deductibleamtpaid) END AS DOUBLE),
  CASE WHEN trim(clmadmitdiagnosiscode) IN ('', 'NA') THEN NULL ELSE trim(clmadmitdiagnosiscode) END,
  CASE WHEN trim(diagnosisgroupcode) IN ('', 'NA') THEN NULL ELSE trim(diagnosisgroupcode) END,
  datediff(
    to_date(CASE WHEN trim(dischargedt) IN ('', 'NA') THEN NULL ELSE trim(dischargedt) END),
    to_date(CASE WHEN trim(admissiondt) IN ('', 'NA') THEN NULL ELSE trim(admissiondt) END)
  ) + 1,
  (CASE WHEN attendingphysician IS NOT NULL AND trim(attendingphysician) NOT IN ('', 'NA') THEN 1 ELSE 0 END
 + CASE WHEN operatingphysician IS NOT NULL AND trim(operatingphysician) NOT IN ('', 'NA') THEN 1 ELSE 0 END
 + CASE WHEN otherphysician IS NOT NULL AND trim(otherphysician) NOT IN ('', 'NA') THEN 1 ELSE 0 END),
  CASE WHEN trim(clmdiagnosiscode_1) IN ('', 'NA') THEN NULL ELSE trim(clmdiagnosiscode_1) END,
  CASE WHEN trim(clmdiagnosiscode_2) IN ('', 'NA') THEN NULL ELSE trim(clmdiagnosiscode_2) END,
  CASE WHEN trim(clmdiagnosiscode_3) IN ('', 'NA') THEN NULL ELSE trim(clmdiagnosiscode_3) END,
  CASE WHEN trim(clmdiagnosiscode_4) IN ('', 'NA') THEN NULL ELSE trim(clmdiagnosiscode_4) END,
  CASE WHEN trim(clmdiagnosiscode_5) IN ('', 'NA') THEN NULL ELSE trim(clmdiagnosiscode_5) END
FROM bronze.test_inpatient;

DROP TABLE IF EXISTS outpatient_claims;
CREATE TABLE outpatient_claims
STORED AS ORC
AS
SELECT
  trim(claimid) AS claimid,
  trim(beneid) AS beneid,
  trim(provider) AS provider,
  to_date(CASE WHEN trim(claimstartdt) IN ('', 'NA') THEN NULL ELSE trim(claimstartdt) END) AS claim_start,
  to_date(CASE WHEN trim(claimenddt) IN ('', 'NA') THEN NULL ELSE trim(claimenddt) END) AS claim_end,
  CAST(CASE WHEN trim(inscclaimamtreimbursed) IN ('', 'NA') THEN NULL ELSE trim(inscclaimamtreimbursed) END AS DOUBLE) AS reimbursed,
  CAST(CASE WHEN trim(deductibleamtpaid) IN ('', 'NA') THEN NULL ELSE trim(deductibleamtpaid) END AS DOUBLE) AS deductible_paid,
  CASE WHEN trim(clmadmitdiagnosiscode) IN ('', 'NA') THEN NULL ELSE trim(clmadmitdiagnosiscode) END AS admit_diagnosis_code,
  CASE WHEN trim(clmdiagnosiscode_1) IN ('', 'NA') THEN NULL ELSE trim(clmdiagnosiscode_1) END AS diag_1,
  CASE WHEN trim(clmdiagnosiscode_2) IN ('', 'NA') THEN NULL ELSE trim(clmdiagnosiscode_2) END AS diag_2,
  CASE WHEN trim(clmdiagnosiscode_3) IN ('', 'NA') THEN NULL ELSE trim(clmdiagnosiscode_3) END AS diag_3
FROM bronze.train_outpatient
UNION ALL
SELECT
  trim(claimid),
  trim(beneid),
  trim(provider),
  to_date(CASE WHEN trim(claimstartdt) IN ('', 'NA') THEN NULL ELSE trim(claimstartdt) END),
  to_date(CASE WHEN trim(claimenddt) IN ('', 'NA') THEN NULL ELSE trim(claimenddt) END),
  CAST(CASE WHEN trim(inscclaimamtreimbursed) IN ('', 'NA') THEN NULL ELSE trim(inscclaimamtreimbursed) END AS DOUBLE),
  CAST(CASE WHEN trim(deductibleamtpaid) IN ('', 'NA') THEN NULL ELSE trim(deductibleamtpaid) END AS DOUBLE),
  CASE WHEN trim(clmadmitdiagnosiscode) IN ('', 'NA') THEN NULL ELSE trim(clmadmitdiagnosiscode) END,
  CASE WHEN trim(clmdiagnosiscode_1) IN ('', 'NA') THEN NULL ELSE trim(clmdiagnosiscode_1) END,
  CASE WHEN trim(clmdiagnosiscode_2) IN ('', 'NA') THEN NULL ELSE trim(clmdiagnosiscode_2) END,
  CASE WHEN trim(clmdiagnosiscode_3) IN ('', 'NA') THEN NULL ELSE trim(clmdiagnosiscode_3) END
FROM bronze.test_outpatient;

DROP TABLE IF EXISTS provider_label;
CREATE TABLE provider_label
STORED AS ORC
AS
SELECT
  trim(provider) AS provider,
  trim(potentialfraud) AS potential_fraud,
  CASE WHEN trim(potentialfraud) = 'Yes' THEN 1 ELSE 0 END AS is_fraud
FROM bronze.train_labels;

DROP TABLE IF EXISTS hospital_stay;
CREATE TABLE hospital_stay
STORED AS ORC
AS
SELECT
  trim(eid) AS eid,
  to_date(from_unixtime(unix_timestamp(trim(vdate), 'M/d/yyyy'))) AS visit_date,
  CAST(regexp_replace(CASE WHEN trim(rcount) IN ('', 'NA') THEN NULL ELSE trim(rcount) END, '\\+', '') AS INT) AS readmission_count,
  trim(gender) AS gender,
  CAST(CASE WHEN trim(hematocrit) IN ('', 'NA') THEN NULL ELSE trim(hematocrit) END AS DOUBLE) AS hematocrit,
  CAST(CASE WHEN trim(neutrophils) IN ('', 'NA') THEN NULL ELSE trim(neutrophils) END AS DOUBLE) AS neutrophils,
  CAST(CASE WHEN trim(sodium) IN ('', 'NA') THEN NULL ELSE trim(sodium) END AS DOUBLE) AS sodium,
  CAST(CASE WHEN trim(glucose) IN ('', 'NA') THEN NULL ELSE trim(glucose) END AS DOUBLE) AS glucose,
  CAST(CASE WHEN trim(bloodureanitro) IN ('', 'NA') THEN NULL ELSE trim(bloodureanitro) END AS DOUBLE) AS blood_urea_nitrogen,
  CAST(CASE WHEN trim(creatinine) IN ('', 'NA') THEN NULL ELSE trim(creatinine) END AS DOUBLE) AS creatinine,
  CAST(CASE WHEN trim(bmi) IN ('', 'NA') THEN NULL ELSE trim(bmi) END AS DOUBLE) AS bmi,
  CAST(CASE WHEN trim(pulse) IN ('', 'NA') THEN NULL ELSE trim(pulse) END AS INT) AS pulse,
  CAST(CASE WHEN trim(respiration) IN ('', 'NA') THEN NULL ELSE trim(respiration) END AS DOUBLE) AS respiration,
  CAST(CASE WHEN trim(secondarydiagnosisnonicd9) IN ('', 'NA') THEN NULL ELSE trim(secondarydiagnosisnonicd9) END AS INT) AS secondary_diagnosis_nonicd9,
  CASE WHEN trim(dialysisrenalendstage) = '1' THEN 1 ELSE 0 END AS dialysis_renal_endstage,
  CASE WHEN trim(asthma) = '1' THEN 1 ELSE 0 END AS asthma,
  CASE WHEN trim(irondef) = '1' THEN 1 ELSE 0 END AS iron_deficiency,
  CASE WHEN trim(pneum) = '1' THEN 1 ELSE 0 END AS pneumonia,
  CASE WHEN trim(substancedependence) = '1' THEN 1 ELSE 0 END AS substance_dependence,
  CASE WHEN trim(psychologicaldisordermajor) = '1' THEN 1 ELSE 0 END AS psych_disorder_major,
  CASE WHEN trim(depress) = '1' THEN 1 ELSE 0 END AS depression,
  CASE WHEN trim(psychother) = '1' THEN 1 ELSE 0 END AS psychotherapy,
  CASE WHEN trim(fibrosisandother) = '1' THEN 1 ELSE 0 END AS fibrosis,
  CASE WHEN trim(malnutrition) = '1' THEN 1 ELSE 0 END AS malnutrition,
  CASE WHEN trim(hemo) = '1' THEN 1 ELSE 0 END AS hemodialysis,
  trim(facid) AS facility_id,
  CAST(CASE WHEN trim(lengthofstay) IN ('', 'NA') THEN NULL ELSE trim(lengthofstay) END AS INT) AS length_of_stay
FROM bronze.length_of_stay;

SELECT 'beneficiary' AS t, COUNT(*) AS n FROM beneficiary
UNION ALL SELECT 'inpatient_claims', COUNT(*) FROM inpatient_claims
UNION ALL SELECT 'outpatient_claims', COUNT(*) FROM outpatient_claims
UNION ALL SELECT 'provider_label', COUNT(*) FROM provider_label
UNION ALL SELECT 'hospital_stay', COUNT(*) FROM hospital_stay;

SELECT potential_fraud,
       COUNT(*) AS providers,
       ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 2) AS pct
FROM provider_label
GROUP BY potential_fraud;

SELECT COUNT(*) AS inpatient_claims,
       ROUND(SUM(reimbursed) / 1000000.0, 2) AS total_reimbursed_millions,
       ROUND(AVG(los_days), 2) AS mean_los_days,
       MAX(los_days) AS max_los_days,
       MIN(los_days) AS min_los_days
FROM inpatient_claims;
