# Build the core at the EXACT revision recorded in the original binary and diff it.
# Evidence (binary-confirmed): go1.21.0, -trimpath, CGO_ENABLED=0, GOAMD64=v1,
# vcs.revision dcc8d87d5a5c348b6f54378defc424fb99b31565 (2023-09-05T14:13:30Z),
# version string 2023.08.17-13-gdcc8d87. No -tags / -ldflags recorded in buildinfo.
param(
  [string]$SourceDir = 'core-src',             # local tree (default: open-source v1.18.0 base)
  [string]$SourceRepo = '',                    # optional: git remote holding $Revision
  [string]$Revision = 'dcc8d87d5a5c348b6f54378defc424fb99b31565',
  [string]$Version = '2023.08.17-13-gdcc8d87',
  [string]$Tags = '',
  [string]$Ldflags = '',                       # empty => derived from $Version below
  [string]$OutDir = 'recovered\clash-core'
)
$ErrorActionPreference = 'Stop'
if ($SourceRepo) {
  $src = Join-Path $PWD 'build\clash-core-src'
  if (Test-Path $src) { Remove-Item $src -Recurse -Force }
  git clone --no-checkout $SourceRepo $src
  git -C $src fetch origin $Revision 2>$null
  git -C $src cat-file -e "$Revision^{commit}"
  if ($LASTEXITCODE -ne 0) { throw "Revision $Revision not present in $SourceRepo." }
  git -C $src checkout --detach $Revision
} else { $src = Join-Path $PWD $SourceDir }
$env:GOOS = 'windows'; $env:GOARCH = 'amd64'; $env:CGO_ENABLED = '0'; $env:GOAMD64 = 'v1'; $env:GOFLAGS = '-buildvcs=false -mod=mod'
if (!$Ldflags) { $Ldflags = "-X github.com/Dreamacro/clash/constant.Version=$Version" }
$out = Join-Path $PWD 'dist\clash-win64.rebuilt.exe'
New-Item -ItemType Directory -Force (Split-Path $out) | Out-Null
# core-src go.mod is edited by hand (no go.sum entries for new deps): let Go resolve them.
Push-Location $src
try { go mod tidy ; if ($LASTEXITCODE) { throw 'go mod tidy failed.' } } finally { Pop-Location }
Copy-Item (Join-Path $src 'go.mod') (Join-Path $OutDir 'go.mod.rebuilt') -Force
Copy-Item (Join-Path $src 'go.sum') (Join-Path $OutDir 'go.sum.rebuilt') -Force
$args = @('build', '-trimpath', '-ldflags', $Ldflags, '-o', $out)
if ($Tags) { $args += @('-tags', $Tags) }
Push-Location $src
try { go @args . ; if ($LASTEXITCODE) { throw 'go build failed.' } } finally { Pop-Location }

go version -m $out | Set-Content (Join-Path $OutDir 'buildinfo.rebuilt.txt')
$depOf = { param($f) Get-Content $f | Where-Object { $_ -match '^\s*dep\s' } | ForEach-Object { ($_.Trim() -split '\s+')[1..2] -join ' ' } | Sort-Object }
$dd = Compare-Object (& $depOf (Join-Path $OutDir 'buildinfo.original.txt')) (& $depOf (Join-Path $OutDir 'buildinfo.rebuilt.txt'))
$dd | Out-String | Set-Content (Join-Path $OutDir 'deps-diff.txt')
Write-Host "dependency differences: $(@($dd).Count)"

python scripts/extract-pclntab.py $out $OutDir rebuilt
foreach ($k in 'packages','functions','files') {
  $d = Compare-Object (Get-Content (Join-Path $OutDir "$k.original.txt")) (Get-Content (Join-Path $OutDir "$k.rebuilt.txt"))
  $d | Out-String | Set-Content (Join-Path $OutDir "$k-diff.txt")
  Write-Host "$k differences: $(@($d).Count)"
}
Write-Host "Rebuilt SHA-256: $((Get-FileHash $out -Algorithm SHA256).Hash.ToLowerInvariant())"
$global:LASTEXITCODE = 0
