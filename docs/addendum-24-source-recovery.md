# Addendum 24 — Turning recovered TAP IOCTL behavior into buildable source

Date: 2026-11-28

## Scope

This addendum converts the already recovered `OpenTunDevice` request-buffer behavior into compilable C source and tests. It does not claim to reconstruct the kernel-mode TAP miniport.

## Source files added

- `native/tap-driver/abi/tap-open-config.h`
- `native/tap-driver/abi/tap-open-config.c`
- `native/tap-driver/abi/tests/abi_test.c`

## Binary-derived request contract

| IOCTL | Input bytes | Recovered meaning | Evidence |
|---|---:|---|---|
| `0x0022001C` | 16 | IPv4 address, subnet mask, DHCP server IPv4, lease bytes `00 01 51 80` | Go call at `0x51149C`; driver branch `0x1400082E2` |
| `0x00220024` | 6 or 10 | DHCP option 6: code `06`, length `04`/`08`, one/two IPv4 DNS addresses | Go call at `0x5116EA`; driver branch `0x1400082A0` |
| `0x00220018` | 4 | DWORD `1`, media connected | Go call at `0x511874`; driver branch `0x14000836A` |

The DHCP lease is deliberately represented as four explicit bytes rather than a host-endian integer. The Go machine code stores immediate DWORD `0x80510100`, which appears in little-endian memory as `00 01 51 80`; the driver interprets the value as 86400 seconds.

## Validation

The C test validates structure sizes/offsets and exact serialized bytes for one- and two-DNS configurations. GitHub Actions now compiles and runs this test with MSVC. CI success will prove only that this recovered user-mode ABI serializer compiles and emits the expected bytes; it does not prove driver correctness or rebuild `tap0901.sys`.

## Source lineage and remaining uncertainty

The `tap0901.sys` target remains identified by SHA-256 `9156340ca18c463628a65304f49abfd0bb1fdedf1ecc448949f565e08f7ee610`, image base `0x140000000`, and version resource `9.23.2 9/23`. The upstream `tap-windows6` repository currently documents a later driver lineage and WDK/EWDK build prerequisites. No exact 2019 source commit has yet been proven to match the target hash. Do not point CI at current `master` and label its output CFW 0.20.39-equivalent.

## Next source-recovery units

1. Decode fifth argument (`ReceiveFlags`) at `0x140003460` and `0x14000885D` from stack setup.
2. Recover every caller of producer helper `0x140003368` and determine whether callers hold a producer-admission lock/rundown.
3. Convert the callback table and Adapter reference model into C only after all field offsets and initialization/teardown operations are cross-checked.
4. Reconstruct the receive producer, return helper, Pause, Halt, and destructor in separate translation units; keep any unresolved path as an explicit stub rather than inventing behavior.
