#!/usr/bin/env python3
"""Rakit HD Junior (Course + Finance) menjadi satu file HTML siap pakai.

Pemakaian:  python3 tools/build.py
Hasil:      HD_JUNIOR.html  (di root repo)

Sumber ada di folder src/:
  app.css               gaya tampilan (Course + modul keuangan yang di-scope ke #finRoot)
  shell.html            kerangka halaman (login, sidebar, modal)
  finance_sections.html tampilan halaman-halaman keuangan
  course.js             logika akademik, login, navigasi, penyimpanan, migrasi
  finance.js            logika keuangan (waterfall, fee, profit sharing, laporan)
  logo.datauri          logo HD Junior (base64)
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src"


def read(name: str) -> str:
    return (SRC / name).read_text(encoding="utf-8")


def build() -> Path:
    logo = read("logo.datauri").strip()
    shell = read("shell.html").replace("<!--FINANCE_SECTIONS-->", read("finance_sections.html"))
    html = f"""<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>HD Junior — Sistem Kursus &amp; Keuangan</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet">
<style>
{read("app.css")}
</style>
</head>
<body>
{shell}
<script>
/* HD Junior — Sistem Kursus & Keuangan (gabungan HD Junior Course + HD Junior Finance) */
const HD_LOGO = "{logo}";
{read("course.js")}
{read("finance.js")}

// ---------- INIT ----------
DB = loadDB();
document.querySelectorAll(".logo-img").forEach(i=>i.src=HD_LOGO);
financeInit();
renderRoleGrid();
persist();
</script>
</body>
</html>
"""
    out = ROOT / "HD_JUNIOR.html"
    out.write_text(html, encoding="utf-8")
    return out


if __name__ == "__main__":
    p = build()
    print(f"OK -> {p} ({p.stat().st_size/1024:.0f} KB)")
