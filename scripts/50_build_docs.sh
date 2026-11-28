#!/usr/bin/env bash
set -euo pipefail

export PATH="$HOME/.local/bin:$PATH"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
UNAME_S="$(uname -s)"

resolve_pandoc() {
  if command -v pandoc >/dev/null 2>&1; then
    command -v pandoc
    return 0
  fi
  local candidates=()
  case "$UNAME_S" in
    MINGW*|MSYS*|CYGWIN*)
      candidates+=("$ROOT/.venv/Scripts/python.exe")
      ;;
    *)
      candidates+=("$ROOT/.venv/bin/python")
      ;;
  esac
  candidates+=("$(command -v python3 || true)" "$(command -v python || true)")
  local py
  for py in "${candidates[@]}"; do
    if [ -n "$py" ] && [ -x "$py" ]; then
      if "$py" -c "import pypandoc" >/dev/null 2>&1; then
        "$py" -c "import pypandoc; print(pypandoc.get_pandoc_path())" | tr -d '\r'
        return 0
      fi
    fi
  done
  if command -v uvx >/dev/null 2>&1; then
    uvx --quiet --from pypandoc-binary python3 -c "import pypandoc; print(pypandoc.get_pandoc_path())" | tr -d '\r'
    return 0
  fi
  echo "ERROR: pandoc not found (install pandoc, pypandoc-binary, or uv)" >&2
  return 1
}

run_weasyprint() {
  local html_in="$1"
  local pdf_out="$2"
  local candidates=()
  case "$UNAME_S" in
    MINGW*|MSYS*|CYGWIN*)
      candidates+=("$ROOT/.venv/Scripts/weasyprint.exe")
      ;;
    *)
      candidates+=("$ROOT/.venv/bin/weasyprint")
      ;;
  esac
  candidates+=("$(command -v weasyprint || true)" "$HOME/.local/bin/weasyprint")
  local bin
  for bin in "${candidates[@]}"; do
    if [ -n "$bin" ] && [ -x "$bin" ]; then
      "$bin" "$html_in" "$pdf_out"
      return 0
    fi
  done
  if command -v uvx >/dev/null 2>&1; then
    uvx --quiet --from weasyprint weasyprint "$html_in" "$pdf_out"
    return 0
  fi
  echo "ERROR: weasyprint not found (install weasyprint or uv)" >&2
  return 1
}

PANDOC="$(resolve_pandoc)"
echo "pandoc: $PANDOC"

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

"$PANDOC" GUIDE.md -t html5 --standalone --embed-resources --toc --toc-depth=2 \
  --css=docs/print.css --resource-path="$ROOT" -o "$TMP_DIR/guide.html"
run_weasyprint "$TMP_DIR/guide.html" "$ROOT/GUIDE.pdf"

"$PANDOC" GUIDE.md --toc --toc-depth=2 --resource-path="$ROOT" -o "$ROOT/GUIDE.docx"

"$PANDOC" README.md -t html5 --standalone --embed-resources \
  --css=docs/print.css --resource-path="$ROOT" \
  --metadata title="Healthcare Provider Fraud & Hospital Stay BI" \
  -o "$TMP_DIR/readme.html"
run_weasyprint "$TMP_DIR/readme.html" "$ROOT/README.pdf"

for artifact in GUIDE.pdf GUIDE.docx README.pdf; do
  if [ ! -s "$ROOT/$artifact" ]; then
    echo "ERROR: generated artifact missing or empty: $artifact" >&2
    exit 1
  fi
  printf '  built %-12s %s\n' "$artifact" "$(du -h "$ROOT/$artifact" | cut -f1)"
done
