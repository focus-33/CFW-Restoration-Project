# Main-process entry recovery map

The CFW 0.20.39 production `main.js` was parsed without changing its original bytes. The Webpack bootstrap occupies the first four top-level statements in the outer IIFE; the fifth statement is the application entry IIFE. Its original byte range is `[10104, 31408)` in the 31,413-byte bundle.

Generated analysis files:

- `recovered/formatted/main-entry.recovered.js` — formatting-only extraction of the application entry IIFE. Webpack loader references (`n`, module IDs, runtime exports) and minified identifiers are intentionally preserved. It is not a standalone replacement entry point.
- `recovered/formatted/main-entry-dependencies.json` — direct module IDs and literal external `require()` calls from the entry expression.
- `recovered/formatted/main-module-dependency-graph.json` — per-module dependency edges and the transitive module closure reachable from the application entry.
- `recovered/formatted/main.js` — formatting-only view of the complete production bundle.

The module graph is intended to guide the next source-recovery pass: first reconstruct the main-process startup and window lifecycle, then trace IPC handlers and their renderer counterparts. Do not rename minified variables or rewrite control flow without checking every call site against the original bundle.

This is a source-recovery aid. The authoritative runnable artifact remains the exact production bundle in `recovered/app-runtime/dist/electron/main.js`.
