"""Rebuild a PyInstaller onefile EXE with an updated auto_synthesis_frida.js."""
import os, struct, sys, zlib

SRC = sys.argv[1]
DST = sys.argv[2]
SCRIPT = sys.argv[3]
TARGET = 'auto_synthesis_frida.js'
MAGIC = b'MEI\014\013\012\013\016'
COOKIE_SIZE = 88

data = open(SRC, 'rb').read()
cookie_pos = data.rfind(MAGIC)
assert cookie_pos > 0, 'cookie not found'
(magic, pkg_len, toc_rel, toc_len, pyver, pylibname) = struct.unpack(
    '!8sIIii64s', data[cookie_pos:cookie_pos + COOKIE_SIZE])
tail = len(data) - cookie_pos - COOKIE_SIZE
overlay_pos = len(data) - pkg_len - tail
print('overlayPos', overlay_pos, 'pkgLen', pkg_len, 'tocRel', toc_rel, 'tocLen', toc_len,
      'pyver', pyver, 'pylib', pylibname.rstrip(b'\0'))

entries = []
pos = overlay_pos + toc_rel
end = pos + toc_len
name_len = struct.calcsize('!iIIIBc')
while pos < end:
    es, = struct.unpack('!i', data[pos:pos + 4])
    ep, cs, us, cf, ct, nm = struct.unpack('!IIIBc%ds' % (es - name_len), data[pos + 4:pos + es])
    name = nm.decode('utf-8').rstrip('\0')
    entries.append([ep, cs, us, cf, ct, name, nm])
    pos += es
print('entries', len(entries))

new_script = open(SCRIPT, 'rb').read()
new_script_z = zlib.compress(new_script, 9)
print('new script', len(new_script), 'compressed', len(new_script_z))

out = bytearray(data[:overlay_pos])
new_toc = bytearray()
for ep, cs, us, cf, ct, name, nm in entries:
    raw = data[overlay_pos + ep:overlay_pos + ep + cs]
    if name == TARGET:
        raw = new_script_z
        cs = len(new_script_z)
        us = len(new_script)
        cf = 1
    new_ep = len(out)
    out.extend(raw)
    entry_size = name_len + len(nm)
    new_toc.extend(struct.pack('!iIIIBc%ds' % len(nm), entry_size, new_ep, cs, us, cf, ct, nm))

toc_rel_new = len(out)
out.extend(new_toc)
toc_len_new = len(new_toc)
pkg_len_new = len(out) + COOKIE_SIZE + tail
out.extend(struct.pack('!8sIIii64s', MAGIC, pkg_len_new, toc_rel_new, toc_len_new,
                       pyver, pylibname))
out.extend(data[cookie_pos + COOKIE_SIZE:])
open(DST, 'wb').write(out)
print('written', DST, len(out), 'tocRel', toc_rel_new, 'tocLen', toc_len_new)
