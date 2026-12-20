@echo off
setlocal
echo SECOND MAN  -  http://127.0.0.1:49179/
call node "%~dp0server.mjs"
if errorlevel 1 pause
