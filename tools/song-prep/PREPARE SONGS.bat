@echo off
rem Drop one or more recordings on this file.
if "%~1"=="" (echo Drop your MP3 files on this icon. & pause & exit /b)
"%~dp0.venv\Scripts\python.exe" "%~dp0prep.py" %*
pause
