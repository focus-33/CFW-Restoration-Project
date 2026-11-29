$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$manifestPath = Join-Path $root 'recovered\webpack\bundle-sha256.json'
$manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
foreach ($entry in $manifest) {
    $path = Join-Path $root $entry.path
    if (!(Test-Path -LiteralPath $path -PathType Leaf)) { throw "Missing recovered bundle: $($entry.path)" }
    $actual = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actual -ne $entry.sha256) {
        $item = Get-Item -LiteralPath $path
        $bytes = [System.IO.File]::ReadAllBytes($path)
        $crlf = ([regex]::Matches([System.Text.Encoding]::ASCII.GetString($bytes), "`r`n")).Count
        $lf = ([regex]::Matches([System.Text.Encoding]::ASCII.GetString($bytes), "(?<!`r)`n")).Count
        throw "SHA-256 mismatch: $($entry.path); expected $($entry.sha256), got $actual; bytes=$($item.Length); CRLF=$crlf; LF=$lf. Check Git checkout filters, line-ending conversion, and whether the committed file matches the supplied reconstruction archive."
    }
    Write-Host "OK $($entry.path) $actual"
}
$moduleRoot = Join-Path $root 'recovered\webpack\modules'
foreach ($spec in @(@{ Name = 'main-index.json'; Expected = 21 }, @{ Name = 'renderer-index.json'; Expected = 643 })) {
    $index = Get-Content -LiteralPath (Join-Path $moduleRoot $spec.Name) -Raw | ConvertFrom-Json
    if ($index.Count -ne $spec.Expected) { throw "Unexpected module count in $($spec.Name): $($index.Count)" }
    foreach ($module in $index) {
        $modulePath = Join-Path $moduleRoot $module.file
        if (!(Test-Path -LiteralPath $modulePath -PathType Leaf)) { throw "Missing extracted module: $($module.file)" }
    }
    Write-Host "OK $($spec.Name): $($index.Count) modules"
}
