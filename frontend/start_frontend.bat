@echo off
cd /d "d:\career mochi\CareerPilot_Job_Bot\CareerPilot_Job_Bot\frontend"
if not exist node_modules (
    echo Installing npm packages...
    npm install > install.log 2>&1
    echo npm install done >> install.log
)
npx vite --host 0.0.0.0 > vite.log 2>&1
