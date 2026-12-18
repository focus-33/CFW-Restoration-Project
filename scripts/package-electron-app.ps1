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

# Chinese localization (third-party app.asar) and GeoIP auto-update bootstrap.
# The localized ASAR replaces the rebuilt one when it can be downloaded and patched; otherwise the
# rebuilt ASAR is used (patched with the GeoIP bootstrap only) and a warning is printed.
$patchScript = Join-Path $PSScriptRoot 'patch-app-asar.mjs'
$tmpRoot = if ($env:RUNNER_TEMP) { $env:RUNNER_TEMP } else { $env:TEMP }
$localeUrl = if ($env:CFW_LOCALE_ASAR_URL) { $env:CFW_LOCALE_ASAR_URL } else { 'https://github.com/Z-Siqi/Clash-for-Windows_Chinese/releases/download/CFW-V0.20.39_CN/app.asar' }
$localeAsar = Join-Path $tmpRoot 'app.localized.original.asar'
$finalAsar = $null
$localized = $false
$localeSha256 = $null
try {
    if (Test-Path -LiteralPath $localeAsar) { Remove-Item -LiteralPath $localeAsar -Force }
    Write-Host "Downloading localized app.asar: $localeUrl"
    Invoke-WebRequest -Uri $localeUrl -OutFile $localeAsar -UseBasicParsing
    if ((Get-Item -LiteralPath $localeAsar).Length -lt 1MB) { throw 'Downloaded file is too small to be an app.asar.' }
    $localeSha256 = (Get-FileHash -LiteralPath $localeAsar -Algorithm SHA256).Hash.ToLowerInvariant()
    Write-Host "Localized app.asar SHA-256 (not pinned): $localeSha256"
    $candidate = Join-Path $root 'dist\patched-localized\app.asar'
    & node $patchScript $localeAsar $candidate inline
    if ($LASTEXITCODE -ne 0) { throw "Patching the localized app.asar failed with exit code $LASTEXITCODE." }
    $finalAsar = $candidate
    $localized = $true
} catch {
    Write-Warning "Chinese localization NOT applied; using the rebuilt English app.asar: $($_.Exception.Message)"
}
if (-not $finalAsar) {
    $candidate = Join-Path $root 'dist\patched\app.asar'
    & node $patchScript $asar $candidate unpack-node
    if ($LASTEXITCODE -ne 0) { throw "Patching the rebuilt app.asar failed with exit code $LASTEXITCODE." }
    $finalAsar = $candidate
}
$appDir = Join-Path $root 'dist\Clash for Windows'
if (Test-Path -LiteralPath $appDir) { Remove-Item -LiteralPath $appDir -Recurse -Force }
New-Item -ItemType Directory -Force $appDir | Out-Null
Copy-Item -Path (Join-Path $electronDist '*') -Destination $appDir -Recurse -Force
$renamedExe = Join-Path $appDir 'Clash for Windows.exe'
Move-Item -LiteralPath (Join-Path $appDir 'electron.exe') -Destination $renamedExe -Force
$resources = Join-Path $appDir 'resources'
if (!(Test-Path -LiteralPath $resources -PathType Container)) { throw 'Electron resources directory is missing from runtime distribution.' }
Copy-Item -LiteralPath $finalAsar -Destination (Join-Path $resources 'app.asar') -Force

# The production Renderer resolves the Clash executable below
# resources/static/files/win/x64. The reconstructed ASAR does not contain
# these distribution assets, so restore the original, hash-pinned 0.20.39
# Windows x64 static payload before creating the portable ZIP.
$releaseArchiveName = 'Clash.for.Windows-0.20.39-win.7z'
$releaseArchive = Join-Path $env:RUNNER_TEMP $releaseArchiveName
$releaseExtract = Join-Path $env:RUNNER_TEMP 'cfw-0.20.39-original-release'
$releaseSha256 = '88db22840497c067c073ab2415fff6fe71f633d64af2fca62c37859ffba1640c'
$releaseUrls = @(
    'https://archive.org/download/clash_for_windows_pkg/Clash.for.Windows-0.20.39-win.7z',
    'https://github.com/clashdownload/Clash_for_Windows/releases/download/0.20.39/Clash.for.Windows-0.20.39-win.7z'
)
$downloadVerified = $false
foreach ($url in $releaseUrls) {
    try {
        if (Test-Path -LiteralPath $releaseArchive) { Remove-Item -LiteralPath $releaseArchive -Force }
        Write-Host "Downloading original CFW 0.20.39 runtime assets: $url"
        Invoke-WebRequest -Uri $url -OutFile $releaseArchive -UseBasicParsing
        $downloadHash = (Get-FileHash -LiteralPath $releaseArchive -Algorithm SHA256).Hash.ToLowerInvariant()
        if ($downloadHash -eq $releaseSha256) {
            $downloadVerified = $true
            break
        }
        Write-Warning "Downloaded release archive hash mismatch from $url`: $downloadHash"
        Remove-Item -LiteralPath $releaseArchive -Force
    } catch {
        Write-Warning "Could not retrieve original release archive from $url`: $($_.Exception.Message)"
        if (Test-Path -LiteralPath $releaseArchive) { Remove-Item -LiteralPath $releaseArchive -Force }
    }
}
if (!$downloadVerified) {
    throw "Could not obtain the hash-verified original CFW 0.20.39 Windows x64 release archive (expected SHA-256 $releaseSha256)."
}

$sevenZipCommand = Get-Command '7z.exe' -ErrorAction SilentlyContinue
$sevenZip = if ($sevenZipCommand) { $sevenZipCommand.Source } else { Join-Path $env:ProgramFiles '7-Zip\7z.exe' }
if (!(Test-Path -LiteralPath $sevenZip -PathType Leaf)) {
    $sevenZip = Join-Path ${env:ProgramFiles(x86)} '7-Zip\7z.exe'
}
if (!(Test-Path -LiteralPath $sevenZip -PathType Leaf)) {
    throw '7-Zip executable is unavailable on the Windows runner; cannot extract original CFW static runtime assets.'
}
if (Test-Path -LiteralPath $releaseExtract) { Remove-Item -LiteralPath $releaseExtract -Recurse -Force }
New-Item -ItemType Directory -Path $releaseExtract -Force | Out-Null
& $sevenZip x $releaseArchive "-o$releaseExtract" -y | Out-Host
if ($LASTEXITCODE -ne 0) { throw "7-Zip extraction failed with exit code $LASTEXITCODE." }

$staticCandidates = @()
$rootStatic = Join-Path $releaseExtract 'resources\static'
if (Test-Path -LiteralPath $rootStatic -PathType Container) { $staticCandidates += $rootStatic }
foreach ($directory in Get-ChildItem -LiteralPath $releaseExtract -Directory -Recurse -Force) {
    $candidate = Join-Path $directory.FullName 'resources\static'
    if (Test-Path -LiteralPath $candidate -PathType Container) { $staticCandidates += $candidate }
}
$staticCandidates = @($staticCandidates | Select-Object -Unique)
if ($staticCandidates.Count -ne 1) {
    throw "Expected exactly one original resources\static directory in the release archive, found $($staticCandidates.Count)."
}
$sourceStatic = $staticCandidates[0]
$requiredStaticFiles = @(
    'files\win\x64\clash-win64.exe',
    'files\win\x64\go-tun2socks.exe',
    'files\win\x64\wintun.dll',
    'files\default\Country.mmdb'
)
foreach ($relative in $requiredStaticFiles) {
    if (!(Test-Path -LiteralPath (Join-Path $sourceStatic $relative) -PathType Leaf)) {
        throw "Original CFW static payload is incomplete; missing $relative."
    }
}
$staticDestination = Join-Path $resources 'static'
if (Test-Path -LiteralPath $staticDestination) { Remove-Item -LiteralPath $staticDestination -Recurse -Force }
Copy-Item -LiteralPath $sourceStatic -Destination $staticDestination -Recurse -Force
$coreExecutable = Join-Path $staticDestination 'files\win\x64\clash-win64.exe'
if (!(Test-Path -LiteralPath $coreExecutable -PathType Leaf)) { throw 'Clash Core was not copied into the portable application.' }
$coreHelp = (& $coreExecutable -h 2>&1 | Out-String)
if ($LASTEXITCODE -ne 0 -or $coreHelp -notmatch '(?m)-f\s+string') {
    throw 'The restored original Premium binary does not expose the expected -f configuration-file option; refusing to package multi-IP hosts support.'
}
Write-Host 'Verified original Premium CLI supports -f configuration-file selection.'
# Use the original application icon: copy the icon resources from the original release's executable.
$iconApplied = $false
$originalExe = Get-ChildItem -LiteralPath $releaseExtract -Recurse -File -Filter 'Clash for Windows.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
if ($originalExe) {
    & node (Join-Path $PSScriptRoot 'set-original-icon.mjs') $originalExe.FullName $renamedExe
    if ($LASTEXITCODE -eq 0) { $iconApplied = $true } else { Write-Warning "Applying the original icon failed with exit code $LASTEXITCODE; the Electron icon is kept." }
} else {
    Write-Warning 'Original Clash for Windows.exe was not found in the release archive; the Electron icon is kept.'
}
Write-Host "Restored original CFW static runtime assets; Clash Core SHA-256: $((Get-FileHash -LiteralPath $coreExecutable -Algorithm SHA256).Hash.ToLowerInvariant())"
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
    staticRuntimeSource = 'Original Clash for Windows 0.20.39 Windows x64 portable release; archive SHA-256 is pinned and verified during packaging.'
    staticRuntimeArchiveSha256 = $releaseSha256
    clashCorePath = 'resources/static/files/win/x64/clash-win64.exe'
    clashCoreSha256 = (Get-FileHash -LiteralPath $coreExecutable -Algorithm SHA256).Hash.ToLowerInvariant()
    localization = if ($localized) { 'Third-party Chinese app.asar from ' + $localeUrl } else { 'not applied (English UI)' }
    localizedAppAsarDownloadSha256 = $localeSha256
    geoipAutoUpdate = 'resources/app.asar bootstrap downloads Country-all.mmdb and stores it as Country.mmdb (applied at next launch)'
    originalIconApplied = $iconApplied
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
