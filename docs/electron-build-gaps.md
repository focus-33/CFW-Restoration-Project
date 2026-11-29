# Electron application build gaps — CFW 0.20.39

## Recovered and verified

- Production Main entry: `recovered/app-runtime/dist/electron/main.js`.
- Production Renderer entry: `recovered/app-runtime/dist/electron/renderer.js`.
- HTML bootstrap: `recovered/app-runtime/dist/electron/index.html`, which loads `renderer.js` and creates `#app`.
- The production runtime package manifest identifies `clash_win` version `0.20.39`, the Main entry, and runtime dependencies.
- The recovered Webpack extraction contains 21 Main modules and 643 Renderer modules; bundle hashes and module inventories are checked by CI.
- Static IPC verification currently finds 13/13 Renderer `invoke` channels with Main handlers, 10/10 Renderer `send` channels with Main listeners, and 18 Main-to-window event names. Seventeen are handled by the primary Renderer and `speed-update-win` is handled by the embedded speed window.
- Four native Node addons are present in the recovered runtime package and the ASAR repack script requires them to be unpacked.

## Confirmed missing or unresolved inputs

1. **Original authoring source**: the original Vue component tree, router/store source, Webpack/Babel configuration, development scripts, and source maps are not present. Extracted Webpack modules are bundle-derived recovery artifacts.
2. **Dependency lock and build metadata**: the production `package.json` contains runtime dependencies only; no lockfile, `devDependencies`, scripts, or original packager configuration were recovered.
3. **Electron runtime version**: the application manifest does not declare it. Release-history evidence now reconstructs Electron `22.3.24`: the 0.20.36 changelog records an upgrade from `22.3.18` to `22.3.24`, and the 0.20.39 changelog records no later Electron upgrade. The workflow pins this version and checks `electron.exe --version`. This remains release-history evidence rather than direct binary metadata from the original executable.
4. **Preload path**: Main configures `preload: path.resolve(__dirname, 'preload.js')`, but the inspected original ASAR contains no file path with `preload`, and the original release directory has no `resources/app.asar.unpacked` directory. This is a confirmed package-content discrepancy; whether it is harmless at runtime remains unverified. Do not create an empty replacement.
5. **Complete Windows package**: the current CI emits a rebuilt `app.asar` and unpacked native addons only. Electron runtime binaries, Chromium resources, installer configuration, and the full original packaging recipe are not part of the artifact.

## Current CI scope

The default workflow installs Electron `22.3.24` and `@electron/asar` `3.2.10`, rebuilds `app.asar`, assembles the Electron runtime distribution as a Windows x64 portable app directory, renames `electron.exe`, and emits a ZIP artifact. It does not run Go TUN, TAP ABI, driver, Clash Core, sysproxy, or installer jobs. Those components are deferred and cannot block this phase.

## Next implementation sequence

1. Compare the pinned Electron runtime against the original release executable metadata if the original binary becomes available to the build environment.
2. Determine why the packaged Main bundle points to a missing `preload.js`; validate behavior with Electron `22.3.24`.
3. Add a controlled runtime startup smoke test, including BrowserWindow creation, IPC registration, and the missing-preload condition. The current workflow verifies runtime version and ZIP structure but does not claim a full GUI launch test.
4. Reconstruct maintainable Main and Renderer authoring modules incrementally, keeping production bundles as the behavioral oracle.

## Evidence boundary

A passing IPC static check proves only statically named channel coverage. A successful ASAR repack proves only that the recovered production payload can be repackaged and its native addons unpacked. Neither proves Electron runtime compatibility or a complete runnable Windows application.
