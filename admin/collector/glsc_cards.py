"""Cartes de profil partageables (PNG 1200×630) et pages de partage avec aperçu (Open Graph).

Appelé par la sonde (glsc_admin_collect.py) : une carte n'est redessinée que si les chiffres du profil ont changé.
Dépendance : Pillow (paquet python3-pil). Sans Pillow, la sonde saute simplement cette étape.
Polices : Onest (licence OFL), convertie en TTF dans deploy/games/cards/fonts.
Fonds : la borne du jeu préféré, dessinée par tools/build-cartes.cjs dans deploy/games/cards/fonds."""
import datetime as dt
import hashlib
import html
import json
import os
import re
import unicodedata

from PIL import Image, ImageDraw, ImageFont  # absent → ImportError : la sonde saute l'étape

PID_RE = re.compile(r"^[0-9a-f]{16}$")
W, H = 1200, 630
DESIGN = 2  # à augmenter quand le dessin change : toutes les cartes sont alors refaites
WHITE, LAVENDER, BULB = (255, 255, 255), (211, 204, 240), (255, 230, 168)
GAMES = {"uno": "+4", "president": "Le Président", "petitbac": "Petit Bac", "vortex": "Vortex", "conquest": "Conquest", "casino": "Casino", "stellar": "Stellar"}
PLAIN = str.maketrans("ŁłĐđĦħŦŧ", "LlDdHhTt")  # lettres barrées, que NFKD ne décompose pas
MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]
SITE = "https://games.glsc.fr"


def clean(text):
    """Pillow dessine un carré pour un caractère absent de la police : on ramène ces caractères à de l'ASCII."""
    out = []
    for ch in unicodedata.normalize("NFC", str(text).translate(PLAIN)):
        if ord(ch) <= 0xFF or ch in "Œœ":  # ce que contient Onest latin
            out.append(ch)
        else:
            plain = unicodedata.normalize("NFKD", ch).encode("ascii", "ignore").decode()
            out.append(plain or "?")
    return "".join(out)


def summary(entry):
    """Chiffres affichés sur la carte, tirés d'une fiche de players.json."""
    games = entry.get("games", {})
    played = sum(g.get("played", 0) for g in games.values())
    wins = sum(g.get("wins", 0) for g in games.values())
    favourite = max(games, key=lambda k: games[k].get("played", 0)) if games else None
    since = dt.datetime.fromtimestamp(entry.get("since", 0), dt.timezone.utc)
    return {"name": entry["name"], "played": played, "wins": wins, "rate": round(100 * wins / played) if played else 0,
            "achievements": len(entry.get("achievements", [])), "titles": len(entry.get("titles", [])),
            "streak": (entry.get("daily") or {}).get("streak", 0), "favourite": favourite,
            "since": f"{MONTHS[since.month - 1]} {since.year}"}


def fingerprint(s):
    return hashlib.sha1(json.dumps([DESIGN, s], sort_keys=True).encode()).hexdigest()[:12]


def count(n, word):
    """« 1 victoire », « 3 victoires » (les mots en s, comme « succès », ne changent pas)."""
    return word if n < 2 or word.endswith("s") else word + "s"


def render(s, cards_dir):
    """Dessine la carte et renvoie l'image Pillow : la borne du jeu préféré à droite, le pseudo et les chiffres à gauche."""
    def font(weight, size):
        return ImageFont.truetype(os.path.join(cards_dir, "fonts", f"onest-latin-{weight}-normal.ttf"), size)

    game = s["favourite"] if s["favourite"] in GAMES else "uno"
    with Image.open(os.path.join(cards_dir, "fonds", game + ".png")) as base:
        img = base.convert("RGB")
    d = ImageDraw.Draw(img)
    left, width = 64, 690

    name, size = clean(s["name"]), 112
    while size > 28 and d.textlength(name, font=font(800, size)) > width:
        size -= 4
    d.text((left - 4, 176), name, font=font(800, size), fill=WHITE, anchor="ls")
    d.text((left, 232), f"Dans la salle depuis {s['since']}", font=font(400, 30), fill=LAVENDER, anchor="ls")

    x = left
    for value, word in ((s["wins"], "victoire"), (s["played"], "partie"), (s["achievements"], "succès")):
        number, label = str(value), count(value, word)
        d.text((x - 3, 378), number, font=font(800, 92), fill=BULB, anchor="ls")
        d.text((x, 422), label, font=font(700, 30), fill=WHITE, anchor="ls")
        x += max(d.textlength(number, font=font(800, 92)), d.textlength(label, font=font(700, 30)), 150) + 56

    bits = []
    if s["streak"]:
        bits.append(f"{s['streak']} {count(s['streak'], 'jour')} de défi d’affilée")
    if s["titles"]:
        bits.append(f"{s['titles']} {count(s['titles'], 'titre')} de champion")
    d.text((left, 488), " et ".join(bits) or f"{s['rate']} % de victoires", font=font(400, 30), fill=LAVENDER, anchor="ls")
    d.text((left, 596), "games.glsc.fr", font=font(700, 32), fill=WHITE, anchor="ls")
    return img


def share_page(pid, s):
    """Page de partage : aperçu Open Graph (Discord, WhatsApp…) puis lien vers la salle de jeux."""
    name = html.escape(clean(s["name"]))
    desc = html.escape(f"{s['played']} parties, {s['wins']} victoires ({s['rate']} %), {s['achievements']} succès dans la salle de jeux de Gabin.")
    img = f"{SITE}/cartes/{pid}.png?v={fingerprint(s)}"  # Discord et les autres gardent l'image : une nouvelle adresse à chaque changement
    url = f"{SITE}/j/{pid}/"
    return f"""<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{name} · Salle de jeux GLSC.fr</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{url}">
<link rel="icon" href="/_glsc/favicon.svg?v=2" type="image/svg+xml">
<link rel="apple-touch-icon" href="/_glsc/apple-touch-icon.png?v=2">
<meta property="og:type" content="profile">
<meta property="og:site_name" content="La salle de jeux de Gabin">
<meta property="og:title" content="{name} dans la salle de jeux de Gabin">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{img}">
<meta property="og:image:width" content="{W}">
<meta property="og:image:height" content="{H}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="{img}">
<meta name="robots" content="noindex">
<style>
  @font-face {{ font-family: Onest; font-weight: 100 900; font-display: swap; src: url(/_glsc/fonts/onest-latin-variable.woff2) format("woff2"); }}
  body {{ margin: 0; min-height: 100vh; box-sizing: border-box; padding: 24px 20px; display: grid; place-content: center; justify-items: start; gap: 24px; background: #DCE5EF; color: #16213F; font: 400 18px/1.5 Onest, system-ui, sans-serif; }}
  img {{ display: block; width: 100%; max-width: 900px; height: auto; border-radius: 6px; }}
  a {{ display: inline-block; padding: 13px 22px; border-radius: 6px; background: #16213F; color: #FFF; font-weight: 700; text-decoration: none; }}
  a:hover {{ background: #2447D6; }}
  a:focus-visible {{ outline: 3px solid #2447D6; outline-offset: 3px; }}
</style>
</head>
<body>
<img src="{img[len(SITE):]}" width="{W}" height="{H}" alt="{name} : {desc}">
<a href="/">Entrer dans la salle de jeux</a>
</body>
</html>
"""


def publish(players, root, cards_dir, state, limit=40):
    """Écrit cartes/<pid>.png et j/<pid>/index.html pour chaque profil public dont les chiffres ont changé ; efface celles des profils partis.
    `state` (dict conservé par la sonde) retient l'empreinte de chaque carte. Au plus `limit` cartes par passage (le reste suit à la minute suivante). Renvoie le nombre de cartes redessinées."""
    cards, shares = os.path.join(root, "cartes"), os.path.join(root, "j")
    os.makedirs(cards, mode=0o755, exist_ok=True)
    os.makedirs(shares, mode=0o755, exist_ok=True)
    done = 0
    wanted = {pid: summary(e) for pid, e in players.items() if PID_RE.match(pid)}
    for pid, s in wanted.items():
        fp = fingerprint(s)
        png = os.path.join(cards, pid + ".png")
        if state.get(pid) == fp and os.path.exists(png):
            continue
        if done >= limit:
            break
        img = render(s, cards_dir)
        tmp = png + ".tmp"
        img.save(tmp, "PNG", optimize=True)
        os.chmod(tmp, 0o644)
        os.replace(tmp, png)
        d = os.path.join(shares, pid)
        os.makedirs(d, mode=0o755, exist_ok=True)
        with open(os.path.join(d, "index.html.tmp"), "w", encoding="utf-8") as f:
            f.write(share_page(pid, s))
        os.chmod(os.path.join(d, "index.html.tmp"), 0o644)
        os.replace(os.path.join(d, "index.html.tmp"), os.path.join(d, "index.html"))
        state[pid] = fp
        done += 1
    for pid in [k for k in state if k not in wanted]:
        state.pop(pid, None)
    for name in os.listdir(cards):
        if name.endswith(".png") and name[:-4] not in wanted and PID_RE.match(name[:-4]):
            os.unlink(os.path.join(cards, name))
    for name in os.listdir(shares):
        pid_dir = os.path.join(shares, name)
        if PID_RE.match(name) and name not in wanted and os.path.isdir(pid_dir):
            for f in os.listdir(pid_dir):
                os.unlink(os.path.join(pid_dir, f))
            os.rmdir(pid_dir)
    return done
