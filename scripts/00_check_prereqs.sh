#!/usr/bin/env bash
set -uo pipefail
export MSYS_NO_PATHCONV=1
export MSYS2_ARG_CONV_EXCL='*'
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
fail=0

say()  { printf '\n\033[1m%s\033[0m\n' "$*"; }
ok()   { printf '  [OK]   %s\n' "$*"; }
bad()  { printf '  [FAIL] %s\n' "$*"; fail=1; }
warn() { printf '  [WARN] %s\n' "$*"; }

dcmd() {
  if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
    command docker "$@"
  elif command -v wsl.exe >/dev/null 2>&1 && wsl.exe -d Ubuntu -- docker info >/dev/null 2>&1; then
    wsl.exe -d Ubuntu -- docker "$@"
  else
    command docker "$@"
  fi
}

say "1. Docker"
if dcmd --version >/dev/null 2>&1; then
  ok "docker $(dcmd --version | awk '{print $3}' | tr -d ',')"
  if dcmd info >/dev/null 2>&1; then
    ok "docker daemon reachable"
  else
    bad "docker installed but the daemon is not reachable"
  fi
  if dcmd compose version >/dev/null 2>&1; then
    ok "$(dcmd compose version)"
  else
    bad "docker compose plugin missing"
  fi
else
  bad "docker not installed"
fi

say "2. Memory (the stack needs ~8 GB total, >=6 GB available)"
avail=""
if [ -r /proc/meminfo ]; then
  avail=$(awk '/MemAvailable/{printf "%d", $2/1024/1024}' /proc/meminfo)
elif command -v powershell.exe >/dev/null 2>&1; then
  avail=$(powershell.exe -NoProfile -Command "[int]([math]::Floor((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory / 1048576))" 2>/dev/null | tr -d '\r')
elif [ -x /c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe ]; then
  avail=$(/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe -NoProfile -Command "[int]([math]::Floor((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory / 1048576))" 2>/dev/null | tr -d '\r')
elif command -v wsl.exe >/dev/null 2>&1; then
  avail=$(wsl.exe -d Ubuntu -- awk '/MemAvailable/{printf "%d", $2/1024/1024}' /proc/meminfo 2>/dev/null | tr -d '\r')
elif command -v sysctl >/dev/null 2>&1; then
  avail=$(sysctl -n hw.memsize 2>/dev/null | awk '{printf "%d", $1/1024/1024/1024}')
fi
if [ -n "$avail" ]; then
  printf '  available: %s GB\n' "$avail"
  if [ "$avail" -ge 6 ]; then
    ok "enough RAM for namenode + 2 datanodes + yarn + hive"
  else
    warn "less than 6 GB free — close heavy apps before 'docker compose up'"
  fi
else
  warn "could not determine available RAM on this platform"
fi

say "3. Disk (raw data 124 MB + HDFS replicas x2 + images ~2 GB)"
printf '  free on project volume: %s\n' "$(df -Pk "$ROOT" | awk 'NR==2{printf "%.1f GB", $4/1024/1024}')"

say "4. Host ports"
port_listening() {
  local p="$1"
  if command -v ss >/dev/null 2>&1; then
    ss -ltn "( sport = :$p )" 2>/dev/null | grep -q LISTEN && return 0
  elif command -v netstat >/dev/null 2>&1; then
    netstat -an 2>/dev/null | grep -E "[:.]${p}[[:space:]].*LISTENING|[:.]${p}[[:space:]].*LISTEN" -q && return 0
  fi
  if command -v wsl.exe >/dev/null 2>&1 && wsl.exe -d Ubuntu -- ss -ltn "( sport = :$p )" 2>/dev/null | grep -q LISTEN; then
    return 0
  fi
  return 1
}

running_stack=""
if dcmd info >/dev/null 2>&1; then
  running_stack="$(dcmd ps --filter 'label=com.docker.compose.project=healthfraud' --format '{{.Ports}}' 2>/dev/null || true)"
fi

for p in 9870 8088 10000 19888; do
  if port_listening "$p"; then
    if printf '%s' "$running_stack" | grep -q ":${p}->"; then
      ok "port $p active (healthfraud cluster running)"
    else
      bad "port $p already in use by another process"
    fi
  else
    ok "port $p free"
  fi
done
if port_listening 9000; then
  warn "port 9000 is already used on this machine — compose intentionally keeps NameNode RPC internal"
fi

say "5. Python + dataset"
if [ -s "$ROOT/.venv/bin/python" ] && "$ROOT/.venv/bin/python" --version >/dev/null 2>&1; then
  ok "venv present: $("$ROOT/.venv/bin/python" --version 2>&1 | tr -d '\r')"
elif [ -s "$ROOT/.venv/Scripts/python.exe" ] && "$ROOT/.venv/Scripts/python.exe" --version >/dev/null 2>&1; then
  ok "venv present: $("$ROOT/.venv/Scripts/python.exe" --version 2>&1 | tr -d '\r')"
elif command -v python3 >/dev/null 2>&1; then
  ok "system python3 present: $(python3 --version 2>&1 | tr -d '\r')"
elif command -v python >/dev/null 2>&1; then
  ok "system python present: $(python --version 2>&1 | tr -d '\r')"
else
  warn "no Python interpreter found in .venv or PATH"
fi

expected=(
  "Train-1542865627584.csv:5410"
  "Train_Beneficiarydata-1542865627584.csv:138556"
  "Train_Inpatientdata-1542865627584.csv:40474"
  "Train_Outpatientdata-1542865627584.csv:517737"
  "Test-1542969243754.csv:1353"
  "Test_Beneficiarydata-1542969243754.csv:63968"
  "Test_Inpatientdata-1542969243754.csv:9551"
  "Test_Outpatientdata-1542969243754.csv:125841"
  "LengthOfStay.csv:100000"
)
for e in "${expected[@]}"; do
  f="${e%%:*}"; want="${e##*:}"
  if [ -f "$ROOT/data/raw/$f" ]; then
    got=$(awk 'END{print NR-1}' "$ROOT/data/raw/$f")
    if [ "$got" -eq "$want" ]; then
      ok "$f ($want data rows + header)"
    else
      warn "$f has $got data rows, expected $want"
    fi
  else
    bad "missing data/raw/$f"
  fi
done

say "RESULT"
if [ "$fail" -eq 0 ]; then
  printf '  All blocking checks passed.\n'
else
  printf '  Fix the [FAIL] lines above, then run this script again.\n'
fi
exit "$fail"
