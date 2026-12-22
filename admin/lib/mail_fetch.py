#!/usr/bin/env python3
"""Lit la boîte de réception en IMAP, sans rien y changer (ouverte en lecture seule, les messages restent non lus).

Appelé par lib/sources.php. Entrée (stdin) : {host, port, user, password, last_uid, uidvalidity, days, check}. Sortie : {ok, uidvalidity, last_uid, messages}
ou {error: auth|network|server, detail}. Seuls partent vers gst les messages écrits par une personne : ni newsletters, ni réponses automatiques.
"""
import datetime
import email
import email.policy
import email.utils
import html.parser
import imaplib
import json
import os
import re
import ssl
import sys

MAX_SCAN = 1500      # messages dont on lit les en-têtes en une fois
MAX_PEOPLE = 80      # personnes dont on lit le dernier message
HEADERS = "FROM SUBJECT DATE LIST-UNSUBSCRIBE LIST-ID PRECEDENCE AUTO-SUBMITTED FEEDBACK-ID"
ROBOT = re.compile(r"^(no[-_.]?reply|do[-_.]?not[-_.]?reply|ne[-_.]?pas[-_.]?repondre|mailer-daemon|postmaster|bounces?|notifications?|newsletters?|news|alerts?|automated|mailing)([-_.+].*)?$", re.I)
QUOTE = re.compile(r"^\s*(>|(Le|On) .{4,160}(a écrit|wrote)\s*:?\s*$|-{2,}\s*(Message|Original|Forwarded)|_{8,}|(De|From)\s*:\s.+@)", re.I)


class Text(html.parser.HTMLParser):
    def __init__(self):
        super().__init__()
        self.out, self.skip = [], 0

    def handle_starttag(self, tag, attrs):
        if tag in ("style", "script", "head", "title", "blockquote"):
            self.skip += 1
        elif tag in ("br", "p", "div", "tr", "li"):
            self.out.append("\n")

    def handle_endtag(self, tag):
        if tag in ("style", "script", "head", "title", "blockquote") and self.skip:
            self.skip -= 1

    def handle_data(self, data):
        if not self.skip:
            self.out.append(data)


def written_by_person(msg, address, own_domain):
    if not address or "@" not in address:
        return False
    local, domain = address.rsplit("@", 1)
    if domain.lower() == own_domain or ROBOT.match(local):
        return False
    if any(msg.get(h) for h in ("List-Unsubscribe", "List-Id", "Feedback-ID")):
        return False
    if str(msg.get("Precedence", "")).strip().lower() in ("bulk", "list", "junk"):
        return False
    return str(msg.get("Auto-Submitted", "no")).strip().lower() in ("", "no")


def body_text(raw):
    msg = email.message_from_bytes(raw, policy=email.policy.default)
    part = msg.get_body(preferencelist=("plain", "html"))
    if part is None:
        return ""
    try:
        text = part.get_content()
    except (LookupError, ValueError, KeyError):  # encodage inconnu ou message coupé
        text = (part.get_payload(decode=True) or b"").decode("utf-8", "replace")
    if part.get_content_type() == "text/html":
        p = Text()
        p.feed(text)
        text = re.sub(r"\n\s*\n+", "\n\n", "".join(p.out))
    lines = []
    for line in text.splitlines():
        if QUOTE.match(line) or line.rstrip() == "--":
            break
        lines.append(line.strip())
    return "\n".join(lines).strip()[:4000]


def parts(data):
    """Réponses FETCH : (uid, octets)."""
    for item in data or []:
        if isinstance(item, tuple):
            m = re.search(rb"UID (\d+)", item[0])
            if m:
                yield int(m.group(1)), item[1]


def run(cfg):
    ctx = ssl.create_default_context(cafile=os.environ.get("GLSC_IMAP_CA") or None)
    try:
        box = imaplib.IMAP4_SSL(cfg["host"], int(cfg.get("port", 993)), ssl_context=ctx, timeout=15)
    except (OSError, imaplib.IMAP4.error) as e:
        return {"error": "network", "detail": str(e)[:200]}
    try:
        try:
            box.login(cfg["user"], cfg["password"])
        except (imaplib.IMAP4.error, UnicodeEncodeError):
            return {"error": "auth"}
        if box.select("INBOX", readonly=True)[0] != "OK":
            return {"error": "server", "detail": "INBOX"}
        if cfg.get("check"):
            return {"ok": True}
        validity = int((box.response("UIDVALIDITY")[1] or [b"0"])[0] or 0)
        last = int(cfg.get("last_uid") or 0) if validity == int(cfg.get("uidvalidity") or 0) else 0
        if last:
            found = box.uid("SEARCH", f"UID {last + 1}:*")[1]
        else:
            since = datetime.date.today() - datetime.timedelta(days=int(cfg.get("days", 90)))
            month = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()[since.month - 1]
            found = box.uid("SEARCH", f"SINCE {since.day:02d}-{month}-{since.year}")[1]
        # « N:* » renvoie toujours au moins le dernier message, même déjà lu
        uids = sorted(u for u in map(int, (found[0] or b"").split()) if u > last)
        people, own = {}, cfg["user"].rsplit("@", 1)[-1].lower()
        for i in range(0, len(uids[-MAX_SCAN:]), 200):
            chunk = ",".join(map(str, uids[-MAX_SCAN:][i:i + 200]))
            for uid, raw in parts(box.uid("FETCH", chunk, f"(UID BODY.PEEK[HEADER.FIELDS ({HEADERS})])")[1]):
                msg = email.message_from_bytes(raw, policy=email.policy.default)
                try:
                    name, address = email.utils.parseaddr(str(msg.get("From", "")))
                    subject = str(msg.get("Subject", ""))
                    when = email.utils.parsedate_to_datetime(str(msg.get("Date", ""))).timestamp()
                except (ValueError, TypeError, IndexError, AttributeError):
                    when = datetime.datetime.now().timestamp()
                if not written_by_person(msg, address, own):
                    continue
                key = address.lower()
                if key not in people or uid > people[key]["uid"]:
                    people[key] = {"uid": uid, "id": key, "name": name, "subject": subject, "at": int(when)}
        keep = sorted(people.values(), key=lambda p: p["uid"])[-MAX_PEOPLE:]
        for p in keep:
            for _, raw in parts(box.uid("FETCH", str(p["uid"]), "(UID BODY.PEEK[]<0.80000>)")[1]):
                p["text"] = body_text(raw)
            del p["uid"]
        return {"ok": True, "uidvalidity": validity, "last_uid": uids[-1] if uids else last, "messages": keep}
    except (OSError, imaplib.IMAP4.error) as e:
        return {"error": "server", "detail": str(e)[:200]}
    finally:
        try:
            box.logout()
        except (OSError, imaplib.IMAP4.error):
            pass


if __name__ == "__main__":
    print(json.dumps(run(json.load(sys.stdin))))
