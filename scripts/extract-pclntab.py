#!/usr/bin/env python3
"""Extract function/package inventory from a Go 1.20+ amd64 PE via pclntab (no Go toolchain needed).
Usage: extract-pclntab.py <exe> <outdir> [suffix]"""
import struct, re, sys, collections
exe, outdir = sys.argv[1], sys.argv[2]
suf = sys.argv[3] if len(sys.argv) > 3 else 'original'
d = open(exe, 'rb').read()
def pkg(n):
    sl = n.rfind('/'); dot = n[sl+1:].find('.')
    return n if dot < 0 else n[:sl+1+dot]
for m in re.finditer(rb'\xf1\xff\xff\xff\x00\x00[\x01\x02\x04]\x08', d):
    p = m.start()
    nfunc, nfiles, ts, fnoff, cuoff, fileoff, pctab, pcln = struct.unpack_from('<8Q', d, p+8)
    if nfunc < 1000: continue
    names = set()
    for i in range(nfunc):
        _, fo = struct.unpack_from('<II', d, p+pcln+8*i)
        no = struct.unpack_from('<i', d, p+pcln+fo+4)[0]
        s = p+fnoff+no
        names.add(d[s:d.index(b'\0', s)].decode('utf8', 'replace'))
    files = set()
    for i in range(nfiles):
        o = struct.unpack_from('<I', d, p+cuoff+4*i)[0]
        s = p+fileoff+o
        try: files.add(d[s:d.index(b'\0', s)].decode())
        except ValueError: pass
    w = lambda n, v: open(f'{outdir}/{n}.{suf}.txt', 'w').write('\n'.join(sorted(v))+'\n')
    w('functions', names); w('packages', {pkg(n) for n in names}); w('files', files)
    print(f'{len(names)} functions, {len(files)} source files'); break
else:
    sys.exit('pclntab not found')
