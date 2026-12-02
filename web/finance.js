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
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-danger" onclick="confirmVoid('${kind}','${esc(id)}')">Batalkan Transaksi</button></div>`);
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
    fNote.innerHTML=payDateFilter?`Menampilkan pemasukan bulan <b>${esc(monthLabelID(payDateFilter))}</b> saja. <button class="small" onclick="payDateFilter='';renderPayments()">Tampilkan semua</button>`:'';
  }
  const rows=state.payments.filter(p=>!payDateFilter||monthOf(p.date)===payDateFilter).slice().sort((a,b)=>b.date.localeCompare(a.date)).map(p=>{
    const st=state.students.find(x=>x.id===p.studentId);
    const type=paymentType(p);
    if(p.void) return `<tr style="opacity:.55"><td>${esc(p.date)}</td><td>${esc(paymentTypeLabel(type))}</td><td>${esc(st?.name||p.title||'-')}</td><td>${esc(type==='SPP'?(p.month||'-'):(p.title||'-'))}</td><td><s>${idr(p.amount)}</s></td><td>${esc(p.method)}</td><td><span class="badge unpaid">Dibatalkan</span><span class="receipt-badge">${esc(p.void.reason)}</span></td><td></td></tr>`;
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
    return `<tr><td>${esc(p.date)}${p.receiptNo?`<span class="receipt-badge">${esc(p.receiptNo)}</span>`:''}</td><td>${esc(paymentTypeLabel(type))}</td><td>${esc(related)}</td><td>${esc(period)}</td><td>${idr(p.amount)}</td><td>${esc(p.method)}</td><td>${status}</td><td>${receiptBtn} <button class="small" onclick="editPayment('${p.id}')">Edit</button> <button class="small" title="Riwayat" onclick="riwayat('payments','${p.id}','${esc(p.receiptNo||'Pemasukan')}')">🕘</button> <button class="small danger" onclick="deletePayment('${p.id}')">Hapus</button></td></tr>`;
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
    <div class="modal-actions"><button class="btn btn-light" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="saveExpense._ok='${key}';closeModal();saveExpense()">Tetap simpan</button></div>`);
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
    <tr><td>${esc(e.date)}</td><td>${esc(expensePeriod(e))}</td><td>${esc(e.category)}</td><td>${esc(expenseRecipientLabel(e))}</td><td>${esc(e.desc)}${approvalBadge(e)}</td><td>${idr(e.amount)}</td><td>${approvalButtons(e)}<button class="small" onclick="editExpense('${e.id}')">Edit</button> <button class="small" title="Riwayat" onclick="riwayat('expenses','${e.id}','Pengeluaran')">🕘</button> <button class="small danger" onclick="deleteExpense('${e.id}')">Hapus</button></td></tr>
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
  tb.innerHTML=founderDraft.map((f,i)=>`<tr><td><select onchange="founderDraft[${i}].tutorId=this.value">${opts(f.tutorId)}</select></td>
    <td><input type="number" min="0" max="100" step="0.01" value="${f.profitPct}" oninput="founderDraft[${i}].profitPct=Number(this.value)"></td>
    <td><input type="number" min="0" max="100" step="0.01" value="${f.mgmtPct}" oninput="founderDraft[${i}].mgmtPct=Number(this.value)"></td>
    <td><button class="small danger" onclick="founderDraft.splice(${i},1);renderFounderRows()">Hapus</button></td></tr>`).join('')||'<tr><td colspan="4" class="muted">Belum ada founder.</td></tr>';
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
  return `<button class="small primary" onclick="approveExpense('${e.id}',true)">Setujui</button> <button class="small danger" onclick="approveExpense('${e.id}',false)">Tolak</button> `;
}

// Jendela cetak (bukti, laporan) mewarisi CSP aplikasi, jadi tombolnya diberi handler dari sini.
function bindPopupPrint(win){ try{ win.document.querySelectorAll('[data-print]').forEach(b=>b.addEventListener('click',()=>win.print())); }catch(e){} }
