/* =====================================================
   HD JUNIOR — Klien server: login, sinkronisasi data, akun, AI
   ===================================================== */
let ME = null;                 // pengguna yang login (dari server)
let FEATURES = {email:false, ai:false};
let CSRF = "";

// ---------- Pemanggil API ----------
async function api(method, url, body){
  const opt = {method, credentials:"same-origin", headers:{}};
  if(body!==undefined){ opt.headers["Content-Type"]="application/json"; opt.body=JSON.stringify(body); }
  if(method!=="GET" && CSRF) opt.headers["X-CSRF-Token"]=CSRF;
  let res;
  try{ res = await fetch(url, opt); }
  catch(e){ throw Object.assign(new Error("Tidak dapat terhubung ke server. Periksa koneksi internet."),{code:"NETWORK"}); }
  let data = {}; try{ data = await res.json(); }catch(e){}
  if(!res.ok){
    const err = Object.assign(new Error(data.message||("Galat server ("+res.status+")")),{status:res.status, code:data.code, key:data.key});
    if(res.status===401 && ME && !url.startsWith("/api/auth/")){ sessionExpired(); }
    throw err;
  }
  return data;
}
const aiOn = () => !!FEATURES.ai;

// ---------- Konversi data server <-> bentuk DB aplikasi ----------
const SYNC_COLS = ["tutor","kelas","siswa","presensi","nilai","tugas","pengumuman","materi","pendaftar","konfirmasi","pengumpulan"];
function snapshotToDB(d){
  const c = d.config||{};
  return normalizeDB({
    settings: c.settings||{}, levels: (c.levels||{}).list||[], jenisKelas: (c.jenisKelas||{}).list||[],
    tutor:d.tutor||[], kelas:d.kelas||[], siswa:d.siswa||[], presensi:d.presensi||[], nilai:d.nilai||[], tugas:d.tugas||[],
    pengumuman:d.pengumuman||[], materi:d.materi||[], pendaftar:d.pendaftar||[], konfirmasi:d.konfirmasi||[], pengumpulan:d.pengumpulan||[],
    notif:c.notif||{}, privacy:c.privacy||{},
    fin:{payments:d.payments||[], expenses:d.expenses||[], settings:c.finSettings||{}}
  });
}
function dbToRecords(db){
  const m = new Map();
  const put = (col,id,data) => m.set(col+":"+id, {collection:col, id, data, json:JSON.stringify(data)});
  put("config","settings", db.settings||{});
  put("config","levels", {list:db.levels||[]});
  put("config","jenisKelas", {list:db.jenisKelas||[]});
  put("config","finSettings", (db.fin||{}).settings||{});
  if(db.notif) put("config","notif", db.notif);
  if(db.privacy) put("config","privacy", db.privacy);
  SYNC_COLS.forEach(col => (db[col]||[]).forEach(r => { if(r && r.id) put(col, r.id, r); }));
  ((db.fin||{}).payments||[]).forEach(r => r && r.id && put("payments", r.id, r));
  ((db.fin||{}).expenses||[]).forEach(r => r && r.id && put("expenses", r.id, r));
  return m;
}

// ---------- Sinkronisasi ----------
// Setiap aksi di aplikasi memanggil persist() → scheduleSync(). Perubahan dihitung dengan
// membandingkan data sekarang dengan data terakhir yang dikonfirmasi server.
const SYNC = {base:new Map(), versions:{}, timer:null, inflight:null, status:"ok", retry:0};
// Koleksi yang boleh dikirim per peran (server tetap memeriksa ulang setiap perubahan).
const ACAD_COLS = ["tutor","kelas","siswa","presensi","nilai","tugas","pengumuman","materi","pendaftar","pengumpulan"];
const WRITABLE = {
  pimpinan:null,
  akademik:[...ACAD_COLS,"payments","konfirmasi","config:settings","config:levels","config:jenisKelas"],
  keuangan:["payments","expenses","konfirmasi"],
  tutor:["presensi","nilai","tugas","materi","pengumpulan"], siswa:["pengumpulan"], ortu:["konfirmasi"]
};
const allowKey = (allow, col, id) => !allow || allow.includes(col) || allow.includes(col+":"+id);
function setBase(){ SYNC.base = new Map([...dbToRecords(DB)].map(([k,v])=>[k,v.json])); }
function pendingChanges(){
  if(!DB || !ME) return [];
  const allow = WRITABLE[ME.role];
  if(allow && !allow.length) return [];
  const cur = dbToRecords(DB), out = [];
  for(const [k,r] of cur){
    if(!allowKey(allow, r.collection, r.id)) continue;
    if(SYNC.base.get(k)!==r.json) out.push({op:"put", collection:r.collection, id:r.id, data:r.data, baseVersion:SYNC.versions[k]||0, _json:r.json});
  }
  for(const k of SYNC.base.keys()){
    if(cur.has(k)) continue;
    const [collection, ...rest] = k.split(":"); const id = rest.join(":");
    if(collection==="config" || !allowKey(allow, collection, id)) continue;
    out.push({op:"delete", collection, id, baseVersion:SYNC.versions[k]||0});
  }
  return out;
}
function hasUnsyncedChanges(){ return !!SYNC.inflight || pendingChanges().length>0; }
function scheduleSync(){ if(!ME) return; clearTimeout(SYNC.timer); SYNC.timer = setTimeout(syncNow, 250); }
function setSyncStatus(st, msg){
  SYNC.status = st;
  const el = $("syncChip"); if(!el) return;
  const map = {ok:["✓ Tersimpan","ok"], saving:["⏳ Menyimpan…","info"], error:["⚠️ Belum tersimpan","bad"], offline:["⚠️ Offline","bad"]};
  const [t,c] = map[st]||map.ok;
  el.className = "pill "+c; el.textContent = t; el.title = msg||"";
  el.onclick = st==="error"||st==="offline" ? ()=>syncNow() : null;
  el.style.cursor = el.onclick ? "pointer" : "default";
}
async function syncNow(){
  if(!ME) return false;
  if(SYNC.inflight){ await SYNC.inflight.catch(()=>{}); }
  const changes = pendingChanges();
  if(!changes.length){ if(SYNC.status!=="error") setSyncStatus("ok"); return true; }
  setSyncStatus("saving");
  const payload = changes.map(({_json,...c})=>c);
  SYNC.inflight = api("POST","/api/sync",{changes:payload});
  try{
    const r = await SYNC.inflight;
    changes.forEach(c=>{
      const k = c.collection+":"+c.id;
      if(c.op==="delete") SYNC.base.delete(k); else SYNC.base.set(k, c._json);
      if(r.versions && r.versions[k]!==undefined) SYNC.versions[k]=r.versions[k];
    });
    if(r.patched && Object.keys(r.patched).length) applyPatched(r.patched);
    SYNC.retry = 0; setSyncStatus("ok");
    if(pendingChanges().length) scheduleSync();
    return true;
  }catch(e){
    if(e.status===409 && e.code!=="CONFLICT" || e.status===423){
      openModal(`<h3>Perubahan tidak disimpan</h3><p style="font-size:14px;color:var(--muted)">${esc(e.message)}</p><div class="modal-actions"><button class="btn btn-primary" onclick="closeModal()">Mengerti</button></div>`);
      await reloadData(true); return false;
    }
    if(e.status===409){
      toast("⚠️ "+e.message);
      await reloadData(); return false;
    }
    if(e.status===400 || e.status===403 || e.status===413){
      // Perubahan ditolak server (tidak valid / tidak berhak): kembalikan ke data server.
      openModal(`<h3>Perubahan tidak disimpan</h3><p style="font-size:13.5px;color:var(--muted)">${esc(e.message)}</p><div class="modal-actions"><button class="btn btn-primary" onclick="closeModal()">Mengerti</button></div>`);
      await reloadData(true); return false;
    }
    if(e.status===401) return false;
    setSyncStatus(e.code==="NETWORK"?"offline":"error", e.message);
    SYNC.retry = Math.min(6, SYNC.retry+1);
    clearTimeout(SYNC.timer); SYNC.timer = setTimeout(syncNow, 1500*Math.pow(2,SYNC.retry));
    return false;
  }finally{ SYNC.inflight = null; }
}
window.addEventListener("online", ()=>{ if(ME) syncNow(); });
// Server melengkapi sebagian data (NIS otomatis, nomor kuitansi, nomor WA, status persetujuan):
// salin hasilnya ke data di browser tanpa memuat ulang semuanya.
function applyPatched(patched){
  let touched = false;
  for(const [k,data] of Object.entries(patched)){
    const i = k.indexOf(":"), col = k.slice(0,i), id = k.slice(i+1);
    const arr = col==="payments" ? DB.fin?.payments : col==="expenses" ? DB.fin?.expenses : DB[col];
    const obj = Array.isArray(arr) ? arr.find(x=>x && x.id===id) : null;
    if(!obj) continue;
    Object.keys(obj).forEach(x=>delete obj[x]); Object.assign(obj, data);
    SYNC.base.set(k, JSON.stringify(obj)); touched = true;
  }
  if(touched && !$("modalBg").classList.contains("open") && currentPage) go(currentPage);
}

let ARSIP = false;  // true = muat seluruh data lama (default 12 bulan terakhir)
async function reloadData(keepModal){
  const d = await api("GET","/api/data"+(ARSIP?"?arsip=1":""));
  applySnapshot(d);
  if(!keepModal) closeModal();
  if(SESSION) go(currentPage);
}
function applySnapshot(d){
  ME = d.me; CSRF = d.me.csrf; FEATURES = d.features||FEATURES;
  LOCKS = (d.meta && d.meta.locks) || [];
  if(typeof setOffline==="function") setOffline(!navigator.onLine);
  DB = snapshotToDB(d.data);
  SYNC.versions = d.versions||{};
  syncFinance();
  setBase();
  setSyncStatus("ok");
  document.body.classList.toggle("ai-enabled", aiOn());
}

// ---------- Masuk ke aplikasi ----------
const ROLE_KEY = {pimpinan:"manajemen", akademik:"manajemen", keuangan:"manajemen", tutor:"tutor", siswa:"siswa", ortu:"ortu"};
const ROLE_NAME = {pimpinan:"Pimpinan", akademik:"Admin Akademik", keuangan:"Keuangan", tutor:"Tutor", siswa:"Siswa", ortu:"Orang Tua"};
async function enterApp(){
  const d = await api("GET","/api/data"+(ARSIP?"?arsip=1":""));
  applySnapshot(d);
  const role = ROLE_KEY[ME.role];
  const refId = ME.role==="tutor" ? ME.tutorId : (ME.siswaId||null);
  if(ME.role==="tutor" && !getTutor(refId)){ showAuth("login"); toast("Akun tutor belum terhubung ke Data Tutor. Hubungi admin."); return; }
  SESSION = {role, refId, nama:ME.name};
  $("loginScreen").style.display="none"; $("app").style.display="block";
  $("userName").textContent = ME.name;
  $("userRole").textContent = (ROLE_NAME[ME.role]||ME.role) + (role==="ortu" && getSiswa(refId) ? " · "+getSiswa(refId).nama : "") + (ME.email?" · "+ME.email:"");
  financeInit();
  try{ $("todayChip").textContent = "📅 " + new Date().toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"Asia/Jakarta"}); }catch(e){}
  buildNav(); go("dashboard");
  if(ME.mustChangePassword) formGantiPassword(true);
}
async function logout(){
  if(hasUnsyncedChanges()) await syncNow();
  try{ await api("POST","/api/auth/logout",{}); }catch(e){}
  ME=null; SESSION=null; DB=null; CSRF=""; SYNC.base=new Map(); SYNC.versions={}; LOCKS=[]; ARSIP=false; aiChat=[];
  if(typeof clearOfflineData==="function") clearOfflineData();
  $("app").style.display="none"; $("loginScreen").style.display="flex";
  showAuth("login");
}
function sessionExpired(){
  ME=null; SESSION=null;
  $("app").style.display="none"; $("loginScreen").style.display="flex";
  showAuth("login"); toast("Sesi berakhir. Silakan login kembali.");
}

// ---------- Layar login / setup / reset ----------
let authTab = "staff";
function showAuth(mode, extra){
  const box = $("authBox"); if(!box) return;
  if(mode==="setup"){
    box.innerHTML = `<h2>Buat Akun Admin Pertama</h2><p>Server baru terpasang. Masukkan kode setup dari file <b>.env</b> server (SETUP_TOKEN).</p>
      <div class="field"><label>Kode Setup</label><input id="su_token" type="password" autocomplete="off"></div>
      <div class="field"><label>Nama</label><input id="su_name" value="Administrator"></div>
      <div class="field"><label>Email</label><input id="su_email" type="email" autocomplete="username"></div>
      <div class="field"><label>Password (min. 10 karakter, huruf & angka)</label><input id="su_pw" type="password" autocomplete="new-password"></div>
      <div class="field"><label>Ulangi Password</label><input id="su_pw2" type="password" autocomplete="new-password"></div>
      <button class="btn btn-gold btn-block" id="su_btn" onclick="doSetup()">Buat Admin →</button>`;
    return;
  }
  if(mode==="setpw"){
    const {token, info} = extra;
    box.innerHTML = info ? `<h2>${info.purpose==="invite"?"Buat Password Akun":"Atur Password Baru"}</h2><p>Akun: <b>${esc(info.email)}</b></p>
      <div class="field"><label>Password Baru (min. 10 karakter, huruf & angka)</label><input id="rp_pw" type="password" autocomplete="new-password"></div>
      <div class="field"><label>Ulangi Password</label><input id="rp_pw2" type="password" autocomplete="new-password"></div>
      <button class="btn btn-gold btn-block" id="rp_btn" onclick="doResetPw('${esc(token)}')">Simpan Password →</button>`
      : `<h2>Tautan tidak berlaku</h2><p>Tautan sudah dipakai atau kedaluwarsa. Minta tautan baru lewat "Lupa password" atau hubungi admin.</p><button class="btn btn-light btn-block" onclick="location.hash='';showAuth('login')">Kembali ke Login</button>`;
    return;
  }
  if(mode==="forgot"){
    box.innerHTML = `<h2>Lupa Password</h2><p>Masukkan email akun staf Anda. Kami kirimkan tautan untuk membuat password baru.</p>
      <div class="field"><label>Email</label><input id="fp_email" type="email" autocomplete="username"></div>
      <button class="btn btn-gold btn-block" id="fp_btn" onclick="doForgot()">Kirim Tautan →</button>
      <p style="margin-top:14px;text-align:center"><a href="#" onclick="showAuth('login');return false">← Kembali ke login</a></p>`;
    return;
  }
  // Login email staf tampil langsung; siswa & orang tua lewat tombol di bawah.
  box.innerHTML = authTab==="staff" ? `<h2>Masuk ke Sistem</h2><p>Pimpinan, staf, dan tutor masuk dengan email dan password.</p>
      <div class="field"><label>Email</label><input id="li_email" type="email" autocomplete="username" placeholder="nama@email.com"></div>
      <div class="field"><label>Password</label><input id="li_pw" type="password" autocomplete="current-password" placeholder="Password Anda"></div>
      <button class="btn btn-gold btn-block" id="li_btn" onclick="doLogin()">Masuk →</button>
      <p style="margin-top:14px;text-align:center;font-size:13.5px"><a href="#" onclick="showAuth('forgot');return false">Lupa password?</a></p>
      <div class="login-alt"><p>Siswa atau orang tua? Masuk dengan NIS &amp; PIN:</p>
        <div class="row2"><button class="btn btn-light" onclick="authTab='siswa';showAuth('login')">🎒 Siswa</button><button class="btn btn-light" onclick="authTab='ortu';showAuth('login')">👪 Orang Tua</button></div></div>`
    : `<h2>Masuk ${authTab==="siswa"?"Siswa":"Orang Tua"}</h2><p>Masukkan NIS dan PIN 6 digit dari lembaga.</p>
      <div class="field"><label>${authTab==="siswa"?"NIS Siswa":"NIS Anak"}</label><input id="li_nis" placeholder="Contoh: HDJ-2601" autocapitalize="characters" autocomplete="username"></div>
      <div class="field"><label>PIN ${authTab==="siswa"?"Siswa":"Orang Tua"}</label><input id="li_pin" type="password" inputmode="numeric" maxlength="8" autocomplete="current-password"></div>
      <button class="btn btn-gold btn-block" id="li_btn" onclick="doLogin()">Masuk →</button>
      <p style="margin-top:14px;text-align:center;font-size:13px;color:var(--muted)">Lupa PIN? Hubungi admin lembaga untuk dibuatkan PIN baru.</p>
      <div class="login-alt"><button class="btn btn-light btn-block" onclick="authTab='staff';showAuth('login')">← Masuk dengan email (staf)</button></div>`;
  box.insertAdjacentHTML("beforeend",`<p style="margin-top:18px;text-align:center;font-size:12px;color:var(--muted)"><a href="#" onclick="bukaKebijakanPrivasi();return false">Kebijakan Privasi</a> · <a href="#" onclick="installApp();return false">📲 Pasang di HP</a></p>`);
  box.querySelectorAll("input").forEach(i=>i.addEventListener("keydown",e=>{ if(e.key==="Enter") doLogin(); }));
}
async function busy(btnId, fn){
  const b=$(btnId); const t=b?b.textContent:""; if(b){ b.disabled=true; b.textContent="Memproses…"; }
  try{ return await fn(); } finally { if(b){ b.disabled=false; b.textContent=t; } }
}
async function doLogin(){
  await busy("li_btn", async ()=>{
    try{
      if(authTab==="staff"){
        const r = await api("POST","/api/auth/login",{email:$("li_email").value.trim(), password:$("li_pw").value});
        if(r.otp){ showOtp(r); return; }
      }
      else await api("POST","/api/auth/student-login",{nis:$("li_nis").value.trim(), pin:$("li_pin").value.trim(), as:authTab});
      await enterApp();
    }catch(e){ toast(e.message); if($("li_pw")) $("li_pw").value=""; if($("li_pin")) $("li_pin").value=""; }
  });
}
async function doSetup(){
  if($("su_pw").value!==$("su_pw2").value){ toast("Ulangi password tidak sama."); return; }
  await busy("su_btn", async ()=>{
    try{
      await api("POST","/api/setup",{token:$("su_token").value.trim(), name:$("su_name").value.trim(), email:$("su_email").value.trim(), password:$("su_pw").value});
      const r = await api("POST","/api/auth/login",{email:$("su_email").value.trim(), password:$("su_pw").value});
      if(r.otp){ showOtp(r); toast("Admin dibuat ✓ Masukkan kode yang dikirim ke email."); return; }
      await enterApp(); toast("Admin dibuat ✓ Selamat datang!");
    }catch(e){ toast(e.message); }
  });
}
async function doForgot(){
  await busy("fp_btn", async ()=>{
    try{ const r = await api("POST","/api/auth/forgot",{email:$("fp_email").value.trim()}); showAuth("login"); openModal(`<h3>Periksa Email Anda</h3><p style="font-size:13.5px">${esc(r.message)}</p><div class="modal-actions"><button class="btn btn-primary" onclick="closeModal()">OK</button></div>`); }
    catch(e){ toast(e.message); }
  });
}
async function doResetPw(token){
  if($("rp_pw").value!==$("rp_pw2").value){ toast("Ulangi password tidak sama."); return; }
  await busy("rp_btn", async ()=>{
    try{
      const r = await api("POST","/api/auth/reset",{token, password:$("rp_pw").value});
      history.replaceState(null,"",location.pathname);
      authTab="staff"; showAuth("login"); $("li_email").value=r.email; $("li_pw").focus();
      toast("Password disimpan ✓ Silakan masuk.");
    }catch(e){ toast(e.message); }
  });
}

// Verifikasi dua langkah: kode 6 digit dikirim ke email staf saat login dari perangkat baru.
function showOtp(r){
  $("authBox").innerHTML = `<h2>Verifikasi Dua Langkah</h2><p>Kode 6 digit sudah dikirim ke <b>${esc(r.emailHint)}</b>. Berlaku 10 menit.</p>
    <div class="field"><label>Kode verifikasi</label><input id="otp_code" inputmode="numeric" maxlength="6" autocomplete="one-time-code" style="font-size:20px;letter-spacing:6px;text-align:center"></div>
    <label style="display:flex;gap:8px;font-size:13px;color:var(--ink);font-weight:500;margin-bottom:14px"><input type="checkbox" id="otp_remember" style="width:auto" checked> Percayai perangkat ini selama 30 hari</label>
    <button class="btn btn-gold btn-block" id="otp_btn">Verifikasi →</button>
    <p style="margin-top:14px;text-align:center;font-size:13px"><a href="#" id="otp_back">← Kembali</a></p>`;
  const go2 = () => busy("otp_btn", async ()=>{
    try{ await api("POST","/api/auth/otp",{challenge:r.challenge, code:$("otp_code").value.trim(), remember:$("otp_remember").checked}); await enterApp(); }
    catch(e){ toast(e.message); if(e.code==="OTP_EXPIRED") showAuth("login"); }
  });
  $("otp_btn").addEventListener("click", go2);
  $("otp_code").addEventListener("keydown", e=>{ if(e.key==="Enter") go2(); });
  $("otp_back").addEventListener("click", e=>{ e.preventDefault(); showAuth("login"); });
  $("otp_code").focus();
}

// ---------- Password sendiri ----------
function formGantiPassword(wajib){
  openModal(`<h3>${wajib?"Ganti Password Dulu":"Ganti Password"}</h3>
    ${wajib?`<p style="font-size:13px;color:var(--muted);margin-bottom:12px">Demi keamanan, buat password baru sebelum melanjutkan.</p>`:""}
    <div class="field"><label>Password Lama</label><input id="cp_old" type="password" autocomplete="current-password"></div>
    <div class="field"><label>Password Baru (min. 10 karakter, huruf & angka)</label><input id="cp_new" type="password" autocomplete="new-password"></div>
    <div class="field"><label>Ulangi Password Baru</label><input id="cp_new2" type="password" autocomplete="new-password"></div>
    <p style="font-size:12px;color:var(--muted)">Setelah diganti, semua perangkat lain yang memakai akun ini otomatis keluar.</p>
    <div class="modal-actions">${wajib?"":`<button class="btn btn-light" onclick="closeModal()">Batal</button>`}<button class="btn btn-primary" id="cp_btn" onclick="doGantiPassword()">Simpan</button></div>`);
}
async function doGantiPassword(){
  if($("cp_new").value!==$("cp_new2").value){ toast("Ulangi password baru tidak sama."); return; }
  await busy("cp_btn", async ()=>{
    try{ await api("POST","/api/auth/password",{current:$("cp_old").value, next:$("cp_new").value}); const m=await api("GET","/api/auth/me"); ME=m.me; CSRF=m.me.csrf; closeModal(); toast("Password diganti ✓"); }
    catch(e){ toast(e.message); }
  });
}
PAGES.tutor_akunsaya = () => {
  setDesc("Informasi akun dan keamanan");
  $("pageContent").innerHTML = `<div class="card" style="max-width:520px"><h3>🔑 Akun Saya</h3>
    <div class="list-item"><div style="flex:1;color:var(--muted)">Nama</div><b>${esc(ME.name)}</b></div>
    <div class="list-item"><div style="flex:1;color:var(--muted)">Email login</div><b>${esc(ME.email)}</b></div>
    <button class="btn btn-primary" style="margin-top:14px" onclick="formGantiPassword()">Ganti Password</button></div>`;
};

// ---------- PIN siswa & orang tua ----------
function pinBadge(s){
  const p = s._pin||{};
  const b = (ok,l)=>`<span class="pill ${ok?"ok":"gray"}" style="font-size:10.5px">${l} ${ok?"✓":"—"}</span>`;
  return b(p.siswa,"Siswa")+" "+b(p.ortu,"Ortu");
}
function resetPinSiswa(id, fresh){
  const s = getSiswa(id); if(!s) return;
  if(fresh){ doResetPin(id,"both"); return; }
  openModal(`<h3>Buat / Reset PIN — ${esc(s.nama)}</h3>
    <p style="font-size:13px;color:var(--muted);margin-bottom:12px">PIN baru 6 digit akan dibuat dan <b>hanya ditampilkan sekali</b>. PIN lama langsung tidak berlaku dan perangkat yang sedang login akan keluar.</p>
    <div class="field"><label>PIN yang dibuat</label><select id="pin_which"><option value="both">Siswa & Orang Tua</option><option value="siswa">Siswa saja</option><option value="ortu">Orang Tua saja</option></select></div>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="doResetPin('${id}',$('pin_which').value)">Buat PIN</button></div>`);
}
async function doResetPin(id, which){
  try{
    const r = await api("POST",`/api/students/${encodeURIComponent(id)}/pins`,{which});
    const s = getSiswa(id);
    if(s){ s._pin = {...(s._pin||{}), ...(r.siswa?{siswa:true}:{}), ...(r.ortu?{ortu:true}:{})}; setBase(); }
    const url = location.origin;
    const waTxt = "Assalamualaikum "+(s?.ortu||"Bapak/Ibu")+", berikut akses aplikasi "+DB.settings.nama+" untuk ananda "+r.nama+":\n\n• Alamat: "+url+"\n• NIS: "+r.nis+(r.siswa?"\n• PIN Siswa: "+r.siswa:"")+(r.ortu?"\n• PIN Orang Tua: "+r.ortu:"")+"\n\nMohon PIN tidak dibagikan ke pihak lain. Terima kasih 🙏";
    openModal(`<h3>PIN Baru — ${esc(r.nama)}</h3>
      <div style="background:var(--gold-soft);border-radius:12px;padding:14px;font-size:14px;line-height:1.9">NIS: <b>${esc(r.nis)}</b>${r.siswa?`<br>PIN Siswa: <b style="font-size:18px;letter-spacing:2px">${esc(r.siswa)}</b>`:""}${r.ortu?`<br>PIN Orang Tua: <b style="font-size:18px;letter-spacing:2px">${esc(r.ortu)}</b>`:""}</div>
      <p style="font-size:12px;color:var(--bad);margin-top:10px">⚠️ Catat atau kirim sekarang. PIN tidak bisa dilihat lagi setelah jendela ini ditutup.</p>
      <div class="modal-actions">${s?.hp?`<a class="btn btn-gold" target="_blank" rel="noopener" href="${waUrl(s.hp, waTxt)}">📤 Kirim via WhatsApp</a>`:""}<button class="btn btn-primary" onclick="closeModal();go(currentPage)">Selesai</button></div>`);
  }catch(e){ toast(e.message); }
}

// ---------- Akun staf ----------
function akunBadge(t){
  const a = t._akun;
  if(!a) return `<span style="color:var(--muted)">Belum ada</span><br><button class="btn btn-sm btn-light" style="margin-top:4px" onclick="formAkunTutor('${t.id}')">✉️ Buat akun</button>`;
  const st = !a.aktif ? ["Nonaktif","gray"] : a.siap ? ["Aktif","ok"] : ["Menunggu undangan","warn"];
  return `${esc(a.email)}<br><span class="pill ${st[1]}" style="font-size:10.5px">${st[0]}</span>`;
}
function formAkunTutor(tutorId){
  const t = getTutor(tutorId);
  openModal(`<h3>Buat Akun Login — ${esc(t.nama)}</h3>
    <div class="field"><label>Email tutor</label><input id="ak_email" type="email" placeholder="tutor@gmail.com"></div>
    <p style="font-size:12.5px;color:var(--muted)">${FEATURES.email?"Undangan untuk membuat password dikirim ke email ini.":"Email server belum aktif: Anda akan mendapat tautan undangan untuk dikirim manual (WA)."}</p>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="createAccount({email:$('ak_email').value.trim(), role:'tutor', tutorId:'${t.id}'})">Buat & Undang</button></div>`);
}
async function createAccount(body){
  try{
    const r = await api("POST","/api/users", body);
    showInviteResult(r, body.email);
    await refreshAccounts();
  }catch(e){ toast(e.message); }
}
function showInviteResult(r, email){
  openModal(r.emailed
    ? `<h3>Undangan terkirim ✓</h3><p style="font-size:13.5px">Email undangan dikirim ke <b>${esc(email||"")}</b>. Minta pengguna memeriksa kotak masuk / Spam.</p><div class="modal-actions"><button class="btn btn-primary" onclick="closeModal()">OK</button></div>`
    : `<h3>Tautan untuk dibagikan</h3><p style="font-size:13px;color:var(--muted)">${r.emailError?"Email gagal terkirim ("+esc(r.emailError)+"). ":"Email server belum aktif. "}Kirim tautan ini ke pengguna (WA/chat pribadi). Tautan sekali pakai.</p>
       <textarea id="inv_link" rows="3" readonly style="font-size:12px">${esc(r.link)}</textarea>
       <div class="modal-actions"><button class="btn btn-light" onclick="salinTeks('inv_link')">📋 Salin</button><button class="btn btn-primary" onclick="closeModal()">Selesai</button></div>`);
}
async function refreshAccounts(){
  // Muat ulang data agar status akun di Data Tutor ikut diperbarui.
  if(!hasUnsyncedChanges()){ const d=await api("GET","/api/data"); applySnapshot(d); }
  if(["akun","tutor"].includes(currentPage)) go(currentPage);
}
PAGES.manajemen_akun = async () => {
  setDesc("Akun login staf (email + password). Siswa & orang tua memakai NIS + PIN.");
  setActions(`<button class="btn btn-light" onclick="formAkunBaru('staf')">+ Akun Staf</button> <button class="btn btn-gold" onclick="formAkunBaru('tutor')">+ Akun Tutor</button>`);
  $("pageContent").innerHTML = `<div class="card"><div class="empty">Memuat…</div></div>`;
  let users=[]; try{ users=(await api("GET","/api/users")).users; }catch(e){ $("pageContent").innerHTML=`<div class="card"><div class="empty">${esc(e.message)}</div></div>`; return; }
  if(currentPage!=="akun") return;
  $("pageContent").innerHTML = `<div class="card"><div class="tbl-wrap"><table>
    <thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Status</th><th>Login Terakhir</th><th></th></tr></thead><tbody>
    ${users.map(u=>{
      const st = !u.active?["Nonaktif","gray"]: u.lockedUntil && new Date(u.lockedUntil)>new Date() ? ["Terkunci sementara","bad"] : u.ready?["Aktif","ok"]:["Menunggu undangan","warn"];
      const me = u.id===ME.id;
      return `<tr><td><b>${esc(u.name)}</b>${me?' <span class="pill info" style="font-size:10px">Anda</span>':""}${u.tutorId?`<br><small style="color:var(--muted)">Tutor: ${esc(getTutor(u.tutorId)?.nama||"—")}</small>`:""}</td>
        <td>${esc(u.email)}</td><td>${u.role==="tutor"||u.id===ME.id?`<span class="pill ${u.role==="pimpinan"?"gold":"info"}">${ROLE_NAME[u.role]}</span>`:`<select style="width:auto;padding:4px 8px;font-size:12px" onchange="ubahPeran('${u.id}',this.value)">${["pimpinan","akademik","keuangan"].map(r=>`<option value="${r}" ${r===u.role?"selected":""}>${ROLE_NAME[r]}</option>`).join("")}</select>`}</td>
        <td><span class="pill ${st[1]}">${st[0]}</span></td><td>${u.lastLoginAt?new Date(u.lastLoginAt).toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short"}):"—"}</td>
        <td style="white-space:nowrap">
          <button class="btn btn-sm btn-light" onclick="kirimUndangan('${u.id}','${esc(u.email)}')">${u.ready?"🔁 Link reset":"✉️ Kirim ulang"}</button>
          ${me?"":`<button class="btn btn-sm btn-light" onclick="toggleAkun('${u.id}',${!u.active})">${u.active?"Nonaktifkan":"Aktifkan"}</button> <button class="btn btn-sm btn-danger" onclick="hapusAkun('${u.id}')">✕</button>`}
        </td></tr>`;
    }).join("")}
    </tbody></table></div>
    <p style="font-size:12px;color:var(--muted);margin-top:10px">Akun terkunci otomatis 15 menit setelah 8 kali salah password. Menonaktifkan akun atau mengubah peran langsung mengeluarkan semua sesi login akun tersebut. Pimpinan, admin akademik, dan keuangan memakai verifikasi dua langkah (kode via email) saat login dari perangkat baru.</p></div>`;
};
function formAkunBaru(jenis){
  const free = DB.tutor.filter(t=>!t._akun && t.status==="Aktif");
  if(jenis==="tutor" && !free.length){ toast("Semua tutor aktif sudah punya akun. Tambah tutor di Data Tutor dulu."); return; }
  openModal(`<h3>Akun ${jenis==="tutor"?"Tutor":"Staf"} Baru</h3>
    ${jenis==="tutor"?`<div class="field"><label>Tutor</label><select id="ak_tutor">${free.map(t=>`<option value="${t.id}">${esc(t.nama)}</option>`).join("")}</select></div>`
      :`<div class="field"><label>Nama</label><input id="ak_name"></div>
        <div class="field"><label>Peran</label><select id="ak_role"><option value="akademik">Admin Akademik — siswa, kelas, nilai, PSB, tagihan SPP</option><option value="keuangan">Keuangan — transaksi, laporan, fee & profit</option><option value="pimpinan">Pimpinan — semua akses + persetujuan & tutup buku</option></select></div>`}
    <div class="field"><label>Email</label><input id="ak_email" type="email"></div>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="${jenis==="tutor"?"createAccount({role:'tutor', email:$('ak_email').value.trim(), tutorId:$('ak_tutor').value})":"createAccount({role:$('ak_role').value, email:$('ak_email').value.trim(), name:$('ak_name').value.trim()})"}">Buat & Undang</button></div>`);
}
async function ubahPeran(id, role){ try{ await api("PATCH",`/api/users/${id}`,{role}); toast("Peran diubah ✓ (pengguna perlu login ulang)"); refreshAccounts(); }catch(e){ toast(e.message); refreshAccounts(); } }
async function kirimUndangan(id,email){ try{ showInviteResult(await api("POST",`/api/users/${id}/invite`,{}), email); }catch(e){ toast(e.message); } }
async function toggleAkun(id,active){ try{ await api("PATCH",`/api/users/${id}`,{active}); toast(active?"Akun diaktifkan ✓":"Akun dinonaktifkan ✓"); refreshAccounts(); }catch(e){ toast(e.message); } }
function hapusAkun(id){
  openModal(`<h3>Hapus akun login?</h3><p style="font-size:13.5px;color:var(--muted)">Akun login dihapus (data tutor tetap ada). Pengguna langsung keluar dari semua perangkat.</p>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-danger" onclick="doHapusAkun('${id}')">Hapus</button></div>`);
}

// ---------- Jejak aktivitas ----------
const AUDIT_LABEL = {login:"Login",login_failed:"Login gagal",login_locked:"Akun terkunci",logout:"Logout",create:"Tambah",update:"Ubah",delete:"Hapus",setup_admin:"Setup admin",password_change:"Ganti password",password_reset:"Reset password",password_reset_requested:"Minta reset password",invite_accepted:"Terima undangan",user_create:"Buat akun",user_invite:"Undangan akun",user_reset_link:"Link reset akun",user_update:"Ubah akun",user_delete:"Hapus akun",student_pin_reset:"Reset PIN siswa",email_sent:"Kirim email",ai_assistant:"Tanya Asisten AI",void:"Batalkan transaksi",approve:"Setujui",reject:"Tolak",close_books:"Tutup buku",reopen_books:"Buka buku",otp_sent:"Kode 2FA dikirim",file_upload:"Unggah file",wa_sent:"Kirim WA",privacy_export:"Ekspor data pribadi",anonymize:"Anonimkan siswa"};
PAGES.manajemen_audit = async () => {
  setDesc("200 aktivitas terakhir: login, perubahan data, akun (tidak dapat diubah/dihapus)");
  $("pageContent").innerHTML = `<div class="card"><div class="empty">Memuat…</div></div>`;
  let rows=[]; try{ rows=(await api("GET","/api/admin/audit?limit=200")).rows; }catch(e){ $("pageContent").innerHTML=`<div class="card"><div class="empty">${esc(e.message)}</div></div>`; return; }
  if(currentPage!=="audit") return;
  const name = (col,id) => { const map={siswa:getSiswa,tutor:getTutor,kelas:getKelas}; return map[col]&&map[col](id)?.nama || ""; };
  $("pageContent").innerHTML = `<div class="card"><div class="tbl-wrap"><table>
    <thead><tr><th>Waktu</th><th>Pengguna</th><th>Aktivitas</th><th>Data</th><th>IP</th></tr></thead><tbody>
    ${rows.map(r=>`<tr><td style="white-space:nowrap">${new Date(r.at).toLocaleString("id-ID",{dateStyle:"short",timeStyle:"medium"})}</td><td>${esc(r.actor_label||"—")}</td>
      <td><span class="pill ${/failed|locked|delete/.test(r.action)?"bad":/login|logout/.test(r.action)?"gray":"info"}">${esc(AUDIT_LABEL[r.action]||r.action)}</span></td>
      <td style="font-size:12px">${r.collection?esc(r.collection)+" "+esc(name(r.collection,r.record_id)||r.record_id||""):""}${r.detail&&r.detail.amount?" · "+rupiah(r.detail.amount):""}</td><td style="font-size:12px;color:var(--muted)">${esc(r.ip||"")}</td></tr>`).join("") || '<tr><td colspan="5"><div class="empty">Belum ada aktivitas.</div></td></tr>'}
    </tbody></table></div></div>`;
};

// ---------- AI ----------
// Tampilkan teks AI dengan format ringan (tebal, daftar, baris baru) — selalu di-escape dulu.
function md(t){
  return esc(t).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/^#{1,4}\s*(.+)$/gm,"<b>$1</b>")
    .replace(/^\s*[-•*]\s+(.+)$/gm,"<div style='padding-left:14px;text-indent:-10px'>• $1</div>").replace(/\n/g,"<br>").replace(/(<\/div>)<br>/g,"$1");
}
let aiChat = [];
const AI_SARAN = ["Siapa saja yang belum bayar SPP bulan ini?","Ringkas kondisi keuangan 3 bulan terakhir","Siswa mana yang kehadirannya di bawah 75%?","Berapa siswa aktif per kelas dan tutornya?","Bagaimana perkembangan pendaftar baru (PSB)?"];
PAGES.manajemen_asisten = () => {
  setDesc("Tanya apa saja tentang data siswa, kelas, kehadiran, nilai, dan keuangan");
  if(!aiOn()){ $("pageContent").innerHTML = `<div class="card"><div class="empty"><span class="ic">✨</span>Fitur AI belum diaktifkan di server.<br><small>Admin server perlu mengisi <b>ANTHROPIC_API_KEY</b> di file .env lalu restart aplikasi.</small></div></div>`; return; }
  setActions(aiChat.length?`<button class="btn btn-light" onclick="aiChat=[];go('asisten')">🧹 Percakapan Baru</button>`:"");
  $("pageContent").innerHTML = `<div class="card">
    <div id="aiLog" style="min-height:220px;max-height:60vh;overflow-y:auto;margin-bottom:12px">
      ${aiChat.length ? aiChat.map(m=>`<div class="ai-msg ${m.role}">${m.role==="user"?esc(m.content):md(m.content)}</div>`).join("")
        : `<div class="empty" style="padding:20px"><span class="ic">✨</span>Asisten membaca data terbaru lembaga (tanpa PIN, nomor HP, atau email).<div class="chip-row" style="justify-content:center;margin-top:12px">${AI_SARAN.map(q=>`<button class="chip" onclick="aiAsk(this.textContent)">${esc(q)}</button>`).join("")}</div></div>`}
    </div>
    <div style="display:flex;gap:8px"><textarea id="aiQ" rows="2" placeholder="Tulis pertanyaan… (Enter untuk kirim)" style="flex:1"></textarea><button class="btn btn-gold" id="aiBtn" onclick="aiAsk()">Kirim</button></div>
    <p style="font-size:11.5px;color:var(--muted);margin-top:8px">Jawaban AI bisa keliru — periksa angka penting di menu terkait. Angka resmi profit sharing ada di menu Profit Sharing.</p></div>`;
  $("aiQ").addEventListener("keydown",e=>{ if(e.key==="Enter" && !e.shiftKey){ e.preventDefault(); aiAsk(); } });
  const log=$("aiLog"); log.scrollTop=log.scrollHeight;
};
async function aiAsk(q){
  q = (q || $("aiQ").value).trim(); if(!q) return;
  if(hasUnsyncedChanges()) await syncNow();
  aiChat.push({role:"user", content:q});
  go("asisten");
  $("aiLog").insertAdjacentHTML("beforeend",`<div class="ai-msg assistant" id="aiWait">⏳ Sedang berpikir…</div>`); $("aiLog").scrollTop=1e9;
  $("aiBtn").disabled=true;
  try{
    const r = await api("POST","/api/ai/assistant",{question:q, history:aiChat.slice(0,-1).slice(-6)});
    aiChat.push({role:"assistant", content:r.text});
  }catch(e){ aiChat.push({role:"assistant", content:"⚠️ "+e.message}); }
  if(currentPage==="asisten") go("asisten");
}
async function aiRaporNote(){
  const sid=$("f_siswa").value; if(!sid){ toast("Pilih siswa dulu."); return; }
  const g=k=>Number($("f_"+k).value)||0;
  const nilai={speaking:g("speaking"),listening:g("listening"),reading:g("reading"),writing:g("writing"),grammar:g("grammar"),vocab:g("vocab")};
  if(Object.values(nilai).every(v=>v===0)){ toast("Isi nilai dulu."); return; }
  const s=getSiswa(sid), k=getKelas($("f_kelas").value), pct=attendPct(sid);
  const ta=$("f_cat"); const old=ta.value; ta.value="✨ AI sedang menulis…"; ta.disabled=true;
  try{ const r=await api("POST","/api/ai/rapor",{nama:s?.nama, level:k?.level||s?.level, periode:$("f_periode").value, nilai, kehadiran:pct===null?null:pct+"%", catatan:old}); ta.value=r.text; }
  catch(e){ ta.value=old; toast(e.message); }
  finally{ ta.disabled=false; }
}
async function aiDraftAnn(){
  const ins=$("f_aiAnn").value.trim(); if(!ins){ toast("Tulis poin pengumumannya dulu."); return; }
  $("f_isi").value="✨ AI sedang menulis…";
  try{
    const r=await api("POST","/api/ai/draft",{kind:"pengumuman", instruksi:ins});
    const lines=r.text.split("\n"); const judul=lines.shift().replace(/^\**|\**$/g,"").replace(/^judul\s*:\s*/i,"").trim();
    $("f_judul").value=judul; $("f_isi").value=lines.join("\n").trim();
  }catch(e){ $("f_isi").value=""; toast(e.message); }
}
// Pengingat SPP: WA atau email, teks bisa dibuat AI.
function formPengingat(studentId, m){
  syncFinance();
  const st=state.students.find(x=>x.id===studentId), s=getSiswa(studentId); if(!st) return;
  const stat=statusForStudent(st,m), sisa=Math.max(0,stat.due-stat.paid);
  const def=`Assalamualaikum ${s?.ortu||"Bapak/Ibu"}, kami dari ${DB.settings.nama}. Mengingatkan pembayaran SPP a.n. ${st.name} bulan ${monthLabelID(m)} sebesar ${rupiah(sisa)}. Terima kasih 🙏`;
  openModal(`<h3>Pengingat SPP — ${esc(st.name)}</h3>
    <div class="field"><label style="display:flex;justify-content:space-between;align-items:center">Pesan ${aiOn()?`<button type="button" class="btn btn-sm btn-light" onclick="aiPengingat('${studentId}','${m}',${sisa})">✨ Tulis ulang dengan AI</button>`:""}</label><textarea id="pg_text" rows="6">${esc(def)}</textarea></div>
    <div class="modal-actions" style="flex-wrap:wrap">
      <button class="btn btn-light" onclick="closeModal()">Tutup</button>
      ${s?.hp?(FEATURES.wa?`<button class="btn btn-gold" id="pg_wa" onclick="kirimWaApi('${studentId}','pg_text','pg_wa')">💬 Kirim WhatsApp (otomatis)</button>`:`<button class="btn btn-gold" onclick="window.open(waUrl('${esc(s.hp)}',$('pg_text').value),'_blank','noopener')">💬 Buka WhatsApp</button>`):`<span style="font-size:12px;color:var(--muted);align-self:center">No. WA belum diisi</span>`}
      ${FEATURES.email && s?.emailOrtu?`<button class="btn btn-primary" id="pg_mail" onclick="kirimEmailOrtu('${studentId}','Pengingat SPP ${esc(monthLabelID(m))}',$('pg_text').value,'pg_mail')">✉️ Kirim Email</button>`:""}
    </div>`);
}
async function aiPengingat(studentId, m, sisa){
  const s=getSiswa(studentId); const ta=$("pg_text"); const old=ta.value; ta.value="✨ AI sedang menulis…";
  try{ ta.value=(await api("POST","/api/ai/draft",{kind:"wa_spp", konteks:{namaOrtu:s?.ortu||"", namaSiswa:s?.nama, bulan:monthLabelID(m), nominal:rupiah(sisa)}})).text; }
  catch(e){ ta.value=old; toast(e.message); }
}
async function kirimEmailOrtu(siswaId, subject, message, btn){
  await busy(btn, async ()=>{ try{ const r=await api("POST","/api/notify/email",{siswaId, subject, message}); toast("Email terkirim ke "+r.to+" ✓"); }catch(e){ toast(e.message); } });
}
async function aiPsbFollowup(pid){
  const p=DB.pendaftar.find(x=>x.id===pid); if(!p) return;
  openModal(`<h3>Follow-up — ${esc(p.nama)}</h3><div class="field"><textarea id="pg_text" rows="6">✨ AI sedang menulis…</textarea></div>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Tutup</button>${p.hp?`<button class="btn btn-gold" onclick="window.open(waUrl('${esc(p.hp)}',$('pg_text').value),'_blank','noopener')">💬 Kirim WhatsApp</button>`:""}</div>`);
  try{ $("pg_text").value=(await api("POST","/api/ai/draft",{kind:"psb_followup", konteks:{namaCalon:p.nama, namaWali:p.ortu, program:p.level, catatan:p.catatan}})).text; }
  catch(e){ $("pg_text").value=""; toast(e.message); }
}
async function aiFinanceAnalysis(){
  const m = $("printReportMonth")?.value || $("reportMonth")?.value || monthNow;
  const card=$("aiFinanceCard"), out=$("aiFinanceOut"); card.style.display="block"; out.innerHTML="⏳ AI sedang menganalisis…"; card.scrollIntoView({behavior:"smooth",block:"start"});
  if(hasUnsyncedChanges()) await syncNow();
  // Angka dihitung ulang oleh mesin keuangan di server (sama persis dengan layar).
  try{ out.innerHTML = md((await api("POST","/api/ai/finance",{bulan:m})).text) + `<p style="font-size:11.5px;color:var(--muted);margin-top:10px">Analisis AI untuk ${esc(monthLabelID(m))} — periksa kembali angka penting sebelum mengambil keputusan.</p>`; }
  catch(e){ out.innerHTML = `<span style="color:var(--bad)">${esc(e.message)}</span>`; }
}

// ---------- Mulai ----------
async function boot(){
  document.querySelectorAll(".logo-img").forEach(i=>i.src=HD_LOGO);
  const h = location.hash.match(/^#(reset|undangan)=([A-Za-z0-9_-]{20,})$/);
  if(h){
    let info=null; try{ info=(await api("POST","/api/auth/token-info",{token:h[2]})).info; }catch(e){}
    showAuth("setpw",{token:h[2], info}); return;
  }
  try{
    const m = await api("GET","/api/auth/me");
    if(m.me){ ME=m.me; CSRF=m.me.csrf; await enterApp(); return; }
    const st = await api("GET","/api/setup/status");
    showAuth(st.needsSetup ? "setup" : "login");
  }catch(e){
    showAuth("login"); toast(e.message);
  }
}

async function doHapusAkun(id){ try{ await api('DELETE','/api/users/'+encodeURIComponent(id)); closeModal(); toast('Akun dihapus.'); refreshAccounts(); }catch(e){ toast(e.message); } }
function salinTeks(id){ const el=$(id); el.select(); (navigator.clipboard?navigator.clipboard.writeText(el.value):Promise.reject()).then(()=>toast('Disalin ✓')).catch(()=>{ document.execCommand('copy'); toast('Disalin ✓'); }); }

async function muatArsip(){ ARSIP=true; toast("Memuat seluruh arsip…"); await reloadData(); toast("Arsip lengkap dimuat ✓"); }
