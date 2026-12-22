#!/usr/bin/env python3
"""Fausse boîte IMAP (TLS) et faux Instagram pour connections_test.php. Arguments : dossier de travail. Écrit ports.json, note les commandes IMAP dans imap.log."""
import http.server
import json
import pathlib
import re
import socketserver
import ssl
import subprocess
import sys
import threading
import time
from email.utils import formatdate
from urllib.parse import parse_qs, urlparse

W = pathlib.Path(sys.argv[1])
now = time.time()


def mail(sender, subject, body, ctype="text/plain; charset=utf-8", extra="", age=1):
    head = f"From: {sender}\r\nTo: pro@glsc.fr\r\nSubject: {subject}\r\nDate: {formatdate(now - age * 86400)}\r\n{extra}MIME-Version: 1.0\r\nContent-Type: {ctype}\r\nContent-Transfer-Encoding: 8bit\r\n\r\n"
    return (head + body).encode()


HTML = "<html><head><style>p{color:red}</style></head><body><p>Bonjour,</p><p>Un site pour mon <b>h&ocirc;tel</b> ?</p><blockquote>ancien message</blockquote></body></html>"
BOX = {
    1: mail("Paul Ancien <paul@exemple.fr>", "Premier message", "Bonjour, vieux message.", age=5),
    2: mail("=?utf-8?Q?L=C3=A9a_Fleurs?= <Lea@Fleurs-Exemple.fr>", "=?utf-8?B?RGV2aXMgcG91ciB1biBzaXRlIMOgIEx5b24=?=",
            "Bonjour,\r\n\r\nJe cherche un site pour ma boutique.\r\n\r\nLe 3 déc. 2026 à 10:00, StudioGLSC a écrit :\r\n> ancien texte"),
    3: mail("Promo <hello@boutique-exemple.fr>", "Soldes", "Achetez", extra="List-Unsubscribe: <mailto:x@y.fr>\r\n"),
    4: mail("No Reply <no-reply@banque-exemple.fr>", "Relevé", "Votre relevé"),
    5: mail("Hôtel Bellevue <contact@bellevue-exemple.fr>", "Réservation", HTML, "text/html; charset=utf-8"),
    6: mail("Moi <gabin@glsc.fr>", "Note", "à moi-même"),
    7: mail("Absent <absent@exemple.fr>", "Absence", "Je suis absent", extra="Auto-Submitted: auto-replied\r\n"),
    8: mail("Paul Ancien <paul@exemple.fr>", "Deuxième message", "Bonjour, vous avez reçu mon message ?"),
    9: mail("Client Connu <connu@exemple.fr>", "Merci", "Tout va bien"),
}


class Imap(socketserver.StreamRequestHandler):
    def handle(self):
        send = lambda s: self.wfile.write(s if isinstance(s, bytes) else (s + "\r\n").encode())
        send("* OK pret")
        for raw in self.rfile:
            line = raw.decode().strip()
            tag, cmd, rest = (line.split(" ", 2) + ["", ""])[:3]
            with open(W / "imap.log", "a") as f:
                f.write((cmd + " " + ("***" if cmd == "LOGIN" else rest)) + "\n")
            box = dict(BOX)
            if (W / "extra").exists():
                box[10] = mail("Nina Neuve <nina@exemple.fr>", "Bonjour", "Je suis nouvelle")
            if cmd == "CAPABILITY":
                send("* CAPABILITY IMAP4rev1")
            elif cmd == "LOGIN" and '"bon mot de passe"' not in rest:
                send(f"{tag} NO refuse")
                continue
            elif cmd == "EXAMINE":
                send(f"* {len(box)} EXISTS")
                send("* OK [UIDVALIDITY 77] ok")
            elif cmd == "UID" and rest.startswith("SEARCH"):
                m = re.search(r"UID (\d+):\*", rest)
                uids = [u for u in box if u >= int(m.group(1))] or [max(box)] if m else list(box)
                send("* SEARCH " + " ".join(map(str, uids)))
            elif cmd == "UID" and rest.startswith("FETCH"):
                for u in map(int, rest.split()[1].split(",")):
                    data = box[u] if "BODY.PEEK[]" in rest else box[u].split(b"\r\n\r\n")[0] + b"\r\n\r\n"
                    send(f"* {u} FETCH (UID {u} BODY[] {{{len(data)}}}".encode() + b"\r\n" + data + b")\r\n")
            elif cmd == "LOGOUT":
                send("* BYE")
                send(f"{tag} OK")
                return
            send(f"{tag} OK fait")


MSG = {"m1": ("cafe.central", "studio.glsc", "Salut, tu fais des sites ?"), "m2": ("studio.glsc", "roux.paysage", "Je t’envoie ça demain"), "m3": ("deja.prospect", "studio.glsc", "ok")}


class Insta(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        u = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        with open(W / "ig.log", "a") as f:
            f.write(u.path + "\n")
        code, out, name = 200, {}, u.path.rsplit("/", 1)[-1]
        if q.get("access_token") not in ("JETON_valide_1234567890", "JETON_prolonge_1234567890"):
            code, out = 400, {"error": {"message": "Error validating access token", "type": "OAuthException", "code": 190}}
        elif name == "me":
            out = {"data": [{"user_id": "1", "username": "studio.glsc"}]}
        elif name == "conversations":
            out = {"data": [{"id": f"c{i}", "updated_time": f"2026-12-2{i}T10:00:00+0000"} for i in (4, 1, 2, 3)]}
        elif name == "refresh_access_token":
            out = {"access_token": "JETON_prolonge_1234567890", "token_type": "bearer", "expires_in": 5183944}
        elif name == "c4":
            code, out = 500, {"error": {"message": "unreadable", "code": 1}}
        elif name[0] == "c":
            out = {"messages": {"data": [{"id": "m" + name[1:], "created_time": "x"}]}, "id": name}
        else:
            a, b, t = MSG[name]
            out = {"id": name, "created_time": "2026-12-20T10:00:00+0000", "from": {"username": a, "id": "9"}, "to": {"data": [{"username": b, "id": "8"}]}, "message": t}
        data = json.dumps(out).encode()
        self.send_response(code)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


class Tls(socketserver.ThreadingTCPServer):
    daemon_threads = True

    def get_request(self):
        s, a = super().get_request()
        return ctx.wrap_socket(s, server_side=True), a

    def handle_error(self, *a):
        pass


subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost",
                "-keyout", str(W / "key.pem"), "-out", str(W / "cert.pem")], check=True, capture_output=True)
ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
ctx.load_cert_chain(W / "cert.pem", W / "key.pem")
imap, ig = Tls(("127.0.0.1", 0), Imap), http.server.ThreadingHTTPServer(("127.0.0.1", 0), Insta)
threading.Thread(target=imap.serve_forever, daemon=True).start()
(W / "ports.tmp").write_text(json.dumps({"imap": imap.server_address[1], "ig": ig.server_address[1]}))
(W / "ports.tmp").rename(W / "ports.json")
ig.serve_forever()
