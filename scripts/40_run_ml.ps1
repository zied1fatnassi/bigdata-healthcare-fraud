param(
    [switch]$RunTests
)

$ErrorActionPreference = "Stop"

$Root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$ReportsDir = Join-Path $Root "reports"
$GoldDir = Join-Path $Root "data\gold"
New-Item -ItemType Directory -Force -Path $ReportsDir | Out-Null
New-Item -ItemType Directory -Force -Path $GoldDir | Out-Null

$PythonCandidates = @(
    (Join-Path $Root ".venv\Scripts\python.exe"),
    (Join-Path $Root ".venv\bin\python")
)
$Py = $PythonCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $Py) {
    $Cmd = Get-Command python -ErrorAction SilentlyContinue
    if ($Cmd) {
        $Py = $Cmd.Source
    }
}
if (-not $Py) {
    throw "Python interpreter not found. Create .venv and install requirements.txt first."
}

Write-Host "Using Python: $Py"

$Steps = @(
    @{ Title = "== 1/3 Supervised classification : provider fraud"; Script = "ml\02_classification.py"; Log = "classification_stdout.txt" },
    @{ Title = "== 2/3 Supervised regression : length of stay"; Script = "ml\03_regression_los.py"; Log = "regression_stdout.txt" },
    @{ Title = "== 3/3 Unsupervised clustering : patient risk profiles"; Script = "ml\04_clustering.py"; Log = "clustering_stdout.txt" }
)

foreach ($Step in $Steps) {
    Write-Host ""
    Write-Host $Step.Title
    $ScriptPath = Join-Path $Root $Step.Script
    $LogPath = Join-Path $ReportsDir $Step.Log
    $Output = & $Py $ScriptPath
    if ($LASTEXITCODE -ne 0) {
        throw "Step failed ($($Step.Script)) with exit code $LASTEXITCODE"
    }
    $Output | Set-Content -Path $LogPath -Encoding UTF8
    $Output | Select-Object -Last 25
}

if ($RunTests) {
    Write-Host ""
    Write-Host "== Running automated pytest suite"
    & $Py -m pytest (Join-Path $Root "tests") -v
    if ($LASTEXITCODE -ne 0) {
        throw "Test suite failed with exit code $LASTEXITCODE"
    }
}

Write-Host ""
Write-Host "All metric files:"
Get-ChildItem -Name $ReportsDir | Sort-Object
