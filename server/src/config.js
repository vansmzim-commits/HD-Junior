// Konfigurasi dari environment variable (lihat .env.example).
const env = process.env;
const num = (v, d) => (v === undefined || v === '' ? d : Number(v));
const bool = (v, d) => (v === undefined || v === '' ? d : /^(1|true|yes|ya)$/i.test(v));

export const config = {
  port: num(env.PORT, 3300),
  host: env.HOST || '127.0.0.1',
  publicUrl: (env.PUBLIC_URL || 'http://localhost:3300').replace(/\/$/, ''),
  databaseUrl: env.DATABASE_URL || '',
  migrationDatabaseUrl: env.MIGRATION_DATABASE_URL || '',
  dbDriver: env.DB_DRIVER || 'auto',
  dbPoolMax: num(env.DB_POOL_MAX, 10),
  // Cookie Secure wajib di produksi (HTTPS). Hanya boleh false untuk uji lokal http.
  cookieSecure: bool(env.COOKIE_SECURE, true),
  trustProxy: bool(env.TRUST_PROXY, true),
  setupToken: env.SETUP_TOKEN || '',
  // Verifikasi dua langkah via email untuk pimpinan/akademik/keuangan (aktif bila email dikonfigurasi).
  require2fa: bool(env.REQUIRE_2FA, true),
  uploadDir: env.UPLOAD_DIR || '/data/uploads',
  wa: { provider: env.WA_PROVIDER || '', token: env.WA_TOKEN || '', baseUrl: env.WA_BASE_URL || 'https://api.fonnte.com' },
  scheduler: bool(env.SCHEDULER, true),
  integration: { webhookUrl: env.N8N_WEBHOOK_URL || '', webhookSecret: env.N8N_WEBHOOK_SECRET || '' },
  sessionDaysStaff: num(env.SESSION_DAYS_STAFF, 7),
  sessionDaysStudent: num(env.SESSION_DAYS_STUDENT, 30),
  smtp: {
    host: env.SMTP_HOST || '',
    port: num(env.SMTP_PORT, 465),
    user: env.SMTP_USER || '',
    pass: env.SMTP_PASS || '',
    from: env.SMTP_FROM || env.SMTP_USER || '',
    fromName: env.SMTP_FROM_NAME || 'HD Star English Course'
  },
  ai: {
    // Penyedia: Anthropic langsung (ANTHROPIC_API_KEY) atau OpenRouter (OPENROUTER_API_KEY).
    provider: env.ANTHROPIC_API_KEY ? 'anthropic' : (env.OPENROUTER_API_KEY ? 'openrouter' : ''),
    apiKey: env.ANTHROPIC_API_KEY || env.OPENROUTER_API_KEY || '',
    model: env.ANTHROPIC_API_KEY ? (env.AI_MODEL || 'claude-sonnet-5-5') : (env.OPENROUTER_MODEL || 'anthropic/claude-sonnet-5'),
    openrouterUrl: env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
    publicUrl: env.PUBLIC_URL || '',
    dailyLimit: num(env.AI_DAILY_LIMIT, 60),
    baseUrl: env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com'
  },
  maxBodyBytes: num(env.MAX_BODY_BYTES, 8 * 1024 * 1024)
};

export function assertConfig() {
  const errs = [];
  if (!config.databaseUrl) errs.push('DATABASE_URL wajib diisi.');
  if (errs.length) throw new Error('Konfigurasi tidak lengkap:\n- ' + errs.join('\n- '));
}
export const emailEnabled = () => !!(config.smtp.host && config.smtp.user && config.smtp.pass);
export const aiEnabled = () => !!config.ai.apiKey;
