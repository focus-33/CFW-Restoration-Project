# Clash Core source recovery — status: NOT COMPLETE

The original `clash-win64.exe` is not in this repository (it is fetched at CI time from the
hash-pinned 0.20.39 archive), so no analysis of it has been performed yet. Nothing in this
repo claims a recovered or equivalent core.

Plan (Go binaries keep build info and pclntab, so this is identification + rebuild, not
instruction-level decompilation):
1. `recover-core.yml` -> `scripts/analyze-clash-core.ps1`: emits `buildinfo.txt` (Go version,
   module path, dependency versions, flags), ``go.mod.from-buildinfo`, `functions.original.txt`, `packages.original.txt` (via GoReSym, since the core is stripped).
2. Pick the matching upstream/fork commit from that evidence; Premium-only parts that are not
   in any public fork must be reconstructed from the symbol list (evidence tag: inferred).
3. Re-run with `source_repo`/`source_ref`: `scripts/build-clash-core.ps1` builds and writes
   `packages-diff.txt and functions-diff.txt`. Zero diff on packages is the acceptance bar before swapping the binary.
4. Only after step 3, replace `resources/static/.../clash-win64.exe` and run a functional test.

All scripts here are untested (no Windows runner or network was available when written).
