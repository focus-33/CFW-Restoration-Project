$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location $root
try {
    if (!(Get-Command npm -ErrorAction SilentlyContinue)) { throw 'Node.js/npm is required. Install Node.js 20.19.5 first.' }
    $nodeVersion = (& node --version).Trim()
    if ($nodeVersion -ne 'v20.19.5') { throw "Expected Node.js v20.19.5, found $nodeVersion" }
    npm install --prefix .build-tools --no-save --no-package-lock --no-audit --no-fund electron@22.3.24 @electron/asar@3.2.10 resedit@1.7.0
    if ($LASTEXITCODE -ne 0) { throw 'Pinned Electron build-tool installation failed.' }
    node scripts/verify-runtime-layout.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Recovered runtime layout verification failed.' }
    & .\scripts\verify-recovered-bundles.ps1
    node scripts/verify-electron-ipc.mjs
    if ($LASTEXITCODE -ne 0) { throw 'IPC contract verification failed.' }
    & .\scripts\repack-app-asar.ps1
    & .\scripts\package-electron-app.ps1
    Write-Host 'BUILD COMPLETE: dist\cfw-0.20.39-windows-x64-portable.zip'
}
finally { Pop-Location }
