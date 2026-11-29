$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$runtime = Join-Path $root 'recovered\app-runtime'
$dist = Join-Path $root 'dist'
$asarPath = Join-Path $dist 'app.asar'
$asarCli = Join-Path $root '.build-tools\node_modules\.bin\asar.cmd'
if (!(Test-Path (Join-Path $runtime 'package.json'))) { throw 'Recovered app-runtime/package.json is missing.' }
if (!(Test-Path -LiteralPath $asarCli -PathType Leaf)) { throw 'Pinned @electron/asar CLI missing. Install .build-tools dependencies first.' }
& (Join-Path $PSScriptRoot 'verify-recovered-bundles.ps1')
$nativeModules = @(Get-ChildItem -LiteralPath $runtime -Recurse -File -Filter '*.node')
if ($nativeModules.Count -eq 0) { throw 'No native .node modules found; refusing to produce an incomplete app payload.' }
New-Item -ItemType Directory -Force $dist | Out-Null
& $asarCli pack $runtime $asarPath --unpack '*.node'
if ($LASTEXITCODE -ne 0) { throw "@electron/asar failed with exit code $LASTEXITCODE" }
if (!(Test-Path -LiteralPath $asarPath -PathType Leaf)) { throw 'app.asar was not produced.' }
$unpackedRoot = Join-Path $dist 'app.asar.unpacked'
foreach ($module in $nativeModules) {
    $relative = $module.FullName.Substring($runtime.Length).TrimStart('\')
    $unpacked = Join-Path $unpackedRoot $relative
    if (!(Test-Path -LiteralPath $unpacked -PathType Leaf)) { throw "Native addon was not unpacked: $relative" }
}
Write-Host "Rebuilt app.asar and verified $($nativeModules.Count) unpacked native addons."
