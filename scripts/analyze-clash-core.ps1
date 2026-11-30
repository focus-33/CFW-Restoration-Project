# Phase 1 of Clash Core recovery: extract hard evidence from the ORIGINAL
# clash-win64.exe (hash-pinned CFW 0.20.39 archive). Go binaries embed build
# info and a pclntab, so module paths/versions, Go toolchain version, build
# flags and the full package/function inventory are recoverable exactly.
param([string]$OutDir = 'recovered\clash-core')
$ErrorActionPreference = 'Stop'
$tmp = if ($env:RUNNER_TEMP) { $env:RUNNER_TEMP } else { $env:TEMP }
$archive = Join-Path $tmp 'Clash.for.Windows-0.20.39-win.7z'
$extract = Join-Path $tmp 'cfw-core-analysis'
$sha = '88db22840497c067c073ab2415fff6fe71f633d64af2fca62c37859ffba1640c'
$urls = @(
  'https://archive.org/download/clash_for_windows_pkg/Clash.for.Windows-0.20.39-win.7z',
  'https://github.com/clashdownload/Clash_for_Windows/releases/download/0.20.39/Clash.for.Windows-0.20.39-win.7z')
$ok = $false
foreach ($u in $urls) {
  try {
    Invoke-WebRequest -Uri $u -OutFile $archive -UseBasicParsing
    if ((Get-FileHash $archive -Algorithm SHA256).Hash.ToLowerInvariant() -eq $sha) { $ok = $true; break }
  } catch { Write-Warning $_.Exception.Message }
}
if (!$ok) { throw 'Could not obtain hash-verified CFW 0.20.39 archive.' }
if (Test-Path $extract) { Remove-Item $extract -Recurse -Force }
& 7z x $archive "-o$extract" '*clash-win64.exe' -r -y | Out-Null
$core = Get-ChildItem $extract -Recurse -Filter clash-win64.exe | Select-Object -First 1
if (!$core) { throw 'clash-win64.exe not found in archive.' }
New-Item -ItemType Directory -Force $OutDir | Out-Null
$coreCopy = Join-Path $tmp 'clash-win64.original.exe'
Copy-Item $core.FullName $coreCopy -Force
(Get-FileHash $coreCopy -Algorithm SHA256).Hash.ToLowerInvariant() | Set-Content (Join-Path $OutDir 'original-core.sha256')

# Build info: Go version, main module, dependency versions (flags may be absent).
go version -m $coreCopy | Set-Content (Join-Path $OutDir 'buildinfo.txt')

# Reconstruct a go.mod skeleton from the embedded dependency list.
$bi = Get-Content (Join-Path $OutDir 'buildinfo.txt')
$goVer = ($bi[0] -replace '^.*: go', '')
$mod = ($bi | Where-Object { $_ -match '^\s+path\s' } | Select-Object -First 1) -replace '^\s+path\s+', ''
$req = $bi | Where-Object { $_ -match '^\s+dep\s' } | ForEach-Object { $f = $_.Trim() -split '\s+'; "`t$($f[1]) $($f[2])" }
$gm = @("module $mod", '', "go $($goVer -replace '^(\d+\.\d+).*','$1')", '', 'require (') + $req + @(')')
$gm | Set-Content (Join-Path $OutDir 'go.mod.from-buildinfo')

# Stripped binaries have no symbol table, so go tool nm is useless here.
# GoReSym parses pclntab, which survives -s -w.
& (Join-Path $PSScriptRoot 'goresym-packages.ps1') -Exe $coreCopy -OutDir $OutDir -Suffix 'original'

# Build-time markers (version banner, Premium/TUN strings).
$bytes = [System.IO.File]::ReadAllBytes($coreCopy)
$text = [System.Text.Encoding]::ASCII.GetString($bytes)
[regex]::Matches($text, 'Clash [0-9]+\.[0-9]+[ -~]{0,60}') | ForEach-Object { $_.Value } |
  Sort-Object -Unique | Set-Content (Join-Path $OutDir 'version-strings.txt')
Write-Host "Analysis written to $OutDir"
Get-Content (Join-Path $OutDir 'buildinfo.txt') | Select-Object -First 8
$global:LASTEXITCODE = 0
exit 0
