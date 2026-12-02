/* =====================================================
   HD JUNIOR COURSE — Sistem Informasi Kursus (single file)
   ===================================================== */

// ---------- TANGGAL (zona waktu lokal, bukan UTC) ----------
// Perbaikan: versi lama memakai toISOString() sehingga di WIB (UTC+7) tanggal
// sebelum jam 07.00 pagi tercatat sebagai hari kemarin.
const today = new Date();
const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const daysAgo = n => { const d=new Date(); d.setDate(d.getDate()-n); return iso(d); };
const daysAhead = n => { const d=new Date(); d.setDate(d.getDate()+n); return iso(d); };
const bulanIni = iso(today).slice(0,7);

// ---------- DATA ----------
const STORE_KEY = "hdjunior_app_v1";
const LEGACY_FIN_KEY = "hdjunior_finance_v1";
function defaultDB(){
  return {
    version: 1,
    settings: {
      nama: "HD Junior",
      tagline: "Teman Belajar, Bertumbuh dan Berkarakter",
      alamat: "Area Kolam Renang Pilar Mas",
      telepon: "6285721122647",
      pins: { manajemen:"Junior2025" }
    },
    levels: ["BIMBA HD Junior (4–6 Tahun)"],
    jenisKelas: [],
    // Dua founder bawaan (ID tetap dipakai modul Management Fee & Profit Sharing).
    tutor: [
      {id:"teacher_hanny", nama:"Ms Hanny", spesialisasi:"Founder", hp:"", status:"Aktif", pin:genPin(), jenis:"founder", feeSiswa:65000},
      {id:"teacher_dhea",  nama:"Ms Dhea",  spesialisasi:"Founder", hp:"", status:"Aktif", pin:genPin(), jenis:"founder", feeSiswa:65000}
    ],
    kelas: [],
    siswa: [],
    presensi: [],
    nilai: [],
    tugas: [],
    pengumuman: [],
    materi: [],
    pendaftar: [],
    fin: { payments:[], expenses:[], settings:{} }
  };
}
const ARRAY_KEYS = ["levels","jenisKelas","tutor","kelas","siswa","presensi","nilai","tugas","pengumuman","materi","pendaftar"];
// Lengkapi field yang hilang (backup lama / versi lama) agar aplikasi tidak error.
function normalizeDB(d){
  const base = defaultDB();
  d = (d && typeof d==="object") ? d : {};
  const out = {...base, ...d};
  out.settings = {...base.settings, ...(d.settings||{})};
  out.settings.pins = {...base.settings.pins, ...((d.settings||{}).pins||{})};
  ARRAY_KEYS.forEach(k=>{ if(!Array.isArray(out[k])) out[k] = Array.isArray(d[k]) ? d[k] : []; });
  if(!Array.isArray(d.tutor)) out.tutor = base.tutor;
  out.tutor.forEach(t=>{
    if(!t.jenis) t.jenis = /hanny|dhea/i.test(t.nama||"") ? "founder" : "regular";
    if(t.feeSiswa===undefined || t.feeSiswa===null || t.feeSiswa==="") t.feeSiswa = t.jenis==="founder" ? 65000 : 60000;
    if(!t.status) t.status="Aktif";
  });
  out.kelas.forEach(k=>{ if(!Array.isArray(k.hari)) k.hari=[]; });
  out.presensi.forEach(p=>{ if(!p.records || typeof p.records!=="object") p.records={}; });
  out.fin = normalizeFin(d.fin);
  // Backup Course lama: tagihan SPP yang sudah Lunas dipindah ke buku kas keuangan.
  if(Array.isArray(d.pembayaran) && d.pembayaran.length){
    d.pembayaran.filter(b=>b.status==="Lunas").forEach(b=>{
      if(out.fin.payments.some(p=>p.legacyId===b.id)) return;
      out.fin.payments.push({id:"P"+b.id, legacyId:b.id, type:"SPP", studentId:b.siswaId, month:b.bulan, title:"SPP",
        amount:Number(b.jumlah)||0, date:b.tanggal||(b.bulan+"-01"), method:b.metode||"Tunai", note:"Migrasi dari Course", fulfilled:true, fulfilledDate:""});
    });
  }
  delete out.pembayaran; delete out.honor;
  out.version = 1;
  return out;
}

// ---------- PENYIMPANAN OTOMATIS ----------
// Perbaikan: versi Course lama hanya menyimpan data selama halaman terbuka.
// Sekarang setiap perubahan otomatis tersimpan di browser (localStorage).
let storageOk = true;
function persist(){
  try{ localStorage.setItem(STORE_KEY, JSON.stringify(DB)); storageOk = true; }
  catch(e){ if(storageOk){ storageOk=false; setTimeout(()=>toast("⚠️ Data gagal disimpan di browser. Segera unduh backup."),50); } }
}
function loadDB(){
  try{
    const raw = localStorage.getItem(STORE_KEY);
    if(raw) return normalizeDB(JSON.parse(raw));
  }catch(e){ console.error("Gagal membaca data tersimpan", e); }
  const d = normalizeDB(null);
  // Data dari aplikasi HD Junior Finance lama di browser yang sama → ikut dimigrasi otomatis.
  try{
    const fin = localStorage.getItem(LEGACY_FIN_KEY);
    if(fin){ mergeLegacyFinance(d, JSON.parse(fin)); d._migratedFromFinance = iso(today); }
  }catch(e){ console.error("Gagal migrasi data Finance lama", e); }
  return d;
}

// Gabungkan backup HD Junior Finance lama (teachers/students/payments/expenses/settings) ke DB.
// Siswa & pengajar dicocokkan berdasarkan nama; yang belum ada dibuat baru.
function mergeLegacyFinance(db, f){
  if(!f || typeof f!=="object") return {siswa:0,tutor:0,payments:0,expenses:0};
  const res = {siswa:0,tutor:0,payments:0,expenses:0};
  const norm = x => String(x||"").trim().toLowerCase();
  const tMap = {}; // id finance -> id tutor
  (f.teachers||[]).forEach(t=>{
    let found = db.tutor.find(x=>x.id===t.id) || db.tutor.find(x=>norm(x.nama)===norm(t.name));
    if(!found){
      found = {id:t.id||uid("T"), nama:t.name||"Pengajar", spesialisasi:t.note||"", hp:"", status:t.active===false?"Nonaktif":"Aktif", pin:genPin(),
               jenis:t.type==="founder"?"founder":"regular", feeSiswa:Number(t.fee)||0};
      db.tutor.push(found); res.tutor++;
    } else {
      found.jenis = t.type==="founder" ? "founder" : "regular";
      if(Number(t.fee)>0) found.feeSiswa = Number(t.fee);
    }
    tMap[t.id] = found.id;
  });
  // Siswa finance punya "kelas/grup" teks + pengajar → dibuatkan kelas agar fee mengajar tetap terhubung.
  const findTutorByLegacyName = name => db.tutor.find(x=>norm(x.nama)===norm(name) || norm(x.nama)==="ms "+norm(name));
  const kelasFor = (className, tutorId) => {
    const nama = (className||"").trim() || ("Grup " + (getTutorIn(db,tutorId)?.nama || "Umum"));
    let k = db.kelas.find(x=>norm(x.nama)===norm(nama) && (x.tutorId||"")===(tutorId||""));
    if(!k){
      if(!db.levels.length) db.levels.push("Umum");
      k = {id:uid("K"), nama, jenis:"", level:db.levels[0], tutorId:tutorId||"", hari:[], jam:"", lokasi:"", kapasitas:15};
      db.kelas.push(k);
    }
    return k.id;
  };
  const sMap = {};
  (f.students||[]).forEach(st=>{
    let tid = tMap[st.teacherId] || (st.teacherId && db.tutor.some(x=>x.id===st.teacherId) ? st.teacherId : "");
    if(!tid && st.teacher){ const tt=findTutorByLegacyName(st.teacher); if(tt) tid=tt.id; }
    let found = db.siswa.find(x=>x.id===st.id) || db.siswa.find(x=>norm(x.nama)===norm(st.name));
    if(!found){
      found = {id:st.id||uid("S"), nis:nextNISIn(db), nama:st.name||"Siswa", level:"", kelasId:"", ortu:"", hp:"",
               status:st.active===false?"Berhenti":"Aktif", spp:Number(st.fee)||0, tglDaftar:"", mulaiSpp:"", berhentiSpp:"",
               pinSiswa:genPin(), pinOrtu:genPin(), catatan:st.note||""};
      found.kelasId = kelasFor(st.className, tid);
      found.level = (db.kelas.find(k=>k.id===found.kelasId)||{}).level || db.levels[0] || "";
      db.siswa.push(found); res.siswa++;
    } else {
      if(!found.kelasId) found.kelasId = kelasFor(st.className, tid);
      if(Number(st.fee)>0) found.spp = Number(st.fee);
    }
    sMap[st.id] = found.id;
  });
  const fin = normalizeFin({payments:(f.payments||[]).map(p=>({...p})), expenses:(f.expenses||[]).map(e=>({...e})), settings:f.settings});
  fin.payments.forEach(p=>{
    if(p.studentId) p.studentId = sMap[p.studentId] || p.studentId;
    if(db.fin.payments.some(x=>x.id===p.id)) return;
    db.fin.payments.push(p); res.payments++;
  });
  fin.expenses.forEach(e=>{
    if(e.recipientId) e.recipientId = tMap[e.recipientId] || e.recipientId;
    if(db.fin.expenses.some(x=>x.id===e.id)) return;
    db.fin.expenses.push(e); res.expenses++;
  });
  if(f.settings) db.fin.settings = {...db.fin.settings, ...fin.settings};
  return res;
}
function getTutorIn(db,id){ return db.tutor.find(t=>t.id===id); }
function nextNISIn(db){
  const nums = db.siswa.map(s=>parseInt((s.nis||"").split("-")[1]||0)).filter(n=>!isNaN(n));
  return "HDJ-" + ((nums.length?Math.max(...nums):2600)+1);
}

// ---------- STATE & HELPERS ----------
let DB = null;      // diisi loadDB() saat aplikasi dibuka
let SESSION = null; // {role, refId, nama}
let currentPage = "dashboard";
let editingId = null;

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const rupiah = n => "Rp " + Number(n||0).toLocaleString("id-ID");
const fmtDate = d => { if(!d) return "—"; const x=new Date(d+"T00:00:00"); return x.toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"}); };
const uid = p => p + Date.now().toString(36).slice(-4).toUpperCase() + Math.random().toString(36).slice(2,6).toUpperCase();
const genPin = () => String(Math.floor(1000 + Math.random()*9000));
const getSiswa = id => DB.siswa.find(s=>s.id===id);
const getKelas = id => DB.kelas.find(k=>k.id===id);
const getTutor = id => DB.tutor.find(t=>t.id===id);
const namaHari = ["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"][today.getDay()];
const jenisPill = k => k.jenis ? `<span class="pill ${ isGanti(k) ? "warn" : "gray" }" style="font-size:10.5px">${esc(k.jenis)}</span>` : "";
const isGanti = k => /ganti/i.test(k.jenis||"");
const avg = n => Math.round((n.speaking+n.listening+n.reading+n.writing+n.grammar+n.vocab)/6);
const stars = v => { const n=Math.max(1,Math.min(5,Math.round(v/20))); return '<span class="stars">'+"★".repeat(n)+'<span class="off">'+"★".repeat(5-n)+"</span></span>"; };
const safeLink = u => {
  u = String(u||"").trim();
  if(!u) return "";
  if(!/^https?:\/\//i.test(u)){ if(/^(javascript|data|vbscript):/i.test(u)) return ""; u = "https://" + u; }
  return u;
};
const linkBtn = (u,label) => { u = safeLink(u); return u ? `<a class="btn btn-sm" style="background:var(--info-soft);color:var(--info);margin-top:6px" href="${esc(u)}" target="_blank" rel="noopener">📂 ${label}</a>` : ""; };
const waUrl = (hp,txt) => "https://wa.me/"+String(hp||"").replace(/\D/g,"")+"?text="+encodeURIComponent(txt||"");

function toast(msg){ persist(); const t=$("toast"); t.textContent=msg; t.classList.add("show"); setTimeout(()=>t.classList.remove("show"),2200); }
function openModal(html){ $("modalBox").innerHTML=html; $("modalBg").classList.add("open"); }
function closeModal(){ $("modalBg").classList.remove("open"); document.body.classList.remove("print-modal"); editingId=null; }
// Cetak hanya isi modal (rapor, kwitansi, sertifikat, slip), bukan seluruh halaman.
function printModal(){ document.body.classList.add("print-modal"); window.print(); }
window.addEventListener("afterprint",()=>document.body.classList.remove("print-modal"));
window.addEventListener("beforeunload",()=>persist());
$("modalBg").addEventListener("click",e=>{ if(e.target.id==="modalBg") closeModal(); });

function attendPct(siswaId){
  let tot=0, hadir=0;
  DB.presensi.forEach(p=>{ if(p.records[siswaId]!==undefined){ tot++; if(p.records[siswaId]==="H") hadir++; } });
  return tot ? Math.round(hadir/tot*100) : null;
}

// ---------- LOGIN ----------
const ROLES = [
  {key:"manajemen", nm:"Manajemen", ic:"🏛️", ds:"Admin & pimpinan"},
  {key:"tutor", nm:"Tutor", ic:"👨‍🏫", ds:"Pengajar"},
  {key:"siswa", nm:"Siswa", ic:"🎒", ds:"Peserta kursus"},
  {key:"ortu", nm:"Orang Tua", ic:"👪", ds:"Wali siswa"}
];
let pickedRole = "manajemen";

function renderRoleGrid(){
  $("roleGrid").innerHTML = ROLES.map(r=>`
    <button class="role-btn ${r.key===pickedRole?'active':''}" onclick="pickRole('${r.key}')">
      <span class="ic">${r.ic}</span><span class="nm">${r.nm}</span><br><span class="ds">${r.ds}</span>
    </button>`).join("");
  const f=$("identityField"), sel=$("identitySelect"), nis=$("identityNis");
  if(pickedRole==="tutor"){
    f.style.display="block"; sel.style.display="block"; nis.style.display="none";
    $("identityLabel").textContent="Pilih Nama Tutor";
    sel.innerHTML = DB.tutor.filter(t=>t.status==="Aktif").map(t=>`<option value="${t.id}">${esc(t.nama)}</option>`).join("");
  } else if(pickedRole==="siswa" || pickedRole==="ortu"){
    f.style.display="block"; sel.style.display="none"; nis.style.display="block";
    $("identityLabel").textContent = pickedRole==="siswa" ? "NIS Siswa" : "NIS Anak";
  } else f.style.display="none";
}
function pickRole(k){ pickedRole=k; renderRoleGrid(); }

function doLogin(){
  const pin = $("pinInput").value.trim();
  let nama="Administrator", refId=null;
  if(pickedRole==="manajemen"){
    if(pin !== DB.settings.pins.manajemen){ toast("PIN salah. Coba lagi."); return; }
  } else if(pickedRole==="tutor"){
    const tid=$("identitySelect").value;
    if(!tid){ toast("Belum ada data tutor. Tambahkan lewat akun Manajemen."); return; }
    const t=getTutor(tid);
    if(!t || !t.pin){ toast("PIN akun tutor ini belum dibuat. Silakan hubungi admin."); return; }
    if(pin !== t.pin){ toast("PIN salah. Coba lagi."); return; }
    refId=tid; nama=t.nama;
  } else {
    const nisIn = $("identityNis").value.trim().toUpperCase();
    if(!nisIn){ toast("Masukkan NIS terlebih dahulu."); return; }
    const s = DB.siswa.find(x=>(x.nis||"").toUpperCase()===nisIn);
    if(!s){ toast("NIS tidak ditemukan. Periksa kembali."); return; }
    const target = pickedRole==="siswa" ? s.pinSiswa : s.pinOrtu;
    if(!target){ toast("PIN akun ini belum dibuat. Silakan hubungi admin lembaga."); return; }
    if(pin !== target){ toast("PIN salah. Coba lagi."); return; }
    refId = s.id; nama = pickedRole==="siswa" ? s.nama : (s.ortu||"Orang Tua");
  }
  SESSION = {role:pickedRole, refId, nama};
  $("loginScreen").style.display="none"; $("app").style.display="block";
  $("userName").textContent = nama;
  $("userRole").textContent = ROLES.find(r=>r.key===pickedRole).nm + (pickedRole==="ortu" ? " · "+getSiswa(refId).nama : "");
  buildNav(); go("dashboard");
}
function logout(){ SESSION=null; $("app").style.display="none"; $("loginScreen").style.display="flex"; $("pinInput").value=""; }
$("pinInput").addEventListener("keydown",e=>{ if(e.key==="Enter") doLogin(); });

// ---------- NAVIGATION ----------
// Menu Manajemen: akademik (Course) + keuangan (Finance) dalam satu aplikasi.
const MENUS = {
  manajemen: [
    {id:"dashboard", nm:"Dashboard", ic:"📊"},
    {id:"siswa", nm:"Data Siswa", ic:"🎒"},
    {id:"tutor", nm:"Data Tutor", ic:"👨‍🏫"},
    {id:"kelas", nm:"Kelas & Jadwal", ic:"🗓️"},
    {id:"presensi", nm:"Presensi", ic:"✅"},
    {id:"nilai", nm:"Buku Nilai", ic:"📝"},
    {id:"psb", nm:"Pendaftaran (PSB)", ic:"🪪"},
    {id:"pengumuman", nm:"Pengumuman", ic:"📣"},
    {id:"laporan", nm:"Laporan Akademik", ic:"📈"},
    {sep:"Keuangan"},
    {id:"tagihan", nm:"Tagihan SPP", ic:"💳"},
    {id:"fin_dashboard", nm:"Dashboard Keuangan", ic:"💰", fin:"dashboard"},
    {id:"pemasukan", nm:"Pemasukan", ic:"⬇️", fin:"payments"},
    {id:"pengeluaran", nm:"Pengeluaran", ic:"⬆️", fin:"expenses"},
    {id:"fee", nm:"Fee Mengajar", ic:"🧾", fin:"teaching"},
    {id:"profit", nm:"Profit Sharing", ic:"🤝", fin:"profit"},
    {id:"lapkeu", nm:"Laporan Keuangan", ic:"🗂️", fin:"reports"},
    {id:"setkeu", nm:"Pengaturan Keuangan", ic:"🧮", fin:"settings"},
    {sep:"Sistem"},
    {id:"pengaturan", nm:"Pengaturan & Backup", ic:"⚙️"}
  ],
  tutor: [
    {id:"dashboard", nm:"Dashboard", ic:"📊"},
    {id:"presensi", nm:"Presensi", ic:"✅"},
    {id:"nilai", nm:"Buku Nilai", ic:"📝"},
    {id:"tugas", nm:"Tugas", ic:"📋"},
    {id:"materi", nm:"Materi / LMS", ic:"📚"},
    {id:"honor", nm:"Fee Saya", ic:"🧾"},
    {id:"pengumuman", nm:"Pengumuman", ic:"📣"}
  ],
  siswa: [
    {id:"dashboard", nm:"Dashboard", ic:"📊"},
    {id:"jadwal", nm:"Jadwal Saya", ic:"🗓️"},
    {id:"tugas", nm:"Tugas", ic:"📋"},
    {id:"nilai", nm:"Nilai Saya", ic:"📝"},
    {id:"materi", nm:"Materi", ic:"📚"},
    {id:"pengumuman", nm:"Pengumuman", ic:"📣"}
  ],
  ortu: [
    {id:"dashboard", nm:"Dashboard", ic:"📊"},
    {id:"progres", nm:"Progres Anak", ic:"⭐"},
    {id:"keuangan", nm:"Pembayaran", ic:"💰"},
    {id:"pengumuman", nm:"Pengumuman", ic:"📣"}
  ]
};
const menuItems = () => MENUS[SESSION.role].filter(m=>!m.sep);
function buildNav(){
  const items = MENUS[SESSION.role];
  $("navMenu").innerHTML = items.map(m=> m.sep
    ? `<div class="nav-sep">${esc(m.sep)}</div>`
    : `<button class="nav-item" data-p="${m.id}" onclick="go('${m.id}')"><span class="ic">${m.ic}</span>${m.nm}</button>`).join("");
  const flat = menuItems();
  $("mobNav").innerHTML = flat.slice(0,4).map(m=>`<button data-p="${m.id}" onclick="go('${m.id}')"><span class="ic">${m.ic}</span>${m.nm.split(" ")[0]}</button>`).join("")
    + (flat.length>4 ? `<button onclick="mobMore()"><span class="ic">☰</span>Lainnya</button>` : (flat[4]?`<button data-p="${flat[4].id}" onclick="go('${flat[4].id}')"><span class="ic">${flat[4].ic}</span>${flat[4].nm.split(" ")[0]}</button>`:""));
}
function mobMore(){
  const items = MENUS[SESSION.role];
  const firstIds = menuItems().slice(0,4).map(m=>m.id);
  openModal(`<h3>Menu Lainnya</h3>` + items.filter(m=>m.sep || !firstIds.includes(m.id)).map(m=> m.sep
    ? `<div class="nav-sep" style="color:var(--muted);padding:8px 2px 6px">${esc(m.sep)}</div>`
    : `<button class="btn btn-light btn-block" style="margin-bottom:8px;justify-content:flex-start" onclick="closeModal();go('${m.id}')">${m.ic} ${m.nm}</button>`).join(""));
}
function go(page){
  if(!SESSION) return;
  currentPage = page;
  payDateFilter = "";
  document.querySelectorAll("[data-p]").forEach(b=>b.classList.toggle("active", b.dataset.p===page));
  const meta = menuItems().find(m=>m.id===page);
  $("pageTitle").textContent = meta ? meta.nm : page;
  $("pageDesc").textContent = "";
  $("topActions").innerHTML = "";
  const finRoot = $("finRoot");
  if(meta && meta.fin && SESSION.role==="manajemen"){
    // Halaman modul keuangan: tampilkan section Finance yang sesuai.
    $("pageContent").style.display = "none";
    finRoot.style.display = "block";
    finRoot.querySelectorAll(".section").forEach(x=>x.classList.toggle("active", x.id===meta.fin));
    setDesc(FIN_DESC[meta.fin]||"");
    renderAll();
  } else {
    finRoot.style.display = "none";
    $("pageContent").style.display = "";
    const fn = PAGES[SESSION.role + "_" + page];
    if (fn) fn(); else $("pageContent").innerHTML = '<div class="empty">Halaman tidak ditemukan.</div>';
  }
  persist();
  window.scrollTo({top:0});
}
const FIN_DESC = {
  dashboard:"Kas, waterfall dana, dan hak founder per periode",
  payments:"Catat SPP, pendaftaran, modul tambahan, dan saldo operasional bawaan",
  expenses:"Catat biaya operasional, growth, dan pembayaran fee/profit",
  teaching:"Fee mengajar otomatis dari jumlah siswa aktif per tutor",
  profit:"Simulasi & pembayaran profit sharing founder",
  reports:"Cetak laporan keuangan bulanan (A4 / PDF)",
  settings:"Persentase alokasi, fee default, dan saldo awal kas"
};
function setDesc(t){ $("pageDesc").textContent = t; }
function setActions(html){ $("topActions").innerHTML = html; }

// ---------- SHARED RENDER ----------
function annList(target){
  const list = DB.pengumuman.filter(a=>!target || a.target==="Semua" || a.target===target).sort((a,b)=>b.tanggal.localeCompare(a.tanggal));
  if(!list.length) return '<div class="empty"><span class="ic">📣</span>Belum ada pengumuman.</div>';
  return list.map(a=>`<div class="ann"><b>${esc(a.judul)}</b><div class="meta">${fmtDate(a.tanggal)} · Target: ${esc(a.target)}</div><p>${esc(a.isi)}</p></div>`).join("");
}
function kelasHariIni(filterTutor){
  return DB.kelas.filter(k=>k.hari.includes(namaHari) && (!filterTutor || k.tutorId===filterTutor));
}
function jadwalTable(list){
  if(!list.length) return '<div class="empty"><span class="ic">🗓️</span>Tidak ada kelas.</div>';
  return `<div class="tbl-wrap"><table><thead><tr><th>Kelas</th><th>Level</th><th>Tutor</th><th>Hari</th><th>Jam</th><th>Lokasi</th></tr></thead><tbody>`+
    list.map(k=>`<tr><td><b>${esc(k.nama)}</b> ${jenisPill(k)}</td><td><span class="pill info">${esc(k.level)}</span></td><td>${esc(getTutor(k.tutorId)?.nama||"—")}</td><td>${k.hari.join(", ")}</td><td>${esc(k.jam)}</td><td>${esc(k.lokasi)}</td></tr>`).join("")+`</tbody></table></div>`;
}

// Tautan "lihat" di kartu ringkasan dashboard → langsung ke rincian datanya.
function lihatLink(js){ return ` <a href="#" class="stat-link" onclick="${js};return false">lihat</a>`; }
function lihatSiswaAktif(){ go('siswa'); if($("stSiswa")){ $("stSiswa").value="Aktif"; filterSiswa(); } }
function lihatKasMasuk(){ go('pemasukan'); payDateFilter = bulanIni; renderPayments(); }
function lihatSppBelum(){ tagihanBulan = bulanIni; tagihanFilter = "Belum"; go('tagihan'); }

// ---------- PAGES ----------
const PAGES = {};

/* ========== MANAJEMEN ========== */
PAGES.manajemen_dashboard = () => {
  setDesc("Ringkasan operasional " + DB.settings.nama);
  syncFinance();
  const aktif = DB.siswa.filter(s=>s.status==="Aktif").length;
  // Angka keuangan diambil dari buku kas modul Keuangan (satu sumber data).
  const ditagih = activeStudents(bulanIni);
  const belumList = ditagih.filter(st=>!statusForStudent(st,bulanIni).isPaid);
  const kasMasuk = monthCashIn(bulanIni);
  const nTrx = state.payments.filter(p=>monthOf(p.date)===bulanIni).length;
  const tanpaKelas = DB.siswa.filter(s=>s.status==="Aktif" && !getKelas(s.kelasId)?.tutorId).length;
  const kToday = kelasHariIni();
  $("pageContent").innerHTML = `
    ${DB._migratedFromFinance ? `<div class="card" style="border-left:4px solid var(--ok)"><b>✓ Data HD Junior Finance lama ditemukan di browser ini dan sudah digabungkan.</b><p style="font-size:13px;color:var(--muted);margin-top:4px">Periksa Data Siswa (NIS, level, orang tua) dan Kelas & Jadwal untuk melengkapi data yang dulu tidak ada di aplikasi Finance. <button class="btn btn-sm btn-light" onclick="delete DB._migratedFromFinance;go('dashboard')">Tutup pesan</button></p></div>` : ""}
    ${tanpaKelas ? `<div class="card" style="border-left:4px solid var(--warn)"><b>⚠️ ${tanpaKelas} siswa aktif belum punya kelas/tutor.</b><p style="font-size:13px;color:var(--muted);margin-top:4px">Fee mengajar dihitung dari tutor kelas siswa. Tempatkan siswa ke kelas yang punya tutor agar fee mengajar akurat. <button class="btn btn-sm btn-light" onclick="go('siswa')">Buka Data Siswa</button></p></div>` : ""}
    <div class="stat-grid">
      <div class="stat gold"><div class="lb">Siswa Aktif</div><div class="vl">${aktif}</div><div class="sub">dari ${DB.siswa.length} total terdaftar ·${lihatLink("lihatSiswaAktif()")}</div></div>
      <div class="stat blue"><div class="lb">Kelas Berjalan</div><div class="vl">${DB.kelas.length}</div><div class="sub">${DB.tutor.filter(t=>t.status==="Aktif").length} tutor aktif ·${lihatLink("go('kelas')")}</div></div>
      <div class="stat green"><div class="lb">Kas Masuk Bulan Ini</div><div class="vl" style="font-size:20px">${rupiah(kasMasuk)}</div><div class="sub">${nTrx} transaksi pemasukan ·${lihatLink("lihatKasMasuk()")}</div></div>
      <div class="stat red"><div class="lb">SPP Belum Lunas</div><div class="vl">${belumList.length}</div><div class="sub">dari ${ditagih.length} siswa · ${bulanIni} ·${lihatLink("lihatSppBelum()")}</div></div>
    </div>
    <div class="grid2">
      <div class="card"><h3>🗓️ Kelas Hari Ini (${namaHari})</h3>${jadwalTable(kToday)}</div>
      <div class="card"><h3>📣 Pengumuman Terbaru <button class="btn btn-sm btn-light" onclick="go('pengumuman')">Kelola</button></h3>${annList()}</div>
    </div>
    <div class="card"><h3>⭐ Progres Siswa</h3>${progressTable()}</div>`;
};
function progressTable(){
  const rows = DB.nilai.map(n=>{
    const s=getSiswa(n.siswaId); if(!s) return "";
    const a=avg(n), pct=attendPct(n.siswaId);
    return `<tr><td><div style="display:flex;gap:9px;align-items:center"><span class="avatar">${esc((s.nama||"?")[0])}</span><div><b>${esc(s.nama)}</b><br><small style="color:var(--muted)">${esc(getKelas(s.kelasId)?.nama||"")} · ${esc(n.periode)}</small></div></div></td>
      <td>${stars(a)}</td><td><b>${a}</b></td>
      <td style="min-width:120px"><div class="progress"><i style="width:${pct??0}%"></i></div><small style="color:var(--muted)">${pct===null?"—":pct+"% hadir"}</small></td></tr>`;
  }).join("");
  return rows ? `<div class="tbl-wrap"><table><thead><tr><th>Siswa</th><th>Rating</th><th>Rata-rata</th><th>Kehadiran</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty">Belum ada data nilai.</div>';
}

// --- Data Siswa (CRUD) ---
// Perbaikan: pencarian tidak lagi menggambar ulang seluruh halaman (dulu kursor
// hilang setiap mengetik satu huruf).
PAGES.manajemen_siswa = () => {
  setDesc("Kelola database peserta kursus — data ini juga dipakai modul Keuangan");
  setActions(`<button class="btn btn-light" onclick="go('kelas')">🎓 Kelola Level</button> <button class="btn btn-gold" onclick="formSiswa()">+ Tambah Siswa</button>`);
  $("pageContent").innerHTML = `
    <div class="card">
      <div class="search-row">
        <input id="qSiswa" placeholder="🔍 Cari nama / NIS / kelas..." oninput="filterSiswa()">
        <select id="lvlSiswa" onchange="filterSiswa()"><option value="">Semua Level</option>${DB.levels.map(l=>`<option>${esc(l)}</option>`).join("")}</select>
        <select id="stSiswa" onchange="filterSiswa()"><option value="">Semua Status</option>${["Aktif","Cuti","Lulus","Berhenti"].map(x=>`<option>${x}</option>`).join("")}</select>
      </div>
      <div class="tbl-wrap"><table><thead><tr><th>NIS</th><th>Nama</th><th>Kelas / Tutor</th><th>Orang Tua</th><th>Akses Login</th><th>SPP/bln</th><th>Status</th><th></th></tr></thead><tbody id="siswaRows"></tbody></table></div>
      <div id="siswaCount" style="font-size:12px;color:var(--muted);margin-top:8px"></div>
    </div>`;
  filterSiswa();
};
function filterSiswa(){
  const q=($("qSiswa")?.value||"").toLowerCase(), lvl=$("lvlSiswa")?.value||"", st=$("stSiswa")?.value||"";
  const list = DB.siswa.filter(s=>{
    const k=getKelas(s.kelasId);
    return (!q || [s.nama,s.nis,k?.nama,s.ortu].join(" ").toLowerCase().includes(q)) && (!lvl || s.level===lvl) && (!st || s.status===st);
  });
  $("siswaRows").innerHTML = list.map(s=>{
    const k=getKelas(s.kelasId), t=getTutor(k?.tutorId);
    return `<tr>
        <td><b>${esc(s.nis)}</b></td>
        <td>${esc(s.nama)}<br><small style="color:var(--muted)">${esc(s.level)}</small></td>
        <td>${esc(k?.nama||"—")}<br><small style="color:${t?"var(--muted)":"var(--bad)"}">${t?esc(t.nama):(s.status==="Aktif"?"⚠️ belum ada tutor":"")}</small></td>
        <td>${esc(s.ortu)}<br><a class="wa-link" href="${waUrl(s.hp,"Assalamualaikum, kami dari "+DB.settings.nama)}" target="_blank" rel="noopener">💬 WhatsApp</a></td>
        <td style="font-size:12px">🔑 Siswa: <b>${esc(s.pinSiswa||"—")}</b> · Ortu: <b>${esc(s.pinOrtu||"—")}</b><br>
          <a class="wa-link" target="_blank" rel="noopener" href="${waUrl(s.hp, "Assalamualaikum "+(s.ortu||"Bapak/Ibu")+", berikut akses login aplikasi "+DB.settings.nama+" untuk ananda "+s.nama+":\n\n• NIS: "+s.nis+"\n• PIN Siswa: "+(s.pinSiswa||"-")+"\n• PIN Orang Tua: "+(s.pinOrtu||"-")+"\n\nMohon PIN tidak dibagikan ke pihak lain. Terima kasih 🙏")}">📤 Kirim Akses</a></td>
        <td>${rupiah(s.spp)}${s.mulaiSpp?`<br><small style="color:var(--muted)">mulai ${esc(s.mulaiSpp)}</small>`:""}</td>
        <td><span class="pill ${s.status==="Aktif"?"ok":"warn"}">${esc(s.status)}</span>${s.status!=="Aktif"&&s.berhentiSpp?`<br><small style="color:var(--muted)">stop ${esc(s.berhentiSpp)}</small>`:""}</td>
        <td style="white-space:nowrap"><button class="btn btn-sm btn-light" onclick="formSiswa('${s.id}')">Edit</button> <button class="btn btn-sm btn-danger" onclick="delItem('siswa','${s.id}')">Hapus</button></td>
      </tr>`;}).join("") || '<tr><td colspan="8"><div class="empty">Tidak ada data cocok.</div></td></tr>';
  $("siswaCount").textContent = `${list.length} dari ${DB.siswa.length} siswa · ${DB.siswa.filter(s=>s.status==="Aktif").length} aktif`;
}
function formSiswa(id){
  if(!DB.levels.length){ toast("Buat level dulu: menu Kelas & Jadwal → Kelola Level."); return; }
  editingId = id||null;
  const s = id ? getSiswa(id) : {nis:nextNIS(), nama:"", level:DB.levels[0], kelasId:"", ortu:"", hp:"", status:"Aktif", spp:DB.fin.settings.spp, tglDaftar:iso(today), mulaiSpp:bulanIni, berhentiSpp:"", pinSiswa:genPin(), pinOrtu:genPin()};
  openModal(`<h3>${id?"Edit":"Tambah"} Siswa</h3>
    <div class="row">
      <div class="field"><label>NIS (otomatis)</label><input id="f_nis" value="${esc(s.nis)}"></div>
      <div class="field"><label>Status</label><select id="f_status" onchange="$('f_stopWrap').style.display=this.value==='Aktif'?'none':'block'">${["Aktif","Cuti","Lulus","Berhenti"].map(x=>`<option ${x===s.status?"selected":""}>${x}</option>`).join("")}</select></div>
    </div>
    <div class="field"><label>Nama Lengkap</label><input id="f_nama" value="${esc(s.nama)}"></div>
    <div class="row">
      <div class="field"><label>Level</label><select id="f_level">${DB.levels.map(l=>`<option ${l===s.level?"selected":""}>${esc(l)}</option>`).join("")}</select></div>
      <div class="field"><label>Kelas (menentukan tutor & fee mengajar)</label><select id="f_kelas"><option value="">— belum ditempatkan —</option>${DB.kelas.map(k=>`<option value="${k.id}" ${k.id===s.kelasId?"selected":""}>${esc(k.nama)}${getTutor(k.tutorId)?" · "+esc(getTutor(k.tutorId).nama):""}</option>`).join("")}</select></div>
    </div>
    <div class="row">
      <div class="field"><label>Nama Orang Tua/Wali</label><input id="f_ortu" value="${esc(s.ortu)}"></div>
      <div class="field"><label>No. WhatsApp (62...)</label><input id="f_hp" value="${esc(s.hp)}"></div>
    </div>
    <div class="row">
      <div class="field"><label>SPP per Bulan (Rp)</label><input id="f_spp" type="number" min="0" value="${Number(s.spp)||0}"></div>
      <div class="field"><label>Mulai ditagih SPP (bulan)</label><input id="f_mulai" type="month" value="${esc(s.mulaiSpp||"")}"></div>
    </div>
    <div class="field" id="f_stopWrap" style="display:${s.status==="Aktif"?"none":"block"}"><label>Tidak ditagih lagi mulai bulan</label><input id="f_stop" type="month" value="${esc(s.berhentiSpp||bulanIni)}">
      <small style="color:var(--muted)">Bulan sebelum ini tetap dihitung di laporan keuangan, jadi laporan bulan lalu tidak berubah.</small></div>
    <div class="row">
      <div class="field"><label>PIN Login Siswa</label><input id="f_pinsiswa" value="${esc(s.pinSiswa||genPin())}" maxlength="6"></div>
      <div class="field"><label>PIN Login Orang Tua</label><input id="f_pinortu" value="${esc(s.pinOrtu||genPin())}" maxlength="6"></div>
    </div>
    <p style="font-size:12px;color:var(--muted);margin:-6px 0 12px">Kosongkan "Mulai ditagih" bila siswa sudah ditagih sejak lama. PIN dibuat otomatis dan boleh diganti.</p>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="saveSiswa()">Simpan</button></div>`);
}
function nextNIS(){ return nextNISIn(DB); }
function saveSiswa(){
  const d = {nis:$("f_nis").value.trim().toUpperCase(), nama:$("f_nama").value.trim(), level:$("f_level").value, kelasId:$("f_kelas").value, ortu:$("f_ortu").value.trim(), hp:$("f_hp").value.trim(), status:$("f_status").value, spp:Number($("f_spp").value)||0, mulaiSpp:$("f_mulai").value, pinSiswa:$("f_pinsiswa").value.trim(), pinOrtu:$("f_pinortu").value.trim()};
  if(!d.nama){ toast("Nama wajib diisi."); return; }
  if(!d.nis){ toast("NIS wajib diisi."); return; }
  if(DB.siswa.some(x=>x.id!==editingId && (x.nis||"").toUpperCase()===d.nis)){ toast("NIS "+d.nis+" sudah dipakai siswa lain."); return; }
  if(d.spp<0){ toast("SPP tidak boleh negatif."); return; }
  d.berhentiSpp = d.status==="Aktif" ? "" : ($("f_stop").value || bulanIni);
  if(d.mulaiSpp && d.berhentiSpp && d.berhentiSpp<=d.mulaiSpp && d.status!=="Aktif"){ /* tidak pernah ditagih: diperbolehkan */ }
  if(editingId){ Object.assign(getSiswa(editingId), d); toast("Data siswa diperbarui ✓"); }
  else { DB.siswa.push({id:uid("S"), tglDaftar:iso(today), ...d}); toast("Siswa baru ditambahkan ✓"); }
  closeModal(); go("siswa");
}
// Cegah penghapusan data yang masih dipakai (agar laporan keuangan & relasi tidak rusak).
function deleteBlocker(type,id){
  if(type==="siswa"){
    const n = (DB.fin.payments||[]).filter(p=>p.studentId===id).length;
    if(n) return `Siswa ini punya ${n} transaksi keuangan. Ubah statusnya menjadi "Berhenti" agar riwayat keuangan tetap utuh.`;
  }
  if(type==="tutor"){
    const k = DB.kelas.filter(x=>x.tutorId===id).length;
    if(k) return `Tutor ini masih mengampu ${k} kelas. Pindahkan kelasnya ke tutor lain dulu.`;
    const e = (DB.fin.expenses||[]).filter(x=>x.recipientId===id).length;
    if(e) return `Tutor ini tercatat sebagai penerima ${e} pembayaran. Ubah statusnya menjadi "Nonaktif".`;
    if(id==="teacher_hanny"||id==="teacher_dhea") return "Founder dipakai perhitungan Management Fee & Profit Sharing. Ubah status menjadi Nonaktif bila perlu.";
  }
  if(type==="kelas"){
    const n = DB.siswa.filter(s=>s.kelasId===id).length;
    if(n) return `Masih ada ${n} siswa di kelas ini. Pindahkan siswanya dulu.`;
  }
  return "";
}
function delItem(type, id){
  const why = deleteBlocker(type,id);
  if(why){ openModal(`<h3>Tidak bisa dihapus</h3><p style="color:var(--muted);font-size:13.5px">${esc(why)}</p><div class="modal-actions"><button class="btn btn-primary" onclick="closeModal()">Mengerti</button></div>`); return; }
  openModal(`<h3>Hapus Data?</h3><p style="color:var(--muted);font-size:13.5px">Data yang dihapus tidak dapat dikembalikan.</p>
  <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-danger" onclick="confirmDel('${type}','${id}')">Ya, Hapus</button></div>`);
}
function confirmDel(type,id){
  DB[type] = DB[type].filter(x=>x.id!==id);
  // Bersihkan data turunan yang tidak berarti tanpa induknya.
  if(type==="siswa"){
    DB.nilai = DB.nilai.filter(n=>n.siswaId!==id);
    DB.presensi.forEach(p=>{ delete p.records[id]; });
  }
  if(type==="kelas"){ DB.tugas = DB.tugas.filter(t=>t.kelasId!==id); DB.materi = DB.materi.filter(m=>m.kelasId!==id); }
  closeModal(); toast("Data dihapus."); go(currentPage);
}

// --- Data Tutor ---
PAGES.manajemen_tutor = () => {
  setDesc("Kelola data pengajar, PIN login, dan fee mengajar per siswa");
  setActions(`<button class="btn btn-gold" onclick="formTutor()">+ Tambah Tutor</button>`);
  syncFinance();
  $("pageContent").innerHTML = `<div class="card"><div class="tbl-wrap"><table>
    <thead><tr><th>Nama</th><th>Jenis & Fee</th><th>Kelas Diampu</th><th>Kontak</th><th>Akses Login</th><th>Status</th><th></th></tr></thead><tbody>
    ${DB.tutor.map(t=>{
      const kls = DB.kelas.filter(k=>k.tutorId===t.id).map(k=>esc(k.nama)).join(", ")||"—";
      const nS = teacherStudentCount(t.id, bulanIni);
      return `<tr><td><div style="display:flex;gap:9px;align-items:center"><span class="avatar">${esc((t.nama||"T").replace(/^(Mr\.?|Ms\.?|Mrs\.?)\s*/i,"")[0]||"T")}</span><div><b>${esc(t.nama)}</b><br><small style="color:var(--muted)">${esc(t.spesialisasi||"")}</small></div></div></td>
      <td><span class="pill ${t.jenis==="founder"?"gold":"info"}">${t.jenis==="founder"?"Founder":"Guru Reguler"}</span><br><small>${rupiah(t.feeSiswa)}/siswa · ${nS} siswa</small></td>
      <td>${kls}</td>
      <td>${t.hp?`<a class="wa-link" href="${waUrl(t.hp,"")}" target="_blank" rel="noopener">💬 WhatsApp</a>`:'<small style="color:var(--muted)">—</small>'}</td>
      <td style="font-size:12px">🔑 PIN: <b>${esc(t.pin||"—")}</b><br>
        <a class="wa-link" target="_blank" rel="noopener" href="${waUrl(t.hp, "Assalamualaikum "+t.nama+", berikut akses login aplikasi "+DB.settings.nama+":\n\n• Peran: Tutor\n• Pilih nama: "+t.nama+"\n• PIN: "+(t.pin||"-")+"\n\nMohon PIN tidak dibagikan ke pihak lain. Terima kasih 🙏")}">📤 Kirim Akses</a></td>
      <td><span class="pill ${t.status==="Aktif"?"ok":"gray"}">${esc(t.status)}</span></td>
      <td style="white-space:nowrap"><button class="btn btn-sm btn-light" onclick="formTutor('${t.id}')">Edit</button> <button class="btn btn-sm btn-danger" onclick="delItem('tutor','${t.id}')">Hapus</button></td></tr>`;
    }).join("") || '<tr><td colspan="7"><div class="empty">Belum ada tutor.</div></td></tr>'}
  </tbody></table></div></div>`;
};
function formTutor(id){
  editingId=id||null;
  const t = id ? getTutor(id) : {nama:"", hp:"", spesialisasi:"", status:"Aktif", pin:genPin(), jenis:"regular", feeSiswa:DB.fin.settings.regularFee};
  openModal(`<h3>${id?"Edit":"Tambah"} Tutor</h3>
    <div class="field"><label>Nama Lengkap</label><input id="f_nama" value="${esc(t.nama)}" placeholder="Mr./Ms. ..."></div>
    <div class="row">
      <div class="field"><label>Spesialisasi / Catatan</label><input id="f_spes" value="${esc(t.spesialisasi)}"></div>
      <div class="field"><label>No. WhatsApp</label><input id="f_hp" value="${esc(t.hp)}"></div>
    </div>
    <div class="row">
      <div class="field"><label>Jenis Pengajar</label><select id="f_jenis" onchange="$('f_fee').value=this.value==='founder'?DB.fin.settings.founderFee:DB.fin.settings.regularFee"><option value="regular" ${t.jenis!=="founder"?"selected":""}>Guru Reguler</option><option value="founder" ${t.jenis==="founder"?"selected":""}>Founder</option></select></div>
      <div class="field"><label>Fee per Siswa / Bulan (Rp)</label><input id="f_fee" type="number" min="0" value="${Number(t.feeSiswa)||0}"></div>
    </div>
    <div class="row">
      <div class="field"><label>Status</label><select id="f_status">${["Aktif","Nonaktif"].map(x=>`<option ${x===t.status?"selected":""}>${x}</option>`).join("")}</select></div>
      <div class="field"><label>PIN Login Tutor</label><input id="f_pin" value="${esc(t.pin||genPin())}" maxlength="6"></div>
    </div>
    <p style="font-size:12px;color:var(--muted);margin:-6px 0 12px">Fee mengajar bulanan = fee per siswa × jumlah siswa aktif di kelas yang diampu.</p>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="saveTutor()">Simpan</button></div>`);
}
function saveTutor(){
  const d={nama:$("f_nama").value.trim(), spesialisasi:$("f_spes").value.trim(), hp:$("f_hp").value.trim(), status:$("f_status").value, pin:$("f_pin").value.trim(), jenis:$("f_jenis").value, feeSiswa:Number($("f_fee").value)||0};
  if(!d.nama){ toast("Nama wajib diisi."); return; }
  if(!d.pin){ toast("PIN wajib diisi."); return; }
  if(DB.tutor.some(t=>t.id!==editingId && t.nama.trim().toLowerCase()===d.nama.toLowerCase())){ toast("Nama tutor tersebut sudah terdaftar."); return; }
  if(d.feeSiswa<=0){ toast("Fee per siswa harus lebih dari 0."); return; }
  if(editingId) Object.assign(getTutor(editingId), d); else DB.tutor.push({id:uid("T"), ...d});
  closeModal(); toast("Data tutor disimpan ✓"); go("tutor");
}

// --- Kelas & Jadwal ---
PAGES.manajemen_kelas = () => {
  setDesc("Kelola kelas, jadwal, dan penempatan tutor");
  setActions(`<button class="btn btn-gold" onclick="formKelas()">+ Tambah Kelas</button>`);
  $("pageContent").innerHTML = `<div class="card"><div class="tbl-wrap"><table>
    <thead><tr><th>Kelas</th><th>Jenis</th><th>Level</th><th>Tutor</th><th>Jadwal</th><th>Lokasi</th><th>Siswa</th><th></th></tr></thead><tbody>
    ${DB.kelas.map(k=>{
      const n = DB.siswa.filter(s=>s.kelasId===k.id && s.status==="Aktif").length;
      return `<tr><td><b>${esc(k.nama)}</b></td><td>${jenisPill(k)}</td><td><span class="pill info">${esc(k.level)}</span></td>
      <td>${esc(getTutor(k.tutorId)?.nama||"—")}</td><td>${k.hari.join(", ")}<br><small style="color:var(--muted)">${esc(k.jam)}</small></td>
      <td>${esc(k.lokasi)}</td><td><b>${n}</b>/${k.kapasitas}</td>
      <td style="white-space:nowrap"><button class="btn btn-sm btn-light" onclick="formKelas('${k.id}')">Edit</button> <button class="btn btn-sm btn-danger" onclick="delItem('kelas','${k.id}')">Hapus</button></td></tr>`;
    }).join("")}
  </tbody></table></div></div>
  <div class="card"><h3>🎓 Kelola Level / Program <button class="btn btn-sm btn-gold" onclick="formLevel()">+ Tambah Level</button></h3>
    <div class="tbl-wrap"><table><thead><tr><th>Level / Program</th><th>Dipakai oleh</th><th></th></tr></thead><tbody>
    ${DB.levels.map((l,i)=>{
      const nK=DB.kelas.filter(k=>k.level===l).length, nS=DB.siswa.filter(s=>s.level===l).length, nP=DB.pendaftar.filter(p=>p.level===l).length;
      return `<tr><td><b>${esc(l)}</b></td><td style="font-size:12.5px;color:var(--muted)">${nK} kelas · ${nS} siswa · ${nP} pendaftar</td>
      <td style="white-space:nowrap"><button class="btn btn-sm btn-light" onclick="formLevel(${i})">Edit</button> <button class="btn btn-sm btn-danger" onclick="delLevel(${i})">Hapus</button></td></tr>`;
    }).join("")}
    </tbody></table></div>
  </div>
  <div class="card"><h3>🏷️ Kelola Jenis Kelas <button class="btn btn-sm btn-gold" onclick="formJenis()">+ Tambah Jenis</button></h3>
    ${DB.jenisKelas.length ? `<div class="tbl-wrap"><table><thead><tr><th>Jenis Kelas</th><th>Dipakai oleh</th><th></th></tr></thead><tbody>
    ${DB.jenisKelas.map((j,i)=>{
      const nK=DB.kelas.filter(k=>k.jenis===j).length;
      return `<tr><td><b>${esc(j)}</b></td><td style="font-size:12.5px;color:var(--muted)">${nK} kelas</td>
      <td style="white-space:nowrap"><button class="btn btn-sm btn-light" onclick="formJenis(${i})">Edit</button> <button class="btn btn-sm btn-danger" onclick="delJenis(${i})">Hapus</button></td></tr>`;
    }).join("")}
    </tbody></table></div>` : `<div class="empty"><span class="ic">🏷️</span>Belum ada jenis kelas. Contoh yang umum: Kelas Reguler, Kelas Ganti.</div>`}
  </div>
  <div class="card"><h3>🗓️ Jadwal Mingguan</h3>${weekGrid()}</div>`;
};
function formJenis(i){
  const isEdit = i!==undefined;
  openModal(`<h3>${isEdit?"Edit":"Tambah"} Jenis Kelas</h3>
    <div class="field"><label>Nama Jenis Kelas</label><input id="f_jns" value="${isEdit?esc(DB.jenisKelas[i]):""}" placeholder="Contoh: Kelas Reguler / Kelas Ganti"></div>
    ${isEdit?'<p style="font-size:12.5px;color:var(--muted);margin-bottom:10px">Perubahan nama otomatis diterapkan ke semua kelas yang memakai jenis ini.</p>':""}
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="saveJenis(${isEdit?i:""})">Simpan</button></div>`);
}
function saveJenis(i){
  const v=$("f_jns").value.trim();
  if(!v){ toast("Nama jenis wajib diisi."); return; }
  if(DB.jenisKelas.some((j,x)=>j===v && x!==i)){ toast("Jenis dengan nama itu sudah ada."); return; }
  if(i!==undefined){
    const old=DB.jenisKelas[i]; DB.jenisKelas[i]=v;
    DB.kelas.forEach(k=>{ if(k.jenis===old) k.jenis=v; });
    toast("Jenis kelas diperbarui ✓");
  } else { DB.jenisKelas.push(v); toast("Jenis kelas ditambahkan ✓"); }
  closeModal(); go("kelas");
}
function delJenis(i){
  const j=DB.jenisKelas[i];
  const pakai = DB.kelas.filter(k=>k.jenis===j).length;
  if(pakai){ toast("Tidak bisa dihapus: jenis masih dipakai "+pakai+" kelas."); return; }
  openModal(`<h3>Hapus Jenis "${esc(j)}"?</h3><p style="color:var(--muted);font-size:13.5px">Jenis ini belum dipakai kelas mana pun, aman dihapus.</p>
  <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-danger" onclick="(function(){DB.jenisKelas.splice(${i},1);closeModal();toast('Jenis dihapus.');go('kelas');})()">Ya, Hapus</button></div>`);
}
function formLevel(i){
  const isEdit = i!==undefined;
  openModal(`<h3>${isEdit?"Edit":"Tambah"} Level / Program</h3>
    <div class="field"><label>Nama Level / Program</label><input id="f_lvl" value="${isEdit?esc(DB.levels[i]):""}" placeholder="Contoh: Conversation Club"></div>
    ${isEdit?'<p style="font-size:12.5px;color:var(--muted);margin-bottom:10px">Perubahan nama otomatis diterapkan ke semua kelas, siswa, dan pendaftar yang memakai level ini.</p>':""}
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="saveLevel(${isEdit?i:""})">Simpan</button></div>`);
}
function saveLevel(i){
  const v=$("f_lvl").value.trim();
  if(!v){ toast("Nama level wajib diisi."); return; }
  if(DB.levels.some((l,x)=>l===v && x!==i)){ toast("Level dengan nama itu sudah ada."); return; }
  if(i!==undefined){
    const old=DB.levels[i]; DB.levels[i]=v;
    DB.kelas.forEach(k=>{ if(k.level===old) k.level=v; });
    DB.siswa.forEach(s=>{ if(s.level===old) s.level=v; });
    DB.pendaftar.forEach(p=>{ if(p.level===old) p.level=v; });
    toast("Level diperbarui ✓");
  } else { DB.levels.push(v); toast("Level ditambahkan ✓"); }
  closeModal(); go("kelas");
}
function delLevel(i){
  const l=DB.levels[i];
  const pakai = DB.kelas.filter(k=>k.level===l).length + DB.siswa.filter(s=>s.level===l).length + DB.pendaftar.filter(p=>p.level===l).length;
  if(pakai){ toast("Tidak bisa dihapus: level masih dipakai "+pakai+" data. Pindahkan dulu kelas/siswanya."); return; }
  openModal(`<h3>Hapus Level "${esc(l)}"?</h3><p style="color:var(--muted);font-size:13.5px">Level ini belum dipakai data mana pun, aman dihapus.</p>
  <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-danger" onclick="(function(){DB.levels.splice(${i},1);closeModal();toast('Level dihapus.');go('kelas');})()">Ya, Hapus</button></div>`);
}
function weekGrid(){
  const days=["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Minggu"];
  return `<div class="tbl-wrap"><table><thead><tr>${days.map(d=>`<th>${d}</th>`).join("")}</tr></thead><tbody><tr>
  ${days.map(d=>{
    const ks=DB.kelas.filter(k=>k.hari.includes(d));
    return `<td style="vertical-align:top;min-width:140px">${ks.map(k=>`<div style="background:${isGanti(k)?"var(--warn-soft)":"var(--sky)"};border-radius:9px;padding:7px 9px;margin-bottom:6px;font-size:12px"><b style="color:var(--navy)">${esc(k.nama)}</b> ${jenisPill(k)}<br><span style="color:var(--muted)">🕒 ${esc(k.jam)}</span>${SESSION.role==="manajemen"?` <button class="btn btn-sm" style="padding:1px 7px;font-size:11px;background:#fff;color:var(--blue)" onclick="editJam('${k.id}')">✎ jam</button>`:""}</div>`).join("")||'<small style="color:var(--muted)">—</small>'}</td>`;
  }).join("")}
  </tr></tbody></table></div>`;
}
function editJam(id){
  const k=getKelas(id); if(!k) return;
  openModal(`<h3>Ubah Jam — ${esc(k.nama)}</h3>
    <div class="field"><label>Jam Pertemuan (mis. 15.30–17.00)</label><input id="f_jam2" value="${esc(k.jam)}"></div>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="(function(){getKelas('${id}').jam=$('f_jam2').value.trim();closeModal();toast('Jam diperbarui ✓');go('kelas');})()">Simpan</button></div>`);
}
function formKelas(id){
  if(!DB.levels.length){ toast("Buat level dulu di kartu Kelola Level di bawah."); return; }
  editingId=id||null;
  const k = id ? getKelas(id) : {nama:"", jenis:DB.jenisKelas[0]||"", level:DB.levels[0], tutorId:"", hari:[], jam:"", lokasi:"", kapasitas:15};
  const days=["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Minggu"];
  openModal(`<h3>${id?"Edit":"Tambah"} Kelas</h3>
    <div class="row">
      <div class="field"><label>Nama Kelas</label><input id="f_nama" value="${esc(k.nama)}"></div>
      <div class="field"><label>Jenis Kelas</label><select id="f_jenis"><option value="">—</option>${DB.jenisKelas.map(j=>`<option ${j===k.jenis?"selected":""}>${j}</option>`).join("")}</select></div>
    </div>
    <div class="row">
      <div class="field"><label>Level</label><select id="f_level">${DB.levels.map(l=>`<option ${l===k.level?"selected":""}>${l}</option>`).join("")}</select></div>
      <div class="field"><label>Tutor</label><select id="f_tutor"><option value="">—</option>${DB.tutor.map(t=>`<option value="${t.id}" ${t.id===k.tutorId?"selected":""}>${esc(t.nama)}</option>`).join("")}</select></div>
    </div>
    <div class="field"><label>Hari Pertemuan</label><div class="chip-row" id="dayChips">${days.map(d=>`<button class="chip ${k.hari.includes(d)?'active':''}" data-day="${d}" onclick="this.classList.toggle('active')">${d}</button>`).join("")}</div></div>
    <div class="row">
      <div class="field"><label>Jam (mis. 15.30–17.00)</label><input id="f_jam" value="${esc(k.jam)}"></div>
      <div class="field"><label>Kapasitas</label><input id="f_kap" type="number" value="${k.kapasitas}"></div>
    </div>
    <div class="field"><label>Lokasi</label><input id="f_lok" value="${esc(k.lokasi)}"></div>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="saveKelas()">Simpan</button></div>`);
}
function saveKelas(){
  const hari=[...document.querySelectorAll("#dayChips .chip.active")].map(c=>c.dataset.day);
  const d={nama:$("f_nama").value.trim(), jenis:$("f_jenis").value, level:$("f_level").value, tutorId:$("f_tutor").value, hari, jam:$("f_jam").value.trim(), lokasi:$("f_lok").value.trim(), kapasitas:Number($("f_kap").value)||15};
  if(!d.nama){ toast("Nama kelas wajib diisi."); return; }
  if(editingId) Object.assign(getKelas(editingId), d); else DB.kelas.push({id:uid("K"), ...d});
  closeModal(); toast("Kelas disimpan ✓"); go("kelas");
}

// --- PRESENSI (dipakai manajemen & tutor) ---
function presensiPage(tutorId){
  setDesc("Rekap dan input kehadiran per pertemuan");
  const kls = DB.kelas.filter(k=>!tutorId || k.tutorId===tutorId);
  setActions(`<button class="btn btn-gold" onclick="formPresensi(${tutorId?`'${tutorId}'`:"null"})">+ Input Presensi</button>`);
  const rows = DB.presensi.filter(p=>kls.some(k=>k.id===p.kelasId)).sort((a,b)=>b.tanggal.localeCompare(a.tanggal));
  $("pageContent").innerHTML = `<div class="card"><div class="tbl-wrap"><table>
    <thead><tr><th>Tanggal</th><th>Kelas</th><th>Materi Pertemuan</th><th>Hadir</th><th>Izin/Sakit</th><th>Alpa</th><th></th></tr></thead><tbody>
    ${rows.map(p=>{
      const v=Object.values(p.records);
      const h=v.filter(x=>x==="H").length, is=v.filter(x=>x==="I"||x==="S").length, a=v.filter(x=>x==="A").length;
      return `<tr><td>${fmtDate(p.tanggal)}</td><td><b>${esc(getKelas(p.kelasId)?.nama||"—")}</b></td><td>${esc(p.materi)}</td>
      <td><span class="pill ok">${h}</span></td><td><span class="pill warn">${is}</span></td><td><span class="pill bad">${a}</span></td>
      <td><button class="btn btn-sm btn-danger" onclick="delItem('presensi','${p.id}')">Hapus</button></td></tr>`;
    }).join("") || '<tr><td colspan="7"><div class="empty"><span class="ic">✅</span>Belum ada data presensi.</div></td></tr>'}
  </tbody></table></div></div>`;
}
PAGES.manajemen_presensi = () => presensiPage(null);
PAGES.tutor_presensi = () => presensiPage(SESSION.refId);
function formPresensi(tutorId){
  const kls = DB.kelas.filter(k=>!tutorId || k.tutorId===tutorId);
  if(!kls.length){ toast("Belum ada kelas."); return; }
  openModal(`<h3>Input Presensi</h3>
    <div class="row">
      <div class="field"><label>Kelas</label><select id="f_kelas" onchange="renderAbsenRows()">${kls.map(k=>`<option value="${k.id}">${esc(k.nama)}</option>`).join("")}</select></div>
      <div class="field"><label>Tanggal</label><input id="f_tgl" type="date" value="${iso(today)}"></div>
    </div>
    <div class="field"><label>Materi Pertemuan</label><input id="f_materi" placeholder="Contoh: Speaking — Daily Activities"></div>
    <div id="absenRows"></div>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="savePresensi()">Simpan Presensi</button></div>`);
  renderAbsenRows();
}
function renderAbsenRows(){
  const kid=$("f_kelas").value;
  const anak=DB.siswa.filter(s=>s.kelasId===kid && s.status==="Aktif");
  $("absenRows").innerHTML = anak.length ? anak.map(s=>`
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid #EDF2F7">
      <span style="font-size:13.5px"><b>${esc(s.nama)}</b></span>
      <select data-sid="${s.id}" class="absen-sel" style="width:140px">
        <option value="H">✅ Hadir</option><option value="I">📝 Izin</option><option value="S">🤒 Sakit</option><option value="A">❌ Alpa</option>
      </select>
    </div>`).join("") : '<div class="empty">Tidak ada siswa aktif di kelas ini.</div>';
}
function savePresensi(){
  const records={};
  document.querySelectorAll(".absen-sel").forEach(s=>records[s.dataset.sid]=s.value);
  if(!Object.keys(records).length){ toast("Tidak ada siswa untuk dicatat."); return; }
  DB.presensi.push({id:uid("P"), kelasId:$("f_kelas").value, tanggal:$("f_tgl").value, materi:$("f_materi").value.trim()||"—", records});
  closeModal(); toast("Presensi tersimpan ✓"); go("presensi");
}

// --- BUKU NILAI (manajemen & tutor) ---
function nilaiPage(tutorId){
  setDesc("Penilaian 6 aspek: Speaking, Listening, Reading, Writing, Grammar, Vocabulary");
  const kls = DB.kelas.filter(k=>!tutorId || k.tutorId===tutorId);
  setActions(`<button class="btn btn-gold" onclick="formNilai(${tutorId?`'${tutorId}'`:"null"})">+ Input Nilai</button>`);
  const rows = DB.nilai.filter(n=>kls.some(k=>k.id===n.kelasId));
  $("pageContent").innerHTML = `<div class="card"><div class="tbl-wrap"><table>
    <thead><tr><th>Siswa</th><th>Kelas</th><th>Periode</th><th>Spk</th><th>Lis</th><th>Rea</th><th>Wri</th><th>Gra</th><th>Voc</th><th>Rata²</th><th></th></tr></thead><tbody>
    ${rows.map(n=>{
      const s=getSiswa(n.siswaId); const a=avg(n);
      return `<tr><td><b>${esc(s?.nama||"—")}</b></td><td>${esc(getKelas(n.kelasId)?.nama||"—")}</td><td>${esc(n.periode)}</td>
      <td>${n.speaking}</td><td>${n.listening}</td><td>${n.reading}</td><td>${n.writing}</td><td>${n.grammar}</td><td>${n.vocab}</td>
      <td><span class="pill ${a>=80?"ok":a>=70?"warn":"bad"}">${a}</span></td>
      <td style="white-space:nowrap"><button class="btn btn-sm btn-light" onclick="cetakRapor('${n.id}')">Rapor</button> <button class="btn btn-sm btn-gold" onclick="cetakSertifikat('${n.id}')">🏅 Sertifikat</button> <button class="btn btn-sm btn-light" onclick="formNilai(${tutorId?`'${tutorId}'`:"null"},'${n.id}')">Edit</button> <button class="btn btn-sm btn-danger" onclick="delItem('nilai','${n.id}')">Hapus</button></td></tr>`;
    }).join("") || '<tr><td colspan="11"><div class="empty"><span class="ic">📝</span>Belum ada nilai.</div></td></tr>'}
  </tbody></table></div></div>`;
}
PAGES.manajemen_nilai = () => nilaiPage(null);
PAGES.tutor_nilai = () => nilaiPage(SESSION.refId);
function formNilai(tutorId, id){
  editingId=id||null;
  const kls = DB.kelas.filter(k=>!tutorId || k.tutorId===tutorId);
  const n = id ? DB.nilai.find(x=>x.id===id) : {siswaId:"", kelasId:kls[0]?.id||"", periode:"Term 1", speaking:0,listening:0,reading:0,writing:0,grammar:0,vocab:0, catatan:""};
  const asp = [["speaking","Speaking"],["listening","Listening"],["reading","Reading"],["writing","Writing"],["grammar","Grammar"],["vocab","Vocabulary"]];
  openModal(`<h3>${id?"Edit":"Input"} Nilai</h3>
    <div class="row">
      <div class="field"><label>Kelas</label><select id="f_kelas" onchange="renderNilaiSiswa()">${kls.map(k=>`<option value="${k.id}" ${k.id===n.kelasId?"selected":""}>${esc(k.nama)}</option>`).join("")}</select></div>
      <div class="field"><label>Periode</label><input id="f_periode" value="${esc(n.periode)}"></div>
    </div>
    <div class="field"><label>Siswa</label><select id="f_siswa"></select></div>
    <div class="grid3" style="margin-bottom:6px">${asp.map(([k,l])=>`<div class="field"><label>${l}</label><input id="f_${k}" type="number" min="0" max="100" value="${n[k]}"></div>`).join("")}</div>
    <div class="field"><label>Catatan Tutor</label><textarea id="f_cat" rows="2">${esc(n.catatan)}</textarea></div>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="saveNilai()">Simpan</button></div>`);
  renderNilaiSiswa(n.siswaId);
}
function renderNilaiSiswa(sel){
  const kid=$("f_kelas").value;
  $("f_siswa").innerHTML = DB.siswa.filter(s=>s.kelasId===kid).map(s=>`<option value="${s.id}" ${s.id===sel?"selected":""}>${esc(s.nama)}</option>`).join("") || '<option value="">— tidak ada siswa —</option>';
}
function saveNilai(){
  const g=k=>Math.max(0,Math.min(100,Number($("f_"+k).value)||0));
  const d={siswaId:$("f_siswa").value, kelasId:$("f_kelas").value, periode:$("f_periode").value.trim()||"Term 1",
    speaking:g("speaking"),listening:g("listening"),reading:g("reading"),writing:g("writing"),grammar:g("grammar"),vocab:g("vocab"),catatan:$("f_cat").value.trim()};
  if(!d.siswaId){ toast("Pilih siswa dahulu."); return; }
  if(editingId) Object.assign(DB.nilai.find(x=>x.id===editingId), d); else DB.nilai.push({id:uid("N"), ...d});
  closeModal(); toast("Nilai disimpan ✓"); go("nilai");
}
function cetakRapor(nid){
  const n=DB.nilai.find(x=>x.id===nid); const s=getSiswa(n.siswaId); const k=getKelas(n.kelasId); const a=avg(n); const pct=attendPct(n.siswaId);
  const asp=[["Speaking",n.speaking],["Listening",n.listening],["Reading",n.reading],["Writing",n.writing],["Grammar",n.grammar],["Vocabulary",n.vocab]];
  openModal(`<div id="raporPrint">
    <div style="text-align:center;border-bottom:2.5px solid var(--navy);padding-bottom:12px;margin-bottom:14px">
      <img class="print-logo" src="${HD_LOGO}" alt=""><div style="font-family:var(--display);font-weight:700;font-size:15px;color:var(--navy)">${esc(DB.settings.nama)}</div>
      <div style="font-size:12px;color:var(--muted)">${esc(DB.settings.alamat)} · Laporan Hasil Belajar (${esc(n.periode)})</div>
    </div>
    <table style="min-width:0;font-size:13px;margin-bottom:12px">
      <tr><td style="border:none;padding:3px 0;width:110px;color:var(--muted)">Nama</td><td style="border:none;padding:3px 0"><b>${esc(s?.nama)}</b></td></tr>
      <tr><td style="border:none;padding:3px 0;color:var(--muted)">NIS / Kelas</td><td style="border:none;padding:3px 0">${esc(s?.nis)} — ${esc(k?.nama)}</td></tr>
      <tr><td style="border:none;padding:3px 0;color:var(--muted)">Kehadiran</td><td style="border:none;padding:3px 0">${pct===null?"—":pct+"%"}</td></tr>
    </table>
    <table style="min-width:0"><thead><tr><th>Aspek</th><th>Nilai</th><th>Predikat</th></tr></thead><tbody>
      ${asp.map(([l,v])=>`<tr><td>${l}</td><td><b>${v}</b></td><td>${v>=85?"A":v>=75?"B":v>=65?"C":"D"}</td></tr>`).join("")}
      <tr><td><b>Rata-rata</b></td><td><b>${a}</b></td><td>${stars(a)}</td></tr>
    </tbody></table>
    <div style="margin-top:12px;background:var(--sky);border-radius:10px;padding:10px 13px;font-size:13px"><b>Catatan Tutor:</b> ${esc(n.catatan||"—")}</div>
  </div>
  <div class="modal-actions no-print"><button class="btn btn-light" onclick="closeModal()">Tutup</button><button class="btn btn-primary" onclick="printModal()">🖨️ Cetak</button></div>`);
}

// --- KEUANGAN / SPP ---
// --- TAGIHAN SPP (memakai buku kas modul Keuangan) ---
// Tagihan tidak perlu "di-generate": setiap siswa yang ditagih pada bulan itu otomatis
// punya kewajiban SPP sebesar SPP-nya. Pembayaran dicatat sebagai pemasukan SPP.
let tagihanBulan = bulanIni, tagihanFilter = "";
PAGES.manajemen_tagihan = () => {
  setDesc("Status SPP per siswa — catat pembayaran, kirim pengingat, cetak bukti");
  setActions(`<button class="btn btn-light" onclick="go('pemasukan')">⬇️ Semua Pemasukan</button>`);
  syncFinance();
  const m = tagihanBulan;
  const rows = activeStudents(m).map(st=>({st, s:getSiswa(st.id), stat:statusForStudent(st,m)}));
  const lunas = rows.filter(r=>r.stat.isPaid), belum = rows.filter(r=>!r.stat.isPaid);
  const piutang = belum.reduce((a,r)=>a+Math.max(0,r.stat.due-r.stat.paid),0);
  const diterima = rows.reduce((a,r)=>a+r.stat.paid,0);
  const shown = tagihanFilter==="Lunas" ? lunas : tagihanFilter==="Belum" ? belum : rows;
  $("pageContent").innerHTML = `
    <div class="stat-grid">
      <div class="stat blue"><div class="lb">Siswa Ditagih</div><div class="vl">${rows.length}</div><div class="sub">periode ${esc(monthLabelID(m))}</div></div>
      <div class="stat green"><div class="lb">SPP Diterima</div><div class="vl" style="font-size:20px">${rupiah(diterima)}</div><div class="sub">${lunas.length} siswa lunas</div></div>
      <div class="stat red"><div class="lb">Piutang</div><div class="vl" style="font-size:20px">${rupiah(piutang)}</div><div class="sub">${belum.length} siswa belum lunas</div></div>
    </div>
    <div class="card">
      <div class="search-row" style="align-items:center">
        <input type="month" value="${esc(m)}" onchange="tagihanBulan=this.value||bulanIni;go('tagihan')" style="max-width:190px">
        <div class="chip-row" style="margin:0">
          ${[["","Semua"],["Belum","Belum Lunas"],["Lunas","Lunas"]].map(([v,l])=>`<button class="chip ${tagihanFilter===v?"active":""}" onclick="tagihanFilter='${v}';go('tagihan')">${l}</button>`).join("")}
        </div>
      </div>
      <div class="tbl-wrap"><table>
      <thead><tr><th>Siswa</th><th>Kelas</th><th>Tagihan</th><th>Dibayar</th><th>Sisa</th><th>Status</th><th></th></tr></thead><tbody>
      ${shown.map(({st,s,stat})=>{
        const sisa = Math.max(0,stat.due-stat.paid);
        const waTxt = `Assalamualaikum ${s?.ortu||"Bapak/Ibu"}, kami dari ${DB.settings.nama}. Mengingatkan pembayaran SPP a.n. ${st.name} bulan ${monthLabelID(m)} sebesar ${rupiah(sisa)}. Terima kasih 🙏`;
        return `<tr><td><b>${esc(st.name)}</b><br><small style="color:var(--muted)">${esc(s?.nis||"")}</small></td>
        <td>${esc(st.className||"—")}</td><td>${rupiah(stat.due)}</td><td>${rupiah(stat.paid)}</td><td><b>${sisa?rupiah(sisa):"—"}</b></td>
        <td><span class="pill ${stat.isPaid?"ok":stat.paid>0?"warn":"bad"}">${stat.isPaid?"Lunas":stat.paid>0?"Sebagian":"Belum"}</span></td>
        <td style="white-space:nowrap">
          ${stat.isPaid ? `<button class="btn btn-sm btn-light" onclick="generateReceipt('${st.id}','${m}')">🧾 Bukti</button>`
            : `<button class="btn btn-sm btn-primary" onclick="formBayarSpp('${st.id}','${m}')">✓ Catat Bayar</button> ${s?.hp?`<a class="btn btn-sm btn-light" href="${waUrl(s.hp, waTxt)}" target="_blank" rel="noopener">💬 Ingatkan</a>`:""}`}
        </td></tr>`;
      }).join("") || '<tr><td colspan="7"><div class="empty"><span class="ic">💳</span>Tidak ada siswa pada filter ini.</div></td></tr>'}
      </tbody></table></div>
    </div>`;
};
function formBayarSpp(studentId, m){
  syncFinance();
  const st = state.students.find(x=>x.id===studentId); if(!st) return;
  const stat = statusForStudent(st,m);
  openModal(`<h3>Catat Pembayaran SPP</h3>
    <p style="font-size:13px;color:var(--muted);margin-bottom:12px"><b>${esc(st.name)}</b> · SPP ${esc(monthLabelID(m))} · tagihan ${rupiah(stat.due)}${stat.paid?` (sudah dibayar ${rupiah(stat.paid)})`:""}</p>
    <div class="row">
      <div class="field"><label>Nominal (Rp)</label><input id="f_jml" type="number" min="1" value="${Math.max(0,stat.due-stat.paid)}"></div>
      <div class="field"><label>Tanggal Diterima</label><input id="f_tgl" type="date" value="${iso(today)}"></div>
    </div>
    <div class="row">
      <div class="field"><label>Metode</label><select id="f_metode"><option>Transfer</option><option>Tunai</option><option>QRIS</option><option>Lainnya</option></select></div>
      <div class="field"><label>Catatan</label><input id="f_cat"></div>
    </div>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="saveBayarSpp('${studentId}','${m}')">Simpan</button></div>`);
}
function saveBayarSpp(studentId, m){
  const amount = Number($("f_jml").value)||0, date = $("f_tgl").value;
  if(amount<=0){ toast("Nominal harus lebih dari 0."); return; }
  if(!date){ toast("Isi tanggal diterima."); return; }
  DB.fin.payments.push({id:fuid(), type:"SPP", studentId, month:m, title:"SPP", amount, date, method:$("f_metode").value, note:$("f_cat").value.trim(), fulfilled:true, fulfilledDate:""});
  closeModal(); toast("Pembayaran SPP dicatat ✓"); go("tagihan");
}

// --- PENGUMUMAN (manajemen kelola, lain hanya lihat) ---
PAGES.manajemen_pengumuman = () => {
  setDesc("Broadcast informasi ke siswa dan orang tua");
  setActions(`<button class="btn btn-gold" onclick="formAnn()">+ Buat Pengumuman</button>`);
  $("pageContent").innerHTML = `<div class="card">${DB.pengumuman.sort((a,b)=>b.tanggal.localeCompare(a.tanggal)).map(a=>`
    <div class="ann"><b>${esc(a.judul)}</b><div class="meta">${fmtDate(a.tanggal)} · Target: ${esc(a.target)}</div><p>${esc(a.isi)}</p>
    <div style="margin-top:8px;display:flex;gap:7px;flex-wrap:wrap">
      <a class="btn btn-sm btn-light" target="_blank" href="https://wa.me/?text=${encodeURIComponent("📣 *"+a.judul+"*\n\n"+a.isi+"\n\n— "+DB.settings.nama)}">💬 Broadcast WA</a>
      <button class="btn btn-sm btn-danger" onclick="delItem('pengumuman','${a.id}')">Hapus</button>
    </div></div>`).join("") || '<div class="empty"><span class="ic">📣</span>Belum ada pengumuman.</div>'}</div>`;
};
function formAnn(){
  openModal(`<h3>Buat Pengumuman</h3>
    <div class="field"><label>Judul</label><input id="f_judul"></div>
    <div class="field"><label>Isi Pengumuman</label><textarea id="f_isi" rows="4"></textarea></div>
    <div class="field"><label>Target</label><select id="f_target"><option>Semua</option><option>Siswa</option><option>Orang Tua</option><option>Tutor</option></select></div>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="saveAnn()">Terbitkan</button></div>`);
}
function saveAnn(){
  const j=$("f_judul").value.trim(); if(!j){ toast("Judul wajib diisi."); return; }
  DB.pengumuman.push({id:uid("A"), judul:j, isi:$("f_isi").value.trim(), target:$("f_target").value, tanggal:iso(today)});
  closeModal(); toast("Pengumuman diterbitkan ✓"); go("pengumuman");
}
PAGES.tutor_pengumuman = () => { setDesc("Informasi dari manajemen"); $("pageContent").innerHTML = `<div class="card">${annList("Tutor")}</div>`; };
PAGES.siswa_pengumuman = () => { setDesc("Informasi terbaru lembaga"); $("pageContent").innerHTML = `<div class="card">${annList("Siswa")}</div>`; };
PAGES.ortu_pengumuman = () => { setDesc("Informasi untuk orang tua/wali"); $("pageContent").innerHTML = `<div class="card">${annList("Orang Tua")}</div>`; };

// --- LAPORAN AKADEMIK ---
PAGES.manajemen_laporan = () => {
  setDesc("Rekapitulasi akademik & ringkasan SPP — siap cetak");
  setActions(`<button class="btn btn-light" onclick="go('lapkeu')">🗂️ Laporan Keuangan Lengkap</button> <button class="btn btn-primary" onclick="window.print()">🖨️ Cetak Laporan</button>`);
  syncFinance();
  const perLevel = DB.levels.map(l=>({l, n:DB.siswa.filter(s=>s.level===l && s.status==="Aktif").length}));
  const maxN = Math.max(1, ...perLevel.map(x=>x.n));
  const ditagih = activeStudents(bulanIni);
  const stats = ditagih.map(st=>statusForStudent(st,bulanIni));
  const diterima = stats.reduce((a,x)=>a+x.paid,0);
  const piutang = stats.reduce((a,x)=>a+Math.max(0,x.due-x.paid),0);
  const aktif = DB.siswa.filter(s=>s.status==="Aktif");
  $("pageContent").innerHTML = `
    <div class="card"><h3>👥 Distribusi Siswa Aktif per Level</h3>
      ${!DB.levels.length ? '<div class="empty">Belum ada level dibuat.</div>' : ""}
      ${perLevel.map(x=>`<div style="display:grid;grid-template-columns:minmax(120px,200px) 1fr 40px;gap:12px;align-items:center;margin-bottom:9px;font-size:13px">
        <span>${esc(x.l)}</span><div class="progress" style="height:12px"><i style="width:${Math.round(x.n/maxN*100)}%"></i></div><b>${x.n}</b></div>`).join("")}
    </div>
    <div class="grid2">
      <div class="card"><h3>💰 Ringkasan SPP ${esc(monthLabelID(bulanIni))}</h3>
        <div class="list-item"><div style="flex:1">SPP diterima untuk bulan ini</div><b style="color:var(--ok)">${rupiah(diterima)}</b></div>
        <div class="list-item"><div style="flex:1">Piutang SPP bulan ini</div><b style="color:var(--bad)">${rupiah(piutang)}</b></div>
        <div class="list-item"><div style="flex:1">Rata-rata SPP siswa aktif</div><b>${rupiah(Math.round(aktif.reduce((a,s)=>a+Number(s.spp||0),0)/(aktif.length||1)))}</b></div>
      </div>
      <div class="card"><h3>✅ Rekap Kehadiran Siswa</h3>
        ${aktif.map(s=>{
          const p=attendPct(s.id);
          return `<div style="display:grid;grid-template-columns:1fr 90px 44px;gap:10px;align-items:center;margin-bottom:8px;font-size:13px">
          <span>${esc(s.nama)}</span><div class="progress"><i style="width:${p??0}%"></i></div><b>${p===null?"—":p+"%"}</b></div>`;
        }).join("") || '<div class="empty">Belum ada siswa aktif.</div>'}
      </div>
    </div>
    <div class="card"><h3>⭐ Rekap Nilai</h3>${progressTable()}</div>`;
};

// --- PENGATURAN & BACKUP ---
PAGES.manajemen_pengaturan = () => {
  setDesc("Profil lembaga, PIN akses, dan backup seluruh data");
  const p = DB.settings.pins;
  let lastBackup = ""; try{ lastBackup = localStorage.getItem("hdjunior_last_backup")||""; }catch(e){}
  $("pageContent").innerHTML = `
    <div class="grid2">
      <div class="card"><h3>🏛️ Profil Lembaga</h3>
        <div class="field"><label>Nama Lembaga</label><input id="set_nama" value="${esc(DB.settings.nama)}"></div>
        <div class="field"><label>Alamat</label><input id="set_alamat" value="${esc(DB.settings.alamat)}"></div>
        <div class="field"><label>No. WhatsApp Admin (62...)</label><input id="set_hp" value="${esc(DB.settings.telepon)}"></div>
        <button class="btn btn-primary" onclick="saveProfil()">Simpan Profil</button>
      </div>
      <div class="card"><h3>🔐 PIN Akses</h3>
        <div class="field"><label>PIN Manajemen</label><input id="pin_manajemen" value="${esc(p.manajemen)}" maxlength="20"></div>
        <p style="font-size:12px;color:var(--muted);margin-bottom:10px">PIN tutor dibuat per akun di menu Data Tutor, dan PIN siswa & orang tua per akun di menu Data Siswa. Ganti PIN bawaan <b>Junior2025</b> agar aplikasi aman.</p>
        <button class="btn btn-primary" onclick="savePins()">Simpan PIN</button>
      </div>
    </div>
    <div class="card"><h3>💾 Backup & Restore</h3>
      <p style="color:var(--muted);font-size:13px;margin-bottom:12px">Data tersimpan otomatis di browser perangkat ini. Data <b>tidak</b> ikut pindah ke HP/laptop lain dan bisa hilang bila riwayat browser dihapus — <b>unduh backup secara berkala</b>.${lastBackup?` Backup terakhir: <b>${esc(lastBackup)}</b>.`:" Belum pernah backup dari perangkat ini."}</p>
      <div style="display:flex;gap:9px;flex-wrap:wrap">
        <button class="btn btn-gold" onclick="exportData()">⬇️ Unduh Backup Lengkap (.json)</button>
        <label class="btn btn-light" style="cursor:pointer">⬆️ Pulihkan dari Backup<input type="file" accept=".json,application/json" style="display:none" onchange="importData(this,'replace')"></label>
        <button class="btn btn-light" onclick="exportPaymentsCSV()">📄 Export Pemasukan (.csv)</button>
        <button class="btn btn-light" onclick="exportStudentsCSV()">📄 Export Siswa (.csv)</button>
      </div>
    </div>
    <div class="card"><h3>🔗 Gabungkan Data dari Aplikasi Lama</h3>
      <p style="color:var(--muted);font-size:13px;margin-bottom:12px">Punya backup dari <b>HD Junior Finance</b> (HD_Junior_Finance_Backup.json) atau <b>HD Junior Course</b> (hdjunior-backup-….json)? Muat di sini. Data akan <b>ditambahkan</b> ke data sekarang — siswa & pengajar dengan nama sama digabung, tidak diduplikasi. Unduh backup lengkap dulu sebelum menggabungkan.</p>
      <label class="btn btn-primary" style="cursor:pointer">📥 Pilih File Backup Lama<input type="file" accept=".json,application/json" style="display:none" onchange="importData(this,'merge')"></label>
    </div>
    <div class="card" style="border:1.5px solid var(--bad-soft)"><h3 style="color:var(--bad)">⚠️ Hapus Semua Data</h3>
      <p style="color:var(--muted);font-size:13px;margin-bottom:12px">Menghapus seluruh data akademik dan keuangan di browser ini. Tidak bisa dibatalkan.</p>
      <button class="btn btn-danger" onclick="resetAllData()">Hapus Semua Data</button>
    </div>`;
};
function saveProfil(){
  const nama=$("set_nama").value.trim();
  if(!nama){ toast("Nama lembaga wajib diisi."); return; }
  DB.settings.nama=nama; DB.settings.alamat=$("set_alamat").value.trim(); DB.settings.telepon=$("set_hp").value.trim(); toast("Profil disimpan ✓");
}
function savePins(){
  const v=$("pin_manajemen").value.trim();
  if(v.length<4){ toast("PIN manajemen minimal 4 karakter."); return; }
  DB.settings.pins.manajemen=v; toast("PIN diperbarui ✓");
}
function exportData(){
  persist();
  const blob = new Blob([JSON.stringify({app:"HD Junior", ...DB},null,2)],{type:"application/json"});
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob);
  a.download="hdjunior-backup-"+iso(new Date())+".json"; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  try{ localStorage.setItem("hdjunior_last_backup", new Date().toLocaleString("id-ID")); }catch(e){}
  toast("Backup diunduh ✓");
}
// Deteksi jenis file: backup aplikasi gabungan, backup Course lama, atau backup Finance lama.
function detectBackup(d){
  if(!d || typeof d!=="object") return "";
  if(Array.isArray(d.siswa) && d.settings && d.fin) return "app";
  if(Array.isArray(d.siswa) && d.settings) return "course";
  if(Array.isArray(d.students) || Array.isArray(d.payments) || Array.isArray(d.teachers)) return "finance";
  return "";
}
function importData(inp, mode){
  const f=inp.files[0]; if(!f) return;
  const r=new FileReader();
  r.onload=()=>{
    inp.value="";
    let d; try{ d=JSON.parse(r.result); }catch(e){ toast("File bukan JSON yang valid."); return; }
    const kind = detectBackup(d);
    if(!kind){ toast("Format file backup tidak dikenali."); return; }
    if(mode==="replace"){
      if(kind==="finance"){ toast("Ini backup HD Junior Finance lama — pakai tombol 'Gabungkan Data dari Aplikasi Lama'."); return; }
      openModal(`<h3>Pulihkan Backup?</h3><p style="color:var(--muted);font-size:13.5px">Seluruh data sekarang akan <b>diganti</b> dengan isi file <b>${esc(f.name)}</b> (${d.siswa.length} siswa).</p>
        <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-danger" id="btnRestore">Ya, Pulihkan</button></div>`);
      $("btnRestore").onclick = ()=>{ DB = normalizeDB(d); delete DB.app; closeModal(); persist(); renderRoleGrid(); toast("Data berhasil dipulihkan ✓"); go("dashboard"); };
      return;
    }
    // mode merge
    let res;
    if(kind==="finance"){ res = mergeLegacyFinance(DB, d); }
    else { res = mergeCourseBackup(DB, normalizeDB(d)); }
    persist(); renderRoleGrid();
    openModal(`<h3>Data digabungkan ✓</h3><p style="font-size:13.5px">Ditambahkan: <b>${res.siswa}</b> siswa baru, <b>${res.tutor}</b> tutor baru, <b>${res.payments}</b> pemasukan, <b>${res.expenses}</b> pengeluaran${res.lain?`, dan ${res.lain} data akademik lain`:""}.</p>
      <p style="font-size:12.5px;color:var(--muted);margin-top:8px">Periksa menu Data Siswa dan Kelas & Jadwal untuk melengkapi NIS, level, kelas, dan data orang tua.</p>
      <div class="modal-actions"><button class="btn btn-primary" onclick="closeModal();go('siswa')">Lihat Data Siswa</button></div>`);
  };
  r.readAsText(f);
}
// Gabungkan backup Course (atau backup gabungan) ke DB: tambahkan yang belum ada berdasarkan ID / nama.
function mergeCourseBackup(db, src){
  const res={siswa:0,tutor:0,payments:0,expenses:0,lain:0};
  const norm=x=>String(x||"").trim().toLowerCase();
  const idMap={};
  src.tutor.forEach(t=>{
    const ex = db.tutor.find(x=>x.id===t.id) || db.tutor.find(x=>norm(x.nama)===norm(t.nama));
    if(ex){ idMap[t.id]=ex.id; if(!ex.hp&&t.hp) ex.hp=t.hp; if(!ex.spesialisasi&&t.spesialisasi) ex.spesialisasi=t.spesialisasi; }
    else { db.tutor.push(t); res.tutor++; }
  });
  src.levels.forEach(l=>{ if(!db.levels.includes(l)) db.levels.push(l); });
  src.jenisKelas.forEach(j=>{ if(!db.jenisKelas.includes(j)) db.jenisKelas.push(j); });
  src.kelas.forEach(k=>{
    if(k.tutorId && idMap[k.tutorId]) k.tutorId=idMap[k.tutorId];
    const ex = db.kelas.find(x=>x.id===k.id) || db.kelas.find(x=>norm(x.nama)===norm(k.nama));
    if(ex){ idMap[k.id]=ex.id; if(!ex.hari.length&&k.hari.length){ ex.hari=k.hari; ex.jam=k.jam||ex.jam; ex.lokasi=k.lokasi||ex.lokasi; } }
    else { db.kelas.push(k); res.lain++; }
  });
  src.siswa.forEach(s=>{
    if(s.kelasId && idMap[s.kelasId]) s.kelasId=idMap[s.kelasId];
    const ex = db.siswa.find(x=>x.id===s.id) || db.siswa.find(x=>norm(x.nama)===norm(s.nama));
    if(ex){
      idMap[s.id]=ex.id;
      // Lengkapi data akademik yang kosong (siswa hasil migrasi Finance belum punya NIS asli, ortu, dll.)
      ["ortu","hp","level","pinSiswa","pinOrtu","tglDaftar"].forEach(k=>{ if(!ex[k] && s[k]) ex[k]=s[k]; });
      if(s.nis && !db.siswa.some(x=>x!==ex && x.nis===s.nis) && /^HD[SJ]-/.test(s.nis)) ex.nis = ex.nis||s.nis;
    } else {
      if(db.siswa.some(x=>x.nis===s.nis)) s.nis = nextNISIn(db);
      db.siswa.push(s); res.siswa++;
    }
  });
  const fix = id => idMap[id]||id;
  ["presensi","nilai","tugas","pengumuman","materi","pendaftar"].forEach(key=>{
    src[key].forEach(x=>{
      if(db[key].some(y=>y.id===x.id)) return;
      if(x.kelasId) x.kelasId=fix(x.kelasId);
      if(x.siswaId) x.siswaId=fix(x.siswaId);
      if(x.records){ const r={}; Object.keys(x.records).forEach(k=>r[fix(k)]=x.records[k]); x.records=r; }
      db[key].push(x); res.lain++;
    });
  });
  src.fin.payments.forEach(p=>{ if(db.fin.payments.some(x=>x.id===p.id||(p.legacyId&&x.legacyId===p.legacyId))) return; if(p.studentId) p.studentId=fix(p.studentId); db.fin.payments.push(p); res.payments++; });
  src.fin.expenses.forEach(e=>{ if(db.fin.expenses.some(x=>x.id===e.id)) return; if(e.recipientId) e.recipientId=fix(e.recipientId); db.fin.expenses.push(e); res.expenses++; });
  return res;
}
function resetAllData(){
  openModal(`<h3>Hapus SEMUA data?</h3><p style="color:var(--muted);font-size:13.5px">Ketik <b>HAPUS</b> untuk konfirmasi. Unduh backup dulu bila masih diperlukan.</p>
    <div class="field"><input id="f_confirm" placeholder="HAPUS"></div>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-danger" onclick="if($('f_confirm').value.trim()==='HAPUS'){DB=normalizeDB(null);try{localStorage.removeItem(LEGACY_FIN_KEY)}catch(e){};closeModal();persist();logout();toast('Semua data dihapus.');}else{toast('Ketik HAPUS untuk konfirmasi.')}">Hapus Permanen</button></div>`);
}

/* ========== TUTOR ========== */
PAGES.tutor_dashboard = () => {
  setDesc("Selamat mengajar, " + SESSION.nama + "!");
  const myKelas = DB.kelas.filter(k=>k.tutorId===SESSION.refId);
  const kToday = kelasHariIni(SESSION.refId);
  const myTugas = DB.tugas.filter(t=>myKelas.some(k=>k.id===t.kelasId) && t.deadline>=iso(today));
  const totSiswa = DB.siswa.filter(s=>myKelas.some(k=>k.id===s.kelasId) && s.status==="Aktif").length;
  $("pageContent").innerHTML = `
    <div class="stat-grid">
      <div class="stat gold"><div class="lb">Kelas Diampu</div><div class="vl">${myKelas.length}</div><div class="sub">presensi kelas ·${lihatLink("go('presensi')")}</div></div>
      <div class="stat blue"><div class="lb">Total Siswa</div><div class="vl">${totSiswa}</div><div class="sub">siswa aktif ·${lihatLink("go('nilai')")}</div></div>
      <div class="stat green"><div class="lb">Kelas Hari Ini</div><div class="vl">${kToday.length}</div><div class="sub">${namaHari} ·${lihatLink("go('presensi')")}</div></div>
      <div class="stat red"><div class="lb">Tugas Aktif</div><div class="vl">${myTugas.length}</div><div class="sub">belum lewat tenggat ·${lihatLink("go('tugas')")}</div></div>
    </div>
    <div class="grid2">
      <div class="card"><h3>🗓️ Jadwal Hari Ini</h3>${jadwalTable(kToday)}</div>
      <div class="card"><h3>📣 Pengumuman</h3>${annList("Tutor")}</div>
    </div>
    <div class="card"><h3>⚡ Aksi Cepat</h3>
      <div style="display:flex;gap:9px;flex-wrap:wrap">
        <button class="btn btn-gold" onclick="formPresensi('${SESSION.refId}')">✅ Input Presensi</button>
        <button class="btn btn-light" onclick="formNilai('${SESSION.refId}')">📝 Input Nilai</button>
        <button class="btn btn-light" onclick="formTugas('${SESSION.refId}')">📋 Buat Tugas</button>
        <button class="btn btn-light" onclick="formMateri('${SESSION.refId}')">📚 Upload Materi</button>
      </div>
    </div>`;
};

// --- TUGAS (tutor kelola) ---
PAGES.tutor_tugas = () => {
  setDesc("Kelola tugas & assignment kelas Anda");
  setActions(`<button class="btn btn-gold" onclick="formTugas('${SESSION.refId}')">+ Buat Tugas</button>`);
  const myKelas = DB.kelas.filter(k=>k.tutorId===SESSION.refId);
  const list = DB.tugas.filter(t=>myKelas.some(k=>k.id===t.kelasId)).sort((a,b)=>a.deadline.localeCompare(b.deadline));
  $("pageContent").innerHTML = `<div class="card">${list.map(t=>tugasItem(t,true)).join("") || '<div class="empty"><span class="ic">📋</span>Belum ada tugas.</div>'}</div>`;
};
function tugasItem(t, canDelete){
  const late = t.deadline < iso(today);
  return `<div class="list-item">
    <span class="avatar" style="background:${late?'var(--bad-soft)':'var(--gold-soft)'};color:${late?'var(--bad)':'#93700a'}">📋</span>
    <div style="flex:1;min-width:0">
      <b>${esc(t.judul)}</b> <span class="pill ${late?'bad':'info'}">${late?'Lewat deadline':'Deadline '+fmtDate(t.deadline)}</span>
      <div style="font-size:12.5px;color:var(--muted);margin-top:2px">${esc(getKelas(t.kelasId)?.nama||"—")} · dibuat ${fmtDate(t.dibuat)}</div>
      <p style="font-size:13px;margin-top:4px">${esc(t.deskripsi)}</p>
      ${linkBtn(t.link, "Buka Lampiran (Google Drive)")}
    </div>
    ${canDelete?`<button class="btn btn-sm btn-danger" onclick="delItem('tugas','${t.id}')">✕</button>`:""}
  </div>`;
}
function formTugas(tutorId){
  const kls = DB.kelas.filter(k=>k.tutorId===tutorId);
  if(!kls.length){ toast("Anda belum mengampu kelas."); return; }
  openModal(`<h3>Buat Tugas Baru</h3>
    <div class="row">
      <div class="field"><label>Kelas</label><select id="f_kelas">${kls.map(k=>`<option value="${k.id}">${esc(k.nama)}</option>`).join("")}</select></div>
      <div class="field"><label>Deadline</label><input id="f_deadline" type="date" value="${daysAhead(7)}"></div>
    </div>
    <div class="field"><label>Judul Tugas</label><input id="f_judul"></div>
    <div class="field"><label>Instruksi</label><textarea id="f_desk" rows="3"></textarea></div>
    <div class="field"><label>Link Google Drive (opsional)</label><input id="f_link" placeholder="https://drive.google.com/..."></div>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="saveTugas()">Terbitkan</button></div>`);
}
function saveTugas(){
  const j=$("f_judul").value.trim(); if(!j){ toast("Judul wajib diisi."); return; }
  DB.tugas.push({id:uid("G"), kelasId:$("f_kelas").value, judul:j, deskripsi:$("f_desk").value.trim(), link:safeLink($("f_link").value), deadline:$("f_deadline").value, dibuat:iso(today)});
  closeModal(); toast("Tugas diterbitkan ✓");
  go(currentPage==="dashboard"?"dashboard":"tugas");
}

// --- MATERI / LMS ---
PAGES.tutor_materi = () => {
  setDesc("Bank materi & rencana pembelajaran (LMS)");
  setActions(`<button class="btn btn-gold" onclick="formMateri('${SESSION.refId}')">+ Tambah Materi</button>`);
  const myKelas = DB.kelas.filter(k=>k.tutorId===SESSION.refId);
  const list = DB.materi.filter(m=>myKelas.some(k=>k.id===m.kelasId)).sort((a,b)=>b.tanggal.localeCompare(a.tanggal));
  $("pageContent").innerHTML = `<div class="card">${materiList(list,true)}</div>`;
};
function materiList(list, canDelete){
  return list.map(m=>`<div class="list-item">
    <span class="avatar" style="background:var(--info-soft);color:var(--info)">📚</span>
    <div style="flex:1"><b>${esc(m.judul)}</b>
      <div style="font-size:12.5px;color:var(--muted)">${esc(getKelas(m.kelasId)?.nama||"—")} · ${fmtDate(m.tanggal)}</div>
      <p style="font-size:13px;margin-top:3px">${esc(m.deskripsi)}</p>
      ${linkBtn(m.link, "Buka Materi (Google Drive)")}</div>
    ${canDelete?`<button class="btn btn-sm btn-danger" onclick="delItem('materi','${m.id}')">✕</button>`:""}
  </div>`).join("") || '<div class="empty"><span class="ic">📚</span>Belum ada materi.</div>';
}
function formMateri(tutorId){
  const kls = DB.kelas.filter(k=>k.tutorId===tutorId);
  if(!kls.length){ toast("Anda belum mengampu kelas."); return; }
  openModal(`<h3>Tambah Materi</h3>
    <div class="field"><label>Kelas</label><select id="f_kelas">${kls.map(k=>`<option value="${k.id}">${esc(k.nama)}</option>`).join("")}</select></div>
    <div class="field"><label>Judul Materi</label><input id="f_judul" placeholder="Contoh: Modul 4 — Daily Routines"></div>
    <div class="field"><label>Deskripsi</label><textarea id="f_desk" rows="3" placeholder="Ringkasan singkat materi"></textarea></div>
    <div class="field"><label>Link Google Drive (opsional)</label><input id="f_link" placeholder="https://drive.google.com/..."></div>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="saveMateri()">Simpan</button></div>`);
}
function saveMateri(){
  const j=$("f_judul").value.trim(); if(!j){ toast("Judul wajib diisi."); return; }
  DB.materi.push({id:uid("M"), kelasId:$("f_kelas").value, judul:j, deskripsi:$("f_desk").value.trim(), link:safeLink($("f_link").value), tanggal:iso(today)});
  closeModal(); toast("Materi disimpan ✓"); go(currentPage==="dashboard"?"dashboard":"materi");
}

/* ========== SISWA ========== */
function siswaHeader(s){
  const k=getKelas(s.kelasId);
  const pct=attendPct(s.id);
  const n=DB.nilai.filter(x=>x.siswaId===s.id).slice(-1)[0];
  return `<div class="card" style="background:linear-gradient(120deg,var(--navy),var(--navy2));color:#fff">
    <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">
      <span class="avatar" style="width:52px;height:52px;font-size:20px;background:var(--gold);color:var(--navy)">${esc(s.nama[0])}</span>
      <div style="flex:1;min-width:180px">
        <b style="font-size:17px;font-family:var(--display)">${esc(s.nama)}</b>
        <div style="font-size:12.5px;color:#B9CBE0">${esc(s.nis)} · ${esc(k?.nama||"Belum ada kelas")} · ${esc(s.level)}</div>
      </div>
      <div style="text-align:right">
        <div style="font-size:11px;color:#B9CBE0;text-transform:uppercase;letter-spacing:.5px">Progres</div>
        ${n ? stars(avg(n)) : '<span style="color:#B9CBE0;font-size:12px">Belum dinilai</span>'}
        <div style="font-size:12px;color:#B9CBE0;margin-top:2px">Kehadiran ${pct===null?"—":pct+"%"}</div>
      </div>
    </div>
  </div>`;
}
PAGES.siswa_dashboard = () => {
  const s=getSiswa(SESSION.refId);
  setDesc("Hi "+s.nama.split(" ")[0]+", keep up the good work! ⭐");
  const k=getKelas(s.kelasId);
  const isToday = k && k.hari.includes(namaHari);
  const tugasAktif = DB.tugas.filter(t=>t.kelasId===s.kelasId && t.deadline>=iso(today)).sort((a,b)=>a.deadline.localeCompare(b.deadline));
  $("pageContent").innerHTML = siswaHeader(s) + `
    <div class="grid2">
      <div class="card"><h3>🗓️ Kelas Hari Ini (${namaHari})</h3>
        ${isToday ? `<div style="background:var(--gold-soft);border-radius:12px;padding:14px"><b style="color:var(--navy)">${esc(k.nama)}</b><br><span style="font-size:13px">🕒 ${esc(k.jam)} · 📍 ${esc(k.lokasi)}<br>👨‍🏫 ${esc(getTutor(k.tutorId)?.nama||"—")}</span></div>` : '<div class="empty"><span class="ic">☀️</span>Tidak ada kelas hari ini. Waktunya review materi!</div>'}
      </div>
      <div class="card"><h3>📋 Tugas Aktif (${tugasAktif.length})</h3>${tugasAktif.map(t=>tugasItem(t,false)).join("") || '<div class="empty"><span class="ic">🎉</span>Tidak ada tugas menunggu.</div>'}</div>
    </div>
    <div class="card"><h3>📣 Pengumuman</h3>${annList("Siswa")}</div>`;
};
PAGES.siswa_jadwal = () => {
  const s=getSiswa(SESSION.refId);
  setDesc("Jadwal kelas Anda dalam sepekan");
  const k=getKelas(s.kelasId);
  $("pageContent").innerHTML = `<div class="card">${jadwalTable(k?[k]:[])}</div><div class="card"><h3>🗓️ Peta Mingguan Lembaga</h3>${weekGrid()}</div>`;
};
PAGES.siswa_tugas = () => {
  const s=getSiswa(SESSION.refId);
  setDesc("Daftar tugas dari tutor");
  const list = DB.tugas.filter(t=>t.kelasId===s.kelasId).sort((a,b)=>b.deadline.localeCompare(a.deadline));
  $("pageContent").innerHTML = `<div class="card">${list.map(t=>tugasItem(t,false)).join("") || '<div class="empty"><span class="ic">📋</span>Belum ada tugas.</div>'}</div>`;
};
PAGES.siswa_nilai = () => {
  const s=getSiswa(SESSION.refId);
  setDesc("Capaian hasil belajar Anda");
  const list = DB.nilai.filter(n=>n.siswaId===s.id);
  $("pageContent").innerHTML = siswaHeader(s) + (list.map(n=>{
    const a=avg(n);
    const asp=[["Speaking",n.speaking],["Listening",n.listening],["Reading",n.reading],["Writing",n.writing],["Grammar",n.grammar],["Vocabulary",n.vocab]];
    return `<div class="card"><h3>📝 ${esc(n.periode)} <span style="display:flex;gap:6px"><button class="btn btn-sm btn-light" onclick="cetakRapor('${n.id}')">🖨️ Rapor</button><button class="btn btn-sm btn-gold" onclick="cetakSertifikat('${n.id}')">🏅 Sertifikat</button></span></h3>
      ${asp.map(([l,v])=>`<div style="display:grid;grid-template-columns:110px 1fr 40px;gap:12px;align-items:center;margin-bottom:8px;font-size:13px">
        <span>${l}</span><div class="progress"><i style="width:${v}%"></i></div><b>${v}</b></div>`).join("")}
      <div style="margin-top:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
        <span>Rata-rata: <b style="font-size:17px;color:var(--navy)">${a}</b> ${stars(a)}</span>
      </div>
      ${n.catatan?`<div style="margin-top:10px;background:var(--sky);border-radius:10px;padding:10px 13px;font-size:13px"><b>Catatan Tutor:</b> ${esc(n.catatan)}</div>`:""}
    </div>`;
  }).join("") || '<div class="card"><div class="empty"><span class="ic">📝</span>Nilai belum tersedia.</div></div>');
};
PAGES.siswa_materi = () => {
  const s=getSiswa(SESSION.refId);
  setDesc("Materi pembelajaran kelas Anda");
  const list = DB.materi.filter(m=>m.kelasId===s.kelasId).sort((a,b)=>b.tanggal.localeCompare(a.tanggal));
  $("pageContent").innerHTML = `<div class="card">${materiList(list,false)}</div>`;
};

/* ========== ORANG TUA ========== */
PAGES.ortu_dashboard = () => {
  const s=getSiswa(SESSION.refId);
  setDesc("Pantau perkembangan belajar "+s.nama.split(" ")[0]);
  const bills = tunggakanSiswa(s.id).map(h=>({jumlah:Math.max(0,h.due-h.paid)}));
  const n=DB.nilai.filter(x=>x.siswaId===s.id).slice(-1)[0];
  const pct=attendPct(s.id);
  $("pageContent").innerHTML = siswaHeader(s) + `
    <div class="stat-grid">
      <div class="stat gold"><div class="lb">Rata-rata Nilai</div><div class="vl">${n?avg(n):"—"}</div><div class="sub">${n?esc(n.periode):"belum dinilai"} ·${lihatLink("go('progres')")}</div></div>
      <div class="stat blue"><div class="lb">Kehadiran</div><div class="vl">${pct===null?"—":pct+"%"}</div><div class="sub">rekap presensi ·${lihatLink("go('progres')")}</div></div>
      <div class="stat ${bills.length?"red":"green"}"><div class="lb">Tagihan SPP</div><div class="vl">${bills.length?rupiah(bills.reduce((a,b)=>a+Number(b.jumlah),0)):"Lunas ✓"}</div><div class="sub">${bills.length?bills.length+" tagihan menunggu":"terima kasih 🙏"} ·${lihatLink("go('keuangan')")}</div></div>
    </div>
    <div class="grid2">
      <div class="card"><h3>📣 Pengumuman</h3>${annList("Orang Tua")}</div>
      <div class="card"><h3>💬 Hubungi Lembaga</h3>
        <p style="font-size:13px;color:var(--muted);margin-bottom:12px">Ada pertanyaan tentang perkembangan ananda atau administrasi? Hubungi admin kami langsung.</p>
        <a class="btn btn-gold" target="_blank" href="${waUrl(DB.settings.telepon, "Assalamualaikum, saya "+ (s.ortu||"orang tua") +" (wali dari "+s.nama+" / "+s.nis+"). Saya ingin bertanya mengenai...")}">💬 Chat Admin via WhatsApp</a>
      </div>
    </div>`;
};
PAGES.ortu_progres = () => {
  const s=getSiswa(SESSION.refId);
  setDesc("Detail nilai & kehadiran ananda");
  const list = DB.nilai.filter(n=>n.siswaId===s.id);
  const hadir = DB.presensi.filter(p=>p.records[s.id]!==undefined).sort((a,b)=>b.tanggal.localeCompare(a.tanggal));
  const lbl={H:["Hadir","ok"],I:["Izin","warn"],S:["Sakit","warn"],A:["Alpa","bad"]};
  $("pageContent").innerHTML = siswaHeader(s) +
    (list.map(n=>{
      const a=avg(n);
      const asp=[["Speaking",n.speaking],["Listening",n.listening],["Reading",n.reading],["Writing",n.writing],["Grammar",n.grammar],["Vocabulary",n.vocab]];
      return `<div class="card"><h3>📝 ${esc(n.periode)} — Rata-rata ${a} ${stars(a)} <span style="display:flex;gap:6px"><button class="btn btn-sm btn-light" onclick="cetakRapor('${n.id}')">🖨️ Rapor</button><button class="btn btn-sm btn-gold" onclick="cetakSertifikat('${n.id}')">🏅 Sertifikat</button></span></h3>
      ${asp.map(([l,v])=>`<div style="display:grid;grid-template-columns:110px 1fr 40px;gap:12px;align-items:center;margin-bottom:8px;font-size:13px"><span>${l}</span><div class="progress"><i style="width:${v}%"></i></div><b>${v}</b></div>`).join("")}
      ${n.catatan?`<div style="margin-top:8px;background:var(--sky);border-radius:10px;padding:10px 13px;font-size:13px"><b>Catatan Tutor:</b> ${esc(n.catatan)}</div>`:""}</div>`;
    }).join("") || '<div class="card"><div class="empty">Nilai belum tersedia.</div></div>') +
    `<div class="card"><h3>✅ Riwayat Kehadiran</h3><div class="tbl-wrap"><table>
      <thead><tr><th>Tanggal</th><th>Materi Pertemuan</th><th>Status</th></tr></thead><tbody>
      ${hadir.map(p=>{ const st=lbl[p.records[s.id]]||["—","gray"];
        return `<tr><td>${fmtDate(p.tanggal)}</td><td>${esc(p.materi)}</td><td><span class="pill ${st[1]}">${st[0]}</span></td></tr>`; }).join("") || '<tr><td colspan="3"><div class="empty">Belum ada catatan kehadiran.</div></td></tr>'}
    </tbody></table></div></div>`;
};
// Riwayat SPP per bulan untuk satu siswa (dipakai halaman orang tua).
function sppHistory(siswaId){
  syncFinance();
  const st = state.students.find(x=>x.id===siswaId); if(!st) return [];
  const pays = state.payments.filter(p=>paymentType(p)==="SPP" && p.studentId===siswaId);
  const months = new Set(pays.map(p=>p.month).filter(Boolean));
  // Bulan yang ditagih: dari mulaiSpp (atau maks. 12 bulan ke belakang) sampai bulan ini.
  let cur = st.startMonth || previousMonths(bulanIni, 11);
  if(!st.startMonth && pays.length){ const first=[...months].sort()[0]; if(first<cur) cur=first; }
  for(let i=0;i<60 && cur<=bulanIni;i++){ if(studentBilledIn(st,cur)) months.add(cur); cur = nextMonthKey(cur); }
  return [...months].sort().reverse().map(m=>{
    const stat = statusForStudent(st,m);
    const pm = pays.filter(p=>p.month===m).sort((x,y)=>x.date.localeCompare(y.date));
    return {m, ...stat, billed:studentBilledIn(st,m), last:pm[pm.length-1], pays:pm};
  });
}
function nextMonthKey(m){ const [y,mo]=m.split("-").map(Number); const d=new Date(y,mo,1); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`; }
function previousMonths(m,n){ const [y,mo]=m.split("-").map(Number); const d=new Date(y,mo-1-n,1); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`; }
function tunggakanSiswa(siswaId){ return sppHistory(siswaId).filter(h=>h.billed && !h.isPaid); }
PAGES.ortu_keuangan = () => {
  const s=getSiswa(SESSION.refId);
  setDesc("Transparansi pembayaran SPP ananda");
  const list = sppHistory(s.id);
  const waTxt = "Assalamualaikum, saya "+(s.ortu||"wali")+" dari "+s.nama+" ("+s.nis+"). Saya ingin mengonfirmasi pembayaran SPP.";
  $("pageContent").innerHTML = `<div class="card">
    <div class="tbl-wrap"><table>
      <thead><tr><th>Bulan</th><th>Tagihan</th><th>Dibayar</th><th>Status</th><th>Tgl Bayar</th><th>Metode</th><th></th></tr></thead><tbody>
      ${list.map(h=>`<tr><td><b>${esc(monthLabelID(h.m))}</b></td><td>${h.billed?rupiah(h.due):"—"}</td><td>${rupiah(h.paid)}</td>
        <td><span class="pill ${h.isPaid?"ok":h.paid>0?"warn":"bad"}">${h.isPaid?"Lunas":h.paid>0?"Sebagian":"Belum"}</span></td>
        <td>${h.last?fmtDate(h.last.date):"—"}</td><td>${esc(h.last?.method||"—")}</td>
        <td>${h.isPaid?`<button class="btn btn-sm btn-light" onclick="generateReceipt('${s.id}','${h.m}')">🧾 Bukti</button>`:""}</td></tr>`).join("") || '<tr><td colspan="7"><div class="empty">Belum ada data pembayaran.</div></td></tr>'}
    </tbody></table></div>
    <a class="btn btn-gold" style="margin-top:12px" target="_blank" rel="noopener" href="${waUrl(DB.settings.telepon, waTxt)}">💬 Konfirmasi Pembayaran via WhatsApp</a>
  </div>`;
};

/* ========== SERTIFIKAT KELULUSAN ========== */
function predikat(a){ return a>=90?"Excellent":a>=80?"Very Good":a>=70?"Good":a>=60?"Fair":"Needs Improvement"; }
function cetakSertifikat(nid){
  const n=DB.nilai.find(x=>x.id===nid); if(!n) return;
  const s=getSiswa(n.siswaId); const k=getKelas(n.kelasId); const a=avg(n);
  const tglStr = today.toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"});
  openModal(`<div style="border:3px solid var(--gold);border-radius:14px;padding:4px">
    <div style="border:1.5px solid var(--navy);border-radius:10px;padding:26px 22px;text-align:center;background:linear-gradient(180deg,#fff 0%,#FBF7EA 100%)">
      <img src="${HD_LOGO}" alt="" style="height:84px;width:auto;display:block;margin:0 auto 6px">
      <div style="font-family:var(--display);font-weight:700;font-size:15px;color:var(--navy);letter-spacing:.5px">${esc(DB.settings.nama)}</div>
      <div style="font-size:11px;color:var(--muted);margin-bottom:14px">${esc(DB.settings.alamat)}</div>
      <div style="font-family:var(--display);font-size:24px;font-weight:700;color:var(--navy);letter-spacing:2px">CERTIFICATE</div>
      <div style="font-size:12px;color:var(--muted);letter-spacing:3px;margin-bottom:14px">OF ACHIEVEMENT</div>
      <div style="font-size:12.5px;color:var(--muted)">Diberikan kepada / This is to certify that</div>
      <div style="font-family:var(--display);font-size:23px;font-weight:700;color:var(--navy);margin:8px 0;border-bottom:2px solid var(--gold);display:inline-block;padding:0 18px 4px">${esc(s?.nama||"—")}</div>
      <div style="font-size:12px;color:var(--muted)">NIS ${esc(s?.nis||"—")}</div>
      <p style="font-size:13px;margin:12px auto;max-width:42ch">telah menyelesaikan program <b>${esc(s?.level||"—")}</b> (${esc(k?.nama||"—")}) periode <b>${esc(n.periode)}</b> dengan nilai rata-rata <b>${a}</b>.</p>
      <div style="margin:6px 0 4px">${stars(a)}</div>
      <span class="pill gold" style="font-size:12.5px">Predikat: ${predikat(a)}</span>
      <div style="display:flex;justify-content:space-between;margin-top:26px;font-size:12px;gap:10px">
        <div style="text-align:center;flex:1">Tutor<br><br><br><b style="border-top:1px solid var(--ink);padding-top:3px">${esc(getTutor(k?.tutorId)?.nama||"________________")}</b></div>
        <div style="text-align:center;flex:1">${esc(DB.settings.alamat.split(",")[0])}, ${tglStr}<br>Kepala Lembaga<br><br><b style="border-top:1px solid var(--ink);padding-top:3px">________________</b></div>
      </div>
    </div></div>
  <div class="modal-actions no-print"><button class="btn btn-light" onclick="closeModal()">Tutup</button><button class="btn btn-primary" onclick="printModal()">🖨️ Cetak Sertifikat</button></div>`);
}

/* ========== PENDAFTARAN SISWA BARU (PSB) ========== */
const PSB_STATUS = ["Baru","Dihubungi","Trial Class","Diterima","Ditolak"];
const psbPill = st => ({Baru:"info",Dihubungi:"warn","Trial Class":"gold",Diterima:"ok",Ditolak:"bad"}[st]||"gray");
PAGES.manajemen_psb = (filter="") => {
  setDesc("Pipeline penerimaan siswa baru: Baru → Dihubungi → Trial Class → Diterima");
  setActions(`<button class="btn btn-gold" onclick="formPendaftar()">+ Pendaftar Baru</button>`);
  const list = DB.pendaftar.filter(p=>!filter || p.status===filter).sort((a,b)=>b.tanggal.localeCompare(a.tanggal));
  const cnt = st => DB.pendaftar.filter(p=>p.status===st).length;
  $("pageContent").innerHTML = `
    <div class="stat-grid">
      <div class="stat blue"><div class="lb">Pendaftar Masuk</div><div class="vl">${DB.pendaftar.length}</div></div>
      <div class="stat gold"><div class="lb">Trial Class</div><div class="vl">${cnt("Trial Class")}</div></div>
      <div class="stat green"><div class="lb">Diterima</div><div class="vl">${cnt("Diterima")}</div></div>
      <div class="stat red"><div class="lb">Perlu Follow-up</div><div class="vl">${cnt("Baru")+cnt("Dihubungi")}</div></div>
    </div>
    <div class="card">
      <div class="chip-row"><button class="chip ${!filter?'active':''}" onclick="PAGES.manajemen_psb('')">Semua</button>
      ${PSB_STATUS.map(st=>`<button class="chip ${filter===st?'active':''}" onclick="PAGES.manajemen_psb('${st}')">${st}</button>`).join("")}</div>
      <div class="tbl-wrap"><table>
      <thead><tr><th>Tanggal</th><th>Calon Siswa</th><th>Program</th><th>Sumber</th><th>Status</th><th></th></tr></thead><tbody>
      ${list.map(p=>{
        const waTxt = `Assalamualaikum ${p.ortu&&p.ortu!=="—"?p.ortu:("Kak "+p.nama)}, terima kasih sudah mendaftar di ${DB.settings.nama} untuk program ${p.level}. Kami ingin menginformasikan jadwal trial class gratis. Kapan waktu yang nyaman untuk kami hubungi? 🙏`;
        return `<tr><td>${fmtDate(p.tanggal)}</td>
        <td><b>${esc(p.nama)}</b><br><small style="color:var(--muted)">${esc(p.ortu&&p.ortu!=="—"?"Wali: "+p.ortu:"")}</small>${p.catatan?`<br><small style="color:var(--muted)">📝 ${esc(p.catatan)}</small>`:""}</td>
        <td><span class="pill info">${esc(p.level)}</span></td><td>${esc(p.sumber||"—")}</td>
        <td><select style="width:135px;padding:5px 8px;font-size:12px" onchange="ubahStatusPsb('${p.id}',this.value)">${PSB_STATUS.map(st=>`<option ${st===p.status?"selected":""}>${st}</option>`).join("")}</select><br><span class="pill ${psbPill(p.status)}" style="margin-top:4px">${esc(p.status)}</span></td>
        <td style="white-space:nowrap">
          <a class="btn btn-sm btn-light" target="_blank" href="${waUrl(p.hp,waTxt)}">💬 Follow-up</a>
          ${p.status!=="Diterima"?`<button class="btn btn-sm btn-primary" onclick="terimaPendaftar('${p.id}')">✓ Terima</button>`:""}
          <button class="btn btn-sm btn-danger" onclick="delItem('pendaftar','${p.id}')">✕</button>
        </td></tr>`;
      }).join("") || '<tr><td colspan="6"><div class="empty"><span class="ic">🪪</span>Belum ada pendaftar pada filter ini.</div></td></tr>'}
      </tbody></table></div>
    </div>`;
};
function ubahStatusPsb(id, st){
  const p=DB.pendaftar.find(x=>x.id===id); if(!p) return;
  if(st==="Diterima"){ go("psb"); terimaPendaftar(id); return; }
  p.status=st; toast("Status diperbarui → "+st); go("psb");
}
function formPendaftar(){
  if(!DB.levels.length){ toast("Buat level dulu: menu Kelas & Jadwal → Kelola Level."); return; }
  openModal(`<h3>Pendaftar Baru</h3>
    <div class="field"><label>Nama Calon Siswa</label><input id="f_nama"></div>
    <div class="row">
      <div class="field"><label>Program yang Diminati</label><select id="f_level">${DB.levels.map(l=>`<option>${l}</option>`).join("")}</select></div>
      <div class="field"><label>Sumber Info</label><select id="f_sumber"><option>Instagram</option><option>Meta Ads</option><option>Website</option><option>Rekomendasi teman</option><option>Spanduk/Brosur</option><option>Lainnya</option></select></div>
    </div>
    <div class="row">
      <div class="field"><label>Nama Orang Tua/Wali (opsional)</label><input id="f_ortu"></div>
      <div class="field"><label>No. WhatsApp (62...)</label><input id="f_hp"></div>
    </div>
    <div class="field"><label>Catatan</label><input id="f_cat" placeholder="Contoh: minat kelas sore, tanya biaya"></div>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="savePendaftar()">Simpan</button></div>`);
}
function savePendaftar(){
  const nm=$("f_nama").value.trim(); if(!nm){ toast("Nama wajib diisi."); return; }
  DB.pendaftar.push({id:uid("D"), nama:nm, level:$("f_level").value, ortu:$("f_ortu").value.trim()||"—", hp:$("f_hp").value.trim(), sumber:$("f_sumber").value, catatan:$("f_cat").value.trim(), status:"Baru", tanggal:iso(today)});
  closeModal(); toast("Pendaftar dicatat ✓"); go("psb");
}
function terimaPendaftar(id){
  const p=DB.pendaftar.find(x=>x.id===id); if(!p) return;
  const kls=DB.kelas.filter(k=>k.level===p.level);
  openModal(`<h3>Terima sebagai Siswa</h3>
    <p style="font-size:13px;color:var(--muted);margin-bottom:12px"><b>${esc(p.nama)}</b> akan otomatis masuk ke Data Siswa dengan NIS baru.</p>
    <div class="row">
      <div class="field"><label>Tempatkan di Kelas</label><select id="f_kelas"><option value="">— tentukan nanti —</option>${kls.map(k=>`<option value="${k.id}">${esc(k.nama)}</option>`).join("")}</select></div>
      <div class="field"><label>SPP per Bulan (Rp)</label><input id="f_spp" type="number" min="0" value="${DB.fin.settings.spp}"></div>
    </div>
    <div class="row">
      <div class="field"><label>Biaya administrasi diterima (Rp, sekali di awal; isi 0 jika belum bayar)</label><input id="f_daftar" type="number" min="0" value="350000"></div>
      <div class="field"><label>Metode</label><select id="f_metode"><option>Transfer</option><option>Tunai</option><option>QRIS</option></select></div>
    </div>
    <p style="font-size:12px;color:var(--muted);margin:-4px 0 6px">Jika diisi, otomatis tercatat di Pemasukan sebagai <b>Pendaftaran</b> (status paket kaos + modul: belum selesai).</p>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="confirmTerima('${id}')">✓ Terima & Buat Akun Siswa</button></div>`);
}
function confirmTerima(id){
  const p=DB.pendaftar.find(x=>x.id===id); if(!p) return;
  p.status="Diterima";
  DB.siswa.push({id:uid("S"), nis:nextNIS(), nama:p.nama, level:p.level, kelasId:$("f_kelas").value, ortu:p.ortu==="—"?"":p.ortu, hp:p.hp, status:"Aktif", tglDaftar:iso(today), mulaiSpp:bulanIni, berhentiSpp:"", spp:Number($("f_spp").value)||0, pinSiswa:genPin(), pinOrtu:genPin()});
  const baru = DB.siswa[DB.siswa.length-1];
  const biaya = Number($("f_daftar").value)||0;
  if(biaya>0) DB.fin.payments.push({id:fuid(), type:"Pendaftaran", studentId:baru.id, month:"", title:"Biaya Pendaftaran", amount:biaya, date:iso(today), method:$("f_metode").value, note:"Dari PSB", fulfilled:false, fulfilledDate:""});
  closeModal(); toast(p.nama+" resmi menjadi siswa ✓ (NIS "+baru.nis+")"); go("psb");
}

/* ========== FEE MENGAJAR TUTOR & SLIP ========== */
// Fee mengajar mengikuti modul Keuangan: fee per siswa × siswa aktif di kelas tutor.
function feeTutorBulan(tutorId, m){
  syncFinance();
  const row = teachingCalc(m).rows.find(r=>r.id===tutorId);
  const fee = row ? row.fee : 0;
  const paid = Math.min(fee, teachingPaidByTeacher(m, tutorId));
  const pays = state.expenses.filter(e=>e.category==="Teaching Fee" && expensePeriod(e)===m && e.recipientId===tutorId);
  return {m, students:row?row.students:0, rate:row?row.rate:Number(getTutor(tutorId)?.feeSiswa||0), fee, paid, sisa:Math.max(0,fee-paid), pays};
}
function slipFee(tutorId, m){
  const t=getTutor(tutorId); if(!t) return;
  const f=feeTutorBulan(tutorId,m);
  const status = f.fee>0 && f.sisa<=0.5 ? "DIBAYAR" : f.paid>0 ? "SEBAGIAN" : "BELUM DIBAYAR";
  openModal(`<div>
    <div style="text-align:center;border-bottom:2.5px solid var(--navy);padding-bottom:12px;margin-bottom:14px">
      <img class="print-logo" src="${HD_LOGO}" alt=""><div style="font-family:var(--display);font-weight:700;font-size:15px;color:var(--navy)">${esc(DB.settings.nama)}</div>
      <div style="font-size:12px;color:var(--muted)">SLIP FEE MENGAJAR · ${esc(monthLabelID(m))}</div>
    </div>
    <table style="min-width:0;font-size:13.5px">
      <tr><td style="border:none;padding:4px 0;width:160px;color:var(--muted)">Nama Tutor</td><td style="border:none;padding:4px 0"><b>${esc(t.nama)}</b> <span class="pill ${t.jenis==="founder"?"gold":"info"}">${t.jenis==="founder"?"Founder":"Guru Reguler"}</span></td></tr>
      <tr><td style="border:none;padding:4px 0;color:var(--muted)">Kelas diampu</td><td style="border:none;padding:4px 0">${esc(DB.kelas.filter(k=>k.tutorId===t.id).map(k=>k.nama).join(", ")||"—")}</td></tr>
      <tr><td style="border:none;padding:4px 0;color:var(--muted)">Fee mengajar</td><td style="border:none;padding:4px 0">${f.students} siswa × ${rupiah(f.rate)} = <b>${rupiah(f.fee)}</b></td></tr>
      <tr><td style="border:none;padding:4px 0;color:var(--muted)">Sudah dibayar</td><td style="border:none;padding:4px 0">${rupiah(f.paid)}${f.pays.length?` <small style="color:var(--muted)">(${f.pays.map(p=>fmtDate(p.date)).join(", ")})</small>`:""}</td></tr>
      <tr><td style="border:none;padding:8px 0;color:var(--muted);border-top:1.5px solid var(--line)">SISA</td><td style="border:none;padding:8px 0;border-top:1.5px solid var(--line)"><b style="font-size:18px;color:var(--navy)">${rupiah(f.sisa)}</b> <span class="pill ${status==="DIBAYAR"?"ok":status==="SEBAGIAN"?"warn":"bad"}">${status}</span></td></tr>
    </table>
    <p style="font-size:11.5px;color:var(--muted);margin-top:10px">Pembayaran fee mengajar dibuka mulai tanggal 28 setiap bulan.</p>
  </div>
  <div class="modal-actions no-print"><button class="btn btn-light" onclick="closeModal()">Tutup</button><button class="btn btn-primary" onclick="printModal()">🖨️ Cetak Slip</button></div>`);
}
PAGES.tutor_honor = () => {
  setDesc("Fee mengajar Anda per bulan (dihitung dari jumlah siswa aktif)");
  const months=[]; let m=bulanIni; for(let i=0;i<6;i++){ months.push(m); m=previousMonths(m,1); }
  const list = months.map(x=>feeTutorBulan(SESSION.refId,x)).filter(f=>f.fee>0||f.paid>0);
  $("pageContent").innerHTML = `<div class="card"><div class="tbl-wrap"><table>
    <thead><tr><th>Bulan</th><th>Siswa × Fee</th><th>Total</th><th>Dibayar</th><th>Sisa</th><th></th></tr></thead><tbody>
    ${list.map(f=>`<tr><td><b>${esc(monthLabelID(f.m))}</b></td><td>${f.students} × ${rupiah(f.rate)}</td><td><b>${rupiah(f.fee)}</b></td><td>${rupiah(f.paid)}</td>
      <td><span class="pill ${f.sisa<=0.5?"ok":"bad"}">${f.sisa<=0.5?"Lunas":rupiah(f.sisa)}</span></td>
      <td><button class="btn btn-sm btn-light" onclick="slipFee('${SESSION.refId}','${f.m}')">🧾 Slip</button></td></tr>`).join("") || '<tr><td colspan="6"><div class="empty"><span class="ic">🧾</span>Belum ada fee mengajar dalam 6 bulan terakhir.</div></td></tr>'}
  </tbody></table></div>
  <p style="font-size:12px;color:var(--muted);margin-top:10px">Catatan: jumlah siswa bulan lalu dihitung dari status siswa (mulai/berhenti ditagih) yang tercatat di sistem.</p></div>`;
};

