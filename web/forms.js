/* ============ Bantuan format form (v2.3) ============
   - Kolom uang: tampil "= Rp 185.000" di bawah kolom saat diketik.
   - Kolom bulan: browser tanpa pemilih bulan (Firefox/Safari laptop) diganti daftar pilihan bulan.
   - Kolom wajib: label diberi tanda bintang (kelas .req). */
const MONEY_LABEL = /(\(Rp\)|nominal|fee|spp|saldo|diskon|jumlah dibayar|biaya)/i;
const MONTH_SUPPORTED = (() => { const i = document.createElement("input"); i.setAttribute("type", "month"); return i.type === "month"; })();

function labelOf(el){
  const f = el.closest(".field, .form-grid > div, div");
  const l = f && f.querySelector("label");
  return l ? l.textContent : "";
}
function moneyHint(el){
  let h = el.nextElementSibling;
  if(!h || !h.classList || !h.classList.contains("rp-hint")){ h = document.createElement("small"); h.className = "rp-hint"; el.after(h); }
  const n = Number(el.value);
  h.textContent = el.value !== "" && Number.isFinite(n) ? "= Rp " + n.toLocaleString("id-ID") : "";
}
function monthLabel(v){ const [y,m] = v.split("-").map(Number); return new Date(y, m-1, 1).toLocaleDateString("id-ID", {month:"long", year:"numeric"}); }
function monthFallback(el){
  // Ganti <input type="month"> dengan <select> berisi 36 bulan ke belakang s.d. 18 bulan ke depan.
  const sel = document.createElement("select");
  for(const a of el.attributes) if(!["type","value","min","max","placeholder"].includes(a.name)) sel.setAttribute(a.name, a.value);
  const now = new Date(); const opts = ['<option value="">— pilih bulan —</option>'];
  for(let i = -36; i <= 18; i++){
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const v = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
    opts.push(`<option value="${v}">${monthLabel(v)}</option>`);
  }
  sel.innerHTML = opts.join("");
  if(el.value && ![...sel.options].some(o => o.value === el.value)) sel.insertAdjacentHTML("beforeend", `<option value="${el.value}">${monthLabel(el.value)}</option>`);
  sel.value = el.value || "";
  el.replaceWith(sel);
}
function enhanceForms(root){
  if(!root || !root.querySelectorAll) return;
  root.querySelectorAll('input[type="number"]:not([data-fx])').forEach(el => {
    el.setAttribute("data-fx", "1");
    if(!el.hasAttribute("inputmode")) el.setAttribute("inputmode", "numeric");
    if(MONEY_LABEL.test(labelOf(el))){ el.setAttribute("data-rp", "1"); moneyHint(el); }
  });
  if(!MONTH_SUPPORTED) root.querySelectorAll('input[type="month"]').forEach(monthFallback);
}
document.addEventListener("input", e => { if(e.target.matches && e.target.matches("input[data-rp]")) moneyHint(e.target); });
new MutationObserver(list => { for(const m of list) m.addedNodes.forEach(n => { if(n.nodeType === 1) enhanceForms(n.parentElement || n); }); })
  .observe(document.documentElement, {childList:true, subtree:true});
document.addEventListener("DOMContentLoaded", () => enhanceForms(document.body));
// Nilai yang diisi lewat kode (mis. nominal otomatis) ikut diperbarui saat pengguna berinteraksi.
["click","change","focusin"].forEach(t => document.addEventListener(t, () => requestAnimationFrame(() => document.querySelectorAll("input[data-rp]").forEach(moneyHint)), true));
