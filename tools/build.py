#!/usr/bin/env python3
"""Rakit frontend HD Junior dari folder web/ menjadi file statis di server/public/.

Pemakaian:  python3 tools/build.py

Hasil (server/public/):
  index.html            kerangka halaman (tanpa script inline → CSP ketat)
  app.<hash>.js         seluruh JavaScript aplikasi
  app.<hash>.css        gaya tampilan
  logo.png, icon-192.png, icon-512.png, manifest.webmanifest, sw.js  (PWA)

Sumber (web/):
  app.css, shell.html, finance_sections.html
  handlers.js   interpreter aksi tanpa eval (pengganti onclick inline)
  course.js     akademik, navigasi, migrasi data lama
  finance.js    tampilan keuangan            (mesin hitung: server/shared/finance-core.js)
  api.js        login, sinkronisasi server, akun, AI
  features.js   tutup buku, persetujuan, notifikasi, konfirmasi bayar, tugas, sesi, privasi, sistem
  pwa.js, sw.js pemasangan aplikasi (PWA) & mode offline
"""
import base64, hashlib, json, math, re, struct, zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "web"
OUT = ROOT / "server" / "public"
JS_PARTS = ["handlers.js", "core:finance-core", "course.js", "finance.js", "api.js", "features.js", "forms.js", "export.js", "pwa.js"]
EVENTS = "click|change|input|keydown|submit"


def read(name):
    return (WEB / name).read_text(encoding="utf-8")


def no_inline_handlers(text):
    # onclick="…" → data-on-click="…" (dijalankan web/handlers.js, bukan sebagai script inline)
    return re.sub(r'\bon(' + EVENTS + r')="', r'data-on-\1="', text)


def scope_object(js):
    """let/const tingkat atas bukan properti window; handler mengaksesnya lewat objek ini."""
    lets = sorted(set(re.findall(r'^let\s+([A-Za-z_$][\w$]*)', js, re.M)))
    consts = sorted(set(re.findall(r'^const\s+([A-Za-z_$][\w$]*)', js, re.M)) - {"HANDLER_SCOPE", "HX", "HANDLER_EVENTS"})
    parts = [f"get {n}(){{return {n}}},set {n}(v){{{n}=v}}" for n in lets] + [f"get {n}(){{return {n}}}" for n in consts]
    return "const HANDLER_SCOPE = {" + ",".join(parts) + "};\n"


def solid_icon(size):
    """Ikon PWA cadangan (bintang kuning di latar navy) bila icon-*.png belum ada; ikon resmi HD Junior sudah disertakan."""
    navy, gold = (11, 45, 107), (255, 199, 0)
    cx = cy = size / 2
    R, r = size * 0.36, size * 0.15
    pts = [(cx + (R if i % 2 == 0 else r) * math.sin(math.pi * i / 5), cy - (R if i % 2 == 0 else r) * math.cos(math.pi * i / 5)) for i in range(10)]

    def inside(x, y):
        c = False
        for i in range(10):
            (x1, y1), (x2, y2) = pts[i], pts[(i + 1) % 10]
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
                c = not c
        return c
    raw = b"".join(b"\x00" + b"".join(bytes(gold if inside(x + .5, y + .5) else navy) for x in range(size)) for y in range(size))
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")


def build():
    OUT.mkdir(parents=True, exist_ok=True)
    for old in list(OUT.glob("app.*.js")) + list(OUT.glob("app.*.css")):
        old.unlink()
    body = ""
    for part in JS_PARTS:
        src = (ROOT / "server" / "shared" / "finance-core.js").read_text(encoding="utf-8") if part.startswith("core:") else read(part)
        body += f"\n/* ===== {part} ===== */\n" + no_inline_handlers(src) + "\n"
    js = ('/* HD Junior — Sistem Kursus & Keuangan */\nconst HD_LOGO = location.origin + "/logo.png";\n'
          + body + scope_object(body) + "\n// ---------- INIT ----------\nboot();\n")
    css = read("app.css")
    jh = hashlib.sha256(js.encode()).hexdigest()[:10]
    ch = hashlib.sha256(css.encode()).hexdigest()[:10]
    (OUT / f"app.{jh}.js").write_text(js, encoding="utf-8")
    (OUT / f"app.{ch}.css").write_text(css, encoding="utf-8")
    (OUT / "fonts").mkdir(exist_ok=True)
    (OUT / "fonts" / "PlusJakartaSans.woff").write_bytes((ROOT / "web" / "fonts" / "PlusJakartaSans.woff").read_bytes())
    (OUT / "logo.png").write_bytes(base64.b64decode(read("logo.datauri").strip().split(",", 1)[1]))
    for s in (192, 512):
        p = OUT / f"icon-{s}.png"
        if not p.exists():
            p.write_bytes(solid_icon(s))
    (OUT / "manifest.webmanifest").write_text(json.dumps({
        "name": "HD Junior — Kursus & Keuangan", "short_name": "HD Junior", "start_url": "/", "scope": "/", "display": "standalone",
        "background_color": "#FCFAF6", "theme_color": "#FCFAF6", "lang": "id",
        "icons": [{"src": "/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any maskable"},
                  {"src": "/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}]
    }, ensure_ascii=False, indent=2), encoding="utf-8")
    sw = read("sw.js").replace("__VERSION__", jh + ch).replace("__ASSETS__", json.dumps(["/", f"/app.{jh}.js", f"/app.{ch}.css", "/logo.png", "/fonts/PlusJakartaSans.woff", "/manifest.webmanifest", "/icon-192.png"]))
    (OUT / "sw.js").write_text(sw, encoding="utf-8")
    shell = no_inline_handlers(read("shell.html").replace("<!--FINANCE_SECTIONS-->", read("finance_sections.html")))
    html = f"""<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="theme-color" content="#FCFAF6">
<title>HD Junior — Sistem Kursus &amp; Keuangan</title>
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/icon-192.png">
<link rel="apple-touch-icon" href="/icon-192.png">
<link rel="preload" href="/fonts/PlusJakartaSans.woff" as="font" type="font/woff" crossorigin>
<link rel="stylesheet" href="/app.{ch}.css">
</head>
<body>
{shell}
<script src="/app.{jh}.js" defer></script>
</body>
</html>
"""
    (OUT / "index.html").write_text(html, encoding="utf-8")
    return OUT


if __name__ == "__main__":
    out = build()
    total = sum(f.stat().st_size for f in out.iterdir() if f.is_file())
    print(f"OK -> {out} ({total / 1024:.0f} KB, {len(list(out.iterdir()))} file)")
