param(
    [switch]$SkipInstall = $false
)

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $RootDir "backend"
$FrontendDir = Join-Path $RootDir "frontend"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  Web Vision - Local Development Launcher (Ports 3000/8000)" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Verify runtime prerequisites
if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
    throw "Python 3.11+ was not found in PATH. Please install Python before starting."
}
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
    throw "Node.js / npm was not found in PATH. Please install Node.js 18+ before starting."
}

# 2. Ensure local environment files exist from desensitized templates
$BackendEnv = Join-Path $BackendDir ".env"
$BackendEnvExample = Join-Path $BackendDir ".env.example"
if (-not (Test-Path $BackendEnv) -and (Test-Path $BackendEnvExample)) {
    Copy-Item -LiteralPath $BackendEnvExample -Destination $BackendEnv
    Write-Host "[Init] Created backend/.env from backend/.env.example" -ForegroundColor Green
}

$FrontendEnv = Join-Path $FrontendDir ".env.local"
$FrontendEnvExample = Join-Path $FrontendDir ".env.example"
if (-not (Test-Path $FrontendEnv) -and (Test-Path $FrontendEnvExample)) {
    Copy-Item -LiteralPath $FrontendEnvExample -Destination $FrontendEnv
    Write-Host "[Init] Created frontend/.env.local from frontend/.env.example" -ForegroundColor Green
}

# 3. Prepare Backend virtual environment & dependencies
$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"
if (-not (Test-Path $VenvPython)) {
    Write-Host "[Backend] Creating Python virtual environment in backend/.venv ..." -ForegroundColor Yellow
    Push-Location $BackendDir
    try {
        python -m venv .venv
    } finally {
        Pop-Location
    }
}

if (-not $SkipInstall) {
    Write-Host "[Backend] Ensuring Python dependencies from requirements.txt ..." -ForegroundColor Yellow
    & $VenvPython -m pip install -r (Join-Path $BackendDir "requirements.txt")
}

# 4. Prepare Frontend dependencies
$NodeModulesDir = Join-Path $FrontendDir "node_modules"
if ((-not $SkipInstall) -and (-not (Test-Path $NodeModulesDir))) {
    Write-Host "[Frontend] Installing Node.js dependencies in frontend/ ..." -ForegroundColor Yellow
    Push-Location $FrontendDir
    try {
        npm install
    } finally {
        Pop-Location
    }
}

# 5. Launch Backend (FastAPI on 127.0.0.1:8000) and Frontend (Next.js on localhost:3000)
Write-Host "[Launch] Starting Backend server on http://127.0.0.1:8000 ..." -ForegroundColor Green
Start-Process powershell -WorkingDirectory $BackendDir -ArgumentList @(
    "-NoExit",
    "-Command",
    "& '.\.venv\Scripts\python.exe' -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"
)

Write-Host "[Launch] Starting Frontend server on http://localhost:3000 ..." -ForegroundColor Green
Start-Process powershell -WorkingDirectory $FrontendDir -ArgumentList @(
    "-NoExit",
    "-Command",
    "npm run dev"
)

Write-Host ""
Write-Host "Web Vision services have been launched:" -ForegroundColor Cyan
Write-Host "  Frontend UI : http://localhost:3000" -ForegroundColor White
Write-Host "  Backend API : http://localhost:8000/api/health" -ForegroundColor White
Write-Host "  Swagger Docs: http://localhost:8000/docs" -ForegroundColor White
