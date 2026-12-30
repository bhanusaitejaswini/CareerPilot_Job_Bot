@echo off
title CareerPilot — Vite Frontend
cd /d "d:\career mochi\CareerPilot_Job_Bot\CareerPilot_Job_Bot\frontend"

if not exist node_modules (
    echo Installing npm packages ^(first time only^)...
    npm install
)

echo.
echo Starting Vite on http://localhost:5173
echo Press Ctrl+C to stop.
echo.
npx vite --host 0.0.0.0
pause
