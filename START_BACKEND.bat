@echo off
title CareerPilot — Flask Backend
cd /d "d:\career mochi\CareerPilot_Job_Bot\CareerPilot_Job_Bot\backend"

echo Installing / verifying Python packages...
pip install -r requirements.txt

echo.
echo Starting Flask on http://127.0.0.1:5000
echo Press Ctrl+C to stop.
echo.
python app.py
pause
