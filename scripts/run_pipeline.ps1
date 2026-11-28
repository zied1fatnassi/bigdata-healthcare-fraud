param(
  [ValidateSet('check', 'up', 'ps', 'down', 'reset', 'ingest', 'ingest-small', 'sql', 'export', 'fault', 'all')]
  [string]$Step = 'all',
  [string]$BlockSize = '128m'
)

$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path

function Test-NativeDocker {
  if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    return $false
  }
  $prev = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    & cmd.exe /c "docker info >nul 2>nul"
    return ($LASTEXITCODE -eq 0)
  } finally {
    $ErrorActionPreference = $prev
  }
}

function Test-WslDocker {
  if (-not (Get-Command wsl.exe -ErrorAction SilentlyContinue)) {
    return $false
  }
  $prev = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    & wsl.exe -d Ubuntu -- bash -lc "command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1" 2>$null
    return ($LASTEXITCODE -eq 0)
  } finally {
    $ErrorActionPreference = $prev
  }
}

function Invoke-BashScript {
  param(
    [string]$ScriptRelPath,
    [string[]]$ScriptArgs = @()
  )
  if ((Test-WslDocker) -and -not (Test-NativeDocker)) {
    $wslRoot = (& wsl.exe -d Ubuntu -- wslpath -u ($Root -replace '\\', '/')).Trim()
    $argStr = ($ScriptArgs | ForEach-Object { "'$_'" }) -join ' '
    $cmd = "cd '$wslRoot' && sed -i 's/\r$//' $ScriptRelPath && chmod +x $ScriptRelPath && ./$ScriptRelPath $argStr"
    $prev = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
      & wsl.exe -d Ubuntu -- bash -lc $cmd
      $rc = $LASTEXITCODE
    } finally {
      $ErrorActionPreference = $prev
    }
    if ($rc -ne 0) {
      throw "Script $ScriptRelPath failed with exit code $rc"
    }
    return
  }

  $bashPath = $null
  $gitBash = 'C:\Program Files\Git\bin\bash.exe'
  if (Test-Path $gitBash) {
    $bashPath = $gitBash
  } elseif (Get-Command bash.exe -ErrorAction SilentlyContinue) {
    $bashPath = (Get-Command bash.exe).Source
  } else {
    throw 'Neither WSL Ubuntu Docker nor Git Bash was found.'
  }

  $fullScript = (Join-Path $Root $ScriptRelPath) -replace '\\', '/'
  $prev = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    & $bashPath -lc "'$fullScript' $($ScriptArgs -join ' ')"
    $rc = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $prev
  }
  if ($rc -ne 0) {
    throw "Script $ScriptRelPath failed with exit code $rc"
  }
}

function Invoke-Compose {
  param([string[]]$ComposeArgs)
  if (Test-NativeDocker) {
    $prev = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
      & docker compose -f (Join-Path $Root 'docker\docker-compose.yml') @ComposeArgs
      $rc = $LASTEXITCODE
    } finally {
      $ErrorActionPreference = $prev
    }
    if ($rc -ne 0) { throw "docker compose failed with exit code $rc" }
    return
  }
  if (Test-WslDocker) {
    $wslRoot = (& wsl.exe -d Ubuntu -- wslpath -u ($Root -replace '\\', '/')).Trim()
    $argStr = $ComposeArgs -join ' '
    $prev = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
      & wsl.exe -d Ubuntu -- bash -lc "cd '$wslRoot' && docker compose -f docker/docker-compose.yml $argStr"
      $rc = $LASTEXITCODE
    } finally {
      $ErrorActionPreference = $prev
    }
    if ($rc -ne 0) { throw "wsl docker compose failed with exit code $rc" }
    return
  }
  throw 'Docker daemon is not reachable natively or in WSL Ubuntu.'
}

function Wait-ClusterHealthy {
  $services = @('namenode', 'datanode1', 'datanode2', 'resourcemanager', 'nodemanager', 'historyserver', 'hive-metastore-postgresql', 'hive-metastore', 'hiveserver2')
  $useNative = Test-NativeDocker
  $maxTries = 60
  for ($i = 1; $i -le $maxTries; $i++) {
    $allOk = $true
    foreach ($svc in $services) {
      $prev = $ErrorActionPreference
      $ErrorActionPreference = 'Continue'
      try {
        if ($useNative) {
          $st = (& docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' $svc 2>$null | Out-String).Trim()
        } else {
          $st = (& wsl.exe -d Ubuntu -- docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' $svc 2>$null | Out-String).Trim()
        }
      } finally {
        $ErrorActionPreference = $prev
      }
      if ($st -ne 'healthy' -and $st -ne 'running') {
        $allOk = $false
        break
      }
    }
    if ($allOk) {
      Write-Output "All $($services.Count) cluster containers are healthy."
      return
    }
    Start-Sleep -Seconds 3
  }
  throw 'Timed out waiting for all cluster containers to become healthy.'
}

switch ($Step) {
  'check'        { Invoke-BashScript 'scripts/00_check_prereqs.sh' }
  'up'           { Invoke-Compose @('up', '-d'); Wait-ClusterHealthy }
  'ps'           { Invoke-Compose @('ps') }
  'down'         { Invoke-Compose @('down') }
  'reset'        { Invoke-Compose @('down', '-v') }
  'ingest'       { Invoke-BashScript 'scripts/10_ingest_hdfs.sh' @($BlockSize) }
  'ingest-small' { Invoke-BashScript 'scripts/10_ingest_hdfs.sh' @('16m') }
  'sql'          { Invoke-BashScript 'scripts/20_run_sql.sh' }
  'export'       { Invoke-BashScript 'scripts/30_export_gold.sh' }
  'fault'        { Invoke-BashScript 'scripts/99_demo_fault_tolerance.sh' }
  'all' {
    Invoke-BashScript 'scripts/00_check_prereqs.sh'
    Invoke-Compose @('up', '-d')
    Wait-ClusterHealthy
    Invoke-BashScript 'scripts/10_ingest_hdfs.sh' @($BlockSize)
    Invoke-BashScript 'scripts/20_run_sql.sh'
    Invoke-BashScript 'scripts/30_export_gold.sh'
    Invoke-BashScript 'scripts/99_demo_fault_tolerance.sh'
  }
}
