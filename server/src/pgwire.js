// Driver PostgreSQL minimal tanpa dependensi (protokol wire v3).
// Dipakai saat paket `pg` tidak terpasang (mis. pengujian lokal) atau DB_DRIVER=builtin.
// Mendukung: autentikasi SCRAM-SHA-256 / MD5 / cleartext, TLS opsional,
// extended query dengan parameter ($1, $2, …), pool koneksi, transaksi.
// Tipe hasil disamakan dengan default `pg`: int2/int4/float → number, int8/numeric → string,
// bool → boolean, json/jsonb → objek, timestamp/timestamptz → Date, date → string.
import net from 'node:net';
import tls from 'node:tls';
import crypto from 'node:crypto';

const PARSERS = {
  16: v => v === 't',                      // bool
  20: v => v,                              // int8 (string, seperti pg)
  21: v => parseInt(v, 10), 23: v => parseInt(v, 10), 26: v => parseInt(v, 10),
  700: v => parseFloat(v), 701: v => parseFloat(v),
  1700: v => v,                            // numeric (string)
  114: v => JSON.parse(v), 3802: v => JSON.parse(v),
  1114: v => new Date(v.replace(' ', 'T') + 'Z'),
  1184: v => new Date(v.replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00')),
  1082: v => v,
  1009: v => parseTextArray(v), 1007: v => parseTextArray(v).map(Number), 1016: v => parseTextArray(v)
};
function parseTextArray(v) {
  if (v === '{}') return [];
  const out = []; let i = 1, cur = '', q = false;
  for (; i < v.length - 1; i++) {
    const c = v[i];
    if (q) { if (c === '\\') { cur += v[++i]; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',') { out.push(cur === 'NULL' ? null : cur); cur = ''; }
    else cur += c;
  }
  out.push(cur === 'NULL' ? null : cur);
  return out;
}

export class PgError extends Error {
  constructor(fields) {
    super(fields.M || 'PostgreSQL error');
    this.code = fields.C; this.detail = fields.D; this.severity = fields.S;
    this.constraint = fields.n; this.table = fields.t; this.column = fields.c;
  }
}

function serializeParam(v) {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return v.toISOString();
  if (Buffer.isBuffer(v)) return '\\x' + v.toString('hex');
  if (Array.isArray(v)) return '{' + v.map(x => x === null ? 'NULL' : '"' + String(x).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"').join(',') + '}';
  if (typeof v === 'object') return JSON.stringify(v);
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  return String(v);
}

class Connection {
  constructor(cfg) { this.cfg = cfg; this.buf = Buffer.alloc(0); this.waiters = []; this.queue = Promise.resolve(); this.dead = false; }

  async connect() {
    const { host, port } = this.cfg;
    this.sock = net.connect({ host, port });
    await new Promise((res, rej) => { this.sock.once('connect', res); this.sock.once('error', rej); });
    if (this.cfg.ssl) {
      const req = Buffer.alloc(8); req.writeInt32BE(8, 0); req.writeInt32BE(80877103, 4);
      this.sock.write(req);
      const ans = await new Promise(r => this.sock.once('data', r));
      if (ans[0] !== 0x53) throw new Error('Server PostgreSQL tidak mendukung TLS');
      this.sock = tls.connect({ socket: this.sock, servername: host, rejectUnauthorized: this.cfg.ssl !== 'no-verify' });
      await new Promise((res, rej) => { this.sock.once('secureConnect', res); this.sock.once('error', rej); });
    }
    this.sock.on('data', d => this.onData(d));
    this.sock.on('error', e => this.fail(e));
    this.sock.on('close', () => this.fail(new Error('Koneksi database tertutup')));
    const params = { user: this.cfg.user, database: this.cfg.database, client_encoding: 'UTF8', DateStyle: 'ISO', TimeZone: 'UTC', application_name: 'hdjunior' };
    let body = Buffer.alloc(4); body.writeInt32BE(196608, 0);
    for (const [k, v] of Object.entries(params)) body = Buffer.concat([body, cstr(k), cstr(v)]);
    body = Buffer.concat([body, Buffer.from([0])]);
    const len = Buffer.alloc(4); len.writeInt32BE(body.length + 4, 0);
    this.sock.write(Buffer.concat([len, body]));
    await this.authenticate();
  }

  fail(err) {
    if (this.dead) return; this.dead = true;
    const w = this.waiters; this.waiters = [];
    w.forEach(x => x.reject(err));
  }

  onData(d) {
    this.buf = Buffer.concat([this.buf, d]);
    while (this.buf.length >= 5) {
      const len = this.buf.readInt32BE(1);
      if (this.buf.length < len + 1) break;
      const msg = { type: String.fromCharCode(this.buf[0]), body: this.buf.subarray(5, len + 1) };
      this.buf = this.buf.subarray(len + 1);
      if (msg.type === 'N' || msg.type === 'S' || msg.type === 'A') continue; // notice, parameter status, notification
      const w = this.waiters.shift();
      if (w) w.resolve(msg); else this.pending = (this.pending || []).concat(msg);
    }
  }

  next() {
    if (this.pending && this.pending.length) return Promise.resolve(this.pending.shift());
    if (this.dead) return Promise.reject(new Error('Koneksi database tertutup'));
    return new Promise((resolve, reject) => this.waiters.push({ resolve, reject }));
  }

  send(type, body = Buffer.alloc(0)) {
    const h = Buffer.alloc(5); h.write(type, 0); h.writeInt32BE(body.length + 4, 1);
    this.sock.write(Buffer.concat([h, body]));
  }

  async authenticate() {
    let scram;
    for (;;) {
      const m = await this.next();
      if (m.type === 'E') throw new PgError(parseFields(m.body));
      if (m.type === 'R') {
        const code = m.body.readInt32BE(0);
        if (code === 0) continue;
        if (code === 3) { this.send('p', cstr(this.cfg.password || '')); continue; }
        if (code === 5) {
          const salt = m.body.subarray(4, 8);
          const inner = md5(String(this.cfg.password || '') + this.cfg.user);
          this.send('p', cstr('md5' + md5(Buffer.concat([Buffer.from(inner), salt]))));
          continue;
        }
        if (code === 10) {
          const nonce = crypto.randomBytes(18).toString('base64');
          scram = { nonce, first: `n=*,r=${nonce}` };
          const mech = cstr('SCRAM-SHA-256');
          const data = Buffer.from('n,,' + scram.first);
          const l = Buffer.alloc(4); l.writeInt32BE(data.length, 0);
          this.send('p', Buffer.concat([mech, l, data]));
          continue;
        }
        if (code === 11) {
          const s = m.body.subarray(4).toString();
          const a = Object.fromEntries(s.split(',').map(x => [x[0], x.slice(2)]));
          if (!a.r.startsWith(scram.nonce)) throw new Error('SCRAM nonce tidak cocok');
          const salted = crypto.pbkdf2Sync(String(this.cfg.password || '').normalize('NFKC'), Buffer.from(a.s, 'base64'), parseInt(a.i, 10), 32, 'sha256');
          const clientKey = hmac(salted, 'Client Key');
          const storedKey = crypto.createHash('sha256').update(clientKey).digest();
          const finalNoProof = `c=biws,r=${a.r}`;
          const authMsg = `${scram.first},${s},${finalNoProof}`;
          const sig = hmac(storedKey, authMsg);
          const proof = Buffer.from(clientKey.map((b, i) => b ^ sig[i])).toString('base64');
          scram.serverSig = hmac(hmac(salted, 'Server Key'), authMsg).toString('base64');
          this.send('p', Buffer.from(`${finalNoProof},p=${proof}`));
          continue;
        }
        if (code === 12) {
          const v = m.body.subarray(4).toString();
          if (v !== 'v=' + scram.serverSig) throw new Error('Tanda tangan server SCRAM tidak valid');
          continue;
        }
        throw new Error('Metode autentikasi PostgreSQL tidak didukung: ' + code);
      }
      if (m.type === 'K') continue;
      if (m.type === 'Z') return;
    }
  }

  query(text, values = []) {
    const run = () => this._query(text, values);
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => {});
    return p;
  }

  async _query(text, values) {
    const params = values.map(serializeParam);
    // Parse (unnamed) + Bind + Describe portal + Execute + Sync
    const parse = Buffer.concat([cstr(''), cstr(text), int16(0)]);
    const parts = [cstr(''), cstr(''), int16(0), int16(params.length)];
    for (const p of params) {
      if (p === null) parts.push(int32(-1));
      else { const b = Buffer.from(p, 'utf8'); parts.push(int32(b.length), b); }
    }
    parts.push(int16(0));
    const out = [];
    const msg = (t, b) => { const h = Buffer.alloc(5); h.write(t, 0); h.writeInt32BE(b.length + 4, 1); out.push(h, b); };
    msg('P', parse); msg('B', Buffer.concat(parts)); msg('D', Buffer.concat([Buffer.from('P'), cstr('')])); msg('E', Buffer.concat([cstr(''), int32(0)])); msg('S', Buffer.alloc(0));
    this.sock.write(Buffer.concat(out));
    let fields = null, rows = [], rowCount = null, command = '', error = null;
    for (;;) {
      const m = await this.next();
      switch (m.type) {
        case 'T': fields = parseRowDescription(m.body); break;
        case 'D': rows.push(parseDataRow(m.body, fields)); break;
        case 'C': { const tag = m.body.toString('utf8', 0, m.body.length - 1); const sp = tag.split(' '); command = sp[0]; const n = parseInt(sp[sp.length - 1], 10); rowCount = Number.isNaN(n) ? null : n; break; }
        case 'E': error = new PgError(parseFields(m.body)); break;
        case 'Z': if (error) throw error; return { rows, rowCount: rowCount ?? rows.length, command, fields: fields || [] };
        default: break; // '1','2','n','I','s'
      }
    }
  }

  end() { try { this.send('X'); this.sock.end(); } catch { /* abaikan */ } this.dead = true; }
}

function parseFields(body) {
  const f = {}; let i = 0;
  while (i < body.length && body[i] !== 0) { const k = String.fromCharCode(body[i]); const e = body.indexOf(0, i + 1); f[k] = body.toString('utf8', i + 1, e); i = e + 1; }
  return f;
}
function parseRowDescription(b) {
  const n = b.readInt16BE(0); let i = 2; const fs = [];
  for (let k = 0; k < n; k++) { const e = b.indexOf(0, i); const name = b.toString('utf8', i, e); i = e + 1; const oid = b.readInt32BE(i + 6); i += 18; fs.push({ name, dataTypeID: oid }); }
  return fs;
}
function parseDataRow(b, fields) {
  const n = b.readInt16BE(0); let i = 2; const row = {};
  for (let k = 0; k < n; k++) {
    const len = b.readInt32BE(i); i += 4; const f = fields[k];
    if (len === -1) { row[f.name] = null; continue; }
    const v = b.toString('utf8', i, i + len); i += len;
    const p = PARSERS[f.dataTypeID]; row[f.name] = p ? p(v) : v;
  }
  return row;
}
const cstr = s => Buffer.concat([Buffer.from(String(s), 'utf8'), Buffer.from([0])]);
const int16 = n => { const b = Buffer.alloc(2); b.writeInt16BE(n, 0); return b; };
const int32 = n => { const b = Buffer.alloc(4); b.writeInt32BE(n, 0); return b; };
const md5 = s => crypto.createHash('md5').update(s).digest('hex');
const hmac = (k, s) => crypto.createHmac('sha256', k).update(s).digest();

export function parseUrl(url) {
  const u = new URL(url);
  const ssl = u.searchParams.get('sslmode');
  return {
    host: u.hostname, port: Number(u.port || 5432), user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password), database: decodeURIComponent(u.pathname.slice(1)),
    ssl: ssl === 'require' || ssl === 'verify-full' ? (ssl === 'require' ? 'no-verify' : true) : false
  };
}

// Pool sederhana: koneksi dipinjam per query / transaksi, koneksi rusak dibuang.
export class Pool {
  constructor({ connectionString, max = 10 }) { this.cfg = parseUrl(connectionString); this.max = max; this.idle = []; this.count = 0; this.wait = []; }
  async acquire() {
    while (this.idle.length) { const c = this.idle.pop(); if (!c.dead) return c; this.count--; }
    if (this.count < this.max) {
      this.count++;
      const c = new Connection(this.cfg);
      try { await c.connect(); } catch (e) { this.count--; c.end(); throw e; }
      return c;
    }
    return new Promise(r => this.wait.push(r));
  }
  release(c, destroy = false) {
    if (destroy || c.dead) { this.count--; c.end(); const w = this.wait.shift(); if (w) this.acquire().then(w); return; }
    const w = this.wait.shift(); if (w) w(c); else this.idle.push(c);
  }
  async query(text, values) {
    const c = await this.acquire();
    try { const r = await c.query(text, values); this.release(c); return r; }
    catch (e) { this.release(c, !(e instanceof PgError)); throw e; }
  }
  async connect() {
    const c = await this.acquire();
    let released = false;
    return { query: (t, v) => c.query(t, v), release: (err) => { if (!released) { released = true; this.release(c, !!err); } } };
  }
  async end() { this.idle.forEach(c => c.end()); this.idle = []; }
}
