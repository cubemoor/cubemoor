@echo off
rem restores game\dist copies of files identical to game\public (left out of the zip to save space)
cd /d "%~dp0"
for /f "usebackq delims=" %%f in ("dist-copy-list.txt") do (
  if not exist "dist\%%~pf" mkdir "dist\%%~pf" 2>nul
  copy /y "public\%%f" "dist\%%f" >nul
)
echo done
