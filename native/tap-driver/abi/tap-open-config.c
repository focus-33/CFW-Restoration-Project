#include "tap-open-config.h"
#include <string.h>

void cfw_tap_build_dhcp_masq(CFW_TAP_DHCP_MASQ_REQUEST *out,
                            const uint8_t adapter_ipv4[4],
                            const uint8_t subnet_mask[4],
                            const uint8_t dhcp_server_ipv4[4])
{
    static const uint8_t lease_be[4] = { 0x00, 0x01, 0x51, 0x80 };
    if (out == NULL || adapter_ipv4 == NULL || subnet_mask == NULL ||
        dhcp_server_ipv4 == NULL) {
        return;
    }
    memcpy(out->adapter_ipv4, adapter_ipv4, 4);
    memcpy(out->subnet_mask, subnet_mask, 4);
    memcpy(out->dhcp_server_ipv4, dhcp_server_ipv4, 4);
    memcpy(out->lease_seconds_be, lease_be, 4);
}

size_t cfw_tap_build_dns_option(uint8_t *out, size_t capacity,
                                const uint8_t dns1[4],
                                const uint8_t dns2_or_null[4])
{
    const size_t required = dns2_or_null != NULL ? 10u : 6u;
    if (out == NULL || dns1 == NULL || capacity < required) {
        return 0;
    }
    out[0] = CFW_TAP_DHCP_OPTION_DNS;
    out[1] = dns2_or_null != NULL ? 8u : 4u;
    memcpy(out + 2, dns1, 4);
    if (dns2_or_null != NULL) {
        memcpy(out + 6, dns2_or_null, 4);
    }
    return required;
}

void cfw_tap_build_media_connected(uint8_t out[4])
{
    if (out == NULL) {
        return;
    }
    out[0] = 1;
    out[1] = 0;
    out[2] = 0;
    out[3] = 0;
}
