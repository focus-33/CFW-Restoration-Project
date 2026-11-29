# Electron runtime version evidence

## Selected runtime pin

`electron@22.3.24` is the current reconstructed runtime pin for CFW 0.20.39.

## Evidence chain

1. The CFW release changelog entry for 0.20.36 explicitly states that Electron was updated from `22.3.18` to `22.3.24`.
2. The CFW 0.20.39 changelog (released after 0.20.36) lists its application changes but does not record a subsequent Electron update.
3. Therefore, the best-supported release-lineage reconstruction for 0.20.39 is Electron `22.3.24`. This is not inferred from the CFW application version number.
4. Electron's official platform documentation states Electron 22 was the final major version supporting Windows 7/8/8.1; Electron 23 and later require Windows 10 or newer. This is consistent with CFW's target platform and release-era compatibility constraints.
5. CI installs exactly `electron@22.3.24` and checks that the downloaded executable reports `v22.3.24` before packaging.

## Confidence boundary

The pin is **release-history-confirmed / binary-not-yet-compared**. A direct version-resource or embedded runtime metadata extraction from the original 0.20.39 Windows x64 executable would provide stronger binary-level confirmation. The build must not silently float to a newer Electron version.

## References

- CFW changelog history: https://gist.github.com/gledos/8037a96c28f6cdea4e5823f05feca56b
- CFW 0.20.39 release mirror metadata: https://github.com/clashdownload/Clash_for_Windows/releases
- Electron Windows 7/8/8.1 compatibility statement: https://www.electronjs.org/blog/electron-22-0
