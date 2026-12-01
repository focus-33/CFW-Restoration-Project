# Clash Core source recovery

Subject: `resources/static/files/win/x64/clash-win64.exe` (SHA-256 in `recovered/clash-core/original-core.sha256`).

## Binary-confirmed facts (from the uploaded original)
- Go toolchain `go1.21.0`; main module `github.com/Dreamacro/clash`; PE32+ x86-64.
- Build settings recorded: `-trimpath=true`, `CGO_ENABLED=0`, `GOAMD64=v1`, `vcs=git`.
  No `-tags` and no `-ldflags` are recorded.
- **vcs.revision `dcc8d87d5a5c348b6f54378defc424fb99b31565`**, vcs.time `2023-09-05T14:13:30Z`, `vcs.modified=false`.
- Embedded version string `2023.08.17-13-gdcc8d87` (13 commits after tag 2023.08.17).
- 38 dependencies with exact versions and hashes (`buildinfo.original.txt`, `go.mod.from-buildinfo`).
- pclntab inventory: 23,317 functions, 481 source files, ~695 package names
  (`functions/files/packages.original.txt`, produced by `scripts/extract-pclntab.py`).
  Source paths are module-relative because of `-trimpath`, e.g. `github.com/Dreamacro/clash/main.go`.
- The sibling `.sign` file (88 base64 chars) is kept as `original-core.sign`. No reference to it was
  found in the recovered Main/Renderer modules; its purpose and the signing key are unrecovered.
  A rebuilt core will NOT match this signature.

## What this means
The core is unmodified-upstream-style Dreamacro/clash Premium at a known commit, so recovery is
"fetch that commit and rebuild", not instruction-level decompilation. Source for that commit is
NOT in this repository and was not available to the analyst; it must be fetched from a git remote
that still holds the object.

## Update: base source identified (v1.18.0)
`core-src/` is the open-source v1.18.0 tree (tests removed). Dependency evidence: 25/26 shared modules match
v1.18.0 exactly (v1.17.0: 9 mismatches). 17 packages exist only in the binary (starlark scripting, eBPF
redirect, gvisor/system TUN stacks, tun listener, sniffer, tracing, ...); see `clash-core-premium-gap.md`.
**Those packages are NOT implemented**, so `core-src` cannot replace the original core. The workflow now builds
`core-src` and reports the function diff, which measures the remaining gap. Nothing here has been compiled.

## Next step (not yet done)
Run workflow `Rebuild Clash Core and diff against original` with `source_repo` set to a remote that
contains the revision. Acceptance bar: empty `functions-diff.txt` / `files-diff.txt`. Only then replace
the binary in the portable package and run a functional test (start, API on 9090, TUN/service mode).

Untested: `build-clash-core.ps1` (never run), and the `-X ...constant.Version` ldflag (variable path assumed
from upstream; buildinfo does not record it).

## Step 1 (log layer) — applied to core-src, NOT yet compiled
- `common/observable` made generic (`Observable[T]`, `Subscriber[T]`, `Subscription[T]`), matching the binary's
  `Observable[phuslu/log.FormatterArgs]` symbols (binary-confirmed).
- `log` rewritten on `github.com/phuslu/log` v1.0.87; subscribers receive `FormatterArgs`. Console format and the
  internals of the original `chWriter` are inferred, not recovered. `logrus` removed.
- `hub/route/server.go` `/logs` handler adapted; `go.mod`: logrus -> phuslu/log, `x/exp` -> 20230224 (as in binary).
- Uses phuslu API from memory (`Logger`, `ConsoleWriter{Formatter, Writer}`, `FormatterArgs`): compile errors are the
  expected feedback. The workflow now runs `go mod tidy` and writes `deps-diff.txt` + `go.mod.rebuilt`/`go.sum.rebuilt`.

## Step 1 result (CI run after log rewrite)
- Build OK. `deps-diff.txt`: the only dependencies still missing are the 11 Premium ones (expr, ebpf, btree, openacid/low,
  starlark, netipx, x/time, wintun, wireguard, wireguard/windows, gvisor v0.0.0-20230131175331-8c96f2d679e7).
  `phuslu/log` and `x/exp` now match the original exactly.
- Function diff: only-in-original 12,809 -> 12,760; Clash-own missing 1,220 -> 1,217. Modest by design.
- Findings: the original uses phuslu `IOWriter` (not `ConsoleWriter`) with a `chWriter` and `FormatterArgs.Get`, and
  many `Entry` field methods (structured logging). A second `Observable[map[string]interface{}]` exists
  (used by `component/event`). `/version` in the original most likely also returns `"premium": true` (inferred; applied).
- `log.LogLevel.MarshalYAML` already exists in v1.18.0; it is only absent from the rebuild because it is dead code there.

## Step 2 (small packages) — applied to core-src, NOT yet compiled
- New `component/relay` (Relay, Copy, UnwrapConn, TrackerReader, TrackerWriter) and `component/event`
  (Subscribe, UnSubscribe, initFn over `Observable[map[string]any]`); both inferred from symbol names.
- `common/net.Relay` removed (absent in the original); tunnel and HTTP upgrade now call `relay.Relay`.
  `BufferedConn.Unwrap` added (present in the original).
- Deliberately NOT done: `component/cleanup` (single symbol `Cleanup`, semantics unknown) and `component/trieset`
  (succinct-trie algorithm on openacid/low). Original `tunnel` is a much larger rewrite (script resolve, `WithDuration`
  helpers, UDP changes) and `common/net` gained `BroadcastAddr`, `FromStdIPNet`, `IPv4ToUint` whose signatures depend on
  the TUN code that uses them.
