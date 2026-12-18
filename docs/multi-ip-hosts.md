# Multi-IP hosts compatibility for the original CFW 0.20.39 Premium core

This feature keeps the original Premium executable unchanged. CFW translates only list-valued `hosts` entries at the boundary where it supplies configuration to the core.

Example user configuration:

```yaml
hosts:
  dns.google:
    - 8.8.8.8
    - 8.8.4.4
  legacy.example: 192.0.2.10
```

For the core-facing configuration, CFW removes only the list-valued `dns.google` entry and adds `+.dns.google` to `fallback-filter.domain`. The original scalar entry for `legacy.example` remains unchanged. The matching DNS query is therefore eligible for the user's already-configured fallback resolver; CFW does not configure or modify that resolver.

The IP values in the list are validated as IP literals but are not installed as Premium hosts records. They declare which domains CFW must route to fallback; the actual multi-address DNS answers must already be provided by the fallback resolver (in this setup, dnscrypt-proxy).

At initial startup, CFW writes a separate `config.cfw-multi-ip.yaml`. In local mode, the original core receives this file through its `-f` argument. In privileged Service Mode, CFW temporarily stages the generated content as `config.yaml`, starts the service core using its normal working directory, and restores the original user-authored `config.yaml` after the core's controller API becomes available. A backup is retained during this short startup window and automatically recovered on the next launch if the application exits unexpectedly.

When a profile is applied through the controller API, CFW performs the same transformation on the API payload while retaining the unmodified profile object in the UI state.

If no list-valued hosts entries exist, the original startup and profile-application paths remain unchanged. Invalid list values fail validation rather than being silently discarded. Scalar hosts entries continue to use the original Premium parser.

The feature does not alter dnscrypt-proxy, the Premium executable, proxy protocols, or other DNS settings. The build-time patcher requires all seven Renderer integration points to match exactly once; otherwise packaging fails rather than silently producing an incomplete build.
