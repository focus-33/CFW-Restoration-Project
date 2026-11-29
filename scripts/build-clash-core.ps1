# Phase 2: build the core from source and compare it against the original.
# Source is chosen from buildinfo.txt evidence (module path + version/commit).
param(
  [Parameter(Mandatory)][string]$SourceRepo,   # e.g. https://github.com/<fork>/clash.git
  [Parameter(Mandatory)][string]$SourceRef,    # tag or commit matching buildinfo
  [string]$Tags = 'with_gvisor',               # confirm against buildinfo "-tags="
  [string]$Ldflags = '-s -w',                  # confirm against buildinfo "-ldflags="
  [string]$OutDir = 'recovered\clash-core'
)
$ErrorActionPreference = 'Stop'
$src = Join-Path $PWD 'build\clash-core-src'
if (Test-Path $src) { Remove-Item $src -Recurse -Force }
git clone $SourceRepo $src
git -C $src checkout $SourceRef
if ($LASTEXITCODE -ne 0) { throw 'Checkout failed.' }
$env:GOOS = 'windows'; $env:GOARCH = 'amd64'; $env:CGO_ENABLED = '0'
$out = Join-Path $PWD 'dist\clash-win64.rebuilt.exe'
New-Item -ItemType Directory -Force (Split-Path $out) | Out-Null
Push-Location $src
try { go build -trimpath -tags $Tags -ldflags $Ldflags -o $out . ; if ($LASTEXITCODE) { throw 'go build failed.' } } finally { Pop-Location }

# Compare package inventories and dependency versions with the original.
go tool nm $out | ForEach-Object { ($_ -split '\s+', 4)[3] } | Where-Object { $_ } |
  ForEach-Object { ($_ -replace '\..*$','') } | Sort-Object -Unique | Set-Content (Join-Path $OutDir 'packages.rebuilt.txt')
go version -m $out | Set-Content (Join-Path $OutDir 'buildinfo.rebuilt.txt')
$orig = Get-Content (Join-Path $OutDir 'packages.original.txt')
$new  = Get-Content (Join-Path $OutDir 'packages.rebuilt.txt')
$diff = Compare-Object $orig $new
$diff | Out-String | Set-Content (Join-Path $OutDir 'package-diff.txt')
Write-Host "Package inventory differences: $(@($diff).Count)"
Write-Host "Rebuilt SHA-256: $((Get-FileHash $out -Algorithm SHA256).Hash.ToLowerInvariant())"
