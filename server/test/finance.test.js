// Uji angka pasti untuk mesin keuangan (waterfall, profit sharing, founder, void, persetujuan).
// Jalankan: cd server && npm test
// Semua angka "harapan" dihitung manual dari aturan HD Junior — bila uji gagal setelah kode
// keuangan diubah, berarti perilaku uang ikut berubah dan harus diperiksa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFinanceCore } from '../src/finance.js';

const SETTINGS = { spp: 185000, founderFee: 65000, regularFee: 60000, opex: 15, growth: 10, mgmt: 5, hannyShare: 50, mgmtHannyShare: 50, openingBalance: 0 };
const T = (id, name, fee = 65000, type = 'founder') => ({ id, name, type, fee, active: true });
const S = (id, teacherId, extra = {}) => ({ id, name: id, teacherId, fee: 185000, active: true, startMonth: '', endMonth: '', ...extra });
const SPP = (id, studentId, month, date, amount = 185000, extra = {}) => ({ id, type: 'SPP', studentId, month, date, amount, method: 'Transfer', ...extra });

function core({ teachers = [T('teacher_hanny', 'Ms Hanny'), T('teacher_dhea', 'Ms Dhea')], students = [S('s1', 'teacher_hanny')], payments = [], expenses = [], settings = {}, today = '2026-10-29' } = {}) {
  const state = { teachers, students, payments, expenses, settings: { ...SETTINGS, ...settings } };
  return createFinanceCore({ state, today: () => today, defaultMonth: () => today.slice(0, 7) });
}

// Satu siswa SPP 185.000, tutor founder fee 65.000:
// Teaching 65.000 → Operasional 15% 27.750 → Growth 10% 18.500 → Mgmt 5% 9.250 → Profit 64.500
test('SPP lunas: waterfall penuh & profit siap', () => {
  const fc = core({ payments: [SPP('p1', 's1', '2026-10', '2026-10-03')] });
  const r = fc.reportData('2026-10');
  assert.equal(r.sppIncome, 185000);
  assert.equal(r.teach, 65000);
  assert.equal(r.profitPotential, 64500);
  assert.equal(r.profitReady, 64500);
  assert.equal(r.profitHeld, 0);
  const mg = fc.managementFeeCalc('2026-10');
  assert.deepEqual(mg.founders.map(f => f.ready), [4625, 4625]);
  // Tanggal 29: jendela bayar terbuka → teaching 65.000 + mgmt 9.250 + profit 64.500 aman dibayar
  assert.equal(fc.financeStatus('2026-10').safeFounderTotal, 138750);
  assert.equal(fc.closingProfitCalc('2026-10').safeProfit, 64500);
});

test('Sebelum tanggal 28: profit sharing & teaching fee belum boleh dibayar', () => {
  const fc = core({ payments: [SPP('p1', 's1', '2026-10', '2026-10-03')], today: '2026-10-20' });
  assert.equal(fc.closingProfitCalc('2026-10').safeProfit, 0);
  assert.equal(fc.financeStatus('2026-10').safeFounderTeaching, 0);
  assert.equal(fc.paymentWindowStatusLabel('2026-10', '2026-10-20'), 'Menunggu tanggal 28');
});

test('SPP belum dibayar: Teaching Fee tetap hak penuh (ditalangi kas), profit tertahan', () => {
  const fc = core();
  const r = fc.reportData('2026-10');
  assert.equal(r.profitPotential, 64500);
  assert.equal(r.profitReady, 0);
  assert.equal(r.profitHeld, 64500);
  const tf = fc.teachingFundingCalc('2026-10');
  // v2.5: hak Teaching Fee penuh; kekurangan SPP ditalangi kas utama karena Dana Usaha kosong.
  assert.equal(tf.unfunded, 0);
  assert.equal(tf.advance, 0);
  assert.equal(tf.advanceCash, 65000);
  assert.equal(tf.funded, 65000);
});

test('Talangan Teaching Fee: Dana Usaha dulu, sisanya kas utama', () => {
  // Saldo operasional bawaan 50.000 masuk September; SPP Oktober belum dibayar.
  const fc = core({ payments: [{ id: 'c1', type: 'Pemasukan Lainnya', title: 'Saldo', amount: 50000, date: '2026-09-30', method: 'Tunai' }] });
  const tf = fc.teachingFundingCalc('2026-10');
  assert.equal(tf.advance, 50000);
  assert.equal(tf.advanceCash, 15000);
  assert.equal(tf.unfunded, 0);
  assert.equal(tf.opexAfter, 0);
});

test('Tunggakan Oktober dibayar November: profit kembali ke Oktober, cair di closing November', () => {
  const students = [S('s1', 'teacher_hanny', { endMonth: '2026-11' })]; // hanya ditagih Oktober
  const fc = core({ students, payments: [SPP('p1', 's1', '2026-10', '2026-11-05')], today: '2026-11-29' });
  assert.equal(fc.reportData('2026-10', '2026-10').profitReady, 0);
  assert.equal(fc.reportData('2026-10', '2026-11').profitReady, 64500);
  const c = fc.closingProfitCalc('2026-11');
  assert.equal(c.arrears, 64500);
  assert.equal(c.regular, 0);
});

test('Siswa berhenti: bulan lalu tetap ditagih, bulan berhenti tidak', () => {
  const fc = core({ students: [S('s1', 'teacher_hanny', { active: false, endMonth: '2026-11' })] });
  assert.equal(fc.periodSppDue('2026-10'), 185000);
  assert.equal(fc.periodSppDue('2026-11'), 0);
  assert.equal(fc.teachingCalc('2026-11').total, 0);
});

test('Siswa baru: tidak ditagih sebelum bulan mulai', () => {
  const fc = core({ students: [S('s1', 'teacher_hanny', { startMonth: '2026-11' })] });
  assert.equal(fc.periodSppDue('2026-10'), 0);
  assert.equal(fc.periodSppDue('2026-11'), 185000);
});

test('Transaksi dibatalkan (void) tidak dihitung', () => {
  const fc = core({ payments: [SPP('p1', 's1', '2026-10', '2026-10-03', 185000, { void: { reason: 'salah input' } })] });
  assert.equal(fc.reportData('2026-10').sppCollected, 0);
  assert.equal(fc.statusForStudent({ id: 's1', fee: 185000 }, '2026-10').isPaid, false);
});

test('Profit sharing menunggu persetujuan belum mengurangi hak; setelah disetujui terhitung dibayar', () => {
  const ps = (status) => ({ id: 'e1', date: '2026-10-29', period: '2026-10', category: 'Profit Sharing', recipientId: 'teacher_hanny', amount: 20000, desc: 'x', approval: { status } });
  const pending = core({ payments: [SPP('p1', 's1', '2026-10', '2026-10-03')], expenses: [ps('pending')] });
  assert.equal(pending.closingProfitCalc('2026-10').paidCurrent, 0);
  const approved = core({ payments: [SPP('p1', 's1', '2026-10', '2026-10-03')], expenses: [ps('approved')] });
  assert.equal(approved.closingProfitCalc('2026-10').paidCurrent, 20000);
  assert.equal(approved.profitPaidByFounder('2026-10', 'teacher_hanny'), 20000);
  assert.equal(approved.closingProfitCalc('2026-10').safeProfit, 44500);
});

test('Tiga founder & riwayat porsi per bulan', () => {
  const teachers = [T('teacher_hanny', 'Ms Hanny'), T('teacher_dhea', 'Ms Dhea'), T('t3', 'Mr Andi')];
  const settings = { founderHistory: [
    { from: '2000-01', founders: [{ tutorId: 'teacher_hanny', profitPct: 50, mgmtPct: 50 }, { tutorId: 'teacher_dhea', profitPct: 50, mgmtPct: 50 }] },
    { from: '2026-11', founders: [{ tutorId: 'teacher_hanny', profitPct: 50, mgmtPct: 50 }, { tutorId: 'teacher_dhea', profitPct: 30, mgmtPct: 30 }, { tutorId: 't3', profitPct: 20, mgmtPct: 20 }] }
  ] };
  const payments = [SPP('p1', 's1', '2026-10', '2026-10-03'), SPP('p2', 's1', '2026-11', '2026-11-03')];
  const fc = core({ teachers, settings, payments, today: '2026-11-29' });
  assert.deepEqual(fc.managementFeeCalc('2026-10').founders.map(f => f.ready), [4625, 4625]);
  assert.deepEqual(fc.managementFeeCalc('2026-11').founders.map(f => Math.round(f.ready)), [4625, 2775, 1850]);
  const fb = fc.founderBreakdown('2026-11');
  assert.equal(fb.rows.length, 3);
  assert.equal(Math.round(fb.total.profitReady), 64500);
  assert.equal(Math.round(fb.rows[2].profitReady), 12900);
});

test('Guru reguler: fee dihitung & dilindungi sebelum profit founder', () => {
  const teachers = [T('teacher_hanny', 'Ms Hanny'), T('teacher_dhea', 'Ms Dhea'), T('r1', 'Mr Budi', 60000, 'regular')];
  const fc = core({ teachers, students: [S('s1', 'r1')], payments: [SPP('p1', 's1', '2026-10', '2026-10-03')] });
  const r = fc.reportData('2026-10');
  assert.equal(r.teach, 60000);
  assert.equal(r.profitPotential, 69500); // 185.000 − 60.000 − 27.750 − 18.500 − 9.250
  assert.equal(fc.financeStatus('2026-10').regularTeacherDue, 60000);
});

test('Pendaftaran: margin baru cair setelah kewajiban paket selesai', () => {
  const reg = (fulfilled) => ({ id: 'r1', type: 'Pendaftaran', studentId: 's1', title: 'Daftar', amount: 250000, date: '2026-10-02', method: 'Tunai', fulfilled, fulfilledDate: fulfilled ? '2026-10-10' : '' });
  const cost = { id: 'e1', date: '2026-10-05', period: '2026-10', category: 'Paket Pendaftaran (Kaos & Modul)', amount: 100000, desc: 'kaos' };
  const notYet = core({ students: [], payments: [reg(false)], expenses: [cost] }).reportData('2026-10');
  assert.equal(notYet.registrationMarginPotential, 150000);
  assert.equal(notYet.registrationMarginReady, 0);
  const done = core({ students: [], payments: [reg(true)], expenses: [cost] }).reportData('2026-10');
  assert.equal(done.registrationMarginReady, 150000);
  assert.equal(done.profitReady, 150000);
});

// v2.3: diskon SPP & beasiswa penuh.
test('Diskon SPP: tagihan = SPP - diskon; beasiswa penuh tagihan 0 (bukan SPP standar)', () => {
  const fc = core({ students: [S('s1', 'teacher_hanny', { fee: 150000 }), S('s2', 'teacher_hanny', { fee: 0, free: true })] });
  assert.equal(fc.statusForStudent(fc.activeStudents('2026-10')[0], '2026-10').due, 150000);
  const s2 = fc.activeStudents('2026-10').find(s => s.id === 's2');
  assert.equal(fc.statusForStudent(s2, '2026-10').due, 0);
  assert.equal(fc.statusForStudent(s2, '2026-10').isPaid, true);
  assert.equal(fc.reportData('2026-10').sppIncome, 150000);
});

// v2.4.1: awal pembukuan.
test('Awal pembukuan: bulan sebelumnya tidak ditagih; saldo lama masuk bulan pertama', () => {
  const carry = { id: 'c1', type: 'Pemasukan Lainnya', studentId: '', month: '', title: 'Sisa saldo', amount: 2214812, date: '2026-08-31', method: 'Transfer' };
  const base = { payments: [carry, SPP('p1', 's1', '2026-09', '2026-09-20')] };
  const tanpa = core(base);
  assert.equal(tanpa.reportData('2026-06').sppIncome, 185000);           // tanpa awal pembukuan: Juni ikut "ditagih"
  const fc = core({ ...base, settings: { bookStart: '2026-09' } });
  assert.equal(fc.activeStudents('2026-08').length, 0);
  assert.equal(fc.reportData('2026-06').sppIncome, 0);
  assert.equal(fc.reportData('2026-06').income, 0);
  assert.equal(fc.monthOperationalCarryover('2026-08'), 0);
  assert.equal(fc.monthOperationalCarryover('2026-09'), 2214812);        // sisa saldo Agustus dihitung masuk September
  assert.equal(fc.reportData('2026-09').otherIncome, 2214812);
  assert.equal(fc.statusForStudent(fc.activeStudents('2026-09')[0], '2026-09').isPaid, true);
});

// ================= v2.5: revisi keuangan =================
const RH = { rateHistory: [{ from: '2000-01', business: 25, mgmt: 5 }, { from: '2026-12', business: 20, mgmt: 5 }] };

test('Alokasi: Dana Usaha 20% & Mgmt 5% berlaku per periode (bulan lalu tidak berubah)', () => {
  const pays = [SPP('a', 's1', '2026-11', '2026-11-03'), SPP('b', 's1', '2026-12', '2026-12-03')];
  const fc = core({ payments: pays, settings: RH, today: '2026-12-29' });
  const nov = fc.sppCashWaterfall('2026-11'), des = fc.sppCashWaterfall('2026-12');
  assert.equal(nov.businessTarget, 46250);          // 25% lama
  assert.equal(des.businessTarget, 37000);          // 20% baru
  assert.equal(des.mgmtTarget, 9250);
  // Profit Desember = 185.000 − 65.000 − 37.000 − 9.250
  assert.equal(fc.reportData('2026-12').profitPotential, 73750);
  assert.equal(fc.reportData('2026-11').profitPotential, 64500);
});

test('Kolam Dana Usaha: belanja melebihi acuan tidak memotong profit periode', () => {
  const settings = { rateHistory: [{ from: '2000-01', business: 20, mgmt: 5 }] };
  const base = { payments: [SPP('a', 's1', '2026-10', '2026-10-03')], settings };
  const tanpa = core(base).reportData('2026-10');
  const boros = core({ ...base, expenses: [{ id: 'e1', date: '2026-10-10', period: '2026-10', category: 'Operasional', amount: 300000, desc: 'perbaikan' },
                                          { id: 'e2', date: '2026-10-11', period: '2026-10', category: 'Aset & Investasi', amount: 2000000, desc: 'TV kelas' }] });
  const r = boros.reportData('2026-10');
  assert.equal(r.profitPotential, tanpa.profitPotential);
  assert.equal(r.profitReady, tanpa.profitReady);
  assert.equal(r.businessOver, 2300000 - 37000);
  const fs = boros.financeStatus('2026-10');
  assert.ok(fs.businessBalance < 0);                // ditutup kas utama
  assert.equal(fs.cash, 185000 - 2300000);
  assert.equal(boros.expenseClass('Aset & Investasi'), 'aset');
  assert.equal(boros.expenseClass('Marketing & Promotion'), 'growth');
  assert.equal(boros.expenseClass('Operasional'), 'operasional');
});

test('Safety Floor hanya informasi (tidak mengubah hak Profit Sharing)', () => {
  const pays = [SPP('a', 's1', '2026-10', '2026-10-03')];
  const a = core({ payments: pays, today: '2026-10-29' }), b = core({ payments: pays, today: '2026-10-29', settings: { safetyFloor: 10000000, healthyReserve: 20000000 } });
  assert.equal(b.financeStatus('2026-10').floor.belowFloor, true);
  assert.equal(a.closingProfitCalc('2026-10').eligibleBeforeCurrentPayments, b.closingProfitCalc('2026-10').eligibleBeforeCurrentPayments);
  assert.equal(a.closingProfitCalc('2026-10').safeProfit, b.closingProfitCalc('2026-10').safeProfit);
});

test('Talangan Teaching Fee pulih saat tunggakan masuk; profit periode tertutup tidak dibuka ulang', () => {
  const students = [S('s1', 'teacher_hanny', { endMonth: '2026-11' })];
  const fc = core({ students, payments: [SPP('p1', 's1', '2026-10', '2026-11-05')], today: '2026-11-29' });
  const [led] = fc.teachingAdvanceLedger(['2026-10']);
  assert.equal(led.advanceAtClose, 65000);
  assert.equal(led.recovered, 65000);
  assert.equal(led.advanceOpen, 0);
  assert.equal(led.arrearsReceived, 185000);
  assert.equal(fc.reportData('2026-10', '2026-10').profitReady, 0);   // closing Oktober tetap
  assert.equal(fc.closingProfitCalc('2026-11').arrears, 64500);      // dicatat sebagai tunggakan di closing berikutnya
});

test('Cuti: tidak ada tagihan SPP & fee mengajar di bulan cuti, aktif lagi setelahnya', () => {
  const students = [S('s1', 'teacher_hanny', { leaves: [{ from: '2026-11', to: '2026-12' }] }), S('s2', 'teacher_hanny', { leaves: [{ from: '2026-11', to: '' }] })];
  const fc = core({ students });
  assert.deepEqual(fc.activeStudents('2026-10').map(s => s.id), ['s1', 's2']);
  assert.equal(fc.activeStudents('2026-11').length, 0);
  assert.equal(fc.activeStudents('2026-12').length, 0);
  assert.deepEqual(fc.activeStudents('2027-01').map(s => s.id), ['s1']);
  assert.equal(fc.teachingCalc('2026-11').total, 0);
  assert.equal(fc.reportData('2026-11').sppIncome, 0);
});
