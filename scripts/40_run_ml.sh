#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
mkdir -p "$ROOT/reports" "$ROOT/data/gold"

resolve_python() {
  if [ -n "${PYTHON_BIN:-}" ] && [ -x "${PYTHON_BIN}" ]; then
    printf '%s\n' "${PYTHON_BIN}"
    return 0
  fi
  if [ -x "$ROOT/.venv/bin/python" ]; then
    printf '%s\n' "$ROOT/.venv/bin/python"
    return 0
  fi
  if [ -x "$ROOT/.venv/Scripts/python.exe" ]; then
    printf '%s\n' "$ROOT/.venv/Scripts/python.exe"
    return 0
  fi
  if command -v python3 >/dev/null 2>&1; then
    command -v python3
    return 0
  fi
  if command -v python >/dev/null 2>&1; then
    command -v python
    return 0
  fi
  return 1
}

PY="$(resolve_python || true)"
if [ -z "$PY" ]; then
  echo "Python interpreter not found. Create .venv and install requirements.txt first." >&2
  exit 1
fi

echo "Using Python: $PY"
echo "== 1/3 Supervised classification : provider fraud"
"$PY" "$ROOT/ml/02_classification.py" | tee "$ROOT/reports/classification_stdout.txt" | tail -n 25

echo
echo "== 2/3 Supervised regression : length of stay"
"$PY" "$ROOT/ml/03_regression_los.py" | tee "$ROOT/reports/regression_stdout.txt" | tail -n 25

echo
echo "== 3/3 Unsupervised clustering : patient risk profiles"
"$PY" "$ROOT/ml/04_clustering.py" | tee "$ROOT/reports/clustering_stdout.txt" | tail -n 25

echo
echo "All metric files:"
ls -1 "$ROOT/reports"
