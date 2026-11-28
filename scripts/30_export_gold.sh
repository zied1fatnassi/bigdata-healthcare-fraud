#!/usr/bin/env bash
set -euo pipefail
export MSYS_NO_PATHCONV=1
export MSYS2_ARG_CONV_EXCL='*'
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="$ROOT/data/gold"
HS="hiveserver2"
NN="namenode"
mkdir -p "$OUT"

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
  echo "ERROR: HiveServer2 did not become ready" >&2
  exit 1
}

export_table() {
  local table="$1" cols="$2"
  local tmp="$OUT/$table.csv.tmp"
  local header
  header="$(dcmd exec "$HS" beeline -u "jdbc:hive2://localhost:10000" -n root \
    --silent=true --showHeader=true --outputformat=csv2 \
    --hiveconf hive.resultset.use.unique.column.names=false \
    -e "SELECT $cols FROM gold.$table LIMIT 0;" 2>/dev/null \
    | tr -d '\r' | sed -E 's/^[0-9]+: jdbc:[^>]+> //' | awk 'NF && !done{print; done=1}')"

  if [ -z "$header" ]; then
    echo "ERROR: failed to read schema header for gold.$table" >&2
    exit 1
  fi

  printf '%s\n' "$header" > "$tmp"
  dcmd exec "$NN" hdfs dfs -cat "/data/gold/export/$table/*" 2>/dev/null | tr -d '\r' >> "$tmp"

  local rows
  rows=$(awk -F, 'NR==1{c=NF; next} NF!=c{bad++} END{if (bad>0) exit 2; print NR-1}' "$tmp")
  if [ -z "$rows" ] || [ "$rows" -le 0 ]; then
    echo "ERROR: exported $table.csv is empty or malformed" >&2
    rm -f "$tmp"
    exit 1
  fi

  mv -f "$tmp" "$OUT/$table.csv"
  printf '  %-28s %8s rows\n' "$table.csv" "$rows"
}

echo "== 0. Waiting for HiveServer2"
wait_for_hive

echo "== 1. Refreshing HDFS Gold exports"
dcmd exec -i "$HS" sh -c "cat > /tmp/export_gold.hql" << 'EOF'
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
EOF

dcmd exec "$HS" beeline -u "jdbc:hive2://localhost:10000" -n root \
  --silent=true -f /tmp/export_gold.hql >/dev/null

echo "== 2. Writing Gold CSV files to $OUT"
export_table "fact_claims" "claim_id,bene_id,provider,claim_date_key,claim_start,reimbursed,deductible_paid,los_days,n_physicians,admit_diagnosis,diagnosis_group,has_deductible,claim_type"
export_table "dim_provider" "*"
export_table "dim_beneficiary" "*"
export_table "dim_date" "*"
export_table "fact_provider_features" "*"

echo
echo "== 3. Current files in $OUT"
ls -1 "$OUT" | sed 's/^/  /'
