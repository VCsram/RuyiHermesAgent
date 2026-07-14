# Regenerate icons from docs/icon/hermes-icon.png:
#   - docs/icon/hermes-icon.ico  (desktop shortcut)
#   - apps/desktop/assets/icon.ico / icon.png  (installer + Hermes.exe)
#   - apps/desktop/public/apple-touch-icon.png  (window / Dock)
# then refresh the desktop shortcut.
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$PngPath = Join-Path $Root 'docs\icon\hermes-icon.png'
$SyncPy = Join-Path $PSScriptRoot 'sync-installer-icons.py'

if (-not (Test-Path $PngPath)) {
    Write-Error "Missing icon source: $PngPath`nPlace a PNG at docs/icon/hermes-icon.png first."
}

$py = $null
foreach ($cand in @(
    (Join-Path $Root '.venv\Scripts\python.exe'),
    (Join-Path $Root 'venv\Scripts\python.exe')
)) {
    if (Test-Path $cand) { $py = $cand; break }
}
if (-not $py) {
    $cmd = Get-Command python -ErrorAction SilentlyContinue
    if ($cmd) { $py = $cmd.Source } else { $py = 'python' }
}

& $py $SyncPy
if ($LASTEXITCODE -ne 0) {
    Write-Error "Failed to convert PNG to icons. Install Pillow: pip install pillow"
}

Write-Host "Icon sync done. Rebuild Windows installer to pick up the new icons:"
Write-Host "  cd apps\desktop; npm run dist:win:nsis"
& (Join-Path $PSScriptRoot 'create-desktop-shortcut.ps1')
