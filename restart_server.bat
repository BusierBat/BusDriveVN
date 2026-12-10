@echo off
cd /d "X:\Documents\PentiumStudio\CoachVN-Source-main-main\BusDriveVN"
taskkill /F /IM node.exe 2>nul
timeout /t 2 /nobreak >nul
echo Starting server...
node server.js