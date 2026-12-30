# CephAI-Reliable Web Application Launcher (Windows PowerShell)
# Starts the FastAPI backend (port 8000) and React/Vite frontend (port 5173).

param(
    [int]$BackendPort = 8000,
    [int]$FrontendPort = 5173,
    [string]$CondaEnv = "cephai-reliable"
)

$ErrorActionPreference = "Stop"

$ReleaseRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$AppRoot = Join-Path $ReleaseRoot "CephAI-Reliable"
$FrontendDir = Join-Path $AppRoot "frontend"
$DetectorRoot = Join-Path $ReleaseRoot "cephtrace-research"
$ModelDir = Join-Path $DetectorRoot "models"

if (-not (Test-Path (Join-Path $AppRoot "backend\main.py"))) {
    throw "Backend entry point not found: $AppRoot\backend\main.py"
}
if (-not (Test-Path (Join-Path $FrontendDir "package.json"))) {
    throw "Frontend package.json not found: $FrontendDir\package.json"
}

# Locate Python interpreter in the conda environment if available
$PythonExe = "python"
$CondaCandidate = Join-Path $env:USERPROFILE "miniconda3\envs\$CondaEnv\python.exe"
if (Test-Path $CondaCandidate) {
    $PythonExe = $CondaCandidate
    $EnvDir = Split-Path -Parent $CondaCandidate
    $env:PATH = "$EnvDir;$EnvDir\Scripts;" + $env:PATH
}

$env:CEPHAI_ROOT = $AppRoot
$env:CEPHAI_DETECTOR_ROOT = $DetectorRoot
$env:CEPHAI_MODEL_DIR = $ModelDir

Write-Host "Starting CephAI-Reliable Web Application..." -ForegroundColor Cyan
Write-Host "  Backend API: http://127.0.0.1:$BackendPort"
Write-Host "  API Docs:    http://127.0.0.1:$BackendPort/docs"
Write-Host "  Frontend UI: http://127.0.0.1:$FrontendPort"
Write-Host ""

$BackendJob = Start-Process -FilePath $PythonExe `
    -ArgumentList @("-m", "uvicorn", "backend.main:app", "--host", "127.0.0.1", "--port", "$BackendPort") `
    -WorkingDirectory $AppRoot `
    -PassThru

$FrontendJob = Start-Process -FilePath "npm.cmd" `
    -ArgumentList @("run", "dev", "--", "--host", "127.0.0.1", "--port", "$FrontendPort") `
    -WorkingDirectory $FrontendDir `
    -PassThru

Write-Host "Backend PID:  $($BackendJob.Id)"
Write-Host "Frontend PID: $($FrontendJob.Id)"
Write-Host "Press Ctrl+C to stop both servers." -ForegroundColor Yellow

try {
    Wait-Process -Id @($BackendJob.Id, $FrontendJob.Id)
} finally {
    if (-not $BackendJob.HasExited) { Stop-Process -Id $BackendJob.Id -Force -ErrorAction SilentlyContinue }
    if (-not $FrontendJob.HasExited) { Stop-Process -Id $FrontendJob.Id -Force -ErrorAction SilentlyContinue }
}
