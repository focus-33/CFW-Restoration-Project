# TAP-Windows NDIS miniport source recovery

The packaged CFW binary is a TAP-Windows6 NDIS miniport. Public source lineage:

- https://github.com/OpenVPN/tap-windows6
- https://build.openvpn.net/downloads/releases/tap-windows-9.23.2.zip

The binary's version resource is 9.23.2, while its INF DriverVer is 9.23.1.601. Do not assume that the current `master` branch or a later 9.24/9.26/9.27 release is source-equivalent.

The upstream build documentation lists Python 2.7 and Microsoft Windows Driver Kit / EWDK as prerequisites; the driver build is performed by `buildtap.py`. Driver signing is a separate release requirement. A GitHub-hosted build can compile an unsigned test build only after the exact source revision and WDK toolchain are pinned.

At present this directory contains only the IOCTL ABI header and compile-time checks. It does not contain a fabricated or placeholder `.sys` implementation.


## Recovered user-mode IOCTL request source

`abi/tap-open-config.h` and `abi/tap-open-config.c` encode the three request buffers observed in CFW 0.20.39 `tun.OpenTunDevice`:

- DHCP masquerade: 16 bytes (`IPv4`, mask, gateway, lease bytes `00 01 51 80`).
- DHCP option 6: 6 bytes for one DNS address or 10 bytes for two.
- Media connected: little-endian DWORD `1`.

`abi/tests/abi_test.c` checks the serialized bytes. These files reconstruct the **user-mode ABI contract only**. They are not a reconstructed `tap0901.sys` implementation and must not be used as a substitute miniport driver.
