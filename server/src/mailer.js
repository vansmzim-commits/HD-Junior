// Pengirim email SMTP minimal (tanpa dependensi) — cocok untuk Gmail:
//   SMTP_HOST=smtp.gmail.com  SMTP_PORT=465  SMTP_USER=akun@gmail.com  SMTP_PASS=<App Password 16 huruf>
// Port 465 = TLS langsung; port 587 = STARTTLS. Sertifikat server selalu diverifikasi.
import net from 'node:net';
import tls from 'node:tls';
import crypto from 'node:crypto';
import os from 'node:os';
import { config, emailEnabled } from './config.js';

function b64(s) { return Buffer.from(s, 'utf8').toString('base64'); }
function encodeHeader(s) { return /^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`; }
function wrap76(s) { return s.replace(/.{1,76}/g, '$&\r\n'); }

class SmtpSession {
  constructor(sock) { this.sock = sock; this.buf = ''; this.waiters = []; this.attach(sock); }
  attach(sock) {
    this.sock = sock;
    sock.setEncoding('utf8');
    sock.on('data', d => { this.buf += d; this.flush(); });
    sock.on('error', e => this.waiters.splice(0).forEach(w => w.reject(e)));
  }
  flush() {
    for (;;) {
      // Balasan lengkap: baris terakhir berbentuk "NNN teks\r\n"
      const m = this.buf.match(/^((?:\d{3}-[^\r\n]*\r\n)*\d{3} [^\r\n]*\r\n)/);
      if (!m || !this.waiters.length) return;
      this.buf = this.buf.slice(m[1].length);
      const lines = m[1].split('\r\n').filter(Boolean);
      const code = parseInt(lines[lines.length - 1].slice(0, 3), 10);
      this.waiters.shift().resolve({ code, text: m[1] });
    }
  }
  read() { return new Promise((resolve, reject) => { this.waiters.push({ resolve, reject }); this.flush(); }); }
  async cmd(line, expect) {
    this.sock.write(line + '\r\n');
    const r = await this.read();
    if (expect && !expect.includes(r.code)) throw new Error(`SMTP ${line.split(' ')[0]} gagal: ${r.text.trim()}`);
    return r;
  }
}

function connect(host, port, secure) {
  return new Promise((resolve, reject) => {
    const opts = { host, port, servername: host, timeout: 20000 };
    const s = secure ? tls.connect(opts, () => resolve(s)) : net.connect(opts, () => resolve(s));
    s.once('error', reject);
    s.setTimeout(20000, () => { s.destroy(new Error('SMTP timeout')); });
  });
}

export async function sendMail({ to, subject, text, html }) {
  if (!emailEnabled()) throw Object.assign(new Error('Email belum dikonfigurasi di server (SMTP).'), { code: 'EMAIL_DISABLED' });
  const { host, port, user, pass, from, fromName } = config.smtp;
  const implicitTls = port === 465;
  const sock = await connect(host, port, implicitTls);
  const s = new SmtpSession(sock);
  const ehloName = os.hostname().replace(/[^A-Za-z0-9.-]/g, '') || 'hdjunior.local';
  try {
    let r = await s.read(); if (r.code !== 220) throw new Error('SMTP greeting: ' + r.text);
    r = await s.cmd(`EHLO ${ehloName}`, [250]);
    // Tanpa TLS hanya diizinkan ke relay lokal di mesin yang sama (mis. uji / postfix lokal).
    const localRelay = ['127.0.0.1', 'localhost', '::1'].includes(host);
    if (!implicitTls && !(localRelay && !/STARTTLS/i.test(r.text))) {
      if (!/STARTTLS/i.test(r.text)) throw new Error('Server SMTP tidak mendukung STARTTLS');
      await s.cmd('STARTTLS', [220]);
      const secured = await new Promise((resolve, reject) => {
        const t = tls.connect({ socket: sock, servername: host }, () => resolve(t));
        t.once('error', reject);
      });
      sock.removeAllListeners('data');
      s.buf = ''; s.attach(secured);
      await s.cmd(`EHLO ${ehloName}`, [250]);
    }
    await s.cmd('AUTH LOGIN', [334]);
    await s.cmd(b64(user), [334]);
    await s.cmd(b64(pass), [235]);
    await s.cmd(`MAIL FROM:<${from}>`, [250]);
    const rcpts = (Array.isArray(to) ? to : [to]);
    for (const rc of rcpts) await s.cmd(`RCPT TO:<${rc}>`, [250, 251]);
    await s.cmd('DATA', [354]);
    const boundary = 'hd_' + crypto.randomBytes(12).toString('hex');
    const headers = [
      `From: ${encodeHeader(fromName)} <${from}>`,
      `To: ${rcpts.join(', ')}`,
      `Subject: ${encodeHeader(subject)}`,
      `Date: ${new Date().toUTCString()}`,
      `Message-ID: <${crypto.randomUUID()}@${from.split('@')[1] || 'hdjunior'}>`,
      'MIME-Version: 1.0',
      `Content-Type: multipart/alternative; boundary="${boundary}"`
    ];
    const body = [
      `--${boundary}`, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', wrap76(b64(text || '')),
      `--${boundary}`, 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', wrap76(b64(html || `<pre>${(text || '').replace(/[<&>]/g, c => ({ '<': '&lt;', '&': '&amp;', '>': '&gt;' }[c]))}</pre>`)),
      `--${boundary}--`, ''
    ];
    const msg = headers.join('\r\n') + '\r\n\r\n' + body.join('\r\n');
    await s.cmd(msg.replace(/^\./gm, '..') + '\r\n.', [250]);
    await s.cmd('QUIT').catch(() => {});
  } finally { s.sock.end(); }
}

// Template email sederhana bermerek HD Junior.
export function brandedEmail({ title, intro, buttonText, buttonUrl, outro }) {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const html = `<!doctype html><html><body style="margin:0;background:#F2F6FA;font-family:Arial,Helvetica,sans-serif;color:#1B2733">
  <div style="max-width:520px;margin:24px auto;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #DCE6EF">
    <div style="background:#0B2545;color:#fff;padding:18px 24px;font-size:18px;font-weight:bold">★ ${esc(config.smtp.fromName)}</div>
    <div style="padding:24px">
      <h2 style="margin:0 0 12px;color:#0B2545;font-size:18px">${esc(title)}</h2>
      <p style="line-height:1.6;margin:0 0 18px">${esc(intro)}</p>
      ${buttonUrl ? `<p style="margin:0 0 18px"><a href="${esc(buttonUrl)}" style="display:inline-block;background:#F2B705;color:#0B2545;text-decoration:none;font-weight:bold;padding:11px 20px;border-radius:10px">${esc(buttonText)}</a></p>
      <p style="font-size:12px;color:#64748B;word-break:break-all">Jika tombol tidak berfungsi, salin tautan ini: ${esc(buttonUrl)}</p>` : ''}
      ${outro ? `<p style="font-size:13px;color:#64748B;line-height:1.6">${esc(outro)}</p>` : ''}
    </div>
  </div></body></html>`;
  const text = `${title}\n\n${intro}\n\n${buttonUrl ? buttonText + ': ' + buttonUrl + '\n\n' : ''}${outro || ''}`;
  return { html, text };
}
