Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force

$root     = "d:\career mochi\CareerPilot_Job_Bot\CareerPilot_Job_Bot"
$back     = "$root\backend"
$front    = "$root\frontend"
$logFile  = "$root\launcher.log"

function Log($msg) { $msg | Out-File -Append -Encoding utf8 $logFile; Write-Host $msg }

"=== CareerPilot Launcher $(Get-Date) ===" | Out-File -Encoding utf8 $logFile

# ── 1. Python deps ──────────────────────────────────────────────────
Log "Checking Python packages..."
$depCheck = & python "$back\check_deps.py" 2>&1
Log $depCheck
if ($LASTEXITCODE -ne 0) {
    Log "Installing missing packages..."
    & pip install -r "$back\requirements.txt" 2>&1 | Out-File -Append $logFile
}

# ── 2. Flask backend ────────────────────────────────────────────────
Log "Starting Flask backend..."
$flaskJob = Start-Process python -ArgumentList "`"$back\app.py`"" `
    -WorkingDirectory $back `
    -RedirectStandardOutput "$back\backend.log" `
    -RedirectStandardError  "$back\backend_err.log" `
    -PassThru -WindowStyle Hidden
Log "Flask PID: $($flaskJob.Id)"

# ── 3. Wait for Flask to be ready ──────────────────────────────────
$ready = $false
for ($i = 0; $i -lt 15; $i++) {
    Start-Sleep -Seconds 1
    try {
        $r = Invoke-RestMethod "http://127.0.0.1:5000/api/health" -TimeoutSec 2 -EA Stop
        Log "Backend healthy: $($r | ConvertTo-Json -Compress)"
        $ready = $true; break
    } catch { Log "Waiting for backend... attempt $($i+1)" }
}
if (-not $ready) { Log "WARNING: backend did not respond after 15s — check backend_err.log" }

# ── 4. npm install if needed ───────────────────────────────────────
if (-not (Test-Path "$front\node_modules")) {
    Log "node_modules missing — running npm install..."
    $npmOut = & npm --prefix "$front" install 2>&1
    $npmOut | Out-File -Append $logFile
    Log "npm install exit code: $LASTEXITCODE"
} else {
    Log "node_modules already present — skipping npm install"
}

# ── 5. Vite dev server ─────────────────────────────────────────────
Log "Starting Vite frontend..."
$viteJob = Start-Process node -ArgumentList "`"$front\node_modules\.bin\vite`" --host 0.0.0.0" `
    -WorkingDirectory $front `
    -RedirectStandardOutput "$front\vite.log" `
    -RedirectStandardError  "$front\vite_err.log" `
    -PassThru -WindowStyle Hidden
Log "Vite PID: $($viteJob.Id)"

# ── 6. Wait for Vite ───────────────────────────────────────────────
$viteReady = $false
for ($i = 0; $i -lt 15; $i++) {
    Start-Sleep -Seconds 1
    try {
        Invoke-WebRequest "http://localhost:5173" -TimeoutSec 2 -EA Stop -UseBasicParsing | Out-Null
        Log "Vite frontend is up at http://localhost:5173"
        $viteReady = $true; break
    } catch { Log "Waiting for Vite... attempt $($i+1)" }
}
if (-not $viteReady) {
    $viteLog = Get-Content "$front\vite.log" -ErrorAction SilentlyContinue
    Log "Vite log:`n$viteLog"
    $viteErr = Get-Content "$front\vite_err.log" -ErrorAction SilentlyContinue
    Log "Vite err:`n$viteErr"
}

Log "=== Done. Backend: http://127.0.0.1:5000  Frontend: http://localhost:5173 ==="
