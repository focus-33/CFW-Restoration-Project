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

# Compare package/function inventories and dependency versions with the original.
& (Join-Path $PSScriptRoot 'goresym-packages.ps1') -Exe $out -OutDir $OutDir -Suffix 'rebuilt'
go version -m $out | Set-Content (Join-Path $OutDir 'buildinfo.rebuilt.txt')
foreach ($k in 'packages','functions') {
  $d = Compare-Object (Get-Content (Join-Path $OutDir "$k.original.txt")) (Get-Content (Join-Path $OutDir "$k.rebuilt.txt"))
  $d | Out-String | Set-Content (Join-Path $OutDir "$k-diff.txt")
  Write-Host "$k differences: $(@($d).Count)"
}
Write-Host "Rebuilt SHA-256: $((Get-FileHash $out -Algorithm SHA256).Hash.ToLowerInvariant())"
$global:LASTEXITCODE = 0
