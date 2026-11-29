# Reconstruction status

## Current priority

The active phase is limited to Electron Main, Renderer, their IPC contract, and a repeatable Windows x64 production-payload build. Native Windows components and Clash Core are deferred and are not default CI prerequisites.

## Verified Electron facts

- The production application manifest identifies `clash_win` version `0.20.39` and `dist/electron/main.js` as its entry point. It lists runtime dependencies but has no scripts, devDependencies, lockfile, or Electron version declaration.
- `dist/electron/index.html` loads the production Renderer bundle.
- The recovered Webpack extraction contains 21 Main modules and 643 Renderer modules; CI checks the source bundle hashes and module inventory.
- Static IPC check: 13/13 Renderer `invoke` channels have matching Main handlers; 10/10 Renderer `send` channels have matching Main listeners; 17/18 Main-to-window events are received by the main Renderer, with the remaining `speed-update-win` event received by the embedded speed window.
- All 37 direct production dependencies are present in the recovered runtime package. Four native Node addons are present; the Windows x64 and ia32 PE machine types are verified, and ASAR repack verifies that all four are emitted outside the archive.
- Release-history evidence reconstructs Electron `22.3.24`: the 0.20.36 changelog explicitly records an update from 22.3.18 to 22.3.24, and the 0.20.39 changelog records no later Electron update. The workflow pins and self-checks this runtime.
- The Main bundle references `preload.js`, but the inspected original ASAR index has no path containing `preload`, and the original release folder had no `app.asar.unpacked` directory. Runtime impact is not yet tested.

## Current CI status

The default workflow is configured to run on Windows 2022 with Node.js 20.19.5. It installs Electron 22.3.24 and @electron/asar 3.2.10, verifies runtime dependencies and native PE architectures, checks recovered bundles and IPC channel names, repacks `app.asar`, assembles the Electron runtime distribution, verifies the ZIP contents, and uploads a Windows x64 portable ZIP. A one-command local orchestrator is provided at `scripts/build-windows-portable.ps1`. The workflow has not yet been executed by GitHub Actions in this workspace; actual runtime download, ASAR repack, and ZIP packaging remain CI-verification items.

The artifact is a **portable Electron application directory**, not an installer. The Electron version is reconstructed from release history and is not yet directly compared with the original executable. GUI startup and the missing-preload condition remain unverified. Original Vue/Webpack authoring sources are still not recovered.

## Deferred work

- `go-tun2socks` source build and TAP ABI tests are retained as research/build inputs but removed from the default CI gate.
- `tap0901.sys`, Clash Core, `sysproxy.exe`, Windows services, and installer reconstruction are deferred.

## Evidence rule

Every reconstructed function must carry one of: `binary-confirmed`, `upstream-correlated`, `inferred`, or `stub-not-implemented`. CI passing proves only the checks explicitly performed; it does not prove behavioral equivalence to CFW 0.20.39.
