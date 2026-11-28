#!/usr/bin/env bash
set -euo pipefail
export MSYS_NO_PATHCONV=1
export MSYS2_ARG_CONV_EXCL='*'

BLOCK="${1:-128m}"
NN="namenode"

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

hdfs() { dcmd exec "$NN" hdfs dfs "$@"; }

wait_for_hdfs() {
  local tries=30
  for ((i=1; i<=tries; i++)); do
    local status
    status="$(dcmd inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$NN" 2>/dev/null || true)"
    if [ "$status" = "healthy" ] || [ "$status" = "running" ]; then
      if dcmd exec "$NN" hdfs dfsadmin -safemode wait >/dev/null 2>&1; then
        local live
        live="$(dcmd exec "$NN" hdfs dfsadmin -report 2>/dev/null | awk -F'[()]' '/Live datanodes/{print $2; exit}' || true)"
        if [ "${live:-0}" -ge 2 ]; then
          return 0
        fi
      fi
    fi
    sleep 2
  done
  echo "ERROR: HDFS cluster did not become ready with 2 live datanodes in time" >&2
  exit 1
}

echo "== 0. Waiting for HDFS cluster (NameNode out of safe mode, 2 DataNodes live)"
wait_for_hdfs

echo "== 1. Creating the HDFS layout"
hdfs -mkdir -p \
  /data/bronze/train_labels /data/bronze/test_labels \
  /data/bronze/train_beneficiary /data/bronze/test_beneficiary \
  /data/bronze/train_inpatient /data/bronze/test_inpatient \
  /data/bronze/train_outpatient /data/bronze/test_outpatient \
  /data/bronze/length_of_stay \
  /data/silver /data/gold /data/gold/export

echo "== 2. Uploading the 8 Kaggle files + LengthOfStay.csv (blocksize=$BLOCK)"
put() {
  dcmd exec "$NN" hdfs dfs -Ddfs.blocksize="$BLOCK" -put -f "/data/raw/$1" "$2"
  hdfs -test -s "$2"
}

put "Train-1542865627584.csv"                 /data/bronze/train_labels/part-000.csv
put "Test-1542969243754.csv"                  /data/bronze/test_labels/part-000.csv
put "Train_Beneficiarydata-1542865627584.csv" /data/bronze/train_beneficiary/part-000.csv
put "Test_Beneficiarydata-1542969243754.csv"  /data/bronze/test_beneficiary/part-000.csv
put "Train_Inpatientdata-1542865627584.csv"   /data/bronze/train_inpatient/part-000.csv
put "Test_Inpatientdata-1542969243754.csv"    /data/bronze/test_inpatient/part-000.csv
put "Train_Outpatientdata-1542865627584.csv"  /data/bronze/train_outpatient/part-000.csv
put "Test_Outpatientdata-1542969243754.csv"   /data/bronze/test_outpatient/part-000.csv
put "LengthOfStay.csv"                        /data/bronze/length_of_stay/part-000.csv

echo "== 3. What HDFS actually stores"
hdfs -ls -h /data/bronze/train_outpatient
hdfs -du -h /data/bronze

echo "== 4. Block map of the largest file"
dcmd exec "$NN" hdfs fsck /data/bronze/train_outpatient/part-000.csv -files -blocks

echo "== 5. Aggregate cluster status"
report_out="$(dcmd exec "$NN" hdfs dfsadmin -report)"
printf '%s\n' "$report_out" | head -n 30

echo
echo "Done. Bronze layer = $(hdfs -du -s -h /data/bronze | awk '{print $1, $2}')"
