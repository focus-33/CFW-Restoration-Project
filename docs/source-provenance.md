# Source provenance and licensing boundaries

## go-tun2socks

- Upstream: https://github.com/eycorsican/go-tun2socks
- Pinned release: `v1.16.11`, exact commit `0ced89adec90debc056b38fe9a0bf51f4ae5cc38`
- License: MIT
- `go.mod` declares Go 1.13 and the same `x/net` and `x/sys` dependency revisions found in the CFW executable's Go build metadata.
- The upstream Makefile sets `BUILD_TAGS=socks` and release linker flags `-s -w -X main.version=$(VERSION)`; CI follows those settings with `VERSION=v1.16.11`.
- The v1.16.11 `tun/tun_windows.go` implementation matches the recovered TAP adapter discovery and `OpenTunDevice` sequence, including DHCP masquerade, DHCP option 6, and media-status IOCTLs.

## tap-windows6

- Upstream: https://github.com/OpenVPN/tap-windows6
- Driver code is GPL-2.0; `tap-windows.h` is additionally MIT-licensed according to its source header.
- Only the IOCTL numeric ABI is reproduced in this workspace. The full driver source has not yet been copied or reconstructed.

## CFW application

The recovery work is based on the user's CFW 0.20.39 package and recovered bundles. The package metadata reports MIT, but this workspace does not claim that all embedded third-party modules, assets, or native binaries are covered by one license. Keep original notices with any source or asset copied from the package.
