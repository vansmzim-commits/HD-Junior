// Fitur AI memakai Claude API (Anthropic). Kunci API hanya ada di server (.env), tidak pernah ke browser.
// Data yang dikirim ke AI diminimalkan: tanpa PIN, tanpa nomor HP, tanpa email.
import { config, aiEnabled } from './config.js';
import { query } from './db.js';
import { audit } from './audit.js';
import { loadFinance, monthlySummary, wibToday } from './finance.js';
import { can } from './perms.js';

export class AiError extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }

const SYSTEM_BASE = `Anda adalah asisten AI untuk HD Junior (program belajar anak usia dini (Kelas BIMBA, 4–6 tahun) dari Pilar Mas Group).
Jawab dalam Bahasa Indonesia yang ramah, jelas, dan ringkas. Gunakan format Rupiah "Rp 1.250.000".
Jangan mengarang angka: gunakan hanya data yang diberikan. Bila data tidak cukup, katakan terus terang.
Jangan pernah meminta atau menampilkan PIN, password, atau data rahasia.`;

async function checkQuota(me) {
  const n = (await query(`SELECT count(*)::int AS n FROM hdjunior.ai_usage WHERE user_id=$1 AND at > now() - interval '1 day'`, [me.id])).rows[0].n;
  if (n >= config.ai.dailyLimit) throw new AiError(429, 'AI_QUOTA', `Batas pemakaian AI harian (${config.ai.dailyLimit}x) sudah tercapai. Coba lagi besok.`);
}

export async function requestAi({ system, messages, maxTokens }) {
  if (config.ai.provider === 'openrouter') {
    // OpenRouter: API format OpenAI (chat/completions). Token "berpikir" (reasoning) ikut memakai
    // batas max_tokens, jadi batasnya diperbesar dan reasoning dibuat hemat & tidak ikut dikirim.
    const call = async (limit, reasoning) => {
      const res = await fetch(`${config.ai.openrouterUrl}/chat/completions`, {
        method: 'POST',
        headers: { authorization: `Bearer ${config.ai.apiKey}`, 'content-type': 'application/json', 'HTTP-Referer': config.ai.publicUrl || 'https://hdjunior', 'X-Title': 'HD Junior' },
        body: JSON.stringify({ model: config.ai.model, max_tokens: limit, ...(reasoning ? { reasoning } : {}), messages: [{ role: 'system', content: system }, ...messages] }),
        signal: AbortSignal.timeout(120000)
      });
      const body = await res.json().catch(() => ({}));
      const c = body.choices?.[0];
      const content = c?.message?.content;
      const text = (Array.isArray(content) ? content.filter(x => x?.type === 'text').map(x => x.text).join('\n') : String(content || '')).trim();
      return { res, body, text, finish: c?.finish_reason, inTok: body.usage?.prompt_tokens || 0, outTok: body.usage?.completion_tokens || 0 };
    };
    const limit = Math.max(4096, maxTokens * 3);
    let r = await call(limit, { effort: 'low', exclude: true });
    // Model yang tidak menerima pengaturan reasoning: ulangi tanpa parameter itu.
    if (!r.res.ok && r.res.status === 400 && /reason/i.test(JSON.stringify(r.body?.error || ''))) r = await call(limit, null);
    // Jawaban kosong/terpotong karena batas token: coba sekali lagi dengan batas lebih besar.
    if (r.res.ok && !r.body.error && r.finish === 'length' && r.text.length < 200) r = await call(limit * 2, { effort: 'low', exclude: true });
    if (r.res.ok && r.finish === 'length' && r.text) r.text += '\n\n_(Jawaban terpotong karena terlalu panjang. Persempit pertanyaan bila perlu.)_';
    if (r.res.ok && !r.text && !r.body.error) { console.error('[ai] openrouter jawaban kosong', r.finish, JSON.stringify(r.body.usage || {})); r.body.error = { message: 'empty' }; }
    return r;
  }
  const res = await fetch(`${config.ai.baseUrl}/v1/messages`, {
    method: 'POST',
    headers: { 'x-api-key': config.ai.apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: config.ai.model, max_tokens: maxTokens, system, messages }),
    signal: AbortSignal.timeout(90000)
  });
  const body = await res.json().catch(() => ({}));
  const text = (body.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
  return { res, body, text, inTok: body.usage?.input_tokens || 0, outTok: body.usage?.output_tokens || 0 };
}

async function callClaude(me, feature, { system, messages, maxTokens = 1200 }) {
  if (!aiEnabled()) throw new AiError(503, 'AI_DISABLED', 'Fitur AI belum diaktifkan. Isi ANTHROPIC_API_KEY atau OPENROUTER_API_KEY di file .env server.');
  await checkQuota(me);
  let r;
  try { r = await requestAi({ system, messages, maxTokens }); }
  catch (e) {
    await logUsage(me, feature, 0, 0, false);
    throw new AiError(502, 'AI_UNREACHABLE', 'Layanan AI tidak dapat dihubungi. Coba lagi sebentar lagi.');
  }
  const { res, body } = r;
  if (!res.ok || body.error) {
    await logUsage(me, feature, 0, 0, false);
    console.error('[ai] error', config.ai.provider, res.status, body?.error?.type || body?.error?.code, body?.error?.message);
    const msg = body?.error?.message === 'empty' ? 'AI tidak mengembalikan jawaban. Coba sekali lagi.'
      : res.status === 401 ? 'Kunci API AI tidak valid. Periksa API key di file .env.'
      : res.status === 402 ? 'Saldo/kredit akun AI habis. Isi ulang saldo di penyedia AI.'
      : res.status === 429 ? 'Layanan AI sedang sibuk / batas kuota akun tercapai. Coba lagi nanti.'
      : 'Layanan AI mengembalikan galat. Coba lagi.';
    throw new AiError(502, 'AI_ERROR', msg);
  }
  await logUsage(me, feature, r.inTok, r.outTok, true);
  return r.text;
}
async function logUsage(me, feature, i, o, ok) {
  try { await query('INSERT INTO hdjunior.ai_usage(user_id,feature,input_tokens,output_tokens,ok) VALUES ($1,$2,$3,$4,$5)', [me.id, feature, i, o, ok]); } catch (e) { console.error('[ai] log usage', e.message); }
}

const clip = (s, n) => String(s ?? '').slice(0, n);

// ---------- Ringkasan data untuk Asisten (diambil langsung dari database) ----------
async function buildContext() {
  const rows = (await query(`SELECT collection, id, data FROM hdjunior.records WHERE deleted_at IS NULL AND collection IN ('config','tutor','kelas','siswa','presensi','nilai','pendaftar','payments','expenses')`)).rows;
  const by = {}; rows.forEach(r => (by[r.collection] ||= []).push(r));
  const cfg = Object.fromEntries((by.config || []).map(r => [r.id, r.data]));
  const tutorName = Object.fromEntries((by.tutor || []).map(r => [r.id, r.data.nama]));
  const kelas = Object.fromEntries((by.kelas || []).map(r => [r.id, r.data]));
  const now = new Date(Date.now() + 7 * 3600e3); // WIB
  const ym = d => d.toISOString().slice(0, 7);
  const months = [0, 1, 2].map(i => { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)); return ym(d); });
  const pays = (by.payments || []).map(r => r.data);
  const att = {}; (by.presensi || []).forEach(p => Object.entries(p.data.records || {}).forEach(([sid, v]) => { (att[sid] ||= { t: 0, h: 0 }); att[sid].t++; if (v === 'H') att[sid].h++; }));
  const lastNilai = {}; (by.nilai || []).forEach(n => { lastNilai[n.data.siswaId] = n.data; });
  const siswa = (by.siswa || []).map(r => {
    const s = r.data, k = kelas[s.kelasId];
    const spp = Object.fromEntries(months.map(m => [m, pays.filter(p => p.type === 'SPP' && p.studentId === r.id && p.month === m).reduce((a, p) => a + Number(p.amount || 0), 0)]));
    const n = lastNilai[r.id];
    return { nama: s.nama, nis: s.nis, status: s.status, level: s.level, kelas: k?.nama || null, tutor: tutorName[k?.tutorId] || null, sppPerBulan: Number(s.spp || 0), diskonPerBulan: Number(s.diskon || 0), mulaiSpp: s.mulaiSpp || null, berhentiSpp: s.berhentiSpp || null, sppDibayar: spp,
      kehadiranPersen: att[r.id] ? Math.round(att[r.id].h / att[r.id].t * 100) : null, nilaiTerakhir: n ? { periode: n.periode, rata: Math.round((n.speaking + n.listening + n.reading + n.writing + n.grammar + n.vocab) / 6) } : null };
  });
  // Angka keuangan resmi dihitung mesin keuangan server (sama dengan menu Profit Sharing).
  const { core, state } = await loadFinance();
  const keuangan = months.map(m => { const x = monthlySummary(core, state, m); delete x.perSiswa; return x; });
  return {
    lembaga: cfg.settings?.nama, hariIni: now.toISOString().slice(0, 10), pengaturanKeuangan: cfg.finSettings,
    kelas: Object.values(kelas).map(k => ({ nama: k.nama, level: k.level, tutor: tutorName[k.tutorId] || null, hari: k.hari, jam: k.jam })),
    tutor: (by.tutor || []).map(r => ({ nama: r.data.nama, jenis: r.data.jenis, feePerSiswa: r.data.feeSiswa, status: r.data.status })),
    siswa, keuanganResmi3Bulan: keuangan,
    pendaftar: (by.pendaftar || []).map(r => ({ nama: r.data.nama, program: r.data.level, status: r.data.status, sumber: r.data.sumber, tanggal: r.data.tanggal }))
  };
}

export async function assistant(me, { question, history = [] }, ip) {
  question = clip(question, 2000).trim();
  if (!question) throw new AiError(400, 'INVALID', 'Pertanyaan kosong.');
  const ctx = await buildContext();
  // Admin akademik tidak menerima angka keuangan lembaga.
  if (!can(me, 'finance')) { delete ctx.keuanganResmi3Bulan; delete ctx.pengaturanKeuangan; ctx.tutor.forEach(t => delete t.feePerSiswa); }
  const hist = (Array.isArray(history) ? history : []).slice(-6).filter(m => ['user', 'assistant'].includes(m?.role)).map(m => ({ role: m.role, content: clip(m.content, 4000) }));
  if (hist.length && hist[0].role !== 'user') hist.shift();
  const system = `${SYSTEM_BASE}
Anda membantu manajemen HD Junior menjawab pertanyaan tentang data lembaga. Catatan:
- "sppDibayar" = total SPP yang sudah dibayar untuk bulan tagihan tersebut; siswa Aktif yang dibayarnya < sppPerBulan berarti belum lunas (kecuali bulan sebelum mulaiSpp / sejak berhentiSpp).
- "keuanganResmi3Bulan" adalah angka resmi dari mesin keuangan aplikasi (waterfall, profit, kas, hak founder, jumlah aman dibayar). Gunakan angka ini apa adanya.
- Jawab langsung, pakai daftar bila berisi banyak nama. Akhiri dengan saran tindakan singkat bila relevan.

DATA LEMBAGA (JSON):
${JSON.stringify(ctx)}`;
  const answer = await callClaude(me, 'assistant', { system, messages: [...hist, { role: 'user', content: question }], maxTokens: 1500 });
  await audit(me, 'ai_assistant', { detail: { q: question.slice(0, 200) }, ip });
  return answer;
}

export async function raporNote(me, { nama, periode, level, nilai, kehadiran, catatan }) {
  const asp = ['speaking', 'listening', 'reading', 'writing', 'grammar', 'vocab'];
  if (!nilai || asp.some(k => typeof nilai[k] !== 'number')) throw new AiError(400, 'INVALID', 'Nilai 6 aspek wajib diisi.');
  const prompt = `Tulis catatan tutor untuk rapor anak usia dini (Kelas BIMBA).
Siswa: ${clip(nama, 80)} | Level: ${clip(level, 60)} | Periode: ${clip(periode, 40)}
Nilai (0-100): Speaking ${nilai.speaking}, Listening ${nilai.listening}, Reading ${nilai.reading}, Writing ${nilai.writing}, Grammar ${nilai.grammar}, Vocabulary ${nilai.vocab}
Kehadiran: ${kehadiran ?? 'tidak ada data'}${catatan ? `\nCatatan awal tutor: ${clip(catatan, 500)}` : ''}

Aturan: 3–4 kalimat Bahasa Indonesia untuk dibaca orang tua; sebut 1–2 kekuatan dan 1 aspek yang perlu ditingkatkan beserta saran latihan konkret di rumah; nada hangat dan memotivasi; tanpa salam pembuka, tanpa tanda kutip, tanpa judul.`;
  return callClaude(me, 'rapor', { system: SYSTEM_BASE, messages: [{ role: 'user', content: prompt }], maxTokens: 400 });
}

const DRAFT_KINDS = {
  wa_spp: 'Pesan WhatsApp pengingat pembayaran SPP ke orang tua. Sopan, singkat (maks 5 kalimat), boleh 1 emoji, sertakan nama siswa, bulan, dan nominal bila ada. Awali "Assalamualaikum".',
  pengumuman: 'Pengumuman lembaga untuk siswa/orang tua. Berikan baris pertama berupa JUDUL singkat (tanpa kata "Judul:"), lalu baris kosong, lalu isi pengumuman 3–6 kalimat yang jelas.',
  psb_followup: 'Pesan WhatsApp follow-up calon siswa yang baru mendaftar, menawarkan trial class gratis dan menanyakan waktu yang nyaman. Ramah, maks 5 kalimat, awali "Assalamualaikum".',
  wa_kelas: 'Pesan WhatsApp informasi kelas (perubahan jadwal / kelas pengganti / libur) untuk orang tua. Jelas, maks 5 kalimat.',
  bebas: 'Tulisan sesuai permintaan pengguna.'
};
export async function draft(me, { kind, instruksi, konteks }) {
  if (!DRAFT_KINDS[kind]) throw new AiError(400, 'INVALID', 'Jenis draf tidak dikenal.');
  const prompt = `Tugas: ${DRAFT_KINDS[kind]}
${konteks ? `Konteks: ${clip(JSON.stringify(konteks), 1500)}\n` : ''}${instruksi ? `Instruksi tambahan: ${clip(instruksi, 800)}\n` : ''}Atas nama lembaga HD Junior. Tulis hanya teks pesannya saja.`;
  return callClaude(me, 'draft_' + kind, { system: SYSTEM_BASE, messages: [{ role: 'user', content: prompt }], maxTokens: 600 });
}

export async function financeAnalysis(me, { bulan }) {
  if (!/^\d{4}-\d{2}$/.test(bulan || '')) throw new AiError(400, 'INVALID', 'Bulan tidak valid.');
  const { core, state } = await loadFinance();
  const ringkasan = monthlySummary(core, state, bulan);
  ringkasan.siswaBelumLunasNama = ringkasan.perSiswa.filter(x => !x.lunas).map(x => x.nama).slice(0, 40); delete ringkasan.perSiswa;
  const prev = monthlySummary(core, state, core.previousMonthKey(bulan)); delete prev.perSiswa;
  ringkasan.bulanSebelumnya = { pendapatan: prev.pendapatan, profit: prev.profit, piutang: prev.piutang };
  const prompt = `Analisis laporan keuangan HD Junior periode ${clip(bulan, 20)}. Angka di bawah dihitung oleh aplikasi (waterfall: Teaching Fee → Operasional → Growth → Management Fee → Profit Sharing; profit sharing dibayar mulai tanggal 28; Profit Sharing tidak boleh memakai Dana Operasional).

DATA (JSON): ${clip(JSON.stringify(ringkasan), 12000)}

Buat analisis singkat dengan bagian:
1. Ringkasan kondisi (2–3 kalimat)
2. Hal yang perlu diperhatikan (poin-poin: tunggakan/collection rate, kecukupan kas untuk Teaching Fee, pengeluaran di atas target, profit tertahan)
3. Rekomendasi tindakan minggu ini (3 poin konkret)
Gunakan angka dari data. Jangan mengulang semua angka.`;
  return callClaude(me, 'finance', { system: SYSTEM_BASE, messages: [{ role: 'user', content: prompt }], maxTokens: 1200 });
}

export async function aiStatus(me) {
  const used = me ? (await query(`SELECT count(*)::int AS n FROM hdjunior.ai_usage WHERE user_id=$1 AND at > now() - interval '1 day'`, [me.id])).rows[0].n : 0;
  return { enabled: aiEnabled(), model: config.ai.model, dailyLimit: config.ai.dailyLimit, usedToday: used };
}
