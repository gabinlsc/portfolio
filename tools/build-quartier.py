#!/usr/bin/env python3
"""Dessine le quartier de glsc.fr et l'insère dans index.html, entre les deux repères « QUARTIER ».

    npm run build:quartier      (ou : python3 tools/build-quartier.py)

Le plan fait 600 × 600 : x descend vers la droite, y descend vers la gauche, z monte.
Le logo StudioGLSC vient tel quel de branding/studioglsc-logo.svg : ne pas le redessiner,
le recolorer, le pencher ni poser quelque chose devant (charte : studio.glsc.fr/marque/).
"""
import re
from math import acos, atan2, cos, hypot, sin
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
PAGE = RACINE / 'index.html'
LOGO = RACINE / 'branding' / 'studioglsc-logo.svg'
DEBUT, FIN = '<!-- QUARTIER : généré par tools/build-quartier.py -->', '<!-- /QUARTIER -->'

ECHELLE, OX, OY = .92, 520, 205
MARINE = '#16213F'
HERBE, HERBE_CLAIRE = '#2F7A45', '#3E8F4F'
LUMIERE = '#FFE6A8'


# ---------- Outils de dessin ----------
def n(v):
    """Nombre court : 12.0 -> 12, 3.14159 -> 3.1"""
    return f'{v:.1f}'.rstrip('0').rstrip('.')


def p(x, y, z=0):
    """Point du plan -> point de l'écran (vue isométrique)."""
    return OX + (x - y) * .866 * ECHELLE, OY + (x + y) * .5 * ECHELLE - z * ECHELLE


def ton(couleur, k):
    c = couleur.lstrip('#')
    return '#' + ''.join(f'{min(255, round(int(c[i:i + 2], 16) * k)):02X}' for i in (0, 2, 4))


def poly(points, couleur):
    return f'<polygon points="{" ".join(f"{n(a)},{n(b)}" for a, b in points)}" fill="{couleur}"/>'


def rect(x, y, w, h, couleur, extra=''):
    return f'<rect x="{n(x)}" y="{n(y)}" width="{n(w)}" height="{n(h)}" fill="{couleur}"{extra}/>'


def rond(x, y, r, couleur):
    return f'<circle cx="{n(x)}" cy="{n(y)}" r="{n(r)}" fill="{couleur}"/>'


def plat(points, couleur):
    return poly([p(*q) for q in points], couleur)


def boite(x, y, w, d, h, couleur, z=0, toit=None):
    """Un pavé : face gauche, face droite (plus sombre), dessus."""
    x2, y2, z2 = x + w, y + d, z + h
    return (plat([(x, y2, z), (x2, y2, z), (x2, y2, z2), (x, y2, z2)], ton(couleur, .9))
            + plat([(x2, y2, z), (x2, y, z), (x2, y, z2), (x2, y2, z2)], ton(couleur, .72))
            + plat([(x, y, z2), (x2, y, z2), (x2, y2, z2), (x, y2, z2)], toit or couleur))


def gauche(y, a, b, z0, z1, couleur):
    return plat([(a, y, z0), (b, y, z0), (b, y, z1), (a, y, z1)], couleur)


def droite(x, a, b, z0, z1, couleur):
    return plat([(x, b, z0), (x, a, z0), (x, a, z1), (x, b, z1)], couleur)


def colle(contenu, x, y, z, sens):
    """Plaque un dessin sur une façade. sens : 1 = face gauche, -1 = face droite."""
    a, b = p(x, y, z)
    return f'<g transform="matrix({n(.866 * ECHELLE * 100)}e-2 {n(sens * .5 * ECHELLE * 100)}e-2 0 {ECHELLE} {n(a)} {n(b)})">{contenu}</g>'


def ecran(jeu):
    return f'<image href="/_glsc/quartier/{jeu}.webp?v=2" width="86" height="70" preserveAspectRatio="none"/>'


def fusee():
    etoiles = ''.join(rond(x, y, .9, '#FFFFFF') for x, y in [(8, 14), (19, 43), (29, 8), (69, 14), (79, 38), (60, 60), (12, 61)])
    return (rect(0, 0, 86, 70, '#1A1446') + etoiles + '<path d="M61 70a15 15 0 0 1 25-10V70Z" fill="#E08A2E"/>'
            '<g transform="translate(40 36) rotate(38) scale(.66)"><path d="M-13 18L-25 38L-9 32ZM13 18L25 38L9 32Z" fill="#D93A24"/>'
            '<path d="M-13 32Q-19-14 0-42Q19-14 13 32Z" fill="#FFFFFF"/><circle cy="-6" r="7" fill="#2F7FC9"/><path d="M-8 34L0 54L8 34Z" fill="#F1B63C"/></g>')


def arbre(x, y, k=1, couleur=HERBE):
    a, b = p(x, y)
    r = 19 * k
    return (f'<ellipse cx="{n(a + 5)}" cy="{n(b)}" rx="{n(17 * k)}" ry="{n(8 * k)}" fill="#000" opacity=".16"/>'
            + rect(a - 2.5, b - 20 * k, 5, 20 * k, '#6B4A2E') + rond(a, b - 34 * k, r, couleur)
            + f'<path d="M{n(a)} {n(b - 34 * k - r)}a{n(r)} {n(r)} 0 0 1 0 {n(2 * r)}Z" fill="#000" opacity=".13"/>')


def panneau(x, y, z, texte, mat=34):
    a, b = p(x, y, z)
    w = len(texte) * 11.6 + 30
    return (f'<g class="pan">{rect(a - 2, b - mat, 4, mat, MARINE)}{rect(a - w / 2, b - mat - 36, w, 38, MARINE, " rx=" + chr(34) + "5" + chr(34))}'
            f'<text x="{n(a)}" y="{n(b - mat - 10)}">{texte}</text></g>')


def enseigne_studio(x, y, z):
    """Le logo officiel, bien droit sur fond blanc, avec une demi-hauteur de marge autour."""
    source = LOGO.read_text(encoding='utf-8')
    dessin = re.sub(r'(\d+\.\d\d)\d+', r'\1', source[source.index('</title>') + 8:source.rindex('</svg>')])
    larg, haut = (float(v) for v in re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"', source).groups())
    h = 30
    w = h * larg / haut
    a, b = p(x, y, z)
    return (f'<g class="pan">{rect(a - 60, b - 30, 5, 34, MARINE)}{rect(a + 55, b - 30, 5, 34, MARINE)}'
            f'{rect(a - w / 2 - 15, b - 90, w + 30, 60, "#FFFFFF")}'
            f'<svg x="{n(a - w / 2)}" y="{n(b - 75)}" width="{n(w)}" height="{h}" viewBox="0 0 {larg} {haut}">{dessin}</svg></g>')


def chat(x, y, w):
    return (f'<svg x="{n(x)}" y="{n(y)}" width="{w}" height="{n(w * 460 / 420)}" viewBox="-250 -450 420 460">'
            '<path d="M-90 -30C-190 -20 -240 -120 -190 -190" fill="none" stroke="#111" stroke-width="34" stroke-linecap="round"/>'
            '<path d="M-120 0C-140 -150 -90 -250 0 -250C90 -250 140 -150 120 0Z M-104 -320L-96 -436L-34 -382Z M104 -320L96 -436L34 -382Z" fill="#111"/>'
            '<ellipse cy="-296" rx="116" ry="98" fill="#111"/><circle cx="-48" cy="-300" r="31" fill="#FFD84D"/><circle cx="48" cy="-300" r="31" fill="#FFD84D"/>'
            '<ellipse cx="-42" cy="-296" rx="11" ry="25" fill="#111"/><ellipse cx="54" cy="-296" rx="11" ry="25" fill="#111"/></svg>')


def gabin(x, y, w):
    pull = '#2447D6'
    return (f'<svg x="{n(x)}" y="{n(y)}" width="{w}" height="{n(w * 230 / 156)}" viewBox="-6 0 156 230">'
            '<path d="M48 150v64M72 150v64" stroke="#121C4E" stroke-width="18" stroke-linecap="round"/><path d="M40 218h18M66 218h22" stroke="#000" stroke-width="14" stroke-linecap="round"/>'
            f'<path d="M34 84q26-16 52 0l6 74H28Z" fill="{pull}"/><g fill="none" stroke="{pull}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"><path d="M36 94 24 130 30 160"/><path class="bras" d="M84 94 108 76 104 44"/></g>'
            '<g fill="#F2C9A0"><circle cx="30" cy="166" r="10"/><circle cx="104" cy="38" r="10"/><circle cx="60" cy="48" r="26"/></g>'
            '<path d="M32 46c-8-14 2-24 8-24 2-12 16-14 22-8 8-6 20 0 20 10 8 4 10 14 4 22-6-10-12-12-18-14-10 6-24 2-28 0-4 4-6 8-8 14Z" fill="#5A3420"/></svg>')


def voiture(x, y, couleur):
    return boite(x, y, 46, 24, 12, couleur, 4) + boite(x + 10, y + 3, 24, 18, 10, '#DCE8F5', 16, couleur)


# ---------- Le sol ----------
def sol():
    s = (plat([(0, 600, -26), (600, 600, -26), (600, 600, 0), (0, 600, 0)], '#8A6242')
         + plat([(600, 600, -26), (600, 0, -26), (600, 0, 0), (600, 600, 0)], '#6B4A30')
         + plat([(0, 0), (600, 0), (600, 600), (0, 600)], '#6BB265'))
    for a, b, c in ((256, 356, '#D9DDE6'), (272, 340, '#4A5368')):      # trottoirs, puis chaussée
        s += plat([(0, a), (600, a), (600, b), (0, b)], c) + plat([(a, 0), (b, 0), (b, 600), (a, 600)], c)
    s += plat([(272, 272), (340, 272), (340, 340), (272, 340)], '#4A5368')
    for q in [*range(8, 256, 42), *range(366, 590, 42)]:
        s += plat([(q, 303), (q + 22, 303), (q + 22, 308), (q, 308)], '#FFFFFF') + plat([(303, q), (308, q), (308, q + 22), (303, q + 22)], '#FFFFFF')
    for j in range(5):
        s += plat([(276 + j * 13, 346), (283 + j * 13, 346), (283 + j * 13, 356), (276 + j * 13, 356)], '#FFFFFF')
    return s


# ---------- Les bâtiments ----------
def cv():
    s = boite(120, 24, 104, 104, 250, '#C4553B', 0, '#8E3B2A') + boite(112, 16, 120, 120, 12, '#E9D8C4', 250)
    for i in range(3):
        for j in range(4):
            z0, z1 = 60 + j * 46, 88 + j * 46
            s += gauche(128, 134 + i * 32, 152 + i * 32, z0, z1, LUMIERE if (i + j) % 3 else '#5A2417') + droite(224, 38 + i * 32, 56 + i * 32, z0, z1, '#4A1D13')
    return s + gauche(128, 160, 186, 0, 40, '#3A1710') + panneau(172, 76, 262, 'CV')


def archives():
    s = (boite(26, 150, 92, 84, 52, '#EAD9BD') + plat([(26, 234, 52), (118, 234, 52), (72, 234, 96)], ton('#EAD9BD', .9))
         + plat([(118, 150, 52), (118, 234, 52), (72, 234, 96), (72, 150, 96)], '#4B5873')
         + gauche(234, 40, 60, 0, 34, '#5B6B4A') + gauche(234, 76, 100, 14, 36, '#5A6C8F'))
    a, b = p(72, 224, 96)
    return s + chat(a - 25, b - 43, 42) + panneau(72, 176, 96, 'Archives', 40)


def jeux():
    s = (boite(376, 28, 206, 206, 134, '#2B2350', 0, '#3B3170') + boite(400, 52, 158, 158, 14, '#4A3E8C', 134)
         + gauche(234, 376, 582, 112, 134, '#F0B429') + droite(582, 28, 234, 112, 134, '#C98F17'))
    s += (colle(ecran('vortex'), 388, 234, 100, 1) + colle(ecran('conquest'), 486, 234, 100, 1)
          + colle(ecran('president'), 582, 224, 100, -1) + colle(fusee(), 582, 126, 100, -1))
    return s + gauche(234, 460, 500, 0, 24, LUMIERE) + panneau(478, 130, 148, 'Salle de jeux')


def projets():
    s = boite(26, 384, 200, 176, 70, '#D9822B', 0, '#B4641A')
    for j in range(3):                                                  # toit en dents de scie
        x, x2 = 26 + j * 66.6, 26 + (j + 1) * 66.6
        s += plat([(x, 560, 70), (x2, 560, 70), (x, 560, 112)], ton('#D9822B', .9)) + plat([(x, 384, 112), (x2, 384, 70), (x2, 560, 70), (x, 560, 112)], '#7FA7C9')
    s += gauche(560, 46, 146, 0, 54, '#3A2410')
    caisses = ['#FFFFFF', HERBE, '#F0B429', '#C4553B', '#7FA7C9']
    for j in range(17):                                                 # une caisse par projet
        rang, k = divmod(j, 6)
        s += gauche(560, 50 + k * 16, 62 + k * 16, 4 + rang * 17, 16 + rang * 17, caisses[(j * 2 + rang) % 5])
    s += gauche(560, 164, 204, 18, 50, LUMIERE) + droite(226, 410, 440, 20, 50, '#5E3410') + droite(226, 470, 500, 20, 50, '#5E3410')
    return s + panneau(126, 472, 92, 'Projets')


def studio():
    bleu, clair = '#2447D6', '#A9BAF3'                                  # couleurs de la charte
    s = (boite(392, 392, 170, 166, 96, '#FFFFFF', 0, '#E3E8F4') + gauche(558, 404, 478, 10, 58, '#CBD6FA') + gauche(558, 414, 468, 24, 50, '#FFFFFF')
         + gauche(558, 418, 446, 40, 45, bleu) + gauche(558, 418, 462, 32, 35, clair) + gauche(558, 494, 528, 0, 58, bleu)
         + droite(562, 404, 470, 10, 58, '#9FB1EE') + droite(562, 486, 546, 10, 58, '#9FB1EE'))
    for j in range(10):                                                 # store rayé
        x = 392 + j * 17
        s += plat([(x, 558, 78), (x + 17, 558, 78), (x + 17, 582, 62), (x, 582, 62)], '#FFFFFF' if j % 2 else bleu)
    return s + enseigne_studio(477, 475, 96)


def boite_aux_lettres():
    s = boite(360, 246, 5, 5, 14, '#4A5368') + boite(354, 240, 17, 17, 24, '#FFCB05', 14)
    return s + gauche(257, 357, 368, 30, 33, MARINE)


# La porte de chaque bâtiment (y, x de gauche, x de droite, bas, haut) : c'est elle qui grandit au clic (hub.js, portes.css)
SEUILS = {'cv': (128, 160, 186, 0, 40), 'archives': (234, 40, 60, 0, 34), 'jeux': (234, 460, 500, 0, 24), 'projets': (560, 164, 204, 0, 50), 'studio': (558, 494, 528, 0, 58)}


def seuil(cle):
    """Trois coins de la porte sur le dessin : haut gauche, haut droit, bas gauche."""
    y, a, b, bas, haut = SEUILS[cle]
    return ' '.join(n(v) for q in ((a, y, haut), (b, y, haut), (a, y, bas)) for v in p(*q))


BATIMENTS = {
    'cv': ('https://cv.glsc.fr', cv, ''),
    'archives': ('https://old.glsc.fr', archives, ''),
    'jeux': ('https://games.glsc.fr', jeux, arbre(238, 150, .8) + arbre(366, 14, .9)),
    'projets': ('https://share.glsc.fr', projets, arbre(238, 238, .7, HERBE_CLAIRE)),
    'studio': ('https://studio.glsc.fr', studio, arbre(240, 372, .8) + arbre(374, 374, .8, HERBE_CLAIRE)),
}


def loupe(classe, x, y, r, texte):
    """La loupe « Visiter en 3D » : ce que voit Gabin depuis la rue. rue.webp défile (hub.css), images : tools/build-loupe.cjs."""
    gx, gy = p(262, 470, 30)
    d, a = hypot(gx - x, gy - y), atan2(gy - y, gx - x)
    t = acos(r / d)                                                     # le faisceau touche le cercle sur ses deux tangentes
    bords = [(x + r * cos(a + k * t), y + r * sin(a + k * t)) for k in (-1, 1)]
    h = r * 2
    l = h * 1932 / 300
    rue = ''.join(f'<image href="/_glsc/quartier/rue.webp" x="{n(x - r + k * l)}" y="{n(y - r)}" width="{n(l + .5)}" height="{n(h)}" preserveAspectRatio="none"/>' for k in (0, 1))
    tx, ty, taille = texte
    return (f'<a class="loupe {classe}" href="https://3d.glsc.fr" tabindex="-1">{poly([(gx, gy), *bords], "#FFFFFF")}'
            f'{rond(x, y, r + 6, "#FFFFFF")}<clipPath id="{classe}"><circle cx="{n(x)}" cy="{n(y)}" r="{n(r)}"/></clipPath>'
            f'<g clip-path="url(#{classe})"><g class="rue">{rue}</g><image href="/_glsc/quartier/gabin.webp" x="{n(x - r)}" y="{n(y - r)}" width="{n(h)}" height="{n(h)}"/></g>'
            f'<text x="{tx}" y="{ty}" style="font-size:{taille}px">Visiter en 3D</text></a>')


def quartier():
    s = sol() + arbre(20, 24) + arbre(70, 60, 1.1) + arbre(60, 110, .9, HERBE_CLAIRE)
    for i, (cle, (url, dessin, avant)) in enumerate(BATIMENTS.items()):    # du plus loin au plus proche
        if cle == 'studio':
            s += f'<a href="mailto:pro@glsc.fr" tabindex="-1">{boite_aux_lettres()}</a>' + voiture(150, 312, '#C4553B') + voiture(470, 276, '#F0B429')
        s += avant + f'<a class="bat" data-bat="{cle}" data-seuil="{seuil(cle)}" href="{url}" tabindex="-1"><g class="pose" style="--i:{i}">{dessin()}</g></a>'
    s += arbre(582, 384, .9) + arbre(582, 584) + arbre(374, 582, .9, HERBE_CLAIRE) + arbre(240, 584, .9) + arbre(20, 584)
    a, b = p(262, 470)
    s += '<!--loupe-->' + loupe('ordi', 138, 690, 88, (246, 770, 27)) + loupe('tel', 128, 716, 104, (254, 822, 43)) + '<!--/loupe-->'
    s += f'<a class="lui" href="https://3d.glsc.fr" tabindex="-1">{gabin(a - 20, b - 62, 44)}</a>'
    # Décoratif : la liste à côté donne les mêmes liens, lisibles au clavier et au lecteur d'écran.
    return f'<svg class="plan" viewBox="10 10 1020 780" aria-hidden="true" focusable="false">{s}</svg>'


if __name__ == '__main__':
    html = PAGE.read_text(encoding='utf-8')
    if html.count(DEBUT) != 1 or html.count(FIN) != 1:
        raise SystemExit('Repères « QUARTIER » introuvables dans index.html')
    avant, reste = html.split(DEBUT)
    PAGE.write_text(avant + DEBUT + '\n' + quartier() + '\n' + FIN + reste.split(FIN)[1], encoding='utf-8')
    print('index.html : quartier redessiné')
