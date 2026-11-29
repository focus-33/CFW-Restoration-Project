#include "tap-windows-ioctl.h"

/* Compile-time checks against the IOCTL constants recovered from the binaries. */
typedef char check_get_mtu[(CFW_TAP_WIN_IOCTL_GET_MTU == 0x0022000C) ? 1 : -1];
typedef char check_set_media[(CFW_TAP_WIN_IOCTL_SET_MEDIA_STATUS == 0x00220018) ? 1 : -1];
typedef char check_dhcp_masq[(CFW_TAP_WIN_IOCTL_CONFIG_DHCP_MASQ == 0x0022001C) ? 1 : -1];
typedef char check_dhcp_option[(CFW_TAP_WIN_IOCTL_CONFIG_DHCP_SET_OPT == 0x00220024) ? 1 : -1];
typedef char check_config_tun[(CFW_TAP_WIN_IOCTL_CONFIG_TUN == 0x00220028) ? 1 : -1];

int cfw_tap_ioctl_abi_compile_check(void)
{
    return (int)(CFW_TAP_WIN_IOCTL_GET_MTU +
                 CFW_TAP_WIN_IOCTL_SET_MEDIA_STATUS +
                 CFW_TAP_WIN_IOCTL_CONFIG_DHCP_MASQ +
                 CFW_TAP_WIN_IOCTL_CONFIG_DHCP_SET_OPT +
                 CFW_TAP_WIN_IOCTL_CONFIG_TUN);
}
