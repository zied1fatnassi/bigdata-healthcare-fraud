$ErrorActionPreference = "Stop"

$Root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location $Root

$wslCmd = Get-Command wsl -ErrorAction SilentlyContinue
if ($wslCmd) {
    $drive = $Root.Substring(0, 1).ToLowerInvariant()
    $rest = $Root.Substring(2) -replace "\\", "/"
    $wslRoot = "/mnt/$drive$rest"
    $hasTool = & wsl bash -lc "export PATH=`"`$HOME/.local/bin:`$PATH`" && (command -v weasyprint >/dev/null 2>&1 || command -v uvx >/dev/null 2>&1)" 2>$null
    if ($LASTEXITCODE -eq 0) {
        & wsl bash -lc "cd '$wslRoot' && bash scripts/50_build_docs.sh"
        if ($LASTEXITCODE -eq 0) {
            exit 0
        }
        throw "WSL documentation build failed with exit code $LASTEXITCODE"
    }
}

function Resolve-PandocPath {
    $cmd = Get-Command pandoc -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }

    $pyCandidates = @(
        (Join-Path $Root ".venv\Scripts\python.exe"),
        (Join-Path $Root ".venv\bin\python")
    )
    $sysPy = Get-Command python -ErrorAction SilentlyContinue
    if ($sysPy) { $pyCandidates += $sysPy.Source }

    foreach ($py in $pyCandidates) {
        if ($py -and (Test-Path $py)) {
            $out = & $py -c "import pypandoc; print(pypandoc.get_pandoc_path())" 2>$null
            if ($LASTEXITCODE -eq 0 -and $out) { return $out.Trim() }
        }
    }

    $uvx = Get-Command uvx -ErrorAction SilentlyContinue
    if ($uvx) {
        $out = & $uvx --quiet --from pypandoc-binary python -c "import pypandoc; print(pypandoc.get_pandoc_path())" 2>$null
        if ($LASTEXITCODE -eq 0 -and $out) { return $out.Trim() }
    }

    throw "pandoc not found. Install pandoc, pypandoc-binary, or uv."
}

function Resolve-BrowserPath {
    $candidates = @(
        "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        "C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        "C:\Program Files\Google\Chrome\Application\chrome.exe"
    )
    foreach ($c in $candidates) {
        if (Test-Path $c) { return $c }
    }
    $edgeCmd = Get-Command msedge -ErrorAction SilentlyContinue
    if ($edgeCmd) { return $edgeCmd.Source }
    $chromeCmd = Get-Command chrome -ErrorAction SilentlyContinue
    if ($chromeCmd) { return $chromeCmd.Source }
    return $null
}

$pandoc = Resolve-PandocPath
Write-Host "pandoc: $pandoc"

$tmpDir = Join-Path ([System.IO.Path]::GetTempPath()) ("healthfraud_docs_" + [System.Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $tmpDir | Out-Null

try {
    $guideHtml = Join-Path $tmpDir "guide.html"
    $readmeHtml = Join-Path $tmpDir "readme.html"

    & $pandoc "GUIDE.md" -t html5 --standalone --embed-resources --toc --toc-depth=2 `
        --css="docs/print.css" --resource-path="$Root" -o $guideHtml
    if ($LASTEXITCODE -ne 0) { throw "pandoc failed building guide.html" }

    & $pandoc "GUIDE.md" --toc --toc-depth=2 --resource-path="$Root" -o (Join-Path $Root "GUIDE.docx")
    if ($LASTEXITCODE -ne 0) { throw "pandoc failed building GUIDE.docx" }

    & $pandoc "README.md" -t html5 --standalone --embed-resources `
        --css="docs/print.css" --resource-path="$Root" `
        --metadata "title=Healthcare Provider Fraud & Hospital Stay BI" `
        -o $readmeHtml
    if ($LASTEXITCODE -ne 0) { throw "pandoc failed building readme.html" }

    $weasy = Get-Command weasyprint -ErrorAction SilentlyContinue
    if ($weasy) {
        & $weasy.Source $guideHtml (Join-Path $Root "GUIDE.pdf")
        if ($LASTEXITCODE -ne 0) { throw "weasyprint failed building GUIDE.pdf" }
        & $weasy.Source $readmeHtml (Join-Path $Root "README.pdf")
        if ($LASTEXITCODE -ne 0) { throw "weasyprint failed building README.pdf" }
    } else {
        $browser = Resolve-BrowserPath
        if (-not $browser) {
            throw "Neither weasyprint nor Edge/Chrome headless browser found for PDF generation."
        }
        $guideUri = ([System.Uri]$guideHtml).AbsoluteUri
        $readmeUri = ([System.Uri]$readmeHtml).AbsoluteUri
        & $browser --headless --disable-gpu --no-pdf-header-footer ("--print-to-pdf=" + (Join-Path $Root "GUIDE.pdf")) $guideUri | Out-Null
        & $browser --headless --disable-gpu --no-pdf-header-footer ("--print-to-pdf=" + (Join-Path $Root "README.pdf")) $readmeUri | Out-Null
    }

    foreach ($artifact in @("GUIDE.pdf", "GUIDE.docx", "README.pdf")) {
        $fullPath = Join-Path $Root $artifact
        if (-not (Test-Path $fullPath) -or (Get-Item $fullPath).Length -le 0) {
            throw "Generated artifact missing or empty: $artifact"
        }
        $kb = [Math]::Round((Get-Item $fullPath).Length / 1024, 1)
        Write-Host ("  built {0,-12} {1} KB" -f $artifact, $kb)
    }
} finally {
    if (Test-Path $tmpDir) {
        Remove-Item -Recurse -Force $tmpDir
    }
}
