# 独立启动 Hermes Desktop（不绑定终端 stdout，避免 EPIPE broken pipe）
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$Desktop = Join-Path $Root 'apps\desktop'
$Electron = Join-Path $Root 'node_modules\electron\dist\electron.exe'
$HermesHome = Join-Path $Root 'output\hermes-home-dev'

if (-not (Test-Path $Electron)) {
    Write-Error "Electron not found. Run: npm rebuild electron --workspace=apps/desktop"
    exit 1
}

if (-not (Test-Path $HermesHome)) {
    New-Item -ItemType Directory -Force -Path $HermesHome | Out-Null
}

$psi = New-Object System.Diagnostics.ProcessStartInfo
$psi.FileName = $Electron
$psi.Arguments = '.'
$psi.WorkingDirectory = $Desktop
$psi.UseShellExecute = $false
$psi.EnvironmentVariables['HERMES_DESKTOP_HERMES_ROOT'] = $Root
$psi.EnvironmentVariables['HERMES_HOME'] = $HermesHome

$p = [System.Diagnostics.Process]::Start($psi)
Write-Host "Hermes Desktop started (PID $($p.Id)). Check taskbar for 'Hermes' window."
Write-Host "Logs: $HermesHome\logs\desktop.log"
