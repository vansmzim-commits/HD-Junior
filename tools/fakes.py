#!/usr/bin/env python3
"""Layanan palsu untuk pengujian lokal: server SMTP (tanpa TLS, hanya 127.0.0.1)
dan Claude API tiruan. Email yang diterima disimpan ke folder OUT/mail/*.eml.

Pemakaian: python3 tools/fakes.py <port_smtp> <port_ai> <folder_out>
"""
import base64, json, os, socketserver, sys, threading
from http.server import BaseHTTPRequestHandler, HTTPServer

SMTP_PORT, AI_PORT, OUT = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
os.makedirs(os.path.join(OUT, "mail"), exist_ok=True)
counter = {"n": 0}


class Smtp(socketserver.StreamRequestHandler):
    def w(self, s):
        self.wfile.write((s + "\r\n").encode())

    def handle(self):
        self.w("220 fake ESMTP")
        data_mode, buf = False, []
        while True:
            line = self.rfile.readline()
            if not line:
                return
            text = line.decode("utf-8", "replace").rstrip("\r\n")
            if data_mode:
                if text == ".":
                    data_mode = False
                    counter["n"] += 1
                    with open(os.path.join(OUT, "mail", f"{counter['n']:03d}.eml"), "w") as f:
                        f.write("\n".join(buf))
                    buf = []
                    self.w("250 OK queued")
                else:
                    buf.append(text[1:] if text.startswith("..") else text)
                continue
            cmd = text.split(" ")[0].upper()
            if cmd == "EHLO":
                self.wfile.write(b"250-fake\r\n250 AUTH LOGIN\r\n")
            elif cmd == "AUTH":
                self.w("334 VXNlcm5hbWU6")
            elif cmd == "DATA":
                data_mode = True
                self.w("354 go")
            elif cmd == "QUIT":
                self.w("221 bye")
                return
            elif text and all(c.isalnum() or c in "+/=" for c in text) and cmd not in ("MAIL", "RCPT"):
                # balasan AUTH LOGIN (username/password base64)
                self.w("334 UGFzc3dvcmQ6" if counter.get("auth") != "user" else "235 ok")
                counter["auth"] = "user" if counter.get("auth") != "user" else None
            else:
                self.w("250 OK")


class Ai(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        assert self.headers.get("x-api-key") == "test-key", "kunci API salah"
        prompt = body["messages"][-1]["content"]
        system = body.get("system", "")
        if "Catatan tutor" in prompt or "catatan tutor" in prompt:
            out = "Ananda menunjukkan kemajuan yang baik di Speaking. Perlu latihan Grammar 10 menit setiap hari."
        elif "Pengumuman lembaga" in prompt:
            out = "Libur Hari Kemerdekaan\n\nKelas diliburkan pada 17 Agustus dan masuk kembali 19 Agustus."
        elif "Analisis laporan keuangan" in prompt:
            out = "**Ringkasan kondisi**\n- Kas aman.\n- Tunggakan perlu ditagih."
        elif "DATA LEMBAGA" in system:
            data = json.loads(system.split("DATA LEMBAGA (JSON):\n", 1)[1])
            names = [s["nama"] for s in data["siswa"]]
            out = "Siswa terdaftar: " + ", ".join(names)
        else:
            out = "Assalamualaikum, ini draf pesan dari AI."
        res = json.dumps({"content": [{"type": "text", "text": out}], "usage": {"input_tokens": 10, "output_tokens": 5}}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(res)))
        self.end_headers()
        self.wfile.write(res)


socketserver.ThreadingTCPServer.allow_reuse_address = True
s = socketserver.ThreadingTCPServer(("127.0.0.1", SMTP_PORT), Smtp)
threading.Thread(target=s.serve_forever, daemon=True).start()
HTTPServer(("127.0.0.1", AI_PORT), Ai).serve_forever()
