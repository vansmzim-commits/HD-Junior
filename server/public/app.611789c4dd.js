/* HD Junior — Sistem Kursus & Keuangan */
const HD_LOGO = location.origin + "/logo.png";

/* ===== handlers.js ===== */
/* =====================================================
   HD JUNIOR — Penangan aksi tanpa JavaScript inline (CSP ketat)
   Atribut onclick/onchange/oninput di template diubah tools/build.py menjadi data-on-*.
   Teksnya dijalankan oleh interpreter mini di bawah — TANPA eval/new Function —
   sehingga Content-Security-Policy bisa melarang semua script inline.
   Yang didukung: pemanggilan fungsi, akses properti/indeks, ?. , = , || && ! , === !== == != ,
   ternary ?: , literal string/angka/boolean/null/[]/{...}, this, event, `return false`, pemisah ;
   ===================================================== */
const HANDLER_EVENTS = ["click","change","input","keydown","submit"];
const HX = (() => {
  const cache = new Map();
  function tokenize(src){
    const t=[]; let i=0;
    const P=["===","!==","==","!=","||","&&","?.","=>","(",")","[","]","{","}",",",";",".","?",":","=","!","+","-","<",">"];
    while(i<src.length){
      const c=src[i];
      if(/\s/.test(c)){ i++; continue; }
      if(c==="'"||c==='"'){ let j=i+1,s=""; while(j<src.length&&src[j]!==c){ if(src[j]==="\\"){ j++; s+=({n:"\n",t:"\t"})[src[j]]??src[j]; } else s+=src[j]; j++; } if(j>=src.length) throw new SyntaxError("string"); t.push({k:"str",v:s}); i=j+1; continue; }
      if(/[0-9]/.test(c)){ const m=src.slice(i).match(/^\d+(\.\d+)?/)[0]; t.push({k:"num",v:Number(m)}); i+=m.length; continue; }
      if(/[A-Za-z_$]/.test(c)){ const m=src.slice(i).match(/^[A-Za-z_$][\w$]*/)[0]; t.push({k:"id",v:m}); i+=m.length; continue; }
      const p=P.find(x=>src.startsWith(x,i)); if(!p) throw new SyntaxError("char "+c);
      t.push({k:"p",v:p}); i+=p.length;
    }
    t.push({k:"eof"}); return t;
  }
  function parse(src){
    const T=tokenize(src); let i=0;
    const peek=v=>T[i].k==="p"&&T[i].v===v, eat=v=>{ if(!peek(v)) throw new SyntaxError("expected "+v+" in: "+src); i++; };
    const program=()=>{ const out=[]; while(T[i].k!=="eof"){ if(peek(";")){ i++; continue; } if(T[i].k==="id"&&T[i].v==="return"){ i++; out.push({t:"ret",e:(peek(";")||T[i].k==="eof")?null:expr()}); } else out.push({t:"expr",e:expr()}); } return out; };
    const expr=()=>assign();
    const assign=()=>{ const l=ternary(); if(peek("=")){ i++; return {t:"assign",l,r:assign()}; } return l; };
    const ternary=()=>{ const c=or(); if(peek("?")){ i++; const a=assign(); eat(":"); const b=assign(); return {t:"cond",c,a,b}; } return c; };
    const or=()=>{ let l=and(); while(peek("||")){ i++; l={t:"or",l,r:and()}; } return l; };
    const and=()=>{ let l=eq(); while(peek("&&")){ i++; l={t:"and",l,r:eq()}; } return l; };
    const eq=()=>{ let l=rel(); while(["===","!==","==","!="].some(peek)){ const op=T[i++].v; l={t:"bin",op,l,r:rel()}; } return l; };
    const rel=()=>{ let l=add(); while(["<",">"].some(peek)){ const op=T[i++].v; l={t:"bin",op,l,r:add()}; } return l; };
    const add=()=>{ let l=unary(); while(["+","-"].some(peek)){ const op=T[i++].v; l={t:"bin",op,l,r:unary()}; } return l; };
    const unary=()=>{ if(peek("!")){ i++; return {t:"not",e:unary()}; } if(peek("-")){ i++; return {t:"neg",e:unary()}; } return postfix(); };
    const args=()=>{ const a=[]; eat("("); while(!peek(")")){ a.push(expr()); if(!peek(")")) eat(","); } eat(")"); return a; };
    const postfix=()=>{
      let e=primary();
      for(;;){
        if(peek(".")){ i++; e={t:"mem",o:e,p:{t:"lit",v:T[i++].v}}; }
        else if(peek("?.")){ i++; e={t:"mem",o:e,p:{t:"lit",v:T[i++].v},opt:true}; }
        else if(peek("[")){ i++; const p=expr(); eat("]"); e={t:"mem",o:e,p}; }
        else if(peek("(")){ e={t:"call",f:e,a:args()}; }
        else return e;
      }
    };
    const primary=()=>{
      const k=T[i];
      if(k.k==="num"||k.k==="str"){ i++; return {t:"lit",v:k.v}; }
      if(k.k==="id"){ i++;
        if(k.v==="true") return {t:"lit",v:true}; if(k.v==="false") return {t:"lit",v:false};
        if(k.v==="null") return {t:"lit",v:null}; if(k.v==="undefined") return {t:"lit",v:undefined};
        if(k.v==="this") return {t:"this"}; if(k.v==="event") return {t:"event"};
        return {t:"id",v:k.v}; }
      if(peek("(")){ i++; const e=expr(); eat(")"); return e; }
      if(peek("[")){ i++; const items=[]; while(!peek("]")){ items.push(expr()); if(!peek("]")) eat(","); } eat("]"); return {t:"arr",items}; }
      if(peek("{")){ i++; const props=[]; while(!peek("}")){ const key=T[i++].v; eat(":"); props.push([key,expr()]); if(!peek("}")) eat(","); } eat("}"); return {t:"obj",props}; }
      throw new SyntaxError("unexpected token in: "+src);
    };
    return program();
  }
  const BLOCK=new Set(["eval","Function","constructor","__proto__","prototype","setTimeout","setInterval","importScripts"]);
  const scopeGet=n=>{ if(BLOCK.has(n)) throw new Error("blocked "+n); if(n in HANDLER_SCOPE) return HANDLER_SCOPE[n]; return globalThis[n]; };
  const scopeSet=(n,v)=>{ if(n in HANDLER_SCOPE) HANDLER_SCOPE[n]=v; else globalThis[n]=v; };
  function ev(n,ctx){
    switch(n.t){
      case "lit": return n.v;
      case "this": return ctx.el;
      case "event": return ctx.event;
      case "id": return scopeGet(n.v);
      case "arr": return n.items.map(x=>ev(x,ctx));
      case "obj": { const o={}; n.props.forEach(([k,v])=>o[k]=ev(v,ctx)); return o; }
      case "mem": { const o=ev(n.o,ctx); if(o==null){ if(n.opt) return undefined; throw new TypeError("akses properti dari "+o); } const p=ev(n.p,ctx); if(BLOCK.has(p)) throw new Error("blocked"); return o[p]; }
      case "call": {
        let thisArg, fn;
        if(n.f.t==="mem"){ thisArg=ev(n.f.o,ctx); if(thisArg==null&&n.f.opt) return undefined; const p=ev(n.f.p,ctx); if(BLOCK.has(p)) throw new Error("blocked"); fn=thisArg[p]; }
        else fn=ev(n.f,ctx);
        if(typeof fn!=="function") throw new TypeError("bukan fungsi");
        if(fn===Function||fn===eval) throw new Error("blocked");
        return fn.apply(thisArg, n.a.map(a=>ev(a,ctx)));
      }
      case "assign": {
        const v=ev(n.r,ctx);
        if(n.l.t==="id") scopeSet(n.l.v,v);
        else if(n.l.t==="mem"){ const o=ev(n.l.o,ctx), p=ev(n.l.p,ctx); if(BLOCK.has(p)) throw new Error("blocked"); o[p]=v; }
        else throw new SyntaxError("assign");
        return v;
      }
      case "cond": return ev(n.c,ctx)?ev(n.a,ctx):ev(n.b,ctx);
      case "or": return ev(n.l,ctx)||ev(n.r,ctx);
      case "and": return ev(n.l,ctx)&&ev(n.r,ctx);
      case "not": return !ev(n.e,ctx);
      case "neg": return -ev(n.e,ctx);
      case "bin": { const a=ev(n.l,ctx), b=ev(n.r,ctx); switch(n.op){ case "===":return a===b; case "!==":return a!==b; case "==":return a==b; case "!=":return a!=b; case "<":return a<b; case ">":return a>b; case "+":return a+b; case "-":return a-b; } }
    }
    throw new SyntaxError("node "+n.t);
  }
  function run(code, el, event){
    let prog=cache.get(code);
    if(!prog){ prog=parse(code); cache.set(code,prog); }
    let ret;
    for(const st of prog){ if(st.t==="ret"){ ret=st.e?ev(st.e,{el,event}):undefined; break; } const v=ev(st.e,{el,event}); if(v && typeof v.then==="function") v.catch(e=>reportClientError(e)); }
    return ret;
  }
  return { run, parse };
})();
HANDLER_EVENTS.forEach(type => {
  document.addEventListener(type, e => {
    const attr = "data-on-" + type;
    const el = e.target.closest ? e.target.closest("[" + attr + "]") : null;
    if(!el) return;
    try{ if(HX.run(el.getAttribute(attr), el, e) === false) e.preventDefault(); }
    catch(err){ reportClientError(err); toast("Terjadi kesalahan pada aksi ini."); }
  }, type === "submit");
});
// Laporkan galat browser ke server (halaman Kesehatan Sistem), dibatasi agar tidak membanjiri.
let clientErrCount = 0;
function reportClientError(err){
  console.error(err);
  if(++clientErrCount > 20) return;
  try{ fetch("/api/client-error",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:String(err&&err.message||err).slice(0,300),stack:String(err&&err.stack||"").slice(0,2000),page:typeof currentPage!=="undefined"?currentPage:""})}); }catch(e){}
}
window.addEventListener("error", e => reportClientError(e.error || e.message));
window.addEventListener("unhandledrejection", e => reportClientError(e.reason));


/* ===== core:finance-core ===== */
/* =====================================================
   HD JUNIOR — Mesin hitung keuangan (dipakai browser DAN server)
   Waterfall SPP: Teaching Fee → Operasional → Growth → Management Fee → Profit Sharing.
   File ini tidak boleh memakai DOM. Di browser di-inline oleh tools/build.py;
   di server dimuat oleh src/finance.js.
   env = { state:{teachers,students,payments,expenses,settings}, today:()=>'YYYY-MM-DD', defaultMonth:()=>'YYYY-MM' }
   ===================================================== */
function createFinanceCore(env){
const ST = env.state;
// Transaksi yang dibatalkan (void) dan pembayaran yang belum disetujui tidak ikut dihitung.
const PAY = () => (ST.payments||[]).filter(p=>!p.void);
const EXP = () => (ST.expenses||[]).filter(e=>!e.void && (!e.approval || e.approval.status==='approved'));
function monthOf(date){return (date||'').slice(0,7)}
// Awal pembukuan (settings.bookStart, 'YYYY-MM'): bulan sebelum ini tidak ditagih & tidak dilaporkan.
// Transaksi bertanggal sebelum awal pembukuan (mis. sisa saldo lama) dihitung masuk di bulan pertama pembukuan.
function bookStartMonth(){const b=ST.settings&&ST.settings.bookStart;return /^\d{4}-\d{2}$/.test(b||'')?b:''}
function txMonth(date){const m=monthOf(date),b=bookStartMonth();return b&&m&&m<b?b:m}
function monthEndDate(m){
  if(!/^\d{4}-\d{2}$/.test(m||''))return '';
  const [y,mo]=m.split('-').map(Number);
  const d=new Date(y,mo,0);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
// Kebijakan pembayaran HD Junior: Teaching Fee dan Profit Sharing dibuka mulai tanggal 28.
// Tanggal 28–30 adalah periode pembayaran utama. Jika bulan memiliki tanggal 31,
// tanggal 31 diperlakukan sebagai hari closing/koreksi. Hak tetap dihitung sejak awal bulan.
function paymentWindowOpenDate(m){
  if(!/^\d{4}-\d{2}$/.test(m||''))return '';
  return `${m}-28`;
}
function paymentWindowMainEndDate(m){
  if(!/^\d{4}-\d{2}$/.test(m||''))return '';
  const end=monthEndDate(m);
  const last=Number((end||'').slice(8,10)||0);
  const day=Math.min(30,last);
  return `${m}-${String(day).padStart(2,'0')}`;
}
function paymentWindowPhase(m,asOfDate=env.today()){
  const d=String(asOfDate||'');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!/^\d{4}-\d{2}$/.test(m||''))return 'waiting';
  const dm=monthOf(d);
  if(dm<m)return 'waiting';
  if(dm>m)return 'overdue';
  const day=Number(d.slice(8,10));
  const last=Number(monthEndDate(m).slice(8,10));
  if(day<28)return 'waiting';
  if(day<=Math.min(30,last))return 'open';
  return 'correction';
}
function paymentWindowStatusLabel(m,asOfDate=env.today()){
  const phase=paymentWindowPhase(m,asOfDate);
  if(phase==='open')return 'Jendela pembayaran 28–30 terbuka';
  if(phase==='correction')return 'Hari closing / koreksi';
  if(phase==='overdue')return 'Periode sudah jatuh tempo';
  return 'Menunggu tanggal 28';
}
// Alias dipertahankan agar kompatibel dengan fungsi versi sebelumnya.
function profitSharingOpenDate(m){return paymentWindowOpenDate(m)}
function previousMonthKey(m){
  if(!/^\d{4}-\d{2}$/.test(m||''))return '';
  const [y,mo]=m.split('-').map(Number);
  const d=new Date(y,mo-2,1);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
}
function isClosingReached(m,asOfDate=env.today()){
  const open=paymentWindowOpenDate(m);
  return !!open && String(asOfDate||'')>=open;
}
function isPaymentWindowReached(m,asOfDate=env.today()){return isClosingReached(m,asOfDate)}
// Siswa yang ditagih SPP pada bulan m. Tanpa m = siswa aktif saat ini.
// mulaiSpp (startMonth) & berhentiSpp (endMonth) membuat perhitungan bulan lampau
// tidak berubah ketika siswa baru masuk atau berhenti di kemudian hari.
function studentBilledIn(s,m){
  if(!m) return s.active;
  if(bookStartMonth() && m<bookStartMonth()) return false;
  if(s.startMonth && m<s.startMonth) return false;
  // Cuti yang disetujui: tidak ada tagihan SPP pada bulan-bulan cutinya.
  if(Array.isArray(s.leaves) && s.leaves.some(l=>l&&l.from&&m>=l.from&&(!l.to||m<=l.to))) return false;
  if(s.active) return true;
  return !!s.endMonth && m<s.endMonth;
}
function activeStudents(m){return ST.students.filter(s=>studentBilledIn(s,m))}
// ---------- Klasifikasi pengeluaran & Dana Usaha ----------
// Dana Usaha = satu kolam kas usaha (bukan rekening terpisah). Operasional, Growth, Aset/Investasi
// dan pengeluaran usaha lain boleh memakainya; pembagian Operasional/Growth hanya untuk laporan.
const OPEX_CATS=['Operasional'];
const GROWTH_CATS=['Marketing & Promotion','Academic Development','Student Activities','System & Teacher Development'];
const ASSET_CATS=['Aset & Investasi'];
const OTHER_BIZ_CATS=['Lainnya'];
const BUSINESS_CATS=[...OPEX_CATS,...GROWTH_CATS,...ASSET_CATS,...OTHER_BIZ_CATS];
function expenseClass(cat){return OPEX_CATS.includes(cat)?'operasional':GROWTH_CATS.includes(cat)?'growth':ASSET_CATS.includes(cat)?'aset':OTHER_BIZ_CATS.includes(cat)?'lainnya':['Teaching Fee','Management Fee','Profit Sharing'].includes(cat)?'kewajiban':'produk'}
// Tarif per periode: settings.rateHistory = [{from:'YYYY-MM', business:20, mgmt:5}]. Tanpa riwayat:
// Dana Usaha = opex + growth lama (perhitungan bulan lalu tidak berubah).
function ratesFor(m){
  const s=ST.settings||{};
  const h=(Array.isArray(s.rateHistory)?s.rateHistory:[]).filter(x=>x&&x.from&&(!m||x.from<=m)).sort((a,b)=>a.from.localeCompare(b.from)).pop();
  const opex=Number(s.opex||0), growth=Number(s.growth||0);
  const business=h?Number(h.business):opex+growth;
  const mgmt=h&&h.mgmt!==undefined?Number(h.mgmt):Number(s.mgmt||0);
  // Porsi indikatif Operasional/Growth di dalam Dana Usaha (hanya untuk laporan, bukan kuota).
  const opexShare=opex+growth>0?opex/(opex+growth):0.75;
  return {business,mgmt,opexShare,from:h?h.from:''};
}
function safetyFloorInfo(cash){
  const s=ST.settings||{};
  const floor=Math.max(0,Number(s.safetyFloor||0)), healthy=Math.max(0,Number(s.healthyReserve||0));
  return {floor,healthy,set:floor>0,belowFloor:floor>0&&cash<floor,belowHealthy:healthy>0&&cash<healthy};
}
function paymentType(p){return p.type||'SPP'}
function isOperationalCarryover(p){return paymentType(p)==='Pemasukan Lainnya'}
function isProductIncome(p){return ['Pendaftaran','Modul'].includes(paymentType(p))}
function paymentTypeLabel(type){if(type==='Pemasukan Lainnya')return 'Saldo Operasional Bawaan';if(type==='Modul')return 'Modul Tambahan';return type}
function monthCashIn(m){return PAY().filter(p=>txMonth(p.date)===m).reduce((a,b)=>a+Number(b.amount||0),0)}
// Kas pendapatan usaha menurut tanggal penerimaan. Dipakai untuk saldo kas, bukan untuk menentukan periode SPP.
function monthIncome(m){return PAY().filter(p=>txMonth(p.date)===m && !isOperationalCarryover(p)).reduce((a,b)=>a+Number(b.amount||0),0)}
function monthOperationalCarryover(m){return PAY().filter(p=>txMonth(p.date)===m && isOperationalCarryover(p)).reduce((a,b)=>a+Number(b.amount||0),0)}
function incomeTypeTotal(m,type){return PAY().filter(p=>txMonth(p.date)===m && paymentType(p)===type).reduce((a,b)=>a+Number(b.amount||0),0)}
function fulfilledIncomeTypeTotal(m,type,cutoffMonth=null){return PAY().filter(p=>txMonth(p.date)===m && paymentType(p)===type && p.fulfilled===true && (!cutoffMonth || monthOf(p.fulfilledDate||p.date)<=cutoffMonth)).reduce((a,b)=>a+Number(b.amount||0),0)}
function sppPeriodIncome(m){return PAY().filter(p=>paymentType(p)==='SPP' && p.month===m).reduce((a,b)=>a+Number(b.amount||0),0)}
// Tagihan SPP siswa: s.free (diskon 100%) = 0; fee kosong = SPP standar.
function sppDueOf(s){return s.free?0:Number(s.fee||ST.settings.spp)}
function periodSppDue(m){return activeStudents(m).reduce((a,s)=>a+sppDueOf(s),0)}
function periodIncome(m){return periodSppDue(m)+incomeTypeTotal(m,'Pendaftaran')+incomeTypeTotal(m,'Modul')}
function periodMaturedIncome(m){
  const sppDue=periodSppDue(m);
  const sppCollected=Math.min(sppDue,sppPeriodIncome(m));
  return sppCollected+fulfilledIncomeTypeTotal(m,'Pendaftaran')+fulfilledIncomeTypeTotal(m,'Modul');
}
function monthExpenses(m){return EXP().filter(e=>txMonth(e.date)===m)}
function expensePeriod(e){return e.period||txMonth(e.date)}
function catTotal(m, cats){return monthExpenses(m).filter(e=>cats.includes(e.category)).reduce((a,b)=>a+Number(b.amount||0),0)}
function periodCostTotal(m,cats){return EXP().filter(e=>expensePeriod(e)===m && cats.includes(e.category)).reduce((a,b)=>a+Number(b.amount||0),0)}
function productMarginCalc(m,type,costCategory,cutoffMonth=null){
  const income=incomeTypeTotal(m,type);
  const matured=fulfilledIncomeTypeTotal(m,type,cutoffMonth);
  const cost=periodCostTotal(m,[costCategory]);
  const margin=income-cost;
  // Karena biaya belum ditautkan ke transaksi siswa satu per satu, biaya langsung
  // dialokasikan proporsional terhadap nilai pendapatan yang kewajibannya sudah selesai.
  const maturedRatio=income>0?Math.max(0,Math.min(1,matured/income)):0;
  const maturedCost=cost*maturedRatio;
  const readyRaw=matured-maturedCost;
  const ready=Math.min(Math.max(0,margin),Math.max(0,readyRaw));
  const held=Math.max(0,Math.max(0,margin)-ready);
  return {income,matured,cost,margin,maturedCost,ready,held};
}
function periodExpenseTotal(m){return EXP().filter(e=>expensePeriod(e)===m).reduce((a,e)=>a+Number(e.amount||0),0)}
function periodBusinessExpenseTotal(m){return EXP().filter(e=>expensePeriod(e)===m && !['Teaching Fee','Management Fee','Profit Sharing'].includes(e.category)).reduce((a,e)=>a+Number(e.amount||0),0)}
// ---------- Founder (dinamis) ----------
// settings.founders = [{tutorId, profitPct, mgmtPct}] ; settings.founderHistory = [{from:'YYYY-MM', founders:[...]}]
// Porsi berlaku per bulan sehingga perubahan porsi tidak mengubah laporan bulan lalu.
function foundersFor(m){
  const s=ST.settings||{};
  const hist=(Array.isArray(s.founderHistory)?s.founderHistory:[]).filter(h=>h&&h.from&&(!m||h.from<=m)).sort((a,b)=>a.from.localeCompare(b.from));
  let list=hist.length?hist[hist.length-1].founders:s.founders;
  if(!Array.isArray(list)||!list.length){
    // Data lama: dua founder dengan porsi Ms Hanny (sisanya Ms Dhea).
    const h=Math.max(0,Math.min(100,Number(s.hannyShare??50))), mh=Math.max(0,Math.min(100,Number(s.mgmtHannyShare??50)));
    list=[{tutorId:'teacher_hanny',profitPct:h,mgmtPct:mh},{tutorId:'teacher_dhea',profitPct:100-h,mgmtPct:100-mh}];
  }
  return list.filter(f=>f&&f.tutorId).map(f=>({tutorId:f.tutorId,name:teacherName(f.tutorId)!=='-'?teacherName(f.tutorId):(f.nama||f.tutorId),profitPct:Number(f.profitPct)||0,mgmtPct:Number(f.mgmtPct)||0}));
}
function founderOf(id,m){return foundersFor(m).find(f=>f.tutorId===id)||null}
function isFounder(id,m){return !!founderOf(id,m)}
function expenseRecipientLabel(e){
  if(!e)return '-';
  if(e.recipientName)return e.recipientName;
  if(e.recipientId){
    const t=teacherById(e.recipientId); if(t)return t.name;
  }
  return ['Teaching Fee','Management Fee','Profit Sharing'].includes(e.category)?'Belum dialokasikan':'-';
}
function feeExpensePaid(m,category,recipientId=null,excludeExpenseId=null){
  return EXP().filter(e=>e.id!==excludeExpenseId && expensePeriod(e)===m && e.category===category && (!recipientId || e.recipientId===recipientId)).reduce((a,e)=>a+Number(e.amount||0),0);
}
function unallocatedFeePaid(m,category,excludeExpenseId=null){
  return EXP().filter(e=>e.id!==excludeExpenseId && expensePeriod(e)===m && e.category===category && !e.recipientId).reduce((a,e)=>a+Number(e.amount||0),0);
}
function teachingPaidTotal(m){return periodCostTotal(m,['Teaching Fee'])}
function teachingPaidTotalExcluding(m,excludeExpenseId=null){return EXP().filter(e=>e.id!==excludeExpenseId && expensePeriod(e)===m && e.category==='Teaching Fee').reduce((a,e)=>a+Number(e.amount||0),0)}
function teachingPaidByTeacher(m,teacherId,excludeExpenseId=null){
  const direct=feeExpensePaid(m,'Teaching Fee',teacherId,excludeExpenseId);
  const legacy=unallocatedFeePaid(m,'Teaching Fee',excludeExpenseId);
  if(legacy<=0)return direct;
  const t=teachingCalc(m); const row=t.rows.find(r=>r.id===teacherId); const total=t.total;
  return direct+(row&&total>0?legacy*(row.fee/total):0);
}
function managementPaidByFounder(m,founderId,excludeExpenseId=null){
  const direct=feeExpensePaid(m,'Management Fee',founderId,excludeExpenseId);
  const legacy=unallocatedFeePaid(m,'Management Fee',excludeExpenseId);
  const f=founderOf(founderId,m);
  return direct+(f?legacy*f.mgmtPct/100:0);
}
function profitPaidByFounder(m,founderId,excludeExpenseId=null){
  const direct=feeExpensePaid(m,'Profit Sharing',founderId,excludeExpenseId);
  const legacy=unallocatedFeePaid(m,'Profit Sharing',excludeExpenseId);
  const f=founderOf(founderId,m);
  return direct+(f?legacy*f.profitPct/100:0);
}
function profitSharingPaidTotal(m){return periodCostTotal(m,['Profit Sharing'])}
function protectedUnfulfilledProductFunds(){
  const periods=[...new Set(PAY().filter(isProductIncome).map(p=>txMonth(p.date)).filter(Boolean))];
  let protectedTotal=0;
  const configs=[['Pendaftaran','Paket Pendaftaran (Kaos & Modul)'],['Modul','Cetak Modul']];
  periods.forEach(m=>{
    configs.forEach(([type,costCat])=>{
      const totalRevenue=incomeTypeTotal(m,type);
      if(totalRevenue<=0)return;
      const unfulfilled=PAY().filter(p=>txMonth(p.date)===m&&paymentType(p)===type&&p.fulfilled!==true).reduce((a,p)=>a+Number(p.amount||0),0);
      if(unfulfilled<=0)return;
      const directCost=periodCostTotal(m,[costCat]);
      // Biaya langsung dibagi proporsional terhadap pendapatan yang belum selesai pada periode yang sama.
      const allocatedCost=Math.min(unfulfilled,directCost*(unfulfilled/totalRevenue));
      protectedTotal+=Math.max(0,unfulfilled-allocatedCost);
    });
  });
  return protectedTotal;
}
function activeTeachers(){return (ST.teachers||[]).filter(t=>t.active)}
function teacherById(id){return (ST.teachers||[]).find(t=>t.id===id)}
function teacherName(id){return teacherById(id)?.name||'-'}
function teacherStudentCount(id,m){return activeStudents(m||env.defaultMonth()).filter(s=>s.teacherId===id).length}
function teachingCalc(m){
  m=m||env.defaultMonth();
  const rows=(ST.teachers||[]).map(t=>{
    const students=teacherStudentCount(t.id,m);
    return {id:t.id,name:t.name,type:t.type,rate:Number(t.fee||0),students,fee:students*Number(t.fee||0),active:t.active};
  }).filter(r=>r.active||r.students>0);
  return {rows,total:rows.reduce((a,b)=>a+b.fee,0)};
}
function sppCashWaterfall(m,cutoffMonth=null){
  const period=m||env.defaultMonth();
  const R=ratesFor(period);
  const sppDue=periodSppDue(period);
  const sppCollectedRaw=PAY().filter(p=>paymentType(p)==='SPP' && p.month===period && (!cutoffMonth || txMonth(p.date)<=cutoffMonth)).reduce((a,p)=>a+Number(p.amount||0),0);
  const sppCollected=Math.min(sppDue,sppCollectedRaw);
  const teachingDue=teachingCalc(period).total;
  // Dana Usaha: porsi acuan (bukan kuota belanja). Kelebihan belanja tidak dibebankan ke profit periode.
  const businessTarget=sppDue*(R.business/100);
  const opexTarget=businessTarget*R.opexShare;
  const growthTarget=businessTarget-opexTarget;
  const mgmtTarget=sppDue*(R.mgmt/100);
  const opexActual=periodCostTotal(period,OPEX_CATS);
  const growthActual=periodCostTotal(period,GROWTH_CATS);
  const assetActual=periodCostTotal(period,ASSET_CATS);
  const otherBizActual=periodCostTotal(period,OTHER_BIZ_CATS);
  const businessActual=opexActual+growthActual+assetActual+otherBizActual;
  const opexNeed=opexTarget, growthNeed=growthTarget;

  // Saldo Dana Usaha sebelum periode ini: saldo bawaan + porsi Dana Usaha dari SPP periode-periode
  // sebelumnya (tarif sesuai periodenya) − seluruh belanja usaha s.d. periode ini. Boleh minus:
  // artinya belanja sudah ditutup dari kas utama (dengan persetujuan).
  const priorSpp=PAY().filter(p=>paymentType(p)==='SPP' && p.month && p.month<period && txMonth(p.date)<=period);
  const priorSppCash=priorSpp.reduce((a,p)=>a+Number(p.amount||0),0);
  const priorBusinessAlloc=priorSpp.reduce((a,p)=>a+Number(p.amount||0)*ratesFor(p.month).business/100,0);
  const carryoverToPeriod=PAY().filter(p=>isOperationalCarryover(p) && txMonth(p.date)<=period).reduce((a,p)=>a+Number(p.amount||0),0);
  const businessSpentThrough=EXP().filter(e=>BUSINESS_CATS.includes(e.category) && expensePeriod(e)<=period).reduce((a,e)=>a+Number(e.amount||0),0);
  const baseBusinessRaw=carryoverToPeriod+priorBusinessAlloc-businessSpentThrough;

  // Teaching Fee: hak penuh. Kekurangan SPP ditalangi Dana Usaha lebih dulu, sisanya dari kas utama.
  // Saat SPP tunggakan masuk, SPP itu lebih dulu menutup Teaching Fee periode asalnya sehingga
  // talangan otomatis pulih ke kas usaha.
  const teachingFromSpp=Math.min(teachingDue,sppCollected);
  const teachingShortfall=Math.max(0,teachingDue-teachingFromSpp);
  const teachingAdvance=Math.min(teachingShortfall,Math.max(0,baseBusinessRaw));
  const teachingAdvanceCash=Math.max(0,teachingShortfall-teachingAdvance);
  const teachingUnfunded=0;
  const teachingFunded=teachingDue;
  const teachingFundingRatio=1;

  let remaining=Math.max(0,sppCollected-teachingDue);
  const businessFunded=Math.min(businessTarget,remaining); remaining-=businessFunded;
  const mgmtFunded=Math.min(mgmtTarget,remaining); remaining-=mgmtFunded;
  const profitCash=Math.max(0,remaining);
  const opexFunded=businessFunded*R.opexShare, growthFunded=businessFunded-opexFunded;

  const businessAfter=baseBusinessRaw-teachingAdvance+businessFunded;
  const opexAfter=businessAfter, growthAfter=0;
  const baseOpexRaw=baseBusinessRaw, baseGrowthRaw=0;

  return {m:period,rates:R,sppDue,sppCollected,teachingDue,teachingFromSpp,teachingShortfall,teachingAdvance,teachingAdvanceCash,teachingUnfunded,teachingFunded,teachingFundingRatio,
    businessTarget,businessActual,businessOver:Math.max(0,businessActual-businessTarget),assetActual,otherBizActual,opexTarget,growthTarget,mgmtTarget,opexActual,growthActual,opexNeed,growthNeed,
    priorSppCash,priorBusinessAlloc,carryoverToPeriod,businessSpentThrough,baseBusinessRaw,baseOpexRaw,baseGrowthRaw,businessFunded,opexFunded,growthFunded,mgmtFunded,profitCash,businessAfter,opexAfter,growthAfter};
}

function managementFeeCalc(m,cutoffMonth=null){
  const wf=sppCashWaterfall(m,cutoffMonth);
  const total=wf.mgmtTarget, readyTotal=wf.mgmtFunded;
  const founders=foundersFor(wf.m).map(f=>{
    const share=total*f.mgmtPct/100, ready=readyTotal*f.mgmtPct/100;
    const paid=managementPaidByFounder(wf.m,f.tutorId);
    return {...f,pct:f.mgmtPct,share,ready,paid,balance:Math.max(0,ready-paid)};
  });
  const paid=founders.reduce((a,f)=>a+f.paid,0);
  return {m:wf.m,income:wf.sppDue,maturedIncome:wf.sppCollected,total,readyTotal,founders,paid,balance:Math.max(0,readyTotal-paid)};
}
function founderTeachingFee(founderId,m){
  const row=teachingCalc(m).rows.find(r=>r.id===founderId);
  return row?row.fee:0;
}
function statusForStudent(s,m){
  const paid=PAY().filter(p=>paymentType(p)==='SPP' && p.studentId===s.id && p.month===m).reduce((a,b)=>a+Number(b.amount||0),0);
  return {paid,due:sppDueOf(s),isPaid:paid>=sppDueOf(s)};
}
function teachingFundingCalc(m){
  const wf=sppCashWaterfall(m);
  return {m:wf.m,sppDue:wf.sppDue,sppCollected:wf.sppCollected,teachingDue:wf.teachingDue,fromSpp:wf.teachingFromSpp,shortfall:wf.teachingShortfall,advance:wf.teachingAdvance,advanceCash:wf.teachingAdvanceCash,unfunded:wf.teachingUnfunded,opexBefore:Math.max(0,wf.baseOpexRaw),opexAfter:wf.opexAfter,funded:wf.teachingFunded,fundingRatio:wf.teachingFundingRatio,opexFunded:wf.opexFunded,growthFunded:wf.growthFunded,mgmtFunded:wf.mgmtFunded,profitCash:wf.profitCash};
}

function closingOriginPeriods(closingMonth){
  const set=new Set([closingMonth]);
  PAY().forEach(p=>{
    if(paymentType(p)==='SPP' && p.month && p.month<=closingMonth)set.add(p.month);
    if(['Pendaftaran','Modul'].includes(paymentType(p)) && txMonth(p.date)<=closingMonth)set.add(txMonth(p.date));
  });
  return [...set].filter(Boolean).sort();
}
function profitPaidThroughMonth(m,excludeExpenseId=null){
  return EXP().filter(e=>e.id!==excludeExpenseId && e.category==='Profit Sharing' && expensePeriod(e)<=m).reduce((a,e)=>a+Number(e.amount||0),0);
}
function closingProfitCalc(closingMonth,excludeExpenseId=null,asOfDate=env.today()){
  const prev=previousMonthKey(closingMonth);
  const origins=closingOriginPeriods(closingMonth);
  let regular=0,arrears=0,cumulativePrev=0,cumulativeClose=0;
  origins.forEach(origin=>{
    const atClose=Math.max(0,reportData(origin,closingMonth).profitReady);
    const atPrev=prev?Math.max(0,reportData(origin,prev).profitReady):0;
    const delta=Math.max(0,atClose-atPrev);
    cumulativeClose+=atClose;
    cumulativePrev+=atPrev;
    if(origin===closingMonth)regular+=delta;
    else if(origin<closingMonth)arrears+=delta;
  });
  const paidBefore=prev?profitPaidThroughMonth(prev,excludeExpenseId):0;
  const carry=Math.max(0,cumulativePrev-paidBefore);
  const newEligible=regular+arrears;
  const eligibleBeforeCurrentPayments=carry+newEligible;
  const paidCurrent=EXP().filter(e=>e.id!==excludeExpenseId && e.category==='Profit Sharing' && expensePeriod(e)===closingMonth).reduce((a,e)=>a+Number(e.amount||0),0);
  const outstanding=Math.max(0,eligibleBeforeCurrentPayments-paidCurrent);
  const fs=financeStatusBaseForClosing(closingMonth);
  const cashAfterPriorities=Math.max(0,fs.cash-fs.regularTeacherDue-fs.protectedFunds-fs.safeFounderTeaching-fs.safeMgmt);
  const reached=isClosingReached(closingMonth,asOfDate);
  const safeProfit=reached?Math.min(outstanding,cashAfterPriorities):0;
  const arrearsPayments=PAY().filter(p=>paymentType(p)==='SPP' && p.month && p.month<closingMonth && txMonth(p.date)===closingMonth);
  const arrearsByPeriod={};
  arrearsPayments.forEach(p=>{arrearsByPeriod[p.month]=(arrearsByPeriod[p.month]||0)+Number(p.amount||0)});
  return {m:closingMonth,prev,reached,regular,arrears,carry,newEligible,eligibleBeforeCurrentPayments,paidCurrent,outstanding,safeProfit,arrearsByPeriod,arrearsCollected:arrearsPayments.reduce((a,p)=>a+Number(p.amount||0),0)};
}
function financeStatusBaseForClosing(m){
  const fs=financeStatus(m,true);
  return fs;
}

function financeStatus(mOverride,_skipClosing=false){
  const m=mOverride||env.defaultMonth();
  const opening=Number(ST.settings.openingBalance||0);
  const income=PAY().filter(p=>!isOperationalCarryover(p)).reduce((a,p)=>a+Number(p.amount||0),0);
  const sppCashAll=PAY().filter(p=>paymentType(p)==='SPP').reduce((a,p)=>a+Number(p.amount||0),0);
  const operationalCarryover=PAY().filter(isOperationalCarryover).reduce((a,p)=>a+Number(p.amount||0),0);
  const cashIn=income+operationalCarryover;
  const expenses=EXP().reduce((a,e)=>a+Number(e.amount||0),0);
  const cash=opening+cashIn-expenses;
  const wf=sppCashWaterfall(m);

  const opexAlloc=Math.max(0,wf.baseBusinessRaw)+wf.businessFunded;
  const growthAlloc=0;
  const mgmtAlloc=wf.mgmtFunded;
  const sumCat=cats=>EXP().filter(e=>cats.includes(e.category)).reduce((a,e)=>a+Number(e.amount||0),0);
  const opexSpent=sumCat(OPEX_CATS), growthSpent=sumCat(GROWTH_CATS), assetSpent=sumCat(ASSET_CATS);
  const mgmtPaid=periodCostTotal(m,['Management Fee']);
  const otherSpent=EXP().filter(e=>![...OPEX_CATS,...GROWTH_CATS,...ASSET_CATS,'Teaching Fee','Management Fee','Profit Sharing'].includes(e.category)).reduce((a,e)=>a+Number(e.amount||0),0);

  const tf=teachingFundingCalc(m);
  // Dana Usaha = satu kolam. Nilai minus = belanja usaha melebihi porsi 20% dan sudah ditutup kas utama.
  const businessBalance=wf.businessAfter;
  const opexBalance=businessBalance;
  const growthBalance=0;
  const mgmtBalance=Math.max(0,wf.mgmtFunded-mgmtPaid);

  const r=reportData(m);
  const profitBalance=Math.max(0,r.profitReady);
  const profitPotential=Math.max(0,r.profitPotential);
  const profitPaid=Math.min(profitBalance,profitSharingPaidTotal(m));
  const profitOutstandingReady=Math.max(0,profitBalance-profitPaid);
  const founders=foundersFor(m).map(f=>({...f,teach:founderTeachingFee(f.tutorId,m),profitShare:profitBalance*f.profitPct/100}));
  const founderTeachTotal=founders.reduce((a,f)=>a+f.teach,0);
  const currentMonthTeaching=r.teach;
  const currentMonthMgmt=r.mgmt;

  // Pembayaran Teaching Fee ditautkan ke penerima. Data legacy tanpa penerima tetap dialokasikan
  // proporsional agar histori lama tidak rusak.
  const teachingPaid=Math.min(currentMonthTeaching,teachingPaidTotal(m));
  const teachingPaidRatio=currentMonthTeaching>0?Math.min(1,teachingPaid/currentMonthTeaching):0;
  founders.forEach(f=>{f.teachPaid=Math.min(f.teach,teachingPaidByTeacher(m,f.tutorId));});
  const founderTeachingPaid=founders.reduce((a,f)=>a+f.teachPaid,0);
  const regularRows=teachingCalc(m).rows.filter(x=>!isFounder(x.id,m));
  const regularTeacherTotal=regularRows.reduce((a,x)=>a+x.fee,0);
  const regularTeacherPaid=regularRows.reduce((a,x)=>a+Math.min(x.fee,teachingPaidByTeacher(m,x.id)),0);
  const founderTeachingOutstanding=Math.max(0,founderTeachTotal-founderTeachingPaid);
  const regularTeacherDue=Math.max(0,regularTeacherTotal-regularTeacherPaid);

  const founderPotential=founderTeachTotal+currentMonthMgmt+profitPotential;
  const mgmtOutstandingReady=Math.max(0,r.mgmtReady-mgmtPaid);
  const founderEligible=founderTeachingOutstanding+mgmtOutstandingReady+profitOutstandingReady;
  const founderOutstandingPotential=Math.max(0,founderPotential-founderTeachingPaid-mgmtPaid-profitPaid);

  const unfulfilledProductFunds=protectedUnfulfilledProductFunds();
  const protectedFunds=Math.max(0,businessBalance)+Math.max(0,unfulfilledProductFunds);
  const distributableCash=Math.max(0,cash-regularTeacherDue-protectedFunds);

  // Waterfall payout founder: Teaching Fee tersisa -> Management Fee tersisa -> Profit Sharing tersisa.
  const founderTeachingFundedTotal=founderTeachTotal*tf.fundingRatio;
  const founderTeachingFundedOutstanding=Math.max(0,founderTeachingFundedTotal-founderTeachingPaid);
  const safeFounderTeachingCalculated=Math.min(founderTeachingFundedOutstanding,distributableCash);
  const safeFounderTeaching=isPaymentWindowReached(m,env.today())?safeFounderTeachingCalculated:0;
  // Sebelum tanggal 28, hak Teaching Fee tetap dicadangkan agar Management Fee tidak memakai ruang kasnya.
  const teachingReserveForWindow=Math.max(0,safeFounderTeachingCalculated-safeFounderTeaching);
  const afterTeaching=Math.max(0,distributableCash-safeFounderTeaching-teachingReserveForWindow);
  const safeMgmt=Math.min(mgmtOutstandingReady,afterTeaching);
  const afterMgmt=Math.max(0,afterTeaching-safeMgmt);
  const safeProfit=Math.min(profitOutstandingReady,afterMgmt);
  const safeFounderTotal=safeFounderTeaching+safeMgmt+safeProfit;
  const founderPending=Math.max(0,founderOutstandingPotential-safeFounderTotal);

  // Kewajiban yang belum dibayar (untuk panel dampak kas & Safety Floor — peringatan, bukan pemblokir).
  const obligations=regularTeacherDue+founderTeachingOutstanding+mgmtOutstandingReady+profitOutstandingReady+Math.max(0,unfulfilledProductFunds);
  const floor=safetyFloorInfo(cash);
  const pendingApproval=(ST.expenses||[]).filter(e=>!e.void&&e.approval&&e.approval.status==='pending').reduce((a,e)=>a+Number(e.amount||0),0);
  return {m,opening,income,sppCashAll,operationalCarryover,cashIn,expenses,cash,businessBalance,assetSpent,obligations,floor,pendingApproval,cashAfterObligations:cash-obligations,opexAlloc,growthAlloc,mgmtAlloc,opexSpent,growthSpent,mgmtPaid,otherSpent,opexBalance,growthBalance,mgmtBalance,profitBalance,profitPotential,profitPaid,profitOutstandingReady,founders,founderTeachTotal,teachingPaid,teachingPaidRatio,founderTeachingPaid,regularTeacherPaid,founderTeachingOutstanding,founderPotential,founderOutstandingPotential,founderEligible,regularTeacherDue,mgmtOutstandingReady,unfulfilledProductFunds,protectedFunds,distributableCash,safeFounderTeaching,safeMgmt,safeProfit,safeFounderTotal,founderPending,teachingFunding:tf,waterfall:wf};
}

function reportData(mOverride,cutoffMonth=null){
  const m=mOverride||env.defaultMonth();
  const periodVisible=!cutoffMonth || m<=cutoffMonth;
  const wf=sppCashWaterfall(m,cutoffMonth);
  const sppIncome=periodVisible?wf.sppDue:0;
  const sppCollected=periodVisible?wf.sppCollected:0;
  const regCalc=periodVisible?productMarginCalc(m,'Pendaftaran','Paket Pendaftaran (Kaos & Modul)',cutoffMonth):{income:0,matured:0,cost:0,margin:0,ready:0,held:0};
  const modCalc=periodVisible?productMarginCalc(m,'Modul','Cetak Modul',cutoffMonth):{income:0,matured:0,cost:0,margin:0,ready:0,held:0};
  const registrationIncome=regCalc.income;
  const registrationMatured=regCalc.matured;
  const moduleIncome=modCalc.income;
  const moduleMatured=modCalc.matured;
  const income=sppIncome+registrationIncome+moduleIncome;
  const maturedIncome=sppCollected+registrationMatured+moduleMatured;
  const cashIn=monthCashIn(m);
  const otherIncome=monthOperationalCarryover(m);
  const teach=periodVisible?wf.teachingDue:0;
  const registrationCost=regCalc.cost;
  const moduleCost=modCalc.cost;
  const opex=periodCostTotal(m,OPEX_CATS);
  const growth=periodCostTotal(m,GROWTH_CATS);
  const asset=periodCostTotal(m,ASSET_CATS);
  const mgmtCalc=managementFeeCalc(m,cutoffMonth);
  const mgmt=mgmtCalc.total;
  const mgmtReady=mgmtCalc.readyTotal;
  const other=periodCostTotal(m,['Lainnya']);
  const expenseTotal=periodExpenseTotal(m);
  const businessExpenseTotal=periodBusinessExpenseTotal(m);

  // Laba potensial: seluruh hak pendapatan periode dikurangi seluruh kewajiban periode.
  const opexBudget=periodVisible?wf.opexTarget:0;
  const growthBudget=periodVisible?wf.growthTarget:0;
  const opexCharge=periodVisible?wf.opexNeed:0;
  const growthCharge=periodVisible?wf.growthNeed:0;
  const sppMarginPotential=sppIncome-teach-opexCharge-growthCharge-mgmt;
  const registrationMarginPotential=regCalc.margin;
  const moduleMarginPotential=modCalc.margin;
  // "Lainnya" & Aset/Investasi dibiayai dari Dana Usaha (kolam kas), tidak memotong profit periode.
  const profitPotential=sppMarginPotential+registrationMarginPotential+moduleMarginPotential;

  // Profit siap memakai waterfall kas: Teaching -> Operasional -> Growth -> Management -> Profit.
  // Talangan Teaching Fee dari Operasional harus pulih lebih dulu ketika SPP tunggakan masuk.
  const readyOpexBudget=wf.opexFunded;
  const readyGrowthBudget=wf.growthFunded;
  const readyOpexCharge=wf.opexFunded;
  const readyGrowthCharge=wf.growthFunded;
  const sppMarginReady=Math.min(Math.max(0,sppMarginPotential),Math.max(0,wf.profitCash));
  const registrationMarginReady=regCalc.ready;
  const moduleMarginReady=modCalc.ready;
  const readyProfitRaw=sppMarginReady+registrationMarginReady+moduleMarginReady;
  const profitReady=Math.min(Math.max(0,profitPotential),Math.max(0,readyProfitRaw));
  const profitHeld=Math.max(0,Math.max(0,profitPotential)-profitReady);
  return {m,asset,businessBudget:periodVisible?wf.businessTarget:0,businessActual:wf.businessActual,businessOver:wf.businessOver,teachingAdvance:wf.teachingAdvance,teachingAdvanceCash:wf.teachingAdvanceCash,income,maturedIncome,cashIn,sppIncome,sppCollected,registrationIncome,registrationMatured,moduleIncome,moduleMatured,otherIncome,teach,registrationCost,moduleCost,expenseTotal,businessExpenseTotal,opex,growth,opexBudget,growthBudget,opexCharge,growthCharge,readyOpexBudget,readyGrowthBudget,readyOpexCharge,readyGrowthCharge,mgmt,mgmtReady,mgmtCalc,other,sppMarginPotential,registrationMarginPotential,moduleMarginPotential,sppMarginReady,registrationMarginReady,moduleMarginReady,productMarginPotential:registrationMarginPotential+moduleMarginPotential,productMarginReady:registrationMarginReady+moduleMarginReady,profitPotential,profitReady,profitHeld,profit:profitPotential,waterfall:wf};
}



// Jejak talangan Teaching Fee per periode: berapa yang ditalangi saat closing periode itu, berapa yang
// sudah pulih karena SPP tunggakan masuk kemudian, dan sisa talangan yang masih terbuka.
function teachingAdvanceLedger(months){
  return (months||[]).map(p=>{
    const atClose=sppCashWaterfall(p,p), now=sppCashWaterfall(p);
    const advClose=atClose.teachingAdvance+atClose.teachingAdvanceCash, advNow=now.teachingAdvance+now.teachingAdvanceCash;
    const arrears=PAY().filter(x=>paymentType(x)==='SPP'&&x.month===p&&txMonth(x.date)>p);
    return {m:p,teachingDue:now.teachingDue,sppDue:now.sppDue,sppAtClose:atClose.sppCollected,sppNow:now.sppCollected,advanceAtClose:advClose,advanceOpen:advNow,recovered:Math.max(0,advClose-advNow),
      arrearsReceived:arrears.reduce((a,x)=>a+Number(x.amount||0),0),arrearsPayments:arrears.map(x=>({id:x.id,date:x.date,amount:Number(x.amount||0),studentId:x.studentId}))};
  }).filter(r=>r.teachingDue>0||r.advanceAtClose>0);
}

// Rincian hak setiap founder untuk satu bulan: Teaching Fee + Management Fee + Profit Sharing batch,
// berapa yang sudah dibayar, sisa, dan yang aman dibayar sekarang (mengikuti waterfall payout).
function founderBreakdown(m){
  const r=reportData(m), fs=financeStatus(m), c=closingProfitCalc(m), mg=managementFeeCalc(m);
  const rows=foundersFor(m).map(f=>{
    const pct=f.profitPct/100, mgr=mg.founders.find(x=>x.tutorId===f.tutorId)||{share:0,ready:0,paid:0};
    const teach=founderTeachingFee(f.tutorId,m), teachPaid=Math.min(teach,teachingPaidByTeacher(m,f.tutorId));
    const profitBatch=c.eligibleBeforeCurrentPayments*pct;
    return {id:f.tutorId,name:f.name,profitPct:f.profitPct,mgmtPct:f.mgmtPct,teach,teachPaid,teachOutstanding:Math.max(0,teach-teachPaid),
      mgmtShare:mgr.share,mgmtReady:mgr.ready,mgmtPaid:Math.min(mgr.ready,mgr.paid),mgmtOutstanding:Math.max(0,mgr.ready-mgr.paid),
      profitPotential:Math.max(0,r.profitPotential)*pct,profitReady:Math.max(0,r.profitReady)*pct,profitBatch,
      profitPaid:Math.min(profitBatch,profitPaidByFounder(m,f.tutorId)),profitSafe:c.safeProfit*pct,profitArrears:c.arrears*pct};
  });
  const sum=k=>rows.reduce((a,x)=>a+x[k],0);
  const teachRatio=sum('teachOutstanding')>0?Math.min(1,fs.safeFounderTeaching/sum('teachOutstanding')):0;
  const mgmtRatio=sum('mgmtOutstanding')>0?Math.min(1,fs.safeMgmt/sum('mgmtOutstanding')):0;
  rows.forEach(x=>{
    x.teachSafe=x.teachOutstanding*teachRatio; x.mgmtSafe=x.mgmtOutstanding*mgmtRatio;
    x.entitlement=x.teach+x.mgmtReady+x.profitBatch; x.paid=x.teachPaid+x.mgmtPaid+x.profitPaid;
    x.outstanding=Math.max(0,x.entitlement-x.paid); x.safe=x.teachSafe+x.mgmtSafe+x.profitSafe;
    x.potentialTotal=x.teach+x.mgmtShare+x.profitPotential;
  });
  const keys=['teach','teachPaid','teachOutstanding','teachSafe','mgmtShare','mgmtReady','mgmtPaid','mgmtOutstanding','mgmtSafe','profitPotential','profitReady','profitBatch','profitPaid','profitSafe','profitArrears','entitlement','paid','outstanding','safe','potentialTotal'];
  const total=Object.fromEntries(keys.map(k=>[k,sum(k)]));
  return {m,rows,total,report:r,status:fs,closing:c,mgmt:mg};
}

return {createFinanceCore,teachingAdvanceLedger,OPEX_CATS,GROWTH_CATS,ASSET_CATS,OTHER_BIZ_CATS,BUSINESS_CATS,expenseClass,ratesFor,safetyFloorInfo,monthOf,bookStartMonth,txMonth,monthEndDate,paymentWindowOpenDate,paymentWindowMainEndDate,paymentWindowPhase,paymentWindowStatusLabel,profitSharingOpenDate,previousMonthKey,isClosingReached,isPaymentWindowReached,studentBilledIn,activeStudents,paymentType,isOperationalCarryover,isProductIncome,paymentTypeLabel,monthCashIn,monthIncome,monthOperationalCarryover,incomeTypeTotal,fulfilledIncomeTypeTotal,sppPeriodIncome,periodSppDue,periodIncome,periodMaturedIncome,monthExpenses,expensePeriod,catTotal,periodCostTotal,productMarginCalc,periodExpenseTotal,periodBusinessExpenseTotal,foundersFor,founderOf,isFounder,expenseRecipientLabel,feeExpensePaid,unallocatedFeePaid,teachingPaidTotal,teachingPaidTotalExcluding,teachingPaidByTeacher,managementPaidByFounder,profitPaidByFounder,profitSharingPaidTotal,protectedUnfulfilledProductFunds,activeTeachers,teacherById,teacherName,teacherStudentCount,teachingCalc,sppCashWaterfall,managementFeeCalc,founderTeachingFee,statusForStudent,teachingFundingCalc,closingOriginPeriods,profitPaidThroughMonth,closingProfitCalc,financeStatusBaseForClosing,financeStatus,reportData,founderBreakdown};
}
if (typeof module !== "undefined") module.exports = { createFinanceCore };


/* ===== course.js ===== */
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
function defaultDB(){
  return {
    version: 1,
    settings: {
      nama: "HD Junior",
      alamat: "Sukabumi, Jawa Barat",
      telepon: ""
    },
    levels: [],
    jenisKelas: [],
    // Dua founder bawaan (ID tetap dipakai modul Management Fee & Profit Sharing).
    tutor: [
      {id:"teacher_hanny", nama:"Ms Hanny", spesialisasi:"Founder", hp:"", status:"Aktif", jenis:"founder", feeSiswa:65000},
      {id:"teacher_dhea",  nama:"Ms Dhea",  spesialisasi:"Founder", hp:"", status:"Aktif", jenis:"founder", feeSiswa:65000}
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
const ARRAY_KEYS = ["levels","jenisKelas","tutor","kelas","siswa","presensi","nilai","tugas","pengumuman","materi","pendaftar","konfirmasi","pengumpulan"];
// Lengkapi field yang hilang (backup lama / versi lama) agar aplikasi tidak error.
function normalizeDB(d){
  const base = defaultDB();
  d = (d && typeof d==="object") ? d : {};
  const out = {...base, ...d};
  out.settings = {...base.settings, ...(d.settings||{})};
  delete out.settings.pins;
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
  out.notif = {enabled:false, jatuhTempo:10, ingatSebelum:3, ingatSesudah:3, ringkasanMingguan:true, notifAlpa:true, kanal:["wa","email"], ...(d.notif||{})};
  out.privacy = {retensiBulan:24, versiPersetujuan:"1.0", ...(d.privacy||{})};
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

// ---------- PENYIMPANAN ----------
// Data disimpan di server (PostgreSQL). persist() menjadwalkan sinkronisasi perubahan
// ke server — lihat api.js (syncNow). Tidak ada lagi data yang disimpan di browser.
function persist(){ if(typeof scheduleSync==="function") scheduleSync(); }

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
      found = {id:t.id||uid("T"), nama:t.name||"Pengajar", spesialisasi:t.note||"", hp:"", status:t.active===false?"Nonaktif":"Aktif",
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
  // Nama grup lama ditulis bebas ("Sabtu MInggu", "sabtu minggu"): dirapikan, diberi nama tutor
  // agar tidak ada dua kelas bernama sama, dan hari pertemuan dibaca dari namanya.
  const HARI = ["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Minggu"];
  const rapikan = t => String(t||"").trim().replace(/\s+/g," ").split(" ").map(w=>/^\(?[A-Z]{2,4}\)?$/.test(w)?w:w.charAt(0).toUpperCase()+w.slice(1).toLowerCase()).join(" ");
  const kelasFor = (className, tutorId) => {
    const dasar = rapikan(className) || "Grup";
    const tNama = getTutorIn(db,tutorId)?.nama || "";
    const nama = tNama ? `${dasar} · ${tNama}` : dasar;
    let k = db.kelas.find(x=>norm(x.nama)===norm(nama) && (x.tutorId||"")===(tutorId||""))
         || db.kelas.find(x=>norm(x.nama)===norm(dasar) && (x.tutorId||"")===(tutorId||""));
    if(!k){
      if(!db.levels.length) db.levels.push("Umum");
      const hari = HARI.filter(h=>new RegExp("\\b"+h+"\\b","i").test(dasar));
      k = {id:uid("K"), nama, jenis:/\(HS\)/i.test(dasar)?"HS":"", level:db.levels[0], tutorId:tutorId||"", hari, jam:"", lokasi:"", kapasitas:15};
      if(k.jenis && !db.jenisKelas.includes(k.jenis)) db.jenisKelas.push(k.jenis);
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
               status:st.active===false?(/cuti/i.test(st.note||"")?"Cuti":"Berhenti"):"Aktif", spp:Number(st.fee)||0, tglDaftar:"", mulaiSpp:"", berhentiSpp:"",
               catatan:st.note||""};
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
let DB = null;      // diisi dari server setelah login (lihat api.js)
let SESSION = null; // {role, refId, nama}
let currentPage = "dashboard";
let editingId = null;

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const rupiah = n => "Rp " + Number(n||0).toLocaleString("id-ID");
const fmtDate = d => { if(!d) return "—"; const x=new Date(d+"T00:00:00"); return x.toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"}); };
const uid = p => p + Date.now().toString(36).slice(-4).toUpperCase() + Math.random().toString(36).slice(2,6).toUpperCase();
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
// Nomor WA → format 62 (0812… / +62812… / 812… menjadi 62812…).
function normWa(v){ let d=String(v||"").replace(/\D/g,""); if(!d) return ""; if(d.startsWith("0")) d="62"+d.slice(1); else if(d.startsWith("8")) d="62"+d; return d; }
const waValid = v => !v || /^62\d{8,13}$/.test(normWa(v));
const waUrl = (hp,txt) => "https://wa.me/"+normWa(hp)+"?text="+encodeURIComponent(txt||"");
// Tandai kolom yang salah, fokuskan, dan tampilkan pesannya.
function fieldError(id, msg){
  const el=$(id);
  if(el){ el.classList.add("err"); el.focus(); el.addEventListener("input",()=>el.classList.remove("err"),{once:true});
    const f=el.closest(".field"); if(f){ f.querySelector(".err-msg")?.remove(); f.insertAdjacentHTML("beforeend",`<small class="err-msg">${esc(msg)}</small>`); } }
  toast(msg); return false;
}

function toast(msg){ persist(); const t=$("toast"); clearTimeout(toast._t); t.textContent=msg; t.classList.add("show"); toast._t=setTimeout(()=>t.classList.remove("show"),Math.min(9000,2600+String(msg).length*45)); }
function openModal(html){ $("modalBox").innerHTML=html; $("modalBg").classList.add("open"); }
function closeModal(){ $("modalBg").classList.remove("open"); document.body.classList.remove("print-modal"); editingId=null; }
// Cetak hanya isi modal (rapor, kwitansi, sertifikat, slip), bukan seluruh halaman.
function printModal(){ document.body.classList.add("print-modal"); window.print(); }
window.addEventListener("afterprint",()=>document.body.classList.remove("print-modal"));
window.addEventListener("beforeunload",e=>{ if(typeof hasUnsyncedChanges==="function" && hasUnsyncedChanges()){ syncNow(); e.preventDefault(); e.returnValue=""; } });
$("modalBg").addEventListener("click",e=>{ if(e.target.id==="modalBg") closeModal(); });

function attendPct(siswaId){
  let tot=0, hadir=0;
  DB.presensi.forEach(p=>{ if(p.records[siswaId]!==undefined){ tot++; if(p.records[siswaId]==="H") hadir++; } });
  return tot ? Math.round(hadir/tot*100) : null;
}

// ---------- PERAN ----------
// Login, setup admin, reset password: lihat api.js.
const ROLES = [
  {key:"manajemen", nm:"Manajemen", ic:"🏛️", ds:"Admin & pimpinan"},
  {key:"tutor", nm:"Tutor", ic:"👨‍🏫", ds:"Pengajar"},
  {key:"siswa", nm:"Siswa", ic:"🎒", ds:"Peserta kursus"},
  {key:"ortu", nm:"Orang Tua", ic:"👪", ds:"Wali siswa"}
];

// ---------- NAVIGATION ----------
// Menu Manajemen: akademik (Course) + keuangan (Finance) dalam satu aplikasi.
const MENUS = {
  // perm: hak akses yang dibutuhkan (lihat server/src/perms.js). Tanpa perm = semua staf manajemen.
  manajemen: [
    {id:"dashboard", nm:"Dashboard", ic:"📊"},
    {id:"asisten", nm:"Asisten AI", ic:"✨", perm:"aiAssistant"},
    {id:"siswa", nm:"Data Siswa", ic:"🎒", perm:"academic"},
    {id:"tutor", nm:"Data Tutor", ic:"👨‍🏫", perm:"academic"},
    {id:"kelas", nm:"Kelas & Jadwal", ic:"🗓️", perm:"academic"},
    {id:"sesi", nm:"Jadwal Sesi", ic:"📅", perm:"academic"},
    {id:"presensi", nm:"Presensi", ic:"✅", perm:"academic"},
    {id:"nilai", nm:"Buku Nilai", ic:"📝", perm:"academic"},
    {id:"psb", nm:"Pendaftaran (PSB)", ic:"🪪", perm:"academic"},
    {id:"pengumuman", nm:"Pengumuman", ic:"📣", perm:"academic"},
    {id:"laporan", nm:"Laporan Akademik", ic:"📈", perm:"academic"},
    {sep:"Keuangan", perm:"billing"},
    {id:"tagihan", nm:"Tagihan SPP", ic:"💳", perm:"billing"},
    {id:"konfirmasi", nm:"Konfirmasi Bayar", ic:"📤", perm:"confirmPay"},
    {id:"fin_dashboard", nm:"Dashboard Keuangan", ic:"💰", fin:"dashboard", perm:"finance"},
    {id:"pemasukan", nm:"Pemasukan", ic:"⬇️", fin:"payments", perm:"finance"},
    {id:"pengeluaran", nm:"Pengeluaran", ic:"⬆️", fin:"expenses", perm:"finance"},
    {id:"fee", nm:"Fee Mengajar", ic:"🧾", fin:"teaching", perm:"finance"},
    {id:"profit", nm:"Profit Sharing", ic:"🤝", fin:"profit", perm:"finance"},
    {id:"lapkeu", nm:"Laporan Keuangan", ic:"🗂️", fin:"reports", perm:"finance"},
    {id:"tutupbuku", nm:"Tutup Buku & Persetujuan", ic:"🔒", perm:"finance"},
    {id:"setkeu", nm:"Pengaturan Keuangan", ic:"🧮", fin:"settings", perm:"finance"},
    {sep:"Sistem"},
    {id:"notifikasi", nm:"Notifikasi Otomatis", ic:"🔔", perm:"notify"},
    {id:"akun", nm:"Akun Pengguna", ic:"👥", perm:"accounts"},
    {id:"audit", nm:"Jejak Aktivitas", ic:"📜", perm:"audit"},
    {id:"sistem", nm:"Kesehatan Sistem", ic:"🩺", perm:"system"},
    {id:"integrasi", nm:"Integrasi n8n", ic:"🔗", perm:"system"},
    {id:"privasi", nm:"Privasi Data", ic:"🔐", perm:"privacy"},
    {id:"pengaturan", nm:"Pengaturan & Backup", ic:"⚙️", perm:"academic"},
    {id:"akunsaya", nm:"Akun Saya", ic:"🔑"}
  ],
  tutor: [
    {id:"dashboard", nm:"Dashboard", ic:"📊"},
    {id:"sesi", nm:"Jadwal Sesi", ic:"📅"},
    {id:"presensi", nm:"Presensi", ic:"✅"},
    {id:"nilai", nm:"Buku Nilai", ic:"📝"},
    {id:"tugas", nm:"Tugas", ic:"📋"},
    {id:"materi", nm:"Materi / LMS", ic:"📚"},
    {id:"honor", nm:"Fee Saya", ic:"🧾"},
    {id:"pengumuman", nm:"Pengumuman", ic:"📣"},
    {id:"akunsaya", nm:"Akun Saya", ic:"🔑"}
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
    {id:"konfirmasi", nm:"Kirim Bukti Bayar", ic:"📤"},
    {id:"pengumuman", nm:"Pengumuman", ic:"📣"},
    {id:"privasi", nm:"Data Pribadi", ic:"🔐"}
  ]
};
// Menu yang boleh dilihat pengguna ini (pemisah ikut tampil bila ada menu di bawahnya).
function visibleMenu(){
  const all = MENUS[SESSION.role].filter(m=>!m.perm || canDo(m.perm));
  return all.filter((m,i)=>!m.sep || (all[i+1] && !all[i+1].sep));
}
const menuItems = () => visibleMenu().filter(m=>!m.sep);
function buildNav(){
  const items = visibleMenu();
  $("navMenu").innerHTML = items.map(m=> m.sep
    ? `<div class="nav-sep">${esc(m.sep)}</div>`
    : `<button class="nav-item" data-p="${m.id}" data-on-click="go('${m.id}')"><span class="ic">${m.ic}</span>${m.nm}</button>`).join("");
  const flat = menuItems();
  $("mobNav").innerHTML = flat.slice(0,4).map(m=>`<button data-p="${m.id}" data-on-click="go('${m.id}')"><span class="ic">${m.ic}</span>${m.nm.replace(/^Data /,"").split(" ")[0]}</button>`).join("")
    + (flat.length>4 ? `<button data-on-click="mobMore()"><span class="ic">☰</span>Lainnya</button>` : (flat[4]?`<button data-p="${flat[4].id}" data-on-click="go('${flat[4].id}')"><span class="ic">${flat[4].ic}</span>${flat[4].nm.split(" ")[0]}</button>`:""));
}
function mobMore(){
  const items = visibleMenu();
  const firstIds = menuItems().slice(0,4).map(m=>m.id);
  openModal(`<h3>Menu Lainnya</h3>` + items.filter(m=>m.sep || !firstIds.includes(m.id)).map(m=> m.sep
    ? `<div class="nav-sep" style="color:var(--muted);padding:8px 2px 6px">${esc(m.sep)}</div>`
    : `<button class="btn btn-light btn-block" style="margin-bottom:8px;justify-content:flex-start" data-on-click="closeModal();go('${m.id}')">${m.ic} ${m.nm}</button>`).join(""));
}
function go(page){
  if(!SESSION) return;
  currentPage = page;
  payDateFilter = "";
  document.querySelectorAll("[data-p]").forEach(b=>b.classList.toggle("active", b.dataset.p===page));
  let meta = menuItems().find(m=>m.id===page);
  if(!meta && page!=="dashboard"){ page="dashboard"; currentPage=page; meta=menuItems().find(m=>m.id===page); }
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
    if(["payments","expenses","reports","dashboard"].includes(meta.fin)) setActions(`<button class="btn btn-light" data-on-click="eksporKas()">📥 Ekspor Buku Kas (Excel)</button>`);
    renderAll();
  } else {
    finRoot.style.display = "none";
    $("pageContent").style.display = "";
    const fn = PAGES[SESSION.role + "_" + page];
    if (fn) fn(); else $("pageContent").innerHTML = '<div class="empty">Halaman tidak ditemukan.</div>';
    if (page==="dashboard" && fn) $("pageContent").insertAdjacentHTML("afterbegin", welcomeHero());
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
// Sambutan hangat di atas dashboard (desain v2.2).
function welcomeHero(){
  const now = new Date(Date.now() + (7*60 + new Date().getTimezoneOffset())*60000);
  const h = now.getHours();
  const salam = h<11?"Selamat pagi":h<15?"Selamat siang":h<18?"Selamat sore":"Selamat malam";
  const nama = (typeof ME!=="undefined" && ME && ME.name) ? ME.name.split(" ")[0] : "";
  const pesan = {
    manajemen:"Mari periksa capaian belajar, sapa para tutor, dan pastikan pencatatan kas tetap rapi hari ini.",
    tutor:"Semua kelas siap berjalan. Jangan lupa isi presensi dan nilai setelah sesi selesai ya!",
    siswa:"Ayo lihat jadwal, tugas, dan nilai terbarumu. Terus semangat belajar!",
    ortu:"Pantau kehadiran, nilai, dan pembayaran SPP putra-putri Anda di sini."
  }[SESSION.role] || "";
  return `<section class="hero"><span class="tag">🌻 ${esc(DB.settings?.nama||"HD Junior")}</span>
    <h1>${salam}${nama?", "+esc(nama):""}! ☀️</h1><p>${pesan}</p></section>`;
}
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

// ---------- PAGES ----------
const PAGES = {};

/* ========== MANAJEMEN ========== */
// Tautan "lihat" di kartu ringkasan dashboard → langsung ke rincian datanya.
// Hanya tampil bila pengguna punya akses ke halaman tujuan.
function lihatLink(page, js){ return menuItems().some(m=>m.id===page) ? ` · <a href="#" class="stat-link" data-on-click="${js||"go('"+page+"')"};return false">lihat</a>` : ""; }
function lihatSiswaAktif(){ go('siswa'); if($("stSiswa")){ $("stSiswa").value="Aktif"; filterSiswa(); } }
function lihatKasMasuk(){ go('pemasukan'); payDateFilter = bulanIni; renderPayments(); }
function lihatSppBelum(){ tagihanBulan = bulanIni; tagihanFilter = "Belum"; go('tagihan'); }

PAGES.manajemen_dashboard = () => {
  setDesc("Ringkasan operasional " + DB.settings.nama);
  syncFinance();
  const aktif = DB.siswa.filter(s=>s.status==="Aktif").length;
  // Angka keuangan diambil dari buku kas modul Keuangan (satu sumber data).
  const ditagih = activeStudents(bulanIni);
  const belumList = ditagih.filter(st=>!statusForStudent(st,bulanIni).isPaid);
  const kasMasuk = monthCashIn(bulanIni);
  const nTrx = state.payments.filter(p=>!p.void && txMonth(p.date)===bulanIni).length;
  const tanpaKelas = DB.siswa.filter(s=>s.status==="Aktif" && !getKelas(s.kelasId)?.tutorId).length;
  const kToday = kelasHariIni();
  $("pageContent").innerHTML = `
    ${!DB.siswa.length ? `<div class="card" style="border-left:4px solid var(--blue)"><b>👋 Selamat datang! Langkah awal:</b>
      <ol style="font-size:13px;color:var(--muted);margin:6px 0 0 18px;line-height:1.8">
        <li>Punya data dari aplikasi lama (HD Junior Finance / Course)? Buka <a href="#" data-on-click="go('pengaturan');return false">Pengaturan & Backup</a> → <b>Gabungkan Data dari Aplikasi Lama</b>.</li>
        <li>Buat level & kelas di <a href="#" data-on-click="go('kelas');return false">Kelas & Jadwal</a>, lalu tambah siswa.</li>
        <li>Buat akun login tutor (email) di <a href="#" data-on-click="go('akun');return false">Akun Pengguna</a>.</li>
      </ol></div>` : ""}
    ${tugasMenunggu()}
    ${tanpaKelas ? `<div class="card" style="border-left:4px solid var(--warn)"><b>⚠️ ${tanpaKelas} siswa aktif belum punya kelas/tutor.</b><p style="font-size:13px;color:var(--muted);margin-top:4px">Fee mengajar dihitung dari tutor kelas siswa. Tempatkan siswa ke kelas yang punya tutor agar fee mengajar akurat. <button class="btn btn-sm btn-light" data-on-click="go('siswa')">Buka Data Siswa</button></p></div>` : ""}
    <div class="stat-grid">
      <div class="stat gold"><div class="lb">Siswa Aktif</div><div class="vl">${aktif}</div><div class="sub">dari ${DB.siswa.length} total terdaftar${lihatLink("siswa","lihatSiswaAktif()")}</div></div>
      <div class="stat blue"><div class="lb">Kelas Berjalan</div><div class="vl">${DB.kelas.length}</div><div class="sub">${DB.tutor.filter(t=>t.status==="Aktif").length} tutor aktif${lihatLink("kelas")}</div></div>
      <div class="stat green"><div class="lb">Kas Masuk Bulan Ini</div><div class="vl" style="font-size:20px">${rupiah(kasMasuk)}</div><div class="sub">${nTrx} transaksi pemasukan${lihatLink("pemasukan","rincianKasMasuk(bulanIni)")}</div></div>
      <div class="stat red"><div class="lb">SPP Belum Lunas</div><div class="vl">${belumList.length}</div><div class="sub">dari ${ditagih.length} siswa · ${bulanIni}${lihatLink("tagihan","lihatSppBelum()")}</div></div>
    </div>
    <div class="grid2">
      <div class="card"><h3>🗓️ Kelas Hari Ini (${namaHari})</h3>${jadwalTable(kToday)}</div>
      <div class="card"><h3>📣 Pengumuman Terbaru <button class="btn btn-sm btn-light" data-on-click="go('pengumuman')">Kelola</button></h3>${annList()}</div>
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
  setActions(`<button class="btn btn-light" data-on-click="eksporSiswa()">📥 Ekspor Excel</button> <button class="btn btn-light" data-on-click="go('kelas')">🎓 Kelola Level</button> <button class="btn btn-gold" data-on-click="formSiswa()">+ Tambah Siswa</button>`);
  $("pageContent").innerHTML = `
    <div class="card">
      <div class="search-row">
        <input id="qSiswa" placeholder="🔍 Cari nama / NIS / kelas..." data-on-input="filterSiswa()">
        <select id="lvlSiswa" data-on-change="filterSiswa()"><option value="">Semua Level</option>${DB.levels.map(l=>`<option>${esc(l)}</option>`).join("")}</select>
        <select id="stSiswa" data-on-change="filterSiswa()"><option value="">Semua Status</option>${["Aktif","Cuti","Lulus","Berhenti"].map(x=>`<option>${x}</option>`).join("")}</select>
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
        <td style="font-size:12px;white-space:nowrap">${pinBadge(s)}<br><button class="btn btn-sm btn-light" style="margin-top:4px" data-on-click="resetPinSiswa('${s.id}')">🔑 Buat/Reset PIN</button></td>
        <td>${rupiah(s.spp)}${s.mulaiSpp?`<br><small style="color:var(--muted)">mulai ${esc(s.mulaiSpp)}</small>`:""}</td>
        <td><span class="pill ${s.status==="Aktif"?"ok":"warn"}">${esc(s.status)}</span>${s.status!=="Aktif"&&s.berhentiSpp?`<br><small style="color:var(--muted)">stop ${esc(s.berhentiSpp)}</small>`:""}</td>
        <td style="white-space:nowrap"><button class="btn btn-sm btn-light" data-on-click="formSiswa('${s.id}')">Edit</button> <button class="btn btn-sm btn-light" title="Riwayat perubahan" data-on-click="riwayat('siswa','${s.id}','${esc(s.nama).replace(/'/g,"")}')">🕘</button> <button class="btn btn-sm btn-danger" data-on-click="delItem('siswa','${s.id}')">Hapus</button></td>
      </tr>`;}).join("") || '<tr><td colspan="8"><div class="empty">Tidak ada data cocok.</div></td></tr>';
  $("siswaCount").textContent = `${list.length} dari ${DB.siswa.length} siswa · ${DB.siswa.filter(s=>s.status==="Aktif").length} aktif`;
}
function formSiswa(id){
  if(!DB.levels.length){ toast("Buat level dulu: menu Kelas & Jadwal → Kelola Level."); return; }
  editingId = id||null;
  const s = id ? getSiswa(id) : {nis:"", nama:"", level:DB.levels[0], kelasId:"", ortu:"", hp:"", status:"Aktif", spp:DB.fin.settings.spp, diskon:0, tglDaftar:iso(today), tglMasuk:iso(today), mulaiSpp:bulanIni, berhentiSpp:"", emailOrtu:""};
  openModal(`<h3>${id?"Edit":"Tambah"} Siswa</h3>
    <div class="row">
      <div class="field"><label>NIS</label><input id="f_nis" value="${esc(s.nis)}" placeholder="Kosongkan = dibuat otomatis" autocapitalize="characters"></div>
      <div class="field"><label>Status</label><select id="f_status" data-on-change="statusSiswaBerubah(this.value)">${["Aktif","Cuti","Lulus","Berhenti"].map(x=>`<option ${x===s.status?"selected":""}>${x}</option>`).join("")}</select></div>
    </div>
    <div class="field"><label class="req">Nama Lengkap</label><input id="f_nama" value="${esc(s.nama)}"></div>
    <div class="row">
      <div class="field"><label>Jenis Kelamin</label><select id="f_jk"><option value="">—</option><option value="L" ${s.jk==="L"?"selected":""}>Laki-laki</option><option value="P" ${s.jk==="P"?"selected":""}>Perempuan</option></select></div>
      <div class="field"><label>Tanggal Lahir</label><input id="f_lahir" type="date" value="${esc(s.tglLahir||"")}"></div>
    </div>
    <div class="row">
      <div class="field"><label>Sekolah Asal</label><input id="f_sekolah" value="${esc(s.sekolah||"")}" placeholder="mis. SDN 1 Sukabumi"></div>
      <div class="field"><label>Tanggal Masuk</label><input id="f_masuk" type="date" value="${esc(s.tglMasuk||s.tglDaftar||"")}"></div>
    </div>
    <div class="field"><label>Alamat</label><input id="f_alamat" value="${esc(s.alamat||"")}"></div>
    <div class="row">
      <div class="field"><label>Level</label><select id="f_level">${DB.levels.map(l=>`<option ${l===s.level?"selected":""}>${esc(l)}</option>`).join("")}</select></div>
      <div class="field"><label>Kelas (menentukan tutor & fee mengajar)</label><select id="f_kelas"><option value="">— belum ditempatkan —</option>${DB.kelas.map(k=>`<option value="${k.id}" ${k.id===s.kelasId?"selected":""}>${esc(k.nama)}${getTutor(k.tutorId)?" · "+esc(getTutor(k.tutorId).nama):""}</option>`).join("")}</select></div>
    </div>
    <div class="row">
      <div class="field"><label>Nama Orang Tua/Wali</label><input id="f_ortu" value="${esc(s.ortu)}"></div>
      <div class="field"><label>No. WhatsApp Orang Tua</label><input id="f_hp" type="tel" inputmode="tel" value="${esc(s.hp)}" placeholder="0812xxxxxxxx"></div>
    </div>
    <div class="row">
      <div class="field"><label class="req">SPP per Bulan (Rp)</label><input id="f_spp" type="number" min="0" value="${Number(s.spp)||0}"></div>
      <div class="field"><label>Diskon SPP per Bulan (Rp)</label><input id="f_diskon" type="number" min="0" value="${Number(s.diskon)||0}"></div>
    </div>
    <div class="row">
      <div class="field"><label>Keterangan Diskon</label><input id="f_ketdiskon" value="${esc(s.ketDiskon||"")}" placeholder="mis. saudara kandung, beasiswa"></div>
      <div class="field"><label>Mulai ditagih SPP (bulan)</label><input id="f_mulai" type="month" value="${esc(s.mulaiSpp||"")}"></div>
    </div>
    <div class="field" id="f_stopWrap" style="display:${["Lulus","Berhenti"].includes(s.status)?"block":"none"}"><label>Tidak ditagih lagi mulai bulan</label><input id="f_stop" type="month" value="${esc(s.berhentiSpp||bulanIni)}">
      <small style="color:var(--muted)">Bulan sebelum ini tetap dihitung di laporan keuangan, jadi laporan bulan lalu tidak berubah.</small></div>
    <div id="f_cutiWrap" style="display:${s.status==="Cuti"?"block":"none"};background:#F6F2FF;border:2px solid #DDD6FE;border-radius:16px;padding:12px 14px;margin-bottom:14px">
      <div class="row">
        <div class="field"><label class="req">Cuti mulai bulan</label><input id="f_cutiDari" type="month" value="${esc(((s.cuti||[]).find(c=>!c.sampai)||{}).dari||bulanIni)}"></div>
        <div class="field"><label>Cuti sampai bulan (opsional)</label><input id="f_cutiSampai" type="month" value="${esc(((s.cuti||[]).find(c=>!c.sampai)||{}).sampai||((s.cuti||[]).find(c=>!c.sampai)||{}).rencanaSampai||"")}"></div>
      </div>
      <small style="color:#5B21B6">Selama bulan cuti <b>tidak ada tagihan SPP</b> dan siswa tidak dihitung di fee mengajar. Kosongkan "sampai" bila belum tahu; saat status dikembalikan ke Aktif, cuti otomatis ditutup.</small>
      ${(s.cuti||[]).filter(c=>c.sampai).length?`<div style="font-size:12px;color:var(--muted);margin-top:6px">Riwayat cuti: ${(s.cuti||[]).filter(c=>c.sampai).map(c=>`${esc(monthLabelID(c.dari))} – ${esc(monthLabelID(c.sampai))}`).join(" · ")}</div>`:""}
    </div>
    <div class="field"><label>Email Orang Tua (opsional, untuk pengingat & info)</label><input id="f_emailortu" type="email" value="${esc(s.emailOrtu||"")}" placeholder="nama@gmail.com"></div>
    <div class="field" style="background:var(--sky);border-radius:10px;padding:10px"><label style="display:flex;gap:8px;align-items:flex-start;color:var(--ink);font-weight:500"><input type="checkbox" id="f_setuju" style="width:auto;margin-top:3px" ${s.persetujuan?"checked":""}> <span>Orang tua/wali sudah menyetujui <a href="#" data-on-click="bukaKebijakanPrivasi();return false">Kebijakan Privasi</a> (UU PDP)${s.persetujuan?` — tercatat ${fmtDate(s.persetujuan.tanggal)}`:""}</span></label></div>
    <p style="font-size:12px;color:var(--muted);margin:-6px 0 12px">Kosongkan "Mulai ditagih" bila siswa sudah ditagih sejak lama. PIN login siswa & orang tua dibuat lewat tombol <b>🔑 Buat/Reset PIN</b> di tabel siswa.</p>
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-primary" data-on-click="saveSiswa()">Simpan</button></div>`);
}
function nextNIS(){ return nextNISIn(DB); }
function statusSiswaBerubah(v){
  $("f_stopWrap").style.display = ["Lulus","Berhenti"].includes(v) ? "block" : "none";
  $("f_cutiWrap").style.display = v==="Cuti" ? "block" : "none";
}
function saveSiswa(){
  const d = {nis:$("f_nis").value.trim().toUpperCase(), nama:$("f_nama").value.trim(), level:$("f_level").value, kelasId:$("f_kelas").value, ortu:$("f_ortu").value.trim(), hp:normWa($("f_hp").value), status:$("f_status").value, spp:Number($("f_spp").value)||0, diskon:Number($("f_diskon").value)||0, ketDiskon:$("f_ketdiskon").value.trim(), mulaiSpp:$("f_mulai").value, emailOrtu:$("f_emailortu").value.trim(),
    jk:$("f_jk").value, tglLahir:$("f_lahir").value, sekolah:$("f_sekolah").value.trim(), tglMasuk:$("f_masuk").value, alamat:$("f_alamat").value.trim()};
  if(!d.nama) return fieldError("f_nama","Nama wajib diisi.");
  if(d.emailOrtu && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.emailOrtu)) return fieldError("f_emailortu","Email orang tua tidak valid.");
  if(d.hp && !waValid(d.hp)) return fieldError("f_hp","Nomor WhatsApp tidak valid. Contoh: 081234567890.");
  if(d.nis && DB.siswa.some(x=>x.id!==editingId && (x.nis||"").toUpperCase()===d.nis)) return fieldError("f_nis","NIS "+d.nis+" sudah dipakai siswa lain. Kosongkan agar dibuat otomatis.");
  if(d.spp<0) return fieldError("f_spp","SPP tidak boleh negatif.");
  if(d.diskon<0 || d.diskon>d.spp) return fieldError("f_diskon","Diskon harus antara 0 dan nominal SPP.");
  if(d.tglLahir && d.tglLahir>iso(today)) return fieldError("f_lahir","Tanggal lahir tidak boleh di masa depan.");
  // Kapasitas kelas: peringatkan sekali bila kelas sudah penuh.
  const k = getKelas(d.kelasId), lama = editingId ? getSiswa(editingId) : null;
  if(k && (!lama || lama.kelasId!==d.kelasId)){
    const isi = DB.siswa.filter(x=>x.kelasId===k.id && x.status==="Aktif").length;
    if(k.kapasitas && isi>=k.kapasitas && saveSiswa._warned!==k.id){ saveSiswa._warned=k.id; return fieldError("f_kelas",`Kelas ${k.nama} sudah penuh (${isi}/${k.kapasitas}). Tekan Simpan sekali lagi untuk tetap memasukkan.`); }
  }
  saveSiswa._warned = null;
  ["jk","tglLahir","sekolah","alamat","ketDiskon"].forEach(x=>{ if(!d[x]) delete d[x]; });
  if(!d.diskon) delete d.diskon;
  d.berhentiSpp = ["Lulus","Berhenti"].includes(d.status) ? ($("f_stop").value || bulanIni) : "";
  // Periode cuti: disimpan sebagai riwayat {dari, sampai} agar bulan cuti lama tetap tanpa tagihan.
  const cuti = JSON.parse(JSON.stringify((lama && lama.cuti) || []));
  const buka = cuti.find(c=>!c.sampai);
  if(d.status==="Cuti"){
    const dari=$("f_cutiDari").value, sampai=$("f_cutiSampai").value;
    if(!dari) return fieldError("f_cutiDari","Isi bulan mulai cuti.");
    if(sampai && sampai<dari) return fieldError("f_cutiSampai","Bulan akhir cuti tidak boleh sebelum bulan mulai.");
    if(buka){ buka.dari=dari; if(sampai) buka.rencanaSampai=sampai; else delete buka.rencanaSampai; }
    else cuti.push({dari, ...(sampai?{rencanaSampai:sampai}:{}), dicatat:iso(today)});
  } else if(buka){
    // Keluar dari cuti: tutup periode di bulan sebelum hari ini (atau rencana akhirnya bila lebih awal).
    const akhir = previousMonths(bulanIni,1);
    buka.sampai = buka.rencanaSampai && buka.rencanaSampai<akhir ? buka.rencanaSampai : (akhir<buka.dari ? buka.dari : akhir);
    delete buka.rencanaSampai;
  }
  if(cuti.length) d.cuti = cuti;
  const setuju = lama ? lama.persetujuan : null;
  d.persetujuan = $("f_setuju").checked ? (setuju || {tanggal:iso(today), versi:(DB.privacy||{}).versiPersetujuan||"1.0", dicatat:ME?.email||""}) : null;
  if(!d.persetujuan) delete d.persetujuan;
  if(editingId){ const o=getSiswa(editingId); ["jk","tglLahir","sekolah","alamat","ketDiskon","diskon","cuti"].forEach(x=>delete o[x]); Object.assign(o, d); toast("Data siswa diperbarui ✓"); }
  else {
    const nid=uid("S"); DB.siswa.push({id:nid, tglDaftar:iso(today), ...d}); toast("Siswa baru ditambahkan ✓");
    closeModal(); go("siswa");
    // Langsung tawarkan pembuatan PIN login setelah data (dan NIS dari server) tersimpan.
    syncNow().then(ok=>{ if(ok && getSiswa(nid)) resetPinSiswa(nid,true); });
    return;
  }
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
  if(why){ openModal(`<h3>Tidak bisa dihapus</h3><p style="color:var(--muted);font-size:13.5px">${esc(why)}</p><div class="modal-actions"><button class="btn btn-primary" data-on-click="closeModal()">Mengerti</button></div>`); return; }
  openModal(`<h3>Hapus Data?</h3><p style="color:var(--muted);font-size:13.5px">Data yang dihapus tidak dapat dikembalikan.</p>
  <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-danger" data-on-click="confirmDel('${type}','${id}')">Ya, Hapus</button></div>`);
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
  setActions(`<button class="btn btn-gold" data-on-click="formTutor()">+ Tambah Tutor</button>`);
  syncFinance();
  $("pageContent").innerHTML = `<div class="card"><div class="tbl-wrap"><table>
    <thead><tr><th>Nama</th><th>Jenis & Fee</th><th>Kelas Diampu</th><th>Kontak</th><th>Akun Login</th><th>Status</th><th></th></tr></thead><tbody>
    ${DB.tutor.map(t=>{
      const kls = DB.kelas.filter(k=>k.tutorId===t.id).map(k=>esc(k.nama)).join(", ")||"—";
      const nS = teacherStudentCount(t.id, bulanIni);
      return `<tr><td><div style="display:flex;gap:9px;align-items:center"><span class="avatar">${esc((t.nama||"T").replace(/^(Mr\.?|Ms\.?|Mrs\.?)\s*/i,"")[0]||"T")}</span><div><b>${esc(t.nama)}</b><br><small style="color:var(--muted)">${esc(t.spesialisasi||"")}</small></div></div></td>
      <td><span class="pill ${t.jenis==="founder"?"gold":"info"}">${t.jenis==="founder"?"Founder":"Guru Reguler"}</span><br><small>${rupiah(t.feeSiswa)}/siswa · ${nS} siswa</small></td>
      <td>${kls}</td>
      <td>${t.hp?`<a class="wa-link" href="${waUrl(t.hp,"")}" target="_blank" rel="noopener">💬 WhatsApp</a>`:'<small style="color:var(--muted)">—</small>'}</td>
      <td style="font-size:12px">${akunBadge(t)}</td>
      <td><span class="pill ${t.status==="Aktif"?"ok":"gray"}">${esc(t.status)}</span></td>
      <td style="white-space:nowrap"><button class="btn btn-sm btn-light" data-on-click="formTutor('${t.id}')">Edit</button> <button class="btn btn-sm btn-danger" data-on-click="delItem('tutor','${t.id}')">Hapus</button></td></tr>`;
    }).join("") || '<tr><td colspan="7"><div class="empty">Belum ada tutor.</div></td></tr>'}
  </tbody></table></div></div>`;
};
function formTutor(id){
  editingId=id||null;
  const t = id ? getTutor(id) : {nama:"", hp:"", spesialisasi:"", status:"Aktif", jenis:"regular", feeSiswa:DB.fin.settings.regularFee};
  openModal(`<h3>${id?"Edit":"Tambah"} Tutor</h3>
    <div class="field"><label class="req">Nama Lengkap</label><input id="f_nama" value="${esc(t.nama)}" placeholder="Mr./Ms. ..."></div>
    <div class="row">
      <div class="field"><label>Spesialisasi / Catatan</label><input id="f_spes" value="${esc(t.spesialisasi)}"></div>
      <div class="field"><label>No. WhatsApp</label><input id="f_hp" type="tel" inputmode="tel" value="${esc(t.hp)}" placeholder="0812xxxxxxxx"></div>
    </div>
    <div class="row">
      <div class="field"><label>Jenis Pengajar</label><select id="f_jenis" data-on-change="$('f_fee').value=this.value==='founder'?DB.fin.settings.founderFee:DB.fin.settings.regularFee"><option value="regular" ${t.jenis!=="founder"?"selected":""}>Guru Reguler</option><option value="founder" ${t.jenis==="founder"?"selected":""}>Founder</option></select></div>
      <div class="field"><label class="req">Fee per Siswa / Bulan (Rp)</label><input id="f_fee" type="number" min="0" value="${Number(t.feeSiswa)||0}"></div>
    </div>
    <div class="row">
      <div class="field"><label>Status</label><select id="f_status">${["Aktif","Nonaktif"].map(x=>`<option ${x===t.status?"selected":""}>${x}</option>`).join("")}</select></div>
      ${t._akun ? `<div class="field"><label>Email Login</label><input value="${esc(t._akun.email)}" disabled style="opacity:.7"></div>`
        : `<div class="field"><label>Email Login (opsional — kirim undangan)</label><input id="f_email" type="email" placeholder="tutor@gmail.com"></div>`}
    </div>
    <p style="font-size:12px;color:var(--muted);margin:-6px 0 12px">Fee mengajar bulanan = fee per siswa × jumlah siswa aktif di kelas yang diampu. Akun login tutor (email) dibuat di kolom <b>Akun Login</b> atau menu Akun Pengguna.</p>
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-primary" data-on-click="saveTutor()">Simpan</button></div>`);
}
function saveTutor(){
  const d={nama:$("f_nama").value.trim(), spesialisasi:$("f_spes").value.trim(), hp:normWa($("f_hp").value), status:$("f_status").value, jenis:$("f_jenis").value, feeSiswa:Number($("f_fee").value)||0};
  if(d.hp && !waValid(d.hp)) return fieldError("f_hp","Nomor WhatsApp tidak valid. Contoh: 081234567890.");
  if(!d.nama){ toast("Nama wajib diisi."); return; }
  if(DB.tutor.some(t=>t.id!==editingId && t.nama.trim().toLowerCase()===d.nama.toLowerCase())){ toast("Nama tutor tersebut sudah terdaftar."); return; }
  if(d.feeSiswa<=0){ toast("Fee per siswa harus lebih dari 0."); return; }
  const email = $("f_email") ? $("f_email").value.trim() : "";
  if(email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){ toast("Email tidak valid."); return; }
  let tid = editingId;
  if(editingId) Object.assign(getTutor(editingId), d); else { tid=uid("T"); DB.tutor.push({id:tid, ...d}); }
  closeModal(); toast("Data tutor disimpan ✓"); go("tutor");
  if(email) syncNow().then(()=>createAccount({email, name:d.nama, role:"tutor", tutorId:tid}));
}

// --- Kelas & Jadwal ---
PAGES.manajemen_kelas = () => {
  setDesc("Kelola kelas, jadwal, dan penempatan tutor");
  setActions(`<button class="btn btn-gold" data-on-click="formKelas()">+ Tambah Kelas</button>`);
  $("pageContent").innerHTML = `<div class="card"><div class="tbl-wrap"><table>
    <thead><tr><th>Kelas</th><th>Jenis</th><th>Level</th><th>Tutor</th><th>Jadwal</th><th>Lokasi</th><th>Siswa</th><th></th></tr></thead><tbody>
    ${DB.kelas.map(k=>{
      const n = DB.siswa.filter(s=>s.kelasId===k.id && s.status==="Aktif").length;
      return `<tr><td><b>${esc(k.nama)}</b></td><td>${jenisPill(k)}</td><td><span class="pill info">${esc(k.level)}</span></td>
      <td>${esc(getTutor(k.tutorId)?.nama||"—")}</td><td>${k.hari.join(", ")}<br><small style="color:var(--muted)">${esc(k.jam)}</small></td>
      <td>${esc(k.lokasi)}</td><td><b>${n}</b>/${k.kapasitas}</td>
      <td style="white-space:nowrap"><button class="btn btn-sm btn-light" data-on-click="formKelas('${k.id}')">Edit</button> <button class="btn btn-sm btn-danger" data-on-click="delItem('kelas','${k.id}')">Hapus</button></td></tr>`;
    }).join("")}
  </tbody></table></div></div>
  <div class="card"><h3>🎓 Kelola Level / Program <button class="btn btn-sm btn-gold" data-on-click="formLevel()">+ Tambah Level</button></h3>
    <div class="tbl-wrap"><table><thead><tr><th>Level / Program</th><th>Dipakai oleh</th><th></th></tr></thead><tbody>
    ${DB.levels.map((l,i)=>{
      const nK=DB.kelas.filter(k=>k.level===l).length, nS=DB.siswa.filter(s=>s.level===l).length, nP=DB.pendaftar.filter(p=>p.level===l).length;
      return `<tr><td><b>${esc(l)}</b></td><td style="font-size:12.5px;color:var(--muted)">${nK} kelas · ${nS} siswa · ${nP} pendaftar</td>
      <td style="white-space:nowrap"><button class="btn btn-sm btn-light" data-on-click="formLevel(${i})">Edit</button> <button class="btn btn-sm btn-danger" data-on-click="delLevel(${i})">Hapus</button></td></tr>`;
    }).join("")}
    </tbody></table></div>
  </div>
  <div class="card"><h3>🏷️ Kelola Jenis Kelas <button class="btn btn-sm btn-gold" data-on-click="formJenis()">+ Tambah Jenis</button></h3>
    ${DB.jenisKelas.length ? `<div class="tbl-wrap"><table><thead><tr><th>Jenis Kelas</th><th>Dipakai oleh</th><th></th></tr></thead><tbody>
    ${DB.jenisKelas.map((j,i)=>{
      const nK=DB.kelas.filter(k=>k.jenis===j).length;
      return `<tr><td><b>${esc(j)}</b></td><td style="font-size:12.5px;color:var(--muted)">${nK} kelas</td>
      <td style="white-space:nowrap"><button class="btn btn-sm btn-light" data-on-click="formJenis(${i})">Edit</button> <button class="btn btn-sm btn-danger" data-on-click="delJenis(${i})">Hapus</button></td></tr>`;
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
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-primary" data-on-click="saveJenis(${isEdit?i:""})">Simpan</button></div>`);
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
  <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-danger" data-on-click="hapusJenis(${i})">Ya, Hapus</button></div>`);
}
function formLevel(i){
  const isEdit = i!==undefined;
  openModal(`<h3>${isEdit?"Edit":"Tambah"} Level / Program</h3>
    <div class="field"><label>Nama Level / Program</label><input id="f_lvl" value="${isEdit?esc(DB.levels[i]):""}" placeholder="Contoh: Conversation Club"></div>
    ${isEdit?'<p style="font-size:12.5px;color:var(--muted);margin-bottom:10px">Perubahan nama otomatis diterapkan ke semua kelas, siswa, dan pendaftar yang memakai level ini.</p>':""}
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-primary" data-on-click="saveLevel(${isEdit?i:""})">Simpan</button></div>`);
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
  <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-danger" data-on-click="hapusLevel(${i})">Ya, Hapus</button></div>`);
}
function weekGrid(){
  const days=["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Minggu"];
  return `<div class="tbl-wrap"><table><thead><tr>${days.map(d=>`<th>${d}</th>`).join("")}</tr></thead><tbody><tr>
  ${days.map(d=>{
    const ks=DB.kelas.filter(k=>k.hari.includes(d));
    return `<td style="vertical-align:top;min-width:140px">${ks.map(k=>`<div style="background:${isGanti(k)?"var(--warn-soft)":"var(--sky)"};border-radius:9px;padding:7px 9px;margin-bottom:6px;font-size:12px"><b style="color:var(--navy)">${esc(k.nama)}</b> ${jenisPill(k)}<br><span style="color:var(--muted)">🕒 ${esc(k.jam)}</span>${SESSION.role==="manajemen"?` <button class="btn btn-sm" style="padding:1px 7px;font-size:11px;background:#fff;color:var(--blue)" data-on-click="editJam('${k.id}')">✎ jam</button>`:""}</div>`).join("")||'<small style="color:var(--muted)">—</small>'}</td>`;
  }).join("")}
  </tr></tbody></table></div>`;
}
function editJam(id){
  const k=getKelas(id); if(!k) return;
  openModal(`<h3>Ubah Jam — ${esc(k.nama)}</h3>
    <div class="row">${jamFields(k)}</div>
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-primary" data-on-click="simpanJam('${id}')">Simpan</button></div>`);
}
function formKelas(id){
  if(!DB.levels.length){ toast("Buat level dulu di kartu Kelola Level di bawah."); return; }
  editingId=id||null;
  const k = id ? getKelas(id) : {nama:"", jenis:DB.jenisKelas[0]||"", level:DB.levels[0], tutorId:"", hari:[], jam:"", lokasi:"", kapasitas:15};
  const days=["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Minggu"];
  openModal(`<h3>${id?"Edit":"Tambah"} Kelas</h3>
    <div class="row">
      <div class="field"><label class="req">Nama Kelas</label><input id="f_nama" value="${esc(k.nama)}"></div>
      <div class="field"><label>Jenis Kelas</label><select id="f_jenis"><option value="">—</option>${DB.jenisKelas.map(j=>`<option ${j===k.jenis?"selected":""}>${j}</option>`).join("")}</select></div>
    </div>
    <div class="row">
      <div class="field"><label>Level</label><select id="f_level">${DB.levels.map(l=>`<option ${l===k.level?"selected":""}>${l}</option>`).join("")}</select></div>
      <div class="field"><label>Tutor</label><select id="f_tutor"><option value="">—</option>${DB.tutor.map(t=>`<option value="${t.id}" ${t.id===k.tutorId?"selected":""}>${esc(t.nama)}</option>`).join("")}</select></div>
    </div>
    <div class="field"><label>Hari Pertemuan</label><div class="chip-row" id="dayChips">${days.map(d=>`<button class="chip ${k.hari.includes(d)?'active':''}" data-day="${d}" data-on-click="this.classList.toggle('active')">${d}</button>`).join("")}</div></div>
    <div class="row">${jamFields(k)}</div>
    <div class="row">
      <div class="field"><label>Kapasitas (siswa)</label><input id="f_kap" type="number" min="1" value="${k.kapasitas}"></div>
      <div class="field"><label>Lokasi / Ruang</label><input id="f_lok" value="${esc(k.lokasi)}"></div>
    </div>
    <div id="f_bentrok" style="font-size:13px"></div>
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-primary" data-on-click="saveKelas()">Simpan</button></div>`);
}
function saveKelas(){
  const hari=[...document.querySelectorAll("#dayChips .chip.active")].map(c=>c.dataset.day);
  const jm=readJam(); if(!jm) return;
  const d={nama:$("f_nama").value.trim(), jenis:$("f_jenis").value, level:$("f_level").value, tutorId:$("f_tutor").value, hari, ...jm, lokasi:$("f_lok").value.trim(), kapasitas:Number($("f_kap").value)||15};
  if(!d.nama) return fieldError("f_nama","Nama kelas wajib diisi.");
  if(d.kapasitas<1) return fieldError("f_kap","Kapasitas minimal 1 siswa.");
  // Cek bentrok: tutor atau ruang yang sama di hari & jam yang beririsan.
  const b = bentrokJadwal({...d, id:editingId});
  const key = JSON.stringify([d.hari,d.jamMulai,d.jamSelesai,d.tutorId,d.lokasi]);
  if(b.length && saveKelas._warned!==key){
    saveKelas._warned=key;
    $("f_bentrok").innerHTML = `<div class="err-msg">⚠️ Bentrok jadwal:<br>${b.map(esc).join("<br>")}<br>Tekan Simpan sekali lagi untuk tetap menyimpan.</div>`;
    return toast("Jadwal bentrok dengan kelas lain — periksa rinciannya.");
  }
  saveKelas._warned=null;
  if(editingId) Object.assign(getKelas(editingId), d); else DB.kelas.push({id:uid("K"), ...d});
  closeModal(); toast("Kelas disimpan ✓"); go("kelas");
}
// Jam kelas: dua pemilih jam (mulai & selesai). Data lama "15.30–17.00" dibaca otomatis.
function parseJam(k){
  if(k.jamMulai) return [k.jamMulai, k.jamSelesai||""];
  const m = String(k.jam||"").match(/(\d{1,2})[.:](\d{2})\s*[-–sd.]+\s*(\d{1,2})[.:](\d{2})/);
  return m ? [m[1].padStart(2,"0")+":"+m[2], m[3].padStart(2,"0")+":"+m[4]] : ["",""];
}
function jamFields(k){
  const [a,b]=parseJam(k);
  return `<div class="field"><label>Jam Mulai</label><input id="f_jm" type="time" value="${a}"></div><div class="field"><label>Jam Selesai</label><input id="f_js" type="time" value="${b}"></div>`;
}
function readJam(){
  const a=$("f_jm").value, b=$("f_js").value;
  if((a&&!b)||(!a&&b)){ fieldError(a?"f_js":"f_jm","Isi jam mulai dan jam selesai."); return null; }
  if(a&&b&&b<=a){ fieldError("f_js","Jam selesai harus setelah jam mulai."); return null; }
  return a ? {jamMulai:a, jamSelesai:b, jam:`${a.replace(":",".")}–${b.replace(":",".")}`} : {jamMulai:"", jamSelesai:"", jam:""};
}
function bentrokJadwal(k){
  const [a,b]=parseJam(k); if(!a||!k.hari?.length) return [];
  const out=[];
  DB.kelas.forEach(o=>{
    if(o.id===k.id) return;
    const [c,d]=parseJam(o); if(!c) return;
    const hari=(o.hari||[]).filter(h=>k.hari.includes(h)); if(!hari.length || !(a<d && c<b)) return;
    if(k.tutorId && o.tutorId===k.tutorId) out.push(`${getTutor(o.tutorId)?.nama||"Tutor"} juga mengajar ${o.nama} (${hari.join(", ")} ${c}–${d})`);
    else if(k.lokasi && o.lokasi && o.lokasi.trim().toLowerCase()===k.lokasi.trim().toLowerCase()) out.push(`Ruang ${o.lokasi} dipakai ${o.nama} (${hari.join(", ")} ${c}–${d})`);
  });
  return out;
}
function presensiPage(tutorId){
  setDesc("Rekap dan input kehadiran per pertemuan");
  const kls = DB.kelas.filter(k=>!tutorId || k.tutorId===tutorId);
  setActions(`<button class="btn btn-light" data-on-click="eksporPresensi()">📥 Ekspor Excel</button> <button class="btn btn-gold" data-on-click="formPresensi(${tutorId?`'${tutorId}'`:"null"})">+ Input Presensi</button>`);
  const rows = DB.presensi.filter(p=>kls.some(k=>k.id===p.kelasId)).sort((a,b)=>b.tanggal.localeCompare(a.tanggal));
  $("pageContent").innerHTML = `<div class="card"><div class="tbl-wrap"><table>
    <thead><tr><th>Tanggal</th><th>Kelas</th><th>Materi Pertemuan</th><th>Hadir</th><th>Izin/Sakit</th><th>Alpa</th><th></th></tr></thead><tbody>
    ${rows.map(p=>{
      const v=Object.values(p.records);
      const h=v.filter(x=>x==="H").length, is=v.filter(x=>x==="I"||x==="S").length, a=v.filter(x=>x==="A").length;
      return `<tr><td>${fmtDate(p.tanggal)}${p.jenis==="Pengganti"?' <span class="pill warn" style="font-size:10px">Pengganti</span>':""}</td><td><b>${esc(getKelas(p.kelasId)?.nama||"—")}</b></td><td>${esc(p.materi)}</td>
      <td><span class="pill ok">${h}</span></td><td><span class="pill warn">${is}</span></td><td><span class="pill bad">${a}</span></td>
      <td><button class="btn btn-sm btn-danger" data-on-click="delItem('presensi','${p.id}')">Hapus</button></td></tr>`;
    }).join("") || '<tr><td colspan="7"><div class="empty"><span class="ic">✅</span>Belum ada data presensi.</div></td></tr>'}
  </tbody></table></div></div>`;
}
PAGES.manajemen_presensi = () => presensiPage(null);
PAGES.tutor_presensi = () => presensiPage(SESSION.refId);
function formPresensi(tutorId, kelasId, tanggal, jenis){
  const kls = DB.kelas.filter(k=>!tutorId || k.tutorId===tutorId);
  if(!kls.length){ toast("Belum ada kelas."); return; }
  openModal(`<h3>Input Presensi</h3>
    <div class="row">
      <div class="field"><label>Kelas</label><select id="f_kelas" data-on-change="renderAbsenRows()">${kls.map(k=>`<option value="${k.id}" ${k.id===kelasId?"selected":""}>${esc(k.nama)}</option>`).join("")}</select></div>
      <div class="field"><label class="req">Tanggal</label><input id="f_tgl" type="date" value="${tanggal||iso(today)}"></div>
    </div>
    <div class="field"><label>Jenis Sesi</label><select id="f_jenisSesi"><option ${jenis!=="Pengganti"?"selected":""}>Reguler</option><option ${jenis==="Pengganti"?"selected":""}>Pengganti</option></select></div>
    <div class="field"><label>Materi Pertemuan</label><input id="f_materi" placeholder="Contoh: Speaking — Daily Activities"></div>
    <div id="absenRows"></div>
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-primary" data-on-click="savePresensi()">Simpan Presensi</button></div>`);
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
  const kelasId=$("f_kelas").value, tanggal=$("f_tgl").value, jenis=$("f_jenisSesi").value;
  if(!tanggal){ toast("Isi tanggal."); return; }
  if(DB.presensi.some(p=>p.kelasId===kelasId && p.tanggal===tanggal && (p.jenis||"Reguler")===jenis)){ toast("Presensi kelas ini pada tanggal tersebut sudah ada."); return; }
  DB.presensi.push({id:uid("P"), kelasId, tanggal, jenis, materi:$("f_materi").value.trim()||"—", records});
  closeModal(); toast("Presensi tersimpan ✓"); go(currentPage==="sesi"?"sesi":"presensi");
}

// --- BUKU NILAI (manajemen & tutor) ---
function nilaiPage(tutorId){
  setDesc("Penilaian 6 aspek: Speaking, Listening, Reading, Writing, Grammar, Vocabulary");
  const kls = DB.kelas.filter(k=>!tutorId || k.tutorId===tutorId);
  setActions(`<button class="btn btn-gold" data-on-click="formNilai(${tutorId?`'${tutorId}'`:"null"})">+ Input Nilai</button>`);
  const rows = DB.nilai.filter(n=>kls.some(k=>k.id===n.kelasId));
  $("pageContent").innerHTML = `<div class="card"><div class="tbl-wrap"><table>
    <thead><tr><th>Siswa</th><th>Kelas</th><th>Periode</th><th>Spk</th><th>Lis</th><th>Rea</th><th>Wri</th><th>Gra</th><th>Voc</th><th>Rata²</th><th></th></tr></thead><tbody>
    ${rows.map(n=>{
      const s=getSiswa(n.siswaId); const a=avg(n);
      return `<tr><td><b>${esc(s?.nama||"—")}</b></td><td>${esc(getKelas(n.kelasId)?.nama||"—")}</td><td>${esc(n.periode)}</td>
      <td>${n.speaking}</td><td>${n.listening}</td><td>${n.reading}</td><td>${n.writing}</td><td>${n.grammar}</td><td>${n.vocab}</td>
      <td><span class="pill ${a>=80?"ok":a>=70?"warn":"bad"}">${a}</span></td>
      <td style="white-space:nowrap"><button class="btn btn-sm btn-light" data-on-click="cetakRapor('${n.id}')">Rapor</button> <button class="btn btn-sm btn-gold" data-on-click="cetakSertifikat('${n.id}')">🏅 Sertifikat</button> <button class="btn btn-sm btn-light" data-on-click="formNilai(${tutorId?`'${tutorId}'`:"null"},'${n.id}')">Edit</button> <button class="btn btn-sm btn-danger" data-on-click="delItem('nilai','${n.id}')">Hapus</button></td></tr>`;
    }).join("") || '<tr><td colspan="11"><div class="empty"><span class="ic">📝</span>Belum ada nilai.</div></td></tr>'}
  </tbody></table></div></div>`;
}
PAGES.manajemen_nilai = () => nilaiPage(null);
PAGES.tutor_nilai = () => nilaiPage(SESSION.refId);
// Daftar periode penilaian (diatur di Pengaturan → Profil Lembaga) agar rapor tidak terpecah.
function periodeList(){ const l=DB.settings.periodeNilai; return Array.isArray(l)&&l.length ? l : ["Term 1","Term 2","Term 3","Term 4"]; }
function formNilai(tutorId, id){
  editingId=id||null;
  const kls = DB.kelas.filter(k=>!tutorId || k.tutorId===tutorId);
  const n = id ? DB.nilai.find(x=>x.id===id) : {siswaId:"", kelasId:kls[0]?.id||"", periode:periodeList()[0], speaking:0,listening:0,reading:0,writing:0,grammar:0,vocab:0, catatan:""};
  const asp = [["speaking","Speaking"],["listening","Listening"],["reading","Reading"],["writing","Writing"],["grammar","Grammar"],["vocab","Vocabulary"]];
  openModal(`<h3>${id?"Edit":"Input"} Nilai</h3>
    <div class="row">
      <div class="field"><label>Kelas</label><select id="f_kelas" data-on-change="renderNilaiSiswa()">${kls.map(k=>`<option value="${k.id}" ${k.id===n.kelasId?"selected":""}>${esc(k.nama)}</option>`).join("")}</select></div>
      <div class="field"><label>Periode</label><select id="f_periode">${[...new Set([...periodeList(), n.periode].filter(Boolean))].map(p=>`<option ${p===n.periode?"selected":""}>${esc(p)}</option>`).join("")}</select></div>
    </div>
    <div class="field"><label>Siswa</label><select id="f_siswa"></select></div>
    <div class="grid3" style="margin-bottom:6px">${asp.map(([k,l])=>`<div class="field"><label>${l}</label><input id="f_${k}" type="number" min="0" max="100" value="${n[k]}"></div>`).join("")}</div>
    <div class="field"><label style="display:flex;justify-content:space-between;align-items:center">Catatan Tutor ${aiOn()?`<button type="button" class="btn btn-sm btn-light" data-on-click="aiRaporNote()">✨ Tulis dengan AI</button>`:""}</label><textarea id="f_cat" rows="4">${esc(n.catatan)}</textarea></div>
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-primary" data-on-click="saveNilai()">Simpan</button></div>`);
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
      ${rataTugas(n.siswaId)!==null?`<tr><td>Rata-rata Tugas</td><td><b>${rataTugas(n.siswaId)}</b></td><td>${rataTugas(n.siswaId)>=85?"A":rataTugas(n.siswaId)>=75?"B":rataTugas(n.siswaId)>=65?"C":"D"}</td></tr>`:""}
      <tr><td><b>Rata-rata</b></td><td><b>${a}</b></td><td>${stars(a)}</td></tr>
    </tbody></table>
    <div style="margin-top:12px;background:var(--sky);border-radius:10px;padding:10px 13px;font-size:13px"><b>Catatan Tutor:</b> ${esc(n.catatan||"—")}</div>
  </div>
  <div class="modal-actions no-print"><button class="btn btn-light" data-on-click="closeModal()">Tutup</button><button class="btn btn-primary" data-on-click="printModal()">🖨️ Cetak</button></div>`);
}

// --- KEUANGAN / SPP ---
// --- TAGIHAN SPP (memakai buku kas modul Keuangan) ---
// Tagihan tidak perlu "di-generate": setiap siswa yang ditagih pada bulan itu otomatis
// punya kewajiban SPP sebesar SPP-nya. Pembayaran dicatat sebagai pemasukan SPP.
let tagihanBulan = bulanIni, tagihanFilter = "";
PAGES.manajemen_tagihan = () => {
  setDesc("Status SPP per siswa — catat pembayaran, kirim pengingat, cetak bukti");
  setActions(`<button class="btn btn-light" data-on-click="go('pemasukan')">⬇️ Semua Pemasukan</button>`);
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
        <input type="month" value="${esc(m)}" data-on-change="tagihanBulan=this.value||bulanIni;go('tagihan')" style="max-width:190px">
        <div class="chip-row" style="margin:0">
          ${[["","Semua"],["Belum","Belum Lunas"],["Lunas","Lunas"]].map(([v,l])=>`<button class="chip ${tagihanFilter===v?"active":""}" data-on-click="tagihanFilter='${v}';go('tagihan')">${l}</button>`).join("")}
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
          ${stat.isPaid ? `<button class="btn btn-sm btn-light" data-on-click="generateReceipt('${st.id}','${m}')">🧾 Bukti</button>`
            : `<button class="btn btn-sm btn-primary" data-on-click="formBayarSpp('${st.id}','${m}')">✓ Catat Bayar</button> <button class="btn btn-sm btn-light" data-on-click="formPengingat('${st.id}','${m}')">💬 Ingatkan</button>`}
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
    <p style="font-size:13.5px;color:var(--muted);margin-bottom:12px"><b>${esc(st.name)}</b> · SPP ${esc(monthLabelID(m))} · tagihan ${rupiah(stat.due)}${stat.paid?` (sudah dibayar ${rupiah(stat.paid)})`:""}</p>
    <div class="row">
      <div class="field"><label>Bayar untuk</label><select id="f_nbulan" data-on-change="hitungBayarSpp('${studentId}','${m}')">${[1,2,3,4,5,6,12].map(n=>`<option value="${n}">${n} bulan${n>1?" (bayar di muka)":""}</option>`).join("")}</select></div>
      <div class="field"><label class="req">Nominal (Rp)</label><input id="f_jml" type="number" min="1" value="${Math.max(0,stat.due-stat.paid)}"></div>
    </div>
    <div class="row">
      <div class="field"><label class="req">Tanggal Diterima</label><input id="f_tgl" type="date" value="${iso(today)}"></div>
      <div class="field"><label>Metode</label><select id="f_metode"><option>Transfer</option><option>Tunai</option><option>QRIS</option><option>Lainnya</option></select></div>
    </div>
    <div class="field"><label>Catatan</label><input id="f_cat"></div>
    <div id="f_alok" style="font-size:13px;color:var(--muted);margin-top:-4px"></div>
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-primary" data-on-click="saveBayarSpp('${studentId}','${m}')">Simpan</button></div>`);
}
function hitungBayarSpp(studentId, m){
  const st = state.students.find(x=>x.id===studentId); let mm=m, tot=0;
  for(let i=0;i<Number($("f_nbulan").value);i++){ const s=statusForStudent(st,mm); tot+=Math.max(0,s.due-s.paid); mm=nextMonthOf(mm); }
  $("f_jml").value = tot; $("f_jml").dispatchEvent(new Event("input",{bubbles:true}));
}
function saveBayarSpp(studentId, m){
  const amount = Number($("f_jml").value)||0, date = $("f_tgl").value;
  if(amount<=0) return fieldError("f_jml","Nominal harus lebih dari 0.");
  if(!date) return fieldError("f_tgl","Isi tanggal diterima.");
  syncFinance();
  const al = sppAllocation(studentId, m, amount), n = Number($("f_nbulan").value)||1;
  // Lebih dari tagihan bulan-bulan yang dipilih: tampilkan rincian dulu, simpan pada tekanan kedua.
  const key = JSON.stringify([studentId,m,amount,n]);
  let selTotal=0, mm=m; const st=state.students.find(x=>x.id===studentId);
  for(let i=0;i<n;i++){ const t=statusForStudent(st,mm); selTotal+=Math.max(0,t.due-t.paid); mm=nextMonthOf(mm); }
  if(amount>selTotal && saveBayarSpp._warned!==key){
    saveBayarSpp._warned = key;
    $("f_alok").innerHTML = `⚠️ <b>Melebihi tagihan.</b> Akan dicatat: ${al.parts.map(p=>`${esc(monthLabelID(p.month))} ${rupiah(p.amount)}`).join(" · ")}. Tekan <b>Simpan</b> lagi untuk lanjut.`;
    return toast("Nominal melebihi tagihan bulan yang dipilih — periksa rinciannya.");
  }
  saveBayarSpp._warned = null;
  const note = $("f_cat").value.trim(), metode = $("f_metode").value;
  al.parts.forEach((p,i)=>DB.fin.payments.push({id:fuid(), type:"SPP", studentId, month:p.month, title:"SPP", amount:p.amount, date, method:metode, note:[note, i?"bayar di muka":""].filter(Boolean).join(" · "), fulfilled:true, fulfilledDate:""}));
  closeModal(); toast(al.parts.length>1?`Pembayaran SPP dicatat untuk ${al.parts.length} bulan ✓`:"Pembayaran SPP dicatat ✓"); go("tagihan");
}

// --- PENGUMUMAN (manajemen kelola, lain hanya lihat) ---
PAGES.manajemen_pengumuman = () => {
  setDesc("Broadcast informasi ke siswa dan orang tua");
  setActions(`<button class="btn btn-gold" data-on-click="formAnn()">+ Buat Pengumuman</button>`);
  $("pageContent").innerHTML = `<div class="card">${DB.pengumuman.sort((a,b)=>b.tanggal.localeCompare(a.tanggal)).map(a=>`
    <div class="ann"><b>${esc(a.judul)}</b><div class="meta">${fmtDate(a.tanggal)} · Target: ${esc(a.target)}</div><p>${esc(a.isi)}</p>
    <div style="margin-top:8px;display:flex;gap:7px;flex-wrap:wrap">
      <a class="btn btn-sm btn-light" target="_blank" href="https://wa.me/?text=${encodeURIComponent("📣 *"+a.judul+"*\n\n"+a.isi+"\n\n— "+DB.settings.nama)}">💬 Broadcast WA</a>
      <button class="btn btn-sm btn-danger" data-on-click="delItem('pengumuman','${a.id}')">Hapus</button>
    </div></div>`).join("") || '<div class="empty"><span class="ic">📣</span>Belum ada pengumuman.</div>'}</div>`;
};
function formAnn(){
  openModal(`<h3>Buat Pengumuman</h3>
    ${aiOn()?`<div class="field" style="background:var(--sky);border-radius:10px;padding:10px"><label>✨ Minta AI membuat draf (tulis poin-poinnya)</label><div style="display:flex;gap:8px"><input id="f_aiAnn" placeholder="mis. libur 17 Agustus, kelas masuk lagi 19 Agustus"><button type="button" class="btn btn-sm btn-primary" data-on-click="aiDraftAnn()">Buat</button></div></div>`:""}
    <div class="field"><label class="req">Judul</label><input id="f_judul"></div>
    <div class="field"><label>Isi Pengumuman</label><textarea id="f_isi" rows="5"></textarea></div>
    <div class="field"><label>Target</label><select id="f_target"><option>Semua</option><option>Siswa</option><option>Orang Tua</option><option>Tutor</option></select></div>
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-primary" data-on-click="saveAnn()">Terbitkan</button></div>`);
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
  setActions(`<button class="btn btn-light" data-on-click="go('lapkeu')">🗂️ Laporan Keuangan Lengkap</button> <button class="btn btn-primary" data-on-click="window.print()">🖨️ Cetak Laporan</button>`);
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
  setDesc("Profil lembaga, keamanan akun, dan backup data");
  $("pageContent").innerHTML = `
    <div class="grid2">
      <div class="card"><h3>🏛️ Profil Lembaga</h3>
        <div class="field"><label>Nama Lembaga</label><input id="set_nama" value="${esc(DB.settings.nama)}"></div>
        <div class="field"><label>Alamat</label><input id="set_alamat" value="${esc(DB.settings.alamat)}"></div>
        <div class="field"><label>Periode Penilaian (pisahkan dengan koma)</label><input id="set_periode" value="${esc(periodeList().join(", "))}" placeholder="Term 1, Term 2, Term 3, Term 4"></div>
        <div class="field"><label>No. WhatsApp Admin</label><input id="set_hp" type="tel" inputmode="tel" value="${esc(DB.settings.telepon)}" placeholder="0812xxxxxxxx"></div>
        <button class="btn btn-primary" data-on-click="saveProfil()">Simpan Profil</button>
      </div>
      <div class="card"><h3>🔐 Keamanan</h3>
        <p style="font-size:13px;color:var(--muted);margin-bottom:10px">Staf (manajemen & tutor) login dengan <b>email + password</b>. Siswa & orang tua login dengan <b>NIS + PIN 6 digit</b>; PIN disimpan terenkripsi (hash) di server sehingga admin pun tidak bisa melihatnya — gunakan tombol <b>Buat/Reset PIN</b> di Data Siswa.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-primary" data-on-click="formGantiPassword()">🔑 Ganti Password Saya</button>
          <button class="btn btn-light" data-on-click="go('akun')">👥 Akun Pengguna</button>
          <button class="btn btn-light" data-on-click="go('audit')">📜 Jejak Aktivitas</button>
        </div>
        <p id="srvStatus" style="font-size:12px;color:var(--muted);margin-top:12px">Memeriksa status server…</p>
      </div>
    </div>
    <div class="card"><h3>💾 Backup & Restore</h3>
      <p style="color:var(--muted);font-size:13px;margin-bottom:12px">Data tersimpan di database server dan dicadangkan otomatis setiap hari oleh server (lihat panduan deploy). Anda juga bisa mengunduh salinan JSON kapan saja untuk arsip.</p>
      <div style="display:flex;gap:9px;flex-wrap:wrap">
        <button class="btn btn-gold" data-on-click="exportData()">⬇️ Unduh Backup Lengkap (.json)</button>
        ${canDo("accounts")?`<label class="btn btn-light" style="cursor:pointer">⬆️ Pulihkan dari Backup<input type="file" accept=".json,application/json" style="display:none" data-on-change="importData(this,'replace')"></label>`:""}
        <button class="btn btn-light" data-on-click="exportPaymentsCSV()">📄 Export Pemasukan (.csv)</button>
        <button class="btn btn-light" data-on-click="exportStudentsCSV()">📄 Export Siswa (.csv)</button>
        <button class="btn btn-light" data-on-click="muatArsip()">🗄️ Muat Arsip Lama</button>
      </div>
      <p style="font-size:12px;color:var(--muted);margin-top:8px">Agar aplikasi tetap cepat, presensi, tugas, materi, dan pengumuman yang lebih lama dari 12 bulan tidak dimuat otomatis. Klik <b>Muat Arsip Lama</b> untuk melihat semuanya (mis. sebelum ekspor backup lengkap).</p>
    </div>
    <div class="card"><h3>🔗 Gabungkan Data dari Aplikasi Lama</h3>
      <p style="color:var(--muted);font-size:13px;margin-bottom:12px">Punya backup dari <b>HD Junior Finance</b> (HD_Junior_Finance_Backup.json) atau <b>HD Junior Course</b> (hdjunior-backup-….json)? Muat di sini. Data akan <b>ditambahkan</b> ke data sekarang — siswa & pengajar dengan nama sama digabung, tidak diduplikasi. Unduh backup lengkap dulu sebelum menggabungkan.</p>
      <label class="btn btn-primary" style="cursor:pointer">📥 Pilih File Backup Lama<input type="file" accept=".json,application/json" style="display:none" data-on-change="importData(this,'merge')"></label>
    </div>
    ${canDo("accounts")?`<div class="card" style="border:1.5px solid var(--bad-soft)"><h3 style="color:var(--bad)">⚠️ Hapus Semua Data</h3>
      <p style="color:var(--muted);font-size:13px;margin-bottom:12px">Menghapus seluruh data akademik dan keuangan di server. Akun pengguna tetap ada. Tidak bisa dibatalkan — unduh backup dulu.</p>
      <button class="btn btn-danger" data-on-click="resetAllData()">Hapus Semua Data</button>
    </div>`:""}`;
  api("GET","/api/health").then(h=>{ const el=$("srvStatus"); if(el) el.innerHTML=`Server v${esc(h.version)} · Database: <b>${h.db==="ok"?"terhubung":"bermasalah"}</b> · Email: <b>${h.email?"aktif":"belum dikonfigurasi"}</b> · AI: <b>${h.ai?"aktif":"belum dikonfigurasi"}</b>`; }).catch(()=>{});
};
function saveProfil(){
  const nama=$("set_nama").value.trim();
  if(!nama){ toast("Nama lembaga wajib diisi."); return; }
  DB.settings.nama=nama; DB.settings.alamat=$("set_alamat").value.trim(); DB.settings.telepon=normWa($("set_hp").value); DB.settings.periodeNilai=[...new Set($("set_periode").value.split(",").map(x=>x.trim()).filter(Boolean))].slice(0,20); toast("Profil disimpan ✓");
}
function exportData(){
  persist();
  const blob = new Blob([JSON.stringify({app:"HD Junior", ...DB},null,2)],{type:"application/json"});
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob);
  a.download="hdjunior-backup-"+iso(new Date())+".json"; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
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
        <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-danger" id="btnRestore">Ya, Pulihkan</button></div>`);
      $("btnRestore").onclick = async ()=>{ DB = normalizeDB(d); delete DB.app; closeModal(); toast("Memulihkan data ke server…"); const ok = await syncNow(); if(ok){ toast("Data berhasil dipulihkan ✓"); go("dashboard"); } };
      return;
    }
    // mode merge
    let res;
    if(kind==="finance"){ res = mergeLegacyFinance(DB, d); }
    else { res = mergeCourseBackup(DB, normalizeDB(d)); }
    persist();
    openModal(`<h3>Data digabungkan ✓</h3><p style="font-size:13.5px">Ditambahkan: <b>${res.siswa}</b> siswa baru, <b>${res.tutor}</b> tutor baru, <b>${res.payments}</b> pemasukan, <b>${res.expenses}</b> pengeluaran${res.lain?`, dan ${res.lain} data akademik lain`:""}.</p>
      <p style="font-size:12.5px;color:var(--muted);margin-top:8px">Periksa menu Data Siswa dan Kelas & Jadwal untuk melengkapi NIS, level, kelas, dan data orang tua.</p>
      <div class="modal-actions"><button class="btn btn-primary" data-on-click="closeModal();go('siswa')">Lihat Data Siswa</button></div>`);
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
      ["ortu","hp","level","tglDaftar"].forEach(k=>{ if(!ex[k] && s[k]) ex[k]=s[k]; });
      // PIN dari backup Course lama ikut dikirim sekali; server menyimpannya sebagai hash bila siswa belum punya PIN.
      if(s.pinSiswa) ex.pinSiswa=s.pinSiswa; if(s.pinOrtu) ex.pinOrtu=s.pinOrtu;
      if(s.nis && !db.siswa.some(x=>x!==ex && x.nis===s.nis) && /^HDJ-/.test(s.nis)) ex.nis = ex.nis||s.nis;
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
  openModal(`<h3>Hapus SEMUA data?</h3><p style="color:var(--muted);font-size:13.5px">Seluruh data siswa, kelas, nilai, presensi, dan keuangan di server akan dihapus. Akun login tetap ada. Ketik <b>HAPUS</b> untuk konfirmasi.</p>
    <div class="field"><input id="f_confirm" placeholder="HAPUS"></div>
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-danger" data-on-click="doResetAll()">Hapus Permanen</button></div>`);
}
async function doResetAll(){
  if($("f_confirm").value.trim()!=="HAPUS"){ toast("Ketik HAPUS untuk konfirmasi."); return; }
  const keepTutor = DB.tutor.filter(t=>t._akun); // tutor yang punya akun login dipertahankan
  DB = normalizeDB(null);
  keepTutor.forEach(t=>{ if(!DB.tutor.some(x=>x.id===t.id)) DB.tutor.push(t); });
  closeModal();
  if(await syncNow()){ toast("Semua data dihapus."); go("dashboard"); }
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
      <div class="stat gold"><div class="lb">Kelas Diampu</div><div class="vl">${myKelas.length}</div><div class="sub">presensi kelas${lihatLink("presensi")}</div></div>
      <div class="stat blue"><div class="lb">Total Siswa</div><div class="vl">${totSiswa}</div><div class="sub">siswa aktif${lihatLink("nilai")}</div></div>
      <div class="stat green"><div class="lb">Kelas Hari Ini</div><div class="vl">${kToday.length}</div><div class="sub">${namaHari}${lihatLink("sesi")}</div></div>
      <div class="stat red"><div class="lb">Tugas Aktif</div><div class="vl">${myTugas.length}</div><div class="sub">belum lewat tenggat${lihatLink("tugas")}</div></div>
    </div>
    <div class="grid2">
      <div class="card"><h3>🗓️ Jadwal Hari Ini</h3>${jadwalTable(kToday)}</div>
      <div class="card"><h3>📣 Pengumuman</h3>${annList("Tutor")}</div>
    </div>
    <div class="card"><h3>⚡ Aksi Cepat</h3>
      <div style="display:flex;gap:9px;flex-wrap:wrap">
        <button class="btn btn-gold" data-on-click="formPresensi('${SESSION.refId}')">✅ Input Presensi</button>
        <button class="btn btn-light" data-on-click="formNilai('${SESSION.refId}')">📝 Input Nilai</button>
        <button class="btn btn-light" data-on-click="formTugas('${SESSION.refId}')">📋 Buat Tugas</button>
        <button class="btn btn-light" data-on-click="formMateri('${SESSION.refId}')">📚 Upload Materi</button>
      </div>
    </div>`;
};

// --- TUGAS (tutor kelola) ---
PAGES.tutor_tugas = () => {
  setDesc("Kelola tugas & assignment kelas Anda");
  setActions(`<button class="btn btn-gold" data-on-click="formTugas('${SESSION.refId}')">+ Buat Tugas</button>`);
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
      ${["siswa","ortu"].includes(SESSION.role) ? statusTugasSiswa(t) : `<div style="margin-top:6px"><button class="btn btn-sm btn-light" data-on-click="formNilaiTugas('${t.id}')">📥 Pengumpulan (${DB.pengumpulan.filter(p=>p.tugasId===t.id).length}/${DB.siswa.filter(s=>s.kelasId===t.kelasId&&s.status==="Aktif").length})</button></div>`}
    </div>
    ${canDelete?`<button class="btn btn-sm btn-danger" data-on-click="delItem('tugas','${t.id}')">✕</button>`:""}
  </div>`;
}
function formTugas(tutorId){
  const kls = DB.kelas.filter(k=>k.tutorId===tutorId);
  if(!kls.length){ toast("Anda belum mengampu kelas."); return; }
  openModal(`<h3>Buat Tugas Baru</h3>
    <div class="row">
      <div class="field"><label>Kelas</label><select id="f_kelas">${kls.map(k=>`<option value="${k.id}">${esc(k.nama)}</option>`).join("")}</select></div>
      <div class="field"><label class="req">Deadline</label><input id="f_deadline" type="date" value="${daysAhead(7)}"></div>
    </div>
    <div class="field"><label class="req">Judul Tugas</label><input id="f_judul"></div>
    <div class="field"><label>Instruksi</label><textarea id="f_desk" rows="3"></textarea></div>
    <div class="field"><label>Link Google Drive (opsional)</label><input id="f_link" placeholder="https://drive.google.com/..."></div>
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-primary" data-on-click="saveTugas()">Terbitkan</button></div>`);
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
  setActions(`<button class="btn btn-gold" data-on-click="formMateri('${SESSION.refId}')">+ Tambah Materi</button>`);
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
    ${canDelete?`<button class="btn btn-sm btn-danger" data-on-click="delItem('materi','${m.id}')">✕</button>`:""}
  </div>`).join("") || '<div class="empty"><span class="ic">📚</span>Belum ada materi.</div>';
}
function formMateri(tutorId){
  const kls = DB.kelas.filter(k=>k.tutorId===tutorId);
  if(!kls.length){ toast("Anda belum mengampu kelas."); return; }
  openModal(`<h3>Tambah Materi</h3>
    <div class="field"><label>Kelas</label><select id="f_kelas">${kls.map(k=>`<option value="${k.id}">${esc(k.nama)}</option>`).join("")}</select></div>
    <div class="field"><label class="req">Judul Materi</label><input id="f_judul" placeholder="Contoh: Modul 4 — Daily Routines"></div>
    <div class="field"><label>Deskripsi</label><textarea id="f_desk" rows="3" placeholder="Ringkasan singkat materi"></textarea></div>
    <div class="field"><label>Link Google Drive (opsional)</label><input id="f_link" placeholder="https://drive.google.com/..."></div>
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-primary" data-on-click="saveMateri()">Simpan</button></div>`);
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
    return `<div class="card"><h3>📝 ${esc(n.periode)} <span style="display:flex;gap:6px"><button class="btn btn-sm btn-light" data-on-click="cetakRapor('${n.id}')">🖨️ Rapor</button><button class="btn btn-sm btn-gold" data-on-click="cetakSertifikat('${n.id}')">🏅 Sertifikat</button></span></h3>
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
      <div class="stat gold"><div class="lb">Rata-rata Nilai</div><div class="vl">${n?avg(n):"—"}</div><div class="sub">${n?esc(n.periode):"belum dinilai"}${lihatLink("progres")}</div></div>
      <div class="stat blue"><div class="lb">Kehadiran</div><div class="vl">${pct===null?"—":pct+"%"}</div><div class="sub">rekap presensi${lihatLink("progres")}</div></div>
      <div class="stat ${bills.length?"red":"green"}"><div class="lb">Tagihan SPP</div><div class="vl">${bills.length?rupiah(bills.reduce((a,b)=>a+Number(b.jumlah),0)):"Lunas ✓"}</div><div class="sub">${bills.length?bills.length+" tagihan menunggu":"terima kasih 🙏"}${lihatLink("keuangan")}</div></div>
    </div>
    <div class="grid2">
      <div class="card"><h3>📣 Pengumuman</h3>${annList("Orang Tua")}</div>
      <div class="card"><h3>💬 Hubungi Lembaga</h3>
        <p style="font-size:13px;color:var(--muted);margin-bottom:12px">Ada pertanyaan tentang perkembangan ananda atau administrasi? Hubungi admin kami langsung.</p>
        <a class="btn btn-gold" target="_blank" rel="noopener" href="${waUrl(DB.settings.telepon, "Assalamualaikum, saya "+ (s.ortu||"orang tua") +" (wali dari "+s.nama+" / "+s.nis+"). Saya ingin bertanya mengenai...")}">💬 Chat Admin via WhatsApp</a>
        ${bills.length?`<button class="btn btn-light" style="margin-left:6px" data-on-click="go('konfirmasi')">📤 Kirim Bukti Bayar</button>`:""}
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
      return `<div class="card"><h3>📝 ${esc(n.periode)} — Rata-rata ${a} ${stars(a)} <span style="display:flex;gap:6px"><button class="btn btn-sm btn-light" data-on-click="cetakRapor('${n.id}')">🖨️ Rapor</button><button class="btn btn-sm btn-gold" data-on-click="cetakSertifikat('${n.id}')">🏅 Sertifikat</button></span></h3>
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
  const pays = state.payments.filter(p=>!p.void && paymentType(p)==="SPP" && p.studentId===siswaId);
  const months = new Set(pays.map(p=>p.month).filter(Boolean));
  // Bulan yang ditagih: dari mulaiSpp (atau maks. 12 bulan ke belakang) sampai bulan ini.
  let cur = st.startMonth || previousMonths(bulanIni, 11);
  if(!st.startMonth && pays.length){ const first=[...months].sort()[0]; if(first<cur) cur=first; }
  if(bookStartMonth() && cur<bookStartMonth()) cur = bookStartMonth();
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
        <td>${h.isPaid?`<button class="btn btn-sm btn-light" data-on-click="generateReceipt('${s.id}','${h.m}')">🧾 Bukti</button>`:""}</td></tr>`).join("") || '<tr><td colspan="7"><div class="empty">Belum ada data pembayaran.</div></td></tr>'}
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
  <div class="modal-actions no-print"><button class="btn btn-light" data-on-click="closeModal()">Tutup</button><button class="btn btn-primary" data-on-click="printModal()">🖨️ Cetak Sertifikat</button></div>`);
}

/* ========== PENDAFTARAN SISWA BARU (PSB) ========== */
const PSB_STATUS = ["Baru","Dihubungi","Trial Class","Diterima","Ditolak"];
const psbPill = st => ({Baru:"info",Dihubungi:"warn","Trial Class":"gold",Diterima:"ok",Ditolak:"bad"}[st]||"gray");
PAGES.manajemen_psb = (filter="") => {
  setDesc("Pipeline penerimaan siswa baru: Baru → Dihubungi → Trial Class → Diterima");
  setActions(`<button class="btn btn-gold" data-on-click="formPendaftar()">+ Pendaftar Baru</button>`);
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
      <div class="chip-row"><button class="chip ${!filter?'active':''}" data-on-click="PAGES.manajemen_psb('')">Semua</button>
      ${PSB_STATUS.map(st=>`<button class="chip ${filter===st?'active':''}" data-on-click="PAGES.manajemen_psb('${st}')">${st}</button>`).join("")}</div>
      <div class="tbl-wrap"><table>
      <thead><tr><th>Tanggal</th><th>Calon Siswa</th><th>Program</th><th>Sumber</th><th>Status</th><th></th></tr></thead><tbody>
      ${list.map(p=>{
        const waTxt = `Assalamualaikum ${p.ortu&&p.ortu!=="—"?p.ortu:("Kak "+p.nama)}, terima kasih sudah mendaftar di ${DB.settings.nama} untuk program ${p.level}. Kami ingin menginformasikan jadwal trial class gratis. Kapan waktu yang nyaman untuk kami hubungi? 🙏`;
        return `<tr><td>${fmtDate(p.tanggal)}</td>
        <td><b>${esc(p.nama)}</b>${p.kodeDaftar?` <span class="pill info" title="Masuk dari formulir pendaftaran online">🌐 ${esc(p.kodeDaftar)}</span>`:""}<br><small style="color:var(--muted)">${esc([p.ortu&&p.ortu!=="—"?"Wali: "+p.ortu:"", p.usia?p.usia+" th":"", p.waktuBelajar||"", p.ukuranBaju?"Baju "+p.ukuranBaju:""].filter(Boolean).join(" · "))}</small>${p.kelayakan&&!/^sesuai/i.test(p.kelayakan)?`<br><span class="pill warn">⚠️ ${esc(p.kelayakan)}</span>`:""}${p.catatan?`<br><small style="color:var(--muted)">📝 ${esc(p.catatan)}</small>`:""}</td>
        <td><span class="pill info">${esc(p.level)}</span></td><td>${esc(p.sumber||"—")}</td>
        <td><select style="width:135px;padding:5px 8px;font-size:12px" data-on-change="ubahStatusPsb('${p.id}',this.value)">${PSB_STATUS.map(st=>`<option ${st===p.status?"selected":""}>${st}</option>`).join("")}</select><br><span class="pill ${psbPill(p.status)}" style="margin-top:4px">${esc(p.status)}</span></td>
        <td style="white-space:nowrap">
          <button class="btn btn-sm btn-light" data-on-click="detailPendaftar('${p.id}')">Detail</button>
          <a class="btn btn-sm btn-light" target="_blank" rel="noopener" href="${waUrl(p.hp,waTxt)}">💬 Follow-up</a>${aiOn()?` <button class="btn btn-sm btn-light" data-on-click="aiPsbFollowup('${p.id}')">✨</button>`:""}
          ${p.status!=="Diterima"?`<button class="btn btn-sm btn-primary" data-on-click="terimaPendaftar('${p.id}')">✓ Terima</button>`:""}
          <button class="btn btn-sm btn-danger" data-on-click="delItem('pendaftar','${p.id}')">✕</button>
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
// Rincian pendaftar (terutama yang masuk dari formulir online: data anak, seragam, harapan orang tua).
function detailPendaftar(id){
  const p=DB.pendaftar.find(x=>x.id===id); if(!p) return;
  const jk = {L:"Laki-laki",P:"Perempuan"}[p.jk]||"";
  const rows=[["Kode pendaftaran",p.kodeDaftar],["Tanggal masuk",fmtDate(p.tanggal)],["Nama anak",p.nama],["Nama panggilan",p.panggilan],["Jenis kelamin",jk],
    ["Tanggal lahir",p.tglLahir?fmtDate(p.tglLahir)+(p.usia?` (${p.usia} th)`:""):(p.usia?p.usia+" th":"")],["Kelayakan usia",p.kelayakan],["Sekolah/PAUD/TK",p.sekolah],
    ["Program",p.level],["Waktu belajar",p.waktuBelajar],["Sudah bisa",p.kemampuan],["Harapan orang tua",p.tujuan],["Ukuran kaos & rompi",p.ukuranBaju],
    ["Orang tua/wali",p.ortu&&p.ortu!=="—"?p.ortu:""],["WhatsApp",p.hp],["Domisili",p.alamat],["Tahu dari",p.tahuDari||p.sumber],["Catatan",p.catatan],["Status",p.status]]
    .filter(r=>r[1]!==undefined&&r[1]!==null&&String(r[1]).trim()!=="");
  openModal(`<h3>🪪 ${esc(p.nama)}</h3>
    <table style="min-width:0;font-size:13.5px"><tbody>${rows.map(([k,v])=>`<tr><td style="color:var(--muted);width:42%">${esc(k)}</td><td><b>${esc(String(v))}</b></td></tr>`).join("")}</tbody></table>
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Tutup</button>${p.status!=="Diterima"?`<button class="btn btn-primary" data-on-click="closeModal();terimaPendaftar('${p.id}')">✓ Terima</button>`:""}</div>`);
}
function formPendaftar(){
  if(!DB.levels.length){ toast("Buat level dulu: menu Kelas & Jadwal → Kelola Level."); return; }
  openModal(`<h3>Pendaftar Baru</h3>
    <div class="field"><label class="req">Nama Calon Siswa</label><input id="f_nama"></div>
    <div class="row">
      <div class="field"><label>Program yang Diminati</label><select id="f_level">${DB.levels.map(l=>`<option>${l}</option>`).join("")}</select></div>
      <div class="field"><label>Sumber Info</label><select id="f_sumber"><option>Instagram</option><option>Meta Ads</option><option>Website</option><option>Rekomendasi teman</option><option>Spanduk/Brosur</option><option>Konektor</option><option>WhatsApp</option><option>Lainnya</option></select></div>
    </div>
    <div class="row">
      <div class="field"><label>Nama Orang Tua/Wali (opsional)</label><input id="f_ortu"></div>
      <div class="field"><label>No. WhatsApp</label><input id="f_hp" type="tel" inputmode="tel" placeholder="0812xxxxxxxx"></div>
    </div>
    <div class="field"><label>Catatan</label><input id="f_cat" placeholder="Contoh: minat kelas sore, tanya biaya"></div>
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-primary" data-on-click="savePendaftar()">Simpan</button></div>`);
}
function savePendaftar(){
  const nm=$("f_nama").value.trim(); if(!nm){ toast("Nama wajib diisi."); return; }
  DB.pendaftar.push({id:uid("D"), nama:nm, level:$("f_level").value, ortu:$("f_ortu").value.trim()||"—", hp:normWa($("f_hp").value), sumber:$("f_sumber").value, catatan:$("f_cat").value.trim(), status:"Baru", tanggal:iso(today)});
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
      <div class="field"><label>Biaya pendaftaran diterima (Rp, opsional)</label><input id="f_daftar" type="number" min="0" value="0"></div>
      <div class="field"><label>Metode</label><select id="f_metode"><option>Transfer</option><option>Tunai</option><option>QRIS</option></select></div>
    </div>
    <p style="font-size:12px;color:var(--muted);margin:-4px 0 6px">Jika diisi, otomatis tercatat di Pemasukan sebagai <b>Pendaftaran</b> (status paket kaos + modul: belum selesai).</p>
    <label style="display:flex;gap:8px;font-size:12.5px;color:var(--ink);font-weight:500"><input type="checkbox" id="f_setuju" style="width:auto"> Orang tua/wali menyetujui <a href="#" data-on-click="bukaKebijakanPrivasi();return false">Kebijakan Privasi</a></label>
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-primary" data-on-click="confirmTerima('${id}')">✓ Terima & Buat Akun Siswa</button></div>`);
}
function confirmTerima(id){
  const p=DB.pendaftar.find(x=>x.id===id); if(!p) return;
  p.status="Diterima";
  DB.siswa.push({id:uid("S"), nis:"", nama:p.nama, level:p.level, kelasId:$("f_kelas").value, ortu:p.ortu==="—"?"":p.ortu, hp:p.hp, status:"Aktif", tglDaftar:iso(today), tglMasuk:iso(today), jk:p.jk||"", tglLahir:p.tglLahir||"", sekolah:p.sekolah||"", alamat:p.alamat||"", ...(p.kodeDaftar?{kodeDaftar:p.kodeDaftar}:{}), mulaiSpp:bulanIni, berhentiSpp:"", spp:Number($("f_spp").value)||0, ...($("f_setuju").checked?{persetujuan:{tanggal:iso(today), versi:(DB.privacy||{}).versiPersetujuan||"1.0", dicatat:ME?.email||""}}:{})});
  const baru = DB.siswa[DB.siswa.length-1];
  const biaya = Number($("f_daftar").value)||0;
  if(biaya>0) DB.fin.payments.push({id:fuid(), type:"Pendaftaran", studentId:baru.id, month:"", title:"Biaya Pendaftaran", amount:biaya, date:iso(today), method:$("f_metode").value, note:"Dari PSB", fulfilled:false, fulfilledDate:""});
  closeModal(); toast(p.nama+" resmi menjadi siswa ✓ (NIS "+baru.nis+")"); go("psb");
  syncNow().then(()=>resetPinSiswa(baru.id,true));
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
  <div class="modal-actions no-print"><button class="btn btn-light" data-on-click="closeModal()">Tutup</button><button class="btn btn-primary" data-on-click="printModal()">🖨️ Cetak Slip</button></div>`);
}
PAGES.tutor_honor = () => {
  setDesc("Fee mengajar Anda per bulan (dihitung dari jumlah siswa aktif)");
  const months=[]; let m=bulanIni; for(let i=0;i<6;i++){ if(!bookStartMonth() || m>=bookStartMonth()) months.push(m); m=previousMonths(m,1); }
  const list = months.map(x=>feeTutorBulan(SESSION.refId,x)).filter(f=>f.fee>0||f.paid>0);
  $("pageContent").innerHTML = `<div class="card"><div class="tbl-wrap"><table>
    <thead><tr><th>Bulan</th><th>Siswa × Fee</th><th>Total</th><th>Dibayar</th><th>Sisa</th><th></th></tr></thead><tbody>
    ${list.map(f=>`<tr><td><b>${esc(monthLabelID(f.m))}</b></td><td>${f.students} × ${rupiah(f.rate)}</td><td><b>${rupiah(f.fee)}</b></td><td>${rupiah(f.paid)}</td>
      <td><span class="pill ${f.sisa<=0.5?"ok":"bad"}">${f.sisa<=0.5?"Lunas":rupiah(f.sisa)}</span></td>
      <td><button class="btn btn-sm btn-light" data-on-click="slipFee('${SESSION.refId}','${f.m}')">🧾 Slip</button></td></tr>`).join("") || '<tr><td colspan="6"><div class="empty"><span class="ic">🧾</span>Belum ada fee mengajar dalam 6 bulan terakhir.</div></td></tr>'}
  </tbody></table></div>
  <p style="font-size:12px;color:var(--muted);margin-top:10px">Catatan: jumlah siswa bulan lalu dihitung dari status siswa (mulai/berhenti ditagih) yang tercatat di sistem.</p></div>`;
};


// Aksi kecil yang dulu ditulis sebagai fungsi inline di atribut onclick (dipindah agar CSP ketat).
function hapusJenis(i){ DB.jenisKelas.splice(i,1); closeModal(); toast('Jenis dihapus.'); go('kelas'); }
function hapusLevel(i){ DB.levels.splice(i,1); closeModal(); toast('Level dihapus.'); go('kelas'); }
function simpanJam(id){ const k=getKelas(id); const jm=readJam(); if(!jm) return; if(k){ const b=bentrokJadwal({...k,...jm}); Object.assign(k,jm); if(b.length) toast('⚠️ '+b[0]); else toast('Jam diperbarui ✓'); } closeModal(); go('kelas'); }

// Hal yang menunggu tindakan pengguna ini (konfirmasi bayar, persetujuan, tutup buku).
function tugasMenunggu(){
  const items=[];
  const kf=(DB.konfirmasi||[]).filter(k=>k.status==="menunggu").length;
  if(kf && canDo("confirmPay")) items.push(`<a href="#" data-on-click="go('konfirmasi');return false">${kf} konfirmasi pembayaran dari orang tua</a>`);
  const ap=(DB.fin.expenses||[]).filter(e=>!e.void&&e.approval&&e.approval.status==="pending"&&e.approval.requestedBy!==ME.id).length;
  if(ap && canDo("approve")) items.push(`<a href="#" data-on-click="go('tutupbuku');return false">${ap} pembayaran founder menunggu persetujuan</a>`);
  const prev=previousMonths(bulanIni,1);
  if(canDo("closeBooks") && Number(iso(today).slice(8,10))>=5 && !isLocked(prev)) items.push(`<a href="#" data-on-click="go('tutupbuku');return false">Buku ${esc(monthLabelID(prev))} belum ditutup</a>`);
  return items.length?`<div class="card" style="border-left:4px solid var(--gold)"><b>📌 Perlu tindakan:</b><ul style="margin:6px 0 0 18px;font-size:13px;line-height:1.8">${items.map(i=>`<li>${i}</li>`).join("")}</ul></div>`:"";
}


/* ===== finance.js ===== */
const HDJUNIOR_LOGO = HD_LOGO;
const fmt = n => new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(Number(n||0));
const idr = n => fmt(n).replace(/\s/g,' ');
// Tanggal lokal (bukan UTC) — dihitung dari helper course `iso()`.
const todayStr = iso(new Date());
const monthNow = todayStr.slice(0,7);
// HDJUNIOR_EXPLICIT_DOM_BINDINGS_START
// Explicit element references for consistent behavior across browsers.
const mStudents = document.getElementById('mStudents');
const mIncome = document.getElementById('mIncome');
const mIncomeBreakdown = document.getElementById('mIncomeBreakdown');
const mUnpaid = document.getElementById('mUnpaid');
const mReceivable = document.getElementById('mReceivable');
const mCollection = document.getElementById('mCollection');
const mExpense = document.getElementById('mExpense');
const mCashBalance=document.getElementById('mCashBalance');
const mCashStatus=document.getElementById('mCashStatus');
const mFounderDue=document.getElementById('mFounderDue');
const mFounderSafe=document.getElementById('mFounderSafe');
const sumFounderTotalDue=document.getElementById('sumFounderTotalDue');
const sumFounderPaid=document.getElementById('sumFounderPaid');
const sumFounderOutstanding=document.getElementById('sumFounderOutstanding');
const sumFounderSafe=document.getElementById('sumFounderSafe');
const cashBalance=document.getElementById('cashBalance');
const cashIncomeAll=document.getElementById('cashIncomeAll');
const cashOperationalCarryoverAll=document.getElementById('cashOperationalCarryoverAll');
const cashExpenseAll=document.getElementById('cashExpenseAll');
const fundTeachingDue=document.getElementById('fundTeachingDue');
const fundTeachingAdvance=document.getElementById('fundTeachingAdvance');
const fundTeachingUnfunded=document.getElementById('fundTeachingUnfunded');
const fundOpexBalance=document.getElementById('fundOpexBalance');
const fundGrowthBalance=document.getElementById('fundGrowthBalance');
const fundMgmtBalance=document.getElementById('fundMgmtBalance');
const fundProfitBalance=document.getElementById('fundProfitBalance');
const fundProfitSafe=document.getElementById('fundProfitSafe');
const sumNetCash = document.getElementById('sumNetCash');
const sumCashInMonth = document.getElementById('sumCashInMonth');
const sumCashOutMonth = document.getElementById('sumCashOutMonth');
const sumIncome = document.getElementById('sumIncome');
const sumSppIncome = document.getElementById('sumSppIncome');
const sumSppCollected = document.getElementById('sumSppCollected');
const sumRegistrationIncome = document.getElementById('sumRegistrationIncome');
const sumModuleIncome = document.getElementById('sumModuleIncome');
const sumRegistrationMargin = document.getElementById('sumRegistrationMargin');
const sumRegistrationProfitReady = document.getElementById('sumRegistrationProfitReady');
const sumModuleMargin = document.getElementById('sumModuleMargin');
const sumModuleProfitReady = document.getElementById('sumModuleProfitReady');
const sumProductProfitReady = document.getElementById('sumProductProfitReady');
const sumOtherIncome = document.getElementById('sumOtherIncome');
const sumTeaching = document.getElementById('sumTeaching');
const sumTeachingPaid = document.getElementById('sumTeachingPaid');
const sumTeachingOutstanding = document.getElementById('sumTeachingOutstanding');
const sumTeachingFromSpp = document.getElementById('sumTeachingFromSpp');
const sumTeachingAdvance = document.getElementById('sumTeachingAdvance');
const sumTeachingUnfunded = document.getElementById('sumTeachingUnfunded');
const sumRegistrationCost = document.getElementById('sumRegistrationCost');
const sumModuleCost = document.getElementById('sumModuleCost');
const sumExpenseTotal = document.getElementById('sumExpenseTotal');
const sumBusinessExpense = document.getElementById('sumBusinessExpense');
const sumOpex = document.getElementById('sumOpex');
const sumGrowth = document.getElementById('sumGrowth');
const sumMgmt = document.getElementById('sumMgmt');
const sumMgmtPaid = document.getElementById('sumMgmtPaid');
const sumMgmtOutstanding = document.getElementById('sumMgmtOutstanding');
const sumProfit = document.getElementById('sumProfit');
const sumProfitReady = document.getElementById('sumProfitReady');
const sumProfitSafe = document.getElementById('sumProfitSafe');
const sumProfitHeld = document.getElementById('sumProfitHeld');
const budgetBars = document.getElementById('budgetBars');
const pType = document.getElementById('pType');
const pStudentWrap = document.getElementById('pStudentWrap');
const pStudent = document.getElementById('pStudent');
const pMonthWrap = document.getElementById('pMonthWrap');
const pMonth = document.getElementById('pMonth');
const pFulfilledWrap = document.getElementById('pFulfilledWrap');
const pFulfilled = document.getElementById('pFulfilled');
const pAmount = document.getElementById('pAmount');
const pDate = document.getElementById('pDate');
const pMethod = document.getElementById('pMethod');
const pTitle = document.getElementById('pTitle');
const pNote = document.getElementById('pNote');
const paymentSaveBtn = document.getElementById('paymentSaveBtn');
const paymentCancelBtn = document.getElementById('paymentCancelBtn');
const reportMonth = document.getElementById('reportMonth');
const paidCount = document.getElementById('paidCount');
const unpaidCount = document.getElementById('unpaidCount');
const paidAmount = document.getElementById('paidAmount');
const unpaidAmount = document.getElementById('unpaidAmount');
const unpaidList = document.getElementById('unpaidList');
const paymentRows = document.getElementById('paymentRows');
const eDate = document.getElementById('eDate');
const eCategory = document.getElementById('eCategory');
const eAmount = document.getElementById('eAmount');
const eRecipientWrap = document.getElementById('eRecipientWrap');
const eRecipient = document.getElementById('eRecipient');
const ePeriod = document.getElementById('ePeriod');
const eDesc = document.getElementById('eDesc');
const expenseSaveBtn = document.getElementById('expenseSaveBtn');
const expenseCancelBtn = document.getElementById('expenseCancelBtn');
const expenseRows = document.getElementById('expenseRows');
const teachingRows = document.getElementById('teachingRows');
const totalTeachingFee = document.getElementById('totalTeachingFee');
const tfDue = document.getElementById('tfDue');
const tfFromSpp = document.getElementById('tfFromSpp');
const tfAdvance = document.getElementById('tfAdvance');
const tfUnfunded = document.getElementById('tfUnfunded');
const tfPaid = document.getElementById('tfPaid');
const tfBalance = document.getElementById('tfBalance');
const tfPaymentStatus = document.getElementById('tfPaymentStatus');
const tfPaymentWindow = document.getElementById('tfPaymentWindow');
const tfSafePayable = document.getElementById('tfSafePayable');
const tfOpexBefore = document.getElementById('tfOpexBefore');
const tfOpexAfter = document.getElementById('tfOpexAfter');
const managementMonth = document.getElementById('managementMonth');
const managementFeeRows = document.getElementById('managementFeeRows');
const managementIncome = document.getElementById('managementIncome');
const managementTotal = document.getElementById('managementTotal');
const managementReady = document.getElementById('managementReady');
const managementPaid = document.getElementById('managementPaid');
const managementBalance = document.getElementById('managementBalance');
const psIncome = document.getElementById('psIncome');
const psSppIncome = document.getElementById('psSppIncome');
const psSppCollected = document.getElementById('psSppCollected');
const psRegistrationIncome = document.getElementById('psRegistrationIncome');
const psRegistrationMatured = document.getElementById('psRegistrationMatured');
const psModuleIncome = document.getElementById('psModuleIncome');
const psModuleMatured = document.getElementById('psModuleMatured');
const psRegistrationMargin = document.getElementById('psRegistrationMargin');
const psRegistrationProfitReady = document.getElementById('psRegistrationProfitReady');
const psModuleMargin = document.getElementById('psModuleMargin');
const psModuleProfitReady = document.getElementById('psModuleProfitReady');
const psProductProfitReady = document.getElementById('psProductProfitReady');
const psOtherIncome = document.getElementById('psOtherIncome');
const psTeaching = document.getElementById('psTeaching');
const psRegistrationCost = document.getElementById('psRegistrationCost');
const psModuleCost = document.getElementById('psModuleCost');
const psOpex = document.getElementById('psOpex');
const psGrowth = document.getElementById('psGrowth');
const psMgmt = document.getElementById('psMgmt');
const psOther = document.getElementById('psOther');
const psProfit = document.getElementById('psProfit');
const psProfitReady = document.getElementById('psProfitReady');
const psProfitHeld = document.getElementById('psProfitHeld');
const founderCompRows = document.getElementById('founderCompRows');
const founderPotential=document.getElementById('founderPotential');
const founderPaidTotal=document.getElementById('founderPaidTotal');
const founderOutstandingTotal=document.getElementById('founderOutstandingTotal');
const founderCashAvailable=document.getElementById('founderCashAvailable');
const founderRegularTeacherDue=document.getElementById('founderRegularTeacherDue');
const founderTeachingAdvance=document.getElementById('founderTeachingAdvance');
const founderProtectedFunds=document.getElementById('founderProtectedFunds');
const founderTeachingSafe=document.getElementById('founderTeachingSafe');
const founderMgmtSafe=document.getElementById('founderMgmtSafe');
const founderProfitPaid=document.getElementById('founderProfitPaid');
const founderProfitSafe=document.getElementById('founderProfitSafe');
const founderSafeTotal=document.getElementById('founderSafeTotal');
const founderPendingTotal=document.getElementById('founderPendingTotal');
const closingStatus=document.getElementById('closingStatus');
const closingOpenDate=document.getElementById('closingOpenDate');
const closingRegularProfit=document.getElementById('closingRegularProfit');
const closingArrearsProfit=document.getElementById('closingArrearsProfit');
const closingCarryProfit=document.getElementById('closingCarryProfit');
const closingEligibleProfit=document.getElementById('closingEligibleProfit');
const closingPaidProfit=document.getElementById('closingPaidProfit');
const closingSafeProfit=document.getElementById('closingSafeProfit');
const closingArrearsNote=document.getElementById('closingArrearsNote');
const profitAdvice = document.getElementById('profitAdvice');
const printReportMonth = document.getElementById('printReportMonth');
const reportPreset = document.getElementById('reportPreset');
const reportNote = document.getElementById('reportNote');
const rSummary = document.getElementById('rSummary');
const rCollection = document.getElementById('rCollection');
const rBudget = document.getElementById('rBudget');
const rTeaching = document.getElementById('rTeaching');
const rGrowth = document.getElementById('rGrowth');
const rProfit = document.getElementById('rProfit');
const rUnpaid = document.getElementById('rUnpaid');
const rIncomeDetail = document.getElementById('rIncomeDetail');
const rExpenseDetail = document.getElementById('rExpenseDetail');
const rStudentList = document.getElementById('rStudentList');
const setSpp = document.getElementById('setSpp');
const setFounderFee = document.getElementById('setFounderFee');
const setRegularFee = document.getElementById('setRegularFee');
const setOpex = document.getElementById('setOpex');
const setGrowth = document.getElementById('setGrowth');
const setMgmt = document.getElementById('setMgmt');
const setOpeningBalance = document.getElementById('setOpeningBalance');
// HDJUNIOR_EXPLICIT_DOM_BINDINGS_END



// ================================================================
// JEMBATAN DATA: modul keuangan membaca siswa & pengajar langsung dari
// data Course (DB.siswa, DB.tutor, DB.kelas). Transaksi keuangan
// disimpan di DB.fin. Jadi data siswa/tutor cukup diinput sekali.
// ================================================================
const FIN_DEFAULT_SETTINGS = {
  spp:250000, founderFee:65000, regularFee:60000,
  hannyShare:50, opex:15, growth:10, mgmt:5, mgmtHannyShare:50, openingBalance:0
};
let state = {teachers:[],students:[],payments:[],expenses:[],settings:{...FIN_DEFAULT_SETTINGS}};
let editingPaymentId = null;
let editingExpenseId = null;

// Normalisasi data keuangan (dipakai saat memuat data & impor backup lama).
function normalizeFin(fin){
  fin = fin && typeof fin==='object' ? fin : {};
  fin.payments = Array.isArray(fin.payments) ? fin.payments : [];
  fin.expenses = Array.isArray(fin.expenses) ? fin.expenses : [];
  const st = {...FIN_DEFAULT_SETTINGS, ...(fin.settings||{})};
  ['spp','founderFee','regularFee','hannyShare','opex','growth','mgmt','mgmtHannyShare','openingBalance'].forEach(k=>{
    const v = Number(st[k]); st[k] = Number.isFinite(v) ? v : FIN_DEFAULT_SETTINGS[k];
  });
  // Versi baru: Dana Cadangan dihapus sepenuhnya. Nilai legacy diabaikan.
  delete st.reserve;
  fin.settings = st;
  fin.payments.forEach(p=>{
    if(!p.type)p.type='SPP';
    if(p.title===undefined)p.title='';
    // Data Pendaftaran lama dianggap sudah dipenuhi agar histori lama tidak mendadak tertahan.
    if(p.type==='Pendaftaran' && p.fulfilled===undefined)p.fulfilled=true;
    if(p.type==='Modul' && p.fulfilled===undefined)p.fulfilled=false;
    if(['Pendaftaran','Modul'].includes(p.type) && p.fulfilled===true && !p.fulfilledDate)p.fulfilledDate=p.date;
  });
  fin.expenses.forEach(e=>{ if(!e.period)e.period=monthOf(e.date); });
  return fin;
}

// Bangun ulang tampilan siswa/pengajar versi keuangan dari data Course.
function syncFinance(){
  DB.fin = normalizeFin(DB.fin);
  state.payments = DB.fin.payments;
  state.expenses = DB.fin.expenses;
  state.settings = DB.fin.settings;
  state.teachers = DB.tutor.map(t=>({
    id:t.id, name:t.nama, type:t.jenis==='founder'?'founder':'regular',
    fee:Number(t.feeSiswa ?? (t.jenis==='founder'?state.settings.founderFee:state.settings.regularFee))||0,
    active:t.status==='Aktif', note:t.spesialisasi||''
  }));
  state.students = DB.siswa.map(s=>{
    const k = getKelas(s.kelasId);
    return {
      id:s.id, name:s.nama, className:k?.nama||'', teacherId:k?.tutorId||'',
      fee:Math.max(0,(Number(s.spp)||0)-(Number(s.diskon)||0)), free:Number(s.diskon)>0&&Number(s.diskon)>=Number(s.spp), active:s.status==='Aktif'||s.status==='Cuti', leaves:cutiToLeaves(s), note:'',
      startMonth:/^\d{4}-\d{2}$/.test(s.mulaiSpp||'')?s.mulaiSpp:'',
      endMonth:/^\d{4}-\d{2}$/.test(s.berhentiSpp||'')?s.berhentiSpp:''
    };
  });
}
function save(){ persist(); }
// Periode cuti siswa → bulan tanpa tagihan. Cuti terbuka berlaku sampai rencana akhir (bila diisi) atau seterusnya.
function cutiToLeaves(s){ return (Array.isArray(s.cuti)?s.cuti:[]).filter(c=>c&&/^\d{4}-\d{2}$/.test(c.dari||'')).map(c=>({from:c.dari,to:c.sampai||c.rencanaSampai||''})); }
// Bagi nominal SPP ke bulan berurutan mulai bulan m: isi sisa tagihan tiap bulan; kelebihan
// menjadi pembayaran di muka untuk bulan-bulan berikutnya (maks. 24 bulan).
function nextMonthOf(m){ const [y,mo]=m.split("-").map(Number); const d=new Date(y,mo,1); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`; }
function sppAllocation(studentId, m, amount){
  const st=state.students.find(x=>x.id===studentId); const out=[]; let left=Number(amount)||0, mm=m;
  const sisaOf=mo=>{ const t=statusForStudent(st,mo); return Math.max(0,t.due-t.paid); };
  if(!st) return {parts:[{month:m,amount:left}], over:0, firstSisa:left};
  const firstSisa=sisaOf(m);
  for(let i=0;i<24 && left>0;i++){
    const take=Math.min(left, sisaOf(mm));
    if(take>0){ out.push({month:mm, amount:take}); left-=take; }
    mm=nextMonthOf(mm);
  }
  if(left>0){ if(out.length) out[out.length-1].amount+=left; else out.push({month:m,amount:left}); }
  return {parts:out, over:Math.max(0,Number(amount)-firstSisa), firstSisa};
}
function fuid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
// Mesin hitung keuangan ada di server/shared/finance-core.js (dipakai juga oleh server).
const FC = createFinanceCore({ state, today: () => todayStr, defaultMonth: () => finMonth() });
Object.assign(globalThis, FC);
function finMonth(){return document.getElementById('reportMonth')?.value||monthNow}

function initDates(){
  document.getElementById('pDate').value=todayStr;
  document.getElementById('eDate').value=todayStr;
  document.getElementById('pMonth').value=monthNow;
  if(document.getElementById('pType'))document.getElementById('pType').value='SPP';
  document.getElementById('reportMonth').value=monthNow;
  const prm=document.getElementById('printReportMonth'); if(prm) prm.value=monthNow;
  if(document.getElementById('managementMonth'))document.getElementById('managementMonth').value=monthNow;
  if(typeof populateExpenseRecipient==='function')populateExpenseRecipient('');
}
// Pilihan siswa di form pemasukan: siswa aktif + siswa transaksi yang sedang diedit
// (agar transaksi siswa nonaktif tetap bisa diedit tanpa kehilangan relasinya).
function renderPaymentStudentOptions(selectedId){
  const cur = selectedId!==undefined ? selectedId : pStudent.value;
  const list = state.students.filter(s=>s.active || s.id===cur).sort((a,b)=>a.name.localeCompare(b.name));
  pStudent.innerHTML='<option value="">-- Tidak terkait siswa --</option>'+list.map(s=>`<option value="${s.id}">${esc(s.name)}${s.className?' — '+esc(s.className):''}${s.active?'':' (nonaktif)'}</option>`).join('');
  if(cur && list.some(s=>s.id===cur)) pStudent.value=cur;
}
function syncIncomeAmount(){
  if(pType.value==='SPP' && pStudent.value){
    const st=state.students.find(x=>x.id===pStudent.value);
    if(st)pAmount.value=sppDueOf(st);
  }
}
function syncIncomeFormType(){
  const type=pType.value;
  const isSpp=type==='SPP';
  const isProduct=['Pendaftaran','Modul'].includes(type);
  pMonthWrap.style.display=isSpp?'':'none';
  if(pFulfilledWrap)pFulfilledWrap.style.display=isProduct?'':'none';
  if(isSpp){
    pTitle.value='SPP';
    syncIncomeAmount();
  }else if(type==='Pendaftaran'){
    if(pTitle.value==='SPP'||pTitle.value==='Pembayaran Modul'||!pTitle.value)pTitle.value='Biaya Pendaftaran';
    if(!editingPaymentId){pAmount.value='';if(pFulfilled)pFulfilled.value='false';}
  }else if(type==='Modul'){
    if(pTitle.value==='SPP'||pTitle.value==='Biaya Pendaftaran'||!pTitle.value)pTitle.value='Pembayaran Modul Tambahan';
    if(!editingPaymentId){pAmount.value='';if(pFulfilled)pFulfilled.value='false';}
  }else{
    if(['SPP','Biaya Pendaftaran','Pembayaran Modul','Pembayaran Modul Tambahan'].includes(pTitle.value)||!pTitle.value)pTitle.value='Saldo operasional bulan sebelumnya';
    if(!editingPaymentId)pAmount.value='';
  }
}
function savePayment(){
  const type=pType.value;
  if((type==='SPP'||type==='Pendaftaran'||type==='Modul')&&!pStudent.value)return toast('Pilih siswa untuk pemasukan '+type+'.');
  if(type==='SPP'&&!pMonth.value)return toast('Pilih bulan SPP.');
  if(!pDate.value||!pAmount.value)return toast('Lengkapi tanggal dan nominal.');
  if(Number(pAmount.value)<=0)return toast('Nominal harus lebih dari 0.');
  if(type==='Pemasukan Lainnya'&&!pTitle.value.trim())return toast('Isi keterangan saldo operasional bawaan.');
  const isProduct=['Pendaftaran','Modul'].includes(type);
  const oldPayment=editingPaymentId?state.payments.find(x=>x.id===editingPaymentId):null;
  const fulfilled=isProduct?(pFulfilled.value==='true'):true;
  const fulfilledDate=isProduct&&fulfilled?(oldPayment?.fulfilledDate||todayStr):'';
  const obj={id:editingPaymentId||fuid(),type,studentId:pStudent.value||'',month:type==='SPP'?pMonth.value:'',title:pTitle.value.trim(),amount:Number(pAmount.value),date:pDate.value,method:pMethod.value,note:pNote.value.trim(),fulfilled,fulfilledDate};
  if(oldPayment?.receiptNo) obj.receiptNo=oldPayment.receiptNo;
  // SPP melebihi sisa tagihan: peringatkan sekali, lalu kelebihannya dicatat sebagai bayar di muka.
  if(type==='SPP' && !editingPaymentId){
    const al=sppAllocation(obj.studentId,obj.month,obj.amount);
    if(al.over>0){
      if(savePayment._warned!==JSON.stringify([obj.studentId,obj.month,obj.amount])){
        savePayment._warned=JSON.stringify([obj.studentId,obj.month,obj.amount]);
        return toast(al.firstSisa===0?`SPP ${obj.month} sudah lunas. Tekan Simpan lagi untuk mencatat sebagai bayar di muka bulan berikutnya.`:`Nominal melebihi sisa tagihan (${rupiah(al.firstSisa)}). Tekan Simpan lagi: kelebihan ${rupiah(al.over)} dicatat sebagai bayar di muka.`);
      }
      savePayment._warned=null;
      al.parts.forEach((p,i)=>state.payments.push({...obj,id:i?fuid():obj.id,month:p.month,amount:p.amount,note:[obj.note,i?'bayar di muka':''].filter(Boolean).join(' · ')}));
      save();clearPaymentForm();renderAll();
      return toast(`Dicatat untuk ${al.parts.length} bulan: ${al.parts.map(p=>p.month).join(', ')} ✓`);
    }
  }
  if(editingPaymentId){
    const i=state.payments.findIndex(x=>x.id===editingPaymentId);
    if(i>=0)state.payments[i]=obj;
  }else state.payments.push(obj);
  save();clearPaymentForm();renderAll();
}
function clearPaymentForm(){
  editingPaymentId=null;
  pType.value='SPP';pMonth.value=reportMonth.value||monthNow;pDate.value=todayStr;pMethod.value='Transfer';pTitle.value='SPP';pNote.value='';
  if(pFulfilled)pFulfilled.value='false';
  if(pStudent.options.length)pStudent.selectedIndex=0;
  pAmount.value=state.settings.spp;
  syncIncomeFormType();
  paymentSaveBtn.textContent='Simpan Pemasukan';paymentCancelBtn.style.display='none';
}
function editPayment(id){
  const p=state.payments.find(x=>x.id===id);if(!p)return;
  editingPaymentId=id;pType.value=paymentType(p);renderPaymentStudentOptions(p.studentId||'');pMonth.value=p.month||monthNow;pAmount.value=p.amount;pDate.value=p.date;pMethod.value=p.method;pTitle.value=p.title||'';pNote.value=p.note||'';
  if(pFulfilled)pFulfilled.value=String(p.fulfilled===true);
  syncIncomeFormType();pAmount.value=p.amount;if(pFulfilled)pFulfilled.value=String(p.fulfilled===true);
  paymentSaveBtn.textContent='Update Pemasukan';paymentCancelBtn.style.display='';
  pType.scrollIntoView({behavior:'smooth',block:'center'});
}
// Transaksi keuangan tidak dihapus, melainkan DIBATALKAN (void) dengan alasan — jejaknya tetap ada.
// (Perbaikan: versi lama menghapus dari salinan array sehingga penghapusan tidak pernah tersimpan.)
function deletePayment(id){ voidTransaction('payments',id); }
function voidTransaction(kind,id){
  const list = kind==='payments' ? DB.fin.payments : DB.fin.expenses;
  const x = list.find(r=>r.id===id); if(!x) return;
  openModal(`<h3>Batalkan transaksi?</h3>
    <p style="font-size:13px;color:var(--muted);margin-bottom:10px">${esc(x.date)} · ${esc(kind==='payments'?paymentTypeLabel(paymentType(x)):x.category)} · <b>${idr(x.amount)}</b>. Transaksi tidak dihapus, tetapi ditandai <b>dibatalkan</b> dan tidak lagi dihitung. Alasan tercatat di jejak audit.</p>
    <div class="field"><label>Alasan pembatalan (wajib)</label><input id="void_reason" placeholder="mis. salah input nominal"></div>
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-danger" data-on-click="confirmVoid('${kind}','${esc(id)}')">Batalkan Transaksi</button></div>`);
}
function confirmVoid(kind,id){
  const reason=$('void_reason').value.trim();
  if(reason.length<4){ toast('Tulis alasan pembatalan.'); return; }
  const list = kind==='payments' ? DB.fin.payments : DB.fin.expenses;
  const x = list.find(r=>r.id===id); if(!x) return;
  x.void={at:new Date().toISOString(), by:(typeof ME!=='undefined'&&ME?ME.email||ME.name:''), reason};
  closeModal(); save(); if(kind==='expenses') clearExpenseForm(); renderAll(); toast('Transaksi dibatalkan.');
}

function receiptNumber(studentId, month){
  const clean=(studentId||'').replace(/[^a-z0-9]/gi,'').slice(-5).toUpperCase();
  return `HDJ-${(month||'').replace('-','')}-${clean||'00000'}`;
}

function generateReceipt(studentId, month){
  const s=state.students.find(x=>x.id===studentId);
  if(!s)return toast('Data siswa tidak ditemukan.');
  const pays=state.payments.filter(p=>!p.void && paymentType(p)==='SPP' && p.studentId===studentId && p.month===month).sort((a,b)=>a.date.localeCompare(b.date));
  const total=pays.reduce((a,b)=>a+Number(b.amount||0),0);
  const due=sppDueOf(s);
  if(total<due)return toast('Bukti pelunasan hanya dapat dibuat setelah SPP bulan tersebut lunas.');
  const last=pays[pays.length-1];
  const methods=[...new Set(pays.map(p=>p.method).filter(Boolean))].join(', ') || '-';
  const notes=pays.map(p=>p.note).filter(Boolean).join('; ');
  const monthLabel=new Date(month+'-01T00:00:00').toLocaleDateString('id-ID',{month:'long',year:'numeric'});
  const paidDates=pays.map(p=>new Date(p.date+'T00:00:00').toLocaleDateString('id-ID')).join(', ');
  const receipt=pays.map(p=>p.receiptNo).filter(Boolean).join(', ')||receiptNumber(studentId,month);
  const win=window.open('','_blank','width=760,height=900');
  if(!win)return toast('Browser memblokir jendela bukti pembayaran. Izinkan pop-up untuk aplikasi ini.');
  win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${receipt}</title>
  <style>
  *{box-sizing:border-box} body{font-family:Arial,Helvetica,sans-serif;margin:0;background:#eef3f8;color:#10233f}
  .wrap{max-width:700px;margin:28px auto;background:#fff;padding:34px 40px;border:1px solid #cfdae6;border-radius:14px}
  .head{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;border-bottom:2px solid #163a63;padding-bottom:18px}
  .logo{width:126px;height:auto} h1{font-size:20px;margin:0 0 5px;color:#0d2745} .muted{font-size:12px;color:#66758a}
  .receipt-no{text-align:right;font-size:12px;line-height:1.6} .title{text-align:center;font-weight:700;font-size:18px;margin:26px 0 20px}
  table{width:100%;border-collapse:collapse} td{padding:9px 5px;border-bottom:1px solid #dde5ee;font-size:14px} td:first-child{width:38%;color:#52657b}
  .amount{font-size:19px;font-weight:700;color:#0d2745} .status{display:inline-block;border:1px solid #276749;color:#276749;border-radius:999px;padding:4px 10px;font-size:12px}
  .foot{margin-top:28px;padding-top:16px;border-top:1px solid #dde5ee;font-size:11px;color:#66758a;line-height:1.6}
  .actions{max-width:700px;margin:0 auto 24px;display:flex;gap:8px;justify-content:flex-end}
  button{border:0;background:#163a63;color:#fff;padding:10px 15px;border-radius:8px;cursor:pointer}
  @media print{body{background:#fff} .wrap{margin:0;border:0;border-radius:0;max-width:none} .actions{display:none}}
  </style></head><body>
  <div class="wrap">
    <div class="head">
      <div><img class="logo" src="${HDJUNIOR_LOGO}" alt="HD Junior Course"></div>
      <div class="receipt-no"><b>No. Bukti</b><br>${receipt}<br><span class="status">LUNAS</span></div>
    </div>
    <div class="title">BUKTI PEMBAYARAN SPP</div>
    <table>
      <tr><td>Nama Siswa</td><td><b>${esc(s.name)}</b></td></tr>
      <tr><td>Kelas / Grup</td><td>${esc(s.className||'-')}</td></tr>
      <tr><td>Periode SPP</td><td>${esc(monthLabel)}</td></tr>
      <tr><td>Tanggal Pembayaran</td><td>${esc(paidDates)}</td></tr>
      <tr><td>Metode Pembayaran</td><td>${esc(methods)}</td></tr>
      <tr><td>Total Dibayar</td><td class="amount">${idr(total)}</td></tr>
      <tr><td>Tagihan SPP</td><td>${idr(due)}</td></tr>
      <tr><td>Catatan</td><td>${esc(notes||'-')}</td></tr>
    </table>
    <div class="foot">
      Bukti pembayaran ini dibuat melalui HD Junior Finance dan merupakan catatan pembayaran SPP HD Junior Course.
      Simpan bukti ini untuk arsip pembayaran.
    </div>
  </div>
  <div class="actions"><button data-print="1">Cetak / Simpan PDF</button></div>
  </body></html>`);
  win.document.close(); bindPopupPrint(win);
}

function generateGeneralReceipt(paymentId){
  const p=state.payments.find(x=>x.id===paymentId);if(!p)return toast('Data pemasukan tidak ditemukan.');
  const st=state.students.find(x=>x.id===p.studentId);
  const type=paymentType(p);
  const receipt=p.receiptNo||('HDJ-'+p.date.replaceAll('-','')+'-'+p.id.slice(-5).toUpperCase());
  const win=window.open('','_blank','width=760,height=900');
  if(!win)return toast('Browser memblokir jendela bukti pembayaran. Izinkan pop-up untuk aplikasi ini.');
  win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${receipt}</title><style>
  *{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;margin:0;background:#eef3f8;color:#10233f}.wrap{max-width:700px;margin:28px auto;background:#fff;padding:34px 40px;border:1px solid #cfdae6;border-radius:14px}.head{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;border-bottom:2px solid #163a63;padding-bottom:18px}.logo{width:126px;height:auto}.receipt-no{text-align:right;font-size:12px;line-height:1.6}.title{text-align:center;font-weight:700;font-size:18px;margin:26px 0 20px}table{width:100%;border-collapse:collapse}td{padding:9px 5px;border-bottom:1px solid #dde5ee;font-size:14px}td:first-child{width:38%;color:#52657b}.amount{font-size:19px;font-weight:700;color:#0d2745}.status{display:inline-block;border:1px solid #276749;color:#276749;border-radius:999px;padding:4px 10px;font-size:12px}.foot{margin-top:28px;padding-top:16px;border-top:1px solid #dde5ee;font-size:11px;color:#66758a;line-height:1.6}.actions{max-width:700px;margin:0 auto 24px;display:flex;gap:8px;justify-content:flex-end}button{border:0;background:#163a63;color:#fff;padding:10px 15px;border-radius:8px;cursor:pointer}@media print{body{background:#fff}.wrap{margin:0;border:0;border-radius:0;max-width:none}.actions{display:none}}
  </style></head><body><div class="wrap"><div class="head"><img class="logo" src="${HDJUNIOR_LOGO}" alt="HD Junior Course"><div class="receipt-no"><b>No. Bukti</b><br>${receipt}<br><span class="status">DITERIMA</span></div></div><div class="title">BUKTI PEMBAYARAN</div><table>
  <tr><td>Jenis Pembayaran</td><td><b>${esc(paymentTypeLabel(type))}</b></td></tr>
  <tr><td>Nama Siswa / Sumber</td><td>${esc(st?.name||p.title||'-')}</td></tr>
  <tr><td>Kelas / Grup</td><td>${esc(st?.className||'-')}</td></tr>
  <tr><td>Keterangan</td><td>${esc(p.title||type)}</td></tr>
  <tr><td>Tanggal Pembayaran</td><td>${esc(new Date(p.date+'T00:00:00').toLocaleDateString('id-ID'))}</td></tr>
  <tr><td>Metode Pembayaran</td><td>${esc(p.method||'-')}</td></tr>
  <tr><td>Total Dibayar</td><td class="amount">${idr(p.amount)}</td></tr>
  <tr><td>Catatan</td><td>${esc(p.note||'-')}</td></tr>
  </table><div class="foot">Bukti pembayaran ini dibuat melalui HD Junior Finance dan merupakan catatan penerimaan HD Junior Course.</div></div><div class="actions"><button data-print="1">Cetak / Simpan PDF</button></div></body></html>`);
  win.document.close(); bindPopupPrint(win);
}
// Filter bulan transaksi, diisi dari tombol "lihat" Kas Masuk di dashboard.
let payDateFilter="";
function renderPayments(){
  const m=reportMonth.value||monthNow;
  const fNote=document.getElementById('paymentFilterNote');
  if(fNote){
    fNote.style.display=payDateFilter?'':'none';
    fNote.innerHTML=payDateFilter?`Menampilkan pemasukan bulan <b>${esc(monthLabelID(payDateFilter))}</b> saja. <button class="small" data-on-click="payDateFilter='';renderPayments()">Tampilkan semua</button>`:'';
  }
  const rows=state.payments.filter(p=>!payDateFilter||monthOf(p.date)===payDateFilter).slice().sort((a,b)=>b.date.localeCompare(a.date)).map(p=>{
    const st=state.students.find(x=>x.id===p.studentId);
    const type=paymentType(p);
    if(p.void) return `<tr style="opacity:.55"><td>${esc(p.date)}</td><td>${esc(paymentTypeLabel(type))}</td><td>${esc(st?.name||p.title||'-')}</td><td>${esc(type==='SPP'?(p.month||'-'):(p.title||'-'))}</td><td><s>${idr(p.amount)}</s></td><td>${esc(p.method)}</td><td><span class="badge unpaid">Dibatalkan</span><span class="receipt-badge">${esc(p.void.reason)}</span></td><td></td></tr>`;
    let status='<span class="badge paid">Tercatat</span>';
    let receiptBtn=`<button class="small" data-on-click="generateGeneralReceipt('${p.id}')">Bukti</button>`;
    if(type==='SPP'){
      const sppStatus=st?statusForStudent(st,p.month):{isPaid:false};
      status=sppStatus.isPaid?'<span class="badge paid">Lunas</span>':'<span class="badge unpaid">Belum lunas</span>';
      receiptBtn=sppStatus.isPaid?`<button class="small" data-on-click="generateReceipt('${p.studentId}','${p.month}')">Bukti</button>`:`<button class="small receipt-disabled" disabled>Bukti</button><span class="receipt-badge">setelah lunas</span>`;
    }else if(['Pendaftaran','Modul'].includes(type)){
      status=p.fulfilled===true?'<span class="badge paid">Kewajiban selesai</span>':'<span class="badge unpaid">Profit ditahan</span>';
    }
    const related=st?.name||(p.title||'Pemasukan umum');
    const period=type==='SPP'?(p.month||'-'):(p.title||'-');
    return `<tr><td>${esc(p.date)}${p.receiptNo?`<span class="receipt-badge">${esc(p.receiptNo)}</span>`:''}</td><td>${esc(paymentTypeLabel(type))}</td><td>${esc(related)}</td><td>${esc(period)}</td><td>${idr(p.amount)}</td><td>${esc(p.method)}</td><td>${status}</td><td>${receiptBtn} <button class="small" data-on-click="editPayment('${p.id}')">Edit</button> <button class="small" title="Riwayat" data-on-click="riwayat('payments','${p.id}','${esc(p.receiptNo||'Pemasukan')}')">🕘</button> <button class="small danger" data-on-click="deletePayment('${p.id}')">Hapus</button></td></tr>`;
  }).join('');
  paymentRows.innerHTML=rows||'<tr><td colspan="8" class="muted">Belum ada pemasukan.</td></tr>';
  let paid=0,unpaid=0,paidAmt=0,unpaidAmt=0,list=[];
  activeStudents(m).forEach(st=>{
    const stat=statusForStudent(st,m);paidAmt+=stat.paid;
    if(stat.isPaid)paid++;else{unpaid++;unpaidAmt+=Math.max(0,stat.due-stat.paid);list.push(`${esc(st.name)} — sisa ${idr(Math.max(0,stat.due-stat.paid))}`)}
  });
  paidCount.textContent=paid;unpaidCount.textContent=unpaid;paidAmount.textContent=idr(paidAmt);unpaidAmount.textContent=idr(unpaidAmt);
  unpaidList.innerHTML=list.length?list.map(x=>`<div style="margin-bottom:5px">${x}</div>`).join(''):'Semua siswa aktif sudah lunas.';
}
function markAllStatus(){renderAll()}
function syncExpensePeriodFromDate(){
  if(!eDate?.value||!ePeriod)return;
  // Default laporan mengikuti bulan tanggal transaksi. Pengguna tetap boleh mengubah manual
  // jika biaya dibayar bulan ini tetapi secara ekonomi terkait periode lain.
  ePeriod.value=monthOf(eDate.value);
}
// Petunjuk singkat per pos pengeluaran (klasifikasi yang benar memudahkan laporan & Dana Usaha).
const CAT_HINTS={
  'Operasional':'⚙️ <b>Operasional</b> — kebutuhan rutin agar kelas berjalan: iuran kebersihan/fasilitas, ATK, bahan habis pakai kelas, administrasi, langganan alat/layanan rutin. Dibiayai Dana Usaha.',
  'Marketing & Promotion':'🚀 <b>Growth</b> — iklan, promosi, konten, akuisisi siswa baru. Dibiayai Dana Usaha.',
  'Academic Development':'🚀 <b>Growth</b> — pengembangan kurikulum/program & materi belajar. Dibiayai Dana Usaha.',
  'Student Activities':'🚀 <b>Growth</b> — kegiatan siswa untuk retensi & reputasi (event, lomba, outing). Dibiayai Dana Usaha.',
  'System & Teacher Development':'🚀 <b>Growth</b> — pelatihan guru, pengembangan profesional, perbaikan sistem strategis. Dibiayai Dana Usaha.',
  'Aset & Investasi':'🏷️ <b>Aset / Investasi</b> — barang tahan lama: TV, laptop, printer, mebel, perangkat. Bukan Operasional/Growth. Dibiayai Dana Usaha/kas utama; nominal besar perlu persetujuan bersama.',
  'Lainnya':'📦 <b>Lainnya</b> — kebutuhan usaha lain yang disetujui dan tidak masuk pos di atas. Dibiayai Dana Usaha.',
  'Paket Pendaftaran (Kaos & Modul)':'🎒 Biaya langsung paket pendaftaran (kaos + modul awal) — dihitung terhadap pendapatan pendaftaran.',
  'Cetak Modul':'📘 Biaya langsung cetak modul tambahan — dihitung terhadap pendapatan modul.',
  'Teaching Fee':'👩‍🏫 Pembayaran hak mengajar (penuh sesuai jumlah siswa × rate). Kekurangan SPP ditalangi kas usaha & pulih saat tunggakan masuk.',
  'Management Fee':'🧭 Pembayaran Management Fee founder (porsi % dari tagihan SPP periode), terpisah dari Teaching Fee.',
  'Profit Sharing':'🤝 Pembayaran Profit Sharing founder sesuai perhitungan closing periode.'
};
function renderExpenseHelpers(){
  if(!window.eCatHint)return;
  eCatHint.innerHTML=CAT_HINTS[eCategory.value]||'';
  const amount=Number(eAmount.value||0), period=ePeriod?.value||monthOf(eDate.value||todayStr);
  eCashImpact.innerHTML=amount>0?cashImpactHtml(amount,eCategory.value,period):'';
}
document.addEventListener('input',e=>{ if(['eAmount','ePeriod','eDate'].includes(e.target&&e.target.id)) renderExpenseHelpers(); });
// Panel dampak kas sebelum belanja/pembayaran: saldo, kewajiban, Safety Floor, proyeksi (peringatan saja).
function cashImpactInfo(amount,cat,period,excludeId=null){
  const fs=financeStatus(period||monthNow);
  const old=excludeId?Number((state.expenses.find(e=>e.id===excludeId)||{}).amount||0):0;
  const delta=amount-old;
  const isBiz=BUSINESS_CATS.includes(cat);
  const pool=fs.businessBalance;
  const fromPool=isBiz?Math.max(0,Math.min(amount,pool+(excludeId?old:0))):0;
  const fromCash=isBiz?amount-fromPool:0;
  const after=fs.cash-delta;
  const thr=Number(state.settings.approvalThreshold??500000);
  return {fs,delta,isBiz,pool,fromPool,fromCash,after,afterObl:after-fs.obligations,floor:fs.floor.floor,healthy:fs.floor.healthy,
    belowFloor:fs.floor.floor>0&&after<fs.floor.floor,needsApproval:(isBiz&&thr>0&&amount>=thr)||['Profit Sharing','Management Fee'].includes(cat),thr};
}
function cashImpactHtml(amount,cat,period){
  const x=cashImpactInfo(amount,cat,period,editingExpenseId);
  const row=(k,v,st='')=>`<div style="display:flex;justify-content:space-between;gap:10px;padding:3px 0;${st}"><span>${k}</span><b>${v}</b></div>`;
  return `<div class="cash-impact ${x.belowFloor||x.afterObl<0?'warn':''}">
    <div style="font-weight:800;margin-bottom:6px">💡 Dampak ke kas (peringatan, tidak memblokir)</div>
    ${row('Saldo kas saat ini',idr(x.fs.cash))}
    ${row('Kewajiban belum dibayar (fee, mgmt, profit, dana produk)',idr(x.fs.obligations))}
    ${x.isBiz?row('Saldo Dana Usaha',idr(x.pool),x.pool<0?'color:var(--bad)':''):''}
    ${row('Nominal transaksi ini',idr(amount))}
    ${x.isBiz&&x.fromCash>0?row('↳ ditutup dari kas utama (di luar porsi Dana Usaha)',idr(x.fromCash),'color:var(--warn)'):''}
    ${row('Proyeksi kas setelah transaksi',idr(x.after))}
    ${row('Proyeksi kas setelah semua kewajiban',idr(x.afterObl),x.afterObl<0?'color:var(--bad)':'')}
    ${x.floor>0?row('Safety Floor',idr(x.floor),x.belowFloor?'color:var(--bad)':''):row('Safety Floor','belum diatur','color:var(--muted)')}
    ${x.needsApproval?`<div style="margin-top:6px;color:#5B21B6">🤝 Perlu <b>persetujuan bersama</b> pimpinan lain${x.isBiz?` (≥ ${idr(x.thr)})`:''} — baru dihitung setelah disetujui.</div>`:''}
  </div>`;
}
// Peringatan yang harus dikonfirmasi sebelum menyimpan (tidak memblokir).
function confirmExpenseWarnings(warnings,key,impactHtml){
  if(!warnings.length||saveExpense._ok===key){saveExpense._ok=null;return true;}
  openModal(`<h3>⚠️ Periksa sebelum menyimpan</h3><ul style="margin:0 0 12px 18px;font-size:14px;line-height:1.6">${warnings.map(w=>`<li>${w}</li>`).join('')}</ul>${impactHtml||''}
    <p style="font-size:12.5px;color:var(--muted);margin-top:10px">Ini peringatan, bukan larangan. Pimpinan yang berwenang boleh melanjutkan; transaksi tercatat lengkap dengan sumber dananya.</p>
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-primary" data-on-click="saveExpense._ok='${key}';closeModal();saveExpense()">Tetap simpan</button></div>`);
  return false;
}
function saveExpense(){
  if(!eDate.value||!eAmount.value||!eDesc.value.trim())return toast('Lengkapi tanggal, nominal, dan keterangan.');
  const period=ePeriod?.value||monthOf(eDate.value);
  const amount=Number(eAmount.value||0);
  if(amount<=0)return toast('Nominal harus lebih dari 0.');
  const cat=eCategory.value;
  const isFeeCategory=['Teaching Fee','Management Fee','Profit Sharing'].includes(cat);
  const recipientId=isFeeCategory?(eRecipient?.value||''):'';
  if(isFeeCategory&&!recipientId)return toast('Pilih penerima pembayaran agar status hak dan pembayaran ter-update otomatis.');
  const recipientName=recipientId?(teacherById(recipientId)?.name||recipientId):'';
  const warnings=[];
  if(cat==='Teaching Fee'){
    if(!isPaymentWindowReached(period,eDate.value))return toast(`Teaching Fee periode ${period} baru boleh dicatat mulai tanggal 28 (${paymentWindowOpenDate(period)}). Hak Teaching Fee tetap dihitung otomatis sebelumnya, tetapi pembayaran ditahan sampai periode pembayaran dibuka.`);
    const tf=teachingFundingCalc(period);
    const row=teachingCalc(period).rows.find(r=>r.id===recipientId);
    if(!row)return toast('Penerima Teaching Fee tidak ditemukan pada Data Pengajar.');
    const paidRecipient=Math.min(row.fee,teachingPaidByTeacher(period,recipientId,editingExpenseId));
    const outstanding=Math.max(0,row.fee-paidRecipient);
    // Hak Teaching Fee penuh: batasnya hanya sisa hak penerima.
    if(outstanding<=0)return toast(`${row.name} sudah menerima seluruh Teaching Fee periode ${period}.`);
    if(amount>outstanding+0.5)return toast(`Sisa hak Teaching Fee ${row.name} periode ${period} adalah ${idr(outstanding)}.`);
    const paidOther=teachingPaidTotalExcluding(period,editingExpenseId);
    const coveredBySppAndPool=Math.max(0,tf.fromSpp+tf.advance-paidOther);
    if(amount>coveredBySppAndPool+0.5)warnings.push(`Sebagian Teaching Fee (${idr(amount-coveredBySppAndPool)}) ditalangi <b>kas utama</b> karena SPP periode ${period} belum tertagih penuh. Talangan akan pulih otomatis saat tunggakan SPP dibayar.`);
  }
  if(cat==='Management Fee'){
    const f=founderOf(recipientId,period);
    if(!f)return toast('Management Fee hanya dapat dibayarkan kepada founder yang terdaftar (Pengaturan Keuangan → Founder).');
    const mg=managementFeeCalc(period);
    const entitlement=(mg.founders.find(x=>x.tutorId===recipientId)||{ready:0}).ready;
    const outstanding=Math.max(0,entitlement-managementPaidByFounder(period,recipientId,editingExpenseId));
    if(outstanding<=0)return toast(`${recipientName} tidak memiliki sisa Management Fee yang siap dibayar untuk periode ${period}.`);
    if(amount>outstanding+0.5)return toast(`Maksimum Management Fee untuk ${recipientName} periode ${period} adalah ${idr(outstanding)}.`);
  }
  if(cat==='Profit Sharing'){
    if(!isClosingReached(period,eDate.value))return toast(`Profit Sharing periode ${period} baru boleh dicatat mulai tanggal 28 (${paymentWindowOpenDate(period)}). Hak profit tetap dihitung otomatis sebelumnya, tetapi pembayaran ditahan sampai periode pembayaran dibuka.`);
    const f=founderOf(recipientId,period);
    if(!f)return toast('Profit Sharing hanya dapat dibayarkan kepada founder yang terdaftar (Pengaturan Keuangan → Founder).');
    const c=closingProfitCalc(period,editingExpenseId,eDate.value);
    const outs=foundersFor(period).map(x=>({id:x.tutorId,out:Math.max(0,c.eligibleBeforeCurrentPayments*x.profitPct/100-profitPaidByFounder(period,x.tutorId,editingExpenseId))}));
    const outstanding=(outs.find(x=>x.id===recipientId)||{out:0}).out;
    const totalOutstanding=outs.reduce((a,x)=>a+x.out,0);
    if(outstanding<=0)return toast(`${recipientName} tidak memiliki sisa hak Profit Sharing pada closing ${period}.`);
    if(amount>outstanding+0.5)return toast(`Sisa hak Profit Sharing ${recipientName} pada closing ${period} adalah ${idr(outstanding)}.`);
    // Hak dihitung oleh mekanisme yang ada; kondisi kas hanya peringatan (tidak menahan Profit Sharing).
    const recipientSafe=totalOutstanding>0?Math.min(outstanding,c.safeProfit*(outstanding/totalOutstanding)):0;
    if(amount>recipientSafe+0.5)warnings.push(`Nominal melebihi Profit Sharing yang <b>aman menurut kas</b> (${idr(recipientSafe)}) setelah Teaching Fee, Dana Usaha & kewajiban lain. Pembayaran tetap boleh dilanjutkan dengan persetujuan bersama.`);
  }
  const x=cashImpactInfo(amount,cat,period,editingExpenseId);
  if(x.isBiz){
    if(x.fromCash>0)warnings.push(`Saldo Dana Usaha hanya ${idr(Math.max(0,x.pool))}. Kekurangan <b>${idr(x.fromCash)}</b> ditutup dari <b>kas utama (akumulasi)</b> — tidak memotong Profit Sharing periode berjalan.`);
    const bt=reportData(period).businessBudget, ba=reportData(period).businessActual+(editingExpenseId?0:amount);
    if(bt>0&&ba>bt)warnings.push(`Belanja usaha periode ${period} (${idr(ba)}) melewati acuan Dana Usaha ${ratesFor(period).business}% (${idr(bt)}). Acuan ini bukan kuota — boleh dilanjutkan dengan persetujuan.`);
  }
  if(x.belowFloor)warnings.push(`Kas setelah transaksi (${idr(x.after)}) di bawah <b>Safety Floor</b> ${idr(x.floor)}.`);
  else if(x.afterObl<0)warnings.push(`Setelah transaksi ini, kas tidak cukup menutup seluruh kewajiban yang belum dibayar (kurang ${idr(-x.afterObl)}).`);
  if(x.needsApproval&&x.isBiz)warnings.push(`Nominal ≥ ${idr(x.thr)}: transaksi akan <b>menunggu persetujuan</b> pimpinan lain sebelum dihitung.`);
  const key=[editingExpenseId||'new',cat,amount,period,recipientId].join('|');
  if(!confirmExpenseWarnings(warnings,key,cashImpactHtml(amount,cat,period)))return;
  const obj={id:editingExpenseId||fuid(),date:eDate.value,period,category:cat,recipientId,recipientName,amount,desc:eDesc.value.trim()};
  // Catat sumber dana & dampak kas saat dicatat (jejak keputusan).
  if(x.isBiz)obj.funding={danaUsaha:Math.round(x.fromPool),kasUtama:Math.round(x.fromCash),kasSebelum:Math.round(x.fs.cash),kasSesudah:Math.round(x.after),safetyFloor:x.floor};
  else if(warnings.length)obj.funding={kasSebelum:Math.round(x.fs.cash),kasSesudah:Math.round(x.after),safetyFloor:x.floor,catatan:'dilanjutkan dengan peringatan'};
  if(editingExpenseId){
    const i=state.expenses.findIndex(x=>x.id===editingExpenseId);
    if(i>=0) state.expenses[i]=obj;
  } else {
    state.expenses.push(obj);
  }
  save(); clearExpenseForm(); renderAll();
  if(x.needsApproval)toast('Pengeluaran dicatat — menunggu persetujuan pimpinan lain ✓');
}
function populateExpenseRecipient(selectedId=''){
  if(!eRecipient||!eRecipientWrap)return;
  const cat=eCategory.value;
  const isFee=['Teaching Fee','Management Fee','Profit Sharing'].includes(cat);
  eRecipientWrap.style.display=isFee?'':'none';
  if(!isFee){eRecipient.innerHTML='';return;}
  let opts=[];
  if(cat==='Teaching Fee'){
    opts=(state.teachers||[]).filter(t=>t.active||teacherStudentCount(t.id,ePeriod?.value)>0).map(t=>({id:t.id,label:`${t.name} — ${t.type==='founder'?'Founder':'Guru Reguler'}`}));
  }else{
    opts=foundersFor(ePeriod?.value||finMonth()).map(f=>({id:f.tutorId,label:`${f.name} — Founder`}));
  }
  eRecipient.innerHTML='<option value="">-- Pilih penerima --</option>'+opts.map(o=>`<option value="${esc(o.id)}">${esc(o.label)}</option>`).join('');
  if(selectedId&&opts.some(o=>o.id===selectedId))eRecipient.value=selectedId;
}
function syncExpenseCategory(){
  const p=reportMonth?.value||monthNow;
  populateExpenseRecipient(eRecipient?.value||'');
  setTimeout(renderExpenseHelpers,0);
  if(eCategory.value==='Teaching Fee'){
    if(ePeriod)ePeriod.value=p;
    if(!eDesc.value.trim())eDesc.value=`Pembayaran Teaching Fee ${monthLabelID(p)} — periode 28–30`;
  }
  if(eCategory.value==='Management Fee'){
    if(ePeriod)ePeriod.value=p;
    if(!eDesc.value.trim())eDesc.value=`Pembayaran Management Fee ${monthLabelID(p)}`;
  }
  if(eCategory.value==='Profit Sharing'){
    if(ePeriod)ePeriod.value=p;
    if(!eDesc.value.trim())eDesc.value=`Pembayaran Profit Sharing ${monthLabelID(p)} — kalkulasi otomatis reguler + tunggakan`;
  }
}
function clearExpenseForm(){
  editingExpenseId=null;
  eDate.value=todayStr;eCategory.value='Operasional';eAmount.value='';eDesc.value='';if(ePeriod)ePeriod.value=reportMonth?.value||monthNow;populateExpenseRecipient('');renderExpenseHelpers();
  if(expenseSaveBtn) expenseSaveBtn.textContent='Simpan Pengeluaran';
  if(expenseCancelBtn) expenseCancelBtn.style.display='none';
}
function editExpense(id){
  const e=state.expenses.find(x=>x.id===id); if(!e)return;
  editingExpenseId=id;eDate.value=e.date;if(ePeriod)ePeriod.value=expensePeriod(e);eCategory.value=e.category;eAmount.value=e.amount;eDesc.value=e.desc;populateExpenseRecipient(e.recipientId||'');
  if(expenseSaveBtn) expenseSaveBtn.textContent='Update Pengeluaran';
  if(expenseCancelBtn) expenseCancelBtn.style.display='';
  eDate.scrollIntoView({behavior:'smooth',block:'center'});
}
function deleteExpense(id){ voidTransaction('expenses',id); }
function renderExpenses(){
  expenseRows.innerHTML=state.expenses.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(e=>e.void?`
    <tr style="opacity:.55"><td>${esc(e.date)}</td><td>${esc(expensePeriod(e))}</td><td>${esc(e.category)}</td><td>${esc(expenseRecipientLabel(e))}</td><td><s>${esc(e.desc)}</s><br><span class="badge unpaid">Dibatalkan: ${esc(e.void.reason)}</span></td><td><s>${idr(e.amount)}</s></td><td></td></tr>`:`
    <tr><td>${esc(e.date)}</td><td>${esc(expensePeriod(e))}</td><td>${esc(e.category)}</td><td>${esc(expenseRecipientLabel(e))}</td><td>${esc(e.desc)}${approvalBadge(e)}</td><td>${idr(e.amount)}</td><td>${approvalButtons(e)}<button class="small" data-on-click="editExpense('${e.id}')">Edit</button> <button class="small" title="Riwayat" data-on-click="riwayat('expenses','${e.id}','Pengeluaran')">🕘</button> <button class="small danger" data-on-click="deleteExpense('${e.id}')">Hapus</button></td></tr>
  `).join('')||'<tr><td colspan="7" class="muted">Belum ada pengeluaran.</td></tr>';
}
function renderTeaching(){
  const m=reportMonth?.value||monthNow;
  const t=teachingCalc(m);
  const tf=teachingFundingCalc(m);
  teachingRows.innerHTML=t.rows.map(r=>{const paid=Math.min(r.fee,teachingPaidByTeacher(m,r.id));const remain=Math.max(0,r.fee-paid);return `<tr><td><b>${esc(r.name)}</b><br><button class="small" data-on-click="slipFee('${r.id}','${m}')">Slip</button></td><td>${r.type==='founder'?'Founder':'Guru Reguler'}</td><td>${r.students}</td><td>${idr(r.rate)}</td><td><b>${idr(r.fee)}</b></td><td>${idr(paid)}</td><td><b>${idr(remain)}</b></td></tr>`}).join('')||'<tr><td colspan="7" class="muted">Belum ada data fee pengajar.</td></tr>';
  totalTeachingFee.textContent=idr(t.total);
  // Peringatan: siswa yang ditagih tetapi kelasnya belum punya tutor → fee mengajarnya tidak terhitung.
  const orphan=activeStudents(m).filter(s=>!s.teacherId || !teacherById(s.teacherId));
  const warn=document.getElementById('teachingOrphanWarn');
  if(warn) warn.innerHTML=orphan.length?`⚠️ <b>${orphan.length} siswa</b> belum punya kelas/tutor sehingga fee mengajarnya belum dihitung: ${orphan.slice(0,8).map(s=>esc(s.name)).join(', ')}${orphan.length>8?', …':''}. Atur di menu Data Siswa / Kelas & Jadwal.`:'';
  if(tfDue)tfDue.textContent=idr(tf.teachingDue);
  if(tfFromSpp)tfFromSpp.textContent=idr(tf.fromSpp);
  if(tfAdvance)tfAdvance.textContent=idr(tf.advance);
  if(tfUnfunded)tfUnfunded.textContent=idr(tf.unfunded);
  const paidTeaching=Math.min(tf.teachingDue,teachingPaidTotal(m));
  const teachingOutstanding=Math.max(0,tf.teachingDue-paidTeaching);
  const windowReached=isPaymentWindowReached(m,todayStr);
  const safeTeachingNow=windowReached?Math.max(0,Math.min(teachingOutstanding,tf.funded-paidTeaching)):0;
  if(tfPaid)tfPaid.textContent=idr(paidTeaching);
  if(tfBalance)tfBalance.textContent=idr(teachingOutstanding);
  if(tfPaymentStatus){
    const cls=windowReached?'paid':'unpaid';
    tfPaymentStatus.innerHTML=`<span class="badge ${cls}">${paymentWindowStatusLabel(m,todayStr)}</span>`;
  }
  if(tfPaymentWindow){
    const od=paymentWindowOpenDate(m), md=paymentWindowMainEndDate(m), ed=monthEndDate(m);
    const main=`${new Date(od+'T00:00:00').toLocaleDateString('id-ID')} s.d. ${new Date(md+'T00:00:00').toLocaleDateString('id-ID')}`;
    tfPaymentWindow.textContent=ed!==md?`${main} • ${new Date(ed+'T00:00:00').toLocaleDateString('id-ID')} closing/koreksi`:main;
  }
  if(tfSafePayable)tfSafePayable.textContent=idr(safeTeachingNow);
  if(tfOpexBefore)tfOpexBefore.textContent=idr(tf.opexBefore);
  if(tfOpexAfter)tfOpexAfter.textContent=idr(tf.opexAfter);
}
function renderManagementFee(){
  const m=managementMonth.value||reportMonth.value||monthNow;
  const c=managementFeeCalc(m);
  managementFeeRows.innerHTML=c.founders.map(f=>`<tr><td><b>${esc(f.name)}</b></td><td>${f.pct.toFixed(1)}%</td><td><b>${idr(f.ready)}</b></td><td>${idr(Math.min(f.ready,f.paid))}</td><td><b>${idr(f.balance)}</b></td></tr>`).join('')
    +`<tr><td><b>TOTAL</b></td><td>${c.founders.reduce((a,f)=>a+f.pct,0).toFixed(1)}%</td><td><b>${idr(c.readyTotal)}</b></td><td><b>${idr(Math.min(c.readyTotal,c.paid))}</b></td><td><b>${idr(c.balance)}</b></td></tr>`;
  managementIncome.textContent=idr(c.income);managementTotal.textContent=idr(c.total);if(managementReady)managementReady.textContent=idr(c.readyTotal);managementPaid.textContent=idr(c.paid);managementBalance.textContent=idr(c.balance);
}
function renderDashboard(){
  const m=reportMonth.value||monthNow;
  const r=reportData(m);
  const active=activeStudents(m);let unpaid=0,receivable=0;
  active.forEach(st=>{const stat=statusForStudent(st,m);if(!stat.isPaid){unpaid++;receivable+=Math.max(0,stat.due-stat.paid)}});
  const expense=periodExpenseTotal(m);
  const cashInMonth=monthCashIn(m);
  const cashOutMonth=monthExpenses(m).reduce((a,e)=>a+Number(e.amount||0),0);
  const netCashMonth=cashInMonth-cashOutMonth;
  const expected=r.sppIncome;const rate=expected?Math.min(100,r.sppCollected/expected*100):0;
  mStudents.textContent=active.length;
  mIncome.textContent=idr(r.income);
  mIncomeBreakdown.textContent=`SPP tagihan ${idr(r.sppIncome)} • Pendaftaran ${idr(r.registrationIncome)} • Modul Tambahan ${idr(r.moduleIncome)}`;
  mUnpaid.textContent=unpaid;mReceivable.textContent=`Piutang ${idr(receivable)}`;mCollection.textContent=`${rate.toFixed(1)}% collection rate SPP`;
  mExpense.textContent=idr(expense);
  if(sumNetCash)sumNetCash.textContent=idr(netCashMonth);if(sumCashInMonth)sumCashInMonth.textContent=idr(cashInMonth);if(sumCashOutMonth)sumCashOutMonth.textContent=idr(cashOutMonth);
  sumIncome.textContent=idr(r.income);sumSppIncome.textContent=idr(r.sppIncome);if(sumSppCollected)sumSppCollected.textContent=idr(r.sppCollected);sumRegistrationIncome.textContent=idr(r.registrationIncome);if(sumRegistrationMargin)sumRegistrationMargin.textContent=idr(r.registrationMarginPotential);if(sumRegistrationProfitReady)sumRegistrationProfitReady.textContent=idr(r.registrationMarginReady);if(sumModuleIncome)sumModuleIncome.textContent=idr(r.moduleIncome);if(sumModuleMargin)sumModuleMargin.textContent=idr(r.moduleMarginPotential);if(sumModuleProfitReady)sumModuleProfitReady.textContent=idr(r.moduleMarginReady);if(sumProductProfitReady)sumProductProfitReady.textContent=idr(r.productMarginReady);sumOtherIncome.textContent=idr(r.otherIncome);sumTeaching.textContent=idr(r.teach);const teachingPaidPeriod=Math.min(r.teach,teachingPaidTotal(m));if(sumTeachingPaid)sumTeachingPaid.textContent=idr(teachingPaidPeriod);if(sumTeachingOutstanding)sumTeachingOutstanding.textContent=idr(Math.max(0,r.teach-teachingPaidPeriod));const tfDash=teachingFundingCalc(m);if(sumTeachingFromSpp)sumTeachingFromSpp.textContent=idr(tfDash.fromSpp);if(sumTeachingAdvance)sumTeachingAdvance.textContent=idr(tfDash.advance);if(sumTeachingUnfunded)sumTeachingUnfunded.textContent=idr(tfDash.unfunded);sumRegistrationCost.textContent=idr(r.registrationCost);if(sumModuleCost)sumModuleCost.textContent=idr(r.moduleCost);if(sumExpenseTotal)sumExpenseTotal.textContent=idr(r.expenseTotal);if(sumBusinessExpense)sumBusinessExpense.textContent=idr(r.businessExpenseTotal);sumOpex.textContent=idr(r.opex);sumGrowth.textContent=idr(r.growth);sumMgmt.textContent=idr(r.mgmtReady);if(sumMgmtPaid)sumMgmtPaid.textContent=idr(r.mgmtCalc.paid);if(sumMgmtOutstanding)sumMgmtOutstanding.textContent=idr(Math.max(0,r.mgmtReady-r.mgmtCalc.paid));sumProfit.textContent=idr(r.profitPotential);if(sumProfitReady)sumProfitReady.textContent=idr(r.profitReady);if(sumProfitHeld)sumProfitHeld.textContent=idr(r.profitHeld);
  const bars=[['Dana Usaha (Operasional+Growth+Aset+Lainnya)',r.businessActual,r.businessBudget],['— Operasional',r.opex,r.opexBudget],['— Growth',r.growth,r.growthBudget],['— Aset & Investasi',r.asset,0],['Management Fee',r.mgmt,r.mgmt]];
  budgetBars.innerHTML=bars.map(x=>`<div style="margin:11px 0"><div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px"><span>${x[0]} — ${idr(x[1])}</span><span>${x[2]>0?'acuan '+idr(x[2]):'tanpa acuan'}</span></div><div class="progress"><div style="width:${Math.min(100,x[1]/Math.max(1,x[2])*100)}%"></div></div></div>`).join('');
  const autoBudget=document.getElementById('autoBudgetSummary');
  if(autoBudget){ const R=ratesFor(m); autoBudget.innerHTML=`
    <tr><td><b>Acuan Dana Usaha dari SPP periode</b></td><td>${R.business}% (acuan, bukan kuota)</td><td><b>${idr(r.businessBudget)}</b></td><td>${idr(r.businessActual)}</td></tr>
    <tr><td>Dana Usaha terdanai dari SPP setelah Teaching Fee</td><td>Waterfall otomatis</td><td><b>${idr(r.waterfall.businessFunded)}</b></td><td>-</td></tr>
    <tr><td>— Operasional (indikatif)</td><td>untuk laporan</td><td>${idr(r.opexBudget)}</td><td>${idr(r.opex)}</td></tr>
    <tr><td>— Growth (indikatif)</td><td>untuk laporan</td><td>${idr(r.growthBudget)}</td><td>${idr(r.growth)}</td></tr>
    <tr><td>— Aset & Investasi</td><td>dari Dana Usaha / kas utama</td><td>-</td><td>${idr(r.asset)}</td></tr>
    ${r.businessOver>0?`<tr><td colspan="4" style="color:#9a3412">⚠️ Belanja usaha melewati acuan sebesar <b>${idr(r.businessOver)}</b> — ditutup kas utama (akumulasi), tidak memotong profit periode.</td></tr>`:''}
    <tr><td>Saldo operasional bawaan bulan ini</td><td>100% ke Dana Usaha</td><td><b>${idr(r.otherIncome)}</b></td><td>-</td></tr>
    <tr><td>Talangan Teaching Fee</td><td>Dana Usaha / kas utama</td><td><b>${idr(tfDash.advance)} / ${idr(tfDash.advanceCash||0)}</b></td><td>-</td></tr>
    <tr><td>Management Fee</td><td>${R.mgmt}% × tagihan SPP</td><td><b>${idr(r.mgmt)}</b></td><td>-</td></tr>`; }
  const fs=financeStatus(m);
  if(mCashBalance)mCashBalance.textContent=idr(fs.cash);
  if(mCashStatus)mCashStatus.textContent=fs.cash<0?'Pengeluaran tercatat melebihi kas yang masuk; cek kewajiban/utang.':'Kas tersedia setelah seluruh pengeluaran tercatat.';
  if(cashBalance)cashBalance.textContent=idr(fs.cash);
  if(cashIncomeAll)cashIncomeAll.textContent=idr(fs.income);
  if(cashOperationalCarryoverAll)cashOperationalCarryoverAll.textContent=idr(fs.operationalCarryover);
  if(cashExpenseAll)cashExpenseAll.textContent=idr(fs.expenses);
  if(fundTeachingDue)fundTeachingDue.textContent=idr(fs.teachingFunding.teachingDue);
  if(fundTeachingAdvance)fundTeachingAdvance.textContent=idr(fs.teachingFunding.advance);
  if(fundTeachingUnfunded)fundTeachingUnfunded.textContent=idr(fs.teachingFunding.advanceCash||0);
  if(fundOpexBalance)fundOpexBalance.textContent=idr(fs.opexBalance);
  if(fundGrowthBalance)fundGrowthBalance.innerHTML=fs.floor.set?`${idr(fs.floor.floor)} / ${idr(fs.floor.healthy)} ${fs.floor.belowFloor?'<span class="badge unpaid">kas di bawah Safety Floor</span>':fs.floor.belowHealthy?'<span class="badge">di bawah cadangan sehat</span>':'<span class="badge paid">aman</span>'}`:'<span style="color:var(--muted)">belum diatur (Pengaturan Keuangan)</span>';
  if(fundMgmtBalance)fundMgmtBalance.textContent=idr(fs.mgmtBalance);
  if(fundProfitBalance)fundProfitBalance.textContent=idr(fs.profitBalance);
  const closeCalc=closingProfitCalc(m);
  if(fundProfitSafe)fundProfitSafe.textContent=idr(closeCalc.safeProfit);
  if(sumProfitSafe)sumProfitSafe.textContent=idr(closeCalc.safeProfit);
  // Ringkasan founder otomatis: Teaching Founder + Management Fee siap + Profit Sharing batch bulan ini.
  const fb=founderBreakdown(m);
  const founderMonthlyDue=fb.total.entitlement, founderPaidCurrent=fb.total.paid, founderOutstandingCurrent=fb.total.outstanding;
  const founderSafeNow=Math.min(founderOutstandingCurrent,fs.safeFounderTeaching+fs.safeMgmt+closeCalc.safeProfit);
  if(mFounderDue)mFounderDue.textContent=idr(founderMonthlyDue);
  if(mFounderSafe)mFounderSafe.textContent=`Sisa ${idr(founderOutstandingCurrent)} • Aman dibayar sekarang ${idr(founderSafeNow)}`;
  if(sumFounderTotalDue)sumFounderTotalDue.textContent=idr(founderMonthlyDue);
  if(sumFounderPaid)sumFounderPaid.textContent=idr(founderPaidCurrent);
  if(sumFounderOutstanding)sumFounderOutstanding.textContent=idr(founderOutstandingCurrent);
  if(sumFounderSafe)sumFounderSafe.textContent=idr(founderSafeNow);
}
function renderProfit(){
  const r=reportData();
  const fb=founderBreakdown(r.m), closeCalc=fb.closing, fs=fb.status, mg=fb.mgmt;
  const set=(el,v)=>{ if(el) el.textContent=idr(v); };
  set(psIncome,r.income);set(psSppIncome,r.sppIncome);set(psSppCollected,r.sppCollected);set(psRegistrationIncome,r.registrationIncome);set(psRegistrationMatured,r.registrationMatured);set(psRegistrationMargin,r.registrationMarginPotential);set(psRegistrationProfitReady,r.registrationMarginReady);
  set(psModuleIncome,r.moduleIncome);set(psModuleMatured,r.moduleMatured);set(psModuleMargin,r.moduleMarginPotential);set(psModuleProfitReady,r.moduleMarginReady);set(psProductProfitReady,r.productMarginReady);set(psOtherIncome,r.otherIncome);
  set(psTeaching,r.teach);set(psRegistrationCost,r.registrationCost);set(psModuleCost,r.moduleCost);set(psOpex,r.opexCharge);set(psGrowth,r.growthCharge);set(psMgmt,r.mgmt);set(psOther,r.other);set(psProfit,r.profitPotential);set(psProfitReady,r.profitReady);set(psProfitHeld,r.profitHeld);
  const split=document.getElementById('psFounderSplit');
  if(split) split.innerHTML=fb.rows.map(f=>`<div>Management fee ${esc(f.name)} (${f.mgmtPct}%)</div><div>${idr(f.mgmtShare)}</div><div>Profit siap ${esc(f.name)} (${f.profitPct}%)</div><div>${idr(f.profitReady)}</div>`).join('');
  founderCompRows.innerHTML=fb.rows.map(f=>`<tr><td><b>${esc(f.name)}</b></td><td>${idr(f.teach)}</td><td>${idr(f.mgmtReady)}</td><td>${idr(f.profitBatch)}</td><td><b>${idr(f.entitlement)}</b></td><td>${idr(f.paid)}</td><td><b>${idr(f.outstanding)}</b></td><td><b>${idr(f.safe)}</b></td></tr>`).join('')
    +`<tr><td><b>TOTAL</b></td><td><b>${idr(fb.total.teach)}</b></td><td><b>${idr(fb.total.mgmtReady)}</b></td><td><b>${idr(fb.total.profitBatch)}</b></td><td><b>${idr(fb.total.entitlement)}</b></td><td><b>${idr(fb.total.paid)}</b></td><td><b>${idr(fb.total.outstanding)}</b></td><td><b>${idr(fb.total.safe)}</b></td></tr>`;
  set(founderPotential,fb.total.entitlement);set(founderPaidTotal,fb.total.paid);set(founderOutstandingTotal,fb.total.outstanding);set(founderCashAvailable,fs.cash);set(founderRegularTeacherDue,fs.regularTeacherDue);
  set(founderTeachingAdvance,fs.teachingFunding.advance);set(founderProtectedFunds,fs.protectedFunds);set(founderTeachingSafe,fs.safeFounderTeaching);set(founderMgmtSafe,fs.safeMgmt);set(founderProfitPaid,fs.profitPaid);set(founderProfitSafe,closeCalc.safeProfit);
  set(founderSafeTotal,fb.total.safe);set(founderPendingTotal,Math.max(0,fb.total.outstanding-fb.total.safe));
  if(closingStatus) closingStatus.innerHTML=`<span class="badge ${closeCalc.reached?'paid':'unpaid'}">${paymentWindowStatusLabel(r.m,todayStr)}</span>`;
  if(closingOpenDate){
    const od=paymentWindowOpenDate(r.m), md=paymentWindowMainEndDate(r.m), ed=monthEndDate(r.m);
    const fmtD=d=>new Date(d+'T00:00:00').toLocaleDateString('id-ID');
    closingOpenDate.textContent=od?(`${fmtD(od)} s.d. ${fmtD(md)}`+(ed!==md?` • ${fmtD(ed)} closing/koreksi`:'')):'-';
  }
  set(closingRegularProfit,closeCalc.regular);set(closingArrearsProfit,closeCalc.arrears);set(closingCarryProfit,closeCalc.carry);set(closingEligibleProfit,closeCalc.eligibleBeforeCurrentPayments);set(closingPaidProfit,closeCalc.paidCurrent);set(closingSafeProfit,closeCalc.safeProfit);
  const cs=document.getElementById('closingFounderSplit');
  if(cs) cs.innerHTML=fb.rows.map(f=>`<div>Bagian ${esc(f.name)} yang aman dibayar</div><div>${idr(f.profitSafe)}</div>`).join('');
  if(closingArrearsNote){
    const parts=Object.entries(closeCalc.arrearsByPeriod).sort().map(([p,v])=>`${p}: ${idr(v)}`);
    closingArrearsNote.innerHTML=parts.length?`Terdeteksi otomatis pembayaran tunggakan SPP yang masuk pada ${r.m}: <b>${parts.join(' • ')}</b>. Total SPP tunggakan masuk ${idr(closeCalc.arrearsCollected)}; kontribusi profit yang benar-benar terbuka dari tunggakan ${idr(closeCalc.arrears)} sudah termasuk otomatis dalam closing.`:'Tidak ada pelunasan SPP periode sebelumnya yang masuk pada bulan closing ini.';
  }
  const margin=r.income?r.profitPotential/r.income*100:0;
  const pendingReasons=[];
  if(r.sppCollected<r.sppIncome)pendingReasons.push(`SPP belum tertagih ${idr(r.sppIncome-r.sppCollected)}`);
  if(r.registrationMatured<r.registrationIncome)pendingReasons.push(`Pendaftaran belum selesai ${idr(r.registrationIncome-r.registrationMatured)}`);
  if(r.moduleMatured<r.moduleIncome)pendingReasons.push(`Modul Tambahan belum selesai ${idr(r.moduleIncome-r.moduleMatured)}`);
  if(fs.teachingFunding.advance>0)pendingReasons.push(`Teaching Fee ditopang Dana Operasional ${idr(fs.teachingFunding.advance)}`);
  if(fs.teachingFunding.unfunded>0)pendingReasons.push(`Teaching Fee belum terdanai ${idr(fs.teachingFunding.unfunded)}`);
  if(fs.teachingPaid>0)pendingReasons.push(`Teaching Fee sudah dibayar ${idr(fs.teachingPaid)}`);
  if(mg.paid>0)pendingReasons.push(`Management Fee sudah dibayar ${idr(mg.paid)}`);
  if(fs.profitPaid>0)pendingReasons.push(`Profit Sharing sudah dibayar ${idr(fs.profitPaid)}`);
  const pendingApproval=state.expenses.filter(e=>!e.void&&e.approval&&e.approval.status==='pending'&&expensePeriod(e)===r.m);
  if(pendingApproval.length)pendingReasons.push(`${pendingApproval.length} pembayaran Profit Sharing menunggu persetujuan pimpinan`);
  const reasonText=pendingReasons.length?` Kondisi periode: ${pendingReasons.join(' • ')}.`:'';
  const openDate=profitSharingOpenDate(r.m);
  const closingText=closeCalc.reached?`Periode pembayaran Profit Sharing ${r.m} sudah terbuka sejak tanggal 28 (${openDate}).`:`Profit ${idr(closeCalc.eligibleBeforeCurrentPayments)} sudah terakumulasi untuk batch ${r.m}, tetapi pembayaran baru dibuka mulai tanggal 28 (${openDate}).`;
  const safetyNote=` ${closingText} Sisa payout otomatis: <b>Teaching Fee Founder aman ${idr(fs.safeFounderTeaching)}</b> → <b>Management Fee aman ${idr(fs.safeMgmt)}</b> → <b>Profit Sharing aman dibayar mulai tanggal 28 ${idr(closeCalc.safeProfit)}</b>. Saldo Operasional tersisa ${idr(fs.opexBalance)} tetap dilindungi dan tidak boleh dipakai untuk Profit Sharing.`;
  profitAdvice.innerHTML=r.profitPotential<0?`<b>Perhatian:</b> periode ini defisit ${idr(Math.abs(r.profitPotential))}. Profit sharing tidak boleh dibayarkan.`+reasonText+safetyNote:`Laba potensial ${idr(r.profitPotential)} (${margin.toFixed(1)}%). Profit siap secara perhitungan ${idr(r.profitReady)}, sudah dibayar ${idr(fs.profitPaid)}, dan <b>Profit Sharing aman dibayar mulai tanggal 28 ${idr(closeCalc.safeProfit)}</b>. Profit tertahan karena belum matang ${idr(r.profitHeld)}.`+reasonText+safetyNote;
}
function selectAllReport(value){
  document.querySelectorAll('.report-check').forEach(x=>x.checked=value);
}
function resetReportTemplate(){
  const preset=document.getElementById('reportPreset');
  if(preset) preset.value='standard';
  applyReportPreset();
}
function applyReportPreset(){
  const preset=document.getElementById('reportPreset')?.value||'standard';
  const ids=['rSummary','rCollection','rBudget','rTeaching','rGrowth','rProfit','rUnpaid','rIncomeDetail','rExpenseDetail','rStudentList'];
  ids.forEach(id=>{const el=document.getElementById(id);if(el)el.checked=false;});
  const sets={
    standard:['rSummary','rCollection','rBudget','rTeaching','rGrowth','rProfit','rUnpaid'],
    detail:['rSummary','rCollection','rBudget','rTeaching','rGrowth','rProfit','rUnpaid','rIncomeDetail','rExpenseDetail','rStudentList'],
    collection:['rSummary','rCollection','rUnpaid','rIncomeDetail']
  };
  (sets[preset]||sets.standard).forEach(id=>{const el=document.getElementById(id);if(el)el.checked=true;});
}
function monthLabelID(m){
  if(!m)return '-';
  return new Date(m+'-01T00:00:00').toLocaleDateString('id-ID',{month:'long',year:'numeric'});
}
function pct(n){ return Number.isFinite(n)?n.toFixed(1)+'%':'0,0%'; }
function reportTable(headers, rows, widths=''){
  const colgroup=widths?`<colgroup>${widths.split(',').map(w=>`<col style="width:${w}%">`).join('')}</colgroup>`:'';
  const body=rows.length?rows.map(r=>`<tr>${r.map(v=>`<td>${v}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${headers.length}" class="muted">Tidak ada data.</td></tr>`;
  return `<table class="rtable">${colgroup}<thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`;
}
function generateMonthlyReport(){
  const m=document.getElementById('printReportMonth')?.value||reportMonth.value||monthNow;
  if(!m)return toast('Pilih periode laporan.');
  const selected=[...document.querySelectorAll('.report-check')].some(x=>x.checked);
  if(!selected)return toast('Pilih minimal satu bagian laporan.');

  const rd=reportData(m);
  const income=rd.income;
  const sppIncome=rd.sppIncome;
  const sppCollected=rd.sppCollected;
  const registrationIncome=rd.registrationIncome;
  const registrationMatured=rd.registrationMatured;
  const moduleIncome=rd.moduleIncome;
  const moduleMatured=rd.moduleMatured;
  const otherIncome=rd.otherIncome;
  const t=teachingCalc(m);
  // Rincian mengikuti Periode terkait — sama dengan dasar angka ringkasan.
  const expenses=state.expenses.filter(e=>expensePeriod(e)===m).slice().sort((a,b)=>a.date.localeCompare(b.date));
  const registrationCost=rd.registrationCost;
  const moduleCost=rd.moduleCost;
  const opex=periodCostTotal(m,['Operasional']);
  const marketing=periodCostTotal(m,['Marketing & Promotion']);
  const academic=periodCostTotal(m,['Academic Development']);
  const activities=periodCostTotal(m,['Student Activities']);
  const systemDev=periodCostTotal(m,['System & Teacher Development']);
  const growth=marketing+academic+activities+systemDev;
  const mgmtCalc=rd.mgmtCalc;
  const mgmt=rd.mgmt;
  const other=rd.other;
  const opexBudget=rd.opexBudget;
  const growthBudget=rd.growthBudget;
  const opexCharge=rd.opexCharge;
  const growthCharge=rd.growthCharge;
  const profit=rd.profitPotential;
  const profitReady=rd.profitReady;
  const profitHeld=rd.profitHeld;
  const margin=income?profit/income*100:0;
  const tfReport=teachingFundingCalc(m);
  const tfReportPaid=Math.min(tfReport.teachingDue,teachingPaidTotal(m));
  const tfReportOutstanding=Math.max(0,tfReport.teachingDue-tfReportPaid);
  const tfReportWindowReached=isPaymentWindowReached(m,todayStr);
  const tfReportSafe=tfReportWindowReached?Math.max(0,Math.min(tfReportOutstanding,tfReport.funded-tfReportPaid)):0;

  const active=activeStudents(m);
  let paid=0, unpaid=0, receivable=0, expected=0, unpaidRows=[];
  active.forEach(s=>{
    const st=statusForStudent(s,m);
    expected+=st.due;
    if(st.isPaid) paid++;
    else {
      unpaid++;
      const bal=Math.max(0,st.due-st.paid);
      receivable+=bal;
      unpaidRows.push([esc(s.name),esc(s.className||'-'),esc(teacherName(s.teacherId)),idr(st.due),idr(st.paid),idr(bal)]);
    }
  });
  const collectionRate=expected?Math.min(100,sppCollected/expected*100):0;

  const payments=state.payments.filter(p=>monthOf(p.date)===m).slice().sort((a,b)=>a.date.localeCompare(b.date));
  const paymentRows=payments.map(p=>{
    const st=state.students.find(x=>x.id===p.studentId);
    const type=paymentType(p);
    return [esc(p.date),esc(paymentTypeLabel(type)),esc(st?.name||p.title||'-'),esc(type==='SPP'?(p.month||'-'):(p.title||'-')+(isProductIncome(p)?` — ${p.fulfilled===true?'Kewajiban selesai':'Profit ditahan'}`:'')),idr(p.amount),esc(p.method),esc(p.note||'-')];
  });
  const expenseRows=expenses.map(e=>[esc(e.date),esc(expensePeriod(e)),esc(e.category),esc(expenseRecipientLabel(e)),esc(e.desc),idr(e.amount)]);
  const studentRows=active.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(s=>[esc(s.name),esc(s.className||'-'),esc(teacherName(s.teacherId)),idr(s.fee)]);

  const operationalAvailable=opexBudget+otherIncome;
  const targetRows=[
    ['Teaching Cost','±35% SPP',idr(sppIncome*.35),idr(t.total),pct(sppIncome?t.total/sppIncome*100:0)],
    ['Dana Operasional Tersedia',state.settings.opex+'% + saldo bawaan',idr(operationalAvailable),idr(opex),pct(operationalAvailable?opex/operationalAvailable*100:0)],
    ['Growth & Development',state.settings.growth+'% SPP',idr(growthBudget),idr(growth),pct(sppIncome?growth/sppIncome*100:0)],
    ['Management Fee',state.settings.mgmt+'% SPP',idr(sppIncome*state.settings.mgmt/100),idr(mgmt),pct(sppIncome?mgmt/sppIncome*100:0)]
  ];

  const sections=[];
  const checked=id=>document.getElementById(id)?.checked;

  if(checked('rSummary')) sections.push(`
    <section class="rsection keep">
      <h2>1. Ringkasan Keuangan</h2>
      <div class="kpis">
        <div><span>Pendapatan Periode</span><b>${idr(income)}</b></div>
        <div><span>Collection Rate</span><b>${pct(collectionRate)}</b></div>
        <div><span>Piutang SPP</span><b>${idr(receivable)}</b></div>
        <div><span>Laba Potensial</span><b>${idr(profit)}</b></div>
      </div>
      ${reportTable(['Komponen','Nilai'],[
        ['Pendapatan Periode',idr(income)],
        ['SPP hak periode',idr(sppIncome)],
        ['SPP sudah tertagih',idr(sppCollected)],
        ['Pemasukan Pendaftaran',idr(registrationIncome)],
        ['Pendaftaran kewajiban selesai',idr(registrationMatured)],
        ['Pemasukan Modul Tambahan',idr(moduleIncome)],
        ['Modul Tambahan kewajiban selesai',idr(moduleMatured)],
        ['Saldo Operasional Bawaan',idr(otherIncome)],
        ['Kas Masuk pada bulan kalender',idr(rd.cashIn)],
        ['Biaya Paket Pendaftaran',idr(registrationCost)],
        ['Biaya Cetak Modul Tambahan',idr(moduleCost)],
        ['Sisa Bersih Pendaftaran',idr(rd.registrationMarginPotential)],
        ['Laba Pendaftaran masuk Profit Sharing',idr(rd.registrationMarginReady)],
        ['Sisa Bersih Modul Tambahan',idr(rd.moduleMarginPotential)],
        ['Laba Modul Tambahan masuk Profit Sharing',idr(rd.moduleMarginReady)],
        ['Teaching Fee',idr(t.total)],
        ['Teaching Fee dari SPP tertagih',idr(tfReport.fromSpp)],
        ['Talangan Operasional Teaching Fee',idr(tfReport.advance)],
        ['Teaching Fee belum terdanai',idr(tfReport.unfunded)],
        ['Teaching Fee sudah dibayar',idr(tfReportPaid)],
        ['Sisa hak Teaching Fee',idr(tfReportOutstanding)],
        ['Status pembayaran Teaching Fee',paymentWindowStatusLabel(m,todayStr)],
        ['Teaching Fee aman dibayar sekarang',idr(tfReportSafe)],
        ['Saldo Operasional setelah talangan',idr(tfReport.opexAfter)],
        ['Operasional Aktual',idr(opex)],
        ['Operasional Diperhitungkan ke Laba',idr(opexCharge)],
        ['Growth & Development Aktual',idr(growth)],
        ['Growth Diperhitungkan ke Laba',idr(growthCharge)],
        ['Management Fee Potensial',idr(mgmt)],
        ['Management Fee Eligible',idr(rd.mgmtReady)],
        ...mgmtCalc.founders.map(f=>['Management Fee '+esc(f.name),idr(f.share)]),
        ['Pengeluaran Lain',idr(other)],
        ['<b>LABA POTENSIAL</b>',`<b>${idr(profit)}</b>`],
        ['<b>PROFIT SIAP DIBAGIKAN</b>',`<b>${idr(profitReady)}</b>`],
        ['Profit Tertahan',idr(profitHeld)],
        ['Margin Laba Potensial',pct(margin)]
      ],'64,36')}
    </section>`);

  if(checked('rCollection')) sections.push(`
    <section class="rsection keep">
      <h2>Status SPP & Piutang</h2>
      ${reportTable(['Indikator','Nilai'],[
        ['Siswa aktif',active.length],
        ['Siswa lunas',paid],
        ['Siswa belum lunas',unpaid],
        ['Tagihan SPP aktif',idr(expected)],
        ['SPP diterima untuk periode',idr(sppCollected)],
        ['Piutang estimasi',idr(receivable)],
        ['Collection rate',pct(collectionRate)]
      ],'64,36')}
    </section>`);

  if(checked('rBudget')) sections.push(`
    <section class="rsection">
      <h2>Target vs Realisasi Anggaran</h2>
      ${reportTable(['Pos','Target %','Target Nominal','Realisasi','% Aktual'],targetRows,'26,13,21,21,19')}
    </section>`);

  if(checked('rTeaching')) sections.push(`
    <section class="rsection keep">
      <h2>Fee Mengajar</h2>
      ${reportTable(['Pengajar','Jenis','Siswa Aktif','Rate / Siswa','Fee'],[
        ...t.rows.filter(r=>r.students>0).map(r=>[esc(r.name),r.type==='founder'?'Founder':'Guru Reguler',r.students,idr(r.rate),idr(r.fee)]),
        ['<b>TOTAL</b>','-',active.length,'-',`<b>${idr(t.total)}</b>`]
      ],'27,18,16,19,20')}
    </section>`);

  if(checked('rGrowth')) sections.push(`
    <section class="rsection keep">
      <h2>Growth & Development</h2>
      ${reportTable(['Sub-pos','Realisasi'],[
        ['Marketing & Promotion',idr(marketing)],
        ['Academic Development',idr(academic)],
        ['Student Activities',idr(activities)],
        ['System & Teacher Development',idr(systemDev)],
        ['<b>TOTAL GROWTH</b>',`<b>${idr(growth)}</b>`]
      ],'68,32')}
    </section>`);

  if(checked('rProfit')) {
    const fb=founderBreakdown(m), F=fb.rows, T=fb.total;
    const row=(label,k,bold)=>{ const w=v=>bold?`<b>${idr(v)}</b>`:idr(v); return [bold?`<b>${label}</b>`:label,...F.map(f=>w(f[k])),w(T[k])]; };
    const colW=Math.floor(70/(F.length+1));
    sections.push(`
    <section class="rsection keep">
      <h2>Management Fee & Profit Sharing</h2>
      ${reportTable(['Komponen',...F.map(f=>esc(f.name)+` (${f.profitPct}%)`),'Total'],[
        row('Teaching Fee','teach'),
        row('Management Fee Potensial','mgmtShare'),
        row('Management Fee Siap','mgmtReady'),
        row('Profit Sharing Potensial','profitPotential'),
        row('Profit Sharing Siap (perhitungan)','profitReady'),
        row('Teaching Fee Founder Aman (sisa)','teachSafe'),
        row('Management Fee Aman (sisa)','mgmtSafe'),
        row('Profit Sharing Sudah Dibayar','profitPaid'),
        row('Profit Sharing Aman Dibayar Mulai Tanggal 28','profitSafe'),
        row('Profit dari Tunggakan yang Terbuka di Closing','profitArrears'),
        row('TOTAL HAK FOUNDER (POTENSI)','potentialTotal',true),
        row('HAK FOUNDER AMAN DIBAYAR','safe',true)
      ],[30,...F.map(()=>colW),70-colW*F.length].join(','))}
      <p class="smallnote">Waterfall pembayaran otomatis: Teaching Fee terlebih dahulu; jika SPP belum cukup, kekurangan Teaching Fee boleh ditopang Dana Operasional. Management Fee eligible dibayar setelah Teaching Fee. Profit Sharing berada paling akhir dan tidak boleh menggunakan Dana Operasional. SPP yang dibayar terlambat tetap kembali ke periode tagihannya, lalu profit yang baru terbuka dimasukkan ke batch closing bulan saat uang diterima. Teaching Fee dan Profit Sharing dibayarkan mulai tanggal 28; tanggal 28–30 adalah periode pembayaran utama, sedangkan tanggal 31 (jika ada) untuk closing/koreksi.</p>
    </section>`);
  }

  if(checked('rUnpaid')) sections.push(`
    <section class="rsection">
      <h2>Daftar Siswa Belum Bayar</h2>
      ${reportTable(['Nama','Kelas','Pengajar','Tagihan','Terbayar','Sisa'],unpaidRows,'23,17,17,15,14,14')}
    </section>`);

  if(checked('rIncomeDetail')) sections.push(`
    <section class="rsection">
      <h2>Rincian Pemasukan</h2>
      ${reportTable(['Tanggal','Jenis','Siswa / Sumber','Periode / Keterangan','Nominal','Metode','Catatan'],paymentRows,'11,13,17,20,14,11,14')}
    </section>`);

  if(checked('rExpenseDetail')) sections.push(`
    <section class="rsection">
      <h2>Rincian Pengeluaran</h2>
      ${reportTable(['Tanggal','Periode','Pos','Penerima','Keterangan','Nominal'],expenseRows,'12,12,18,18,25,15')}
    </section>`);

  if(checked('rStudentList')) sections.push(`
    <section class="rsection">
      <h2>Daftar Siswa Aktif</h2>
      ${reportTable(['Nama','Kelas / Grup','Pengajar','SPP'],studentRows,'31,27,22,20')}
    </section>`);

  const note=document.getElementById('reportNote')?.value.trim();
  const win=window.open('','_blank','width=980,height=900');
  if(!win)return toast('Browser memblokir jendela laporan. Izinkan pop-up untuk aplikasi ini.');

  win.document.write(`<!doctype html><html><head><meta charset="utf-8">
  <title>Laporan Keuangan HD Junior - ${esc(monthLabelID(m))}</title>
  <style>
    @page{size:A4 portrait;margin:12mm 11mm 13mm}
    *{box-sizing:border-box}
    html,body{margin:0;padding:0;font-family:Arial,Helvetica,sans-serif;color:#111;background:#eef3f8}
    body{font-size:10.5pt;line-height:1.35}
    .report{width:190mm;max-width:calc(100% - 20px);margin:18px auto;background:#fff;padding:12mm;border:1px solid #d9e1ea}
    .header{display:flex;justify-content:space-between;align-items:flex-start;gap:15px;border-bottom:2px solid #163a63;padding-bottom:10px;margin-bottom:14px}
    .logo{width:30mm;height:auto;object-fit:contain}
    h1{font-size:17pt;margin:0 0 4px;color:#0d2745}
    .period{font-size:11pt;font-weight:700}
    .meta{text-align:right;font-size:9pt;color:#64748b;max-width:72mm}
    h2{font-size:12pt;color:#0d2745;margin:0 0 7px}
    .rsection{margin:0 0 13px;break-inside:auto;page-break-inside:auto}
    .keep{break-inside:avoid;page-break-inside:avoid}
    .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;margin-bottom:9px}
    .kpis>div{border:1px solid #d9e1ea;padding:8px;border-radius:5px;min-width:0}
    .kpis span{display:block;font-size:8.5pt;color:#64748b;margin-bottom:4px}
    .kpis b{font-size:11pt;color:#0d2745;overflow-wrap:anywhere}
    .rtable{width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 4px}
    .rtable thead{display:table-header-group}
    .rtable tr{break-inside:avoid;page-break-inside:avoid}
    .rtable th,.rtable td{border:1px solid #bfc9d5;padding:5px 5.5px;text-align:left;vertical-align:top;overflow-wrap:anywhere;word-break:normal;white-space:normal}
    .rtable th{background:#eef3f8;color:#0d2745;font-size:8.8pt}
    .rtable td{font-size:8.8pt}
    .muted{color:#64748b;text-align:center}
    .smallnote{font-size:8.5pt;color:#64748b;margin:5px 0 0}
    .footer-note{margin-top:12px;padding-top:7px;border-top:1px solid #d9e1ea;font-size:8pt;color:#64748b}
    .actions{width:190mm;max-width:calc(100% - 20px);margin:0 auto 25px;display:flex;justify-content:flex-end;gap:8px}
    button{border:0;background:#163a63;color:#fff;padding:10px 15px;border-radius:7px;cursor:pointer}
    @media print{
      html,body{background:#fff}
      .report{width:auto;max-width:none;margin:0;padding:0;border:0}
      .actions{display:none}
      .rsection{max-width:100%}
      .rtable{max-width:100%}
      .header{break-inside:avoid;page-break-inside:avoid}
    }
  </style></head><body>
    <div class="report">
      <div class="header">
        <div><img class="logo" src="${HDJUNIOR_LOGO}" alt="HD Junior Course"></div>
        <div class="meta">
          <h1>Laporan Keuangan Bulanan</h1>
          <div class="period">${esc(monthLabelID(m))}</div>
          ${note?`<div style="margin-top:4px">${esc(note)}</div>`:''}
          <div style="margin-top:6px">Dicetak: ${new Date().toLocaleString('id-ID')}</div>
        </div>
      </div>
      ${sections.join('')}
      <div class="footer-note">HD Junior Finance • Laporan dibuat berdasarkan data yang telah diinput pada aplikasi. Pastikan seluruh transaksi bulan terkait sudah dicatat sebelum evaluasi dan profit sharing.</div>
    </div>
    <div class="actions"><button data-print="1">Cetak / Simpan PDF</button></div>
  </body></html>`);
  win.document.close(); bindPopupPrint(win);
}

function renderSettings(){
  setOpeningBalance.value=state.settings.openingBalance||0;setBookStart.value=state.settings.bookStart||'';setSpp.value=state.settings.spp;setFounderFee.value=state.settings.founderFee;setRegularFee.value=state.settings.regularFee;
  { const R=ratesFor(monthNow); setBusiness.value=R.business; setMgmt.value=R.mgmt; setRateFrom.value=nextMonthOf(monthNow);
    const hist=(state.settings.rateHistory||[]).slice().sort((a,b)=>a.from.localeCompare(b.from));
    rateHistoryInfo.innerHTML=hist.length?'Riwayat porsi: '+hist.map(h=>`<b>${h.from==='2000-01'?'awal':esc(monthLabelID(h.from))}</b>: Dana Usaha ${h.business}% · Mgmt ${h.mgmt}%`).join(' → ')+` · <b>Berlaku bulan ini: Dana Usaha ${R.business}%, Management Fee ${R.mgmt}%</b>`:`Berlaku: Dana Usaha ${R.business}% (Operasional ${state.settings.opex}% + Growth ${state.settings.growth}% lama), Management Fee ${R.mgmt}%.`;
    setSafetyFloor.value=state.settings.safetyFloor||0; setHealthyReserve.value=state.settings.healthyReserve||0; setApprovalThreshold.value=state.settings.approvalThreshold??500000; }
  if(!founderDraft) founderDraft=foundersFor(finMonth()).map(f=>({tutorId:f.tutorId,profitPct:f.profitPct,mgmtPct:f.mgmtPct}));
  renderFounderRows();
  const fFrom=document.getElementById('founderFrom'); if(fFrom&&!fFrom.value) fFrom.value=monthNow;
  const hist=(state.settings.founderHistory||[]).slice().sort((a,b)=>b.from.localeCompare(a.from));
  const fh=document.getElementById('founderHistory');
  if(fh) fh.innerHTML=hist.length?'<b>Riwayat porsi:</b><br>'+hist.map(x=>`Mulai ${esc(x.from)}: `+x.founders.map(f=>`${esc(teacherName(f.tutorId))} ${f.profitPct}% profit / ${f.mgmtPct}% mgmt`).join(' • ')).join('<br>'):'Belum ada riwayat perubahan porsi (memakai porsi bawaan).';
}
let founderDraft=null;
function renderFounderRows(){
  const tb=document.getElementById('founderRows'); if(!tb) return;
  const opts=id=>(state.teachers||[]).filter(t=>t.active||t.id===id).map(t=>`<option value="${esc(t.id)}" ${t.id===id?'selected':''}>${esc(t.name)}</option>`).join('');
  tb.innerHTML=founderDraft.map((f,i)=>`<tr><td><select data-on-change="founderDraft[${i}].tutorId=this.value">${opts(f.tutorId)}</select></td>
    <td><input type="number" min="0" max="100" step="0.01" value="${f.profitPct}" data-on-input="founderDraft[${i}].profitPct=Number(this.value)"></td>
    <td><input type="number" min="0" max="100" step="0.01" value="${f.mgmtPct}" data-on-input="founderDraft[${i}].mgmtPct=Number(this.value)"></td>
    <td><button class="small danger" data-on-click="founderDraft.splice(${i},1);renderFounderRows()">Hapus</button></td></tr>`).join('')||'<tr><td colspan="4" class="muted">Belum ada founder.</td></tr>';
}
function addFounderRow(){
  const used=new Set(founderDraft.map(f=>f.tutorId));
  const t=(state.teachers||[]).find(x=>x.active&&!used.has(x.id));
  if(!t)return toast('Tidak ada tutor aktif lain. Tambahkan di Data Tutor.');
  founderDraft.push({tutorId:t.id,profitPct:0,mgmtPct:0}); renderFounderRows();
}
function saveFounders(){
  const from=document.getElementById('founderFrom').value;
  if(!/^\d{4}-\d{2}$/.test(from))return toast('Pilih bulan mulai berlaku.');
  if(!founderDraft.length)return toast('Minimal satu founder.');
  if(new Set(founderDraft.map(f=>f.tutorId)).size!==founderDraft.length)return toast('Founder tidak boleh dobel.');
  const sp=founderDraft.reduce((a,f)=>a+Number(f.profitPct||0),0), sm=founderDraft.reduce((a,f)=>a+Number(f.mgmtPct||0),0);
  if(Math.abs(sp-100)>0.01||Math.abs(sm-100)>0.01)return toast(`Total porsi harus 100%. Sekarang: profit ${sp}%, management fee ${sm}%.`);
  if(founderDraft.some(f=>f.profitPct<0||f.mgmtPct<0))return toast('Porsi tidak boleh negatif.');
  const clean=founderDraft.map(f=>({tutorId:f.tutorId,profitPct:Number(f.profitPct),mgmtPct:Number(f.mgmtPct)}));
  const hist=(DB.fin.settings.founderHistory||[]).filter(h=>h.from!==from);
  // Simpan porsi lama sebagai riwayat awal agar bulan-bulan sebelumnya tidak berubah.
  if(!hist.length){ const old=foundersFor(previousMonthKey(from)).map(f=>({tutorId:f.tutorId,profitPct:f.profitPct,mgmtPct:f.mgmtPct})); hist.push({from:'2000-01',founders:old}); }
  hist.push({from,founders:clean});
  DB.fin.settings.founderHistory=hist.sort((a,b)=>a.from.localeCompare(b.from));
  DB.fin.settings.founders=DB.fin.settings.founderHistory[DB.fin.settings.founderHistory.length-1].founders;
  founderDraft=null; save(); renderAll(); toast('Porsi founder disimpan ✓ (berlaku mulai '+from+')');
}
function saveSettings(){
  const n=el=>Number(el.value||0);
  const v={openingBalance:n(setOpeningBalance),spp:n(setSpp),founderFee:n(setFounderFee),regularFee:n(setRegularFee),safetyFloor:n(setSafetyFloor),healthyReserve:n(setHealthyReserve),approvalThreshold:n(setApprovalThreshold)};
  if(Object.values(v).some(x=>!Number.isFinite(x)||x<0))return toast('Nilai pengaturan tidak boleh kosong atau negatif.');
  const bus=n(setBusiness), mg=n(setMgmt), from=setRateFrom.value;
  if(!Number.isFinite(bus)||!Number.isFinite(mg)||bus<0||mg<0||bus+mg>100)return toast('Dana Usaha + Management Fee harus antara 0 dan 100% SPP.');
  const cur=ratesFor(from||monthNow);
  if(bus!==cur.business||mg!==cur.mgmt){
    if(!/^\d{4}-\d{2}$/.test(from||''))return toast('Isi "Berlaku mulai bulan" untuk perubahan porsi.');
    if(LOCKS.some(l=>l.month>=from))return toast('Bulan '+from+' atau sesudahnya sudah tutup buku. Pilih bulan setelahnya.');
    let hist=(DB.fin.settings.rateHistory||[]).filter(h=>h.from<from);
    if(!hist.length)hist=[{from:'2000-01',business:ratesFor('1999-12').business,mgmt:ratesFor('1999-12').mgmt}];
    hist.push({from,business:bus,mgmt:mg});
    v.rateHistory=hist;
  }
  if(v.spp<=0)return toast('SPP default harus lebih dari 0.');
  const bs=setBookStart.value||'';
  if(bs && !/^\d{4}-\d{2}$/.test(bs))return toast('Awal pembukuan tidak valid.');
  if(bs && LOCKS.some(l=>l.month>=bs && (DB.fin.settings.bookStart||'')>bs))return toast('Ada bulan yang sudah tutup buku; buka kembali dulu sebelum memajukan awal pembukuan.');
  v.bookStart=bs;
  Object.assign(DB.fin.settings,v);
  save();renderAll();toast('Pengaturan keuangan disimpan ✓');
}
function printIncomeReport(){
  const m=reportMonth.value||monthNow;
  const rows=state.payments.filter(p=>monthOf(p.date)===m).slice().sort((a,b)=>a.date.localeCompare(b.date));
  const html=`<html><head><title>Pemasukan ${m}</title><style>body{font-family:Arial,sans-serif;font-size:12px;padding:28px}h1{font-size:18px}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #222;padding:7px;text-align:left}th{text-align:center}td.num{text-align:right}</style></head><body><h1>Rincian Pemasukan — ${esc(monthLabelID(m))}</h1><table><thead><tr><th>Tanggal</th><th>Jenis</th><th>Siswa / Sumber</th><th>Keterangan</th><th>Nominal</th><th>Metode</th></tr></thead><tbody>${rows.map(p=>{const st=state.students.find(x=>x.id===p.studentId);return `<tr><td>${esc(p.date)}</td><td>${esc(paymentTypeLabel(paymentType(p)))}</td><td>${esc(st?.name||p.title||'-')}</td><td>${esc(p.title||'-')}</td><td class="num">${idr(p.amount)}</td><td>${esc(p.method||'-')}</td></tr>`}).join('')||'<tr><td colspan="6">Tidak ada pemasukan pada periode ini.</td></tr>'}</tbody></table><p><b>Kas pendapatan usaha diterima bulan ini:</b> ${idr(monthIncome(m))}<br><b>Saldo operasional bawaan:</b> ${idr(monthOperationalCarryover(m))}<br><b>Total kas masuk:</b> ${idr(monthCashIn(m))}</p></body></html>`;
  const w=window.open('','_blank'); if(!w)return toast('Pop-up diblokir browser. Izinkan pop-up untuk mencetak.'); w.document.write(html); w.document.close(); w.focus(); w.print();
}
function quickPayment(){
  clearPaymentForm();
  pType.scrollIntoView({behavior:'smooth',block:'center'});
  setTimeout(()=>pType.focus(),250);
}
function csvDownload(filename, rows){
  const csv=rows.map(r=>r.map(v=>`"${String(v??'').replace(/"/g,'""')}"`).join(',')).join('\n');
  const blob=new Blob(["\ufeff"+csv],{type:'text/csv;charset=utf-8;'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;a.click();URL.revokeObjectURL(a.href);
}
function exportPaymentsCSV(){
  const rows=[['Tanggal','Jenis','Periode SPP','Siswa / Sumber','Keterangan','Nominal','Metode','Status Kewajiban','Catatan','Dibatalkan']];
  state.payments.forEach(p=>{const st=state.students.find(x=>x.id===p.studentId);rows.push([p.date,paymentType(p),p.month||'',st?.name||'',p.title||'',p.amount,p.method,isProductIncome(p)?(p.fulfilled===true?'Selesai':'Belum selesai'):'-',p.note||'',p.void?('Ya: '+p.void.reason):''])});
  csvDownload('HD_Junior_Pemasukan.csv',rows);
}
function exportStudentsCSV(){
  const rows=[['Nama','Kelas','Pengajar','SPP','Status','Catatan']];
  state.students.forEach(s=>rows.push([s.name,s.className,teacherName(s.teacherId),s.fee,s.active?'Aktif':'Nonaktif',s.note||'']));
  csvDownload('HD_Junior_Data_Siswa.csv',rows);
}
function renderAdvanceLedger(){
  if(!window.advanceLedgerRows)return;
  const months=[]; let m=bookStartMonth()||previousMonths(monthNow,5); for(let i=0;i<36&&m<=monthNow;i++){months.push(m);m=nextMonthOf(m);}
  const rows=teachingAdvanceLedger(months).reverse();
  advanceLedgerRows.innerHTML=rows.length?rows.map(r=>`<tr><td>${esc(monthLabelID(r.m))}</td><td>${idr(r.teachingDue)}</td><td>${idr(r.sppAtClose)} / ${idr(r.sppDue)}</td><td>${idr(r.advanceAtClose)}</td><td>${idr(r.arrearsReceived)}</td><td>${r.recovered>0?`<span class="badge paid">${idr(r.recovered)}</span>`:'-'}</td><td>${r.advanceOpen>0?`<b style="color:#9a3412">${idr(r.advanceOpen)}</b>`:'<span class="badge paid">lunas</span>'}</td></tr>`).join(''):'<tr><td colspan="7" class="note">Belum ada data.</td></tr>';
}
function renderAll(){syncFinance();renderAdvanceLedger();if(typeof renderLockBanner==='function')renderLockBanner();renderPaymentStudentOptions();renderPayments();renderExpenses();renderTeaching();renderManagementFee();renderDashboard();renderProfit();renderSettings();}
function financeInit(){
  syncFinance();
  initDates();
  clearExpenseForm();
  applyReportPreset();
  renderPaymentStudentOptions();
  clearPaymentForm();
}

// ---------- Persetujuan pembayaran Profit Sharing (maker–checker) ----------
function approvalBadge(e){
  if(!e.approval) return '';
  const st=e.approval.status;
  return st==='pending'?'<br><span class="badge unpaid">Menunggu persetujuan pimpinan</span>'
    : st==='rejected'?`<br><span class="badge unpaid">Ditolak: ${esc(e.approval.note||'')}</span>`
    : `<br><span class="badge paid">Disetujui ${esc(e.approval.by||'')}</span>`;
}
function approvalButtons(e){
  if(!e.approval||e.approval.status!=='pending'||typeof canDo!=='function'||!canDo('approve')) return '';
  if(e.approval.requestedBy && typeof ME!=='undefined' && ME && e.approval.requestedBy===ME.id) return '';
  return `<button class="small primary" data-on-click="approveExpense('${e.id}',true)">Setujui</button> <button class="small danger" data-on-click="approveExpense('${e.id}',false)">Tolak</button> `;
}

// Jendela cetak (bukti, laporan) mewarisi CSP aplikasi, jadi tombolnya diberi handler dari sini.
function bindPopupPrint(win){ try{ win.document.querySelectorAll('[data-print]').forEach(b=>b.addEventListener('click',()=>win.print())); }catch(e){} }


/* ===== api.js ===== */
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
      openModal(`<h3>Perubahan tidak disimpan</h3><p style="font-size:14px;color:var(--muted)">${esc(e.message)}</p><div class="modal-actions"><button class="btn btn-primary" data-on-click="closeModal()">Mengerti</button></div>`);
      await reloadData(true); return false;
    }
    if(e.status===409){
      toast("⚠️ "+e.message);
      await reloadData(); return false;
    }
    if(e.status===400 || e.status===403 || e.status===413){
      // Perubahan ditolak server (tidak valid / tidak berhak): kembalikan ke data server.
      openModal(`<h3>Perubahan tidak disimpan</h3><p style="font-size:13.5px;color:var(--muted)">${esc(e.message)}</p><div class="modal-actions"><button class="btn btn-primary" data-on-click="closeModal()">Mengerti</button></div>`);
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
      <button class="btn btn-gold btn-block" id="su_btn" data-on-click="doSetup()">Buat Admin →</button>`;
    return;
  }
  if(mode==="setpw"){
    const {token, info} = extra;
    box.innerHTML = info ? `<h2>${info.purpose==="invite"?"Buat Password Akun":"Atur Password Baru"}</h2><p>Akun: <b>${esc(info.email)}</b></p>
      <div class="field"><label>Password Baru (min. 10 karakter, huruf & angka)</label><input id="rp_pw" type="password" autocomplete="new-password"></div>
      <div class="field"><label>Ulangi Password</label><input id="rp_pw2" type="password" autocomplete="new-password"></div>
      <button class="btn btn-gold btn-block" id="rp_btn" data-on-click="doResetPw('${esc(token)}')">Simpan Password →</button>`
      : `<h2>Tautan tidak berlaku</h2><p>Tautan sudah dipakai atau kedaluwarsa. Minta tautan baru lewat "Lupa password" atau hubungi admin.</p><button class="btn btn-light btn-block" data-on-click="location.hash='';showAuth('login')">Kembali ke Login</button>`;
    return;
  }
  if(mode==="forgot"){
    box.innerHTML = `<h2>Lupa Password</h2><p>Masukkan email akun staf Anda. Kami kirimkan tautan untuk membuat password baru.</p>
      <div class="field"><label>Email</label><input id="fp_email" type="email" autocomplete="username"></div>
      <button class="btn btn-gold btn-block" id="fp_btn" data-on-click="doForgot()">Kirim Tautan →</button>
      <p style="margin-top:14px;text-align:center"><a href="#" data-on-click="showAuth('login');return false">← Kembali ke login</a></p>`;
    return;
  }
  // Login email staf tampil langsung; siswa & orang tua lewat tombol di bawah.
  box.innerHTML = authTab==="staff" ? `<h2>Masuk ke Sistem</h2><p>Pimpinan, staf, dan tutor masuk dengan email dan password.</p>
      <div class="field"><label>Email</label><input id="li_email" type="email" autocomplete="username" placeholder="nama@email.com"></div>
      <div class="field"><label>Password</label><input id="li_pw" type="password" autocomplete="current-password" placeholder="Password Anda"></div>
      <button class="btn btn-gold btn-block" id="li_btn" data-on-click="doLogin()">Masuk →</button>
      <p style="margin-top:14px;text-align:center;font-size:13.5px"><a href="#" data-on-click="showAuth('forgot');return false">Lupa password?</a></p>
      <div class="login-alt"><p>Siswa atau orang tua? Masuk dengan NIS &amp; PIN:</p>
        <div class="row2"><button class="btn btn-light" data-on-click="authTab='siswa';showAuth('login')">🎒 Siswa</button><button class="btn btn-light" data-on-click="authTab='ortu';showAuth('login')">👪 Orang Tua</button></div></div>`
    : `<h2>Masuk ${authTab==="siswa"?"Siswa":"Orang Tua"}</h2><p>Masukkan NIS dan PIN 6 digit dari lembaga.</p>
      <div class="field"><label>${authTab==="siswa"?"NIS Siswa":"NIS Anak"}</label><input id="li_nis" placeholder="Contoh: HDJ-2601" autocapitalize="characters" autocomplete="username"></div>
      <div class="field"><label>PIN ${authTab==="siswa"?"Siswa":"Orang Tua"}</label><input id="li_pin" type="password" inputmode="numeric" maxlength="8" autocomplete="current-password"></div>
      <button class="btn btn-gold btn-block" id="li_btn" data-on-click="doLogin()">Masuk →</button>
      <p style="margin-top:14px;text-align:center;font-size:13px;color:var(--muted)">Lupa PIN? Hubungi admin lembaga untuk dibuatkan PIN baru.</p>
      <div class="login-alt"><button class="btn btn-light btn-block" data-on-click="authTab='staff';showAuth('login')">← Masuk dengan email (staf)</button></div>`;
  box.insertAdjacentHTML("beforeend",`<p style="margin-top:18px;text-align:center;font-size:12px;color:var(--muted)"><a href="#" data-on-click="bukaKebijakanPrivasi();return false">Kebijakan Privasi</a> · <a href="#" data-on-click="installApp();return false">📲 Pasang di HP</a></p>`);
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
    try{ const r = await api("POST","/api/auth/forgot",{email:$("fp_email").value.trim()}); showAuth("login"); openModal(`<h3>Periksa Email Anda</h3><p style="font-size:13.5px">${esc(r.message)}</p><div class="modal-actions"><button class="btn btn-primary" data-on-click="closeModal()">OK</button></div>`); }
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
    <div class="modal-actions">${wajib?"":`<button class="btn btn-light" data-on-click="closeModal()">Batal</button>`}<button class="btn btn-primary" id="cp_btn" data-on-click="doGantiPassword()">Simpan</button></div>`);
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
    <button class="btn btn-primary" style="margin-top:14px" data-on-click="formGantiPassword()">Ganti Password</button></div>`;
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
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-primary" data-on-click="doResetPin('${id}',$('pin_which').value)">Buat PIN</button></div>`);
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
      <div class="modal-actions">${s?.hp?`<a class="btn btn-gold" target="_blank" rel="noopener" href="${waUrl(s.hp, waTxt)}">📤 Kirim via WhatsApp</a>`:""}<button class="btn btn-primary" data-on-click="closeModal();go(currentPage)">Selesai</button></div>`);
  }catch(e){ toast(e.message); }
}

// ---------- Akun staf ----------
function akunBadge(t){
  const a = t._akun;
  if(!a) return `<span style="color:var(--muted)">Belum ada</span><br><button class="btn btn-sm btn-light" style="margin-top:4px" data-on-click="formAkunTutor('${t.id}')">✉️ Buat akun</button>`;
  const st = !a.aktif ? ["Nonaktif","gray"] : a.siap ? ["Aktif","ok"] : ["Menunggu undangan","warn"];
  return `${esc(a.email)}<br><span class="pill ${st[1]}" style="font-size:10.5px">${st[0]}</span>`;
}
function formAkunTutor(tutorId){
  const t = getTutor(tutorId);
  openModal(`<h3>Buat Akun Login — ${esc(t.nama)}</h3>
    <div class="field"><label>Email tutor</label><input id="ak_email" type="email" placeholder="tutor@gmail.com"></div>
    <p style="font-size:12.5px;color:var(--muted)">${FEATURES.email?"Undangan untuk membuat password dikirim ke email ini.":"Email server belum aktif: Anda akan mendapat tautan undangan untuk dikirim manual (WA)."}</p>
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-primary" data-on-click="createAccount({email:$('ak_email').value.trim(), role:'tutor', tutorId:'${t.id}'})">Buat & Undang</button></div>`);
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
    ? `<h3>Undangan terkirim ✓</h3><p style="font-size:13.5px">Email undangan dikirim ke <b>${esc(email||"")}</b>. Minta pengguna memeriksa kotak masuk / Spam.</p><div class="modal-actions"><button class="btn btn-primary" data-on-click="closeModal()">OK</button></div>`
    : `<h3>Tautan untuk dibagikan</h3><p style="font-size:13px;color:var(--muted)">${r.emailError?"Email gagal terkirim ("+esc(r.emailError)+"). ":"Email server belum aktif. "}Kirim tautan ini ke pengguna (WA/chat pribadi). Tautan sekali pakai.</p>
       <textarea id="inv_link" rows="3" readonly style="font-size:12px">${esc(r.link)}</textarea>
       <div class="modal-actions"><button class="btn btn-light" data-on-click="salinTeks('inv_link')">📋 Salin</button><button class="btn btn-primary" data-on-click="closeModal()">Selesai</button></div>`);
}
async function refreshAccounts(){
  // Muat ulang data agar status akun di Data Tutor ikut diperbarui.
  if(!hasUnsyncedChanges()){ const d=await api("GET","/api/data"); applySnapshot(d); }
  if(["akun","tutor"].includes(currentPage)) go(currentPage);
}
PAGES.manajemen_akun = async () => {
  setDesc("Akun login staf (email + password). Siswa & orang tua memakai NIS + PIN.");
  setActions(`<button class="btn btn-light" data-on-click="formAkunBaru('staf')">+ Akun Staf</button> <button class="btn btn-gold" data-on-click="formAkunBaru('tutor')">+ Akun Tutor</button>`);
  $("pageContent").innerHTML = `<div class="card"><div class="empty">Memuat…</div></div>`;
  let users=[]; try{ users=(await api("GET","/api/users")).users; }catch(e){ $("pageContent").innerHTML=`<div class="card"><div class="empty">${esc(e.message)}</div></div>`; return; }
  if(currentPage!=="akun") return;
  $("pageContent").innerHTML = `<div class="card"><div class="tbl-wrap"><table>
    <thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Status</th><th>Login Terakhir</th><th></th></tr></thead><tbody>
    ${users.map(u=>{
      const st = !u.active?["Nonaktif","gray"]: u.lockedUntil && new Date(u.lockedUntil)>new Date() ? ["Terkunci sementara","bad"] : u.ready?["Aktif","ok"]:["Menunggu undangan","warn"];
      const me = u.id===ME.id;
      return `<tr><td><b>${esc(u.name)}</b>${me?' <span class="pill info" style="font-size:10px">Anda</span>':""}${u.tutorId?`<br><small style="color:var(--muted)">Tutor: ${esc(getTutor(u.tutorId)?.nama||"—")}</small>`:""}</td>
        <td>${esc(u.email)}</td><td>${u.role==="tutor"||u.id===ME.id?`<span class="pill ${u.role==="pimpinan"?"gold":"info"}">${ROLE_NAME[u.role]}</span>`:`<select style="width:auto;padding:4px 8px;font-size:12px" data-on-change="ubahPeran('${u.id}',this.value)">${["pimpinan","akademik","keuangan"].map(r=>`<option value="${r}" ${r===u.role?"selected":""}>${ROLE_NAME[r]}</option>`).join("")}</select>`}</td>
        <td><span class="pill ${st[1]}">${st[0]}</span></td><td>${u.lastLoginAt?new Date(u.lastLoginAt).toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short"}):"—"}</td>
        <td style="white-space:nowrap">
          <button class="btn btn-sm btn-light" data-on-click="kirimUndangan('${u.id}','${esc(u.email)}')">${u.ready?"🔁 Link reset":"✉️ Kirim ulang"}</button>
          ${me?"":`<button class="btn btn-sm btn-light" data-on-click="toggleAkun('${u.id}',${!u.active})">${u.active?"Nonaktifkan":"Aktifkan"}</button> <button class="btn btn-sm btn-danger" data-on-click="hapusAkun('${u.id}')">✕</button>`}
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
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-primary" data-on-click="${jenis==="tutor"?"createAccount({role:'tutor', email:$('ak_email').value.trim(), tutorId:$('ak_tutor').value})":"createAccount({role:$('ak_role').value, email:$('ak_email').value.trim(), name:$('ak_name').value.trim()})"}">Buat & Undang</button></div>`);
}
async function ubahPeran(id, role){ try{ await api("PATCH",`/api/users/${id}`,{role}); toast("Peran diubah ✓ (pengguna perlu login ulang)"); refreshAccounts(); }catch(e){ toast(e.message); refreshAccounts(); } }
async function kirimUndangan(id,email){ try{ showInviteResult(await api("POST",`/api/users/${id}/invite`,{}), email); }catch(e){ toast(e.message); } }
async function toggleAkun(id,active){ try{ await api("PATCH",`/api/users/${id}`,{active}); toast(active?"Akun diaktifkan ✓":"Akun dinonaktifkan ✓"); refreshAccounts(); }catch(e){ toast(e.message); } }
function hapusAkun(id){
  openModal(`<h3>Hapus akun login?</h3><p style="font-size:13.5px;color:var(--muted)">Akun login dihapus (data tutor tetap ada). Pengguna langsung keluar dari semua perangkat.</p>
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-danger" data-on-click="doHapusAkun('${id}')">Hapus</button></div>`);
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
  setActions(aiChat.length?`<button class="btn btn-light" data-on-click="aiChat=[];go('asisten')">🧹 Percakapan Baru</button>`:"");
  $("pageContent").innerHTML = `<div class="card">
    <div id="aiLog" style="min-height:220px;max-height:60vh;overflow-y:auto;margin-bottom:12px">
      ${aiChat.length ? aiChat.map(m=>`<div class="ai-msg ${m.role}">${m.role==="user"?esc(m.content):md(m.content)}</div>`).join("")
        : `<div class="empty" style="padding:20px"><span class="ic">✨</span>Asisten membaca data terbaru lembaga (tanpa PIN, nomor HP, atau email).<div class="chip-row" style="justify-content:center;margin-top:12px">${AI_SARAN.map(q=>`<button class="chip" data-on-click="aiAsk(this.textContent)">${esc(q)}</button>`).join("")}</div></div>`}
    </div>
    <div style="display:flex;gap:8px"><textarea id="aiQ" rows="2" placeholder="Tulis pertanyaan… (Enter untuk kirim)" style="flex:1"></textarea><button class="btn btn-gold" id="aiBtn" data-on-click="aiAsk()">Kirim</button></div>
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
    <div class="field"><label style="display:flex;justify-content:space-between;align-items:center">Pesan ${aiOn()?`<button type="button" class="btn btn-sm btn-light" data-on-click="aiPengingat('${studentId}','${m}',${sisa})">✨ Tulis ulang dengan AI</button>`:""}</label><textarea id="pg_text" rows="6">${esc(def)}</textarea></div>
    <div class="modal-actions" style="flex-wrap:wrap">
      <button class="btn btn-light" data-on-click="closeModal()">Tutup</button>
      ${s?.hp?(FEATURES.wa?`<button class="btn btn-gold" id="pg_wa" data-on-click="kirimWaApi('${studentId}','pg_text','pg_wa')">💬 Kirim WhatsApp (otomatis)</button>`:`<button class="btn btn-gold" data-on-click="window.open(waUrl('${esc(s.hp)}',$('pg_text').value),'_blank','noopener')">💬 Buka WhatsApp</button>`):`<span style="font-size:12px;color:var(--muted);align-self:center">No. WA belum diisi</span>`}
      ${FEATURES.email && s?.emailOrtu?`<button class="btn btn-primary" id="pg_mail" data-on-click="kirimEmailOrtu('${studentId}','Pengingat SPP ${esc(monthLabelID(m))}',$('pg_text').value,'pg_mail')">✉️ Kirim Email</button>`:""}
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
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Tutup</button>${p.hp?`<button class="btn btn-gold" data-on-click="window.open(waUrl('${esc(p.hp)}',$('pg_text').value),'_blank','noopener')">💬 Kirim WhatsApp</button>`:""}</div>`);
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


/* ===== features.js ===== */
/* =====================================================
   HD JUNIOR — Fitur v2.1: tutup buku, persetujuan, konfirmasi bayar, pengumpulan tugas,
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
        <td style="white-space:nowrap">${canDo("approve") && e.approval.requestedBy!==ME.id ? `<button class="btn btn-sm btn-primary" data-on-click="approveExpense('${e.id}',true)">✓ Setujui</button> <button class="btn btn-sm btn-danger" data-on-click="approveExpense('${e.id}',false)">Tolak</button>` : `<small style="color:var(--muted)">${e.approval.requestedBy===ME.id?"perlu pimpinan lain":"menunggu pimpinan"}</small>`}</td></tr>`).join("")}
      </tbody></table></div><p style="font-size:12px;color:var(--muted);margin-top:8px">Pembayaran Management Fee & Profit Sharing baru dihitung "sudah dibayar" setelah disetujui pimpinan lain (bukan yang mencatat).</p></div>`:""}
    <div class="card"><h3>🔒 Tutup Buku Bulanan</h3><div class="tbl-wrap"><table>
      <thead><tr><th>Bulan</th><th>Pendapatan</th><th>Pengeluaran</th><th>Profit Siap</th><th>Status</th><th></th></tr></thead><tbody>
      ${months.map(mm=>{ const r=reportData(mm); const l=LOCKS.find(x=>x.month===mm);
        return `<tr><td><b>${esc(monthLabelID(mm))}</b></td><td>${rupiah(r.income)}</td><td>${rupiah(r.expenseTotal)}</td><td>${rupiah(r.profitReady)}</td>
        <td>${l?`<span class="pill gray">🔒 Ditutup</span><br><small style="color:var(--muted)">${esc(l.lockedBy)} · ${fmtDT(l.lockedAt)}</small>`:`<span class="pill info">Terbuka</span>`}</td>
        <td style="white-space:nowrap">${canDo("closeBooks")?(l?`<button class="btn btn-sm btn-light" data-on-click="formBukaBuku('${mm}')">Buka kembali</button>`:`<button class="btn btn-sm btn-primary" data-on-click="formTutupBuku('${mm}')">Tutup buku</button>`):""}</td></tr>`; }).join("")}
      </tbody></table></div>
      <p style="font-size:12px;color:var(--muted);margin-top:8px">Setelah ditutup, pemasukan & pengeluaran bulan itu tidak bisa ditambah, diubah, atau dibatalkan. Hanya pimpinan yang bisa membuka kembali, dengan alasan yang tercatat di jejak audit.</p></div>`;
};
function formTutupBuku(m){
  openModal(`<h3>Tutup buku ${esc(monthLabelID(m))}?</h3><p style="font-size:13px;color:var(--muted);margin-bottom:10px">Pastikan semua SPP, pengeluaran, fee, dan profit sharing bulan ini sudah dicatat. Cetak laporan keuangannya terlebih dahulu.</p>
    <div class="field"><label>Catatan (opsional)</label><input id="tb_note" placeholder="mis. sudah dicek bersama keuangan"></div>
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-primary" data-on-click="doTutupBuku('${m}')">🔒 Tutup Buku</button></div>`);
}
async function doTutupBuku(m){
  if(hasUnsyncedChanges()) await syncNow();
  try{ const r=await api("POST","/api/finance/close",{bulan:m, catatan:$("tb_note").value.trim()}); LOCKS=r.locks; closeModal(); toast("Buku "+monthLabelID(m)+" ditutup ✓"); go(currentPage); }catch(e){ toast(e.message); }
}
function formBukaBuku(m){
  openModal(`<h3>Buka kembali ${esc(monthLabelID(m))}?</h3><div class="field"><label>Alasan (wajib, tercatat di audit)</label><input id="tb_reason" placeholder="mis. koreksi pembayaran SPP yang terlewat"></div>
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-danger" data-on-click="doBukaBuku('${m}')">Buka Kembali</button></div>`);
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
      <button class="btn btn-gold btn-block" id="kf_btn" data-on-click="kirimKonfirmasi()">Kirim Konfirmasi</button>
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
      <td style="white-space:nowrap">${k.status==="menunggu"&&canDo("confirmPay")?`<button class="btn btn-sm btn-primary" data-on-click="setujuiKonfirmasi('${k.id}')">✓ Setujui</button> <button class="btn btn-sm btn-danger" data-on-click="tolakKonfirmasi('${k.id}')">Tolak</button>`:""}</td></tr>`; }).join("") || '<tr><td colspan="7"><div class="empty"><span class="ic">📤</span>Belum ada konfirmasi dari orang tua.</div></td></tr>'}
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
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-gold" id="pk_btn" data-on-click="kumpulTugas('${tugasId}')">Kumpulkan</button></div>`);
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
  if(p) return `<div style="margin-top:6px"><span class="pill info">Terkumpul ${fmtDT(p.submittedAt)}</span> <button class="btn btn-sm btn-light" data-on-click="formKumpulTugas('${t.id}')">Ubah</button></div>`;
  return SESSION.role==="siswa" ? `<div style="margin-top:6px"><button class="btn btn-sm btn-gold" data-on-click="formKumpulTugas('${t.id}')">📤 Kumpulkan</button></div>` : `<div style="margin-top:6px"><span class="pill warn">Belum dikumpulkan</span></div>`;
}
function formNilaiTugas(tugasId){
  const t=DB.tugas.find(x=>x.id===tugasId); if(!t) return;
  const anak=DB.siswa.filter(s=>s.kelasId===t.kelasId && s.status==="Aktif");
  openModal(`<h3>Penilaian: ${esc(t.judul)}</h3><div style="max-height:60vh;overflow:auto">${anak.map(s=>{ const p=pengumpulanOf(t.id,s.id);
    return `<div style="border-bottom:1px solid #EDF2F7;padding:10px 0"><b>${esc(s.nama)}</b> ${p?`<span class="pill info" style="font-size:10.5px">${fmtDT(p.submittedAt)}</span>`:`<span class="pill warn" style="font-size:10.5px">belum mengumpulkan</span>`}
      ${p?`<div style="font-size:13px;margin:6px 0;white-space:pre-wrap">${esc(p.jawaban||"")}</div>${p.link?linkBtn(p.link,"Buka link"):""} ${fileLink(p.fileId)}
      <div class="row" style="margin-top:6px"><div class="field"><label>Nilai (0–100)</label><input type="number" min="0" max="100" id="nt_${p.id}" value="${p.nilai??""}"></div><div class="field"><label>Komentar</label><input id="nk_${p.id}" value="${esc(p.komentar||"")}"></div></div>`:""}</div>`; }).join("") || '<div class="empty">Tidak ada siswa aktif.</div>'}</div>
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Tutup</button><button class="btn btn-primary" data-on-click="simpanNilaiTugas('${t.id}')">Simpan Nilai</button></div>`);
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
  setActions(`<input type="month" value="${sesiBulan}" data-on-change="sesiBulan=this.value||bulanIni;go('sesi')" style="width:auto">`);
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
        ${p?"✅ tercatat":d<now?`<button class="btn btn-sm btn-light" style="padding:2px 6px;font-size:11px" data-on-click="formPresensi(${tutorId?`'${tutorId}'`:"null"},'${k.id}','${d}')">isi presensi</button>`:d===now?`<button class="btn btn-sm btn-gold" style="padding:2px 6px;font-size:11px" data-on-click="formPresensi(${tutorId?`'${tutorId}'`:"null"},'${k.id}','${d}')">isi hari ini</button>`:"<span style='color:var(--muted)'>akan datang</span>"}</div>`; }).join("");
    const pengganti=pres.filter(p=>p.jenis==="Pengganti"); r.pengganti+=pengganti.length;
    const ekstra=pres.filter(p=>p.jenis!=="Pengganti" && !jadwal.includes(p.tanggal));
    return `<div class="card"><h3>${esc(k.nama)} <small style="font-weight:500;color:var(--muted);font-size:12.5px">${esc(tutorNm)} · ${(k.hari||[]).join(", ")||"hari belum diatur"} · ${esc(k.jam||"")}</small>
      <button class="btn btn-sm btn-light" data-on-click="formPresensi(${tutorId?`'${tutorId}'`:"null"},'${k.id}','','Pengganti')">+ Kelas Pengganti</button></h3>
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
      ${pimpinan?`<button class="btn btn-primary" data-on-click="simpanNotif()">Simpan</button> <button class="btn btn-light" data-on-click="jalankanNotif()">▶ Jalankan sekarang</button>`:""}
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
        <div>Email (SMTP)</div><div>${onoff(s.features.email)} <button class="btn btn-sm btn-light" data-on-click="ujiLayanan('email')">Kirim email uji</button></div>
        <div>WhatsApp API</div><div>${onoff(s.features.wa)} ${s.features.waProvider?esc(s.features.waProvider):""} <button class="btn btn-sm btn-light" data-on-click="ujiLayanan('wa')">Kirim WA uji</button></div>
        <div>AI (Claude)</div><div>${onoff(s.features.ai)} ${esc(s.features.aiModel)} <button class="btn btn-sm btn-light" data-on-click="ujiLayanan('ai')">Tes AI</button></div>
        <div>Verifikasi 2 langkah</div><div>${onoff(s.features.twoFactor)}</div>
        <div>Penjadwal notifikasi</div><div>${onoff(s.features.scheduler)}</div>
      </div><div id="ujiHasil" style="font-size:12.5px;margin-top:10px"></div></div>
      <div class="card"><h3>📦 Isi Database</h3><div class="kv">${s.counts.map(c=>`<div>${esc(c.collection)}</div><div>${c.n}</div>`).join("")}</div></div>
    </div>
    <div class="card"><h3>🐞 Galat Belum Ditangani (${s.errors.length})</h3>${s.errors.length?`<div class="tbl-wrap"><table><thead><tr><th>Waktu</th><th>Sumber</th><th>Pesan</th><th>Lokasi</th><th></th></tr></thead><tbody>
      ${s.errors.map(e=>`<tr><td style="white-space:nowrap">${fmtDT(e.at)}</td><td>${esc(e.source)}</td><td>${esc(e.message)}<br><small style="color:var(--muted)">${esc(e.user_label||"")}</small></td><td style="font-size:12px">${esc(e.path||"")}</td><td><button class="btn btn-sm btn-light" data-on-click="tandaiGalat(${Number(e.id)})">Selesai</button></td></tr>`).join("")}</tbody></table></div>`:'<div class="empty">Tidak ada galat ✓</div>'}</div>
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
const KEBIJAKAN_PRIVASI = `HD Junior menyimpan data pribadi siswa dan orang tua (nama, NIS, kontak, kehadiran, nilai, dan pembayaran) hanya untuk keperluan layanan kursus: administrasi kelas, laporan belajar, penagihan, dan komunikasi dengan orang tua/wali.
• Data disimpan di server lembaga yang dilindungi password, enkripsi koneksi (HTTPS), dan pencatatan akses.
• Data tidak dijual atau dibagikan ke pihak lain, kecuali penyedia layanan yang diperlukan (pengiriman email/WhatsApp, dan asisten AI untuk menyusun laporan tanpa nomor HP, email, atau PIN).
• Orang tua/wali berhak meminta salinan data anaknya (menu Data Pribadi), meminta perbaikan, atau meminta penghapusan identitas setelah anak tidak lagi aktif.
• Setelah siswa berhenti/lulus, identitas disimpan paling lama sesuai masa simpan lembaga, lalu dianonimkan. Catatan keuangan tanpa identitas tetap disimpan untuk keperluan pembukuan.
Dasar: UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi.`;
function bukaKebijakanPrivasi(){
  openModal(`<h3>🔐 Kebijakan Privasi</h3><div style="font-size:13px;line-height:1.7;white-space:pre-line">${esc(KEBIJAKAN_PRIVASI)}</div><div class="modal-actions"><button class="btn btn-primary" data-on-click="closeModal()">Tutup</button></div>`);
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
      <button class="btn btn-primary" data-on-click="simpanPrivasi()">Simpan</button> <button class="btn btn-light" data-on-click="bukaKebijakanPrivasi()">Lihat teks kebijakan</button>
      <p style="font-size:12px;color:var(--muted);margin-top:10px">Siswa tanpa catatan persetujuan: <b>${DB.siswa.filter(s=>s.status==="Aktif"&&!s.persetujuan).length}</b> (isi di form Edit Siswa).</p></div>
    <div class="card"><h3>🔎 Ekspor / Anonimkan Siswa</h3>
      <div class="field"><label>Siswa</label><select id="pv_sis">${DB.siswa.slice().sort((a,b)=>a.nama.localeCompare(b.nama)).map(s=>`<option value="${s.id}">${esc(s.nama)} — ${esc(s.nis)} (${esc(s.status)})</option>`).join("")}</select></div>
      <button class="btn btn-light" data-on-click="window.location.href='/api/privacy/export/'+encodeURIComponent($('pv_sis').value)">⬇️ Ekspor Data</button>
      <button class="btn btn-danger" data-on-click="formAnonim($('pv_sis').value)">Anonimkan</button></div></div>
    <div class="card"><h3>⏰ Melewati Masa Simpan</h3><div id="pvDue"><div class="empty">Memuat…</div></div></div>`;
  try{
    const r=await api("GET","/api/privacy/due"); if(currentPage!=="privasi") return;
    $("pvDue").innerHTML = r.siswa.length ? `<p style="font-size:12.5px;color:var(--muted);margin-bottom:8px">Siswa berhenti/lulus sebelum ${esc(r.batas)} (masa simpan ${r.retensiBulan} bulan):</p><div class="tbl-wrap"><table><thead><tr><th>Nama</th><th>NIS</th><th>Status</th><th>Berhenti</th><th></th></tr></thead><tbody>
      ${r.siswa.map(s=>`<tr><td>${esc(s.nama)}</td><td>${esc(s.nis)}</td><td>${esc(s.status)}</td><td>${esc(s.berhenti||"—")}</td><td><button class="btn btn-sm btn-danger" data-on-click="formAnonim('${s.id}')">Anonimkan</button></td></tr>`).join("")}</tbody></table></div>` : '<div class="empty">Tidak ada data yang melewati masa simpan ✓</div>';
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
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-danger" data-on-click="doAnonim('${id}')">Anonimkan Permanen</button></div>`);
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
  catch(e){ $("modalBox").innerHTML = `<h3>Riwayat</h3><div class="empty">${esc(e.message)}</div><div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Tutup</button></div>`; return; }
  const rows = (r.rows||[]).map(h=>{
    const d = h.detail||{}, ch = d.diubah ? Object.entries(d.diubah) : [];
    const lain = Object.entries(d).filter(([k])=>!["diubah"].includes(k) && d[k]!==null && typeof d[k]!=="object").map(([k,v])=>`${HIST_FIELD[k]||k}: ${k==="amount"?rupiah(v):esc(v)}`).join(" · ");
    return `<div class="hist-item"><b>${HIST_ACTION[h.action]||esc(h.action)}</b> <small>· ${fmtDT(h.at)} · ${esc(h.actor_label||"sistem")}</small>
      ${ch.length?`<table>${ch.map(([k,[a,b]])=>`<tr><td style="color:var(--muted)">${esc(HIST_FIELD[k]||k)}</td><td><s style="color:var(--muted)">${esc(a)||"—"}</s> → <b>${esc(b)||"—"}</b></td></tr>`).join("")}</table>`:(lain?`<div><small>${lain}</small></div>`:"")}</div>`;
  }).join("");
  $("modalBox").innerHTML = `<h3>🕘 Riwayat — ${esc(judul||id)}</h3>${rows||'<div class="empty">Belum ada riwayat tercatat.</div>'}
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Tutup</button></div>`;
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
    <div class="card"><h3>🔑 Kunci API <button class="btn btn-sm btn-gold" data-on-click="formKunciApi()">+ Buat Kunci</button></h3>
      <p style="font-size:13.5px;color:var(--muted);margin-bottom:12px">Dipakai n8n di header <code>x-api-key</code>. Kunci hanya berlaku untuk alamat <code>/api/integrasi/…</code> dan hanya untuk hak yang dicentang. Kunci asli hanya ditampilkan <b>sekali</b> saat dibuat.</p>
      ${d.keys.length?`<div class="tbl-wrap"><table><thead><tr><th>Nama</th><th>Awalan</th><th>Hak</th><th>Terakhir dipakai</th><th>Status</th><th></th></tr></thead><tbody>${d.keys.map(k=>`<tr>
        <td><b>${esc(k.name)}</b><br><small style="color:var(--muted)">dibuat ${fmtDT(k.createdAt)} · ${esc(k.createdBy||"")}</small></td>
        <td><code>${esc(k.prefix)}…</code></td><td>${k.scopes.map(s=>`<span class="pill info">${esc(s)}</span>`).join(" ")}</td>
        <td>${k.lastUsedAt?`${fmtDT(k.lastUsedAt)}<br><small style="color:var(--muted)">${esc(k.lastIp||"")}</small>`:"Belum pernah"}</td>
        <td>${k.revokedAt?`<span class="pill gray">Dicabut</span>`:`<span class="pill ok">Aktif</span>`}</td>
        <td>${k.revokedAt?"":`<button class="btn btn-sm btn-danger" data-on-click="cabutKunciApi('${esc(k.id)}','${esc(k.name).replace(/'/g,"")}')">Cabut</button>`}</td></tr>`).join("")}</tbody></table></div>`:'<div class="empty">Belum ada kunci. Buat satu untuk n8n.</div>'}
    </div>
    <div class="card"><h3>📡 Alamat untuk n8n</h3>
      <div class="kv">
        <div><span class="pill gold">POST</span> Lead baru</div><div><code>${base}/api/integrasi/lead</code><br><small style="color:var(--muted)">JSON: <code>{"nama":"…","wa":"0812…","program":"Kids","sumber":"Konektor","catatan":"…"}</code> → masuk ke Pendaftaran (PSB). Nomor yang sama dalam 30 hari tidak dibuat ganda.</small></div>
        <div><span class="pill info">GET</span> Ringkasan harian</div><div><code>${base}/api/integrasi/ringkasan?tanggal=${iso(today)}</code><br><small style="color:var(--muted)">Siswa aktif, pemasukan hari ini, SPP bulan ini, lead, presensi, kas — untuk laporan jam 21.00 & KPI.</small> <button class="btn btn-sm btn-light" data-on-click="pratinjauIntegrasi('ringkasan')">Pratinjau</button></div>
        <div><span class="pill info">GET</span> Tunggakan SPP</div><div><code>${base}/api/integrasi/spp-tunggakan</code> <small>(opsional <code>?bulan=YYYY-MM</code>)</small><br><small style="color:var(--muted)">Per siswa: bulan tertunggak, sisa, nama & nomor WA orang tua (format 62…) — untuk pengingat lewat Konektor.</small> <button class="btn btn-sm btn-light" data-on-click="pratinjauIntegrasi('spp-tunggakan')">Pratinjau</button></div>
      </div>
      <pre id="intPreview" style="display:none;margin-top:12px;max-height:340px;overflow:auto;background:#1E293B;color:#E2E8F0;border-radius:14px;padding:14px;font-size:12px"></pre>
    </div>
    <div class="card"><h3>📤 Kabar ke n8n (webhook) ${w.aktif?`<span><button class="btn btn-sm btn-light" data-on-click="tesWebhook()">Kirim kabar uji</button> ${w.gagal?`<button class="btn btn-sm btn-light" data-on-click="ulangWebhook()">Kirim ulang yang gagal</button>`:""}</span>`:""}</h3>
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
      <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Batal</button><button class="btn btn-primary" id="ka_btn" data-on-click="buatKunciApi()">Buat</button></div>`);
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
      <div class="modal-actions"><button class="btn btn-light" data-on-click="salinTeks('ka_key')">📋 Salin</button><button class="btn btn-primary" data-on-click="closeModal();go('integrasi')">Sudah saya simpan</button></div>`;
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
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Tutup</button>${canDo("finance")?`<button class="btn btn-primary" data-on-click="closeModal();lihatKasMasuk()">Buka daftar Pemasukan</button>`:""}</div>`);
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
    <div class="form-actions"><button class="primary" data-on-click="setSafetyFloor.value=${floor};setHealthyReserve.value=${healthy};toast('Angka usulan diisi — tekan Simpan Pengaturan untuk memakai.')">Isi usulan ke kolom pengaturan</button></div>
  </div>`;
}

// ---------- Rekonsiliasi kas: bandingkan saldo aplikasi dengan saldo riil ----------
function formRekonsiliasi(){
  openModal(`<h3>🔍 Rekonsiliasi Kas</h3>
    <p style="font-size:13.5px;color:var(--muted);margin-bottom:10px">Masukkan saldo <b>riil</b> (rekening + tunai) per tanggal tertentu. Sistem membandingkannya dengan saldo aplikasi dan menampilkan kemungkinan penyebab selisih.</p>
    <div class="row"><div class="field"><label class="req">Saldo riil (Rp)</label><input id="rk_riil" type="number" min="0"></div>
    <div class="field"><label>Per tanggal</label><input id="rk_tgl" type="date" value="${iso(today)}"></div></div>
    <div id="rk_hasil"></div>
    <div class="modal-actions"><button class="btn btn-light" data-on-click="closeModal()">Tutup</button><button class="btn btn-primary" data-on-click="hitungRekonsiliasi()">Bandingkan</button></div>`);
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


/* ===== forms.js ===== */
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


/* ===== export.js ===== */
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


/* ===== pwa.js ===== */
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
  openModal(`<h3>Pasang HD Junior di HP</h3><p style="font-size:13.5px;line-height:1.7"><b>Android (Chrome):</b> menu ⋮ → <i>Tambahkan ke layar utama</i> / <i>Instal aplikasi</i>.<br><b>iPhone (Safari):</b> tombol Bagikan ⬆️ → <i>Tambah ke Layar Utama</i>.</p><div class="modal-actions"><button class="btn btn-primary" data-on-click="closeModal()">OK</button></div>`);
}

const HANDLER_SCOPE = {get ARSIP(){return ARSIP},set ARSIP(v){ARSIP=v},get CSRF(){return CSRF},set CSRF(v){CSRF=v},get DB(){return DB},set DB(v){DB=v},get FEATURES(){return FEATURES},set FEATURES(v){FEATURES=v},get LOCKS(){return LOCKS},set LOCKS(v){LOCKS=v},get ME(){return ME},set ME(v){ME=v},get OFFLINE(){return OFFLINE},set OFFLINE(v){OFFLINE=v},get SESSION(){return SESSION},set SESSION(v){SESSION=v},get aiChat(){return aiChat},set aiChat(v){aiChat=v},get authTab(){return authTab},set authTab(v){authTab=v},get clientErrCount(){return clientErrCount},set clientErrCount(v){clientErrCount=v},get currentPage(){return currentPage},set currentPage(v){currentPage=v},get deferredInstall(){return deferredInstall},set deferredInstall(v){deferredInstall=v},get editingExpenseId(){return editingExpenseId},set editingExpenseId(v){editingExpenseId=v},get editingId(){return editingId},set editingId(v){editingId=v},get editingPaymentId(){return editingPaymentId},set editingPaymentId(v){editingPaymentId=v},get founderDraft(){return founderDraft},set founderDraft(v){founderDraft=v},get payDateFilter(){return payDateFilter},set payDateFilter(v){payDateFilter=v},get sesiBulan(){return sesiBulan},set sesiBulan(v){sesiBulan=v},get state(){return state},set state(v){state=v},get tagihanBulan(){return tagihanBulan},set tagihanBulan(v){tagihanBulan=v},get $(){return $},get ACAD_COLS(){return ACAD_COLS},get AI_SARAN(){return AI_SARAN},get ARRAY_KEYS(){return ARRAY_KEYS},get ASSET_CATS(){return ASSET_CATS},get AUDIT_LABEL(){return AUDIT_LABEL},get BUSINESS_CATS(){return BUSINESS_CATS},get CAT_HINTS(){return CAT_HINTS},get CRC_TABLE(){return CRC_TABLE},get EXP(){return EXP},get FC(){return FC},get FIN_DEFAULT_SETTINGS(){return FIN_DEFAULT_SETTINGS},get FIN_DESC(){return FIN_DESC},get GROWTH_CATS(){return GROWTH_CATS},get HARI_IDX(){return HARI_IDX},get HDJUNIOR_LOGO(){return HDJUNIOR_LOGO},get HIST_ACTION(){return HIST_ACTION},get HIST_FIELD(){return HIST_FIELD},get KEBIJAKAN_PRIVASI(){return KEBIJAKAN_PRIVASI},get MENUS(){return MENUS},get MONEY_LABEL(){return MONEY_LABEL},get MONTH_SUPPORTED(){return MONTH_SUPPORTED},get OPEX_CATS(){return OPEX_CATS},get OTHER_BIZ_CATS(){return OTHER_BIZ_CATS},get PAGES(){return PAGES},get PAY(){return PAY},get PSB_STATUS(){return PSB_STATUS},get ROLES(){return ROLES},get ROLE_KEY(){return ROLE_KEY},get ROLE_NAME(){return ROLE_NAME},get ST(){return ST},get SYNC(){return SYNC},get SYNC_COLS(){return SYNC_COLS},get WAJIB_KATA(){return WAJIB_KATA},get WRITABLE(){return WRITABLE},get aiOn(){return aiOn},get allowKey(){return allowKey},get avg(){return avg},get budgetBars(){return budgetBars},get bulanIni(){return bulanIni},get canDo(){return canDo},get cashBalance(){return cashBalance},get cashExpenseAll(){return cashExpenseAll},get cashIncomeAll(){return cashIncomeAll},get cashOperationalCarryoverAll(){return cashOperationalCarryoverAll},get closingArrearsNote(){return closingArrearsNote},get closingArrearsProfit(){return closingArrearsProfit},get closingCarryProfit(){return closingCarryProfit},get closingEligibleProfit(){return closingEligibleProfit},get closingOpenDate(){return closingOpenDate},get closingPaidProfit(){return closingPaidProfit},get closingRegularProfit(){return closingRegularProfit},get closingSafeProfit(){return closingSafeProfit},get closingStatus(){return closingStatus},get daysAgo(){return daysAgo},get daysAhead(){return daysAhead},get eAmount(){return eAmount},get eCategory(){return eCategory},get eDate(){return eDate},get eDesc(){return eDesc},get ePeriod(){return ePeriod},get eRecipient(){return eRecipient},get eRecipientWrap(){return eRecipientWrap},get esc(){return esc},get expenseCancelBtn(){return expenseCancelBtn},get expenseRows(){return expenseRows},get expenseSaveBtn(){return expenseSaveBtn},get fileLink(){return fileLink},get fmt(){return fmt},get fmtDT(){return fmtDT},get fmtDate(){return fmtDate},get founderCashAvailable(){return founderCashAvailable},get founderCompRows(){return founderCompRows},get founderMgmtSafe(){return founderMgmtSafe},get founderOutstandingTotal(){return founderOutstandingTotal},get founderPaidTotal(){return founderPaidTotal},get founderPendingTotal(){return founderPendingTotal},get founderPotential(){return founderPotential},get founderProfitPaid(){return founderProfitPaid},get founderProfitSafe(){return founderProfitSafe},get founderProtectedFunds(){return founderProtectedFunds},get founderRegularTeacherDue(){return founderRegularTeacherDue},get founderSafeTotal(){return founderSafeTotal},get founderTeachingAdvance(){return founderTeachingAdvance},get founderTeachingSafe(){return founderTeachingSafe},get fundGrowthBalance(){return fundGrowthBalance},get fundMgmtBalance(){return fundMgmtBalance},get fundOpexBalance(){return fundOpexBalance},get fundProfitBalance(){return fundProfitBalance},get fundProfitSafe(){return fundProfitSafe},get fundTeachingAdvance(){return fundTeachingAdvance},get fundTeachingDue(){return fundTeachingDue},get fundTeachingUnfunded(){return fundTeachingUnfunded},get getKelas(){return getKelas},get getSiswa(){return getSiswa},get getTutor(){return getTutor},get idr(){return idr},get isGanti(){return isGanti},get isLocked(){return isLocked},get iso(){return iso},get jenisPill(){return jenisPill},get linkBtn(){return linkBtn},get mCashBalance(){return mCashBalance},get mCashStatus(){return mCashStatus},get mCollection(){return mCollection},get mExpense(){return mExpense},get mFounderDue(){return mFounderDue},get mFounderSafe(){return mFounderSafe},get mIncome(){return mIncome},get mIncomeBreakdown(){return mIncomeBreakdown},get mReceivable(){return mReceivable},get mStudents(){return mStudents},get mUnpaid(){return mUnpaid},get managementBalance(){return managementBalance},get managementFeeRows(){return managementFeeRows},get managementIncome(){return managementIncome},get managementMonth(){return managementMonth},get managementPaid(){return managementPaid},get managementReady(){return managementReady},get managementTotal(){return managementTotal},get menuItems(){return menuItems},get monthNow(){return monthNow},get namaHari(){return namaHari},get pAmount(){return pAmount},get pDate(){return pDate},get pFulfilled(){return pFulfilled},get pFulfilledWrap(){return pFulfilledWrap},get pMethod(){return pMethod},get pMonth(){return pMonth},get pMonthWrap(){return pMonthWrap},get pNote(){return pNote},get pStudent(){return pStudent},get pStudentWrap(){return pStudentWrap},get pTitle(){return pTitle},get pType(){return pType},get paidAmount(){return paidAmount},get paidCount(){return paidCount},get paymentCancelBtn(){return paymentCancelBtn},get paymentRows(){return paymentRows},get paymentSaveBtn(){return paymentSaveBtn},get pengumpulanOf(){return pengumpulanOf},get printReportMonth(){return printReportMonth},get profitAdvice(){return profitAdvice},get psGrowth(){return psGrowth},get psIncome(){return psIncome},get psMgmt(){return psMgmt},get psModuleCost(){return psModuleCost},get psModuleIncome(){return psModuleIncome},get psModuleMargin(){return psModuleMargin},get psModuleMatured(){return psModuleMatured},get psModuleProfitReady(){return psModuleProfitReady},get psOpex(){return psOpex},get psOther(){return psOther},get psOtherIncome(){return psOtherIncome},get psProductProfitReady(){return psProductProfitReady},get psProfit(){return psProfit},get psProfitHeld(){return psProfitHeld},get psProfitReady(){return psProfitReady},get psRegistrationCost(){return psRegistrationCost},get psRegistrationIncome(){return psRegistrationIncome},get psRegistrationMargin(){return psRegistrationMargin},get psRegistrationMatured(){return psRegistrationMatured},get psRegistrationProfitReady(){return psRegistrationProfitReady},get psSppCollected(){return psSppCollected},get psSppIncome(){return psSppIncome},get psTeaching(){return psTeaching},get psbPill(){return psbPill},get rBudget(){return rBudget},get rCollection(){return rCollection},get rExpenseDetail(){return rExpenseDetail},get rGrowth(){return rGrowth},get rIncomeDetail(){return rIncomeDetail},get rProfit(){return rProfit},get rStudentList(){return rStudentList},get rSummary(){return rSummary},get rTeaching(){return rTeaching},get rUnpaid(){return rUnpaid},get reportMonth(){return reportMonth},get reportNote(){return reportNote},get reportPreset(){return reportPreset},get rupiah(){return rupiah},get safeLink(){return safeLink},get setFounderFee(){return setFounderFee},get setGrowth(){return setGrowth},get setMgmt(){return setMgmt},get setOpeningBalance(){return setOpeningBalance},get setOpex(){return setOpex},get setRegularFee(){return setRegularFee},get setSpp(){return setSpp},get stars(){return stars},get sumBusinessExpense(){return sumBusinessExpense},get sumCashInMonth(){return sumCashInMonth},get sumCashOutMonth(){return sumCashOutMonth},get sumExpenseTotal(){return sumExpenseTotal},get sumFounderOutstanding(){return sumFounderOutstanding},get sumFounderPaid(){return sumFounderPaid},get sumFounderSafe(){return sumFounderSafe},get sumFounderTotalDue(){return sumFounderTotalDue},get sumGrowth(){return sumGrowth},get sumIncome(){return sumIncome},get sumMgmt(){return sumMgmt},get sumMgmtOutstanding(){return sumMgmtOutstanding},get sumMgmtPaid(){return sumMgmtPaid},get sumModuleCost(){return sumModuleCost},get sumModuleIncome(){return sumModuleIncome},get sumModuleMargin(){return sumModuleMargin},get sumModuleProfitReady(){return sumModuleProfitReady},get sumNetCash(){return sumNetCash},get sumOpex(){return sumOpex},get sumOtherIncome(){return sumOtherIncome},get sumProductProfitReady(){return sumProductProfitReady},get sumProfit(){return sumProfit},get sumProfitHeld(){return sumProfitHeld},get sumProfitReady(){return sumProfitReady},get sumProfitSafe(){return sumProfitSafe},get sumRegistrationCost(){return sumRegistrationCost},get sumRegistrationIncome(){return sumRegistrationIncome},get sumRegistrationMargin(){return sumRegistrationMargin},get sumRegistrationProfitReady(){return sumRegistrationProfitReady},get sumSppCollected(){return sumSppCollected},get sumSppIncome(){return sumSppIncome},get sumTeaching(){return sumTeaching},get sumTeachingAdvance(){return sumTeachingAdvance},get sumTeachingFromSpp(){return sumTeachingFromSpp},get sumTeachingOutstanding(){return sumTeachingOutstanding},get sumTeachingPaid(){return sumTeachingPaid},get sumTeachingUnfunded(){return sumTeachingUnfunded},get teachingRows(){return teachingRows},get tfAdvance(){return tfAdvance},get tfBalance(){return tfBalance},get tfDue(){return tfDue},get tfFromSpp(){return tfFromSpp},get tfOpexAfter(){return tfOpexAfter},get tfOpexBefore(){return tfOpexBefore},get tfPaid(){return tfPaid},get tfPaymentStatus(){return tfPaymentStatus},get tfPaymentWindow(){return tfPaymentWindow},get tfSafePayable(){return tfSafePayable},get tfUnfunded(){return tfUnfunded},get tglFile(){return tglFile},get today(){return today},get todayStr(){return todayStr},get totalTeachingFee(){return totalTeachingFee},get uid(){return uid},get unpaidAmount(){return unpaidAmount},get unpaidCount(){return unpaidCount},get unpaidList(){return unpaidList},get waUrl(){return waUrl},get waValid(){return waValid},get xmlEsc(){return xmlEsc}};

// ---------- INIT ----------
boot();
