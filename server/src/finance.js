// Memuat mesin hitung keuangan bersama (server/shared/finance-core.js) — file yang sama
// dipakai browser, sehingga angka di server & di layar selalu identik.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { query } from './db.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const code = fs.readFileSync(path.join(here, '..', 'shared', 'finance-core.js'), 'utf8');
// eslint-disable-next-line no-new-func
export const createFinanceCore = new Function('module', code + '\nreturn createFinanceCore;')(undefined);

export const FIN_DEFAULTS = { spp: 250000, founderFee: 65000, regularFee: 60000, hannyShare: 50, opex: 15, growth: 10, mgmt: 5, mgmtHannyShare: 50, openingBalance: 0 };
export const wibToday = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

// Bangun state keuangan dari record database (sama seperti syncFinance() di browser).
export function stateFromRecords(by) {
  const cfg = Object.fromEntries((by.config || []).map(r => [r.id, r.data]));
  const settings = { ...FIN_DEFAULTS, ...(cfg.finSettings || {}) };
  const kelas = Object.fromEntries((by.kelas || []).map(r => [r.id, r.data]));
  const okMonth = v => /^\d{4}-\d{2}$/.test(v || '') ? v : '';
  return {
    settings,
    teachers: (by.tutor || []).map(r => ({ id: r.id, name: r.data.nama, type: r.data.jenis === 'founder' ? 'founder' : 'regular',
      fee: Number(r.data.feeSiswa ?? (r.data.jenis === 'founder' ? settings.founderFee : settings.regularFee)) || 0, active: r.data.status === 'Aktif', note: r.data.spesialisasi || '' })),
    students: (by.siswa || []).map(r => { const k = kelas[r.data.kelasId]; return { id: r.id, name: r.data.nama, className: k?.nama || '', teacherId: k?.tutorId || '',
      fee: Math.max(0, (Number(r.data.spp) || 0) - (Number(r.data.diskon) || 0)), free: Number(r.data.diskon) > 0 && Number(r.data.diskon) >= Number(r.data.spp), active: r.data.status === 'Aktif' || r.data.status === 'Cuti', leaves: (Array.isArray(r.data.cuti) ? r.data.cuti : []).filter(c => /^\d{4}-\d{2}$/.test(c?.dari || '')).map(c => ({ from: c.dari, to: c.sampai || c.rencanaSampai || '' })), startMonth: okMonth(r.data.mulaiSpp), endMonth: okMonth(r.data.berhentiSpp) }; }),
    payments: (by.payments || []).map(r => r.data),
    expenses: (by.expenses || []).map(r => r.data)
  };
}

export async function loadFinance(today = wibToday()) {
  const rows = (await query(`SELECT collection, id, data FROM hdjunior.records WHERE deleted_at IS NULL AND collection IN ('config','tutor','kelas','siswa','payments','expenses')`)).rows;
  const by = {}; rows.forEach(r => (by[r.collection] ||= []).push(r));
  const state = stateFromRecords(by);
  return { state, by, core: createFinanceCore({ state, today: () => today, defaultMonth: () => today.slice(0, 7) }) };
}

// Ringkasan resmi satu bulan (dipakai API laporan, AI, notifikasi, tutup buku).
export function monthlySummary(core, state, m) {
  const r = core.reportData(m), fs = core.financeStatus(m), c = core.closingProfitCalc(m), tf = core.teachingFundingCalc(m), mg = core.managementFeeCalc(m);
  const billed = core.activeStudents(m);
  const perStudent = billed.map(s => { const st = core.statusForStudent(s, m); return { id: s.id, nama: s.name, kelas: s.className, tagihan: st.due, dibayar: st.paid, lunas: st.isPaid }; });
  const R = v => Math.round(Number(v) || 0);
  return {
    bulan: m, siswaDitagih: billed.length, siswaBelumLunas: perStudent.filter(x => !x.lunas).length,
    piutang: R(perStudent.reduce((a, x) => a + Math.max(0, x.tagihan - x.dibayar), 0)),
    pendapatan: { total: R(r.income), sppTagihan: R(r.sppIncome), sppTertagih: R(r.sppCollected), pendaftaran: R(r.registrationIncome), modul: R(r.moduleIncome), saldoBawaan: R(r.otherIncome), kasMasukBulanIni: R(r.cashIn) },
    biaya: { teachingFee: R(r.teach), operasional: R(r.opex), targetOperasional: R(r.opexBudget), growth: R(r.growth), targetGrowth: R(r.growthBudget), managementFee: R(r.mgmt), managementFeeSiap: R(r.mgmtReady), paketPendaftaran: R(r.registrationCost), cetakModul: R(r.moduleCost), lainnya: R(r.other), totalPengeluaranPeriode: R(r.expenseTotal) },
    profit: { potensial: R(r.profitPotential), siap: R(r.profitReady), tertahan: R(r.profitHeld) },
    teachingFee: { wajib: R(tf.teachingDue), dariSpp: R(tf.fromSpp), talanganOperasional: R(tf.advance), belumTerdanai: R(tf.unfunded) },
    kas: { saldo: R(fs.cash), danaUsaha: R(fs.businessBalance), danaOperasional: R(fs.opexBalance), safetyFloor: R(fs.floor.floor), cadanganSehat: R(fs.floor.healthy), diBawahSafetyFloor: fs.floor.belowFloor, menungguPersetujuan: R(fs.pendingApproval), danaDilindungi: R(fs.protectedFunds), feeGuruRegulerBelumDibayar: R(fs.regularTeacherDue) },
    founder: mg.founders.map(f => ({ id: f.tutorId, nama: f.name, porsiProfit: f.profitPct, porsiMgmt: f.mgmtPct, managementFeeSiap: R(f.ready), managementFeeDibayar: R(f.paid) })),
    closing: { jendela: core.paymentWindowStatusLabel(m, today()), profitReguler: R(c.regular), profitTunggakan: R(c.arrears), carry: R(c.carry), eligible: R(c.eligibleBeforeCurrentPayments), sudahDibayar: R(c.paidCurrent), amanDibayar: R(c.safeProfit) },
    aman: { teachingFeeFounder: R(fs.safeFounderTeaching), managementFee: R(fs.safeMgmt), profitSharing: R(c.safeProfit) },
    perSiswa: perStudent
  };
  function today() { return wibToday(); }
}
