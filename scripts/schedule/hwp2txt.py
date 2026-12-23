import sys, os, zlib, struct, zipfile, io
import olefile  # pip install olefile
# 사용: python -X utf8 scripts/schedule/hwp2txt.py <공문 폴더> <텍스트 출력 폴더>
# check_notices.py가 hwp_text()를 가져다 씀

def hwp_text(data):
    ole = olefile.OleFileIO(io.BytesIO(data))
    hdr = ole.openstream('FileHeader').read()
    compressed = bool(hdr[36] & 1)
    secs = sorted([e for e in ole.listdir() if e[0] == 'BodyText'], key=lambda e: int(e[1][7:]))
    out = []
    for e in secs:
        raw = ole.openstream(e).read()
        if compressed:
            raw = zlib.decompress(raw, -15)
        i = 0
        while i + 4 <= len(raw):
            h = struct.unpack_from('<I', raw, i)[0]
            tag, size = h & 0x3FF, (h >> 20) & 0xFFF
            i += 4
            if size == 0xFFF:
                size = struct.unpack_from('<I', raw, i)[0]; i += 4
            if tag == 67:  # PARA_TEXT
                buf = raw[i:i+size]
                s, j = [], 0
                while j + 2 <= len(buf):
                    c = struct.unpack_from('<H', buf, j)[0]
                    if c < 32:
                        if c in (10, 13): s.append('\n'); j += 2
                        elif c == 9: s.append('\t'); j += 16
                        elif c in (0,24,25,26,27,28,29,30,31): j += 2
                        else: j += 16
                    else:
                        s.append(chr(c)); j += 2
                out.append(''.join(s).rstrip())
            i += size
    return '\n'.join(x for x in out if x.strip())

def main():
  src, dst = sys.argv[1], sys.argv[2]
  os.makedirs(dst, exist_ok=True)
  for name in sorted(os.listdir(src)):
    p = os.path.join(src, name)
    items = []
    if name.lower().endswith('.zip'):
        with zipfile.ZipFile(p) as z:
            for zi in z.infolist():
                n = zi.filename
                try: n = n.encode('cp437').decode('cp949')
                except Exception: pass
                items.append((name + '__' + os.path.basename(n), z.read(zi)))
    else:
        items.append((name, open(p, 'rb').read()))
    for n, d in items:
        try:
            t = hwp_text(d) if d[:8] == b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1' else '[not OLE HWP: %r]' % d[:8]
        except Exception as ex:
            t = '[error: %s]' % ex
        with open(os.path.join(dst, n + '.txt'), 'w', encoding='utf-8') as f:
            f.write(t)
        print(n, len(t))


if __name__ == '__main__':
    main()
