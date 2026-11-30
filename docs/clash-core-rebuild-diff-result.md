# Rebuild-vs-original diff result (core-src = open-source v1.18.0)

Inputs: `functions-diff.txt`, `packages-diff.txt`, `files-diff.txt`, `buildinfo.rebuilt.txt` from the first CI run.
Side indicators were truncated in the CI output, so sides were reconstructed by matching names against
`recovered/clash-core/functions.original.txt` (207/208 truncated names matched uniquely).

## Build status
`core-src` compiles on Go 1.21.0 with `-trimpath`, `CGO_ENABLED=0`, `GOAMD64=v1` (rebuilt buildinfo confirms).
Runtime behavior of the rebuilt exe was not reported/tested.

## Function coverage (binary-confirmed counts)
| | functions |
|---|---|
| original core | 23,317 |
| present in both (approx.) | 10,508 |
| only in original | 12,809 |
| only in rebuilt | ~191 (logrus, generic-shape differences) |

Only-in-original, by origin: gvisor 4,873; stdlib/other pulled in by those deps ~3,607; starlark 851; cilium/ebpf 705;
wireguard 526; compiler `type:` stubs 472; antonmedv/expr 323; phuslu/log 103; netipx 67; btree 35; x/time 24.
=> ~11,600 of the gap are THIRD-PARTY dependencies absent from the base go.mod; they return once the Premium glue
code that imports them exists. Only Clash-own code needs writing.

Clash-own code (`github.com/Dreamacro/clash/...`): 3,145 functions in the original; 1,220 not in the rebuild:
- 386 in the 17 Premium-only packages (not implemented).
- 834 in packages that exist in v1.18.0 but were changed by Premium (provider 155, common/cache 118, outbound 98,
  resolver 58, dns 34, outboundgroup 33, rule 32, dialer 27, observable 24, hub/route 24, ...). Many are generic
  instantiations that only appear once Premium types are used as type arguments.

## New concrete findings
1. Premium replaced `sirupsen/logrus` with `phuslu/log` (logrus only in rebuilt; phuslu/log only in original;
   `observable.Observable[phuslu/log...]`). The `log` package must be rewritten onto phuslu/log v1.0.87.
2. `golang.org/x/exp` in the binary is v0.0.0-20230224173230-c95f2b4c22f2; v1.18.0 pins 20220303. Fix in go.mod when
   Premium code is added (the zip hash is in buildinfo.original.txt; the /go.mod hash is not recoverable from the binary
   and must come from `go mod download`).
3. Extra stdlib packages only in the original (compress/zlib, container/heap, encoding/pem, expvar, debug/elf) come
   from starlark, wireguard, ebpf and expvar users; they are consequences, not separate work.

## Not yet done
Re-implementation of the 17 Premium packages and the changes listed above; no equivalence is claimed.
