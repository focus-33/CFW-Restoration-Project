# TAP miniport binary identity and recovered lifecycle facts

## Exact CFW package binary

- File: `resources/static/files/win/common/tun2socks/amd64/tap0901.sys`
- Size: 37,360 bytes
- SHA-256: `9156340ca18c463628a65304f49abfd0bb1fdedf1ecc448949f565e08f7ee610`
- PE: AMD64 PE32+, image base `0x140000000`, entry RVA `0x9270`
- Version resource: `9.23.2 9/23`
- INF DriverVer: `04/16/2019,9.23.1.601`
- Embedded PDB path: `tap-windows6\\src\\x64\\Release\\tap0901.pdb`

The version resource and INF DriverVer differ. The SHA-256 is the authoritative identity of the analyzed image.

## Recovered NDIS callback addresses

| Callback | VA |
|---|---:|
| MiniportInitializeEx | `0x140001010` |
| MiniportHaltEx | `0x1400012A0` |
| MiniportPause | `0x140001300` |
| MiniportRestart | `0x140001380` |
| MiniportSendNetBufferLists | `0x140003630` |
| MiniportReturnNetBufferLists | `0x140003330` |
| MiniportOidRequest | `0x140002D10` |
| MiniportDriverUnload | `0x1400089C0` |
| DevicePnPEventNotify stub | `0x140001290` (`ret 0`)

## Adapter context offsets

| Offset | Recovered meaning |
|---:|---|
| `+0x10` | Adapter reference count |
| `+0x20` | state spin lock |
| `+0x30` | adapter state DWORD |
| `+0x2A0` | queue spin lock |
| `+0x2A8` | packet queue/list head |
| `+0x2B8` | packet queue/list count (not producer rundown) |
| `+0x2C0` | NBL pool |
| `+0x2C8` | outstanding receive NBL count |
| `+0x2D0` | event signaled when receive count reaches zero |

These are recovered offsets, not a complete C structure definition. Padding, types, and unobserved fields must not be guessed in a compiled driver structure.

## Receive producer paths

- Producer A helper: `0x140003368`; state check via `0x14000171C`; increments `+0x2C8` at `0x140003442`; calls `NdisMIndicateReceiveNetBufferLists` at `0x140003460`.
- Producer B `IRP_MJ_WRITE`: entry `0x1400086F0`; state check at `0x1400087C9`; NBL construction follows; increments `+0x2C8` at `0x140008841`; indicates at `0x14000885D`.
- In the WRITE path, state validation and the later count increment are not held under one common lock. A producer-admission race is a high-confidence static candidate, not a runtime reproduction.

## Return/Pause/Halt ordering

`MiniportReturnNetBufferLists` at `0x140003330` uses helper `0x1400034E4`. For a WRITE-associated NBL, the helper calls `IofCompleteRequest` at `0x1400035F8`, decrements `+0x2C8` at `0x140003602`, signals the zero event at `0x140003615` when appropriate, then calls `NdisFreeNetBufferList` at `0x14000361D`.

`MiniportPause` at `0x140001300` sets Pausing, waits through `0x140001B04` for `+0x2C8` to reach zero, then sets Paused. The event can therefore be signaled before the Return helper's final `NdisFreeNetBufferList` call. A possible callback-tail overlap is a static ordering concern; a pool use-after-free has not been proven.

The destructor at `0x14000159C` calls `NdisFreeNetBufferListPool` through thunk `0x14000416A`. Halt at `0x1400012A0` can invoke the destructor when it drops the final Adapter reference. The Return helper has no visible `+0x10` Adapter reference of its own.

## Open issues

- Exact fifth argument / ReceiveFlags at both `NdisMIndicateReceiveNetBufferLists` call sites remains to be decoded from the stack setup.
- All callers of Producer A must be traced upward for caller-held locks or rundown.
- NDIS callback-entry/exit synchronization relative to Halt has not been established from a direct framework implementation trace.
- The exact source revision for this driver must be matched before source-level driver rebuilding.
