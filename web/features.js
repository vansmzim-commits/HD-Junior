/* =====================================================
   HD STAR — Fitur v2.1: tutup buku, persetujuan, konfirmasi bayar, pengumpulan tugas,
   jadwal sesi, notifikasi otomatis, kesehatan sistem, privasi data (UU PDP)
   ===================================================== */
const canDo = p => !!(ME && Array.isArray(ME.perms) && ME.perms.includes(p));
let LOCKS = [];
const isLocked = m => LOCKS.some(l => l.month === m);
const fmtDT = d => d ? new Date(d).toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short"}) : "—";

// ---------- Tutup buku & persetujuan ----------
PAGES.manajemen_tutupbuku = () => {
  setDesc("Kunci transaksi bulan yang sudah selesai agar laporan & profit tidak berubah");
  syncFinance();
  const months=[]; let m=previousMonths(bulanIni,1); for(let i=0;i<12;i++){ if(!bookStartMonth() || m>=bookStartMonth()) months.push(m); m=previousMonths(m,1); }
  const pend = DB.fin.expenses.filter(e=>!e.void && e.approval && e.approval.status==="pending");
  $("pageContent").innerHTML = `
    ${pend.length?`<div class="card" style="border-left:4px solid var(--warn)"><h3>⏳ Menunggu Persetujuan (${pend.length})</h3><div class="tbl-wrap"><table>
      <thead><tr><th>Tanggal</th><th>Periode</th><th>Jenis</th><th>Penerima</th><th>Nominal</th><th>Dicatat oleh</th><th></th></tr></thead><tbody>
      ${pend.map(e=>`<tr><td>${esc(e.date)}</td><td>${esc(e.period)}</td><td>${esc(e.category)}</td><td>${esc(expenseRecipientLabel(e))}</td><td><b>${rupiah(e.amount)}</b></td><td>${esc(e.approval.requestedByLabel||"")}</td>
        <td style="white-space:nowrap">${canDo("approve") && e.approval.requestedBy!==ME.id ? `<button class="btn btn-sm btn-primary" onclick="approveExpense('${e.id}',true)">✓ Setujui</button> <button class="btn btn-sm btn-danger" onclick="approveExpense('${e.id}',false)">Tolak</button>` : `<small style="color:var(--muted)">${e.approval.requestedBy===ME.id?"perlu pimpinan lain":"menunggu pimpinan"}</small>`}</td></tr>`).join("")}
      </tbody></table></div><p style="font-size:12px;color:var(--muted);margin-top:8px">Pembayaran Management Fee & Profit Sharing baru dihitung "sudah dibayar" setelah disetujui pimpinan lain (bukan yang mencatat).</p></div>`:""}
    <div class="card"><h3>🔒 Tutup Buku Bulanan</h3><div class="tbl-wrap"><table>
      <thead><tr><th>Bulan</th><th>Pendapatan</th><th>Pengeluaran</th><th>Profit Siap</th><th>Status</th><th></th></tr></thead><tbody>
      ${months.map(mm=>{ const r=reportData(mm); const l=LOCKS.find(x=>x.month===mm);
        return `<tr><td><b>${esc(monthLabelID(mm))}</b></td><td>${rupiah(r.income)}</td><td>${rupiah(r.expenseTotal)}</td><td>${rupiah(r.profitReady)}</td>
        <td>${l?`<span class="pill gray">🔒 Ditutup</span><br><small style="color:var(--muted)">${esc(l.lockedBy)} · ${fmtDT(l.lockedAt)}</small>`:`<span class="pill info">Terbuka</span>`}</td>
        <td style="white-space:nowrap">${canDo("closeBooks")?(l?`<button class="btn btn-sm btn-light" onclick="formBukaBuku('${mm}')">Buka kembali</button>`:`<button class="btn btn-sm btn-primary" onclick="formTutupBuku('${mm}')">Tutup buku</button>`):""}</td></tr>`; }).join("")}
      </tbody></table></div>
      <p style="font-size:12px;color:var(--muted);margin-top:8px">Setelah ditutup, pemasukan & pengeluaran bulan itu tidak bisa ditambah, diubah, atau dibatalkan. Hanya pimpinan yang bisa membuka kembali, dengan alasan yang tercatat di jejak audit.</p></div>`;
};
function formTutupBuku(m){
  openModal(`<h3>Tutup buku ${esc(monthLabelID(m))}?</h3><p style="font-size:13px;color:var(--muted);margin-bottom:10px">Pastikan semua SPP, pengeluaran, fee, dan profit sharing bulan ini sudah dicatat. Cetak laporan keuangannya terlebih dahulu.</p>
    <div class="field"><label>Catatan (opsional)</label><input id="tb_note" placeholder="mis. sudah dicek bersama keuangan"></div>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="doTutupBuku('${m}')">🔒 Tutup Buku</button></div>`);
}
async function doTutupBuku(m){
  if(hasUnsyncedChanges()) await syncNow();
  try{ const r=await api("POST","/api/finance/close",{bulan:m, catatan:$("tb_note").value.trim()}); LOCKS=r.locks; closeModal(); toast("Buku "+monthLabelID(m)+" ditutup ✓"); go(currentPage); }catch(e){ toast(e.message); }
}
function formBukaBuku(m){
  openModal(`<h3>Buka kembali ${esc(monthLabelID(m))}?</h3><div class="field"><label>Alasan (wajib, tercatat di audit)</label><input id="tb_reason" placeholder="mis. koreksi pembayaran SPP yang terlewat"></div>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-danger" onclick="doBukaBuku('${m}')">Buka Kembali</button></div>`);
}
async function doBukaBuku(m){
  try{ const r=await api("POST","/api/finance/reopen",{bulan:m, alasan:$("tb_reason").value.trim()}); LOCKS=r.locks; closeModal(); toast("Buku dibuka kembali."); go(currentPage); }catch(e){ toast(e.message); }
}
async function approveExpense(id, approve){
  let note="";
  if(!approve){ note = await askText("Alasan menolak", "mis. nominal tidak sesuai"); if(note===null) return; }
  if(hasUnsyncedChanges()) await syncNow();
  try{
    const r=await api("POST",`/api/approvals/expense/${encodeURIComponent(id)}`,{approve, note});
    const e=DB.fin.expenses.find(x=>x.id===id); if(e){ e.approval=r.approval; SYNC.versions["expenses:"+id]=r.version; setBase(); }
    toast(approve?"Disetujui ✓":"Ditolak."); if(document.getElementById("finRoot").style.display!=="none") renderAll(); else go(currentPage);
  }catch(e){ toast(e.message); }
}
function askText(title, placeholder){
  return new Promise(res=>{
    openModal(`<h3>${esc(title)}</h3><div class="field"><input id="ask_txt" placeholder="${esc(placeholder||"")}"></div><div class="modal-actions"><button class="btn btn-light" id="ask_no">Batal</button><button class="btn btn-primary" id="ask_ok">OK</button></div>`);
    $("ask_no").addEventListener("click",()=>{ closeModal(); res(null); });
    $("ask_ok").addEventListener("click",()=>{ const v=$("ask_txt").value.trim(); closeModal(); res(v); });
  });
}
// Spanduk "periode terkunci" di halaman keuangan.
function renderLockBanner(){
  const m=$("reportMonth")?.value; const b=$("finLockBanner"); if(!b) return;
  const l=LOCKS.find(x=>x.month===m);
  b.style.display=l?"block":"none";
  if(l) b.innerHTML=`🔒 Buku <b>${esc(monthLabelID(m))}</b> sudah ditutup oleh ${esc(l.lockedBy)} (${fmtDT(l.lockedAt)}). Transaksi bulan ini hanya bisa dilihat.`;
}

// ---------- Unggah file ----------
function fileToBase64(file){
  return new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(String(r.result).split(",")[1]); r.onerror=rej; r.readAsDataURL(file); });
}
async function uploadFile(inputId, purpose){
  const f=$(inputId)?.files?.[0]; if(!f) return null;
  if(f.size>3*1024*1024) throw new Error("Ukuran file maksimal 3 MB.");
  return (await api("POST","/api/files",{purpose, name:f.name, mime:f.type, dataBase64:await fileToBase64(f)})).id;
}
const fileLink = (id,label) => id ? `<a class="btn btn-sm btn-light" href="/api/files/${encodeURIComponent(id)}" target="_blank" rel="noopener">${label||"📎 Lihat file"}</a>` : "";

// ---------- Konfirmasi pembayaran dari orang tua ----------
PAGES.ortu_konfirmasi = () => {
  const s=getSiswa(SESSION.refId);
  setDesc("Sudah transfer? Kirim bukti pembayaran di sini — admin akan memeriksa & mencatatnya");
  const tung = tunggakanSiswa(s.id);
  const list = DB.konfirmasi.filter(k=>k.siswaId===s.id).sort((a,b)=>(b.tanggal||"").localeCompare(a.tanggal||""));
  $("pageContent").innerHTML = `<div class="grid2">
    <div class="card"><h3>📤 Kirim Bukti Pembayaran</h3>
      <div class="field"><label>Untuk SPP bulan</label><select id="kf_bulan">${(tung.length?tung:[{m:bulanIni,due:s.spp,paid:0}]).map(h=>`<option value="${h.m}" data-sisa="${Math.max(0,h.due-h.paid)}">${esc(monthLabelID(h.m))}${h.due?` — sisa ${rupiah(Math.max(0,h.due-h.paid))}`:""}</option>`).join("")}</select></div>
      <div class="row"><div class="field"><label>Jumlah (Rp)</label><input id="kf_jml" type="number" min="1" value="${tung[0]?Math.max(0,tung[0].due-tung[0].paid):s.spp||""}"></div>
      <div class="field"><label>Tanggal Transfer</label><input id="kf_tgl" type="date" value="${iso(today)}"></div></div>
      <div class="field"><label>Metode</label><select id="kf_metode"><option>Transfer</option><option>QRIS</option><option>Tunai</option></select></div>
      <div class="field"><label>Foto / PDF bukti transfer (maks. 3 MB)</label><input id="kf_file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf"></div>
      <div class="field"><label>Catatan (opsional)</label><input id="kf_cat" placeholder="mis. transfer dari rekening a.n. ..."></div>
      <button class="btn btn-gold btn-block" id="kf_btn" onclick="kirimKonfirmasi()">Kirim Konfirmasi</button>
    </div>
    <div class="card"><h3>🧾 Riwayat Konfirmasi</h3>${list.map(k=>`<div class="list-item"><div style="flex:1"><b>${esc(monthLabelID(k.bulan))}</b> · ${rupiah(k.jumlah)}<br><small style="color:var(--muted)">${fmtDate(k.tanggal)} · ${esc(k.metode||"")}</small>${k.alasan?`<br><small style="color:var(--bad)">${esc(k.alasan)}</small>`:""}</div>
      <span class="pill ${k.status==="disetujui"?"ok":k.status==="ditolak"?"bad":"warn"}">${k.status==="disetujui"?"Diterima ✓":k.status==="ditolak"?"Ditolak":"Diperiksa"}</span></div>`).join("") || '<div class="empty">Belum ada konfirmasi.</div>'}</div>
  </div>`;
  $("kf_bulan").addEventListener("change",e=>{ const o=e.target.selectedOptions[0]; if(o&&o.dataset.sisa) $("kf_jml").value=o.dataset.sisa; });
};
async function kirimKonfirmasi(){
  await busy("kf_btn", async ()=>{
    try{
      const jumlah=Number($("kf_jml").value)||0; if(jumlah<=0){ toast("Isi jumlah."); return; }
      if(!$("kf_file").files[0]){ toast("Lampirkan foto/PDF bukti transfer."); return; }
      const fileId=await uploadFile("kf_file","bukti_bayar");
      DB.konfirmasi.push({id:uid("KF"), siswaId:SESSION.refId, bulan:$("kf_bulan").value, jumlah, tanggal:$("kf_tgl").value, metode:$("kf_metode").value, catatan:$("kf_cat").value.trim(), fileId, status:"menunggu"});
      if(await syncNow()){ toast("Konfirmasi terkirim ✓ Admin akan memeriksa."); go("konfirmasi"); }
    }catch(e){ toast(e.message); }
  });
}
PAGES.manajemen_konfirmasi = () => {
  setDesc("Bukti transfer yang dikirim orang tua — periksa lalu setujui agar tercatat sebagai pembayaran SPP");
  const list = DB.konfirmasi.slice().sort((a,b)=>(a.status==="menunggu"?0:1)-(b.status==="menunggu"?0:1) || (b.tanggal||"").localeCompare(a.tanggal||""));
  $("pageContent").innerHTML = `<div class="card"><div class="tbl-wrap"><table>
    <thead><tr><th>Tanggal</th><th>Siswa</th><th>Bulan SPP</th><th>Jumlah</th><th>Bukti</th><th>Status</th><th></th></tr></thead><tbody>
    ${list.map(k=>{ const s=getSiswa(k.siswaId); return `<tr><td>${fmtDate(k.tanggal)}<br><small style="color:var(--muted)">${esc(k.metode||"")}</small></td><td><b>${esc(s?.nama||"—")}</b><br><small style="color:var(--muted)">${esc(k.catatan||"")}</small></td>
      <td>${esc(monthLabelID(k.bulan))}</td><td><b>${rupiah(k.jumlah)}</b></td><td>${fileLink(k.fileId,"📎 Bukti")}</td>
      <td><span class="pill ${k.status==="disetujui"?"ok":k.status==="ditolak"?"bad":"warn"}">${esc(k.status)}</span>${k.alasan?`<br><small>${esc(k.alasan)}</small>`:""}</td>
      <td style="white-space:nowrap">${k.status==="menunggu"&&canDo("confirmPay")?`<button class="btn btn-sm btn-primary" onclick="setujuiKonfirmasi('${k.id}')">✓ Setujui</button> <button class="btn btn-sm btn-danger" onclick="tolakKonfirmasi('${k.id}')">Tolak</button>`:""}</td></tr>`; }).join("") || '<tr><td colspan="7"><div class="empty"><span class="ic">📤</span>Belum ada konfirmasi dari orang tua.</div></td></tr>'}
    </tbody></table></div></div>`;
};
async function setujuiKonfirmasi(id){
  const k=DB.konfirmasi.find(x=>x.id===id); if(!k) return;
  if(isLocked(k.bulan)||isLocked(k.tanggal.slice(0,7))){ toast("Buku bulan tersebut sudah ditutup."); return; }
  const pid=fuid();
  DB.fin.payments.push({id:pid, type:"SPP", studentId:k.siswaId, month:k.bulan, title:"SPP", amount:Number(k.jumlah), date:k.tanggal, method:k.metode||"Transfer", note:"Konfirmasi orang tua"+(k.catatan?": "+k.catatan:""), fulfilled:true, fulfilledDate:"", konfirmasiId:k.id});
  Object.assign(k,{status:"disetujui", paymentId:pid, diperiksa:ME.email||ME.name, diperiksaPada:new Date().toISOString()});
  if(await syncNow()){ toast("Pembayaran tercatat ✓"); go("konfirmasi"); }
}
async function tolakKonfirmasi(id){
  const alasan=await askText("Alasan penolakan (dilihat orang tua)","mis. bukti tidak terbaca / nominal berbeda"); if(!alasan) return;
  const k=DB.konfirmasi.find(x=>x.id===id); if(!k) return;
  Object.assign(k,{status:"ditolak", alasan, diperiksa:ME.email||ME.name, diperiksaPada:new Date().toISOString()});
  if(await syncNow()){ toast("Konfirmasi ditolak."); go("konfirmasi"); }
}

// ---------- Pengumpulan & penilaian tugas ----------
const pengumpulanOf = (tugasId, siswaId) => DB.pengumpulan.find(p=>p.tugasId===tugasId && p.siswaId===siswaId);
function formKumpulTugas(tugasId){
  const t=DB.tugas.find(x=>x.id===tugasId); const p=pengumpulanOf(tugasId, SESSION.refId);
  if(p && p.nilai!==undefined && p.nilai!==null){ toast("Tugas sudah dinilai."); return; }
  openModal(`<h3>Kumpulkan: ${esc(t.judul)}</h3>
    <div class="field"><label>Jawaban</label><textarea id="pk_jwb" rows="5">${esc(p?.jawaban||"")}</textarea></div>
    <div class="field"><label>Link (Google Drive / YouTube, opsional)</label><input id="pk_link" value="${esc(p?.link||"")}" placeholder="https://..."></div>
    <div class="field"><label>File (foto/PDF, maks. 3 MB, opsional)</label><input id="pk_file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf">${p?.fileId?`<small>File sebelumnya: ${fileLink(p.fileId)}</small>`:""}</div>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-gold" id="pk_btn" onclick="kumpulTugas('${tugasId}')">Kumpulkan</button></div>`);
}
async function kumpulTugas(tugasId){
  await busy("pk_btn", async ()=>{
    try{
      const jawaban=$("pk_jwb").value.trim(), link=safeLink($("pk_link").value);
      const fileId = $("pk_file").files[0] ? await uploadFile("pk_file","tugas") : (pengumpulanOf(tugasId,SESSION.refId)?.fileId||"");
      if(!jawaban && !link && !fileId){ toast("Isi jawaban, link, atau lampirkan file."); return; }
      let p=pengumpulanOf(tugasId, SESSION.refId);
      if(!p){ p={id:uid("PK"), tugasId, siswaId:SESSION.refId}; DB.pengumpulan.push(p); }
      Object.assign(p,{jawaban, link, fileId, submittedAt:new Date().toISOString()});
      if(await syncNow()){ closeModal(); toast("Tugas terkumpul ✓"); go(currentPage); }
    }catch(e){ toast(e.message); }
  });
}
function statusTugasSiswa(t){
  const p=pengumpulanOf(t.id, SESSION.refId);
  if(p && p.nilai!==undefined && p.nilai!==null) return `<div style="margin-top:6px"><span class="pill ok">Nilai ${p.nilai}</span>${p.komentar?` <small>💬 ${esc(p.komentar)}</small>`:""}</div>`;
  if(p) return `<div style="margin-top:6px"><span class="pill info">Terkumpul ${fmtDT(p.submittedAt)}</span> <button class="btn btn-sm btn-light" onclick="formKumpulTugas('${t.id}')">Ubah</button></div>`;
  return SESSION.role==="siswa" ? `<div style="margin-top:6px"><button class="btn btn-sm btn-gold" onclick="formKumpulTugas('${t.id}')">📤 Kumpulkan</button></div>` : `<div style="margin-top:6px"><span class="pill warn">Belum dikumpulkan</span></div>`;
}
function formNilaiTugas(tugasId){
  const t=DB.tugas.find(x=>x.id===tugasId); if(!t) return;
  const anak=DB.siswa.filter(s=>s.kelasId===t.kelasId && s.status==="Aktif");
  openModal(`<h3>Penilaian: ${esc(t.judul)}</h3><div style="max-height:60vh;overflow:auto">${anak.map(s=>{ const p=pengumpulanOf(t.id,s.id);
    return `<div style="border-bottom:1px solid #EDF2F7;padding:10px 0"><b>${esc(s.nama)}</b> ${p?`<span class="pill info" style="font-size:10.5px">${fmtDT(p.submittedAt)}</span>`:`<span class="pill warn" style="font-size:10.5px">belum mengumpulkan</span>`}
      ${p?`<div style="font-size:13px;margin:6px 0;white-space:pre-wrap">${esc(p.jawaban||"")}</div>${p.link?linkBtn(p.link,"Buka link"):""} ${fileLink(p.fileId)}
      <div class="row" style="margin-top:6px"><div class="field"><label>Nilai (0–100)</label><input type="number" min="0" max="100" id="nt_${p.id}" value="${p.nilai??""}"></div><div class="field"><label>Komentar</label><input id="nk_${p.id}" value="${esc(p.komentar||"")}"></div></div>`:""}</div>`; }).join("") || '<div class="empty">Tidak ada siswa aktif.</div>'}</div>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Tutup</button><button class="btn btn-primary" onclick="simpanNilaiTugas('${t.id}')">Simpan Nilai</button></div>`);
}
async function simpanNilaiTugas(tugasId){
  let n=0;
  DB.pengumpulan.filter(p=>p.tugasId===tugasId).forEach(p=>{
    const el=$("nt_"+p.id); if(!el) return;
    const v=el.value.trim(); const kom=$("nk_"+p.id).value.trim();
    const nilai = v===""?null:Math.max(0,Math.min(100,Number(v)));
    if(nilai!==p.nilai || kom!==(p.komentar||"")){ p.nilai=nilai; p.komentar=kom; p.dinilaiPada=new Date().toISOString(); n++; }
  });
  if(!n){ closeModal(); return; }
  if(await syncNow()){ closeModal(); toast(n+" nilai tugas disimpan ✓"); go(currentPage); }
}
// Rata-rata nilai tugas untuk rapor.
function rataTugas(siswaId){
  const v=DB.pengumpulan.filter(p=>p.siswaId===siswaId && typeof p.nilai==="number").map(p=>p.nilai);
  return v.length ? Math.round(v.reduce((a,b)=>a+b,0)/v.length) : null;
}

// ---------- Jadwal sesi & kelas pengganti ----------
let sesiBulan = bulanIni;
const HARI_IDX = {Minggu:0,Senin:1,Selasa:2,Rabu:3,Kamis:4,Jumat:5,Sabtu:6};
function sesiTerjadwal(k, m){
  const [y,mo]=m.split("-").map(Number); const out=[]; const days=new Date(y,mo,0).getDate();
  const idx=(k.hari||[]).map(h=>HARI_IDX[h]).filter(x=>x!==undefined);
  for(let d=1; d<=days; d++){ const dt=new Date(y,mo-1,d); if(idx.includes(dt.getDay())) out.push(iso(dt)); }
  return out;
}
function sesiPage(tutorId){
  setDesc("Sesi terjadwal dari hari kelas, status presensi, dan kelas pengganti");
  setActions(`<input type="month" value="${sesiBulan}" onchange="sesiBulan=this.value||bulanIni;go('sesi')" style="width:auto">`);
  const kls=DB.kelas.filter(k=>!tutorId || k.tutorId===tutorId);
  const now=iso(today);
  const rekap={};
  const cards=kls.map(k=>{
    const jadwal=sesiTerjadwal(k,sesiBulan);
    const pres=DB.presensi.filter(p=>p.kelasId===k.id && (p.tanggal||"").startsWith(sesiBulan));
    const tutorNm=getTutor(k.tutorId)?.nama||"—";
    const r=rekap[tutorNm] ||= {reguler:0,pengganti:0,terlewat:0};
    const cells=jadwal.map(d=>{ const p=pres.find(x=>x.tanggal===d && x.jenis!=="Pengganti"); if(p) r.reguler++; else if(d<now) r.terlewat++;
      return `<div class="${p?"sesi-done":d<now?"sesi-miss":""}" style="border:1px solid var(--line);border-radius:9px;padding:6px 8px;font-size:12px;min-width:92px">${new Date(d+"T00:00:00").toLocaleDateString("id-ID",{weekday:"short",day:"numeric",month:"short"})}<br>
        ${p?"✅ tercatat":d<now?`<button class="btn btn-sm btn-light" style="padding:2px 6px;font-size:11px" onclick="formPresensi(${tutorId?`'${tutorId}'`:"null"},'${k.id}','${d}')">isi presensi</button>`:d===now?`<button class="btn btn-sm btn-gold" style="padding:2px 6px;font-size:11px" onclick="formPresensi(${tutorId?`'${tutorId}'`:"null"},'${k.id}','${d}')">isi hari ini</button>`:"<span style='color:var(--muted)'>akan datang</span>"}</div>`; }).join("");
    const pengganti=pres.filter(p=>p.jenis==="Pengganti"); r.pengganti+=pengganti.length;
    const ekstra=pres.filter(p=>p.jenis!=="Pengganti" && !jadwal.includes(p.tanggal));
    return `<div class="card"><h3>${esc(k.nama)} <small style="font-weight:500;color:var(--muted);font-size:12.5px">${esc(tutorNm)} · ${(k.hari||[]).join(", ")||"hari belum diatur"} · ${esc(k.jam||"")}</small>
      <button class="btn btn-sm btn-light" onclick="formPresensi(${tutorId?`'${tutorId}'`:"null"},'${k.id}','','Pengganti')">+ Kelas Pengganti</button></h3>
      <div style="display:flex;flex-wrap:wrap;gap:6px">${cells||'<small style="color:var(--muted)">Belum ada hari jadwal untuk kelas ini.</small>'}</div>
      ${pengganti.length||ekstra.length?`<p style="font-size:12.5px;margin-top:8px">🔁 Pengganti: ${pengganti.map(p=>fmtDate(p.tanggal)).join(", ")||"—"}${ekstra.length?` · Sesi di luar jadwal: ${ekstra.map(p=>fmtDate(p.tanggal)).join(", ")}`:""}</p>`:""}</div>`;
  }).join("");
  $("pageContent").innerHTML = `<div class="card"><h3>📊 Rekap Sesi ${esc(monthLabelID(sesiBulan))}</h3><div class="tbl-wrap"><table><thead><tr><th>Tutor</th><th>Sesi reguler tercatat</th><th>Kelas pengganti</th><th>Sesi terlewat (belum diisi)</th></tr></thead><tbody>
    ${Object.entries(rekap).map(([n,r])=>`<tr><td><b>${esc(n)}</b></td><td>${r.reguler}</td><td>${r.pengganti}</td><td>${r.terlewat?`<span class="pill bad">${r.terlewat}</span>`:"0"}</td></tr>`).join("")||'<tr><td colspan="4"><div class="empty">Belum ada kelas.</div></td></tr>'}</tbody></table></div></div>${cards}`;
}
PAGES.manajemen_sesi = () => sesiPage(null);
PAGES.tutor_sesi = () => sesiPage(SESSION.refId);

// ---------- Notifikasi otomatis ----------
PAGES.manajemen_notifikasi = async () => {
  setDesc("Pengingat SPP, info siswa alpa, ringkasan mingguan — dikirim otomatis via WhatsApp & email");
  const c=DB.notif||{};
  const pimpinan=canDo("system");
  $("pageContent").innerHTML = `<div class="grid2">
    <div class="card"><h3>⚙️ Pengaturan ${pimpinan?"":"<small style='font-weight:500;color:var(--muted)'>(hanya pimpinan yang bisa mengubah)</small>"}</h3>
      <div class="field"><label><input type="checkbox" id="nf_on" style="width:auto" ${c.enabled?"checked":""} ${pimpinan?"":"disabled"}> Aktifkan notifikasi otomatis</label></div>
      <div class="row"><div class="field"><label>Jatuh tempo SPP (tanggal)</label><input id="nf_due" type="number" min="1" max="28" value="${c.jatuhTempo||10}" ${pimpinan?"":"disabled"}></div>
      <div class="field"><label>Kanal</label><select id="nf_kanal" ${pimpinan?"":"disabled"}>${[["wa,email","WhatsApp + Email"],["wa","WhatsApp saja"],["email","Email saja"]].map(([v,l])=>`<option value="${v}" ${(c.kanal||["wa","email"]).join(",")===v?"selected":""}>${l}</option>`).join("")}</select></div></div>
      <div class="row"><div class="field"><label>Ingatkan H- (hari sebelum)</label><input id="nf_before" type="number" min="0" max="10" value="${c.ingatSebelum??3}" ${pimpinan?"":"disabled"}></div>
      <div class="field"><label>Ingatkan H+ (hari sesudah)</label><input id="nf_after" type="number" min="0" max="15" value="${c.ingatSesudah??3}" ${pimpinan?"":"disabled"}></div></div>
      <div class="field"><label><input type="checkbox" id="nf_alpa" style="width:auto" ${c.notifAlpa!==false?"checked":""} ${pimpinan?"":"disabled"}> Kabari orang tua saat anak Alpa</label></div>
      <div class="field"><label><input type="checkbox" id="nf_week" style="width:auto" ${c.ringkasanMingguan!==false?"checked":""} ${pimpinan?"":"disabled"}> Ringkasan keuangan tiap Senin ke pimpinan & keuangan (email)</label></div>
      ${pimpinan?`<button class="btn btn-primary" onclick="simpanNotif()">Simpan</button> <button class="btn btn-light" onclick="jalankanNotif()">▶ Jalankan sekarang</button>`:""}
      <p style="font-size:12px;color:var(--muted);margin-top:10px">Status kanal: WhatsApp API <b>${FEATURES.wa?"aktif":"belum dikonfigurasi"}</b> · Email <b>${FEATURES.email?"aktif":"belum dikonfigurasi"}</b>. Pesan WA memakai nomor di Data Siswa; email memakai "Email Orang Tua".</p>
    </div>
    <div class="card"><h3>📨 Log Pengiriman (200 terakhir)</h3><div id="nfLog"><div class="empty">Memuat…</div></div></div></div>`;
  try{
    const rows=(await api("GET","/api/notifications")).rows;
    if(currentPage!=="notifikasi") return;
    $("nfLog").innerHTML = `<div class="tbl-wrap" style="max-height:60vh"><table><thead><tr><th>Waktu</th><th>Jenis</th><th>Kanal</th><th>Tujuan</th><th>Status</th></tr></thead><tbody>
      ${rows.map(r=>`<tr><td style="white-space:nowrap">${fmtDT(r.created_at)}</td><td>${esc(r.kind)}<br><small style="color:var(--muted)">${esc(r.subject||(r.body||"").slice(0,60))}</small></td><td>${r.channel==="wa"?"WhatsApp":"Email"}</td><td style="font-size:12px">${esc(r.target)}</td>
        <td><span class="pill ${r.status==="sent"?"ok":r.status==="failed"?"bad":"warn"}">${esc(r.status)}</span>${r.error?`<br><small style="color:var(--bad)">${esc(r.error)}</small>`:""}</td></tr>`).join("")||'<tr><td colspan="5"><div class="empty">Belum ada notifikasi.</div></td></tr>'}</tbody></table></div>`;
  }catch(e){ $("nfLog").innerHTML=`<div class="empty">${esc(e.message)}</div>`; }
};
function simpanNotif(){
  const due=Number($("nf_due").value);
  if(!(due>=1&&due<=28)){ toast("Tanggal jatuh tempo 1–28."); return; }
  DB.notif={...(DB.notif||{}), enabled:$("nf_on").checked, jatuhTempo:due, ingatSebelum:Number($("nf_before").value)||0, ingatSesudah:Number($("nf_after").value)||0, kanal:$("nf_kanal").value.split(","), notifAlpa:$("nf_alpa").checked, ringkasanMingguan:$("nf_week").checked};
  toast("Pengaturan notifikasi disimpan ✓");
}
async function jalankanNotif(){ try{ if(hasUnsyncedChanges()) await syncNow(); const r=await api("POST","/api/notifications/run",{}); toast(`${r.queued} pesan diantrikan, ${r.sent} terkirim.`); go("notifikasi"); }catch(e){ toast(e.message); } }
async function kirimWaApi(siswaId, textareaId, btnId){
  await busy(btnId, async ()=>{ try{ await api("POST","/api/notify/wa",{siswaId, message:$(textareaId).value}); toast("WhatsApp terkirim ✓"); }catch(e){ toast(e.message); } });
}

// ---------- Kesehatan sistem ----------
PAGES.manajemen_sistem = async () => {
  setDesc("Status server, database, backup, galat, dan uji koneksi email / WhatsApp / AI");
  $("pageContent").innerHTML = `<div class="card"><div class="empty">Memuat…</div></div>`;
  let s; try{ s=await api("GET","/api/admin/system"); }catch(e){ $("pageContent").innerHTML=`<div class="card"><div class="empty">${esc(e.message)}</div></div>`; return; }
  if(currentPage!=="sistem") return;
  const mb=b=>(b/1024/1024).toFixed(1)+" MB";
  const b=s.backup; const bOk=b && b.ok!==false && (Date.now()-new Date(b.at).getTime()) < 36*3600e3;
  const onoff=v=>`<span class="pill ${v?"ok":"gray"}">${v?"aktif":"belum diatur"}</span>`;
  $("pageContent").innerHTML = `
    <div class="stat-grid">
      <div class="stat ${bOk?"green":"red"}"><div class="lb">Backup Terakhir</div><div class="vl" style="font-size:18px">${b?fmtDT(b.at):"Belum ada"}</div><div class="sub">${b?(b.ok===false?"GAGAL: ":"")+esc(b.info||""):"jalankan scripts/backup.sh"}</div></div>
      <div class="stat blue"><div class="lb">Database</div><div class="vl" style="font-size:20px">${mb(s.dbSizeBytes)}</div><div class="sub">${s.counts.reduce((a,c)=>a+c.n,0)} record</div></div>
      <div class="stat gold"><div class="lb">Sesi Aktif</div><div class="vl">${s.activeSessions}</div><div class="sub">versi aplikasi ${esc(s.version)}</div></div>
      <div class="stat ${s.failedLogins24h>20?"red":"green"}"><div class="lb">Login Gagal 24 Jam</div><div class="vl">${s.failedLogins24h}</div><div class="sub">lihat Jejak Aktivitas</div></div>
    </div>
    <div class="grid2">
      <div class="card"><h3>🔌 Layanan</h3><div class="kv">
        <div>Email (SMTP)</div><div>${onoff(s.features.email)} <button class="btn btn-sm btn-light" onclick="ujiLayanan('email')">Kirim email uji</button></div>
        <div>WhatsApp API</div><div>${onoff(s.features.wa)} ${s.features.waProvider?esc(s.features.waProvider):""} <button class="btn btn-sm btn-light" onclick="ujiLayanan('wa')">Kirim WA uji</button></div>
        <div>AI (Claude)</div><div>${onoff(s.features.ai)} ${esc(s.features.aiModel)} <button class="btn btn-sm btn-light" onclick="ujiLayanan('ai')">Tes AI</button></div>
        <div>Verifikasi 2 langkah</div><div>${onoff(s.features.twoFactor)}</div>
        <div>Penjadwal notifikasi</div><div>${onoff(s.features.scheduler)}</div>
      </div><div id="ujiHasil" style="font-size:12.5px;margin-top:10px"></div></div>
      <div class="card"><h3>📦 Isi Database</h3><div class="kv">${s.counts.map(c=>`<div>${esc(c.collection)}</div><div>${c.n}</div>`).join("")}</div></div>
    </div>
    <div class="card"><h3>🐞 Galat Belum Ditangani (${s.errors.length})</h3>${s.errors.length?`<div class="tbl-wrap"><table><thead><tr><th>Waktu</th><th>Sumber</th><th>Pesan</th><th>Lokasi</th><th></th></tr></thead><tbody>
      ${s.errors.map(e=>`<tr><td style="white-space:nowrap">${fmtDT(e.at)}</td><td>${esc(e.source)}</td><td>${esc(e.message)}<br><small style="color:var(--muted)">${esc(e.user_label||"")}</small></td><td style="font-size:12px">${esc(e.path||"")}</td><td><button class="btn btn-sm btn-light" onclick="tandaiGalat(${Number(e.id)})">Selesai</button></td></tr>`).join("")}</tbody></table></div>`:'<div class="empty">Tidak ada galat ✓</div>'}</div>
    <div class="grid2">
      <div class="card"><h3>✨ Pemakaian AI 30 Hari</h3>${s.aiUsage30d.length?`<div class="kv">${s.aiUsage30d.map(a=>`<div>${esc(a.email||"—")}</div><div>${a.n}× · ${((a.input||0)+(a.output||0)).toLocaleString("id-ID")} token</div>`).join("")}</div>`:'<div class="empty">Belum ada.</div>'}</div>
      <div class="card"><h3>📨 Notifikasi 7 Hari</h3>${s.notifications.length?`<div class="kv">${s.notifications.map(n=>`<div>${n.channel==="wa"?"WhatsApp":"Email"} · ${esc(n.status)}</div><div>${n.n}</div>`).join("")}</div>`:'<div class="empty">Belum ada.</div>'}</div>
    </div>
    <p style="font-size:12px;color:var(--muted)">Pantau juga dari luar dengan UptimeRobot (gratis) ke alamat <code>${esc(location.origin)}/api/health</code> — panduan di docs/DEPLOYMENT.md.</p>`;
};
async function ujiLayanan(jenis){
  const out=$("ujiHasil"); out.textContent="⏳ Menguji…";
  try{
    if(jenis==="email"){ const r=await api("POST","/api/admin/test-email",{}); out.innerHTML=`✅ Email uji terkirim ke <b>${esc(r.to)}</b>.`; }
    if(jenis==="wa"){ const t=await askText("Nomor WhatsApp tujuan uji","628xxxxxxxxxx"); if(!t){ out.textContent=""; return; } await api("POST","/api/admin/test-wa",{target:t}); out.textContent="✅ WhatsApp uji terkirim."; }
    if(jenis==="ai"){ const r=await api("POST","/api/admin/test-ai",{}); out.innerHTML=`✅ Jawaban AI: <i>${esc(r.text)}</i>`; }
  }catch(e){ out.innerHTML=`❌ <span style="color:var(--bad)">${esc(e.message)}</span>`; }
}
async function tandaiGalat(id){ try{ await api("POST",`/api/admin/errors/${id}/resolve`,{}); go("sistem"); }catch(e){ toast(e.message); } }

// ---------- Privasi data (UU PDP) ----------
const KEBIJAKAN_PRIVASI = `HD Star English Course menyimpan data pribadi siswa dan orang tua (nama, NIS, kontak, kehadiran, nilai, dan pembayaran) hanya untuk keperluan layanan kursus: administrasi kelas, laporan belajar, penagihan, dan komunikasi dengan orang tua/wali.
• Data disimpan di server lembaga yang dilindungi password, enkripsi koneksi (HTTPS), dan pencatatan akses.
• Data tidak dijual atau dibagikan ke pihak lain, kecuali penyedia layanan yang diperlukan (pengiriman email/WhatsApp, dan asisten AI untuk menyusun laporan tanpa nomor HP, email, atau PIN).
• Orang tua/wali berhak meminta salinan data anaknya (menu Data Pribadi), meminta perbaikan, atau meminta penghapusan identitas setelah anak tidak lagi aktif.
• Setelah siswa berhenti/lulus, identitas disimpan paling lama sesuai masa simpan lembaga, lalu dianonimkan. Catatan keuangan tanpa identitas tetap disimpan untuk keperluan pembukuan.
Dasar: UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi.`;
function bukaKebijakanPrivasi(){
  openModal(`<h3>🔐 Kebijakan Privasi</h3><div style="font-size:13px;line-height:1.7;white-space:pre-line">${esc(KEBIJAKAN_PRIVASI)}</div><div class="modal-actions"><button class="btn btn-primary" onclick="closeModal()">Tutup</button></div>`);
}
PAGES.ortu_privasi = () => {
  const s=getSiswa(SESSION.refId);
  setDesc("Hak Anda atas data pribadi ananda");
  $("pageContent").innerHTML = `<div class="card"><h3>🔐 Data Pribadi ${esc(s.nama)}</h3><div style="font-size:13px;line-height:1.7;white-space:pre-line;margin-bottom:12px">${esc(KEBIJAKAN_PRIVASI)}</div>
    ${s.persetujuan?`<p style="font-size:12.5px">✅ Persetujuan tercatat ${fmtDate(s.persetujuan.tanggal)} (versi ${esc(s.persetujuan.versi||"")}).</p>`:""}
    <a class="btn btn-gold" href="/api/privacy/export/${encodeURIComponent(s.id)}">⬇️ Unduh Salinan Data (JSON)</a>
    <p style="font-size:12px;color:var(--muted);margin-top:10px">Untuk perbaikan atau penghapusan data, hubungi admin lembaga melalui menu Dashboard → Chat Admin.</p></div>`;
};
PAGES.manajemen_privasi = async () => {
  setDesc("Ekspor & anonimisasi data siswa sesuai UU No. 27/2022 (PDP)");
  const p=DB.privacy||{};
  $("pageContent").innerHTML = `<div class="grid2">
    <div class="card"><h3>⚙️ Kebijakan</h3>
      <div class="field"><label>Masa simpan identitas setelah siswa berhenti/lulus (bulan)</label><input id="pv_ret" type="number" min="6" max="120" value="${p.retensiBulan||24}"></div>
      <div class="field"><label>Versi teks persetujuan</label><input id="pv_ver" value="${esc(p.versiPersetujuan||"1.0")}"></div>
      <button class="btn btn-primary" onclick="simpanPrivasi()">Simpan</button> <button class="btn btn-light" onclick="bukaKebijakanPrivasi()">Lihat teks kebijakan</button>
      <p style="font-size:12px;color:var(--muted);margin-top:10px">Siswa tanpa catatan persetujuan: <b>${DB.siswa.filter(s=>s.status==="Aktif"&&!s.persetujuan).length}</b> (isi di form Edit Siswa).</p></div>
    <div class="card"><h3>🔎 Ekspor / Anonimkan Siswa</h3>
      <div class="field"><label>Siswa</label><select id="pv_sis">${DB.siswa.slice().sort((a,b)=>a.nama.localeCompare(b.nama)).map(s=>`<option value="${s.id}">${esc(s.nama)} — ${esc(s.nis)} (${esc(s.status)})</option>`).join("")}</select></div>
      <button class="btn btn-light" onclick="window.location.href='/api/privacy/export/'+encodeURIComponent($('pv_sis').value)">⬇️ Ekspor Data</button>
      <button class="btn btn-danger" onclick="formAnonim($('pv_sis').value)">Anonimkan</button></div></div>
    <div class="card"><h3>⏰ Melewati Masa Simpan</h3><div id="pvDue"><div class="empty">Memuat…</div></div></div>`;
  try{
    const r=await api("GET","/api/privacy/due"); if(currentPage!=="privasi") return;
    $("pvDue").innerHTML = r.siswa.length ? `<p style="font-size:12.5px;color:var(--muted);margin-bottom:8px">Siswa berhenti/lulus sebelum ${esc(r.batas)} (masa simpan ${r.retensiBulan} bulan):</p><div class="tbl-wrap"><table><thead><tr><th>Nama</th><th>NIS</th><th>Status</th><th>Berhenti</th><th></th></tr></thead><tbody>
      ${r.siswa.map(s=>`<tr><td>${esc(s.nama)}</td><td>${esc(s.nis)}</td><td>${esc(s.status)}</td><td>${esc(s.berhenti||"—")}</td><td><button class="btn btn-sm btn-danger" onclick="formAnonim('${s.id}')">Anonimkan</button></td></tr>`).join("")}</tbody></table></div>` : '<div class="empty">Tidak ada data yang melewati masa simpan ✓</div>';
  }catch(e){ $("pvDue").innerHTML=`<div class="empty">${esc(e.message)}</div>`; }
};
function simpanPrivasi(){
  const r=Number($("pv_ret").value); if(!(r>=6&&r<=120)){ toast("Masa simpan 6–120 bulan."); return; }
  DB.privacy={...(DB.privacy||{}), retensiBulan:r, versiPersetujuan:$("pv_ver").value.trim()||"1.0"}; toast("Kebijakan disimpan ✓");
}
function formAnonim(id){
  const s=getSiswa(id); if(!s) return;
  openModal(`<h3>Anonimkan ${esc(s.nama)}?</h3><p style="font-size:13px;color:var(--muted);margin-bottom:10px">Nama, NIS, kontak orang tua, PIN, jawaban tugas, dan file unggahan dihapus permanen. Catatan nilai & keuangan tetap ada tanpa identitas. <b>Tidak bisa dibatalkan.</b> Unduh ekspor data dulu bila orang tua memintanya.</p>
    <div class="field"><label>Alasan (wajib)</label><input id="an_reason" placeholder="mis. permintaan orang tua / masa simpan berakhir"></div>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-danger" onclick="doAnonim('${id}')">Anonimkan Permanen</button></div>`);
}
async function doAnonim(id){
  if(hasUnsyncedChanges()) await syncNow();
  try{ const r=await api("POST",`/api/privacy/anonymize/${encodeURIComponent(id)}`,{alasan:$("an_reason").value.trim()}); closeModal(); toast("Data dianonimkan: "+r.nama); await reloadData(); }catch(e){ toast(e.message); }
}

PAGES.manajemen_akunsaya = () => PAGES.tutor_akunsaya();

// ---------- Riwayat perubahan per data (dari jejak audit server) ----------
const HIST_ACTION = {create:"Dibuat", update:"Diubah", delete:"Dihapus", void:"Dibatalkan", approve:"Disetujui", reject:"Ditolak", anonymize:"Dianonimkan", reset_pins:"PIN direset"};
const HIST_FIELD = {nama:"Nama", nis:"NIS", status:"Status", kelasId:"Kelas", level:"Level", spp:"SPP", diskon:"Diskon", hp:"No. WA", ortu:"Orang tua", mulaiSpp:"Mulai SPP", berhentiSpp:"Berhenti SPP", amount:"Nominal", date:"Tanggal", month:"Bulan", method:"Metode", note:"Catatan", category:"Kategori", period:"Periode", tutorId:"Tutor", jam:"Jam", hari:"Hari", lokasi:"Lokasi", kapasitas:"Kapasitas", emailOrtu:"Email ortu", tglLahir:"Tgl lahir", sekolah:"Sekolah", alamat:"Alamat", jk:"Jenis kelamin", feeSiswa:"Fee", receiptNo:"No. kuitansi"};
async function riwayat(col, id, judul){
  openModal(`<h3>🕘 Riwayat — ${esc(judul||id)}</h3><div class="empty">Memuat…</div>`);
  let r; try{ r = await api("GET", `/api/history/${encodeURIComponent(col)}/${encodeURIComponent(id)}`); }
  catch(e){ $("modalBox").innerHTML = `<h3>Riwayat</h3><div class="empty">${esc(e.message)}</div><div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Tutup</button></div>`; return; }
  const rows = (r.rows||[]).map(h=>{
    const d = h.detail||{}, ch = d.diubah ? Object.entries(d.diubah) : [];
    const lain = Object.entries(d).filter(([k])=>!["diubah"].includes(k) && d[k]!==null && typeof d[k]!=="object").map(([k,v])=>`${HIST_FIELD[k]||k}: ${k==="amount"?rupiah(v):esc(v)}`).join(" · ");
    return `<div class="hist-item"><b>${HIST_ACTION[h.action]||esc(h.action)}</b> <small>· ${fmtDT(h.at)} · ${esc(h.actor_label||"sistem")}</small>
      ${ch.length?`<table>${ch.map(([k,[a,b]])=>`<tr><td style="color:var(--muted)">${esc(HIST_FIELD[k]||k)}</td><td><s style="color:var(--muted)">${esc(a)||"—"}</s> → <b>${esc(b)||"—"}</b></td></tr>`).join("")}</table>`:(lain?`<div><small>${lain}</small></div>`:"")}</div>`;
  }).join("");
  $("modalBox").innerHTML = `<h3>🕘 Riwayat — ${esc(judul||id)}</h3>${rows||'<div class="empty">Belum ada riwayat tercatat.</div>'}
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Tutup</button></div>`;
}

// ---------- Integrasi n8n (kunci API & webhook) ----------
PAGES.manajemen_integrasi = async () => {
  setDesc("Kunci API untuk n8n, alamat yang bisa dipanggil, dan kabar keluar (webhook)");
  $("pageContent").innerHTML = `<div class="card"><div class="empty">Memuat…</div></div>`;
  let d; try{ d = await api("GET","/api/admin/integrasi"); }catch(e){ $("pageContent").innerHTML=`<div class="card"><div class="empty">${esc(e.message)}</div></div>`; return; }
  if(currentPage!=="integrasi") return;
  const base = location.origin, w = d.webhook;
  const aktif = d.keys.filter(k=>!k.revokedAt);
  $("pageContent").innerHTML = `
    <div class="card"><h3>🔑 Kunci API <button class="btn btn-sm btn-gold" onclick="formKunciApi()">+ Buat Kunci</button></h3>
      <p style="font-size:13.5px;color:var(--muted);margin-bottom:12px">Dipakai n8n di header <code>x-api-key</code>. Kunci hanya berlaku untuk alamat <code>/api/integrasi/…</code> dan hanya untuk hak yang dicentang. Kunci asli hanya ditampilkan <b>sekali</b> saat dibuat.</p>
      ${d.keys.length?`<div class="tbl-wrap"><table><thead><tr><th>Nama</th><th>Awalan</th><th>Hak</th><th>Terakhir dipakai</th><th>Status</th><th></th></tr></thead><tbody>${d.keys.map(k=>`<tr>
        <td><b>${esc(k.name)}</b><br><small style="color:var(--muted)">dibuat ${fmtDT(k.createdAt)} · ${esc(k.createdBy||"")}</small></td>
        <td><code>${esc(k.prefix)}…</code></td><td>${k.scopes.map(s=>`<span class="pill info">${esc(s)}</span>`).join(" ")}</td>
        <td>${k.lastUsedAt?`${fmtDT(k.lastUsedAt)}<br><small style="color:var(--muted)">${esc(k.lastIp||"")}</small>`:"Belum pernah"}</td>
        <td>${k.revokedAt?`<span class="pill gray">Dicabut</span>`:`<span class="pill ok">Aktif</span>`}</td>
        <td>${k.revokedAt?"":`<button class="btn btn-sm btn-danger" onclick="cabutKunciApi('${esc(k.id)}','${esc(k.name).replace(/'/g,"")}')">Cabut</button>`}</td></tr>`).join("")}</tbody></table></div>`:'<div class="empty">Belum ada kunci. Buat satu untuk n8n.</div>'}
    </div>
    <div class="card"><h3>📡 Alamat untuk n8n</h3>
      <div class="kv">
        <div><span class="pill gold">POST</span> Lead baru</div><div><code>${base}/api/integrasi/lead</code><br><small style="color:var(--muted)">JSON: <code>{"nama":"…","wa":"0812…","program":"Kids","sumber":"Konektor","catatan":"…"}</code> → masuk ke Pendaftaran (PSB). Nomor yang sama dalam 30 hari tidak dibuat ganda.</small></div>
        <div><span class="pill info">GET</span> Ringkasan harian</div><div><code>${base}/api/integrasi/ringkasan?tanggal=${iso(today)}</code><br><small style="color:var(--muted)">Siswa aktif, pemasukan hari ini, SPP bulan ini, lead, presensi, kas — untuk laporan jam 21.00 & KPI.</small> <button class="btn btn-sm btn-light" onclick="pratinjauIntegrasi('ringkasan')">Pratinjau</button></div>
        <div><span class="pill info">GET</span> Tunggakan SPP</div><div><code>${base}/api/integrasi/spp-tunggakan</code> <small>(opsional <code>?bulan=YYYY-MM</code>)</small><br><small style="color:var(--muted)">Per siswa: bulan tertunggak, sisa, nama & nomor WA orang tua (format 62…) — untuk pengingat lewat Konektor.</small> <button class="btn btn-sm btn-light" onclick="pratinjauIntegrasi('spp-tunggakan')">Pratinjau</button></div>
      </div>
      <pre id="intPreview" style="display:none;margin-top:12px;max-height:340px;overflow:auto;background:#1E293B;color:#E2E8F0;border-radius:14px;padding:14px;font-size:12px"></pre>
    </div>
    <div class="card"><h3>📤 Kabar ke n8n (webhook) ${w.aktif?`<span><button class="btn btn-sm btn-light" onclick="tesWebhook()">Kirim kabar uji</button> ${w.gagal?`<button class="btn btn-sm btn-light" onclick="ulangWebhook()">Kirim ulang yang gagal</button>`:""}</span>`:""}</h3>
      ${w.aktif?`<div class="kv">
        <div>Alamat</div><div><code>${esc(w.url)}</code> ${w.bertandaTangan?'<span class="pill ok">bertanda tangan</span>':'<span class="pill warn">tanpa tanda tangan</span>'}</div>
        <div>Antre / gagal</div><div>${w.antre} / <b style="color:${w.gagal?"var(--bad)":"inherit"}">${w.gagal}</b></div>
        <div>Terkirim 24 jam</div><div>${w.terkirim24j}${w.terakhirTerkirim?` · terakhir ${fmtDT(w.terakhirTerkirim)}`:""}</div>
        <div>Jenis kabar</div><div><code>siswa.baru</code>, <code>pembayaran.spp</code>, <code>pembayaran.baru</code> (pendaftaran/modul/lainnya), <code>lead.baru</code></div></div>
        ${w.terbaru.length?`<div class="tbl-wrap" style="margin-top:12px"><table><thead><tr><th>#</th><th>Kabar</th><th>Waktu</th><th>Status</th></tr></thead><tbody>${w.terbaru.map(x=>`<tr><td>${x.id}</td><td>${esc(x.event)}</td><td>${fmtDT(x.at)}</td><td>${x.sentAt?`<span class="pill ok">terkirim${x.status?` (${x.status})`:""}</span>`:`<span class="pill ${x.attempts>=8?"bad":"warn"}">${x.attempts>=8?"gagal":"menunggu"} · ${x.attempts}x</span><br><small style="color:var(--muted)">${esc(x.error||"")}</small>`}</td></tr>`).join("")}</tbody></table></div>`:""}`
      :`<div class="empty">Belum aktif. Isi <code>N8N_WEBHOOK_URL</code> (dan <code>N8N_WEBHOOK_SECRET</code>) di file <b>.env</b> server, lalu <code>docker compose up -d</code>.</div>`}
    </div>
    <div class="card" style="font-size:13.5px;color:var(--muted)">💬 Pesan WhatsApp ke orang tua dikirim lewat <b>Konektor dari n8n</b>, pesan internal lewat <b>bot Telegram</b>. WA API di aplikasi ini sengaja tidak dipakai, jadi status "WhatsApp API belum diatur" di Kesehatan Sistem adalah normal.</div>`;
};
function formKunciApi(){
  api("GET","/api/admin/integrasi").then(d=>{
    openModal(`<h3>Buat Kunci API</h3>
      <div class="field"><label class="req">Nama</label><input id="ka_nama" value="Integrasi n8n"></div>
      <div class="field"><label>Hak akses</label>${Object.entries(d.scopes).map(([k,v])=>`<label style="display:flex;gap:8px;align-items:center;font-weight:600;color:var(--ink);margin:6px 0"><input type="checkbox" class="ka_scope" value="${k}" checked> <span><code>${k}</code> — ${esc(v)}</span></label>`).join("")}</div>
      <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-primary" id="ka_btn" onclick="buatKunciApi()">Buat</button></div>`);
  }).catch(e=>toast(e.message));
}
async function buatKunciApi(){
  const scopes=[...document.querySelectorAll(".ka_scope:checked")].map(x=>x.value);
  if(!scopes.length) return toast("Pilih minimal satu hak akses.");
  await busy("ka_btn", async()=>{ try{
    const r = await api("POST","/api/admin/integrasi/keys",{name:$("ka_nama").value, scopes});
    $("modalBox").innerHTML = `<h3>✅ Kunci dibuat — salin sekarang</h3>
      <p style="font-size:13.5px;color:var(--muted)">Kunci ini <b>tidak akan ditampilkan lagi</b>. Simpan di n8n sebagai <i>Credential → Header Auth</i>: nama header <code>x-api-key</code>.</p>
      <div class="field"><input id="ka_key" value="${esc(r.key)}" readonly style="font-family:monospace;font-size:13px"></div>
      <div class="modal-actions"><button class="btn btn-light" onclick="salinTeks('ka_key')">📋 Salin</button><button class="btn btn-primary" onclick="closeModal();go('integrasi')">Sudah saya simpan</button></div>`;
  }catch(e){ toast(e.message); } });
}
async function cabutKunciApi(id, nama){
  if(cabutKunciApi._c!==id){ cabutKunciApi._c=id; return toast(`Tekan "Cabut" sekali lagi untuk mencabut kunci ${nama}. n8n yang memakainya akan berhenti bekerja.`); }
  cabutKunciApi._c=null;
  try{ await api("POST",`/api/admin/integrasi/keys/${encodeURIComponent(id)}/revoke`,{}); toast("Kunci dicabut ✓"); go("integrasi"); }catch(e){ toast(e.message); }
}
async function pratinjauIntegrasi(jenis){
  const el=$("intPreview"); el.style.display="block"; el.textContent="Memuat…";
  try{ el.textContent = JSON.stringify(await api("GET",`/api/integrasi/${jenis}`), null, 2); }catch(e){ el.textContent = e.message; }
}
async function tesWebhook(){ try{ await api("POST","/api/admin/integrasi/webhook-test",{}); toast("Kabar uji dikirim — cek n8n."); go("integrasi"); }catch(e){ toast(e.message); } }
async function ulangWebhook(){ try{ await api("POST","/api/admin/integrasi/webhook-retry",{}); toast("Mengirim ulang…"); go("integrasi"); }catch(e){ toast(e.message); } }

// ---------- Rincian Kas Masuk (dashboard → "lihat") ----------
function rincianKasMasuk(m){
  syncFinance();
  const pays = state.payments.filter(p=>!p.void && txMonth(p.date)===m).sort((a,b)=>a.date.localeCompare(b.date));
  const nama = id => DB.siswa.find(s=>s.id===id)?.nama || "";
  const per = {}; pays.forEach(p=>{ const t=paymentTypeLabel(paymentType(p)); (per[t] ||= {n:0,total:0}); per[t].n++; per[t].total+=Number(p.amount||0); });
  const total = pays.reduce((a,p)=>a+Number(p.amount||0),0);
  // SPP yang masuk bulan ini dikelompokkan per periode tagihan (bulan berjalan, tunggakan, bayar di muka).
  const sppPer = {}; pays.filter(p=>paymentType(p)==="SPP").forEach(p=>{ const k=p.month||"-"; sppPer[k]=(sppPer[k]||0)+Number(p.amount||0); });
  openModal(`<h3>💰 Rincian Kas Masuk — ${esc(monthLabelID(m))}</h3>
    <div class="kv" style="margin-bottom:12px">${Object.entries(per).map(([k,v])=>`<div>${esc(k)} <small style="color:var(--muted)">(${v.n} trx)</small></div><div><b>${rupiah(v.total)}</b></div>`).join("")}<div><b>Total</b></div><div><b>${rupiah(total)}</b></div></div>
    ${Object.keys(sppPer).length?`<p style="font-size:12.5px;color:var(--muted);margin:-4px 0 10px">SPP per periode tagihan: ${Object.entries(sppPer).sort().map(([k,v])=>`<b>${esc(k==="-"?"tanpa periode":monthLabelID(k))}</b>${k<m?" (tunggakan)":k>m?" (bayar di muka)":""} ${rupiah(v)}`).join(" · ")}</p>`:""}
    <div class="tbl-wrap" style="max-height:52vh;overflow:auto"><table><thead><tr><th>Tanggal</th><th>Jenis</th><th>Siswa / Sumber</th><th>Periode</th><th>Nominal</th><th>Metode</th></tr></thead><tbody>
    ${pays.map(p=>`<tr><td>${esc(p.date)}${p.receiptNo?`<br><small style="color:var(--muted)">${esc(p.receiptNo)}</small>`:""}</td><td>${esc(paymentTypeLabel(paymentType(p)))}</td><td>${esc(nama(p.studentId)||p.title||"-")}</td><td>${p.month?esc(monthLabelID(p.month)):"-"}</td><td><b>${rupiah(p.amount)}</b></td><td>${esc(p.method||"")}</td></tr>`).join("")||'<tr><td colspan="6" class="empty">Belum ada pemasukan bulan ini.</td></tr>'}
    </tbody></table></div>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Tutup</button>${canDo("finance")?`<button class="btn btn-primary" onclick="closeModal();lihatKasMasuk()">Buka daftar Pemasukan</button>`:""}</div>`);
}

// ---------- Audit biaya wajib → usulan Safety Floor (data-driven) ----------
const WAJIB_KATA = /(kebersihan|sewa|listrik|air|internet|wifi|langganan|subscription|gpt|chatgpt|iuran|pulsa|kuota|domain|hosting|server|vps|admin|gaji|honor admin|keamanan|sampah)/i;
function auditSafetyFloor(){
  syncFinance();
  const start = bookStartMonth() || previousMonths(monthNow,5);
  const done = []; let m=start; while(m<monthNow && done.length<24){ done.push(m); m=nextMonthOf(m); }
  const months = done.length ? done : [monthNow];
  const exps = state.expenses.filter(e=>!e.void && (!e.approval||e.approval.status==="approved") && months.includes(expensePeriod(e)));
  const key = d => String(d||"").toLowerCase().replace(/(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|\d+|bulan|periode|pembayaran)/g,"").replace(/[^a-z]+/g," ").trim();
  const groups = {};
  exps.filter(e=>["Operasional","Lainnya"].includes(e.category)).forEach(e=>{ const k=key(e.desc)||e.category; (groups[k] ||= {k, contoh:e.desc, months:new Set(), total:0, cat:e.category}); groups[k].months.add(expensePeriod(e)); groups[k].total+=Number(e.amount||0); });
  const rows = Object.values(groups).map(g=>{ const rutin = g.months.size>=2 || WAJIB_KATA.test(g.contoh); return {...g, n:g.months.size, perBulan:g.total/Math.max(1,g.months.size), wajib:rutin}; }).sort((a,b)=>b.perBulan-a.perBulan);
  const wajibBulanan = rows.filter(r=>r.wajib).reduce((a,r)=>a+r.perBulan,0);
  const opsional = rows.filter(r=>!r.wajib);
  const tf = months.map(mm=>teachingCalc(mm).total), avgTf = tf.reduce((a,b)=>a+b,0)/Math.max(1,tf.length);
  const growth = exps.filter(e=>GROWTH_CATS.includes(e.category)).reduce((a,e)=>a+Number(e.amount||0),0);
  const aset = exps.filter(e=>ASSET_CATS.includes(e.category)).reduce((a,e)=>a+Number(e.amount||0),0);
  const floor = Math.round(wajibBulanan*3/1000)*1000, healthy = Math.round(wajibBulanan*6/1000)*1000;
  const sedikit = months.length<3;
  $("floorAudit").innerHTML = `<div class="card" style="background:#F8FAFC">
    <h2 style="margin-top:0">Hasil audit biaya wajib</h2>
    <p class="note">Periode data: <b>${esc(monthLabelID(months[0]))} – ${esc(monthLabelID(months[months.length-1]))}</b> (${months.length} bulan selesai). Biaya <b>wajib rutin</b> = pos Operasional/Lainnya yang muncul ≥2 bulan atau jelas bersifat rutin (kebersihan, sewa, listrik, internet, langganan, dll.). Growth, Aset/Investasi dan belanja sesekali <b>tidak</b> dimasukkan. Teaching Fee dianalisis terpisah karena dibayar dari SPP periode yang sama (agar tidak terhitung dua kali).</p>
    ${sedikit?`<p class="note" style="color:#9a3412">⚠️ Data baru ${months.length} bulan — angka di bawah adalah <b>estimasi sementara</b>. Ulangi audit setelah ada ≥3 bulan data.</p>`:""}
    <div class="table-wrap"><table><thead><tr><th>Pos (contoh keterangan)</th><th>Muncul di</th><th>Rata-rata / bulan</th><th>Sifat</th></tr></thead><tbody>
      ${rows.map(r=>`<tr><td>${esc(r.contoh)}</td><td>${r.n} bulan</td><td>${idr(r.perBulan)}</td><td>${r.wajib?'<span class="badge paid">wajib rutin</span>':'<span class="badge">sesekali / opsional</span>'}</td></tr>`).join("")||'<tr><td colspan="4" class="note">Belum ada pengeluaran Operasional/Lainnya.</td></tr>'}
    </tbody></table></div>
    <div class="summary-list" style="margin-top:10px">
      <div><b>Biaya wajib bulanan (estimasi)</b></div><div><b>${idr(wajibBulanan)}</b></div>
      <div>Usulan <b>Safety Floor</b> (3 bulan)</div><div><b>${idr(floor)}</b></div>
      <div>Usulan <b>Cadangan Sehat</b> (6 bulan)</div><div><b>${idr(healthy)}</b></div>
      <div>Teaching Fee rata-rata / bulan (terpisah, dibayar dari SPP)</div><div>${idr(avgTf)}</div>
      <div>Growth & Aset pada periode ini (tidak masuk Floor)</div><div>${idr(growth)} · ${idr(aset)}</div>
    </div>
    <p class="note">Asumsi & batasan: biaya dikelompokkan dari teks keterangan; pos yang dicatat dengan keterangan berbeda-beda bisa terpisah. Periksa daftar di atas sebelum memakai angka ini. Safety Floor hanya memberi peringatan dan tidak mengunci pembayaran apa pun.</p>
    <div class="form-actions"><button class="primary" onclick="setSafetyFloor.value=${floor};setHealthyReserve.value=${healthy};toast('Angka usulan diisi — tekan Simpan Pengaturan untuk memakai.')">Isi usulan ke kolom pengaturan</button></div>
  </div>`;
}

// ---------- Rekonsiliasi kas: bandingkan saldo aplikasi dengan saldo riil ----------
function formRekonsiliasi(){
  openModal(`<h3>🔍 Rekonsiliasi Kas</h3>
    <p style="font-size:13.5px;color:var(--muted);margin-bottom:10px">Masukkan saldo <b>riil</b> (rekening + tunai) per tanggal tertentu. Sistem membandingkannya dengan saldo aplikasi dan menampilkan kemungkinan penyebab selisih.</p>
    <div class="row"><div class="field"><label class="req">Saldo riil (Rp)</label><input id="rk_riil" type="number" min="0"></div>
    <div class="field"><label>Per tanggal</label><input id="rk_tgl" type="date" value="${iso(today)}"></div></div>
    <div id="rk_hasil"></div>
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Tutup</button><button class="btn btn-primary" onclick="hitungRekonsiliasi()">Bandingkan</button></div>`);
}
function hitungRekonsiliasi(){
  syncFinance();
  const riil = Number($("rk_riil").value), tgl = $("rk_tgl").value || iso(today);
  if(!Number.isFinite(riil) || $("rk_riil").value==="") return fieldError("rk_riil","Isi saldo riil.");
  const okPay = state.payments.filter(p=>!p.void && p.date<=tgl), okExp = state.expenses.filter(e=>!e.void && e.date<=tgl);
  const counted = e => !e.approval || e.approval.status==="approved";
  const opening = Number(state.settings.openingBalance||0);
  const masuk = okPay.reduce((a,p)=>a+Number(p.amount||0),0), keluar = okExp.filter(counted).reduce((a,e)=>a+Number(e.amount||0),0);
  const app = opening + masuk - keluar, selisih = app - riil;
  const cands = [];
  const pend = okExp.filter(e=>e.approval && e.approval.status==="pending"), sumPend = pend.reduce((a,e)=>a+Number(e.amount||0),0);
  if(sumPend) cands.push({n:sumPend, t:`<b>${pend.length} pengeluaran menunggu persetujuan</b> (${rupiah(sumPend)}) belum mengurangi saldo aplikasi. Jika uangnya sudah keluar, minta pimpinan lain menyetujuinya di Tutup Buku → Menunggu Persetujuan.`, list:pend});
  const rej = okExp.filter(e=>e.approval && e.approval.status==="rejected"), sumRej = rej.reduce((a,e)=>a+Number(e.amount||0),0);
  if(sumRej) cands.push({n:sumRej, t:`<b>${rej.length} pengeluaran ditolak</b> (${rupiah(sumRej)}) tidak dihitung. Jika uangnya ternyata sudah keluar, catat ulang & setujui.`, list:rej});
  if(opening) cands.push({n:opening, t:`<b>Saldo awal kas</b> di Pengaturan Keuangan = ${rupiah(opening)}. Pastikan tidak dobel dengan "Saldo Operasional Bawaan" yang dicatat sebagai pemasukan.`});
  const bawaan = okPay.filter(p=>paymentType(p)==="Pemasukan Lainnya"), sumBawaan = bawaan.reduce((a,p)=>a+Number(p.amount||0),0);
  if(sumBawaan) cands.push({n:sumBawaan, t:`<b>Saldo Operasional Bawaan / Pemasukan Lainnya</b> ${rupiah(sumBawaan)} dihitung sebagai uang masuk. Periksa apakah uang itu benar ada di kas/rekening yang sama.`, list:bawaan});
  const dupKey = {}; okPay.filter(p=>paymentType(p)==="SPP").forEach(p=>{ const k=[p.studentId,p.month,p.amount,p.date].join("|"); (dupKey[k] ||= []).push(p); });
  const dups = Object.values(dupKey).filter(x=>x.length>1), sumDup = dups.reduce((a,x)=>a+x.slice(1).reduce((b,p)=>b+Number(p.amount||0),0),0);
  if(sumDup) cands.push({n:sumDup, t:`<b>${dups.length} kemungkinan SPP tercatat dobel</b> (siswa, bulan, nominal & tanggal sama) senilai ${rupiah(sumDup)}.`, list:dups.flatMap(x=>x.slice(1))});
  const fut = state.payments.filter(p=>!p.void && p.date>tgl).length + state.expenses.filter(e=>!e.void && e.date>tgl).length;
  // Kombinasi penyebab yang nilainya pas dengan selisih.
  const pas = cands.filter(c=>Math.abs(Math.abs(selisih)-c.n)<1);
  const nm = id => DB.siswa.find(s=>s.id===id)?.nama || "";
  $("rk_hasil").innerHTML = `<div class="kv" style="margin:6px 0 10px">
      <div>Saldo aplikasi per ${esc(tgl)}</div><div><b>${rupiah(app)}</b></div>
      <div>Saldo riil</div><div><b>${rupiah(riil)}</b></div>
      <div>Selisih (aplikasi − riil)</div><div><b style="color:${Math.abs(selisih)<1?"var(--ok)":"var(--bad)"}">${rupiah(selisih)}</b></div></div>
    ${Math.abs(selisih)<1?'<div class="ann">✅ Saldo cocok.</div>':`
    ${pas.length?`<div class="ann" style="border-color:#A7F3D0;background:#ECFDF5">🎯 Nilai selisih <b>sama persis</b> dengan: ${pas.map(c=>c.t).join("<br>")}</div>`:""}
    <p style="font-size:13px;font-weight:700;margin:10px 0 4px">Kemungkinan penyebab yang perlu dicek:</p>
    <ul style="font-size:13px;margin:0 0 8px 18px;line-height:1.55">${cands.map(c=>`<li>${c.t}${c.list?`<br><small style="color:var(--muted)">${c.list.slice(0,6).map(x=>`${esc(x.date)} · ${esc(x.desc||x.title||nm(x.studentId)||x.category||"")} · ${rupiah(x.amount)}`).join("<br>")}</small>`:""}</li>`).join("")||"<li>Tidak ada pola otomatis yang cocok.</li>"}
      <li>Transaksi riil yang <b>belum dicatat</b> di aplikasi (mis. pembelian tunai, biaya admin bank, transfer antarrekening).</li>
      ${fut?`<li>${fut} transaksi bertanggal setelah ${esc(tgl)} tidak ikut dihitung.</li>`:""}</ul>
    <p style="font-size:12.5px;color:var(--muted)">Jika setelah dicek penyebabnya tetap tidak ditemukan, catat <b>Pengeluaran → Lainnya</b> dengan keterangan "Penyesuaian selisih kas per ${esc(tgl)}" agar saldo sama dengan riil. Karena nominalnya besar, pencatatan ini perlu persetujuan pimpinan lain dan tercatat di jejak audit.</p>`}`;
}
