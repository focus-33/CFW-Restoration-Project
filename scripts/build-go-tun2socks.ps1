$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$source = Join-Path $root 'upstream\go-tun2socks'
$dist = Join-Path $root 'dist'

if (!(Get-Command go -ErrorAction SilentlyContinue)) {
    throw 'Go 1.13.4 is required. Install it and ensure go.exe is on PATH.'
}
$version = (& go version)
if ($version -notmatch 'go1\.13\.4') {
    throw "Expected Go 1.13.4; found: $version"
}

if (!(Test-Path $source)) {
    New-Item -ItemType Directory -Force (Split-Path $source) | Out-Null
    git clone https://github.com/eycorsican/go-tun2socks.git $source
    git -C $source checkout --detach 0ced89adec90debc056b38fe9a0bf51f4ae5cc38
}

Push-Location $source
try {
    $commit = (& git rev-parse HEAD).Trim()
    if ($commit -ne '0ced89adec90debc056b38fe9a0bf51f4ae5cc38') {
        throw "Expected pinned v1.16.11 commit 0ced89adec90debc056b38fe9a0bf51f4ae5cc38, found $commit"
    }
}
finally { Pop-Location }

New-Item -ItemType Directory -Force $dist | Out-Null
Push-Location $source
try {
    $env:GOOS = 'windows'
    $env:GOARCH = 'amd64'
    go mod download
    go build -tags socks -ldflags '-s -w -X main.version=v1.16.11' -o (Join-Path $dist 'go-tun2socks.exe') ./cmd/tun2socks
    Get-FileHash (Join-Path $dist 'go-tun2socks.exe') -Algorithm SHA256
}
finally {
    Pop-Location
}
