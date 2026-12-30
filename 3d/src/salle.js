// L'intérieur de la salle de jeux : les sept bornes de games.glsc.fr, où l'on peut vraiment aller jouer.
import * as THREE from 'three';
import { MARINE, Lot, Obstacles, mat, ton, ecriteau, image, lueur } from './outils.js';
import plus4 from '../../assets/_glsc/salle/plus4.webp';
import president from '../../assets/_glsc/quartier/president.webp';
import petitbac from '../../assets/_glsc/salle/petitbac.webp';
import vortex from '../../assets/_glsc/quartier/vortex.webp';
import conquest from '../../assets/_glsc/quartier/conquest.webp';
import casino from '../../assets/_glsc/salle/casino.webp';
import stellar from '../../assets/_glsc/salle/stellar.webp';

export const OX = 300;                  // la salle est posée loin du quartier, dans le même monde
const JEUX = [['+4', 'plus4', '#B4452C', plus4], ['Le Président', 'president', '#2F7A45', president], ['Petit Bac', 'petitbac', '#2B6CB0', petitbac], ['Vortex', 'vortex', '#B4601A', vortex],
  ['Conquest', 'conquest', '#1F7C80', conquest], ['Casino', 'casino', '#8A6212', casino], ['Stellar', 'stellar', '#6553C9', stellar]];

function borneArcade([nom, , couleur, url]) {
  const g = new THREE.Group(), lot = new Lot(), feu = new Lot();
  lot.pave(0, 0, -.5, 3, .3, 2.4, '#0C1226').pave(0, .3, -.6, 2.8, 1.9, 2, couleur).pave(0, 2.2, -.9, 2.8, 3.2, 1.4, couleur);
  for (const s of [-1, 1]) lot.profil([[0, 0], [1.3, 0], [1.75, 2], [1.2, 2.3], [.7, 5.1], [1.2, 5.4], [1.2, 6.4], [0, 6.4]], .12, ton(couleur, .75), s * 1.46 + (s > 0 ? .06 : .06), .3, -1.6, -Math.PI / 2);
  lot.pave(0, 5.55, -.85, 2.8, 1.15, 1.5, couleur);
  lot.profil([[0, 0], [1.1, -.35], [1.1, -.6], [0, -.6]], 2.8, ton(couleur, 1.25), 1.4, 2.6, -.75, -Math.PI / 2);     // le pupitre
  lot.pave(0, 2.75, -.16, 2.62, 2.35, .08, '#0C1226');
  lot.cylindre(-.65, 2.42, -.15, .05, .05, .5, '#0C1226', 6).boule(-.65, 3, -.15, .16, '#E2543A');
  feu.cylindre(.2, 2.4, -.1, .13, .13, .1, '#F0B429', 8).cylindre(.6, 2.4, -.1, .13, .13, .1, '#4FB36A', 8).cylindre(.4, 2.33, .12, .13, .13, .1, '#7FB9E6', 8);
  g.add(lot.maillage(mat()), feu.maillage(new THREE.MeshBasicMaterial({ vertexColors: true }), false));
  const ecran = new THREE.Mesh(new THREE.PlaneGeometry(2.46, 2), new THREE.MeshBasicMaterial({ map: image(url) }));
  ecran.position.set(0, 3.95, -.1); g.add(ecran);
  const { texture } = ecriteau(nom, { fond: LUM, encre: MARINE, corps: nom.length > 9 ? 62 : 76, graisse: 800, marge: nom.length > 9 ? 20 : 60, rayon: 0 });
  const w = texture.image.width / texture.image.height * .92, fronton = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(2.7, w), .92), new THREE.MeshBasicMaterial({ map: texture }));
  const fond = new THREE.Mesh(new THREE.PlaneGeometry(2.74, .96), new THREE.MeshBasicMaterial({ color: LUM }));
  fond.position.set(0, 6.12, -.09); fronton.position.set(0, 6.12, -.08); g.add(fond, fronton);
  const h = lueur(ton(couleur, 1.5), 6.5); h.position.set(0, .06, 1.9); g.add(h);
  return g;
}
const LUM = '#FFE6A8';

export function salle() {
  const groupe = new THREE.Group(), lot = new Lot(), feu = new Lot(), murs = new Obstacles(), bornes = [];
  groupe.position.x = OX;
  const L = 17, F = -10, D = 9;         // demi-largeur, mur du fond, seuil
  for (let i = 0; i < 17; i++) for (let j = 0; j < 10; j++) lot.pave(-L + 1 + i * 2, -.2, F + 1 + j * 2 - .5, 2, .2, 2, (i + j) % 2 ? '#5446A0' : '#4A3D92');
  lot.pave(0, 0, F - .5, L * 2 + 1, 10, .6, '#3E3478').pave(0, 0, F - .15, L * 2, .5, .12, '#F0B429');
  for (const s of [-1, 1]) lot.pave(s * (L + .25), 0, (F + D) / 2, .5, 10, D - F, '#372D6C').pave(s * (L - .06), 0, (F + D) / 2, .12, .5, D - F, '#F0B429');
  lot.pave(0, 7.6, F - .1, L * 2, .16, .3, '#2B2350').pave(0, 9.5, F - .1, L * 2, .16, .3, '#2B2350');
  for (let i = 0; i < 26; i++) feu.boule(-L + .8 + i * 1.3, 7.85, F + .1, .13, LUM, 1, 0).boule(-L + .8 + i * 1.3, 9.35, F + .1, .13, LUM, 1, 0);
  lot.pave(0, -.19, D - 1.2, 5, .22, 1.6, '#C4553B');                                      // le paillasson, vers la sortie
  const { texture, ratio } = ecriteau('La salle de jeux', { fond: '#2B2350', encre: LUM, corps: 80, graisse: 800 });
  const titre = new THREE.Mesh(new THREE.PlaneGeometry(1.35 * ratio, 1.35), new THREE.MeshBasicMaterial({ map: texture }));
  titre.position.set(0, 8.62, F + .02); groupe.add(titre);

  JEUX.forEach((jeu, i) => {
    const a = (i - 3) / 3, b = borneArcade(jeu), x = a * 13.6, z = F + 2.4 + a * a * 5.2, ry = -a * 1.05;
    b.position.set(x, 0, z); b.rotation.y = ry; groupe.add(b);
    murs.boite(OX + x - 1.5, z - 1.7, OX + x + 1.5, z + .7, 7);
    bornes.push({ nom: jeu[0], url: `https://${jeu[1]}.glsc.fr`, x: OX + x + Math.sin(ry) * 1.9, z: z + Math.cos(ry) * 1.9 });
  });
  murs.boite(OX - L - 2, F - 2, OX + L + 2, F + .2, 10); murs.boite(OX - L - 2, F, OX - L, D + 3, 10); murs.boite(OX + L, F, OX + L + 2, D + 3, 10);
  murs.boite(OX - L, D, OX + L, D + 2, 2);
  groupe.add(lot.maillage(mat()), feu.maillage(new THREE.MeshBasicMaterial({ vertexColors: true }), false));
  return { groupe, murs, bornes, entree: { x: OX, z: D - 2.6 }, sortie: { x: OX, z: D - 1.1 } };
}
