# Clash for Windows 0.20.39 — GitHub Source Reconstruction

This repository is a **source-reconstruction workspace**. It does not claim that the original Fndroid Vue/Webpack authoring repository has been recovered. The preserved production bundles are the behavioral reference while readable source modules and build metadata are reconstructed.

## Current CI target

The default GitHub Actions workflow now builds a **Windows x64 portable Electron application directory**. It:

1. Verifies the recovered runtime dependency tree, native addon PE architectures, production bundle SHA-256 hashes, and extracted Webpack module inventories (21 Main modules and 643 Renderer modules).
2. Checks statically named IPC channels between Main and Renderer.
3. Installs the reconstructed Electron runtime pin `22.3.24` and pinned `@electron/asar` tool.
4. Repackages the recovered production application directory into `resources/app.asar` and unpacks all four native Node addons.
5. Assembles the Electron runtime distribution, renames `electron.exe` to `Clash for Windows.exe`, and creates a portable ZIP artifact.

Electron `22.3.24` is reconstructed from the release history: the 0.20.36 changelog explicitly says Electron was upgraded from 22.3.18 to 22.3.24; the 0.20.39 changelog records no later Electron update. This is strong release-lineage evidence, not yet a direct extraction from the original executable. CI verifies the installed runtime reports exactly `v22.3.24`.

This version choice also preserves the Windows 7 compatibility target: Electron's own documentation identifies Electron 22 as the final major release supporting Windows 7/8/8.1. Electron 23 and later require Windows 10 or newer.

The workflow deliberately does **not** build `go-tun2socks`, TAP ABI tests, the TAP driver, Clash Core, `sysproxy.exe`, Windows services, or an installer. Those targets are deferred and do not gate the Electron build.

## Important build boundary

The intended artifact is a portable Electron application directory, not an installer and not a rebuild from original Vue/Webpack authoring sources. The production Main and Renderer bundles are preserved and repackaged; the original Vue component tree, router/store source, and original Webpack/Babel authoring configuration remain unrecovered. The exact original Electron version is reconstructed from the 0.20.36-to-0.20.39 release history and is runtime-checked in CI, but has not yet been compared byte-for-byte with the original release executable.

The original production Main entry is `recovered/app-runtime/dist/electron/main.js`; the Renderer entry is `recovered/app-runtime/dist/electron/renderer.js`; `index.html` loads the Renderer bundle. The production manifest identifies app version `0.20.39` and runtime dependencies, but has no scripts, devDependencies, lockfile, or Electron version declaration.

## Preload finding

The Main bundle configures a BrowserWindow preload path at `dist/electron/preload.js`. Inspection of the original `app.asar` found no path containing `preload`; the original release directory also had no `resources/app.asar.unpacked` directory. No empty replacement is generated. This remains a runtime discrepancy to resolve against the original Electron executable/runtime behavior.

## Repository layout

- `.github/workflows/build.yml` — Windows x64 portable Electron application CI.
- `recovered/app-runtime/` — extracted production ASAR contents and runtime dependencies.
- `recovered/webpack/` — original production bundles, exact Webpack module extraction, and formatted Main entry/dependency map.
- `scripts/verify-electron-ipc.mjs` — static Main/Renderer IPC channel check.
- `scripts/verify-recovered-bundles.ps1` — bundle hashes and module-inventory verification.
- `scripts/repack-app-asar.ps1` — production payload ASAR repack and native-addon unpack verification.
- `scripts/package-electron-app.ps1` — assembles the pinned Electron runtime and portable Windows application ZIP.
- `scripts/verify-runtime-layout.mjs` — checks all direct production dependencies, entry files, native addon PE architectures, and the missing-preload discrepancy.
- `scripts/build-windows-portable.ps1` — one-command local Windows build orchestrator.
- `docs/GITHUB-BUILD.md` — GitHub Actions and local build instructions.
- `docs/electron-ipc-contract.md` — recovered IPC channel inventory.
- `docs/electron-build-gaps.md` — unresolved inputs and next build requirements.
- `native/` and `third_party/` — retained research artifacts for deferred native targets; not part of the default CI gate.

## Build locally on Windows

Requires Windows x64, PowerShell 5.1 or later, Node.js **20.19.5**, and network access to npm and Electron's release download host. From the repository root, run:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\build-windows-portable.ps1
```

The output is `dist\cfw-0.20.39-windows-x64-portable.zip`. The same sequence runs in GitHub Actions. See `docs/GITHUB-BUILD.md` for artifact retrieval and scope.

## Evidence boundary

The IPC check verifies static channel-name coverage only; it does not prove argument schemas, return values, payload correctness, event ordering, or runtime compatibility. The portable packaging step verifies that the Electron runtime executable reports the pinned version and that required runtime files and native addons are present. This is not yet a GUI launch test on Windows 7, and it does not prove that the missing preload path is harmless. CI output and the build manifest state these limits explicitly.


Runtime dependency restoration and the Vue CommonJS entrypoint fix: `docs/runtime-dependency-repair.md`.
