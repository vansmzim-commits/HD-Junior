/* =====================================================
   HD JUNIOR — PWA: pasang di layar utama HP & mode offline (baca saja)
   ===================================================== */
let OFFLINE = false;
// Service worker hanya aktif di HTTPS (atau localhost untuk uji).
if ("serviceWorker" in navigator && (location.protocol === "https:" || ["localhost", "127.0.0.1"].includes(location.hostname))) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
function clearOfflineData(){ try{ navigator.serviceWorker?.controller?.postMessage("logout"); }catch(e){} }
function setOffline(v){
  OFFLINE = v;
  document.body.classList.toggle("offline", v);
  let b = $("offlineBar");
  if(v && !b){ b=document.createElement("div"); b.id="offlineBar"; b.className="offline-bar"; b.textContent="📴 Offline — menampilkan data terakhir. Perubahan akan disimpan saat koneksi kembali."; document.body.prepend(b); }
  if(!v && b) b.remove();
}
window.addEventListener("offline", () => setOffline(true));
window.addEventListener("online", () => setOffline(false));
let deferredInstall = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredInstall = e; document.body.classList.add("can-install"); });
async function installApp(){
  if(deferredInstall){ deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall=null; document.body.classList.remove("can-install"); return; }
  openModal(`<h3>Pasang HD Junior di HP</h3><p style="font-size:13.5px;line-height:1.7"><b>Android (Chrome):</b> menu ⋮ → <i>Tambahkan ke layar utama</i> / <i>Instal aplikasi</i>.<br><b>iPhone (Safari):</b> tombol Bagikan ⬆️ → <i>Tambah ke Layar Utama</i>.</p><div class="modal-actions"><button class="btn btn-primary" onclick="closeModal()">OK</button></div>`);
}
