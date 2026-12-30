@echo off
setlocal

set ROOT=d:\career mochi\CareerPilot_Job_Bot\CareerPilot_Job_Bot
set BACK=%ROOT%\backend
set FRONT=%ROOT%\frontend
set LOG=%ROOT%\run.log

echo ===== CareerPilot startup log ===== > "%LOG%"
date /t >> "%LOG%"
time /t >> "%LOG%"

echo --- Checking Python deps --- >> "%LOG%"
python "%BACK%\check_deps.py" >> "%LOG%" 2>&1
if errorlevel 1 (
    echo [ERROR] Python deps missing - installing... >> "%LOG%"
    pip install -r "%BACK%\requirements.txt" >> "%LOG%" 2>&1
)

echo --- Starting Flask backend --- >> "%LOG%"
start "CareerPilot Backend" cmd /k "python \"%BACK%\app.py\" >> \"%LOG%\" 2>&1"

echo --- Installing frontend deps if needed --- >> "%LOG%"
if not exist "%FRONT%\node_modules" (
    pushd "%FRONT%"
    call npm install >> "%LOG%" 2>&1
    popd
)

echo --- Starting Vite frontend --- >> "%LOG%"
start "CareerPilot Frontend" cmd /k "cd /d \"%FRONT%\" && npx vite --host 0.0.0.0"

echo Done. Backend: http://127.0.0.1:5000  Frontend: http://localhost:5173
echo Check run.log for details.
