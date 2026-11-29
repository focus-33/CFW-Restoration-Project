# Build target matrix

| Target | Current input | Default CI action | Status |
|---|---|---|---|
| Production `app.asar` | Exact extracted 0.20.39 app payload and bundle hashes | Windows x64 repack with `@electron/asar`; verify native `.node` files are unpacked | Included in current CI |
| Webpack module recovery | 21 Main + 643 Renderer modules, original bundle copies and indexes | SHA-256 and module-inventory verification | Included in current CI |
| Main/Renderer IPC | Recovered Main and Renderer production bundles | Static channel coverage check | Included in current CI; payload schemas/runtime behavior not proven |
| Electron runtime / portable app | Electron 22.3.24 reconstructed from release history; original installer recipe unavailable | Install pinned runtime, assemble Windows x64 portable directory and ZIP | Included in current CI; GUI launch and original-binary version comparison pending |
| `go-tun2socks.exe` | Pinned upstream source reference retained in repository | Deferred; not a default CI job | Outside current phase |
| TAP user-mode ABI | Recovered IOCTL definitions and request serializers | Deferred; not a default CI job | Outside current phase |
| `tap0901.sys` | Exact packaged binary identified; full C source not reconstructed | No driver build | Deferred |
| Clash core / sysproxy / services | Packaged binaries identified; source/build inputs incomplete | No build | Deferred |

A passing current workflow proves that the pinned Electron runtime and recovered production payload can be assembled into a portable Windows x64 app directory. It does not prove GUI behavior on Windows 7 or reconstruct the original installer.
