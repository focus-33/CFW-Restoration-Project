param([Parameter(Mandatory)][string]$Exe, [Parameter(Mandatory)][string]$OutDir, [Parameter(Mandatory)][string]$Suffix)
$ErrorActionPreference = 'Stop'
$gobin = Join-Path (go env GOPATH) 'bin'
$tool = Join-Path $gobin 'GoReSym.exe'
if (!(Test-Path $tool)) {
  go install github.com/mandiant/GoReSym@latest
  if (!(Test-Path $tool)) { throw 'GoReSym install failed.' }
}
$json = Join-Path $OutDir "goresym.$Suffix.json"
& $tool -d -p $Exe | Set-Content $json -Encoding utf8
$r = Get-Content $json -Raw | ConvertFrom-Json
$funcs = @($r.UserFunctions) + @($r.StdFunctions) | Where-Object { $_ }
if ($funcs.Count -eq 0) { throw 'GoReSym found no functions.' }
$funcs | ForEach-Object { $_.FullName } | Sort-Object -Unique | Set-Content (Join-Path $OutDir "functions.$Suffix.txt")
$funcs | ForEach-Object { $_.PackageName } | Where-Object { $_ } | Sort-Object -Unique | Set-Content (Join-Path $OutDir "packages.$Suffix.txt")
Write-Host "GoReSym ($Suffix): $($funcs.Count) functions"
