#include <stdio.h>
#include <string.h>
#include "../tap-open-config.h"

#define CHECK(expr) do { if (!(expr)) { \
    fprintf(stderr, "FAIL %s:%d: %s\n", __FILE__, __LINE__, #expr); \
    return 1; } } while (0)

int main(void)
{
    const uint8_t ip[4] = { 10, 255, 0, 2 };
    const uint8_t mask[4] = { 255, 255, 255, 0 };
    const uint8_t gw[4] = { 10, 255, 0, 1 };
    const uint8_t dns1[4] = { 8, 8, 8, 8 };
    const uint8_t dns2[4] = { 8, 8, 4, 4 };
    const uint8_t lease[4] = { 0, 1, 0x51, 0x80 };
    CFW_TAP_DHCP_MASQ_REQUEST masq;
    uint8_t option[10] = { 0 };
    uint8_t media[4] = { 0 };

    cfw_tap_build_dhcp_masq(&masq, ip, mask, gw);
    CHECK(memcmp(masq.adapter_ipv4, ip, 4) == 0);
    CHECK(memcmp(masq.subnet_mask, mask, 4) == 0);
    CHECK(memcmp(masq.dhcp_server_ipv4, gw, 4) == 0);
    CHECK(memcmp(masq.lease_seconds_be, lease, 4) == 0);

    CHECK(cfw_tap_build_dns_option(option, sizeof(option), dns1, NULL) == 6);
    CHECK(option[0] == 6 && option[1] == 4);
    CHECK(memcmp(option + 2, dns1, 4) == 0);
    CHECK(cfw_tap_build_dns_option(option, sizeof(option), dns1, dns2) == 10);
    CHECK(option[0] == 6 && option[1] == 8);
    CHECK(memcmp(option + 2, dns1, 4) == 0);
    CHECK(memcmp(option + 6, dns2, 4) == 0);
    CHECK(cfw_tap_build_dns_option(option, 9, dns1, dns2) == 0);

    cfw_tap_build_media_connected(media);
    CHECK(media[0] == 1 && media[1] == 0 && media[2] == 0 && media[3] == 0);
    puts("TAP OpenTunDevice ABI tests passed");
    return 0;
}
