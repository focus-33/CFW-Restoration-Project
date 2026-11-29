$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$runtime = Join-Path $root 'recovered\app-runtime'
$packageJson = Join-Path $runtime 'package.json'
$nodeModules = Join-Path $runtime 'node_modules'

if (!(Test-Path -LiteralPath $packageJson -PathType Leaf)) {
    throw "Runtime package.json is missing: $packageJson"
}

# The recovered ASAR contains partial node_modules directories. npm install
# can regard a package as present when its package.json exists, even if its
# declared main/dist files were omitted from the recovered archive. Start
# from a clean dependency tree so npm must unpack complete package tarballs.
$nativeRelativePaths = @(
    '@fndroid\network-interface\build\Release\win-x64.node',
    '@fndroid\network-interface\build\Release\win-ia32.node',
    '@fndroid\network-interface\build\Release\mac-x64.node',
    '@fndroid\network-interface\build\Release\mac-arm64.node'
)

$backupRoot = Join-Path $env:RUNNER_TEMP 'cfw-0.20.39-native-addon-backup'
if (Test-Path -LiteralPath $backupRoot) {
    Remove-Item -LiteralPath $backupRoot -Recurse -Force
}
New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null

foreach ($relative in $nativeRelativePaths) {
    $source = Join-Path $nodeModules $relative
    if (!(Test-Path -LiteralPath $source -PathType Leaf)) {
        throw "Cannot preserve recovered native addon before clean install: $relative"
    }
    $backup = Join-Path $backupRoot $relative
    New-Item -ItemType Directory -Path (Split-Path -Parent $backup) -Force | Out-Null
    Copy-Item -LiteralPath $source -Destination $backup -Force
}

if (Test-Path -LiteralPath $nodeModules) {
    Remove-Item -LiteralPath $nodeModules -Recurse -Force
}

Write-Host "Installing production dependencies in: $runtime"
Write-Host "Node: $(& node --version); npm: $(& npm --version)"
Push-Location $runtime
try {
    npm install --omit=dev --ignore-scripts --no-audit --no-fund --package-lock=false
    $npmExitCode = $LASTEXITCODE
} finally {
    Pop-Location
}
if ($npmExitCode -ne 0) {
    throw "Production dependency installation failed with exit code $npmExitCode."
}

foreach ($relative in $nativeRelativePaths) {
    $destination = Join-Path $nodeModules $relative
    $destinationDirectory = Split-Path -Parent $destination
    $backup = Join-Path $backupRoot $relative
    New-Item -ItemType Directory -Path $destinationDirectory -Force | Out-Null
    Copy-Item -LiteralPath $backup -Destination $destination -Force
    if (!(Test-Path -LiteralPath $destination -PathType Leaf)) {
        throw "Failed to restore native addon after npm installation: $relative"
    }
    Write-Host "Restored native addon: $relative"
}

Write-Host 'Production dependency tree restored from clean npm package installs.'
