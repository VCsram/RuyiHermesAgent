# Regenerate hermes-icon.ico from docs/icon/hermes-icon.png and refresh desktop shortcut
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$PngPath = Join-Path $Root 'docs\icon\hermes-icon.png'
$IcoPath = Join-Path $Root 'docs\icon\hermes-icon.ico'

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

& $py -c @"
from PIL import Image
img = Image.open(r'$PngPath').convert('RGBA')
img.save(r'$IcoPath', sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)])
"@

if ($LASTEXITCODE -ne 0) {
    Write-Error "Failed to convert PNG to ICO. Install Pillow: pip install pillow"
}

Write-Host "Generated: $IcoPath"
& (Join-Path $PSScriptRoot 'create-desktop-shortcut.ps1')
