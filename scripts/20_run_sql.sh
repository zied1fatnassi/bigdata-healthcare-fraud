#!/usr/bin/env bash
set -euo pipefail
export MSYS_NO_PATHCONV=1
export MSYS2_ARG_CONV_EXCL='*'
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HS="hiveserver2"

dcmd() {
  if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
    command docker "$@"
  elif command -v wsl.exe >/dev/null 2>&1 && wsl.exe -d Ubuntu -- docker info >/dev/null 2>&1; then
    wsl.exe -d Ubuntu -- docker "$@"
  else
    echo "ERROR: Docker daemon is not reachable" >&2
    exit 1
  fi
}

wait_for_hive() {
  local tries=45
  for ((i=1; i<=tries; i++)); do
    if dcmd exec "$HS" beeline -u "jdbc:hive2://localhost:10000" -n root --silent=true -e "SELECT 1;" >/dev/null 2>&1; then
      return 0
    fi
    sleep 2
  done
  echo "ERROR: HiveServer2 did not become ready on jdbc:hive2://localhost:10000" >&2
  exit 1
}

run_hql() {
  local label="$1" file="$2"
  echo
  echo "=============================================================="
  echo "== $label"
  echo "=============================================================="
  tr -d '\r' < "$ROOT/sql/$file" | dcmd exec -i "$HS" sh -c "cat > /tmp/$file"
  dcmd exec "$HS" beeline -u "jdbc:hive2://localhost:10000" -n root \
    --silent=true --outputformat=tsv2 -f "/tmp/$file"
}

echo "== 0. Waiting for HiveServer2"
wait_for_hive

run_hql "Step 1/5  databases (bronze / silver / gold)"          "00_databases.hql"
run_hql "Step 2/5  bronze: external tables over raw CSV"        "01_bronze_tables.hql"
run_hql "Step 3/5  silver: typed, cleaned, deduplicated ORC"    "02_silver_tables.hql"
run_hql "Step 4/5  gold: star schema + quality gates"           "03_gold_star_schema.hql"
run_hql "Step 5/5  kpis + HDFS CSV export"                      "04_kpis_and_export.hql"

echo
echo "== Verifying Gold quality gates"
gate_out="$(dcmd exec "$HS" beeline -u "jdbc:hive2://localhost:10000" -n root \
  --silent=true --showHeader=false --outputformat=tsv2 \
  -e "SELECT SUM(CASE WHEN f.bene_id IS NULL THEN 1 ELSE 0 END), SUM(CASE WHEN f.provider IS NULL THEN 1 ELSE 0 END), SUM(CASE WHEN f.claim_date_key IS NULL THEN 1 ELSE 0 END), SUM(CASE WHEN f.reimbursed < 0 THEN 1 ELSE 0 END), SUM(CASE WHEN f.claim_type='Inpatient' AND (f.los_days < 1 OR f.los_days > 365) THEN 1 ELSE 0 END), SUM(CASE WHEN b.bene_id IS NULL THEN 1 ELSE 0 END), SUM(CASE WHEN p.provider IS NULL THEN 1 ELSE 0 END) FROM gold.fact_claims f LEFT JOIN gold.dim_beneficiary b ON f.bene_id = b.bene_id LEFT JOIN gold.dim_provider p ON f.provider = p.provider;" 2>/dev/null | tr -d '\r' | sed -E 's/^[0-9]+: jdbc:[^>]+> //' | awk 'NF{line=$0} END{print line}')"

if [ "$gate_out" != $'0\t0\t0\t0\t0\t0\t0' ]; then
  echo "ERROR: Quality gate check failed: [$gate_out]" >&2
  exit 1
fi
echo "Quality gates passed: $gate_out"

dup_out="$(dcmd exec "$HS" beeline -u "jdbc:hive2://localhost:10000" -n root \
  --silent=true --showHeader=false --outputformat=tsv2 \
  -e "SELECT SUM(dups) FROM (SELECT COUNT(*) - COUNT(DISTINCT claim_id) AS dups FROM gold.fact_claims UNION ALL SELECT COUNT(*) - COUNT(DISTINCT bene_id) FROM gold.dim_beneficiary UNION ALL SELECT COUNT(*) - COUNT(DISTINCT provider) FROM gold.dim_provider UNION ALL SELECT COUNT(*) - COUNT(DISTINCT date_key) FROM gold.dim_date UNION ALL SELECT COUNT(*) - COUNT(DISTINCT provider) FROM gold.fact_provider_features) t;" 2>/dev/null | tr -d '\r' | sed -E 's/^[0-9]+: jdbc:[^>]+> //' | awk 'NF{line=$0} END{print line}')"

if [ "$dup_out" != "0" ]; then
  echo "ERROR: Duplicate key check failed: $dup_out duplicates" >&2
  exit 1
fi
echo "Duplicate key check passed: 0 duplicates across all 5 Gold tables"
echo
echo "Pipeline OK."
