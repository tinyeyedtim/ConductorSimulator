@echo off
cd /d "%~dp0"
start "" http://localhost:8140/mockups/
py serve.py
pause
