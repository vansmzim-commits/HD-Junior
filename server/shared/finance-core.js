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
