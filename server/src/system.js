// Monitoring: catat galat server & browser, status sistem (backup, versi), halaman kesehatan.
import { query } from './db.js';
import { config, emailEnabled, aiEnabled } from './config.js';
import { waEnabled } from './notify.js';
import { RateLimiter } from './security.js';

const errLimiter = new RateLimiter({ max: 30, windowMs: 10 * 60 * 1000 });

export async function logError(source, message, { detail = '', path = '', user = '' } = {}) {
  const key = source + ':' + String(message).slice(0, 80);
  if (!errLimiter.check(key).ok) return; errLimiter.hit(key);
  try {
    await query('INSERT INTO hdjunior.system_errors(source,message,detail,path,user_label) VALUES ($1,$2,$3,$4,$5)',
      [source, String(message).slice(0, 500), String(detail || '').slice(0, 4000), String(path || '').slice(0, 300), String(user || '').slice(0, 200)]);
  } catch (e) { console.error('[system] gagal mencatat galat:', e.message); }
}

export async function setStatus(key, value) {
  await query(`INSERT INTO hdjunior.system_status(key,value,updated_at) VALUES ($1,$2,now()) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()`, [key, value]);
}

export async function systemReport(version) {
  const q = async (sql, p = []) => (await query(sql, p)).rows;
  const [db] = await q(`SELECT pg_database_size(current_database())::bigint AS size, now() AS now`);
  const counts = await q(`SELECT collection, count(*)::int AS n FROM hdjunior.records WHERE deleted_at IS NULL GROUP BY collection ORDER BY collection`);
  const [sessions] = await q(`SELECT count(*)::int AS n FROM hdjunior.sessions WHERE revoked_at IS NULL AND expires_at > now()`);
  const errors = await q(`SELECT id, at, source, message, path, user_label FROM hdjunior.system_errors WHERE resolved_at IS NULL ORDER BY id DESC LIMIT 50`);
  const notif = await q(`SELECT channel, status, count(*)::int AS n FROM hdjunior.notifications WHERE created_at > now() - interval '7 days' GROUP BY channel, status`);
  const ai = await q(`SELECT u.email, count(*)::int AS n, sum(a.input_tokens)::int AS input, sum(a.output_tokens)::int AS output FROM hdjunior.ai_usage a LEFT JOIN hdjunior.users u ON u.id=a.user_id WHERE a.at > now() - interval '30 days' GROUP BY u.email ORDER BY n DESC`);
  const status = Object.fromEntries((await q(`SELECT key, value, updated_at FROM hdjunior.system_status`)).map(r => [r.key, { ...r.value, at: r.updated_at }]));
  const [failedLogins] = await q(`SELECT count(*)::int AS n FROM hdjunior.audit_log WHERE action='login_failed' AND at > now() - interval '24 hours'`);
  return {
    version, time: db.now, dbSizeBytes: Number(db.size), counts, activeSessions: sessions.n, errors, notifications: notif, aiUsage30d: ai,
    backup: status.backup || null, failedLogins24h: failedLogins.n,
    features: { email: emailEnabled(), ai: aiEnabled(), aiModel: config.ai.model, wa: waEnabled(), waProvider: config.wa.provider || null, twoFactor: config.require2fa && emailEnabled(), scheduler: config.scheduler }
  };
}
