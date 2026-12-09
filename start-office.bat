@echo off
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (
  python office_server.py
) else (
  py -3 office_server.py
)
pause
