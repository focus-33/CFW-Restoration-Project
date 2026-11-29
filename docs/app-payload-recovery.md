# Production application payload recovery

## What is now included

`recovered/app-runtime/` contains the extracted production `app.asar` payload from CFW 0.20.39, including its shipped `package.json`, runtime dependencies, Electron main/renderer bundles, lazy chunks, editor worker, fonts, and static assets.

`recovered/webpack/` contains the exact original bundles and the previously extracted Webpack modules: 21 main-process modules and 643 renderer modules, together with module indexes and extraction notes. These files are recovery artifacts from the shipped bundle, not recovered original `.vue`/authoring source files.

The production bundle files in `recovered/webpack/original-bundles/` were byte-compared with the copies under `recovered/app-runtime/dist/electron/`. The following files matched exactly: `main.js`, `renderer.js`, `287.js`, `295.js`, `585.js`, `index.html`. Their SHA-256 values are recorded in `bundle-sha256.json`; CI verifies them before packaging.

## Rebuild target

Run on Windows or GitHub Actions with Node.js/npm:

```powershell
.\scripts\repack-app-asar.ps1
```

This produces `dist/app.asar` and keeps `.node` native addons in `dist/app.asar.unpacked`. It rebuilds the shipped production application payload from recovered files.

## Explicit limitation

This is **not** a source compilation of the original Vue/Webpack project. The shipped package has no application `scripts`, `devDependencies`, or lockfile, and no original `.vue` authoring tree or JavaScript source maps were present in the extracted package. The rebuilt ASAR is therefore a deterministic repackaging target, not proof that the original authoring project has been recovered.

The Windows Electron runtime, installer, Clash core, TAP miniport, `sysproxy.exe`, service binaries, and other native runtime components remain separate build targets. Their source/build inputs must be recovered or pinned independently before claiming a complete CFW installer build.
