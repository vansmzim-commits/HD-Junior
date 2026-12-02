#!/usr/bin/env python3
"""Uji otomatis HD_JUNIOR.html dengan browser headless (Playwright).

Pemakaian:  python3 tools/test_app.py
Membuka aplikasi, login di semua peran, membuka semua menu, mengisi form
utama (siswa, kelas, pembayaran, pengeluaran), memuat ulang halaman untuk
cek penyimpanan, dan menggabungkan backup HD Junior Finance lama.
Gagal bila ada error JavaScript di konsol.
"""
import json, sys, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
APP = (ROOT / "HD_JUNIOR.html").as_uri()
OUT = Path(tempfile.gettempdir()) / "hdjunior_test"
OUT.mkdir(exist_ok=True)

errors, dialogs = [], []
ok = lambda msg: print("  ✓", msg)

def check(cond, msg):
    if not cond:
        raise AssertionError(msg)
    ok(msg)

LEGACY_FIN = {
    "teachers": [
        {"id": "teacher_hanny", "name": "Ms Hanny", "type": "founder", "fee": 65000, "active": True},
        {"id": "teacher_dhea", "name": "Ms Dhea", "type": "founder", "fee": 65000, "active": True},
        {"id": "teacher_x1", "name": "Mr Budi", "type": "regular", "fee": 60000, "active": True},
    ],
    "students": [
        {"id": "st1", "name": "Alya Putri", "className": "Senin-Rabu A", "teacherId": "teacher_hanny", "fee": 185000, "active": True},
        {"id": "st2", "name": "Bima Sakti", "className": "Selasa-Kamis B", "teacherId": "teacher_x1", "fee": 185000, "active": True},
        {"id": "st3", "name": "Citra Lestari", "className": "Senin-Rabu A", "teacherId": "teacher_hanny", "fee": 185000, "active": False},
    ],
    "payments": [
        {"id": "p1", "type": "SPP", "studentId": "st1", "month": "2026-10", "amount": 185000, "date": "2026-10-05", "method": "Transfer"},
        {"id": "p2", "type": "SPP", "studentId": "st2", "month": "2026-10", "amount": 100000, "date": "2026-10-06", "method": "Tunai"},
        {"id": "p3", "type": "Pendaftaran", "studentId": "st2", "amount": 250000, "date": "2026-10-02", "method": "Tunai"},
    ],
    "expenses": [
        {"id": "e1", "date": "2026-10-10", "category": "Operasional", "amount": 50000, "desc": "Listrik"},
    ],
    "settings": {"spp": 185000, "founderFee": 65000, "regularFee": 60000, "hannyShare": 50, "opex": 15, "growth": 10, "mgmt": 5, "mgmtHannyShare": 50, "openingBalance": 0},
}

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", args=["--allow-file-access-from-files"])
        ctx = browser.new_context(viewport={"width": 1366, "height": 900}, locale="id-ID", timezone_id="Asia/Jakarta")
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        page.on("console", lambda m: m.type == "error" and errors.append(f"console: {m.text}"))
        def on_dialog(d):
            dialogs.append(d.message); d.accept()
        page.on("dialog", on_dialog)

        def login(role, pin, ident=None):
            page.goto(APP)
            page.wait_for_selector("#roleGrid .role-btn")
            page.click(f"#roleGrid .role-btn:nth-child({['manajemen','tutor','siswa','ortu'].index(role)+1})")
            if ident:
                if role == "tutor":
                    page.select_option("#identitySelect", ident)
                else:
                    page.fill("#identityNis", ident)
            page.fill("#pinInput", pin)
            page.click("text=Masuk →")
            page.wait_for_selector("#app", state="visible")

        def go(pid):
            page.evaluate(f"go('{pid}')")
            page.wait_for_timeout(120)

        def modal_click(text):
            page.locator("#modalBox button", has_text=text).first.click()
            page.wait_for_timeout(120)

        print("1. Login manajemen & buka semua menu")
        login("manajemen", "Junior2025")
        menus = page.evaluate("MENUS.manajemen.filter(m=>!m.sep).map(m=>m.id)")
        for m in menus:
            go(m)
            title = page.text_content("#pageTitle")
            assert "tidak ditemukan" not in page.inner_text("#pageContent") if page.is_visible("#pageContent") else True, m
        check(not errors, f"{len(menus)} menu manajemen terbuka tanpa error")
        page.screenshot(path=str(OUT / "01_settings.png"), full_page=True)

        print("2. Level, kelas, siswa")
        go("kelas")
        page.evaluate("formLevel()"); page.fill("#f_lvl", "Kids A"); modal_click("Simpan")
        page.evaluate("formKelas()"); page.fill("#f_nama", "Kids A Sore")
        page.select_option("#f_tutor", "teacher_hanny")
        page.click("#dayChips [data-day='Senin']"); page.fill("#f_jam", "15.30–17.00"); modal_click("Simpan")
        kid = page.evaluate("DB.kelas[0].id")
        go("siswa")
        page.evaluate("formSiswa()"); page.fill("#f_nama", "Dewi Anggraini"); page.select_option("#f_kelas", kid)
        page.fill("#f_ortu", "Ibu Sari"); page.fill("#f_hp", "6281200000001"); modal_click("Simpan")
        page.evaluate("formSiswa()"); page.fill("#f_nama", "Eko Prasetyo"); page.select_option("#f_kelas", kid); modal_click("Simpan")
        check(page.evaluate("DB.siswa.length") == 2, "2 siswa tersimpan")
        # NIS duplikat ditolak
        nis0 = page.evaluate("DB.siswa[0].nis")
        page.evaluate("formSiswa()"); page.fill("#f_nama", "Duplikat"); page.fill("#f_nis", nis0); modal_click("Simpan")
        check(page.evaluate("DB.siswa.length") == 2, "NIS duplikat ditolak")
        page.evaluate("closeModal()")
        # Pencarian tidak menghilangkan fokus
        page.fill("#qSiswa", "dew")
        check(page.evaluate("document.activeElement.id") == "qSiswa", "kursor tetap di kolom cari saat mengetik")
        check(page.locator("#siswaRows tr").count() == 1, "filter pencarian berfungsi")

        print("3. Tagihan SPP & pembayaran")
        go("tagihan")
        sid = page.evaluate("DB.siswa[0].id")
        page.evaluate(f"formBayarSpp('{sid}', bulanIni)"); modal_click("Simpan")
        check(page.evaluate("DB.fin.payments.length") == 1, "pembayaran SPP tercatat di buku kas keuangan")
        check("Lunas" in page.inner_text("#pageContent"), "status siswa menjadi Lunas")
        go("pemasukan")
        page.select_option("#pType", "Modul"); page.select_option("#pStudent", sid)
        page.fill("#pAmount", "75000"); page.click("#paymentSaveBtn")
        check(page.evaluate("DB.fin.payments.length") == 2, "pemasukan Modul Tambahan tersimpan")
        go("pengeluaran")
        page.select_option("#eCategory", "Operasional"); page.fill("#eAmount", "40000"); page.fill("#eDesc", "ATK")
        page.click("#expenseSaveBtn")
        check(page.evaluate("DB.fin.expenses.length") == 1, "pengeluaran tersimpan")
        go("fee")
        txt = page.inner_text("#teachingRows")
        check("Ms Hanny" in txt and "2" in txt, "fee mengajar Ms Hanny menghitung 2 siswa dari kelasnya")
        go("fin_dashboard")
        check(page.text_content("#mStudents").strip() == "2", "dashboard keuangan: 2 siswa aktif")
        page.screenshot(path=str(OUT / "02_fin_dashboard.png"), full_page=True)
        go("profit"); go("lapkeu")
        with page.expect_popup() as pop:
            page.click("text=Buat & Cetak Laporan")
        rep = pop.value; rep.wait_for_load_state()
        check("Laporan Keuangan Bulanan" in rep.content(), "laporan keuangan bulanan terbuka")
        rep.close()

        print("4. Simpan otomatis (reload)")
        page.reload(); page.wait_for_selector("#roleGrid .role-btn")
        check(page.evaluate("DB.siswa.length") == 2 and page.evaluate("DB.fin.payments.length") == 2, "data tetap ada setelah halaman dimuat ulang")

        print("5. Status berhenti tidak mengubah bulan lalu")
        login("manajemen", "Junior2025")
        page.evaluate("DB.siswa[1].mulaiSpp=previousMonths(bulanIni,2); syncFinance();")
        prev = page.evaluate("previousMonths(bulanIni,1)")
        before = page.evaluate(f"periodSppDue('{prev}')")
        page.evaluate("formSiswa(DB.siswa[1].id)"); page.select_option("#f_status", "Berhenti"); modal_click("Simpan")
        page.evaluate("syncFinance()")
        after_prev = page.evaluate(f"periodSppDue('{prev}')")
        after_now = page.evaluate("periodSppDue(bulanIni)")
        check(before == after_prev, f"SPP bulan lalu tetap {after_prev}")
        check(after_now < before + 1, "siswa berhenti tidak ditagih bulan ini")
        # Siswa dengan transaksi tidak bisa dihapus
        page.evaluate(f"delItem('siswa','{sid}')")
        check("Tidak bisa dihapus" in page.inner_text("#modalBox"), "siswa bertransaksi tidak bisa dihapus")
        page.evaluate("closeModal()")

        print("6. Peran lain")
        tpin = page.evaluate("getTutor('teacher_hanny').pin")
        nis = page.evaluate("DB.siswa[0].nis"); ps = page.evaluate("DB.siswa[0].pinSiswa"); po = page.evaluate("DB.siswa[0].pinOrtu")
        for role, pin, ident in [("tutor", tpin, "teacher_hanny"), ("siswa", ps, nis), ("ortu", po, nis)]:
            login(role, pin, ident)
            for m in page.evaluate(f"MENUS['{role}'].filter(x=>!x.sep).map(x=>x.id)"):
                go(m)
            check(not errors, f"semua menu {role} terbuka tanpa error")
        go("keuangan")
        check("Lunas" in page.inner_text("#pageContent"), "orang tua melihat SPP lunas dari buku kas")
        page.set_viewport_size({"width": 390, "height": 844})
        page.screenshot(path=str(OUT / "03_ortu_mobile.png"), full_page=True)
        page.set_viewport_size({"width": 1366, "height": 900})

        print("7. Gabungkan backup HD Junior Finance lama")
        login("manajemen", "Junior2025")
        go("pengaturan")
        f = OUT / "HD_Junior_Finance_Backup.json"; f.write_text(json.dumps(LEGACY_FIN))
        page.locator("input[type=file]").nth(1).set_input_files(str(f))
        page.wait_for_timeout(400)
        check("Data digabungkan" in page.inner_text("#modalBox"), "backup Finance lama berhasil digabung")
        names = page.evaluate("DB.siswa.map(s=>s.nama)")
        check(all(n in names for n in ["Alya Putri", "Bima Sakti", "Citra Lestari"]), "siswa Finance masuk Data Siswa")
        check(page.evaluate("DB.tutor.some(t=>t.nama==='Mr Budi' && t.jenis==='regular')"), "guru reguler Finance masuk Data Tutor")
        check(page.evaluate("DB.kelas.some(k=>k.nama==='Senin-Rabu A' && k.tutorId==='teacher_hanny')"), "grup Finance menjadi kelas dengan tutor yang benar")
        pid = page.evaluate("DB.fin.payments.find(p=>p.id==='p1').studentId")
        check(page.evaluate(f"getSiswa('{pid}').nama") == "Alya Putri", "pembayaran lama tetap terhubung ke siswa yang benar")
        page.evaluate("closeModal()")
        page.evaluate("document.getElementById('reportMonth').value='2026-10'")
        go("fee")
        page.evaluate("document.getElementById('reportMonth').value='2026-10'; renderAll()")
        txt = page.inner_text("#teachingRows")
        check("Mr Budi" in txt, "fee mengajar Mr Budi dihitung untuk Oktober 2026")
        # import ulang file yang sama tidak menggandakan
        n_before = page.evaluate("DB.fin.payments.length")
        go("pengaturan")
        page.locator("input[type=file]").nth(1).set_input_files(str(f))
        page.wait_for_timeout(400)
        check(page.evaluate("DB.fin.payments.length") == n_before, "impor ulang tidak menggandakan transaksi")
        page.evaluate("closeModal()")

        print("8. Backup & restore")
        with page.expect_download() as dl:
            page.click("text=Unduh Backup Lengkap")
        bfile = OUT / "backup.json"; dl.value.save_as(bfile)
        data = json.loads(bfile.read_text())
        check(len(data["siswa"]) == page.evaluate("DB.siswa.length") and "fin" in data, "backup berisi data akademik + keuangan")

        print("9. Migrasi otomatis dari localStorage Finance lama")
        ctx2 = browser.new_context(locale="id-ID", timezone_id="Asia/Jakarta")
        pg2 = ctx2.new_page()
        pg2.on("pageerror", lambda e: errors.append(f"pageerror2: {e}"))
        pg2.goto(APP)
        pg2.evaluate(f"persist=()=>{{}}; localStorage.clear(); localStorage.setItem('hdjunior_finance_v1', {json.dumps(json.dumps(LEGACY_FIN))})")
        pg2.reload(); pg2.wait_for_selector("#roleGrid .role-btn")
        check(pg2.evaluate("DB.siswa.length") == 3 and pg2.evaluate("DB.fin.payments.length") == 3, "data Finance lama di browser yang sama otomatis dimigrasi")
        ctx2.close()

        browser.close()

    if errors:
        print("\nERROR JS:"); [print("  ", e) for e in errors]
        sys.exit(1)
    print(f"\nSEMUA TES LULUS. Dialog alert yang muncul: {dialogs}")
    print(f"Screenshot: {OUT}")

if __name__ == "__main__":
    main()
