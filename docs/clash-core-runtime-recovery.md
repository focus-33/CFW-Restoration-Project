# Clash Core runtime recovery — CFW 0.20.39

## Failure diagnosis

The portable Electron package could launch its GUI but could not connect to the Clash Core because the package assembly copied Electron's runtime, `app.asar`, and unpacked Node addons, but omitted the original distribution's `resources/static` directory.

The recovered Renderer computes the Windows x64 core path as:

`resources/static/files/win/x64/clash-win64.exe`

It also references supporting files outside `app.asar`, including:

- `resources/static/files/win/x64/go-tun2socks.exe`
- `resources/static/files/win/x64/wintun.dll`
- `resources/static/files/default/Country.mmdb`

These are distribution assets, not npm dependencies and not files embedded in the recovered production bundles.

## Reproducible restoration

`scripts/package-electron-app.ps1` retrieves the original CFW 0.20.39 Windows x64 portable archive from the Internet Archive, with a GitHub release mirror as fallback:

- `https://archive.org/download/clash_for_windows_pkg/Clash.for.Windows-0.20.39-win.7z`
- `https://github.com/clashdownload/Clash_for_Windows/releases/download/0.20.39/Clash.for.Windows-0.20.39-win.7z`

The archive is accepted only when its SHA-256 equals:

`88db22840497c067c073ab2415fff6fe71f633d64af2fca62c37859ffba1640c`

The build extracts the original `resources/static` directory, verifies the four essential runtime files, copies the directory to the portable application's `resources/static`, and records the archive and core hashes in `build-manifest.json`.

No newer Clash/Mihomo executable is substituted. No original binary is committed to this reconstruction repository. The workflow validates the core and supporting files both in the unpacked application directory and in the final ZIP.

## Scope

This restores the original 0.20.39 Windows x64 runtime payload required by the recovered UI. It is not a source rebuild of Clash Core. TUN and Service Mode still depend on the associated helper binaries, TAP driver, permissions, and Windows networking environment.
