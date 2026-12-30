// Outils de construction : tout ce qui ne bouge pas est fondu en un seul maillage, pour rester fluide sur téléphone.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Le plan de glsc.fr (tools/build-quartier.py) fait 600 × 600, croisement en 306 : mêmes cotes ici, divisées par dix.
export const P = (v) => v / 10 - 30.6;
export const MARINE = '#16213F', LUMIERE = '#FFE6A8';

export const ton = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
export const hasard = (a, b) => a + Math.random() * (b - a);
export const borne = (v, a, b) => Math.min(b, Math.max(a, v));
export const vers = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));   // se rapproche de b, quel que soit le nombre d'images par seconde
export const versAngle = (a, b, k, dt) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * (1 - Math.exp(-k * dt));

export class Lot {
  constructor() { this.geos = []; }
  ajoute(geo, couleur, x = 0, y = 0, z = 0, ry = 0) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    for (const nom of Object.keys(g.attributes)) if (nom !== 'position' && nom !== 'normal') g.deleteAttribute(nom);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    const c = new THREE.Color(couleur), n = g.attributes.position.count, t = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(t, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(t, 3));
    this.geos.push(g);
    return this;
  }
  /** Pavé posé en (x, y, z), centré en x et z. */
  pave(x, y, z, w, h, d, couleur, ry = 0) { return this.ajoute(new THREE.BoxGeometry(w, h, d), couleur, x, y + h / 2, z, ry); }
  /** Pavé aux cotes du plan : coin (X, Y), largeur, profondeur, hauteur, altitude. */
  plan(X, Y, W, D, H, couleur, Z = 0) { return this.pave(P(X + W / 2), Z / 10, P(Y + D / 2), W / 10, H / 10, D / 10, couleur); }
  /** Panneau plaqué sur une façade, sud (face à +z) ou est (face à +x). */
  sud(Y, a, b, z0, z1, couleur, ep = .08) { return this.pave(P((a + b) / 2), z0 / 10, P(Y) + ep / 2, (b - a) / 10, (z1 - z0) / 10, ep, couleur); }
  est(X, a, b, z0, z1, couleur, ep = .08) { return this.pave(P(X) + ep / 2, z0 / 10, P((a + b) / 2), ep, (z1 - z0) / 10, (b - a) / 10, couleur); }
  /** Forme dessinée dans le plan (x, y), étirée sur `long` vers +z. */
  profil(points, long, couleur, x, y, z, ry = 0) {
    const s = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b)));
    return this.ajoute(new THREE.ExtrudeGeometry(s, { depth: long, bevelEnabled: false }), couleur, x, y, z, ry);
  }
  cylindre(x, y, z, r1, r2, h, couleur, cotes = 10) { return this.ajoute(new THREE.CylinderGeometry(r1, r2, h, cotes), couleur, x, y + h / 2, z); }
  boule(x, y, z, r, couleur, sy = 1, detail = 1) { return this.ajoute(new THREE.IcosahedronGeometry(r, detail).scale(1, sy, 1), couleur, x, y, z); }
  maillage(matiere, ombre = true) {
    const m = new THREE.Mesh(mergeGeometries(this.geos), matiere);
    this.geos = [];
    m.castShadow = m.receiveShadow = ombre;
    return m;
  }
}

export const mat = () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
export const uni = (couleur) => new THREE.MeshLambertMaterial({ color: couleur });

/** Texte sur un panneau plein, en texture. */
export function ecriteau(texte, { fond = MARINE, encre = '#FFF', corps = 64, graisse = 700, marge = 34, rayon = 14 } = {}) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), police = `${graisse} ${corps}px Onest, sans-serif`;
  x.font = police;
  c.width = Math.ceil(x.measureText(texte).width) + marge * 2; c.height = Math.round(corps * 1.6);
  x.fillStyle = fond; x.beginPath(); x.roundRect(0, 0, c.width, c.height, rayon); x.fill();
  x.font = police; x.fillStyle = encre; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(texte, c.width / 2, c.height * .53);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { texture: t, ratio: c.width / c.height };
}

export function image(url, rendu) {
  const t = new THREE.TextureLoader().load(url, rendu);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Halo rond et doux, pour les lampadaires et les écrans. */
let halo;
export function lueur(couleur, taille) {
  if (!halo) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.4, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    halo = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(taille, taille), new THREE.MeshBasicMaterial({ map: halo, color: couleur, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

// ---------- Collisions : des boîtes droites, avec un dessus sur lequel on peut marcher ----------
export class Obstacles {
  constructor() { this.liste = []; }
  boite(x1, z1, x2, z2, haut = 99, bas = 0) { const o = { x1, z1, x2, z2, haut, bas }; this.liste.push(o); return o; }
  plan(X, Y, W, D, H) { return this.boite(P(X), P(Y), P(X + W), P(Y + D), H / 10); }
  /** Hauteur du sol sous un corps situé à la hauteur y. */
  sol(x, z, y, r = .3) {
    let h = 0;
    for (const o of this.liste) if (x > o.x1 - r && x < o.x2 + r && z > o.z1 - r && z < o.z2 + r && o.haut <= y + .45 && o.haut > h) h = o.haut;
    return h;
  }
  /** Repousse un cercle hors des boîtes plus hautes que son pas. Renvoie la normale du dernier choc. */
  pousse(p, r, y) {
    let choc = null;
    for (const o of this.liste) {
      if (o.haut <= y + .45 || o.bas > y + 1.8) continue;
      const cx = borne(p.x, o.x1, o.x2), cz = borne(p.z, o.z1, o.z2), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      if (d > 1e-4) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; choc = { x: dx / d, z: dz / d }; }
      else {                                                    // au milieu de la boîte : on sort par le côté le plus proche
        const s = [[p.x - o.x1, -1, 0], [o.x2 - p.x, 1, 0], [p.z - o.z1, 0, -1], [o.z2 - p.z, 0, 1]].sort((a, b) => a[0] - b[0])[0];
        p.x += s[1] * (s[0] + r); p.z += s[2] * (s[0] + r); choc = { x: s[1], z: s[2] };
      }
    }
    return choc;
  }
  /** Part du segment a → b libre de tout mur (la caméra ne traverse pas les bâtiments). */
  libre(a, b, marge = .4) {
    let t = 1;
    for (const o of this.liste) {
      if (o.haut < 3 || o.x2 - o.x1 < 2.5) continue;                       // un poteau ou un tronc ne gêne pas
      let t0 = 0, t1 = 1;
      for (const [p, q, mn, mx] of [[a.x, b.x, o.x1 - marge, o.x2 + marge], [a.y, b.y, o.bas, o.haut + marge], [a.z, b.z, o.z1 - marge, o.z2 + marge]]) {
        const d = q - p;
        if (Math.abs(d) < 1e-6) { if (p < mn || p > mx) { t0 = 2; break; } continue; }
        const u = (mn - p) / d, v = (mx - p) / d;
        t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
      }
      if (t0 < t1 && t0 > 0) t = Math.min(t, t0);
    }
    return t;
  }
}
