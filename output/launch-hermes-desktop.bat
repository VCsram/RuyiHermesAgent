@echo off
setlocal
for %%I in ("%~dp0..") do set "ROOT=%%~fI"
set "ELECTRON=%ROOT%\node_modules\electron\dist\electron.exe"
if not exist "%ELECTRON%" (
    echo [Hermes] 未找到 Electron，请先运行: npm rebuild electron --workspace=apps/desktop
    pause
    exit /b 1
)
set "HERMES_DESKTOP_HERMES_ROOT=%ROOT%"
set "HERMES_HOME=%ROOT%\output\hermes-home-dev"
if not exist "%HERMES_HOME%" mkdir "%HERMES_HOME%"
cd /d "%ROOT%\apps\desktop"
start "" "%ELECTRON%" .
exit /b 0
