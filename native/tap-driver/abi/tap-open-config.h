#ifndef CFW_TAP_OPEN_CONFIG_H
#define CFW_TAP_OPEN_CONFIG_H

/*
 * Reconstructed user-mode request layouts for CFW 0.20.39's OpenTunDevice.
 * Evidence: original go-tun2socks.exe + tap0901.sys, Addendum 12.
 * This is an ABI helper, NOT a replacement NDIS miniport implementation.
 */
#include <stddef.h>
#include <stdint.h>
#include "tap-windows-ioctl.h"

#define CFW_TAP_DHCP_LEASE_SECONDS 86400u
#define CFW_TAP_DHCP_OPTION_DNS 6u
#define CFW_TAP_DHCP_OPTION_DNS_MAX_SERVERS 2u

#pragma pack(push, 1)
typedef struct CFW_TAP_DHCP_MASQ_REQUEST {
    uint8_t adapter_ipv4[4];
    uint8_t subnet_mask[4];
    uint8_t dhcp_server_ipv4[4];
    /* The caller emits the lease as network-order bytes: 00 01 51 80. */
    uint8_t lease_seconds_be[4];
} CFW_TAP_DHCP_MASQ_REQUEST;

/* RFC 2132 option header followed by one or two IPv4 DNS addresses. */
typedef struct CFW_TAP_DHCP_DNS_OPTION {
    uint8_t option_code;
    uint8_t payload_length;
    uint8_t dns_ipv4[CFW_TAP_DHCP_OPTION_DNS_MAX_SERVERS][4];
} CFW_TAP_DHCP_DNS_OPTION;
#pragma pack(pop)

#if defined(__cplusplus)
static_assert(sizeof(CFW_TAP_DHCP_MASQ_REQUEST) == 16, "DHCP MASQ request ABI");
static_assert(offsetof(CFW_TAP_DHCP_MASQ_REQUEST, lease_seconds_be) == 12, "lease offset");
static_assert(sizeof(CFW_TAP_DHCP_DNS_OPTION) == 10, "DNS option maximum ABI");
#else
typedef char cfw_check_masq_size[(sizeof(CFW_TAP_DHCP_MASQ_REQUEST) == 16) ? 1 : -1];
typedef char cfw_check_lease_offset[(offsetof(CFW_TAP_DHCP_MASQ_REQUEST, lease_seconds_be) == 12) ? 1 : -1];
typedef char cfw_check_dns_option_size[(sizeof(CFW_TAP_DHCP_DNS_OPTION) == 10) ? 1 : -1];
#endif

/*
 * Fill the exact 16-byte request observed at Go VA 0x51149C.
 * IPv4 arguments are four network-order bytes, as returned by net.IP.To4().
 */
void cfw_tap_build_dhcp_masq(CFW_TAP_DHCP_MASQ_REQUEST *out,
                            const uint8_t adapter_ipv4[4],
                            const uint8_t subnet_mask[4],
                            const uint8_t dhcp_server_ipv4[4]);

/*
 * Build DHCP option 6 as 06 04 <DNS1> or 06 08 <DNS1> <DNS2>.
 * Returns 6 or 10 on success, 0 for invalid arguments.
 */
size_t cfw_tap_build_dns_option(uint8_t *out, size_t capacity,
                                const uint8_t dns1[4],
                                const uint8_t dns2_or_null[4]);

/* The media-status IOCTL input is a little-endian DWORD with value 1. */
void cfw_tap_build_media_connected(uint8_t out[4]);

#endif
