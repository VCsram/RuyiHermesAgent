# Create a Hermes desktop shortcut (double-click to launch Desktop app)
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$BatPath = Join-Path $PSScriptRoot 'launch-hermes-desktop.bat'
$Electron = Join-Path $Root 'node_modules\electron\dist\electron.exe'
$CustomIcon = Join-Path $Root 'docs\icon\hermes-icon.ico'
$FallbackIcon = Join-Path $Root 'apps\desktop\assets\icon.ico'

if (-not (Test-Path $BatPath)) {
    Write-Error "Missing launcher: $BatPath"
}
if (-not (Test-Path $Electron)) {
    Write-Error "Electron not found. Run: npm rebuild electron --workspace=apps/desktop"
}

$Desktop = [Environment]::GetFolderPath('Desktop')
$ShortcutPath = Join-Path $Desktop 'Hermes.lnk'

if (Test-Path $CustomIcon) {
    $IconLocation = "$CustomIcon,0"
} elseif (Test-Path $FallbackIcon) {
    $IconLocation = "$FallbackIcon,0"
} else {
    $IconLocation = "$Electron,0"
}

$WshShell = New-Object -ComObject WScript.Shell
$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = $BatPath
$Shortcut.WorkingDirectory = $PSScriptRoot
$Shortcut.IconLocation = $IconLocation
$Shortcut.Description = 'Hermes Agent Desktop'
$Shortcut.Save()

Write-Host "Desktop shortcut created: $ShortcutPath"
Write-Host "Icon: $IconLocation"
Write-Host "Double-click Hermes on your desktop to launch."
