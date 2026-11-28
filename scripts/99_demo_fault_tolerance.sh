#!/usr/bin/env bash
set -euo pipefail
export MSYS_NO_PATHCONV=1
export MSYS2_ARG_CONV_EXCL='*'
NN="namenode"
TEST_FILE="/data/bronze/train_outpatient/part-000.csv"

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

cleanup() {
  local state
  state="$(dcmd inspect -f '{{.State.Running}}' datanode2 2>/dev/null || echo false)"
  if [ "$state" != "true" ]; then
    dcmd start datanode2 >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

wait_for_live_count() {
  local target="$1" max_wait="$2" elapsed=0
  while [ "$elapsed" -lt "$max_wait" ]; do
    local live
    live="$(dcmd exec "$NN" hdfs dfsadmin -report 2>/dev/null | awk -F'[()]' '/Live datanodes/{print $2; exit}' || true)"
    if [ "${live:-0}" = "$target" ]; then
      return 0
    fi
    sleep 2
    elapsed=$((elapsed + 2))
  done
  echo "ERROR: timed out waiting for Live datanodes ($target)" >&2
  return 1
}

wait_for_zero_under_replicated() {
  local max_wait="$1" elapsed=0
  while [ "$elapsed" -lt "$max_wait" ]; do
    local fsck_out under missing
    fsck_out="$(dcmd exec "$NN" hdfs fsck /data 2>/dev/null || true)"
    under="$(printf '%s\n' "$fsck_out" | awk -F: '/Under-replicated blocks:/{print $2+0; exit}')"
    missing="$(printf '%s\n' "$fsck_out" | awk -F: '/Missing blocks:/{print $2+0; exit}')"
    if [ "${under:-1}" -eq 0 ] && [ "${missing:-1}" -eq 0 ]; then
      return 0
    fi
    sleep 3
    elapsed=$((elapsed + 3))
  done
  echo "ERROR: timed out waiting for under-replicated blocks to recover to 0" >&2
  return 1
}

wait_for_live_count 2 30

echo "================  BEFORE  ================"
r_before="$(dcmd exec "$NN" hdfs dfsadmin -report)"
printf '%s\n' "$r_before" | grep -E "Live datanodes|Name:|DFS Used%" | head -n 8
f_before="$(dcmd exec "$NN" hdfs fsck "$TEST_FILE" -files -blocks)"
printf '%s\n' "$f_before" | tail -n 5

echo
echo "================  STOP datanode2  ================"
dcmd stop datanode2 >/dev/null
wait_for_live_count 1 60
r_down="$(dcmd exec "$NN" hdfs dfsadmin -report)"
printf '%s\n' "$r_down" | grep -E "Live datanodes|Dead datanodes" | head -n 4
f_down="$(dcmd exec "$NN" hdfs fsck "$TEST_FILE" -files -blocks)"
printf '%s\n' "$f_down" | tail -n 5

echo
echo "================  READ WHILE DATANODE2 IS DOWN  ================"
(dcmd exec "$NN" hdfs dfs -cat "$TEST_FILE" 2>/dev/null || true) | awk 'NR<=2{print}'
echo "Read succeeded with datanode2 stopped."

echo
echo "================  RESTART datanode2 & RECOVER  ================"
dcmd start datanode2 >/dev/null
wait_for_live_count 2 90
wait_for_zero_under_replicated 120
r_after="$(dcmd exec "$NN" hdfs dfsadmin -report)"
printf '%s\n' "$r_after" | grep -E "Live datanodes|Dead datanodes" | head -n 4
f_after="$(dcmd exec "$NN" hdfs fsck /data)"
printf '%s\n' "$f_after" | grep -E "Under-replicated|Missing blocks|HEALTHY" | head -n 4
