@echo off
title FastAPI Backend Server
cd /d "%~dp0Backend"
echo Starting FastAPI Backend Server on http://127.0.0.1:8000...
call venv\Scripts\activate.bat
uvicorn main:app --reload --host 127.0.0.1 --port 8000
pause
