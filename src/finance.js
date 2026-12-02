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
const psMgmtHanny = document.getElementById('psMgmtHanny');
const psMgmtDhea = document.getElementById('psMgmtDhea');
const psOther = document.getElementById('psOther');
const psProfit = document.getElementById('psProfit');
const psProfitReady = document.getElementById('psProfitReady');
const psProfitHeld = document.getElementById('psProfitHeld');
const psHanny = document.getElementById('psHanny');
const psDhea = document.getElementById('psDhea');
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
const closingHannyProfit=document.getElementById('closingHannyProfit');
const closingDheaProfit=document.getElementById('closingDheaProfit');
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
const setHannyShare = document.getElementById('setHannyShare');
const setOpex = document.getElementById('setOpex');
const setGrowth = document.getElementById('setGrowth');
const setMgmt = document.getElementById('setMgmt');
const setMgmtHannyShare = document.getElementById('setMgmtHannyShare');
const setOpeningBalance = document.getElementById('setOpeningBalance');
// HDJUNIOR_EXPLICIT_DOM_BINDINGS_END



// ================================================================
// JEMBATAN DATA: modul keuangan membaca siswa & pengajar langsung dari
// data Course (DB.siswa, DB.tutor, DB.kelas). Transaksi keuangan
// disimpan di DB.fin. Jadi data siswa/tutor cukup diinput sekali.
// ================================================================
const FIN_DEFAULT_SETTINGS = {
  spp:185000, founderFee:65000, regularFee:60000,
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
      fee:Number(s.spp)||0, active:s.status==='Aktif', note:'',
      startMonth:/^\d{4}-\d{2}$/.test(s.mulaiSpp||'')?s.mulaiSpp:'',
      endMonth:/^\d{4}-\d{2}$/.test(s.berhentiSpp||'')?s.berhentiSpp:''
    };
  });
}
function save(){ persist(); }
function fuid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
function monthOf(date){return (date||'').slice(0,7)}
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
function paymentWindowPhase(m,asOfDate=todayStr){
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
function paymentWindowStatusLabel(m,asOfDate=todayStr){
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
function isClosingReached(m,asOfDate=todayStr){
  const open=paymentWindowOpenDate(m);
  return !!open && String(asOfDate||'')>=open;
}
function isPaymentWindowReached(m,asOfDate=todayStr){return isClosingReached(m,asOfDate)}
// Siswa yang ditagih SPP pada bulan m. Tanpa m = siswa aktif saat ini.
// mulaiSpp (startMonth) & berhentiSpp (endMonth) membuat perhitungan bulan lampau
// tidak berubah ketika siswa baru masuk atau berhenti di kemudian hari.
function studentBilledIn(s,m){
  if(!m) return s.active;
  if(s.startMonth && m<s.startMonth) return false;
  if(s.active) return true;
  return !!s.endMonth && m<s.endMonth;
}
function activeStudents(m){return state.students.filter(s=>studentBilledIn(s,m))}
function finMonth(){return document.getElementById('reportMonth')?.value||monthNow}
function paymentType(p){return p.type||'SPP'}
function isOperationalCarryover(p){return paymentType(p)==='Pemasukan Lainnya'}
function isProductIncome(p){return ['Pendaftaran','Modul'].includes(paymentType(p))}
function paymentTypeLabel(type){if(type==='Pemasukan Lainnya')return 'Saldo Operasional Bawaan';if(type==='Modul')return 'Modul Tambahan';return type}
function monthCashIn(m){return state.payments.filter(p=>monthOf(p.date)===m).reduce((a,b)=>a+Number(b.amount||0),0)}
// Kas pendapatan usaha menurut tanggal penerimaan. Dipakai untuk saldo kas, bukan untuk menentukan periode SPP.
function monthIncome(m){return state.payments.filter(p=>monthOf(p.date)===m && !isOperationalCarryover(p)).reduce((a,b)=>a+Number(b.amount||0),0)}
function monthOperationalCarryover(m){return state.payments.filter(p=>monthOf(p.date)===m && isOperationalCarryover(p)).reduce((a,b)=>a+Number(b.amount||0),0)}
function incomeTypeTotal(m,type){return state.payments.filter(p=>monthOf(p.date)===m && paymentType(p)===type).reduce((a,b)=>a+Number(b.amount||0),0)}
function fulfilledIncomeTypeTotal(m,type,cutoffMonth=null){return state.payments.filter(p=>monthOf(p.date)===m && paymentType(p)===type && p.fulfilled===true && (!cutoffMonth || monthOf(p.fulfilledDate||p.date)<=cutoffMonth)).reduce((a,b)=>a+Number(b.amount||0),0)}
function sppPeriodIncome(m){return state.payments.filter(p=>paymentType(p)==='SPP' && p.month===m).reduce((a,b)=>a+Number(b.amount||0),0)}
function periodSppDue(m){return activeStudents(m).reduce((a,s)=>a+Number(s.fee||state.settings.spp),0)}
function periodIncome(m){return periodSppDue(m)+incomeTypeTotal(m,'Pendaftaran')+incomeTypeTotal(m,'Modul')}
function periodMaturedIncome(m){
  const sppDue=periodSppDue(m);
  const sppCollected=Math.min(sppDue,sppPeriodIncome(m));
  return sppCollected+fulfilledIncomeTypeTotal(m,'Pendaftaran')+fulfilledIncomeTypeTotal(m,'Modul');
}
function monthExpenses(m){return state.expenses.filter(e=>monthOf(e.date)===m)}
function expensePeriod(e){return e.period||monthOf(e.date)}
function catTotal(m, cats){return monthExpenses(m).filter(e=>cats.includes(e.category)).reduce((a,b)=>a+Number(b.amount||0),0)}
function periodCostTotal(m,cats){return state.expenses.filter(e=>expensePeriod(e)===m && cats.includes(e.category)).reduce((a,b)=>a+Number(b.amount||0),0)}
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
function periodExpenseTotal(m){return state.expenses.filter(e=>expensePeriod(e)===m).reduce((a,e)=>a+Number(e.amount||0),0)}
function periodBusinessExpenseTotal(m){return state.expenses.filter(e=>expensePeriod(e)===m && !['Teaching Fee','Management Fee','Profit Sharing'].includes(e.category)).reduce((a,e)=>a+Number(e.amount||0),0)}
function founderKeyFromTeacherId(id){
  if(id==='teacher_hanny')return 'hanny';
  if(id==='teacher_dhea')return 'dhea';
  const t=teacherById(id); const n=(t?.name||'').toLowerCase();
  if(n.includes('hanny'))return 'hanny';
  if(n.includes('dhea'))return 'dhea';
  return '';
}
function founderRecipientId(key){return key==='hanny'?'teacher_hanny':'teacher_dhea'}
function expenseRecipientLabel(e){
  if(!e)return '-';
  if(e.recipientName)return e.recipientName;
  if(e.recipientId){
    const t=teacherById(e.recipientId); if(t)return t.name;
    if(e.recipientId==='teacher_hanny')return 'Ms Hanny';
    if(e.recipientId==='teacher_dhea')return 'Ms Dhea';
  }
  return ['Teaching Fee','Management Fee','Profit Sharing'].includes(e.category)?'Belum dialokasikan':'-';
}
function feeExpensePaid(m,category,recipientId=null,excludeExpenseId=null){
  return state.expenses.filter(e=>e.id!==excludeExpenseId && expensePeriod(e)===m && e.category===category && (!recipientId || e.recipientId===recipientId)).reduce((a,e)=>a+Number(e.amount||0),0);
}
function unallocatedFeePaid(m,category,excludeExpenseId=null){
  return state.expenses.filter(e=>e.id!==excludeExpenseId && expensePeriod(e)===m && e.category===category && !e.recipientId).reduce((a,e)=>a+Number(e.amount||0),0);
}
function teachingPaidTotal(m){return periodCostTotal(m,['Teaching Fee'])}
function teachingPaidTotalExcluding(m,excludeExpenseId=null){return state.expenses.filter(e=>e.id!==excludeExpenseId && expensePeriod(e)===m && e.category==='Teaching Fee').reduce((a,e)=>a+Number(e.amount||0),0)}
function teachingPaidByTeacher(m,teacherId,excludeExpenseId=null){
  const direct=feeExpensePaid(m,'Teaching Fee',teacherId,excludeExpenseId);
  const legacy=unallocatedFeePaid(m,'Teaching Fee',excludeExpenseId);
  if(legacy<=0)return direct;
  const t=teachingCalc(m); const row=t.rows.find(r=>r.id===teacherId); const total=t.total;
  return direct+(row&&total>0?legacy*(row.fee/total):0);
}
function managementPaidByFounder(m,key,excludeExpenseId=null){
  const id=founderRecipientId(key);
  const direct=feeExpensePaid(m,'Management Fee',id,excludeExpenseId);
  const legacy=unallocatedFeePaid(m,'Management Fee',excludeExpenseId);
  const pct=key==='hanny'?Math.max(0,Math.min(100,Number(state.settings.mgmtHannyShare??50)))/100:1-Math.max(0,Math.min(100,Number(state.settings.mgmtHannyShare??50)))/100;
  return direct+legacy*pct;
}
function profitPaidByFounder(m,key,excludeExpenseId=null){
  const id=founderRecipientId(key);
  const direct=feeExpensePaid(m,'Profit Sharing',id,excludeExpenseId);
  const legacy=unallocatedFeePaid(m,'Profit Sharing',excludeExpenseId);
  const h=Math.max(0,Math.min(100,Number(state.settings.hannyShare??50)))/100;
  return direct+legacy*(key==='hanny'?h:1-h);
}
function profitSharingPaidTotal(m){return periodCostTotal(m,['Profit Sharing'])}
function protectedUnfulfilledProductFunds(){
  const periods=[...new Set(state.payments.filter(isProductIncome).map(p=>monthOf(p.date)).filter(Boolean))];
  let protectedTotal=0;
  const configs=[['Pendaftaran','Paket Pendaftaran (Kaos & Modul)'],['Modul','Cetak Modul']];
  periods.forEach(m=>{
    configs.forEach(([type,costCat])=>{
      const totalRevenue=incomeTypeTotal(m,type);
      if(totalRevenue<=0)return;
      const unfulfilled=state.payments.filter(p=>monthOf(p.date)===m&&paymentType(p)===type&&p.fulfilled!==true).reduce((a,p)=>a+Number(p.amount||0),0);
      if(unfulfilled<=0)return;
      const directCost=periodCostTotal(m,[costCat]);
      // Biaya langsung dibagi proporsional terhadap pendapatan yang belum selesai pada periode yang sama.
      const allocatedCost=Math.min(unfulfilled,directCost*(unfulfilled/totalRevenue));
      protectedTotal+=Math.max(0,unfulfilled-allocatedCost);
    });
  });
  return protectedTotal;
}
function activeTeachers(){return (state.teachers||[]).filter(t=>t.active)}
function teacherById(id){return (state.teachers||[]).find(t=>t.id===id)}
function teacherName(id){return teacherById(id)?.name||'-'}
function teacherStudentCount(id,m){return activeStudents(m||finMonth()).filter(s=>s.teacherId===id).length}
function teachingCalc(m){
  m=m||finMonth();
  const rows=(state.teachers||[]).map(t=>{
    const students=teacherStudentCount(t.id,m);
    return {id:t.id,name:t.name,type:t.type,rate:Number(t.fee||0),students,fee:students*Number(t.fee||0),active:t.active};
  }).filter(r=>r.active||r.students>0);
  return {rows,total:rows.reduce((a,b)=>a+b.fee,0)};
}
function sppCashWaterfall(m,cutoffMonth=null){
  const period=m||document.getElementById('reportMonth')?.value||monthNow;
  const sppDue=periodSppDue(period);
  const sppCollectedRaw=state.payments.filter(p=>paymentType(p)==='SPP' && p.month===period && (!cutoffMonth || monthOf(p.date)<=cutoffMonth)).reduce((a,p)=>a+Number(p.amount||0),0);
  const sppCollected=Math.min(sppDue,sppCollectedRaw);
  const teachingDue=teachingCalc(period).total;
  const opexTarget=sppDue*(Number(state.settings.opex||0)/100);
  const growthTarget=sppDue*(Number(state.settings.growth||0)/100);
  const mgmtTarget=sppDue*(Number(state.settings.mgmt||0)/100);
  const opexActual=periodCostTotal(period,['Operasional']);
  const growthActual=periodCostTotal(period,['Marketing & Promotion','Academic Development','Student Activities','System & Teacher Development']);
  const opexNeed=Math.max(opexTarget,opexActual);
  const growthNeed=Math.max(growthTarget,growthActual);

  // Dana kerja yang sudah terbentuk sebelum alokasi SPP periode yang sedang dihitung.
  // Periode sebelumnya diasumsikan sudah melalui pembagian normalnya; periode berjalan memakai waterfall di bawah.
  const priorSppCash=state.payments.filter(p=>paymentType(p)==='SPP' && p.month && p.month<period && monthOf(p.date)<=period).reduce((a,p)=>a+Number(p.amount||0),0);
  const carryoverToPeriod=state.payments.filter(p=>isOperationalCarryover(p) && monthOf(p.date)<=period).reduce((a,p)=>a+Number(p.amount||0),0);
  const opexSpentThrough=state.expenses.filter(e=>e.category==='Operasional' && expensePeriod(e)<=period).reduce((a,e)=>a+Number(e.amount||0),0);
  const growthSpentThrough=state.expenses.filter(e=>['Marketing & Promotion','Academic Development','Student Activities','System & Teacher Development'].includes(e.category) && expensePeriod(e)<=period).reduce((a,e)=>a+Number(e.amount||0),0);
  const baseOpexRaw=carryoverToPeriod+priorSppCash*(Number(state.settings.opex||0)/100)-opexSpentThrough;
  const baseGrowthRaw=priorSppCash*(Number(state.settings.growth||0)/100)-growthSpentThrough;

  // Prioritas 1: Teaching Fee. Jika SPP belum cukup, hanya Dana Operasional lama yang boleh menalangi.
  const teachingFromSpp=Math.min(teachingDue,sppCollected);
  const teachingShortfall=Math.max(0,teachingDue-teachingFromSpp);
  const teachingAdvance=Math.min(teachingShortfall,Math.max(0,baseOpexRaw));
  const teachingUnfunded=Math.max(0,teachingShortfall-teachingAdvance);
  const teachingFunded=Math.min(teachingDue,teachingFromSpp+teachingAdvance);
  const teachingFundingRatio=teachingDue>0?Math.min(1,teachingFunded/teachingDue):1;

  // Sisa kas SPP baru boleh mengisi pos lain setelah Teaching Fee penuh dari SPP.
  let remaining=Math.max(0,sppCollected-teachingDue);
  const opexFunded=Math.min(opexNeed,remaining); remaining-=opexFunded;
  const growthFunded=Math.min(growthNeed,remaining); remaining-=growthFunded;
  const mgmtFunded=Math.min(mgmtTarget,remaining); remaining-=mgmtFunded;
  const profitCash=Math.max(0,remaining);

  const opexAfter=Math.max(0,baseOpexRaw-teachingAdvance+opexFunded);
  const growthAfter=Math.max(0,baseGrowthRaw+growthFunded);

  return {m:period,sppDue,sppCollected,teachingDue,teachingFromSpp,teachingShortfall,teachingAdvance,teachingUnfunded,teachingFunded,teachingFundingRatio,opexTarget,growthTarget,mgmtTarget,opexActual,growthActual,opexNeed,growthNeed,priorSppCash,carryoverToPeriod,baseOpexRaw,baseGrowthRaw,opexFunded,growthFunded,mgmtFunded,profitCash,opexAfter,growthAfter};
}

function managementFeeCalc(m,cutoffMonth=null){
  const wf=sppCashWaterfall(m,cutoffMonth);
  const income=wf.sppDue;
  const maturedIncome=wf.sppCollected;
  const total=wf.mgmtTarget;
  const readyTotal=wf.mgmtFunded;
  const hPct=Math.max(0,Math.min(100,Number(state.settings.mgmtHannyShare??50)));
  const hanny=total*(hPct/100);
  const dhea=total-hanny;
  const hannyReady=readyTotal*(hPct/100);
  const dheaReady=readyTotal-hannyReady;
  const paidHanny=managementPaidByFounder(wf.m,'hanny');
  const paidDhea=managementPaidByFounder(wf.m,'dhea');
  const paid=paidHanny+paidDhea;
  return {m:wf.m,income,maturedIncome,total,readyTotal,hPct,dPct:100-hPct,hanny,dhea,hannyReady,dheaReady,paidHanny,paidDhea,paid,balance:Math.max(0,readyTotal-paid)};
}
function founderTeachingFee(founderKey,m){
  const t=teachingCalc(m);
  if(founderKey==='hanny'){
    const row=t.rows.find(r=>r.id==='teacher_hanny')||t.rows.find(r=>r.name.toLowerCase()==='hanny');
    return row?row.fee:0;
  }
  const row=t.rows.find(r=>r.id==='teacher_dhea')||t.rows.find(r=>r.name.toLowerCase()==='ms dhea');
  return row?row.fee:0;
}
function statusForStudent(s,m){
  const paid=state.payments.filter(p=>paymentType(p)==='SPP' && p.studentId===s.id && p.month===m).reduce((a,b)=>a+Number(b.amount||0),0);
  return {paid,due:Number(s.fee||state.settings.spp),isPaid:paid>=Number(s.fee||state.settings.spp)};
}
function teachingFundingCalc(m){
  const wf=sppCashWaterfall(m);
  return {m:wf.m,sppDue:wf.sppDue,sppCollected:wf.sppCollected,teachingDue:wf.teachingDue,fromSpp:wf.teachingFromSpp,shortfall:wf.teachingShortfall,advance:wf.teachingAdvance,unfunded:wf.teachingUnfunded,opexBefore:Math.max(0,wf.baseOpexRaw),opexAfter:wf.opexAfter,funded:wf.teachingFunded,fundingRatio:wf.teachingFundingRatio,opexFunded:wf.opexFunded,growthFunded:wf.growthFunded,mgmtFunded:wf.mgmtFunded,profitCash:wf.profitCash};
}

function closingOriginPeriods(closingMonth){
  const set=new Set([closingMonth]);
  state.payments.forEach(p=>{
    if(paymentType(p)==='SPP' && p.month && p.month<=closingMonth)set.add(p.month);
    if(['Pendaftaran','Modul'].includes(paymentType(p)) && monthOf(p.date)<=closingMonth)set.add(monthOf(p.date));
  });
  return [...set].filter(Boolean).sort();
}
function profitPaidThroughMonth(m,excludeExpenseId=null){
  return state.expenses.filter(e=>e.id!==excludeExpenseId && e.category==='Profit Sharing' && expensePeriod(e)<=m).reduce((a,e)=>a+Number(e.amount||0),0);
}
function closingProfitCalc(closingMonth,excludeExpenseId=null,asOfDate=todayStr){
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
  const paidCurrent=state.expenses.filter(e=>e.id!==excludeExpenseId && e.category==='Profit Sharing' && expensePeriod(e)===closingMonth).reduce((a,e)=>a+Number(e.amount||0),0);
  const outstanding=Math.max(0,eligibleBeforeCurrentPayments-paidCurrent);
  const fs=financeStatusBaseForClosing(closingMonth);
  const cashAfterPriorities=Math.max(0,fs.cash-fs.regularTeacherDue-fs.protectedFunds-fs.safeFounderTeaching-fs.safeMgmt);
  const reached=isClosingReached(closingMonth,asOfDate);
  const safeProfit=reached?Math.min(outstanding,cashAfterPriorities):0;
  const arrearsPayments=state.payments.filter(p=>paymentType(p)==='SPP' && p.month && p.month<closingMonth && monthOf(p.date)===closingMonth);
  const arrearsByPeriod={};
  arrearsPayments.forEach(p=>{arrearsByPeriod[p.month]=(arrearsByPeriod[p.month]||0)+Number(p.amount||0)});
  return {m:closingMonth,prev,reached,regular,arrears,carry,newEligible,eligibleBeforeCurrentPayments,paidCurrent,outstanding,safeProfit,arrearsByPeriod,arrearsCollected:arrearsPayments.reduce((a,p)=>a+Number(p.amount||0),0)};
}
function financeStatusBaseForClosing(m){
  const fs=financeStatus(m,true);
  return fs;
}

function financeStatus(mOverride,_skipClosing=false){
  const m=mOverride||document.getElementById('reportMonth')?.value||monthNow;
  const opening=Number(state.settings.openingBalance||0);
  const income=state.payments.filter(p=>!isOperationalCarryover(p)).reduce((a,p)=>a+Number(p.amount||0),0);
  const sppCashAll=state.payments.filter(p=>paymentType(p)==='SPP').reduce((a,p)=>a+Number(p.amount||0),0);
  const operationalCarryover=state.payments.filter(isOperationalCarryover).reduce((a,p)=>a+Number(p.amount||0),0);
  const cashIn=income+operationalCarryover;
  const expenses=state.expenses.reduce((a,e)=>a+Number(e.amount||0),0);
  const cash=opening+cashIn-expenses;
  const wf=sppCashWaterfall(m);

  const opexAlloc=Math.max(0,wf.baseOpexRaw)+wf.opexFunded;
  const growthAlloc=Math.max(0,wf.baseGrowthRaw)+wf.growthFunded;
  const mgmtAlloc=wf.mgmtFunded;
  const opexSpent=state.expenses.filter(e=>e.category==='Operasional').reduce((a,e)=>a+Number(e.amount||0),0);
  const growthSpent=state.expenses.filter(e=>['Marketing & Promotion','Academic Development','Student Activities','System & Teacher Development'].includes(e.category)).reduce((a,e)=>a+Number(e.amount||0),0);
  const mgmtPaid=periodCostTotal(m,['Management Fee']);
  const otherSpent=state.expenses.filter(e=>!['Operasional','Marketing & Promotion','Academic Development','Student Activities','System & Teacher Development','Teaching Fee','Management Fee','Profit Sharing'].includes(e.category)).reduce((a,e)=>a+Number(e.amount||0),0);

  const tf=teachingFundingCalc(m);
  const opexBalance=wf.opexAfter;
  const growthBalance=wf.growthAfter;
  const mgmtBalance=Math.max(0,wf.mgmtFunded-mgmtPaid);

  const r=reportData(m);
  const profitBalance=Math.max(0,r.profitReady);
  const profitPotential=Math.max(0,r.profitPotential);
  const profitPaid=Math.min(profitBalance,profitSharingPaidTotal(m));
  const profitOutstandingReady=Math.max(0,profitBalance-profitPaid);
  const hShare=profitBalance*(Number(state.settings.hannyShare||0)/100);
  const dShare=profitBalance-hShare;
  const hTeach=founderTeachingFee('hanny',m);
  const dTeach=founderTeachingFee('dhea',m);
  const founderTeachTotal=hTeach+dTeach;
  const currentMonthTeaching=r.teach;
  const currentMonthMgmt=r.mgmt;

  // Pembayaran Teaching Fee ditautkan ke penerima. Data legacy tanpa penerima tetap dialokasikan
  // proporsional agar histori lama tidak rusak.
  const teachingPaid=Math.min(currentMonthTeaching,teachingPaidTotal(m));
  const teachingPaidRatio=currentMonthTeaching>0?Math.min(1,teachingPaid/currentMonthTeaching):0;
  const hTeachingPaid=Math.min(hTeach,teachingPaidByTeacher(m,'teacher_hanny'));
  const dTeachingPaid=Math.min(dTeach,teachingPaidByTeacher(m,'teacher_dhea'));
  const founderTeachingPaid=hTeachingPaid+dTeachingPaid;
  const regularRows=teachingCalc(m).rows.filter(x=>x.type!=='founder');
  const regularTeacherTotal=regularRows.reduce((a,x)=>a+x.fee,0);
  const regularTeacherPaid=regularRows.reduce((a,x)=>a+Math.min(x.fee,teachingPaidByTeacher(m,x.id)),0);
  const founderTeachingOutstanding=Math.max(0,founderTeachTotal-founderTeachingPaid);
  const regularTeacherDue=Math.max(0,regularTeacherTotal-regularTeacherPaid);

  const founderPotential=founderTeachTotal+currentMonthMgmt+profitPotential;
  const mgmtOutstandingReady=Math.max(0,r.mgmtReady-mgmtPaid);
  const founderEligible=founderTeachingOutstanding+mgmtOutstandingReady+profitOutstandingReady;
  const founderOutstandingPotential=Math.max(0,founderPotential-founderTeachingPaid-mgmtPaid-profitPaid);

  const unfulfilledProductFunds=protectedUnfulfilledProductFunds();
  const protectedFunds=Math.max(0,opexBalance)+Math.max(0,growthBalance)+Math.max(0,unfulfilledProductFunds);
  const distributableCash=Math.max(0,cash-regularTeacherDue-protectedFunds);

  // Waterfall payout founder: Teaching Fee tersisa -> Management Fee tersisa -> Profit Sharing tersisa.
  const founderTeachingFundedTotal=founderTeachTotal*tf.fundingRatio;
  const founderTeachingFundedOutstanding=Math.max(0,founderTeachingFundedTotal-founderTeachingPaid);
  const safeFounderTeachingCalculated=Math.min(founderTeachingFundedOutstanding,distributableCash);
  const safeFounderTeaching=isPaymentWindowReached(m,todayStr)?safeFounderTeachingCalculated:0;
  // Sebelum tanggal 28, hak Teaching Fee tetap dicadangkan agar Management Fee tidak memakai ruang kasnya.
  const teachingReserveForWindow=Math.max(0,safeFounderTeachingCalculated-safeFounderTeaching);
  const afterTeaching=Math.max(0,distributableCash-safeFounderTeaching-teachingReserveForWindow);
  const safeMgmt=Math.min(mgmtOutstandingReady,afterTeaching);
  const afterMgmt=Math.max(0,afterTeaching-safeMgmt);
  const safeProfit=Math.min(profitOutstandingReady,afterMgmt);
  const safeFounderTotal=safeFounderTeaching+safeMgmt+safeProfit;
  const founderPending=Math.max(0,founderOutstandingPotential-safeFounderTotal);

  return {m,opening,income,sppCashAll,operationalCarryover,cashIn,expenses,cash,opexAlloc,growthAlloc,mgmtAlloc,opexSpent,growthSpent,mgmtPaid,otherSpent,opexBalance,growthBalance,mgmtBalance,profitBalance,profitPotential,profitPaid,profitOutstandingReady,hShare,dShare,hTeach,dTeach,teachingPaid,teachingPaidRatio,founderTeachingPaid,hTeachingPaid,dTeachingPaid,regularTeacherPaid,founderTeachingOutstanding,founderPotential,founderOutstandingPotential,founderEligible,regularTeacherDue,mgmtOutstandingReady,unfulfilledProductFunds,protectedFunds,distributableCash,safeFounderTeaching,safeMgmt,safeProfit,safeFounderTotal,founderPending,teachingFunding:tf,waterfall:wf};
}

function reportData(mOverride,cutoffMonth=null){
  const m=mOverride||document.getElementById('reportMonth')?.value||monthNow;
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
  const opex=periodCostTotal(m,['Operasional']);
  const growth=periodCostTotal(m,['Marketing & Promotion','Academic Development','Student Activities','System & Teacher Development']);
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
  const profitPotential=sppMarginPotential+registrationMarginPotential+moduleMarginPotential-other;

  // Profit siap memakai waterfall kas: Teaching -> Operasional -> Growth -> Management -> Profit.
  // Talangan Teaching Fee dari Operasional harus pulih lebih dulu ketika SPP tunggakan masuk.
  const readyOpexBudget=wf.opexFunded;
  const readyGrowthBudget=wf.growthFunded;
  const readyOpexCharge=wf.opexFunded;
  const readyGrowthCharge=wf.growthFunded;
  const sppMarginReady=Math.min(Math.max(0,sppMarginPotential),Math.max(0,wf.profitCash));
  const registrationMarginReady=regCalc.ready;
  const moduleMarginReady=modCalc.ready;
  const readyProfitRaw=sppMarginReady+registrationMarginReady+moduleMarginReady-other;
  const profitReady=Math.min(Math.max(0,profitPotential),Math.max(0,readyProfitRaw));
  const profitHeld=Math.max(0,Math.max(0,profitPotential)-profitReady);
  return {m,income,maturedIncome,cashIn,sppIncome,sppCollected,registrationIncome,registrationMatured,moduleIncome,moduleMatured,otherIncome,teach,registrationCost,moduleCost,expenseTotal,businessExpenseTotal,opex,growth,opexBudget,growthBudget,opexCharge,growthCharge,readyOpexBudget,readyGrowthBudget,readyOpexCharge,readyGrowthCharge,mgmt,mgmtReady,mgmtCalc,other,sppMarginPotential,registrationMarginPotential,moduleMarginPotential,sppMarginReady,registrationMarginReady,moduleMarginReady,productMarginPotential:registrationMarginPotential+moduleMarginPotential,productMarginReady:registrationMarginReady+moduleMarginReady,profitPotential,profitReady,profitHeld,profit:profitPotential,waterfall:wf};
}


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
    if(st)pAmount.value=Number(st.fee||state.settings.spp);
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
  if((type==='SPP'||type==='Pendaftaran'||type==='Modul')&&!pStudent.value)return alert('Pilih siswa untuk pemasukan '+type+'.');
  if(type==='SPP'&&!pMonth.value)return alert('Pilih bulan SPP.');
  if(!pDate.value||!pAmount.value)return alert('Lengkapi tanggal dan nominal.');
  if(Number(pAmount.value)<=0)return alert('Nominal harus lebih dari 0.');
  if(type==='Pemasukan Lainnya'&&!pTitle.value.trim())return alert('Isi keterangan saldo operasional bawaan.');
  const isProduct=['Pendaftaran','Modul'].includes(type);
  const oldPayment=editingPaymentId?state.payments.find(x=>x.id===editingPaymentId):null;
  const fulfilled=isProduct?(pFulfilled.value==='true'):true;
  const fulfilledDate=isProduct&&fulfilled?(oldPayment?.fulfilledDate||todayStr):'';
  const obj={id:editingPaymentId||fuid(),type,studentId:pStudent.value||'',month:type==='SPP'?pMonth.value:'',title:pTitle.value.trim(),amount:Number(pAmount.value),date:pDate.value,method:pMethod.value,note:pNote.value.trim(),fulfilled,fulfilledDate};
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
function deletePayment(id){if(confirm('Hapus transaksi pembayaran ini?')){state.payments=state.payments.filter(x=>x.id!==id);save();renderAll()}}

function receiptNumber(studentId, month){
  const clean=(studentId||'').replace(/[^a-z0-9]/gi,'').slice(-5).toUpperCase();
  return `HDS-${(month||'').replace('-','')}-${clean||'00000'}`;
}

function generateReceipt(studentId, month){
  const s=state.students.find(x=>x.id===studentId);
  if(!s)return alert('Data siswa tidak ditemukan.');
  const pays=state.payments.filter(p=>p.studentId===studentId && p.month===month).sort((a,b)=>a.date.localeCompare(b.date));
  const total=pays.reduce((a,b)=>a+Number(b.amount||0),0);
  const due=Number(s.fee||state.settings.spp);
  if(total<due)return alert('Bukti pelunasan hanya dapat dibuat setelah SPP bulan tersebut lunas.');
  const last=pays[pays.length-1];
  const methods=[...new Set(pays.map(p=>p.method).filter(Boolean))].join(', ') || '-';
  const notes=pays.map(p=>p.note).filter(Boolean).join('; ');
  const monthLabel=new Date(month+'-01T00:00:00').toLocaleDateString('id-ID',{month:'long',year:'numeric'});
  const paidDates=pays.map(p=>new Date(p.date+'T00:00:00').toLocaleDateString('id-ID')).join(', ');
  const receipt=receiptNumber(studentId,month);
  const win=window.open('','_blank','width=760,height=900');
  if(!win)return alert('Browser memblokir jendela bukti pembayaran. Izinkan pop-up untuk aplikasi ini.');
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
  <div class="actions"><button onclick="window.print()">Cetak / Simpan PDF</button></div>
  </body></html>`);
  win.document.close();
}

function generateGeneralReceipt(paymentId){
  const p=state.payments.find(x=>x.id===paymentId);if(!p)return alert('Data pemasukan tidak ditemukan.');
  const st=state.students.find(x=>x.id===p.studentId);
  const type=paymentType(p);
  const receipt='HDS-'+p.date.replaceAll('-','')+'-'+p.id.slice(-5).toUpperCase();
  const win=window.open('','_blank','width=760,height=900');
  if(!win)return alert('Browser memblokir jendela bukti pembayaran. Izinkan pop-up untuk aplikasi ini.');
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
  </table><div class="foot">Bukti pembayaran ini dibuat melalui HD Junior Finance dan merupakan catatan penerimaan HD Junior Course.</div></div><div class="actions"><button onclick="window.print()">Cetak / Simpan PDF</button></div></body></html>`);
  win.document.close();
}
// Filter bulan transaksi, diisi dari tombol "lihat" Kas Masuk di dashboard.
let payDateFilter="";
function renderPayments(){
  const m=reportMonth.value||monthNow;
  const fNote=document.getElementById('paymentFilterNote');
  if(fNote){
    fNote.style.display=payDateFilter?'':'none';
    fNote.innerHTML=payDateFilter?`Menampilkan pemasukan bulan <b>${esc(monthLabelID(payDateFilter))}</b> saja. <button class="small" onclick="payDateFilter='';renderPayments()">Tampilkan semua</button>`:'';
  }
  const rows=state.payments.filter(p=>!payDateFilter||monthOf(p.date)===payDateFilter).slice().sort((a,b)=>b.date.localeCompare(a.date)).map(p=>{
    const st=state.students.find(x=>x.id===p.studentId);
    const type=paymentType(p);
    let status='<span class="badge paid">Tercatat</span>';
    let receiptBtn=`<button class="small" onclick="generateGeneralReceipt('${p.id}')">Bukti</button>`;
    if(type==='SPP'){
      const sppStatus=st?statusForStudent(st,p.month):{isPaid:false};
      status=sppStatus.isPaid?'<span class="badge paid">Lunas</span>':'<span class="badge unpaid">Belum lunas</span>';
      receiptBtn=sppStatus.isPaid?`<button class="small" onclick="generateReceipt('${p.studentId}','${p.month}')">Bukti</button>`:`<button class="small receipt-disabled" disabled>Bukti</button><span class="receipt-badge">setelah lunas</span>`;
    }else if(['Pendaftaran','Modul'].includes(type)){
      status=p.fulfilled===true?'<span class="badge paid">Kewajiban selesai</span>':'<span class="badge unpaid">Profit ditahan</span>';
    }
    const related=st?.name||(p.title||'Pemasukan umum');
    const period=type==='SPP'?(p.month||'-'):(p.title||'-');
    return `<tr><td>${esc(p.date)}</td><td>${esc(paymentTypeLabel(type))}</td><td>${esc(related)}</td><td>${esc(period)}</td><td>${idr(p.amount)}</td><td>${esc(p.method)}</td><td>${status}</td><td>${receiptBtn} <button class="small" onclick="editPayment('${p.id}')">Edit</button> <button class="small danger" onclick="deletePayment('${p.id}')">Hapus</button></td></tr>`;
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
function saveExpense(){
  if(!eDate.value||!eAmount.value||!eDesc.value.trim())return alert('Lengkapi tanggal, nominal, dan keterangan.');
  const period=ePeriod?.value||monthOf(eDate.value);
  const amount=Number(eAmount.value||0);
  if(amount<=0)return alert('Nominal harus lebih dari 0.');
  const isFeeCategory=['Teaching Fee','Management Fee','Profit Sharing'].includes(eCategory.value);
  const recipientId=isFeeCategory?(eRecipient?.value||''):'';
  if(isFeeCategory&&!recipientId)return alert('Pilih penerima pembayaran agar status hak dan pembayaran ter-update otomatis.');
  const recipientName=recipientId?(teacherById(recipientId)?.name||(recipientId==='teacher_hanny'?'Ms Hanny':recipientId==='teacher_dhea'?'Ms Dhea':'')):'';
  if(eCategory.value==='Teaching Fee'){
    if(!isPaymentWindowReached(period,eDate.value))return alert(`Teaching Fee periode ${period} baru boleh dicatat mulai tanggal 28 (${paymentWindowOpenDate(period)}). Hak Teaching Fee tetap dihitung otomatis sebelumnya, tetapi pembayaran ditahan sampai periode pembayaran dibuka.`);
    const tf=teachingFundingCalc(period);
    const row=teachingCalc(period).rows.find(r=>r.id===recipientId);
    if(!row)return alert('Penerima Teaching Fee tidak ditemukan pada Data Pengajar.');
    const paidRecipient=Math.min(row.fee,teachingPaidByTeacher(period,recipientId,editingExpenseId));
    const recipientOutstanding=Math.max(0,row.fee-paidRecipient);
    const paidOther=teachingPaidTotalExcluding(period,editingExpenseId);
    const globalSafe=Math.max(0,tf.funded-paidOther);
    const safeTeaching=Math.min(recipientOutstanding,globalSafe);
    if(safeTeaching<=0)return alert(`${row.name} tidak memiliki Teaching Fee yang masih aman dibayar untuk periode ${period}.`);
    if(amount>safeTeaching+0.5)return alert(`Maksimum Teaching Fee yang aman dibayar kepada ${row.name} untuk periode ${period} adalah ${idr(safeTeaching)}.`);
  }
  if(eCategory.value==='Management Fee'){
    const key=founderKeyFromTeacherId(recipientId);
    if(!key)return alert('Management Fee hanya dapat dibayarkan kepada founder yang terdaftar.');
    const mg=managementFeeCalc(period);
    const entitlement=key==='hanny'?mg.hannyReady:mg.dheaReady;
    const alreadyPaid=managementPaidByFounder(period,key,editingExpenseId);
    const outstanding=Math.max(0,entitlement-alreadyPaid);
    if(outstanding<=0)return alert(`${recipientName} tidak memiliki sisa Management Fee yang siap dibayar untuk periode ${period}.`);
    if(amount>outstanding+0.5)return alert(`Maksimum Management Fee untuk ${recipientName} periode ${period} adalah ${idr(outstanding)}.`);
  }
  if(eCategory.value==='Profit Sharing'){
    if(!isClosingReached(period,eDate.value))return alert(`Profit Sharing periode ${period} baru boleh dicatat mulai tanggal 28 (${paymentWindowOpenDate(period)}). Hak profit tetap dihitung otomatis sebelumnya, tetapi pembayaran ditahan sampai periode pembayaran dibuka.`);
    const c=closingProfitCalc(period,editingExpenseId,eDate.value);
    if(c.safeProfit<=0)return alert('Belum ada Profit Sharing yang aman dibayar untuk periode ini. Pastikan Teaching Fee, kewajiban, dan Dana Operasional sudah aman.');
    const key=founderKeyFromTeacherId(recipientId);
    if(!key)return alert('Profit Sharing hanya dapat dibayarkan kepada founder yang terdaftar.');
    const hShare=Math.max(0,Math.min(100,Number(state.settings.hannyShare||0)))/100;
    const entitlement=key==='hanny'?c.eligibleBeforeCurrentPayments*hShare:c.eligibleBeforeCurrentPayments*(1-hShare);
    const alreadyPaid=profitPaidByFounder(period,key,editingExpenseId);
    const outstanding=Math.max(0,entitlement-alreadyPaid);
    const hOutstanding=Math.max(0,c.eligibleBeforeCurrentPayments*hShare-profitPaidByFounder(period,'hanny',editingExpenseId));
    const dOutstanding=Math.max(0,c.eligibleBeforeCurrentPayments*(1-hShare)-profitPaidByFounder(period,'dhea',editingExpenseId));
    const totalOutstanding=Math.max(0,hOutstanding+dOutstanding);
    const recipientSafe=totalOutstanding>0?Math.min(outstanding,c.safeProfit*(outstanding/totalOutstanding)):0;
    if(recipientSafe<=0)return alert(`${recipientName} belum memiliki Profit Sharing yang aman dibayar pada closing ${period}.`);
    if(amount>recipientSafe+0.5)return alert(`Maksimum Profit Sharing yang aman dibayar kepada ${recipientName} pada closing ${period} adalah ${idr(recipientSafe)}.`);
  }
  const obj={id:editingExpenseId||fuid(),date:eDate.value,period,category:eCategory.value,recipientId,recipientName,amount,desc:eDesc.value.trim()};
  if(editingExpenseId){
    const i=state.expenses.findIndex(x=>x.id===editingExpenseId);
    if(i>=0) state.expenses[i]=obj;
  } else {
    state.expenses.push(obj);
  }
  save(); clearExpenseForm(); renderAll();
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
    const h=teacherById('teacher_hanny'); const d=teacherById('teacher_dhea');
    opts=[{id:'teacher_hanny',label:h?.name||'Ms Hanny'},{id:'teacher_dhea',label:d?.name||'Ms Dhea'}];
  }
  eRecipient.innerHTML='<option value="">-- Pilih penerima --</option>'+opts.map(o=>`<option value="${esc(o.id)}">${esc(o.label)}</option>`).join('');
  if(selectedId&&opts.some(o=>o.id===selectedId))eRecipient.value=selectedId;
}
function syncExpenseCategory(){
  const p=reportMonth?.value||monthNow;
  populateExpenseRecipient(eRecipient?.value||'');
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
  eDate.value=todayStr;eCategory.value='Operasional';eAmount.value='';eDesc.value='';if(ePeriod)ePeriod.value=reportMonth?.value||monthNow;populateExpenseRecipient('');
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
function deleteExpense(id){if(confirm('Hapus pengeluaran ini?')){state.expenses=state.expenses.filter(x=>x.id!==id);save();clearExpenseForm();renderAll()}}
function renderExpenses(){
  expenseRows.innerHTML=state.expenses.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(e=>`
    <tr><td>${esc(e.date)}</td><td>${esc(expensePeriod(e))}</td><td>${esc(e.category)}</td><td>${esc(expenseRecipientLabel(e))}</td><td>${esc(e.desc)}</td><td>${idr(e.amount)}</td><td><button class="small" onclick="editExpense('${e.id}')">Edit</button> <button class="small danger" onclick="deleteExpense('${e.id}')">Hapus</button></td></tr>
  `).join('')||'<tr><td colspan="7" class="muted">Belum ada pengeluaran.</td></tr>';
}
function renderTeaching(){
  const m=reportMonth?.value||monthNow;
  const t=teachingCalc(m);
  const tf=teachingFundingCalc(m);
  teachingRows.innerHTML=t.rows.map(r=>{const paid=Math.min(r.fee,teachingPaidByTeacher(m,r.id));const remain=Math.max(0,r.fee-paid);return `<tr><td><b>${esc(r.name)}</b><br><button class="small" onclick="slipFee('${r.id}','${m}')">Slip</button></td><td>${r.type==='founder'?'Founder':'Guru Reguler'}</td><td>${r.students}</td><td>${idr(r.rate)}</td><td><b>${idr(r.fee)}</b></td><td>${idr(paid)}</td><td><b>${idr(remain)}</b></td></tr>`}).join('')||'<tr><td colspan="7" class="muted">Belum ada data fee pengajar.</td></tr>';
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
  const hPaid=Math.min(c.hannyReady,c.paidHanny), dPaid=Math.min(c.dheaReady,c.paidDhea);
  managementFeeRows.innerHTML=`<tr><td><b>Ms Hanny</b></td><td>${c.hPct.toFixed(1)}%</td><td><b>${idr(c.hannyReady)}</b></td><td>${idr(hPaid)}</td><td><b>${idr(Math.max(0,c.hannyReady-hPaid))}</b></td></tr><tr><td><b>Ms Dhea</b></td><td>${c.dPct.toFixed(1)}%</td><td><b>${idr(c.dheaReady)}</b></td><td>${idr(dPaid)}</td><td><b>${idr(Math.max(0,c.dheaReady-dPaid))}</b></td></tr><tr><td><b>TOTAL</b></td><td>100%</td><td><b>${idr(c.readyTotal)}</b></td><td><b>${idr(hPaid+dPaid)}</b></td><td><b>${idr(Math.max(0,c.readyTotal-hPaid-dPaid))}</b></td></tr>`;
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
  const bars=[['Operasional',r.opex,r.opexBudget],['Growth',r.growth,r.growthBudget],['Management Fee',r.mgmt,r.mgmt]];
  budgetBars.innerHTML=bars.map(x=>`<div style="margin:11px 0"><div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px"><span>${x[0]} — ${idr(x[1])}</span><span>target ${idr(x[2])}</span></div><div class="progress"><div style="width:${Math.min(100,x[1]/Math.max(1,x[2])*100)}%"></div></div></div>`).join('');
  const autoBudget=document.getElementById('autoBudgetSummary');
  if(autoBudget) autoBudget.innerHTML=`
    <tr><td>Target Operasional dari SPP periode</td><td>${Number(state.settings.opex||0)}%</td><td><b>${idr(r.opexBudget)}</b></td><td>${idr(r.opex)}</td></tr>
    <tr><td>Operasional terdanai dari SPP setelah Teaching Fee</td><td>Waterfall otomatis</td><td><b>${idr(r.waterfall.opexFunded)}</b></td><td>${idr(r.opex)}</td></tr>
    <tr><td>Saldo operasional bawaan bulan ini</td><td>100% ke Operasional</td><td><b>${idr(r.otherIncome)}</b></td><td>-</td></tr>
    <tr><td>Talangan Teaching Fee dari Operasional</td><td>Jika SPP belum cukup</td><td><b>${idr(tfDash.advance)}</b></td><td>-</td></tr>
    <tr><td>Growth / Pengembangan</td><td>${Number(state.settings.growth||0)}%</td><td><b>${idr(r.growthBudget)}</b></td><td>${idr(r.growth)}</td></tr>`;
  const fs=financeStatus(m);
  if(mCashBalance)mCashBalance.textContent=idr(fs.cash);
  if(mCashStatus)mCashStatus.textContent=fs.cash<0?'Pengeluaran tercatat melebihi kas yang masuk; cek kewajiban/utang.':'Kas tersedia setelah seluruh pengeluaran tercatat.';
  if(cashBalance)cashBalance.textContent=idr(fs.cash);
  if(cashIncomeAll)cashIncomeAll.textContent=idr(fs.income);
  if(cashOperationalCarryoverAll)cashOperationalCarryoverAll.textContent=idr(fs.operationalCarryover);
  if(cashExpenseAll)cashExpenseAll.textContent=idr(fs.expenses);
  if(fundTeachingDue)fundTeachingDue.textContent=idr(fs.teachingFunding.teachingDue);
  if(fundTeachingAdvance)fundTeachingAdvance.textContent=idr(fs.teachingFunding.advance);
  if(fundTeachingUnfunded)fundTeachingUnfunded.textContent=idr(fs.teachingFunding.unfunded);
  if(fundOpexBalance)fundOpexBalance.textContent=idr(fs.opexBalance);
  if(fundGrowthBalance)fundGrowthBalance.textContent=idr(fs.growthBalance);
  if(fundMgmtBalance)fundMgmtBalance.textContent=idr(fs.mgmtBalance);
  if(fundProfitBalance)fundProfitBalance.textContent=idr(fs.profitBalance);
  const closeCalc=closingProfitCalc(m);
  if(fundProfitSafe)fundProfitSafe.textContent=idr(closeCalc.safeProfit);
  if(sumProfitSafe)sumProfitSafe.textContent=idr(closeCalc.safeProfit);
  // Ringkasan founder otomatis: Teaching Founder + Management Fee siap + Profit Sharing batch bulan ini.
  const founderTeachingCurrent=founderTeachingFee('hanny',m)+founderTeachingFee('dhea',m);
  const mgDash=managementFeeCalc(m);
  const founderMgmtCurrent=mgDash.readyTotal;
  const founderProfitBatch=closeCalc.eligibleBeforeCurrentPayments;
  const founderMonthlyDue=founderTeachingCurrent+founderMgmtCurrent+founderProfitBatch;
  const founderTeachingPaidCurrent=Math.min(founderTeachingCurrent,teachingPaidByTeacher(m,'teacher_hanny')+teachingPaidByTeacher(m,'teacher_dhea'));
  const founderMgmtPaidCurrent=Math.min(founderMgmtCurrent,managementPaidByFounder(m,'hanny')+managementPaidByFounder(m,'dhea'));
  const founderProfitPaidCurrent=Math.min(founderProfitBatch,profitPaidByFounder(m,'hanny')+profitPaidByFounder(m,'dhea'));
  const founderPaidCurrent=founderTeachingPaidCurrent+founderMgmtPaidCurrent+founderProfitPaidCurrent;
  const founderOutstandingCurrent=Math.max(0,founderMonthlyDue-founderPaidCurrent);
  const founderSafeNow=Math.min(founderOutstandingCurrent,fs.safeFounderTeaching+fs.safeMgmt+closeCalc.safeProfit);
  if(mFounderDue)mFounderDue.textContent=idr(founderMonthlyDue);
  if(mFounderSafe)mFounderSafe.textContent=`Sisa ${idr(founderOutstandingCurrent)} • Aman dibayar sekarang ${idr(founderSafeNow)}`;
  if(sumFounderTotalDue)sumFounderTotalDue.textContent=idr(founderMonthlyDue);
  if(sumFounderPaid)sumFounderPaid.textContent=idr(founderPaidCurrent);
  if(sumFounderOutstanding)sumFounderOutstanding.textContent=idr(founderOutstandingCurrent);
  if(sumFounderSafe)sumFounderSafe.textContent=idr(founderSafeNow);
}
function renderProfit(){
  const r=reportData();const h=Number(state.settings.hannyShare||0)/100;
  const closeCalc=closingProfitCalc(r.m);
  const potentialProfit=Math.max(0,r.profitPotential), readyProfit=Math.max(0,r.profitReady);
  const hPotential=potentialProfit*h, dPotential=potentialProfit-hPotential;
  const hReady=readyProfit*h, dReady=readyProfit-hReady;
  const mg=r.mgmtCalc||managementFeeCalc(r.m);const hTeach=founderTeachingFee('hanny',r.m);const dTeach=founderTeachingFee('dhea',r.m);
  const fs=financeStatus(r.m);
  const hPotentialTotal=hTeach+mg.hanny+hPotential;const dPotentialTotal=dTeach+mg.dhea+dPotential;

  const founderTeachTotal=hTeach+dTeach;
  const hTeachingPaidExact=Math.min(hTeach,teachingPaidByTeacher(r.m,'teacher_hanny'));
  const dTeachingPaidExact=Math.min(dTeach,teachingPaidByTeacher(r.m,'teacher_dhea'));
  const hTeachOutstanding=Math.max(0,hTeach-hTeachingPaidExact), dTeachOutstanding=Math.max(0,dTeach-dTeachingPaidExact);
  const founderTeachOutstanding=hTeachOutstanding+dTeachOutstanding;
  const teachSafeRatio=founderTeachOutstanding>0?Math.min(1,fs.safeFounderTeaching/founderTeachOutstanding):0;
  const hTeachSafe=hTeachOutstanding*teachSafeRatio, dTeachSafe=dTeachOutstanding*teachSafeRatio;

  const mgPaidH=Math.min(mg.hannyReady,managementPaidByFounder(r.m,'hanny'));
  const mgPaidD=Math.min(mg.dheaReady,managementPaidByFounder(r.m,'dhea'));
  const hMgmtOutstanding=Math.max(0,mg.hannyReady-mgPaidH), dMgmtOutstanding=Math.max(0,mg.dheaReady-mgPaidD);
  const mgOutstanding=hMgmtOutstanding+dMgmtOutstanding;
  const mgSafeRatio=mgOutstanding>0?Math.min(1,fs.safeMgmt/mgOutstanding):0;
  const hMgmtSafe=hMgmtOutstanding*mgSafeRatio, dMgmtSafe=dMgmtOutstanding*mgSafeRatio;

  const profitPaidH=Math.min(hReady,profitPaidByFounder(r.m,'hanny')), profitPaidD=Math.min(dReady,profitPaidByFounder(r.m,'dhea'));
  const hProfitOutstanding=Math.max(0,hReady-profitPaidH), dProfitOutstanding=Math.max(0,dReady-profitPaidD);
  const profitOutstanding=hProfitOutstanding+dProfitOutstanding;
  const closingProfitOutstanding=Math.max(0,closeCalc.outstanding);
  const profitSafeRatio=closingProfitOutstanding>0?Math.min(1,closeCalc.safeProfit/closingProfitOutstanding):0;
  const hProfitSafe=closeCalc.safeProfit*h, dProfitSafe=closeCalc.safeProfit-hProfitSafe;
  const hSafe=hTeachSafe+hMgmtSafe+hProfitSafe;
  const dSafe=dTeachSafe+dMgmtSafe+dProfitSafe;

  psIncome.textContent=idr(r.income);psSppIncome.textContent=idr(r.sppIncome);if(psSppCollected)psSppCollected.textContent=idr(r.sppCollected);psRegistrationIncome.textContent=idr(r.registrationIncome);if(psRegistrationMatured)psRegistrationMatured.textContent=idr(r.registrationMatured);if(psRegistrationMargin)psRegistrationMargin.textContent=idr(r.registrationMarginPotential);if(psRegistrationProfitReady)psRegistrationProfitReady.textContent=idr(r.registrationMarginReady);if(psModuleIncome)psModuleIncome.textContent=idr(r.moduleIncome);if(psModuleMatured)psModuleMatured.textContent=idr(r.moduleMatured);if(psModuleMargin)psModuleMargin.textContent=idr(r.moduleMarginPotential);if(psModuleProfitReady)psModuleProfitReady.textContent=idr(r.moduleMarginReady);if(psProductProfitReady)psProductProfitReady.textContent=idr(r.productMarginReady);psOtherIncome.textContent=idr(r.otherIncome);psTeaching.textContent=idr(r.teach);psRegistrationCost.textContent=idr(r.registrationCost);if(psModuleCost)psModuleCost.textContent=idr(r.moduleCost);psOpex.textContent=idr(r.opexCharge);psGrowth.textContent=idr(r.growthCharge);psMgmt.textContent=idr(r.mgmt);psMgmtHanny.textContent=idr(mg.hanny);psMgmtDhea.textContent=idr(mg.dhea);psOther.textContent=idr(r.other);psProfit.textContent=idr(r.profitPotential);if(psProfitReady)psProfitReady.textContent=idr(r.profitReady);if(psProfitHeld)psProfitHeld.textContent=idr(r.profitHeld);psHanny.textContent=idr(hReady);psDhea.textContent=idr(dReady);
  // Total pembayaran founder bulan berjalan memakai profit batch closing bulan ini,
  // sehingga profit dari tunggakan periode lama yang baru cair bulan ini ikut terhitung otomatis.
  const profitBatch=closeCalc.eligibleBeforeCurrentPayments;
  const hProfitBatch=profitBatch*h, dProfitBatch=profitBatch-hProfitBatch;
  const hTeachingPaid=hTeachingPaidExact;
  const dTeachingPaid=dTeachingPaidExact;
  const hMgmtPaid=Math.min(mg.hannyReady,managementPaidByFounder(r.m,'hanny'));
  const dMgmtPaid=Math.min(mg.dheaReady,managementPaidByFounder(r.m,'dhea'));
  const hProfitPaid=Math.min(hProfitBatch,profitPaidByFounder(r.m,'hanny'));
  const dProfitPaid=Math.min(dProfitBatch,profitPaidByFounder(r.m,'dhea'));
  const hMonthlyEntitlement=hTeach+mg.hannyReady+hProfitBatch;
  const dMonthlyEntitlement=dTeach+mg.dheaReady+dProfitBatch;
  const hPaidTotal=hTeachingPaid+hMgmtPaid+hProfitPaid;
  const dPaidTotal=dTeachingPaid+dMgmtPaid+dProfitPaid;
  const hOutstandingTotal=Math.max(0,hMonthlyEntitlement-hPaidTotal);
  const dOutstandingTotal=Math.max(0,dMonthlyEntitlement-dPaidTotal);
  const monthlyFounderTotal=hMonthlyEntitlement+dMonthlyEntitlement;
  const monthlyFounderPaid=hPaidTotal+dPaidTotal;
  const monthlyFounderOutstanding=hOutstandingTotal+dOutstandingTotal;

  founderCompRows.innerHTML=`<tr><td><b>Ms Hanny</b></td><td>${idr(hTeach)}</td><td>${idr(mg.hannyReady)}</td><td>${idr(hProfitBatch)}</td><td><b>${idr(hMonthlyEntitlement)}</b></td><td>${idr(hPaidTotal)}</td><td><b>${idr(hOutstandingTotal)}</b></td><td><b>${idr(hSafe)}</b></td></tr><tr><td><b>Ms Dhea</b></td><td>${idr(dTeach)}</td><td>${idr(mg.dheaReady)}</td><td>${idr(dProfitBatch)}</td><td><b>${idr(dMonthlyEntitlement)}</b></td><td>${idr(dPaidTotal)}</td><td><b>${idr(dOutstandingTotal)}</b></td><td><b>${idr(dSafe)}</b></td></tr><tr><td><b>TOTAL</b></td><td><b>${idr(hTeach+dTeach)}</b></td><td><b>${idr(mg.readyTotal)}</b></td><td><b>${idr(profitBatch)}</b></td><td><b>${idr(monthlyFounderTotal)}</b></td><td><b>${idr(monthlyFounderPaid)}</b></td><td><b>${idr(monthlyFounderOutstanding)}</b></td><td><b>${idr(hSafe+dSafe)}</b></td></tr>`;
  if(founderPotential)founderPotential.textContent=idr(monthlyFounderTotal);
  if(founderPaidTotal)founderPaidTotal.textContent=idr(monthlyFounderPaid);
  if(founderOutstandingTotal)founderOutstandingTotal.textContent=idr(monthlyFounderOutstanding);
  if(founderCashAvailable)founderCashAvailable.textContent=idr(fs.cash);
  if(founderRegularTeacherDue)founderRegularTeacherDue.textContent=idr(fs.regularTeacherDue);
  if(founderTeachingAdvance)founderTeachingAdvance.textContent=idr(fs.teachingFunding.advance);
  if(founderProtectedFunds)founderProtectedFunds.textContent=idr(fs.protectedFunds);
  if(founderTeachingSafe)founderTeachingSafe.textContent=idr(fs.safeFounderTeaching);
  if(founderMgmtSafe)founderMgmtSafe.textContent=idr(fs.safeMgmt);
  if(founderProfitPaid)founderProfitPaid.textContent=idr(fs.profitPaid);
  if(founderProfitSafe)founderProfitSafe.textContent=idr(closeCalc.safeProfit);
  if(founderSafeTotal)founderSafeTotal.textContent=idr(hSafe+dSafe);
  if(founderPendingTotal)founderPendingTotal.textContent=idr(Math.max(0,monthlyFounderOutstanding-(hSafe+dSafe)));
  if(closingStatus){
    const cls=closeCalc.reached?'paid':'unpaid';
    closingStatus.innerHTML=`<span class="badge ${cls}">${paymentWindowStatusLabel(r.m,todayStr)}</span>`;
  }
  if(closingOpenDate){
    const od=paymentWindowOpenDate(r.m), md=paymentWindowMainEndDate(r.m), ed=monthEndDate(r.m);
    if(od){
      const main=`${new Date(od+'T00:00:00').toLocaleDateString('id-ID')} s.d. ${new Date(md+'T00:00:00').toLocaleDateString('id-ID')}`;
      closingOpenDate.textContent=ed!==md?`${main} • ${new Date(ed+'T00:00:00').toLocaleDateString('id-ID')} closing/koreksi`:main;
    }else closingOpenDate.textContent='-';
  }
  if(closingRegularProfit)closingRegularProfit.textContent=idr(closeCalc.regular);
  if(closingArrearsProfit)closingArrearsProfit.textContent=idr(closeCalc.arrears);
  if(closingCarryProfit)closingCarryProfit.textContent=idr(closeCalc.carry);
  if(closingEligibleProfit)closingEligibleProfit.textContent=idr(closeCalc.eligibleBeforeCurrentPayments);
  if(closingPaidProfit)closingPaidProfit.textContent=idr(closeCalc.paidCurrent);
  if(closingSafeProfit)closingSafeProfit.textContent=idr(closeCalc.safeProfit);
  if(closingHannyProfit)closingHannyProfit.textContent=idr(closeCalc.safeProfit*h);
  if(closingDheaProfit)closingDheaProfit.textContent=idr(closeCalc.safeProfit-(closeCalc.safeProfit*h));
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
  if(!m)return alert('Pilih periode laporan.');
  const selected=[...document.querySelectorAll('.report-check')].some(x=>x.checked);
  if(!selected)return alert('Pilih minimal satu bagian laporan.');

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
  const hShare=Math.max(0,profitReady)*(state.settings.hannyShare/100);
  const dShare=Math.max(0,profitReady)-hShare;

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
        ['Management Fee Ms Hanny',idr(mgmtCalc.hanny)],
        ['Management Fee Ms Dhea',idr(mgmtCalc.dhea)],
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
    const hTeach=founderTeachingFee('hanny',m), dTeach=founderTeachingFee('dhea',m);
    const fsReport=financeStatus(m);
    const closeReport=closingProfitCalc(m);
    const hPotentialShare=Math.max(0,profit)*(state.settings.hannyShare/100);
    const dPotentialShare=Math.max(0,profit)-hPotentialShare;
    const founderTotalReport=hTeach+dTeach+mgmtCalc.total+hPotentialShare+dPotentialShare;
    const founderTeachReport=hTeach+dTeach;
    const hTeachPaidReport=Math.min(hTeach,teachingPaidByTeacher(m,'teacher_hanny'));
    const dTeachPaidReport=Math.min(dTeach,teachingPaidByTeacher(m,'teacher_dhea'));
    const hTeachOutstandingReport=Math.max(0,hTeach-hTeachPaidReport), dTeachOutstandingReport=Math.max(0,dTeach-dTeachPaidReport);
    const founderTeachOutstandingReport=hTeachOutstandingReport+dTeachOutstandingReport;
    const teachSafeRatioReport=founderTeachOutstandingReport>0?Math.min(1,fsReport.safeFounderTeaching/founderTeachOutstandingReport):0;
    const mgPaidHReport=Math.min(mgmtCalc.hannyReady,managementPaidByFounder(m,'hanny'));
    const mgPaidDReport=Math.min(mgmtCalc.dheaReady,managementPaidByFounder(m,'dhea'));
    const hMgmtOutstandingReport=Math.max(0,mgmtCalc.hannyReady-mgPaidHReport), dMgmtOutstandingReport=Math.max(0,mgmtCalc.dheaReady-mgPaidDReport);
    const mgOutstandingReport=hMgmtOutstandingReport+dMgmtOutstandingReport;
    const mgSafeRatioReport=mgOutstandingReport>0?Math.min(1,fsReport.safeMgmt/mgOutstandingReport):0;
    const hProfitPaidReport=Math.min(hShare,profitPaidByFounder(m,'hanny'));
    const dProfitPaidReport=Math.min(dShare,profitPaidByFounder(m,'dhea'));
    const hProfitOutstandingReport=Math.max(0,hShare-hProfitPaidReport), dProfitOutstandingReport=Math.max(0,dShare-dProfitPaidReport);
    const profitOutstandingReport=hProfitOutstandingReport+dProfitOutstandingReport;
    const profitSafeRatioReport=closeReport.outstanding>0?Math.min(1,closeReport.safeProfit/closeReport.outstanding):0;
    const hProfitSafeReport=closeReport.safeProfit*(state.settings.hannyShare/100);
    const dProfitSafeReport=closeReport.safeProfit-hProfitSafeReport;
    const hSafeReport=hTeachOutstandingReport*teachSafeRatioReport+hMgmtOutstandingReport*mgSafeRatioReport+hProfitSafeReport;
    const dSafeReport=dTeachOutstandingReport*teachSafeRatioReport+dMgmtOutstandingReport*mgSafeRatioReport+dProfitSafeReport;
    sections.push(`
    <section class="rsection keep">
      <h2>Management Fee & Profit Sharing</h2>
      ${reportTable(['Komponen','Ms Hanny','Ms Dhea','Total'],[
        ['Teaching Fee',idr(hTeach),idr(dTeach),idr(hTeach+dTeach)],
        ['Management Fee Potensial',idr(mgmtCalc.hanny),idr(mgmtCalc.dhea),idr(mgmtCalc.total)],
        ['Management Fee Siap',idr(mgmtCalc.hannyReady),idr(mgmtCalc.dheaReady),idr(mgmtCalc.readyTotal)],
        ['Profit Sharing Potensial',idr(hPotentialShare),idr(dPotentialShare),idr(hPotentialShare+dPotentialShare)],
        ['Profit Sharing Siap (perhitungan)',idr(hShare),idr(dShare),idr(hShare+dShare)],
        ['Teaching Fee Founder Aman (sisa)',idr(hTeachOutstandingReport*teachSafeRatioReport),idr(dTeachOutstandingReport*teachSafeRatioReport),idr(fsReport.safeFounderTeaching)],
        ['Management Fee Aman (sisa)',idr(hMgmtOutstandingReport*mgSafeRatioReport),idr(dMgmtOutstandingReport*mgSafeRatioReport),idr(fsReport.safeMgmt)],
        ['Profit Sharing Sudah Dibayar',idr(hProfitPaidReport),idr(dProfitPaidReport),idr(fsReport.profitPaid)],
        ['Profit Sharing Aman Dibayar Mulai Tanggal 28',idr(hProfitSafeReport),idr(dProfitSafeReport),idr(closeReport.safeProfit)],
        ['Profit dari Tunggakan yang Terbuka di Closing',idr(closeReport.arrears*(state.settings.hannyShare/100)),idr(closeReport.arrears*(1-state.settings.hannyShare/100)),idr(closeReport.arrears)],
        ['<b>TOTAL HAK FOUNDER (POTENSI)</b>',`<b>${idr(hTeach+mgmtCalc.hanny+hPotentialShare)}</b>`,`<b>${idr(dTeach+mgmtCalc.dhea+dPotentialShare)}</b>`,`<b>${idr(founderTotalReport)}</b>`],
        ['<b>HAK FOUNDER AMAN DIBAYAR</b>',`<b>${idr(hSafeReport)}</b>`,`<b>${idr(dSafeReport)}</b>`,`<b>${idr(fsReport.safeFounderTeaching+fsReport.safeMgmt+closeReport.safeProfit)}</b>`]
      ],'30,21,21,28')}
      <p class="smallnote">Waterfall pembayaran otomatis: Teaching Fee terlebih dahulu; jika SPP belum cukup, kekurangan Teaching Fee boleh ditopang Dana Operasional. Management Fee eligible dibayar setelah Teaching Fee. Profit Sharing berada paling akhir dan tidak boleh menggunakan Dana Operasional. SPP yang dibayar terlambat tetap kembali ke periode tagihannya, otomatis mengurangi kebutuhan talangan Teaching Fee periode tersebut, lalu profit yang baru terbuka dimasukkan ke batch closing bulan saat uang diterima. Teaching Fee dan Profit Sharing dibayarkan mulai tanggal 28; tanggal 28–30 adalah periode pembayaran utama, sedangkan tanggal 31 (jika ada) digunakan untuk closing/koreksi. Sistem tetap menghitung ulang otomatis jika ada SPP atau tunggakan tambahan yang masuk setelah tanggal 28.</p>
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
  if(!win)return alert('Browser memblokir jendela laporan. Izinkan pop-up untuk aplikasi ini.');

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
    <div class="actions"><button onclick="window.print()">Cetak / Simpan PDF</button></div>
  </body></html>`);
  win.document.close();
}

function renderSettings(){
  setOpeningBalance.value=state.settings.openingBalance||0;setSpp.value=state.settings.spp;setFounderFee.value=state.settings.founderFee;setRegularFee.value=state.settings.regularFee;setHannyShare.value=state.settings.hannyShare;setOpex.value=state.settings.opex;setGrowth.value=state.settings.growth;setMgmt.value=state.settings.mgmt;setMgmtHannyShare.value=state.settings.mgmtHannyShare??50;
}
function saveSettings(){
  const n=el=>Number(el.value||0);
  const v={openingBalance:n(setOpeningBalance),spp:n(setSpp),founderFee:n(setFounderFee),regularFee:n(setRegularFee),hannyShare:n(setHannyShare),opex:n(setOpex),growth:n(setGrowth),mgmt:n(setMgmt),mgmtHannyShare:n(setMgmtHannyShare)};
  if(Object.values(v).some(x=>!Number.isFinite(x)||x<0))return alert('Nilai pengaturan tidak boleh kosong atau negatif.');
  if(v.hannyShare>100||v.mgmtHannyShare>100)return alert('Porsi Ms Hanny harus 0–100%.');
  if(v.opex+v.growth+v.mgmt>100)return alert('Total Operasional + Growth + Management fee tidak boleh lebih dari 100% SPP.');
  if(v.spp<=0)return alert('SPP default harus lebih dari 0.');
  Object.assign(DB.fin.settings,v);
  save();renderAll();toast('Pengaturan keuangan disimpan ✓');
}
function printIncomeReport(){
  const m=reportMonth.value||monthNow;
  const rows=state.payments.filter(p=>monthOf(p.date)===m).slice().sort((a,b)=>a.date.localeCompare(b.date));
  const html=`<html><head><title>Pemasukan ${m}</title><style>body{font-family:Arial,sans-serif;font-size:12px;padding:28px}h1{font-size:18px}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #222;padding:7px;text-align:left}th{text-align:center}td.num{text-align:right}</style></head><body><h1>Rincian Pemasukan — ${esc(monthLabelID(m))}</h1><table><thead><tr><th>Tanggal</th><th>Jenis</th><th>Siswa / Sumber</th><th>Keterangan</th><th>Nominal</th><th>Metode</th></tr></thead><tbody>${rows.map(p=>{const st=state.students.find(x=>x.id===p.studentId);return `<tr><td>${esc(p.date)}</td><td>${esc(paymentTypeLabel(paymentType(p)))}</td><td>${esc(st?.name||p.title||'-')}</td><td>${esc(p.title||'-')}</td><td class="num">${idr(p.amount)}</td><td>${esc(p.method||'-')}</td></tr>`}).join('')||'<tr><td colspan="6">Tidak ada pemasukan pada periode ini.</td></tr>'}</tbody></table><p><b>Kas pendapatan usaha diterima bulan ini:</b> ${idr(monthIncome(m))}<br><b>Saldo operasional bawaan:</b> ${idr(monthOperationalCarryover(m))}<br><b>Total kas masuk:</b> ${idr(monthCashIn(m))}</p><script>window.print()<\/script></body></html>`;
  const w=window.open('','_blank'); if(!w)return alert('Pop-up diblokir browser. Izinkan pop-up untuk mencetak.'); w.document.write(html); w.document.close();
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
  const rows=[['Tanggal','Jenis','Periode SPP','Siswa / Sumber','Keterangan','Nominal','Metode','Status Kewajiban','Catatan']];
  state.payments.forEach(p=>{const st=state.students.find(x=>x.id===p.studentId);rows.push([p.date,paymentType(p),p.month||'',st?.name||'',p.title||'',p.amount,p.method,isProductIncome(p)?(p.fulfilled===true?'Selesai':'Belum selesai'):'-',p.note||''])});
  csvDownload('HD_Junior_Pemasukan.csv',rows);
}
function exportStudentsCSV(){
  const rows=[['Nama','Kelas','Pengajar','SPP','Status','Catatan']];
  state.students.forEach(s=>rows.push([s.name,s.className,teacherName(s.teacherId),s.fee,s.active?'Aktif':'Nonaktif',s.note||'']));
  csvDownload('HD_Junior_Data_Siswa.csv',rows);
}
function renderAll(){syncFinance();renderPaymentStudentOptions();renderPayments();renderExpenses();renderTeaching();renderManagementFee();renderDashboard();renderProfit();renderSettings();}
function financeInit(){
  syncFinance();
  initDates();
  clearExpenseForm();
  applyReportPreset();
  renderPaymentStudentOptions();
  clearPaymentForm();
}
