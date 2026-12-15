# Optional (Windows PowerShell, needs ffmpeg): makes the music about half the size. Originals go to tools\music-original.
# Usage from the repo root:  powershell -ExecutionPolicy Bypass -File tools\shrink-music.ps1
param([string]$Bitrate = "96k")
$ErrorActionPreference = "Stop"
if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) { Write-Host "ffmpeg is not installed"; exit 1 }
New-Item -ItemType Directory -Force tools\music-original | Out-Null
Get-ChildItem game\public\music\*.mp3 | ForEach-Object {
  $orig = "tools\music-original\" + $_.Name
  if (-not (Test-Path $orig)) { Copy-Item $_.FullName $orig }
  $tmp = $_.FullName + ".tmp.mp3"
  ffmpeg -loglevel error -y -i $orig -map_metadata -1 -vn -b:a $Bitrate $tmp
  Move-Item -Force $tmp $_.FullName
}
"{0:N1} MB" -f ((Get-ChildItem game\public\music\*.mp3 | Measure-Object Length -Sum).Sum / 1MB)
