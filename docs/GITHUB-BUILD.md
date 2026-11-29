# Build CFW 0.20.39 portable Windows x64 package

## GitHub Actions (recommended)

1. Extract this reconstruction ZIP into the root of a GitHub repository.
2. Commit and push the files to GitHub.
3. Open **Actions** and select **Build CFW 0.20.39 Windows x64**.
4. Wait for the `build-windows-x64` job to finish. A successful run uploads the artifact `cfw-0.20.39-windows-x64-portable`.
5. Download the artifact ZIP from the successful workflow run.

The workflow builds from the recovered production Main/Renderer bundles and recovered runtime dependencies. It is a reproducible payload/runtime assembly, not a rebuild of the original Vue/Webpack authoring source.

## Local Windows build

Requirements: Windows x64, PowerShell 5.1 or later, Node.js **20.19.5**, and network access to npm and Electron's release download host.

From the repository root, run:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\build-windows-portable.ps1
```

Output:

`dist\cfw-0.20.39-windows-x64-portable.zip`

The script stops on the first failed verification or packaging command. It does not build the deferred Clash Core, TUN/tun2socks, TAP driver, sysproxy, service, or installer components.

## What a successful build means

A successful build means the recovered production payload has been repacked into ASAR, the Electron runtime has been assembled, required native addon files are present, and a portable ZIP has passed structural checks. It does not yet prove all application functions work on a clean Windows 7 machine. The missing `preload.js` discrepancy is reported rather than hidden with an invented placeholder.

### setup-node cache configuration

The workflow intentionally omits the `cache` input for `actions/setup-node@v4`.
Do not set `cache: false`: the action accepts package-manager names such as `npm`,
`yarn`, or `pnpm`, not a Boolean false value. Omitting the input disables
package-manager caching and avoids the `Caching for 'false' is not supported` failure.
