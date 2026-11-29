#ifndef CFW_TAP_WINDOWS_IOCTL_H
#define CFW_TAP_WINDOWS_IOCTL_H

/*
 * TAP-Windows IOCTL ABI used by the packaged CFW 0.20.39 tun2socks client.
 * Numeric definitions follow OpenVPN tap-windows6/src/tap-windows.h.
 * This header intentionally defines only the IOCTL interface, not the driver.
 */
#if defined(_WIN32)
#include <winioctl.h>
#else
/* Portable definitions used only by the host-side ABI unit tests. */
#define FILE_DEVICE_UNKNOWN 0x00000022u
#define METHOD_BUFFERED 0u
#define FILE_ANY_ACCESS 0u
#define CTL_CODE(DeviceType, Function, Method, Access) \
    (((DeviceType) << 16) | ((Access) << 14) | ((Function) << 2) | (Method))
#endif

#define CFW_TAP_WIN_CONTROL_CODE(request, method) \
    CTL_CODE(FILE_DEVICE_UNKNOWN, (request), (method), FILE_ANY_ACCESS)

#define CFW_TAP_WIN_IOCTL_GET_MTU \
    CFW_TAP_WIN_CONTROL_CODE(3, METHOD_BUFFERED)
#define CFW_TAP_WIN_IOCTL_SET_MEDIA_STATUS \
    CFW_TAP_WIN_CONTROL_CODE(6, METHOD_BUFFERED)
#define CFW_TAP_WIN_IOCTL_CONFIG_DHCP_MASQ \
    CFW_TAP_WIN_CONTROL_CODE(7, METHOD_BUFFERED)
#define CFW_TAP_WIN_IOCTL_CONFIG_DHCP_SET_OPT \
    CFW_TAP_WIN_CONTROL_CODE(9, METHOD_BUFFERED)
#define CFW_TAP_WIN_IOCTL_CONFIG_TUN \
    CFW_TAP_WIN_CONTROL_CODE(10, METHOD_BUFFERED)

#endif /* CFW_TAP_WINDOWS_IOCTL_H */
