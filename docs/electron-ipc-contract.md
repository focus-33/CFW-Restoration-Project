# Electron main/Renderer IPC contract — CFW 0.20.39

## Scope and evidence

This inventory is extracted from the shipped production bundles:

- Main: `recovered/app-runtime/dist/electron/main.js`
- Renderer: `recovered/app-runtime/dist/electron/renderer.js`

The recovered/formatted main entry is an analysis artifact; CI checks the actual shipped main bundle and renderer bundle. This is a static channel-name check, not a proof of argument or return-value compatibility. Dynamic channel construction and indirect wrappers require separate review.

## Request/response channels (`ipcRenderer.invoke` → `ipcMain.handle`)

All 13 statically identified Renderer invocation channels have matching main-process handlers:

`app`, `dialog`, `globalShortcut`, `nativeTheme`, `powerSaveBlocker`, `start-download`, `tray-create-destroy`, `tray-proxies-icon`, `tray-proxies-style`, `webContent`, `window`, `window-control`, `wlan-status-wanted`.

## Fire-and-forget channels (`ipcRenderer.send` → `ipcMain.on`)

All 10 statically identified Renderer send channels have matching main-process listeners:

`clash-core-info`, `clash-core-status-change`, `cleanup-done`, `mixin-changed`, `mode-changed`, `set-allow-unsafe-urls`, `speed-update`, `status-changed`, `system-proxy-changed`, `tun-changed`.

The main process additionally registers `enhanced-tray-click` and `show-notification`; neither appears as a static `ipcRenderer.send` call in the primary Renderer bundle. `enhanced-tray-click` is emitted by the inline HTML script for the secondary speed-display window. `show-notification` remains a separate producer-tracing item; it is not treated as a missing main handler.

## Main-to-Renderer events

The main bundle sends these 18 statically identified events:

`app-exit`, `app-open`, `break-connections`, `download`, `menu-item-change`, `mixin-changed`, `mode-changed`, `native-theme-updated`, `persist-selected-proxy`, `power-event`, `run-tray-script`, `shortcut-pressed`, `speed-update-win`, `system-proxy-changed`, `tun-changed`, `window-event`, `wlan-status-changed`, `wlan-status-listen-error`.

The primary Renderer registers listeners for 17 of them. `speed-update-win` is consumed by an inline script in the main bundle: the main process writes a temporary HTML document, creates a small speed-display `BrowserWindow`, and that document registers `ipcRenderer.on("speed-update-win", ...)`. The same inline document sends `enhanced-tray-click` back to the main process when clicked. These are therefore secondary-window IPC channels, not missing primary Renderer listeners. The CI verifier checks for these embedded-window listeners/sends in the main bundle.

## CI guard

Run:

```sh
node scripts/verify-electron-ipc.mjs
```

The check fails if a Renderer `invoke`/`send` channel has no corresponding main handler/listener, or if a main-to-UI event has neither a primary Renderer listener nor an embedded-window listener.

## Next recovery unit

The next step is to recover argument shapes and behavior for each channel, beginning with the generic dispatchers `app`, `window`, `dialog`, and `globalShortcut`, then the CFW-specific lifecycle channels (`clash-core-info`, `tun-changed`, `mode-changed`, `system-proxy-changed`, and `cleanup-done`). Do not change channel names during source reconstruction.
