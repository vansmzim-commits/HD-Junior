// Jejak audit (append-only). Role aplikasi di database hanya punya hak INSERT/SELECT.
import { query } from './db.js';

export async function audit(me, action, { collection = null, recordId = null, detail = null, ip = null, client = null } = {}) {
  const q = client ? client.query.bind(client) : query;
  try {
    await q(`INSERT INTO hdjunior.audit_log(actor_kind,actor_id,actor_label,action,collection,record_id,detail,ip) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [me?.kind || null, me?.id || null, me?.label || null, action, collection, recordId, detail, ip]);
  } catch (e) {
    if (client) throw e; // di dalam transaksi: gagal audit = batalkan perubahan
    console.error('[audit] gagal mencatat:', e.message);
  }
}
