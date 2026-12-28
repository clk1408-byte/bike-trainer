@echo off
rem Drag a draft's folder (drafts\NAME) onto this file to ride it in the browser.
cd /d "%~dp0..\.."
if "%~1"=="" (
  set /p FOLDER=Drag the draft's folder here and press Enter: 
) else (
  set FOLDER=%~1
)
tools\draft\.venv\Scripts\python tools\draft\preview.py "%FOLDER:"=%"
pause
