$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$tools = Join-Path $root '.build-tools\node_modules'
$electronPackage = Join-Path $tools 'electron\package.json'
$electronDist = Join-Path $tools 'electron\dist'
$expectedVersion = '22.3.24'
if (!(Test-Path -LiteralPath $electronPackage -PathType Leaf)) { throw 'Pinned Electron package is missing.' }
$installed = Get-Content -LiteralPath $electronPackage -Raw | ConvertFrom-Json
if ($installed.version -ne $expectedVersion) { throw "Electron package version mismatch: expected $expectedVersion, got $($installed.version)" }
$electronExe = Join-Path $electronDist 'electron.exe'
if (!(Test-Path -LiteralPath $electronExe -PathType Leaf)) { throw 'Electron runtime executable is missing.' }
$reported = (& $electronExe --version 2>&1 | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $reported -ne "v$expectedVersion") { throw "Electron runtime self-check failed: $reported" }
$asar = Join-Path $root 'dist\app.asar'
$unpacked = Join-Path $root 'dist\app.asar.unpacked'
if (!(Test-Path -LiteralPath $asar -PathType Leaf)) { throw 'Repacked app.asar is missing.' }
if (!(Test-Path -LiteralPath $unpacked -PathType Container)) { throw 'Unpacked native addon directory is missing.' }
$appDir = Join-Path $root 'dist\Clash for Windows'
if (Test-Path -LiteralPath $appDir) { Remove-Item -LiteralPath $appDir -Recurse -Force }
New-Item -ItemType Directory -Force $appDir | Out-Null
Copy-Item -Path (Join-Path $electronDist '*') -Destination $appDir -Recurse -Force
$renamedExe = Join-Path $appDir 'Clash for Windows.exe'
Move-Item -LiteralPath (Join-Path $appDir 'electron.exe') -Destination $renamedExe -Force
$resources = Join-Path $appDir 'resources'
if (!(Test-Path -LiteralPath $resources -PathType Container)) { throw 'Electron resources directory is missing from runtime distribution.' }
Copy-Item -LiteralPath $asar -Destination (Join-Path $resources 'app.asar') -Force
$unpackedDestination = Join-Path $resources 'app.asar.unpacked'
if (Test-Path -LiteralPath $unpackedDestination) { Remove-Item -LiteralPath $unpackedDestination -Recurse -Force }
Copy-Item -LiteralPath $unpacked -Destination $unpackedDestination -Recurse -Force
$nativeCount = @(Get-ChildItem -LiteralPath $unpackedDestination -Recurse -File -Filter '*.node').Count
if ($nativeCount -ne 4) { throw "Expected 4 unpacked native addons, found $nativeCount" }
$manifest = [ordered]@{
    application = 'Clash for Windows'
    applicationVersion = '0.20.39'
    target = 'windows-x64-portable'
    electronVersion = $expectedVersion
    electronVersionEvidence = 'Release changelog: v0.20.36 updated Electron from 22.3.18 to 22.3.24; v0.20.39 changelog contains no later Electron update.'
    runtimeSelfTest = $reported
    nativeAddonCount = $nativeCount
    preload = $null
    preloadStatus = 'The recovered production Main bundle references preload.js, but no preload.js exists in the recovered ASAR. Runtime behavior remains to be verified.'
    authoringSourceStatus = 'Production Main/Renderer bundles are repackaged; original Vue/Webpack authoring source is not recovered.'
    packageScope = 'Portable Electron application directory; installer is not generated.'
    appAsarSha256 = (Get-FileHash -LiteralPath (Join-Path $resources 'app.asar') -Algorithm SHA256).Hash.ToLowerInvariant()
}
$manifest | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $appDir 'build-manifest.json') -Encoding UTF8
$zip = Join-Path $root 'dist\cfw-0.20.39-windows-x64-portable.zip'
if (Test-Path -LiteralPath $zip) { Remove-Item -LiteralPath $zip -Force }
Compress-Archive -Path (Join-Path $appDir '*') -DestinationPath $zip -CompressionLevel Optimal
if (!(Test-Path -LiteralPath $zip -PathType Leaf)) { throw 'Portable application archive was not created.' }
Write-Host "Electron runtime: $reported"
Write-Host "Portable app directory: $appDir"
Write-Host "Portable ZIP: $zip ($((Get-Item $zip).Length) bytes)"
