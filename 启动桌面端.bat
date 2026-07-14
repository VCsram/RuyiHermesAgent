@echo off
:: 一键启动 Hermes 桌面端（开发/本机构建产物，非安装包）
:: 双击本文件即可；底层调用 output\launch-hermes-desktop.bat
setlocal
cd /d "%~dp0"
if not exist "output\launch-hermes-desktop.bat" (
    echo [Hermes] 未找到 output\launch-hermes-desktop.bat
    pause
    exit /b 1
)
call "output\launch-hermes-desktop.bat"
exit /b %ERRORLEVEL%
