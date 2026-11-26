@echo off
cd /d "%~dp0"
title CATAN - La isla nos espera
powershell -NoProfile -Command "$ErrorActionPreference='Stop'; $catanNode = (Get-Command node -ErrorAction SilentlyContinue).Source; if (!$catanNode) { $catanRuntime = Get-AppxPackage -Name 'OpenAI.CodexPrimaryRuntime*' | Sort-Object Version -Descending | Select-Object -First 1; if ($catanRuntime) { $catanNode = Join-Path $catanRuntime.InstallLocation 'dependencies\node\bin\node.exe' } }; if (!$catanNode -or !(Test-Path -LiteralPath $catanNode)) { Write-Host 'Instala Node.js 22 o superior y vuelve a abrir este archivo.'; exit 1 }; & $catanNode 'scripts/start.mjs'; exit $LASTEXITCODE"
if errorlevel 1 pause
