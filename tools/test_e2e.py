#!/usr/bin/env python3
"""Uji end-to-end HD Junior v2 (server + database + browser).

Butuh: PostgreSQL lokal (lihat TEST_DB di bawah), Node 22, Chrome + Playwright (Python).
Menjalankan server dengan SMTP & Claude API palsu (tools/fakes.py), lalu menguji:
setup admin, login email, CRUD, sinkronisasi, PIN siswa/ortu, undangan tutor via email,
hak akses per peran, CSRF/Origin, penguncian akun, audit append-only, fitur AI, impor data lama.

Pemakaian: python3 tools/test_e2e.py
"""
import glob, json, os, re, subprocess, sys, tempfile, time, base64, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
PSQL = os.environ.get("TEST_PSQL", "psql -h /tmp -p 55432 -U postgres -v ON_ERROR_STOP=1 -q")
PORT, SMTP, AIP = 3399, 2525, 3499
BASE = f"http://127.0.0.1:{PORT}"
OUT = Path(tempfile.mkdtemp(prefix="hdjunior_e2e_"))
ENV = {
    **os.environ,
    "DATABASE_URL": "postgres://hdjunior_app:apppw@127.0.0.1:55432/hdjunior_test",
    "MIGRATION_DATABASE_URL": "postgres://hdjunior_owner:ownerpw@127.0.0.1:55432/hdjunior_test",
    "PORT": str(PORT), "COOKIE_SECURE": "false", "TRUST_PROXY": "false",
    "SETUP_TOKEN": "setup-test-token-123", "PUBLIC_URL": BASE, "DB_DRIVER": "builtin",
    "SMTP_HOST": "127.0.0.1", "SMTP_PORT": str(SMTP), "SMTP_USER": "hdjunior@test.local", "SMTP_PASS": "x",
    "UPLOAD_DIR": str(OUT / "uploads"), "SCHEDULER": "false",
    "ANTHROPIC_API_KEY": "test-key", "ANTHROPIC_BASE_URL": f"http://127.0.0.1:{AIP}", "AI_DAILY_LIMIT": "50",
    "N8N_WEBHOOK_URL": "http://127.0.0.1:3498/webhook/hd-event", "N8N_WEBHOOK_SECRET": "rahasia-uji",
}
# Penerima webhook tiruan (pengganti n8n).
import threading, http.server, hmac, hashlib
HOOKS = []
class _Hook(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        body = self.rfile.read(int(self.headers.get("content-length", 0)))
        HOOKS.append({"event": self.headers.get("x-hd-event"), "sig": self.headers.get("x-hd-signature"), "raw": body, "json": json.loads(body)})
        self.send_response(200); self.end_headers(); self.wfile.write(b"ok")
    def log_message(self, *a): pass
threading.Thread(target=http.server.ThreadingHTTPServer(("127.0.0.1", 3498), _Hook).serve_forever, daemon=True).start()
ADMIN = ("admin@hdjunior.id", "RahasiaKuat2026")
errors, passed = [], [0]

def check(cond, msg):
    if not cond:
        raise AssertionError(msg)
    passed[0] += 1
    print("  ✓", msg)

def psql(sql, db="hdjunior_test"):
    return subprocess.run(f'{PSQL} -d {db} -At -c "{sql}"', shell=True, capture_output=True, text=True)

def http(method, path, body=None, cookie=None, headers=None):
    req = urllib.request.Request(BASE + path, method=method, data=json.dumps(body).encode() if body is not None else None)
    if body is not None: req.add_header("Content-Type", "application/json")
    if cookie: req.add_header("Cookie", cookie)
    for k, v in (headers or {}).items(): req.add_header(k, v)
    try:
        with urllib.request.urlopen(req) as r: raw, st, hd = r.read(), r.status, r.headers
    except urllib.error.HTTPError as e:
        raw, st, hd = e.read(), e.code, e.headers
    try: data = json.loads(raw or b"{}")
    except ValueError: data = {"_raw": raw}
    return st, data, hd

def latest_otp():
    time.sleep(0.4)
    files = sorted(glob.glob(str(OUT / "mail" / "*.eml")))
    for f in reversed(files):
        m = re.search(r"Subject: Kode masuk HD Junior: (\d{6})", open(f).read())
        if m: return m.group(1)
    raise AssertionError("email kode 2FA tidak ditemukan")

def login_cookie(email, pw):
    s, b, h = http("POST", "/api/auth/login", {"email": email, "password": pw})
    assert s == 200, b
    if b.get("otp"):
        s, b2, h = http("POST", "/api/auth/otp", {"challenge": b["challenge"], "code": latest_otp(), "remember": False})
        assert s == 200, b2
    c = h.get("Set-Cookie").split(";")[0]
    me = http("GET", "/api/auth/me", cookie=c)[1]["me"]
    return c, me["csrf"]

def sync(cookie, csrf, changes):
    return http("POST", "/api/sync", {"changes": changes}, cookie=cookie, headers={"X-CSRF-Token": csrf})

def accept_invite(email, password):
    files = sorted(glob.glob(str(OUT / "mail" / "*.eml")))
    raw = [open(f).read() for f in files if email in open(f).read()][-1]
    b64 = re.findall(r"Content-Transfer-Encoding: base64\n\n([A-Za-z0-9+/=\n]+?)\n--", raw)[0]
    token = re.search(r"#(?:undangan|reset)=([A-Za-z0-9_-]+)", base64.b64decode(b64.replace("\n", "")).decode()).group(1)
    s, b, _ = http("POST", "/api/auth/reset", {"token": token, "password": password})
    assert s == 200, b

def browser_staff_login(pg, email, pw):
    pg.goto(BASE); pg.wait_for_selector("#li_email")
    pg.fill("#li_email", email); pg.fill("#li_pw", pw); pg.click("#li_btn")
    pg.wait_for_selector("#app:visible, #otp_code", timeout=10000)
    if pg.is_visible("#otp_code"):
        pg.fill("#otp_code", latest_otp()); pg.click("#otp_btn")
    pg.wait_for_selector("#app", state="visible")

def last_mail_link():
    files = sorted(glob.glob(str(OUT / "mail" / "*.eml")))
    raw = open(files[-1]).read()
    parts = re.findall(r"Content-Transfer-Encoding: base64\n\n([A-Za-z0-9+/=\n]+?)\n--", raw)
    text = base64.b64decode(parts[0].replace("\n", "")).decode()
    return re.search(r"(http\S+#(?:undangan|reset)=[A-Za-z0-9_-]+)", text).group(1), raw

def wait_synced(pg, timeout=8.0):
    # CSP aplikasi melarang eval, jadi polling memakai evaluate biasa.
    end = time.time() + timeout
    while time.time() < end:
        if pg.evaluate("() => !hasUnsyncedChanges()"): return
        pg.wait_for_timeout(100)
    raise AssertionError("sinkronisasi tidak selesai")

def main():
    subprocess.run("su postgres -c \"/usr/lib/postgresql/16/bin/pg_ctl -D /tmp/pgdata/d -o '-p 55432 -k /tmp' -l /tmp/pgdata/log start\" >/dev/null 2>&1", shell=True)
    time.sleep(1)
    psql("DROP SCHEMA IF EXISTS hdjunior CASCADE")
    subprocess.run("rm -rf " + str(OUT / "uploads"), shell=True)
    subprocess.run(["python3", str(ROOT / "tools" / "build.py")], check=True, capture_output=True)
    fakes = subprocess.Popen(["python3", str(ROOT / "tools" / "fakes.py"), str(SMTP), str(AIP), str(OUT)])
    srv = subprocess.Popen(["node", "src/server.js"], cwd=ROOT / "server", env=ENV, stdout=open(OUT / "server.log", "w"), stderr=subprocess.STDOUT)
    try:
        for _ in range(50):
            try:
                if http("GET", "/api/health")[0] == 200: break
            except Exception: pass
            time.sleep(0.2)
        run()
    finally:
        srv.terminate(); fakes.terminate()
    log = (OUT / "server.log").read_text()
    if "[api]" in log:
        print("\nLOG SERVER:\n" + log); errors.append("ada error di log server")
    if errors:
        print("\nERROR:"); [print("  ", e) for e in errors]; sys.exit(1)
    print(f"\nSEMUA {passed[0]} TES LULUS. Artefak: {OUT}")

def run():
    print("1. Keamanan dasar API")
    s, b, h = http("GET", "/api/data")
    check(s == 401, "tanpa login → 401")
    check("default-src 'self'" in h.get("Content-Security-Policy", "") and h.get("X-Frame-Options") == "DENY", "header keamanan (CSP, X-Frame-Options) terpasang")
    check(http("POST", "/api/setup", {"token": "salah", "email": "x@y.id", "password": "AbcdefghiJ1"})[0] == 403, "setup dengan kode salah ditolak")
    check(http("POST", "/api/setup", {"token": "setup-test-token-123", "email": "a@b.id", "password": "pendek1"})[0] == 400, "password lemah ditolak")

    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome")
        ctx = browser.new_context(viewport={"width": 1366, "height": 900}, locale="id-ID", timezone_id="Asia/Jakarta")
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        page.on("console", lambda m: m.type == "error" and "401" not in m.text and "403" not in m.text and "423" not in m.text and "429" not in m.text and errors.append(f"console: {m.text}"))
        page.on("dialog", lambda d: d.accept())

        def go(pid, wait=150):
            page.evaluate(f"go('{pid}')"); page.wait_for_timeout(wait)
        def modal_click(text):
            page.locator("#modalBox button", has_text=text).first.click(); page.wait_for_timeout(150)
        def synced(pg=None):
            wait_synced(pg or page)

        print("2. Setup admin pertama lewat browser")
        page.goto(BASE); page.wait_for_selector("#su_token")
        page.fill("#su_token", "setup-test-token-123"); page.fill("#su_email", ADMIN[0])
        page.fill("#su_pw", ADMIN[1]); page.fill("#su_pw2", ADMIN[1]); page.click("#su_btn")
        page.wait_for_selector("#otp_code"); page.fill("#otp_code", latest_otp()); page.click("#otp_btn")
        page.wait_for_selector("#app", state="visible")
        check(page.evaluate("ME.role") == "pimpinan", "pimpinan pertama dibuat, masuk dengan verifikasi 2 langkah (kode email)")
        check(page.evaluate("document.querySelectorAll('script:not([src])').length") == 0, "tidak ada script inline di halaman")
        check(http("POST", "/api/setup", {"token": "setup-test-token-123", "email": "lain@b.id", "password": "RahasiaKuat2027"})[0] == 409, "setup kedua ditolak")
        for m in page.evaluate("menuItems().map(m=>m.id)"):
            go(m, 250)
        check(not errors, "semua menu manajemen terbuka tanpa error " + str(errors))

        print("3. Data akademik tersimpan di server")
        go("kelas")
        page.evaluate("formLevel()"); page.fill("#f_lvl", "Kids A"); modal_click("Simpan")
        page.evaluate("formTutor()"); page.fill("#f_nama", "Mr Budi"); page.fill("#f_fee", "60000"); page.fill("#f_email", "budi@tutor.id"); modal_click("Simpan")
        page.wait_for_selector("#modalBox:has-text('Undangan terkirim')", timeout=8000)
        check(True, "tutor + akun email dibuat, undangan terkirim")
        modal_click("OK")
        budi = page.evaluate("DB.tutor.find(t=>t.nama==='Mr Budi').id")
        go("kelas")
        page.evaluate("formKelas()"); page.fill("#f_nama", "Kids A Sore"); page.select_option("#f_tutor", budi)
        page.click("#dayChips [data-day='Senin']"); page.fill("#f_jm", "15:30"); page.fill("#f_js", "17:00"); modal_click("Simpan")
        page.evaluate("formKelas()"); page.fill("#f_nama", "Teens B"); page.select_option("#f_tutor", "teacher_hanny"); modal_click("Simpan")
        k1 = page.evaluate("DB.kelas.find(k=>k.nama==='Kids A Sore').id"); k2 = page.evaluate("DB.kelas.find(k=>k.nama==='Teens B').id")
        go("siswa")
        page.evaluate("formSiswa()"); page.fill("#f_nama", "Dewi Anggraini"); page.select_option("#f_kelas", k1)
        page.fill("#f_ortu", "Ibu Sari"); page.fill("#f_hp", "6281200000001"); page.fill("#f_emailortu", "sari@ortu.id"); modal_click("Simpan")
        page.wait_for_selector("#modalBox:has-text('PIN Baru')", timeout=8000)
        pins = page.inner_text("#modalBox")
        pin_siswa = re.search(r"PIN Siswa:\s*(\d{6})", pins).group(1); pin_ortu = re.search(r"PIN Orang Tua:\s*(\d{6})", pins).group(1)
        check(True, f"siswa baru langsung dibuatkan PIN 6 digit")
        modal_click("Selesai")
        page.evaluate("formSiswa()"); page.fill("#f_nama", "Eko Prasetyo"); page.select_option("#f_kelas", k2); modal_click("Simpan")
        page.wait_for_selector("#modalBox:has-text('PIN Baru')"); modal_click("Selesai")
        synced()
        dewi = page.evaluate("DB.siswa.find(s=>s.nama==='Dewi Anggraini')")
        check(psql(f"SELECT count(*) FROM hdjunior.records WHERE collection='siswa' AND deleted_at IS NULL").stdout.strip() == "2", "2 siswa tersimpan di database")
        check(psql("SELECT count(*) FROM hdjunior.records WHERE data::text ~ 'pinSiswa|pinOrtu'").stdout.strip() == "0", "PIN tidak tersimpan di data record")
        check(psql("SELECT pin_siswa_hash LIKE 'scrypt$%' FROM hdjunior.student_credentials LIMIT 1").stdout.strip() == "t", "PIN disimpan sebagai hash scrypt")
        check("pinSiswa" not in json.dumps(page.evaluate("DB.siswa")), "PIN tidak pernah dikirim ke browser")

        print("4. Keuangan")
        go("tagihan")
        page.evaluate(f"formBayarSpp('{dewi['id']}', bulanIni)"); modal_click("Simpan"); synced()
        check(psql("SELECT count(*) FROM hdjunior.records WHERE collection='payments'").stdout.strip() == "1", "pembayaran SPP tersimpan di database")
        go("tagihan")
        eko_id = page.evaluate("DB.siswa.find(s=>s.nama==='Eko Prasetyo').id")
        page.evaluate(f"formPengingat('{eko_id}', bulanIni)")
        page.click("#modalBox button:has-text('Tulis ulang dengan AI')"); page.wait_for_timeout(600)
        check("draf pesan dari AI" in page.input_value("#pg_text"), "AI membuat draf pengingat SPP")
        page.evaluate("closeModal()")
        page.evaluate(f"formPengingat('{dewi['id']}', previousMonths(bulanIni,0))")
        page.evaluate("closeModal()")
        # Tombol "lihat" di kartu ringkasan dashboard → rincian data yang dituju
        go("dashboard")
        check(page.locator("#pageContent .stat .stat-link").count() == 4, "4 tombol lihat di dashboard manajemen")
        for i, pid in enumerate(["siswa", "kelas", "pemasukan", "tagihan"]):
            go("dashboard"); page.locator("#pageContent .stat .stat-link").nth(i).click(); page.wait_for_timeout(200)
            if pid == "pemasukan":  # Kas Masuk: rincian dulu (jenis, periode, nominal), lalu ke daftar Pemasukan
                check("Rincian Kas Masuk" in page.inner_text("#modalBox"), "lihat Kas Masuk membuka rincian jenis/periode/nominal")
                page.click("#modalBox .btn-primary"); page.wait_for_timeout(200)
            check(page.evaluate("currentPage") == pid, f"lihat #{i+1} membuka {pid}")
            if pid == "siswa": check(page.eval_on_selector("#stSiswa", "e=>e.value") == "Aktif", "Data Siswa tersaring Aktif")
            if pid == "pemasukan": check(page.is_visible("#paymentFilterNote"), "Pemasukan tersaring bulan ini")
        check(page.evaluate("tagihanFilter") == "Belum", "Tagihan SPP tersaring Belum Lunas")
        page.evaluate("tagihanFilter=''")
        go("pemasukan"); check(not page.is_visible("#paymentFilterNote"), "saringan pemasukan hilang bila dibuka dari menu")
        go("pengeluaran")
        page.select_option("#eCategory", "Operasional"); page.fill("#eAmount", "40000"); page.fill("#eDesc", "ATK"); page.click("#expenseSaveBtn"); synced()
        go("fee")
        check("Mr Budi" in page.inner_text("#teachingRows"), "fee mengajar Mr Budi dihitung dari kelasnya")
        go("lapkeu"); page.click("#finRoot button:has-text('Analisis AI')"); page.wait_for_timeout(800)
        check("Kas aman" in page.inner_text("#aiFinanceOut"), "analisis keuangan AI tampil")
        go("asisten"); page.evaluate("aiAsk('Siapa saja siswanya?')"); page.wait_for_timeout(1000)
        check("Dewi Anggraini" in page.inner_text("#aiLog"), "asisten AI menjawab dari data database")
        ctx_mail = sorted(glob.glob(str(OUT / "mail" / "*.eml")))
        page.evaluate(f"kirimEmailOrtu('{dewi['id']}','Uji','Halo dari HD Junior','x')"); page.wait_for_timeout(600)
        check(len(glob.glob(str(OUT / "mail" / "*.eml"))) == len(ctx_mail) + 1, "email ke orang tua terkirim via SMTP")

        print("5. Simpan & muat ulang (data dari server)")
        page.reload(); page.wait_for_selector("#app", state="visible")
        check(page.evaluate("DB.siswa.length") == 2 and page.evaluate("DB.fin.payments.length") == 1, "data utuh setelah reload")

        print("6. Undangan tutor via email → tutor login")
        link, raw = last_mail_link() if False else (None, None)
        mails = sorted(glob.glob(str(OUT / "mail" / "*.eml")))
        inv = [m for m in mails if "budi@tutor.id" in open(m).read()][0]
        rawtxt = open(inv).read()
        b64 = re.findall(r"Content-Transfer-Encoding: base64\n\n([A-Za-z0-9+/=\n]+?)\n--", rawtxt)[0]
        link = re.search(r"(http\S+#undangan=[A-Za-z0-9_-]+)", base64.b64decode(b64.replace("\n", "")).decode()).group(1)
        t2 = browser.new_context(locale="id-ID", timezone_id="Asia/Jakarta"); tp = t2.new_page()
        tp.on("pageerror", lambda e: errors.append(f"tutor pageerror: {e}"))
        tp.goto(link); tp.wait_for_selector("#rp_pw")
        tp.fill("#rp_pw", "Pengajar2026x"); tp.fill("#rp_pw2", "Pengajar2026x"); tp.click("#rp_btn"); tp.wait_for_selector("#li_email")
        tp.fill("#li_pw", "Pengajar2026x"); tp.click("#li_btn"); tp.wait_for_selector("#app", state="visible")
        check(not tp.is_visible("#otp_code"), "tutor tidak memerlukan 2FA")
        check(tp.evaluate("ME.role") == "tutor", "tutor membuat password dari email undangan lalu login")
        check(tp.evaluate("DB.siswa.map(s=>s.nama)") == ["Dewi Anggraini"], "tutor hanya melihat siswa kelasnya")
        check(tp.evaluate("DB.fin.payments.length") == 0 and tp.evaluate("DB.pendaftar.length") == 0, "tutor tidak melihat pembayaran & pendaftar")
        check("hp" not in tp.evaluate("DB.siswa[0]") and "spp" not in tp.evaluate("DB.siswa[0]"), "tutor tidak melihat no. HP & SPP siswa")
        for m in tp.evaluate("menuItems().map(m=>m.id)"):
            tp.evaluate(f"go('{m}')"); tp.wait_for_timeout(150)
        tp.evaluate("formPresensi(SESSION.refId)"); tp.locator("#modalBox button", has_text="Simpan Presensi").click(); wait_synced(tp)
        check(psql("SELECT count(*) FROM hdjunior.records WHERE collection='presensi'").stdout.strip() == "1", "tutor menyimpan presensi")
        tp.evaluate("formNilai(SESSION.refId)")
        for k in ["speaking", "listening", "reading", "writing", "grammar", "vocab"]: tp.fill(f"#f_{k}", "82")
        tp.click("#modalBox button:has-text('Tulis dengan AI')"); tp.wait_for_timeout(700)
        check("Grammar" in tp.input_value("#f_cat"), "AI menulis catatan rapor untuk tutor")
        tp.locator("#modalBox button", has_text="Simpan").last.click(); wait_synced(tp)
        check(psql("SELECT count(*) FROM hdjunior.records WHERE collection='nilai'").stdout.strip() == "1", "tutor menyimpan nilai")
        # Upaya terlarang lewat API langsung
        r = tp.evaluate("""async()=>{ try{ await api('POST','/api/sync',{changes:[{op:'put',collection:'payments',id:'X1',data:{id:'X1',type:'SPP',amount:1,date:'2026-01-01',month:'2026-01'},baseVersion:0}]}); return 'lolos'; }catch(e){ return e.status; } }""")
        check(r == 403, "tutor tidak bisa menulis data keuangan (403)")
        r = tp.evaluate(f"""async()=>{{ try{{ await api('POST','/api/sync',{{changes:[{{op:'put',collection:'nilai',id:'N9',data:{{id:'N9',siswaId:'{eko_id}',kelasId:'{k2}',speaking:1,listening:1,reading:1,writing:1,grammar:1,vocab:1}},baseVersion:0}}]}}); return 'lolos'; }}catch(e){{ return e.status; }} }}""")
        check(r == 403, "tutor tidak bisa mengisi nilai kelas lain (403)")
        r = tp.evaluate("""async()=>{ try{ await api('GET','/api/users'); return 'lolos'; }catch(e){ return e.status; } }""")
        check(r == 403, "tutor tidak bisa melihat daftar akun (403)")
        t2.close()

        print("7. Siswa & orang tua (NIS + PIN)")
        nis = dewi["nis"]
        for role, pin in [("siswa", pin_siswa), ("ortu", pin_ortu)]:
            c3 = browser.new_context(locale="id-ID", timezone_id="Asia/Jakarta"); sp = c3.new_page()
            sp.on("pageerror", lambda e: errors.append(f"{role} pageerror: {e}"))
            sp.goto(BASE); sp.wait_for_selector("#authBox .login-alt")
            sp.click(f"#authBox .login-alt button:has-text('{'Siswa' if role=='siswa' else 'Orang Tua'}')")
            sp.fill("#li_nis", nis); sp.fill("#li_pin", pin); sp.click("#li_btn"); sp.wait_for_selector("#app", state="visible")
            check(sp.evaluate("DB.siswa.length") == 1 and sp.evaluate("DB.siswa[0].nama") == "Dewi Anggraini", f"{role} hanya menerima data anak sendiri")
            for m in sp.evaluate("menuItems().map(m=>m.id)"):
                sp.evaluate(f"go('{m}')"); sp.wait_for_timeout(150)
            if role == "ortu":
                sp.evaluate("go('keuangan')"); sp.wait_for_timeout(200)
                check("Lunas" in sp.inner_text("#pageContent"), "orang tua melihat SPP lunas")
            r = sp.evaluate("""async()=>{ try{ await api('POST','/api/sync',{changes:[{op:'delete',collection:'siswa',id:DB.siswa[0].id,baseVersion:1}]}); return 'lolos'; }catch(e){ return e.status; } }""")
            check(r == 403, f"{role} tidak bisa mengubah data (403)")
            c3.close()

        print("8. Keamanan sesi, CSRF, penguncian")
        c, csrf = login_cookie(*ADMIN)
        check(http("POST", "/api/sync", {"changes": []}, cookie=c)[0] == 403, "POST tanpa token CSRF ditolak")
        check(http("POST", "/api/sync", {"changes": []}, cookie=c, headers={"X-CSRF-Token": csrf, "Origin": "https://evil.example"})[0] == 403, "POST dari origin lain ditolak")
        check(http("POST", "/api/sync", {"changes": []}, cookie=c, headers={"X-CSRF-Token": csrf})[0] == 200, "POST dengan token CSRF diterima")
        http("POST", "/api/users", {"email": "kunci@hdjunior.id", "name": "Uji Kunci", "role": "akademik"}, cookie=c, headers={"X-CSRF-Token": csrf})
        accept_invite("kunci@hdjunior.id", "KataSandi2026x")
        st = [http("POST", "/api/auth/login", {"email": "kunci@hdjunior.id", "password": "salah-salah-1"})[0] for _ in range(9)]
        check(423 in st, f"akun dikunci setelah 8x salah password ({st})")
        check(http("POST", "/api/auth/login", {"email": "kunci@hdjunior.id", "password": "KataSandi2026x"})[0] in (423, 429), "password benar pun ditolak selama terkunci")
        csp = http("GET", "/")[2].get("Content-Security-Policy", "")
        check("script-src 'self'" in csp and "unsafe-inline" not in csp.split("script-src")[1].split(";")[0], "CSP ketat: script tanpa unsafe-inline")
        r2 = subprocess.run("PGPASSWORD=apppw psql -h 127.0.0.1 -p 55432 -U hdjunior_app -d hdjunior_test -Atc \"UPDATE hdjunior.audit_log SET action='x'\"", shell=True, capture_output=True, text=True)
        check("permission denied" in r2.stderr, "role aplikasi tidak bisa mengubah jejak audit")
        r3 = subprocess.run("PGPASSWORD=apppw psql -h 127.0.0.1 -p 55432 -U hdjunior_app -d hdjunior_test -Atc \"DROP TABLE hdjunior.records\"", shell=True, capture_output=True, text=True)
        check("must be owner" in r3.stderr or "permission denied" in r3.stderr, "role aplikasi tidak bisa DROP tabel")
        check(int(psql("SELECT count(*) FROM hdjunior.audit_log WHERE action='login_failed'").stdout.strip()) >= 8, "login gagal tercatat di audit")
        go("audit", 600)
        check("Login gagal" in page.inner_text("#pageContent"), "halaman Jejak Aktivitas menampilkan log")

        print("9. Konflik edit bersamaan")
        c4 = browser.new_context(locale="id-ID", timezone_id="Asia/Jakarta"); p2 = c4.new_page()
        browser_staff_login(p2, *ADMIN)
        page.evaluate(f"getSiswa('{dewi['id']}').ortu='Ibu Sari A'; persist()"); synced()
        p2.evaluate(f"getSiswa('{dewi['id']}').ortu='Ibu Sari B'; persist()"); p2.wait_for_timeout(1500)
        check(p2.evaluate(f"getSiswa('{dewi['id']}').ortu") == "Ibu Sari A", "edit bentrok terdeteksi: data tidak tertimpa diam-diam")
        c4.close()

        print("10. Gabungkan backup HD Junior Finance lama")
        legacy = {"teachers": [{"id": "teacher_x1", "name": "Ms Rina", "type": "regular", "fee": 60000, "active": True}],
                  "students": [{"id": "st1", "name": "Alya Putri", "className": "Senin-Rabu A", "teacherId": "teacher_x1", "fee": 185000, "active": True}],
                  "payments": [{"id": "p1", "type": "SPP", "studentId": "st1", "month": "2026-10", "amount": 185000, "date": "2026-10-05", "method": "Transfer"}],
                  "expenses": [], "settings": {"spp": 185000}}
        f = OUT / "fin.json"; f.write_text(json.dumps(legacy))
        go("pengaturan"); page.locator("input[type=file]").nth(1).set_input_files(str(f)); page.wait_for_timeout(500); synced()
        check(psql("SELECT count(*) FROM hdjunior.records WHERE collection='siswa' AND data->>'nama'='Alya Putri'").stdout.strip() == "1", "backup Finance lama masuk ke database")
        page.evaluate("closeModal()")

        print("11. Lupa password via email")
        n0 = len(glob.glob(str(OUT / "mail" / "*.eml")))
        s, b, _ = http("POST", "/api/auth/forgot", {"email": "tidakada@x.id"}); s2, b2, _ = http("POST", "/api/auth/forgot", {"email": ADMIN[0]})
        check(s == s2 == 200 and b["message"] == b2["message"], "jawaban sama untuk email terdaftar/tidak (tidak bocor)")
        time.sleep(0.6)
        check(len(glob.glob(str(OUT / "mail" / "*.eml"))) == n0 + 1, "email reset hanya dikirim ke akun terdaftar")


        print("12. Transaksi: batalkan (void), larangan hapus")
        go("tagihan")
        pay = page.evaluate("DB.fin.payments.find(p=>p.type==='SPP' && !p.void)")
        go("pemasukan")
        page.evaluate(f"deletePayment('{pay['id']}')"); page.fill("#void_reason", "salah input uji"); modal_click("Batalkan Transaksi"); synced()
        check(psql(f"SELECT data->'void'->>'reason' FROM hdjunior.records WHERE collection='payments' AND id='{pay['id']}'").stdout.strip() == "salah input uji", "transaksi dibatalkan dengan alasan (tidak hilang)")
        go("tagihan")
        check("Belum" in page.inner_text("#pageContent"), "SPP kembali belum lunas setelah transaksi dibatalkan")
        c, csrf = login_cookie(*ADMIN)
        st, b, _ = sync(c, csrf, [{"op": "delete", "collection": "payments", "id": pay["id"], "baseVersion": page.evaluate(f"SYNC.versions['payments:{pay['id']}']")}])
        check(st == 400 and b.get("code") == "NO_DELETE", "menghapus transaksi keuangan ditolak server")

        print("13. Tutup buku")
        prev = page.evaluate("previousMonths(bulanIni,1)")
        st, b, _ = http("POST", "/api/finance/close", {"bulan": prev}, cookie=c, headers={"X-CSRF-Token": csrf})
        check(st == 200, f"pimpinan menutup buku {prev}")
        st, b, _ = sync(c, csrf, [{"op": "put", "collection": "payments", "id": "PX1", "baseVersion": 0, "data": {"id": "PX1", "type": "SPP", "studentId": dewi["id"], "month": prev, "amount": 1000, "date": prev + "-15", "method": "Tunai"}}])
        check(st == 423, "transaksi di bulan yang ditutup ditolak (423)")
        check(http("POST", "/api/finance/reopen", {"bulan": prev, "alasan": "x"}, cookie=c, headers={"X-CSRF-Token": csrf})[0] == 400, "buka buku tanpa alasan ditolak")
        check(http("POST", "/api/finance/reopen", {"bulan": prev, "alasan": "koreksi uji otomatis"}, cookie=c, headers={"X-CSRF-Token": csrf})[0] == 200, "buka buku dengan alasan berhasil")
        go("tutupbuku", 400)
        check("Tutup buku" in page.inner_text("#pageContent"), "halaman Tutup Buku tampil")

        print("14. Peran keuangan, akademik, pimpinan kedua & persetujuan")
        for email, role in [("keu@hdjunior.id", "keuangan"), ("akad@hdjunior.id", "akademik"), ("bos2@hdjunior.id", "pimpinan")]:
            st, b, _ = http("POST", "/api/users", {"email": email, "name": role.title(), "role": role}, cookie=c, headers={"X-CSRF-Token": csrf})
            check(st == 200 and b.get("emailed"), f"akun {role} dibuat & undangan dikirim")
            accept_invite(email, "KataSandi2026x")
        ck, kcsrf = login_cookie("keu@hdjunior.id", "KataSandi2026x")
        d = http("GET", "/api/data", cookie=ck)[1]
        check(d["me"]["role"] == "keuangan" and "finance" in d["me"]["perms"] and "academic" not in d["me"]["perms"], "keuangan: hak akses keuangan tanpa akademik")
        st, _, _ = sync(ck, kcsrf, [{"op": "put", "collection": "siswa", "id": dewi["id"], "baseVersion": d["versions"][f"siswa:{dewi['id']}"], "data": {**[x for x in d["data"]["siswa"] if x["id"] == dewi["id"]][0], "nama": "Diubah"}}])
        check(st == 403, "keuangan tidak bisa mengubah data siswa")
        st, _, _ = sync(ck, kcsrf, [{"op": "put", "collection": "expenses", "id": "EK1", "baseVersion": 0, "data": {"id": "EK1", "date": page.evaluate("iso(today)"), "period": page.evaluate("bulanIni"), "category": "Operasional", "amount": 15000, "desc": "Air"}}])
        check(st == 200, "keuangan bisa mencatat pengeluaran")
        st, _, _ = http("POST", "/api/finance/close", {"bulan": prev}, cookie=ck, headers={"X-CSRF-Token": kcsrf})
        check(st == 403, "keuangan tidak bisa tutup buku (khusus pimpinan)")
        ca, acsrf = login_cookie("akad@hdjunior.id", "KataSandi2026x")
        da = http("GET", "/api/data", cookie=ca)[1]
        check(len(da["data"]["expenses"]) == 0, "admin akademik tidak menerima data pengeluaran/profit")
        st, _, _ = sync(ca, acsrf, [{"op": "put", "collection": "expenses", "id": "EA1", "baseVersion": 0, "data": {"id": "EA1", "date": "2026-11-01", "period": "2026-11", "category": "Operasional", "amount": 1, "desc": "x"}}])
        check(st == 403, "admin akademik tidak bisa mencatat pengeluaran")
        st, _, _ = sync(ca, acsrf, [{"op": "put", "collection": "payments", "id": "PA1", "baseVersion": 0, "data": {"id": "PA1", "type": "SPP", "studentId": eko_id, "month": page.evaluate("bulanIni"), "amount": 185000, "date": page.evaluate("iso(today)"), "method": "Tunai"}}])
        check(st == 200, "admin akademik bisa mencatat pembayaran SPP")
        st, _, _ = sync(ca, acsrf, [{"op": "put", "collection": "payments", "id": "PA2", "baseVersion": 0, "data": {"id": "PA2", "type": "Pemasukan Lainnya", "amount": 5, "date": page.evaluate("iso(today)"), "method": "Tunai", "title": "x"}}])
        check(st == 403, "admin akademik tidak bisa mencatat saldo operasional")
        check(http("GET", "/api/users", cookie=ca)[0] == 403, "admin akademik tidak bisa kelola akun")
        # Persetujuan pembayaran founder (maker–checker)
        mf = {"id": "EM1", "date": page.evaluate("iso(today)"), "period": page.evaluate("bulanIni"), "category": "Management Fee", "recipientId": "teacher_hanny", "amount": 1000, "desc": "uji"}
        st, b, _ = sync(c, csrf, [{"op": "put", "collection": "expenses", "id": "EM1", "baseVersion": 0, "data": mf}])
        apr = json.loads(psql("SELECT data->'approval' FROM hdjunior.records WHERE collection='expenses' AND id='EM1'").stdout.strip())
        check(apr["status"] == "pending", "pembayaran founder menunggu persetujuan (ada pimpinan lain)")
        check(http("POST", "/api/approvals/expense/EM1", {"approve": True}, cookie=c, headers={"X-CSRF-Token": csrf})[0] == 403, "pencatat tidak bisa menyetujui sendiri")
        cb, bcsrf = login_cookie("bos2@hdjunior.id", "KataSandi2026x")
        check(http("POST", "/api/approvals/expense/EM1", {"approve": True}, cookie=cb, headers={"X-CSRF-Token": bcsrf})[0] == 200, "pimpinan kedua menyetujui")
        check(json.loads(psql("SELECT data->'approval' FROM hdjunior.records WHERE collection='expenses' AND id='EM1'").stdout.strip())["status"] == "approved", "status persetujuan tersimpan")
        # Browser: login sebagai keuangan → menu sesuai peran
        c5 = browser.new_context(locale="id-ID", timezone_id="Asia/Jakarta"); kp = c5.new_page()
        kp.on("pageerror", lambda e: errors.append(f"keuangan pageerror: {e}"))
        browser_staff_login(kp, "keu@hdjunior.id", "KataSandi2026x")
        ids = kp.evaluate("menuItems().map(m=>m.id)")
        check("profit" in ids and "siswa" not in ids and "akun" not in ids, "menu keuangan sesuai peran")
        for m in ids: kp.evaluate(f"go('{m}')"); kp.wait_for_timeout(200)
        check(not errors, "semua menu keuangan terbuka tanpa error")
        c5.close()

        print("15. Konfirmasi bayar dari orang tua + unggah bukti")
        png = OUT / "bukti.png"
        png.write_bytes(base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="))
        c6 = browser.new_context(locale="id-ID", timezone_id="Asia/Jakarta"); op = c6.new_page()
        op.on("pageerror", lambda e: errors.append(f"ortu2 pageerror: {e}"))
        op.goto(BASE); op.wait_for_selector("#authBox .login-alt"); op.click("#authBox .login-alt button:has-text('Orang Tua')")
        op.fill("#li_nis", dewi["nis"]); op.fill("#li_pin", pin_ortu); op.click("#li_btn"); op.wait_for_selector("#app", state="visible")
        op.evaluate("go('konfirmasi')"); op.wait_for_timeout(200)
        op.set_input_files("#kf_file", str(png)); op.fill("#kf_jml", "185000"); op.click("#kf_btn"); op.wait_for_timeout(1200)
        check(psql("SELECT count(*) FROM hdjunior.records WHERE collection='konfirmasi'").stdout.strip() == "1", "orang tua mengirim konfirmasi + bukti")
        check(psql("SELECT count(*) FROM hdjunior.files WHERE purpose='bukti_bayar'").stdout.strip() == "1", "file bukti tersimpan (tercatat di tabel files)")
        fid = psql("SELECT id FROM hdjunior.files LIMIT 1").stdout.strip()
        check(http("GET", f"/api/files/{fid}", cookie=ca)[0] == 200, "staf berwenang bisa membuka bukti")
        check(http("GET", f"/api/files/{fid}")[0] == 401, "bukti tidak bisa dibuka tanpa login")
        bad = OUT / "bad.png"; bad.write_bytes(b"<script>alert(1)</script>")
        r = op.evaluate("""async()=>{ try{ await api('POST','/api/files',{purpose:'bukti_bayar',name:'x.png',mime:'image/png',dataBase64:btoa('<script>alert(1)</script>')}); return 'lolos'; }catch(e){ return e.status; } }""")
        check(r == 415, "file palsu (bukan gambar) ditolak")
        c6.close()
        page.reload(); page.wait_for_selector("#app", state="visible"); go("konfirmasi", 300)
        kid = page.evaluate("DB.konfirmasi[0].id")
        page.evaluate(f"setujuiKonfirmasi('{kid}')"); page.wait_for_timeout(800); synced()
        check(psql("SELECT count(*) FROM hdjunior.records WHERE collection='payments' AND data->>'konfirmasiId' IS NOT NULL").stdout.strip() == "1", "konfirmasi disetujui → pembayaran SPP tercatat")

        print("16. Tugas: siswa mengumpulkan, tutor menilai")
        t3 = browser.new_context(locale="id-ID", timezone_id="Asia/Jakarta"); tp = t3.new_page()
        tp.on("pageerror", lambda e: errors.append(f"tutor2 pageerror: {e}"))
        tp.goto(BASE); tp.wait_for_selector("#li_email"); tp.fill("#li_email", "budi@tutor.id"); tp.fill("#li_pw", "Pengajar2026x")
        time.sleep(1)
        tp.click("#li_btn"); tp.wait_for_selector("#app", state="visible", timeout=15000)
        tp.evaluate("formTugas(SESSION.refId)"); tp.fill("#f_judul", "Daily Routine"); tp.fill("#f_desk", "Tulis 5 kalimat"); tp.locator("#modalBox button", has_text="Terbitkan").click(); wait_synced(tp)
        sp = browser.new_context(locale="id-ID", timezone_id="Asia/Jakarta").new_page()
        sp.on("pageerror", lambda e: errors.append(f"siswa2 pageerror: {e}"))
        sp.goto(BASE); sp.wait_for_selector("#authBox .login-alt"); sp.click("#authBox .login-alt button:has-text('Siswa')")
        sp.fill("#li_nis", dewi["nis"]); sp.fill("#li_pin", pin_siswa); sp.click("#li_btn"); sp.wait_for_selector("#app", state="visible")
        sp.evaluate("go('tugas')"); sp.wait_for_timeout(200)
        tid = sp.evaluate("DB.tugas[0].id")
        sp.evaluate(f"formKumpulTugas('{tid}')"); sp.fill("#pk_jwb", "I wake up at 5."); sp.click("#pk_btn"); sp.wait_for_timeout(800)
        check(psql("SELECT count(*) FROM hdjunior.records WHERE collection='pengumpulan'").stdout.strip() == "1", "siswa mengumpulkan tugas")
        tp.evaluate("reloadData()"); tp.wait_for_timeout(600)
        tp.evaluate(f"formNilaiTugas('{tid}')")
        pkid = tp.evaluate("DB.pengumpulan[0].id")
        tp.fill(f"#nt_{pkid}", "88"); tp.fill(f"#nk_{pkid}", "Bagus!"); tp.locator("#modalBox button", has_text="Simpan Nilai").click(); wait_synced(tp)
        check(psql("SELECT data->>'nilai' FROM hdjunior.records WHERE collection='pengumpulan'").stdout.strip() == "88", "tutor menilai tugas")
        r = sp.evaluate(f"""async()=>{{ await reloadData(); const p=DB.pengumpulan[0]; p.jawaban='ubah'; try{{ await api('POST','/api/sync',{{changes:[{{op:'put',collection:'pengumpulan',id:p.id,data:p,baseVersion:SYNC.versions['pengumpulan:'+p.id]}}]}}); return 'lolos'; }}catch(e){{ return e.status; }} }}""")
        check(r == 403, "siswa tidak bisa mengubah tugas yang sudah dinilai")

        print("17. Jadwal sesi, kelas pengganti, notifikasi alpa")
        n0 = len(glob.glob(str(OUT / "mail" / "*.eml")))
        page.evaluate("DB.notif.enabled=true; DB.notif.kanal=['email']; persist()"); synced()
        tp.evaluate("go('sesi')"); tp.wait_for_timeout(300)
        check("Rekap Sesi" in tp.inner_text("#pageContent"), "halaman Jadwal Sesi tampil untuk tutor")
        tp.evaluate("formPresensi(SESSION.refId, null, previousMonths(bulanIni,0)+'-02', 'Pengganti')")
        tp.select_option(f"#absenRows select[data-sid='{dewi['id']}']", "A")
        tp.locator("#modalBox button", has_text="Simpan Presensi").click(); wait_synced(tp)
        check(psql("SELECT count(*) FROM hdjunior.records WHERE collection='presensi' AND data->>'jenis'='Pengganti'").stdout.strip() == "1", "kelas pengganti tercatat")
        time.sleep(3)
        check(psql("SELECT count(*) FROM hdjunior.notifications WHERE kind='alpa'").stdout.strip() == "1", "notifikasi alpa ke orang tua diantrikan")
        check(len(glob.glob(str(OUT / "mail" / "*.eml"))) > n0, "email ketidakhadiran terkirim")
        t3.close()

        print("18. Kesehatan sistem, uji layanan, galat browser")
        go("sistem", 800)
        try: page.locator("#pageContent", has_text="Backup Terakhir").wait_for(timeout=8000)
        except Exception: pass
        txt = page.inner_text("#pageContent")
        check("backup terakhir" in txt.lower(), "halaman Kesehatan Sistem tampil")
        check(http("POST", "/api/admin/test-email", {}, cookie=c, headers={"X-CSRF-Token": csrf})[0] == 200, "kirim email uji berhasil")
        check(http("POST", "/api/admin/test-ai", {}, cookie=c, headers={"X-CSRF-Token": csrf})[0] == 200, "tes AI berhasil")
        http("POST", "/api/client-error", {"message": "uji galat browser", "page": "x"})
        check("uji galat browser" in json.dumps(http("GET", "/api/admin/system", cookie=c)[1]["errors"]), "galat browser tercatat di server")
        subprocess.run(["node", "src/cli.js", "backup-status", "ok", "uji 1 MB"], cwd=ROOT / "server", env=ENV, capture_output=True)
        check(http("GET", "/api/admin/system", cookie=c)[1]["backup"]["ok"] is True, "status backup tercatat dari skrip backup")

        print("19. Privasi data (UU PDP)")
        check(http("GET", f"/api/privacy/export/{dewi['id']}", cookie=c)[0] == 200, "pimpinan bisa ekspor data siswa")
        check(http("GET", f"/api/privacy/export/{dewi['id']}", cookie=ca)[0] == 403, "admin akademik tidak bisa ekspor data pribadi")
        st, b, _ = http("POST", f"/api/privacy/anonymize/{eko_id}", {"alasan": "uji anonim"}, cookie=c, headers={"X-CSRF-Token": csrf})
        check(st == 400, "siswa aktif tidak bisa dianonimkan")
        page.evaluate(f"getSiswa('{eko_id}').status='Berhenti'; getSiswa('{eko_id}').berhentiSpp=bulanIni; persist()"); synced()
        st, b, _ = http("POST", f"/api/privacy/anonymize/{eko_id}", {"alasan": "permintaan orang tua (uji)"}, cookie=c, headers={"X-CSRF-Token": csrf})
        check(st == 200 and psql(f"SELECT data->>'nama' FROM hdjunior.records WHERE collection='siswa' AND id='{eko_id}'").stdout.strip().startswith("Siswa Anonim"), "siswa nonaktif dianonimkan")
        check(psql(f"SELECT count(*) FROM hdjunior.student_credentials WHERE siswa_id='{eko_id}'").stdout.strip() == "0", "PIN siswa anonim dihapus")
        go("privasi", 600)
        check("Masa Simpan" in page.inner_text("#pageContent"), "halaman Privasi Data tampil")

        print("20. PWA & arsip")
        check(http("GET", "/manifest.webmanifest")[0] == 200 and http("GET", "/sw.js")[0] == 200, "manifest & service worker tersedia")
        old = json.dumps({"id": "POLD", "kelasId": k1, "tanggal": "2024-01-08", "records": {}})
        subprocess.run(PSQL.split() + ["-d", "hdjunior_test", "-c", f"INSERT INTO hdjunior.records(collection,id,data) VALUES ('presensi','POLD','{old}')"], capture_output=True)
        d1 = http("GET", "/api/data", cookie=c)[1]; d2 = http("GET", "/api/data?arsip=1", cookie=c)[1]
        check(not any(p["id"] == "POLD" for p in d1["data"]["presensi"]) and any(p["id"] == "POLD" for p in d2["data"]["presensi"]), "data > 12 bulan hanya dimuat saat minta arsip")
        check(not errors, "tidak ada error JavaScript di semua alur baru " + str(errors[:3]))

        print("21. Integritas data, format form, riwayat, ekspor (v2.3)")
        d = http("GET", "/api/data", cookie=c)[1]; V = d["versions"]
        st, b, _ = sync(c, csrf, [{"op": "put", "collection": "siswa", "id": "SNIS1", "baseVersion": 0, "data": {"id": "SNIS1", "nama": "Uji Otomatis", "nis": "", "status": "Aktif", "spp": 185000, "hp": "0812 3456 7890", "kelasId": k1}}])
        pd = (b.get("patched") or {}).get("siswa:SNIS1", {})
        check(st == 200 and re.match(r"^HDJ-\d+$", pd.get("nis", "")), f"NIS kosong dibuat otomatis oleh server ({pd.get('nis')})")
        check(pd.get("hp") == "6281234567890", "nomor WA 0812… disimpan sebagai 62812…")
        st, b, _ = sync(c, csrf, [{"op": "put", "collection": "siswa", "id": "SNIS2", "baseVersion": 0, "data": {"id": "SNIS2", "nama": "Kembar", "nis": pd.get("nis", "X").lower(), "status": "Aktif", "spp": 1}}])
        check(st == 409 and b.get("code") == "NIS_TAKEN", "NIS kembar ditolak server")
        st, b, _ = sync(c, csrf, [{"op": "put", "collection": "siswa", "id": "SNIS3", "baseVersion": 0, "data": {"id": "SNIS3", "nama": "WA salah", "status": "Aktif", "spp": 1, "hp": "12345"}}])
        check(st == 400, "nomor WA tidak valid ditolak")
        st, b, _ = sync(c, csrf, [{"op": "delete", "collection": "kelas", "id": k1, "baseVersion": V[f"kelas:{k1}"]}])
        check(st == 409 and b.get("code") == "IN_USE", "kelas yang masih punya siswa tidak bisa dihapus")
        st, b, _ = sync(c, csrf, [{"op": "put", "collection": "kelas", "id": "KX9", "baseVersion": 0, "data": {"id": "KX9", "nama": "Hantu", "tutorId": "TIDAKADA"}}])
        check(st == 400, "kelas dengan tutor yang tidak ada ditolak")
        bln = page.evaluate("bulanIni"); tg = page.evaluate("iso(today)")
        st, b, _ = sync(c, csrf, [{"op": "put", "collection": "payments", "id": f"PK{i}", "baseVersion": 0, "data": {"id": f"PK{i}", "type": "SPP", "studentId": "SNIS1", "month": bln, "amount": 1000, "date": tg, "method": "Tunai"}} for i in (1, 2)])
        r1, r2 = b["patched"]["payments:PK1"]["receiptNo"], b["patched"]["payments:PK2"]["receiptNo"]
        check(re.match(r"^KW-\d{4}-\d{4}$", r1) and int(r2[-4:]) == int(r1[-4:]) + 1, f"nomor kuitansi urut dari server ({r1}, {r2})")
        V = http("GET", "/api/data", cookie=c)[1]["versions"]
        pk1 = json.loads(psql("SELECT data FROM hdjunior.records WHERE collection='payments' AND id='PK1'").stdout.strip())
        st, _, _ = sync(ca, acsrf, [{"op": "put", "collection": "payments", "id": "PK1", "baseVersion": V["payments:PK1"], "data": {**pk1, "amount": 999999}}])
        check(st == 403, "admin akademik tidak bisa mengubah nominal transaksi")
        st, _, _ = sync(c, csrf, [{"op": "put", "collection": "payments", "id": "PK1", "baseVersion": V["payments:PK1"], "data": {**pk1, "amount": 2000}}])
        check(st == 200, "pimpinan bisa mengoreksi nominal (tercatat di riwayat)")
        h = http("GET", "/api/history/payments/PK1", cookie=c)[1]["rows"]
        check(any((x.get("detail") or {}).get("diubah", {}).get("amount") == ["1000", "2000"] for x in h), "riwayat mencatat nominal lama → baru")
        V = http("GET", "/api/data", cookie=c)[1]["versions"]; pk1 = json.loads(psql("SELECT data FROM hdjunior.records WHERE collection='payments' AND id='PK1'").stdout.strip())
        st, _, _ = sync(c, csrf, [{"op": "put", "collection": "payments", "id": "PK1", "baseVersion": V["payments:PK1"], "data": {**pk1, "void": {"reason": "uji void", "by": "x", "at": tg}}}])
        V = http("GET", "/api/data", cookie=c)[1]["versions"]
        st, b, _ = sync(c, csrf, [{"op": "put", "collection": "payments", "id": "PK1", "baseVersion": V["payments:PK1"], "data": pk1}])
        check(st == 400 and b.get("code") == "VOID_FINAL", "transaksi yang dibatalkan tidak bisa dipulihkan (pimpinan pun)")
        check(http("GET", "/api/history/payments/PK1", cookie=ca)[0] == 200 and http("GET", "/api/history/expenses/EK1", cookie=ca)[0] == 403, "riwayat mengikuti hak akses peran")
        # Diskon 100% (beasiswa): tagihan 0, bukan SPP standar.
        V = http("GET", "/api/data", cookie=c)[1]["versions"]; sx = json.loads(psql("SELECT data FROM hdjunior.records WHERE collection='siswa' AND id='SNIS1'").stdout.strip())
        st, _, _ = sync(c, csrf, [{"op": "put", "collection": "siswa", "id": "SNIS1", "baseVersion": V["siswa:SNIS1"], "data": {**sx, "diskon": 185000, "ketDiskon": "beasiswa"}}])
        rep = http("GET", f"/api/finance/report?bulan={bln}", cookie=c)[1]
        row = [x for x in rep["report"]["perSiswa"] if x["id"] == "SNIS1"]
        check(st == 200 and row and row[0]["tagihan"] == 0, "siswa beasiswa penuh (diskon 100%): tagihan Rp 0")
        # Browser: format form, bayar di muka, bentrok jadwal, ekspor Excel
        page.evaluate("reloadData()"); page.wait_for_timeout(600)
        go("siswa", 300); page.evaluate("formSiswa()"); page.wait_for_selector("#f_spp")
        page.fill("#f_spp", "250000")
        check("Rp 250.000" in page.inner_text("#modalBox"), "kolom uang menampilkan format Rp 250.000")
        check(page.locator("label.req").count() >= 2, "kolom wajib diberi tanda *")
        page.evaluate("closeModal()")
        eko = page.evaluate(f"DB.siswa.find(s=>s.id==='{dewi['id']}')")
        nxt = page.evaluate("nextMonthOf(bulanIni)")
        page.evaluate(f"go('tagihan'); formBayarSpp('{eko['id']}', nextMonthOf(bulanIni))")
        page.select_option("#f_nbulan", "3"); page.wait_for_timeout(100)
        jml = int(page.input_value("#f_jml")); page.click("#modalBox .btn-primary"); synced()
        n3 = page.evaluate(f"DB.fin.payments.filter(p=>p.studentId==='{eko['id']}' && p.month>='{nxt}' && !p.void).length")
        check(jml > 0 and n3 == 3, f"bayar di muka 3 bulan tercatat sebagai 3 pembayaran ({n3})")
        page.evaluate(f"formBayarSpp('{eko['id']}', '{nxt}')"); page.fill("#f_jml", "100000"); page.click("#modalBox .btn-primary")
        check("Melebihi tagihan" in page.inner_text("#f_alok"), "SPP yang sudah lunas: muncul peringatan lebih bayar")
        page.evaluate("closeModal()")
        kel = page.evaluate(f"getKelas('{k1}')")
        page.evaluate("go('kelas'); formKelas()"); page.fill("#f_nama", "Kelas Bentrok")
        page.select_option("#f_tutor", kel["tutorId"])
        for dname in kel["hari"]: page.click(f"#dayChips .chip[data-day='{dname}']")
        jm = page.evaluate(f"parseJam(getKelas('{k1}'))")
        if jm[0]:
            page.fill("#f_jm", jm[0]); page.fill("#f_js", jm[1]); page.click("#modalBox .btn-primary")
            check("Bentrok" in page.inner_text("#modalBox"), "tutor yang sama di jam yang sama: peringatan bentrok jadwal")
        page.evaluate("closeModal()")
        go("siswa", 300)
        with page.expect_download() as dl: page.evaluate("eksporSiswa()")
        xp = OUT / "siswa.xlsx"; dl.value.save_as(str(xp))
        import zipfile
        with zipfile.ZipFile(xp) as z: sx = z.read("xl/worksheets/sheet1.xml").decode()
        check("Dewi Anggraini" in sx and "NIS" in sx, "ekspor Excel data siswa berisi data")
        with page.expect_download() as dl: page.evaluate("eksporKas()")
        with zipfile.ZipFile(dl.value.path()) as z: check(len([n for n in z.namelist() if "worksheets" in n]) == 2, "ekspor buku kas: sheet Pemasukan & Pengeluaran")
        check(not errors, "tidak ada error JavaScript di fitur v2.3 " + str(errors[:3]))

        print("22. Integrasi n8n: kunci API, lead, ringkasan, tunggakan, webhook")
        st, kb, _ = http("POST", "/api/admin/integrasi/keys", {"name": "n8n uji", "scopes": ["lead", "ringkasan"]}, cookie=c, headers={"X-CSRF-Token": csrf})
        key = kb.get("key", "")
        check(st == 200 and key.startswith("hds_"), "pimpinan membuat kunci API (ditampilkan sekali)")
        check(key not in psql("SELECT string_agg(key_hash,',') FROM hdjunior.api_keys").stdout, "kunci API disimpan sebagai hash, bukan teks asli")
        check(http("POST", "/api/admin/integrasi/keys", {"name": "x"}, cookie=ck, headers={"X-CSRF-Token": kcsrf})[0] == 403, "peran keuangan tidak bisa membuat kunci API")
        K = {"x-api-key": key}
        st, b, _ = http("POST", "/api/integrasi/lead", {"nama": "Calon Uji WA", "wa": "0857 1111 2222", "program": "Kids", "sumber": "Konektor", "catatan": "tanya jadwal"}, headers=K)
        check(st == 200 and b.get("duplikat") is False, "lead dari n8n masuk tanpa cookie/CSRF")
        lead = json.loads(psql(f"SELECT data FROM hdjunior.records WHERE collection='pendaftar' AND id='{b.get('id')}'").stdout.strip())
        check(lead["hp"] == "6285711112222" and lead["sumber"] == "Konektor" and lead["status"] == "Baru", "lead tersimpan di PSB (WA 62…, sumber Konektor)")
        st, b2, _ = http("POST", "/api/integrasi/lead", {"nama": "Calon Uji WA", "wa": "+62 857-1111-2222", "catatan": "follow up"}, headers=K)
        check(st == 200 and b2.get("duplikat") is True and b2["id"] == b["id"], "nomor yang sama tidak membuat lead ganda")
        # Formulir pendaftaran online HD Junior (n8n) → PSB dengan data lengkap
        FORM = {"kode": "HDJ-261202-2222-1830", "nama": "Raka Mahendra", "panggilan": "Raka", "jk": "Laki-laki", "tglLahir": "2021-05-17", "usia": 5,
                "sekolah": "TK MELATI", "waktuBelajar": "Pagi", "kemampuan": "Mengenal huruf, Mewarnai", "tujuan": "Siap masuk SD", "ukuranBaju": "M",
                "ortu": "Ibu Wulan", "wa": "0857 1111 2222", "alamat": "Baros", "tahuDari": "Iklan media sosial", "kelayakan": "sesuai usia (4–6 th)",
                "program": "BIMBA HD Junior (4–6 Tahun)", "sumber": "Form online · Iklan media sosial", "catatan": "kelas pagi"}
        st, bf, _ = http("POST", "/api/integrasi/lead", FORM, headers=K)
        check(st == 200 and bf.get("duplikat") is False and bf["id"] != b["id"], "pendaftar formulir online masuk sebagai data baru walau nomor WA sama dengan lead chat")
        fd = json.loads(psql(f"SELECT data FROM hdjunior.records WHERE collection='pendaftar' AND id='{bf['id']}'").stdout.strip())
        check(fd["kodeDaftar"] == "HDJ-261202-2222-1830" and fd["jk"] == "L" and fd["tglLahir"] == "2021-05-17" and fd["ukuranBaju"] == "M" and fd["alamat"] == "Baros" and fd["usia"] == 5, "data anak, seragam & domisili dari formulir tersimpan di PSB")
        st, bf2, _ = http("POST", "/api/integrasi/lead", FORM, headers=K)
        check(st == 200 and bf2.get("duplikat") is True and bf2["id"] == bf["id"], "formulir yang terkirim ulang (kode sama) tidak membuat data ganda")
        st, bf3, _ = http("POST", "/api/integrasi/lead", {**FORM, "kode": "HDJ-261202-2222-1831", "nama": "Kirana Mahendra", "jk": "Perempuan"}, headers=K)
        check(st == 200 and bf3.get("duplikat") is False and bf3["id"] != bf["id"], "kakak-adik (WA sama, kode beda) tercatat terpisah")
        check(http("POST", "/api/integrasi/lead", {"nama": "", "wa": "1"}, headers=K)[0] == 400, "lead tanpa nama/WA valid ditolak")
        check(http("POST", "/api/integrasi/lead", {"nama": "x", "wa": "081234567890"}, headers={"x-api-key": "hds_salah"})[0] == 401, "kunci API salah ditolak (401)")
        st, rk, _ = http("GET", "/api/integrasi/ringkasan?tanggal=" + tg, headers=K)
        check(st == 200 and rk["siswa"]["aktif"] > 0 and "pemasukanHariIni" in rk and "belumLunas" in rk["sppBulanIni"] and rk["lead"]["hariIni"] >= 1, "ringkasan harian untuk laporan & KPI")
        check(http("GET", "/api/integrasi/spp-tunggakan", headers=K)[0] == 403, "kunci tanpa hak 'tunggakan' ditolak (403)")
        check(http("GET", "/api/data", headers=K)[0] == 403, "kunci API tidak berlaku di luar /api/integrasi/")
        st, kb2, _ = http("POST", "/api/admin/integrasi/keys", {"name": "n8n tunggakan", "scopes": ["tunggakan"]}, cookie=c, headers={"X-CSRF-Token": csrf})
        st, tg2, _ = http("GET", "/api/integrasi/spp-tunggakan", headers={"x-api-key": kb2["key"]})
        row = [x for x in tg2.get("siswa", []) if x.get("bulan")]
        check(st == 200 and tg2["jumlahSiswa"] >= 1 and all("wa" in x and "totalTunggakan" in x for x in tg2["siswa"]) and row, f"daftar tunggakan SPP + nomor WA orang tua ({tg2.get('jumlahSiswa')} siswa)")
        http("POST", f"/api/admin/integrasi/keys/{kb2['id']}/revoke", {}, cookie=c, headers={"X-CSRF-Token": csrf})
        check(http("GET", "/api/integrasi/spp-tunggakan", headers={"x-api-key": kb2["key"]})[0] == 401, "kunci yang dicabut langsung tidak berlaku")
        # Webhook keluar: siswa baru & pembayaran SPP
        n0 = len(HOOKS)
        V = http("GET", "/api/data", cookie=c)[1]["versions"]
        sync(c, csrf, [{"op": "put", "collection": "siswa", "id": "SWH1", "baseVersion": 0, "data": {"id": "SWH1", "nama": "Siswa Webhook", "status": "Aktif", "spp": 185000, "kelasId": k1}}])
        sync(c, csrf, [{"op": "put", "collection": "payments", "id": "PWH1", "baseVersion": 0, "data": {"id": "PWH1", "type": "SPP", "studentId": "SWH1", "month": bln, "amount": 185000, "date": tg, "method": "Transfer"}}])
        for _ in range(40):
            if len([h for h in HOOKS[n0:] if h["event"] in ("siswa.baru", "pembayaran.spp")]) >= 2: break
            time.sleep(0.25)
        ev = {h["event"]: h for h in HOOKS[n0:]}
        check("siswa.baru" in ev and ev["siswa.baru"]["json"]["data"]["nama"] == "Siswa Webhook" and ev["siswa.baru"]["json"]["data"]["nis"], "webhook siswa.baru terkirim ke n8n")
        sp = ev.get("pembayaran.spp", {}).get("json", {}).get("data", {})
        check(sp.get("nominal") == 185000 and sp.get("lunas") is True and sp.get("kuitansi", "").startswith("KW-") and sp.get("siswa", {}).get("nama") == "Siswa Webhook", "webhook pembayaran.spp terkirim (lunas, no. kuitansi)")
        h = ev.get("siswa.baru", {})
        check(h and h["sig"] == "sha256=" + hmac.new(b"rahasia-uji", h["raw"], hashlib.sha256).hexdigest(), "webhook ditandatangani (x-hd-signature HMAC-SHA256)")
        check(any(x["event"] == "lead.baru" for x in HOOKS), "webhook lead.baru terkirim saat lead masuk")
        go("integrasi", 800)
        check("Kunci API" in page.inner_text("#pageContent") and "n8n uji" in page.inner_text("#pageContent"), "halaman Integrasi n8n tampil")
        check(not errors, "tidak ada error JavaScript di halaman integrasi " + str(errors[:3]))

        print("23. Revisi keuangan v2.5: cuti, rincian kas masuk, Dana Usaha, persetujuan, rekonsiliasi")
        # Cuti berperiode: siswa Dewi cuti mulai bulan ini → tidak ditagih bulan ini.
        go("siswa", 300); page.evaluate(f"formSiswa('{dewi['id']}')"); page.wait_for_selector("#f_status")
        page.select_option("#f_status", "Cuti"); page.fill("#f_cutiDari", bln); page.click("#modalBox .btn-primary"); synced()
        dw = page.evaluate(f"getSiswa('{dewi['id']}')")
        check(dw["status"] == "Cuti" and dw.get("cuti") and dw["cuti"][0]["dari"] == bln, "status Cuti menyimpan periode cuti")
        check(not page.evaluate(f"syncFinance(), activeStudents(bulanIni).some(s=>s.id==='{dewi['id']}')"), "siswa cuti tidak ditagih SPP bulan berjalan")
        rep = http("GET", f"/api/finance/report?bulan={bln}", cookie=c)[1]["report"]
        check(not [x for x in rep["perSiswa"] if x["id"] == dewi["id"]], "server: siswa cuti tidak masuk daftar tagihan")
        page.evaluate(f"formSiswa('{dewi['id']}')"); page.wait_for_selector("#f_status"); page.select_option("#f_status", "Aktif"); page.click("#modalBox .btn-primary"); synced()
        check(page.evaluate(f"getSiswa('{dewi['id']}').cuti[0].sampai") and page.evaluate(f"syncFinance(), activeStudents(nextMonthOf(bulanIni)).some(s=>s.id==='{dewi['id']}')"), "kembali Aktif: periode cuti ditutup & tagihan berjalan lagi bulan berikutnya")
        # Rincian kas masuk dari dashboard
        go("dashboard", 400); page.click("#pageContent .stat.green .stat-link"); page.wait_for_selector("#modalBox:has-text('Rincian Kas Masuk')")
        check("Total" in page.inner_text("#modalBox") and page.locator("#modalBox tbody tr").count() >= 1, "dashboard: 'lihat' kas masuk menampilkan rincian jenis, periode & nominal")
        page.evaluate("closeModal()")
        # Belanja aset ≥ ambang: peringatan dampak kas + menunggu persetujuan pimpinan lain
        go("pengeluaran", 500)
        page.select_option("#eCategory", "Aset & Investasi"); page.fill("#eAmount", "2500000"); page.fill("#eDesc", "Uji TV kelas"); page.dispatch_event("#eAmount", "input")
        check("Aset / Investasi" in page.inner_text("#eCatHint") and "Proyeksi kas" in page.inner_text("#eCashImpact"), "hint kategori & panel dampak kas tampil")
        page.click("#expenseSaveBtn"); page.wait_for_selector("#modalBox:has-text('Periksa sebelum menyimpan')")
        check("persetujuan" in page.inner_text("#modalBox"), "peringatan (bukan blokir) sebelum belanja besar")
        page.click("#modalBox .btn-primary"); synced()
        ex = page.evaluate("DB.fin.expenses.find(e=>e.desc==='Uji TV kelas')")
        check(ex and ex.get("approval", {}).get("status") == "pending" and ex.get("funding", {}).get("kasSebelum") is not None, "belanja aset ≥ ambang menunggu persetujuan + sumber dana tercatat")
        # Rekonsiliasi kas
        page.evaluate("formRekonsiliasi()"); page.fill("#rk_riil", "1000"); page.click("#modalBox .btn-primary")
        check("Selisih" in page.inner_text("#rk_hasil") and "menunggu persetujuan" in page.inner_text("#rk_hasil"), "rekonsiliasi menampilkan selisih & penyebab (mis. menunggu persetujuan)")
        page.evaluate("closeModal()")
        check(not errors, "tidak ada error JavaScript di revisi v2.5 " + str(errors[:3]))

        page.set_viewport_size({"width": 390, "height": 844}); go("dashboard", 300)
        page.screenshot(path=str(OUT / "mobile.png"), full_page=True)
        page.set_viewport_size({"width": 1366, "height": 900}); go("dashboard", 500)
        page.screenshot(path=str(OUT / "dashboard.png"), full_page=True)
        go("pemasukan", 500); page.screenshot(path=str(OUT / "keuangan.png"))
        go("siswa", 500); page.screenshot(path=str(OUT / "siswa.png"))
        go("akun", 500)
        page.screenshot(path=str(OUT / "akun.png"), full_page=True)
        page.goto(BASE + "/"); page.evaluate("logout()"); page.wait_for_selector("#authBox .login-alt")
        page.screenshot(path=str(OUT / "login.png"))
        browser.close()

    print("Data dummy HD Junior (demo-data)")
    r = subprocess.run(["node", "src/cli.js", "demo-data"], cwd=ROOT / "server", env=ENV, capture_output=True, text=True)
    check(r.returncode == 1 and psql("SELECT count(*) FROM hdjunior.records WHERE id LIKE 'S_DEMO_%'").stdout.strip() == "0", "demo-data tanpa --ya-hapus-semua tidak menghapus apa pun")
    r = subprocess.run(["node", "src/cli.js", "demo-data", "--ya-hapus-semua"], cwd=ROOT / "server", env=ENV, capture_output=True, text=True)
    check(r.returncode == 0, f"demo-data berjalan ({r.stdout.strip().splitlines()[0] if r.stdout.strip() else r.stderr})")
    n = dict(l.split("|") for l in psql("SELECT collection, count(*) FROM hdjunior.records GROUP BY 1").stdout.split())
    check(n.get("siswa") == "12" and n.get("kelas") == "3" and n.get("tutor") == "4" and not psql("SELECT 1 FROM hdjunior.records WHERE collection='siswa' AND id NOT LIKE 'S_DEMO_%'").stdout.strip(), f"data lama terhapus, data contoh terisi ({n})")
    check(psql("SELECT count(*) FROM hdjunior.users WHERE email=lower('" + ADMIN[0] + "')").stdout.strip() == "1", "akun pimpinan tetap ada setelah demo-data")
    s, b, h = http("POST", "/api/auth/student-login", {"nis": "HDJ-2601", "pin": "654321", "as": "ortu"}, headers={"Origin": BASE})
    check(s == 200, "orang tua data contoh bisa login (NIS HDJ-2601, PIN 654321)")
    s, d, _ = http("GET", "/api/data", cookie=h.get("Set-Cookie").split(";")[0])
    check(s == 200 and len(d["data"]["siswa"]) == 1 and d["data"]["payments"], "orang tua melihat anaknya & riwayat pembayaran data contoh")
    s, b, _ = http("POST", "/api/auth/student-login", {"nis": "HDJ-2601", "pin": "111111", "as": "siswa"}, headers={"Origin": BASE})
    check(s == 401, "PIN salah tetap ditolak")

    print("Perintah terminal: kunci-api & buat-admin")
    r = subprocess.run(["node", "src/cli.js", "kunci-api", "Form Pendaftaran Online", "lead"], cwd=ROOT / "server", env=ENV, capture_output=True, text=True)
    kk = (r.stdout.strip().splitlines() or [""])[-1]
    check(r.returncode == 0 and kk.startswith("hds_"), "kunci API dibuat lewat terminal")
    s, b, _ = http("POST", "/api/integrasi/lead", {"nama": "Uji Kunci Terminal", "wa": "081299990000", "kode": "HDJ-CLI-1"}, headers={"x-api-key": kk})
    check(s == 200 and b.get("duplikat") is False, "kunci API dari terminal bisa dipakai n8n")
    r = subprocess.run(["node", "src/cli.js", "buat-admin"], cwd=ROOT / "server", env=ENV, input="x\ny@z.id\nAbcdefghij1\nAbcdefghij1\n", capture_output=True, text=True)
    check(r.returncode == 1 and "sudah ada" in r.stdout, "buat-admin lewat terminal ditolak bila pimpinan sudah ada")

if __name__ == "__main__":
    main()
