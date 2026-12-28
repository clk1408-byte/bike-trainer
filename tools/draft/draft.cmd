@echo off
rem Double-click, or drag a .gpx onto this file. The first run installs what it needs (a few minutes).
cd /d "%~dp0..\.."
if not exist tools\draft\.venv\ok (
  py -3 -m venv tools\draft\.venv || python -m venv tools\draft\.venv
  tools\draft\.venv\Scripts\python -m pip install -r tools\draft\requirements.txt || goto :failed
  echo ok> tools\draft\.venv\ok
)
tools\draft\.venv\Scripts\python tools\draft\draft.py %*
pause
exit /b
:failed
echo The install did not finish. Is Python 3 installed (python.org)?
pause
