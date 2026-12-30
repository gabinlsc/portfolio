// Le quartier, dehors : le sol, les cinq bâtiments du plan, le parc, le terrain de foot.
import * as THREE from 'three';
import { P, MARINE, LUMIERE, Lot, Obstacles, mat, ton, ecriteau, image, lueur, hasard } from './outils.js';
import logo from '../../branding/studioglsc-logo.svg';
import vortex from '../../assets/_glsc/quartier/vortex.webp';
import conquest from '../../assets/_glsc/quartier/conquest.webp';
import president from '../../assets/_glsc/quartier/president.webp';
import stellar from '../../assets/_glsc/salle/stellar.webp';

export const BORD = 42;                 // demi-largeur de l'île
const HERBE = '#6BB265', FEUILLE = '#2F7A45', FEUILLE_CLAIRE = '#3E8F4F', ROUTE = '#4A5368', TROTTOIR = '#D9DDE6';

export function ville() {
  const groupe = new THREE.Group(), lot = new Lot(), nuit = new Lot(), murs = new Obstacles(), halos = [];
  const dur = (X, Y, W, D, H) => murs.plan(X, Y, W, D, H);

  // ---------- L'île ----------
  lot.pave(0, -1.2, 0, BORD * 2, 1.2, BORD * 2, HERBE);
  lot.pave(0, -4.2, 0, BORD * 2 - .4, 3, BORD * 2 - .4, '#8A6242');
  lot.ajoute(new THREE.ConeGeometry(BORD * 1.28, 22, 4, 3).rotateX(Math.PI).rotateY(Math.PI / 4), '#6B4A30', 0, -15.2, 0);
  for (const [w, d] of [[BORD * 2, 10], [10, BORD * 2]]) lot.pave(0, 0, 0, w, .06, d, TROTTOIR);
  for (const [w, d] of [[BORD * 2, 6.8], [6.8, BORD * 2]]) lot.pave(0, 0, 0, w, .08, d, ROUTE);
  for (let q = 6; q < BORD - 5; q += 4.2) for (const s of [-1, 1]) {
    lot.pave(s * (q + 1.1), .02, 0, 2.2, .08, .3, '#FFF'); lot.pave(0, .02, s * (q + 1.1), .3, .08, 2.2, '#FFF');
  }
  for (let j = 0; j < 5; j++) for (const s of [-1, 1]) {
    lot.pave(-2.7 + j * 1.35, .02, s * 4.3, .75, .08, 1.5, '#FFF'); lot.pave(s * 4.3, .02, -2.7 + j * 1.35, 1.5, .08, .75, '#FFF');
  }
  lot.pave(0, 0, 32.5, BORD * 2 - 4, .05, 8, '#E6DFD0');                                   // l'esplanade, devant l'atelier et le studio
  for (const [x, z, w, d] of [[-17.3, -8, 3, 6], [18.6, -6, 4, 3.4], [-25.6, -6, 2.6, 3]]) lot.pave(x, 0, z, w, .05, d, '#E6DFD0');

  // ---------- CV ----------
  lot.plan(120, 24, 104, 104, 250, '#C4553B').plan(112, 16, 120, 120, 12, '#E9D8C4', 250).plan(130, 34, 84, 84, 8, '#8E3B2A', 262);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) {
    const z0 = 60 + j * 46, z1 = 88 + j * 46, allume = (i + j) % 3;
    (allume ? nuit : lot).sud(128, 134 + i * 32, 152 + i * 32, z0, z1, allume ? LUMIERE : '#5A2417');
    (allume ? lot : nuit).est(224, 38 + i * 32, 56 + i * 32, z0, z1, allume ? '#4A1D13' : LUMIERE);
    (j % 2 ? lot : nuit).sud(24, 134 + i * 32, 152 + i * 32, z0, z1, j % 2 ? '#5A2417' : LUMIERE, -.08).est(120, 38 + i * 32, 56 + i * 32, z0, z1, j % 2 ? '#5A2417' : LUMIERE, -.08);
  }
  lot.sud(128, 158, 188, 0, 42, '#3A1710').sud(128, 150, 196, 42, 47, '#E9D8C4', 1.6);
  dur(120, 24, 104, 104, 250);

  // ---------- Archives ----------
  lot.plan(26, 150, 92, 84, 52, '#EAD9BD');
  lot.profil([[-4.6, 0], [4.6, 0], [0, 4.4]], 8.4, ton('#EAD9BD', .92), P(72), 5.2, P(150));
  for (const s of [-1, 1]) lot.profil([[0, 0], [s * 5.3, -5.07], [s * 5.3, -4.6], [0, .5]], 9.6, '#4B5873', P(72), 9.6, P(144));
  lot.plan(46, 170, 12, 12, 40, '#C4553B', 60);
  lot.sud(234, 38, 62, 0, 36, '#5B6B4A'); nuit.sud(234, 76, 100, 14, 36, LUMIERE).est(118, 176, 206, 16, 36, LUMIERE);
  dur(26, 150, 92, 84, 96);

  // ---------- Salle de jeux ----------
  lot.plan(376, 28, 206, 206, 134, '#2B2350').plan(376, 28, 206, 206, 3, '#3B3170', 134).plan(400, 52, 158, 158, 14, '#4A3E8C', 134);
  lot.sud(234, 374, 584, 112, 134, '#F0B429', .35).est(582, 28, 236, 112, 134, '#F0B429', .35);
  for (let i = 0; i < 14; i++) nuit.boule(P(384 + i * 14.6), 12.3, P(234) + .42, .26, '#FFF6DC').boule(P(582) + .42, 12.3, P(36 + i * 14.6), .26, '#FFF6DC');
  nuit.sud(234, 458, 502, 0, 40, LUMIERE); lot.sud(234, 452, 458, 0, 44, '#F0B429', .3).sud(234, 502, 508, 0, 44, '#F0B429', .3).sud(234, 452, 508, 40, 45, '#F0B429', .3).sud(234, 479, 481, 0, 40, '#B88A3A', .14);
  const ecrans = (url, x, y, z, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 6.19), new THREE.MeshBasicMaterial({ map: image(url) }));
    m.position.set(x + (ry ? .12 : 0), y, z + (ry ? 0 : .12)); m.rotation.y = ry; groupe.add(m);
    lot.pave(x, y - 3.3, z, ry ? .1 : 8, 6.6, ry ? 8 : .1, '#0C1226');
  };
  ecrans(vortex, P(417), 7.4, P(234) + .1, 0); ecrans(conquest, P(541), 7.4, P(234) + .1, 0);
  ecrans(president, P(582) + .1, 7.4, P(180), Math.PI / 2); ecrans(stellar, P(582) + .1, 7.4, P(82), Math.PI / 2);
  dur(376, 28, 206, 206, 148);

  // ---------- Projets ----------
  lot.plan(26, 384, 200, 176, 70, '#D9822B');
  for (let j = 0; j < 3; j++) {
    const x = P(26 + j * 66.6);
    lot.profil([[0, 0], [6.66, 0], [0, 4.2]], 17.6, '#D9822B', x, 7, P(384));
    lot.profil([[-.1, 4.2], [6.66, -.1], [6.8, .15], [0, 4.5]], 18, '#7FA7C9', x, 7, P(382));
    nuit.pave(x - .06, 7.6, P(472), .1, 2.8, 15, LUMIERE);
  }
  lot.sud(560, 44, 148, 0, 56, '#3A2410');
  const caisses = ['#FFFFFF', FEUILLE, '#F0B429', '#C4553B', '#7FA7C9'];
  for (let j = 0; j < 17; j++) {                                                            // une caisse par projet, comme sur le plan
    const rang = Math.floor(j / 6), k = j % 6;
    lot.pave(P(56 + k * 16), .4 + rang * 1.7, P(560) + .5, 1.3, 1.25, .9, caisses[(j * 2 + rang) % 5]);
    if (!k) lot.pave(P(96), .22 + rang * 1.7, P(560) + .5, 9.8, .16, 1, '#8A6242');
  }
  nuit.sud(560, 164, 204, 0, 44, LUMIERE).est(226, 410, 440, 20, 50, LUMIERE).est(226, 470, 500, 20, 50, LUMIERE);
  lot.sud(560, 183, 185, 0, 44, '#8A5A22', .14).sud(560, 160, 208, 44, 48, '#8A5A22', 1.2);
  dur(26, 384, 200, 176, 112); murs.boite(P(44), P(560), P(148), P(560) + 1, 5.6);

  // ---------- StudioGLSC : couleurs de la charte, logo officiel tel quel ----------
  const bleu = '#2447D6';
  lot.plan(392, 392, 170, 166, 96, '#FFFFFF').plan(392, 392, 170, 166, 5, '#E3E8F4', 96);
  nuit.sud(558, 404, 478, 8, 58, '#DCE4FF').est(562, 404, 470, 10, 58, '#DCE4FF').est(562, 486, 546, 10, 58, '#DCE4FF');
  const vitrine = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 6.6 * 512 / 1344), new THREE.MeshBasicMaterial({ color: '#FFF' }));   // le logo, collé sur la vitre
  vitrine.position.set(P(441), 3.3, P(558) + .2); groupe.add(vitrine);
  lot.sud(558, 494, 528, 0, 56, bleu).sud(558, 521, 524, 24, 32, '#FFFFFF', .2);
  for (let j = 0; j < 10; j++) lot.profil([[0, 0], [2.4, -1.6], [2.4, -1.8], [0, -.2]], 1.7, j % 2 ? '#FFFFFF' : bleu, P(392 + (j + 1) * 17) - .0, 7.8, P(558), -Math.PI / 2);
  const enseigne = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#FFF' }));     // un panneau : toujours de face, jamais penché
  const dessin = new Image();
  dessin.onload = () => {
    const c = document.createElement('canvas'), x = c.getContext('2d'), m = 128, w = 1088;      // marge : une demi-hauteur de logo
    c.width = w + m * 2; c.height = 256 + m * 2;
    x.fillStyle = '#FFF'; x.fillRect(0, 0, c.width, c.height); x.drawImage(dessin, m, m, w, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    for (const o of [enseigne, vitrine]) { o.material.map = t; o.material.needsUpdate = true; }
  };
  dessin.src = logo;
  enseigne.scale.set(6 * 1344 / 512, 6, 1); enseigne.position.set(P(477), 15.3, P(475)); groupe.add(enseigne);
  lot.pave(P(477), 9.6, P(475), .5, 3.4, .5, '#C9CED8');
  dur(392, 392, 170, 166, 100);

  // ---------- Boîte aux lettres, bancs, lampadaires ----------
  lot.pave(P(362), 0, P(248), .5, 1.2, .5, ROUTE).pave(P(362), 1.2, P(248), 1.5, 1.9, 1.3, '#FFCB05').pave(P(362), 2.4, P(248) + .66, 1, .22, .06, MARINE);
  murs.boite(P(362) - .75, P(248) - .65, P(362) + .75, P(248) + .65, 3.1);
  for (const [x, z, r] of [[-15, 36, 0], [-5, 36, 0], [9, 36, 0], [22, 36, 0], [-31, -31, 1], [-16, -29, 0]]) {
    const w = r ? .9 : 3, d = r ? 3 : .9;
    lot.pave(x, .55, z, w, .18, d, '#8A5A22'); for (const s of [-1, 1]) lot.pave(x + (r ? 0 : s * 1.2), 0, z + (r ? s * 1.2 : 0), .25, .55, .25, MARINE);
    murs.boite(x - w / 2, z - d / 2, x + w / 2, z + d / 2, .73);
  }
  for (const [x, z] of [[-6, -6], [6, 6], [-6, 22], [6, 27], [-6, -24], [6, -28], [-24, 6], [25, -6], [-34, -6], [36, 6], [-24, 29.2], [-6, 38], [27, 29.2]]) {
    lot.cylindre(x, 0, z, .12, .18, 5.6, MARINE, 6).cylindre(x, 5.5, z, .5, .3, .25, MARINE, 8);
    nuit.boule(x, 6, z, .42, '#FFF3CF'); murs.boite(x - .2, z - .2, x + .2, z + .2, 6);
    const h = lueur('#FFD27A', 13); h.position.set(x, .14, z); halos.push(h); groupe.add(h);
  }

  // ---------- Arbres, mare, parc ----------
  const arbre = (x, z, k = 1, c = FEUILLE) => {
    lot.cylindre(x, 0, z, .2 * k, .32 * k, 2.4 * k, '#6B4A2E', 6).boule(x, 3.6 * k, z, 1.9 * k, c).boule(x + .8 * k, 2.9 * k, z + .5 * k, 1.2 * k, ton(c, .9));
    murs.boite(x - .3 * k, z - .3 * k, x + .3 * k, z + .3 * k, 2.4 * k);
  };
  for (const [X, Y, k, c] of [[238, 150, 1], [366, 14, 1.1], [238, 238, .9, FEUILLE_CLAIRE], [240, 372, 1], [374, 374, 1, FEUILLE_CLAIRE], [582, 384, 1.1], [582, 584, 1.2], [374, 582, 1.1, FEUILLE_CLAIRE], [240, 584, 1.1]]) arbre(P(X), P(Y), k, c);
  for (const [x, z, k, c] of [[-39, -39, 1.4], [-34, -36, 1.1, FEUILLE_CLAIRE], [-27, -39, 1.3], [-12, -38, 1.2, FEUILLE_CLAIRE], [-8, -33, .9], [10, -38, 1.3], [20, -39, 1.1, FEUILLE_CLAIRE], [31, -37, 1.4], [38, -31, 1.1], [39, -20, 1.3, FEUILLE_CLAIRE],
    [38, -10, 1], [38, 12, 1.2, FEUILLE_CLAIRE], [33, 20, 1], [39, 27, 1.3], [-39, 12, 1.3], [-34, 9, .9, FEUILLE_CLAIRE], [-38, 22, 1.1], [-40, 38.5, 1.2, FEUILLE_CLAIRE], [40, 39, 1.1], [30, 12, .9, FEUILLE_CLAIRE], [-9, -9, .8, FEUILLE_CLAIRE]]) arbre(x, z, k, c);
  lot.ajoute(new THREE.CylinderGeometry(6.1, 6.1, .1, 22).scale(1, 1, .62), '#E6DFD0', -23, .03, -33.5).ajoute(new THREE.CylinderGeometry(5.4, 5.4, .1, 22).scale(1, 1, .6), '#5E9FD0', -23, .07, -33.5);
  for (const [x, z] of [[-25, -34], [-21, -32.4], [-22.4, -35]]) lot.cylindre(x, .1, z, .55, .55, .06, FEUILLE_CLAIRE, 7);
  for (let i = 0; i < 90; i++) {                                                            // fleurs, loin des routes et des murs
    const x = hasard(-40, 40), z = hasard(-40, 28);
    if (Math.abs(x) < 6 || Math.abs(z) < 6 || murs.liste.some((o) => x > o.x1 - 1 && x < o.x2 + 1 && z > o.z1 - 1 && z < o.z2 + 1) || Math.hypot(x + 23, (z + 33.5) * 1.6) < 7) continue;
    lot.pave(x, 0, z, .07, .4, .07, FEUILLE).boule(x, .5, z, .17, ['#FFFFFF', '#F0B429', '#E2543A', '#C9B8F2'][i % 4], .7, 0);
  }

  // ---------- Terrain de foot ----------
  const T = { x1: -41, x2: -31, z1: -24, z2: -6.5 };
  lot.pave(-36, 0, -15.2, 10.4, .05, 18, '#7CC274');
  for (const [x, z, w, d] of [[-36, T.z1, 10, .16], [-36, T.z2, 10, .16], [T.x1, -15.25, .16, 17.5], [T.x2, -15.25, .16, 17.5], [-36, -15.25, 10, .16]]) lot.pave(x, .02, z, w, .06, d, '#FFF');
  const buts = [];
  for (const [z, s] of [[T.z1, -1], [T.z2, 1]]) {
    for (const x of [-38, -34]) { lot.cylindre(x, 0, z, .12, .12, 2.4, '#FFF', 6); murs.boite(x - .12, z - .12, x + .12, z + .12, 2.4); }
    lot.pave(-36, 2.4, z, 4.24, .2, .2, '#FFF').pave(-36, 0, z + s * 1.3, 4, 2, .06, '#DDE6EE');
    murs.boite(-38, z + s * 1.3 - .1, -34, z + s * 1.3 + .1, 2);
    buts.push({ x1: -37.9, x2: -34.1, z1: Math.min(z, z + s * 1.2), z2: Math.max(z, z + s * 1.2) });
  }

  // ---------- Caisses à escalader, derrière l'atelier ----------
  for (const [x, z, h, c] of [[-31.5, 20, 1.2, '#C4553B'], [-31.5, 17.8, 2.4, '#F0B429'], [-31.5, 15.6, 3.6, '#7FA7C9'], [-33.7, 15.6, 4.8, '#FFFFFF']]) {
    lot.pave(x, 0, z, 2, h, 2, c); murs.boite(x - 1, z - 1, x + 1, z + 1, h);
  }

  groupe.add(lot.maillage(mat()));
  const vitres = nuit.maillage(new THREE.MeshBasicMaterial({ vertexColors: true }), false);
  groupe.add(vitres);

  // ---------- Panneaux : toujours tournés vers le visiteur ----------
  for (const [texte, x, y, z] of [['CV', P(172), 28.6, P(76)], ['Archives', P(72), 12, P(200)], ['Salle de jeux', P(478), 18, P(140)], ['Projets', P(126), 14, P(500)]]) {
    const { texture, ratio } = ecriteau(texte), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture }));
    s.scale.set(2.3 * ratio, 2.3, 1); s.position.set(x, y, z); groupe.add(s);
  }

  return { groupe, murs, halos, vitres, buts };
}
