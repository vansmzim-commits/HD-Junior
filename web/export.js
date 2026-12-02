/* ============ Ekspor Excel (.xlsx) tanpa pustaka luar ============
   Membuat file .xlsx kecil (ZIP tanpa kompresi + XML SpreadsheetML) langsung di browser. */
const CRC_TABLE = (() => { const t = new Uint32Array(256); for(let n = 0; n < 256; n++){ let c = n; for(let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(bytes){ let c = 0xFFFFFFFF; for(let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipStore(files){
  const enc = new TextEncoder(), parts = [], central = []; let offset = 0;
  const u16 = n => [n & 255, (n >>> 8) & 255], u32 = n => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
  for(const [name, text] of files){
    const nb = enc.encode(name), data = enc.encode(text), crc = crc32(data);
    const head = [...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), ...u16(0)];
    parts.push(new Uint8Array(head), nb, data);
    central.push([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset)], nb);
    offset += head.length + nb.length + data.length;
  }
  let csize = 0; const cparts = central.map(x => { const a = x instanceof Uint8Array ? x : new Uint8Array(x); csize += a.length; return a; });
  const end = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(csize), ...u32(offset), ...u16(0)]);
  return new Blob([...parts, ...cparts, end], {type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}
const xmlEsc = v => String(v).replace(/[<>&"]/g, c => ({"<":"&lt;", ">":"&gt;", "&":"&amp;", '"':"&quot;"}[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
function colName(i){ let s = ""; i++; while(i){ const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
function sheetXml(rows){
  const widths = (rows[0] || []).map((_, c) => Math.min(48, Math.max(8, ...rows.map(r => String(r[c] ?? "").length + 2))));
  const body = rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => {
    const ref = colName(ci) + (ri + 1), st = ri === 0 ? ' s="1"' : "";
    if(typeof v === "number" && Number.isFinite(v)) return `<c r="${ref}"${st}><v>${v}</v></c>`;
    return `<c r="${ref}" t="inlineStr"${st}><is><t xml:space="preserve">${xmlEsc(v ?? "")}</t></is></c>`;
  }).join("")}</row>`).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${body}</sheetData></worksheet>`;
}
// sheets: [[namaSheet, rows]] — baris pertama = judul kolom (dicetak tebal).
function downloadXlsx(filename, sheets){
  const files = [
    ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map(([n], i) => `<sheet name="${xmlEsc(String(n).replace(/[\\/?*[\]:]/g, " ").slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>`],
    ...sheets.map(([, rows], i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(rows)])
  ];
  const a = document.createElement("a"); a.href = URL.createObjectURL(zipStore(files)); a.download = filename;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast("File Excel diunduh ✓");
}

const tglFile = () => iso(today);
function eksporSiswa(){
  const head = ["NIS","Nama","Jenis Kelamin","Tanggal Lahir","Sekolah","Alamat","Level","Kelas","Tutor","Orang Tua","No. WA","Email Orang Tua","SPP","Diskon","Keterangan Diskon","Status","Tanggal Masuk","Mulai SPP","Berhenti SPP"];
  const rows = DB.siswa.slice().sort((a,b)=>(a.nama||"").localeCompare(b.nama||"")).map(s => { const k = getKelas(s.kelasId);
    return [s.nis, s.nama, s.jk==="L"?"Laki-laki":s.jk==="P"?"Perempuan":"", s.tglLahir||"", s.sekolah||"", s.alamat||"", s.level||"", k?.nama||"", getTutor(k?.tutorId)?.nama||"", s.ortu||"", s.hp||"", s.emailOrtu||"", Number(s.spp)||0, Number(s.diskon)||0, s.ketDiskon||"", s.status, s.tglMasuk||s.tglDaftar||"", s.mulaiSpp||"", s.berhentiSpp||""]; });
  downloadXlsx(`HDJunior-Siswa-${tglFile()}.xlsx`, [["Data Siswa", [head, ...rows]]]);
}
function eksporPresensi(){
  const label = {H:"Hadir", I:"Izin", S:"Sakit", A:"Alpa"};
  const rows = [];
  DB.presensi.slice().sort((a,b)=>a.tanggal.localeCompare(b.tanggal)).forEach(p => {
    const k = getKelas(p.kelasId);
    Object.entries(p.records||{}).forEach(([sid, st]) => rows.push([p.tanggal, k?.nama||"", p.jenis||"Reguler", p.materi||"", getSiswa(sid)?.nis||"", getSiswa(sid)?.nama||sid, label[st]||st]));
  });
  const rekap = DB.siswa.filter(s=>s.status==="Aktif").map(s => { const c = {H:0,I:0,S:0,A:0}; DB.presensi.forEach(p => { const v = p.records?.[s.id]; if(v) c[v]++; }); const tot = c.H+c.I+c.S+c.A;
    return [s.nis, s.nama, getKelas(s.kelasId)?.nama||"", c.H, c.I, c.S, c.A, tot ? Math.round(c.H/tot*100) : 0]; });
  downloadXlsx(`HDJunior-Presensi-${tglFile()}.xlsx`, [["Rekap per Siswa", [["NIS","Nama","Kelas","Hadir","Izin","Sakit","Alpa","% Hadir"], ...rekap]], ["Detail Presensi", [["Tanggal","Kelas","Jenis Sesi","Materi","NIS","Siswa","Status"], ...rows]]]);
}
function eksporKas(){
  syncFinance();
  const m = document.getElementById("reportMonth")?.value || "";
  const inM = d => !m || String(d||"").slice(0,7) === m;
  const sName = id => DB.siswa.find(s=>s.id===id)?.nama || "";
  const pays = state.payments.filter(p => inM(p.date) || (p.month && p.month === m)).sort((a,b)=>a.date.localeCompare(b.date)).map(p =>
    [p.date, p.receiptNo||"", paymentType(p), sName(p.studentId), p.month||"", Number(p.amount)||0, p.method||"", p.title||"", p.note||"", p.void ? "DIBATALKAN: "+(p.void.reason||"") : "Sah"]);
  const exps = state.expenses.filter(e => inM(e.date) || e.period === m).sort((a,b)=>a.date.localeCompare(b.date)).map(e =>
    [e.date, e.period||"", e.category||"", e.desc||"", DB.tutor.find(t=>t.id===e.recipientId)?.nama||"", Number(e.amount)||0, e.approval?.status||"", e.void ? "DIBATALKAN: "+(e.void.reason||"") : "Sah"]);
  downloadXlsx(`HDJunior-BukuKas-${m||"semua"}.xlsx`, [
    ["Pemasukan", [["Tanggal","No. Kuitansi","Jenis","Siswa","Bulan SPP","Nominal","Metode","Keterangan","Catatan","Status"], ...pays]],
    ["Pengeluaran", [["Tanggal","Periode","Kategori","Keterangan","Penerima","Nominal","Persetujuan","Status"], ...exps]]]);
}
