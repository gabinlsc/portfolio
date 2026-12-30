// Ceux qui bougent : le visiteur, le chat, les voitures, les pigeons, le ballon.
import * as THREE from 'three';
import { Lot, mat, uni, ton, hasard, vers, versAngle } from './outils.js';

export const TENUES = [
  { haut: '#2447D6', bas: '#121C4E', cheveux: '#5A3420', peau: '#F2C9A0' }, { haut: '#C4553B', bas: '#3A2410', cheveux: '#16181F', peau: '#8D5A3A' },
  { haut: '#F0B429', bas: '#16213F', cheveux: '#B4641A', peau: '#F6D7B8' }, { haut: '#2F7A45', bas: '#E6DFD0', cheveux: '#3A2410', peau: '#C98F62' },
  { haut: '#6553C9', bas: '#2B2350', cheveux: '#D9C08A', peau: '#F2C9A0' }, { haut: '#FFFFFF', bas: '#C4553B', cheveux: '#C9CED8', peau: '#E8B98E' }];

export function visiteur() {
  const g = new THREE.Group(), corps = new THREE.Group(), m = { haut: uni('#FFF'), bas: uni('#FFF'), cheveux: uni('#FFF'), peau: uni('#FFF'), noir: uni('#16181F') };
  const pose = (geo, matiere, x, y, z, parent = corps) => { const o = new THREE.Mesh(geo, matiere); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  g.add(corps);
  pose(new THREE.CylinderGeometry(.3, .42, .86, 14), m.haut, 0, 1.13, 0).scale.z = .78;
  pose(new THREE.SphereGeometry(.31, 14, 8), m.haut, 0, 1.55, 0).scale.set(1, .5, .78);
  const tete = new THREE.Group(); tete.position.y = 2; corps.add(tete);
  pose(new THREE.SphereGeometry(.42, 18, 14), m.peau, 0, 0, 0, tete);
  pose(new THREE.SphereGeometry(.46, 18, 10, 0, Math.PI * 2, 0, 1.45), m.cheveux, 0, .05, -.05, tete).rotation.x = -.42;
  for (const [x, y, z, r] of [[-.2, .36, .2, .17], [.06, .42, .2, .2], [.27, .3, .14, .15]]) pose(new THREE.SphereGeometry(r, 10, 8), m.cheveux, x, y, z, tete);
  for (const s of [-1, 1]) pose(new THREE.SphereGeometry(.048, 8, 8), m.noir, s * .15, .02, .4, tete);
  const membre = (x, y, r, long, matiere, bout, zb) => {
    const p = new THREE.Group(); p.position.set(x, y, 0); corps.add(p);
    pose(new THREE.CapsuleGeometry(r, long, 4, 8), matiere, 0, -long / 2, 0, p);
    const b = pose(new THREE.SphereGeometry(r * 1.2, 10, 8), bout, 0, -long - r * .5, zb, p); if (zb) b.scale.set(1.05, .75, 1.6);
    return p;
  };
  const brasG = membre(-.42, 1.5, .115, .52, m.haut, m.peau, 0), brasD = membre(.42, 1.5, .115, .52, m.haut, m.peau, 0);
  const jambeG = membre(-.18, .78, .15, .5, m.bas, m.noir, .07), jambeD = membre(.18, .78, .15, .5, m.bas, m.noir, .07);
  brasG.rotation.z = -.16; brasD.rotation.z = .16;
  let phase = 0, salut = 0, ecrase = 0;
  return {
    groupe: g,
    habille(i) { const t = TENUES[i % TENUES.length]; for (const k in t) m[k].color.set(t[k]); },
    salue() { salut = 1.4; },
    atterrit(v) { ecrase = Math.min(.35, v * .018); },
    anime(dt, vitesse, enLair) {
      phase += dt * (3 + vitesse * 1.25);
      const a = Math.min(1, vitesse / 6) * .85, s = Math.sin(phase);
      const cible = enLair ? [-1, -1, .5, -.6] : [s * a, -s * a, -s * a, s * a];
      [brasG, brasD, jambeG, jambeD].forEach((p, i) => { p.rotation.x = vers(p.rotation.x, cible[i], 18, dt); });
      salut = Math.max(0, salut - dt);
      brasD.rotation.z = vers(brasD.rotation.z, salut ? 2.6 + Math.sin(salut * 16) * .3 : .16, 14, dt);
      ecrase = vers(ecrase, 0, 9, dt);
      corps.scale.set(1 + ecrase * .5, 1 - ecrase, 1 + ecrase * .5);
      corps.position.y = Math.abs(Math.cos(phase)) * a * .08 + (vitesse < .3 ? Math.sin(performance.now() / 600) * .008 : 0);
      corps.rotation.x = vers(corps.rotation.x, a * .12, 8, dt);
    },
  };
}

export function matou() {
  const g = new THREE.Group(), corps = new THREE.Group(), noir = uni('#15151A'), or = new THREE.MeshBasicMaterial({ color: '#FFD84D' }), pupille = new THREE.MeshBasicMaterial({ color: '#111' });
  const pose = (geo, matiere, x, y, z, parent) => { const o = new THREE.Mesh(geo, matiere); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  g.add(corps);
  const tronc = new THREE.Group(); tronc.position.set(0, .42, -.3); corps.add(tronc);
  pose(new THREE.SphereGeometry(.28, 14, 10), noir, 0, .04, .3, tronc).scale.set(.92, .95, 1.65);
  const tete = new THREE.Group(); tete.position.set(0, .28, .82); tronc.add(tete);
  pose(new THREE.SphereGeometry(.29, 16, 12), noir, 0, 0, 0, tete).scale.set(1.12, .95, .95);
  const yeux = [];
  for (const s of [-1, 1]) {
    pose(new THREE.ConeGeometry(.12, .26, 4), noir, s * .19, .28, -.02, tete).rotation.set(0, Math.PI / 4, -s * .22);
    const o = new THREE.Group(); o.position.set(s * .125, .03, .245); tete.add(o); yeux.push(o);
    pose(new THREE.SphereGeometry(.078, 10, 8), or, 0, 0, 0, o).scale.z = .45; pose(new THREE.SphereGeometry(.05, 8, 8), pupille, 0, 0, .028, o).scale.set(.5, 1, .35);
  }
  const queue = new THREE.Group(); queue.position.set(0, .14, -.12); tronc.add(queue);
  pose(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0, .1, -.3], [0, .42, -.46], [0, .75, -.38], [0, .95, -.5]].map((p) => new THREE.Vector3(...p))), 14, .065, 7), noir, 0, 0, 0, queue);
  const pattes = [];
  for (const [x, z] of [[-.15, .4], [.15, .4], [-.15, -.24], [.15, -.24]]) { const p = new THREE.Group(); p.position.set(x, .36, z); corps.add(p); pose(new THREE.CapsuleGeometry(.07, .24, 3, 7), noir, 0, -.17, 0, p); pattes.push(p); }
  const couronne = new THREE.Group(); couronne.position.set(0, .3, 0); couronne.visible = false; tete.add(couronne);
  const orMat = new THREE.MeshLambertMaterial({ color: '#F0B429', side: THREE.DoubleSide });
  pose(new THREE.CylinderGeometry(.17, .15, .12, 10, 1, true), orMat, 0, 0, 0, couronne);
  for (let i = 0; i < 5; i++) pose(new THREE.ConeGeometry(.05, .13, 4), orMat, Math.cos(i * 1.257) * .15, .11, Math.sin(i * 1.257) * .15, couronne);
  let phase = 0, cligne = 2;
  return {
    groupe: g, couronne, tete,
    anime(dt, vitesse, assis) {
      phase += dt * (2 + vitesse * 2.2);
      const a = Math.min(1, vitesse / 4) * .75;
      pattes.forEach((p, i) => { p.rotation.x = vers(p.rotation.x, assis ? (i > 1 ? -1.3 : 0) : Math.sin(phase + (i % 3 ? Math.PI : 0)) * a, 14, dt); });
      tronc.rotation.x = vers(tronc.rotation.x, assis ? -.55 : 0, 8, dt);
      for (const p of pattes.slice(0, 2)) { p.position.y = vers(p.position.y, assis ? .46 : .36, 8, dt); p.position.z = vers(p.position.z, assis ? .2 : .4, 8, dt); p.scale.y = vers(p.scale.y, assis ? 1.28 : 1, 8, dt); }
      tronc.position.y = vers(tronc.position.y, assis ? .24 : .42, 8, dt);
      tete.rotation.x = vers(tete.rotation.x, assis ? .55 : 0, 8, dt);
      queue.rotation.set(assis ? .7 : 0, 0, Math.sin(performance.now() / 500) * .35);
      cligne -= dt; if (cligne < -.13) cligne = hasard(1.5, 5);
      for (const o of yeux) o.scale.y = cligne < 0 ? .1 : 1;
    },
  };
}

export function voiture(couleur, axe, sens = 1) {
  const g = new THREE.Group(), lot = new Lot(), feu = new Lot(), L = 36, R = 1.75;
  lot.pave(0, .35, 0, 2.3, 1, 4.6, couleur).pave(0, 1.35, -.25, 1.95, .95, 2.5, '#DCE8F5').pave(0, 2.25, -.25, 2.05, .14, 2.6, couleur);
  for (const x of [-1.05, 1.05]) for (const z of [-1.4, 1.4]) lot.ajoute(new THREE.CylinderGeometry(.46, .46, .3, 12).rotateZ(Math.PI / 2), '#16181F', x, .46, z).ajoute(new THREE.CylinderGeometry(.2, .2, .34, 8).rotateZ(Math.PI / 2), '#C9CED8', x, .46, z);
  for (const x of [-.75, .75]) { feu.pave(x, .85, 2.3, .4, .28, .06, '#FFF3CF').pave(x, .85, -2.3, .4, .28, .06, '#E2543A'); }
  g.add(lot.maillage(mat()), feu.maillage(new THREE.MeshBasicMaterial({ vertexColors: true }), false));
  // Un aller, un demi-tour au bout de la route, un retour.
  const tour = 2 * (2 * L + Math.PI * R);
  const ou = (s) => {
    s = ((s % tour) + tour) % tour;
    const demi = Math.PI * R; let u, v, a;
    if (s < 2 * L) { u = -L + s; v = R; a = 0; } else if (s < 2 * L + demi) { const t = (s - 2 * L) / R; u = L + Math.sin(t) * R; v = Math.cos(t) * R; a = t; }
    else if (s < 4 * L + demi) { u = L - (s - 2 * L - demi); v = -R; a = Math.PI; } else { const t = (s - 4 * L - demi) / R; u = -L - Math.sin(t) * R; v = -Math.cos(t) * R; a = Math.PI + t; }
    return axe === 'x' ? { x: u, z: v, cap: Math.PI / 2 + a } : { x: -v, z: u, cap: a };
  };
  const etat = { groupe: g, x: 0, z: 0, s: sens * 40, v: 0, bloque: 0, klaxon: 0 };
  etat.avance = (dt, gens) => {
    const ici = ou(etat.s), fx = Math.sin(ici.cap), fz = Math.cos(ici.cap);
    let stop = false, pieton = false;
    for (const p of gens) {
      const dx = p.x - ici.x, dz = p.z - ici.z, devant = dx * fx + dz * fz, cote = Math.abs(dx * fz - dz * fx);
      if (devant > 0 && devant < (p.auto ? 8 : 6.5) && cote < (p.auto ? 2.9 : 1.9) && !(p.y > 1.3)) { stop = true; if (p.moi) pieton = true; }
    }
    etat.v = vers(etat.v, stop ? 0 : 7, stop ? 7 : 1.2, dt); if (stop && etat.v < .1) etat.v = 0;
    etat.s += etat.v * dt;
    etat.bloque = pieton ? etat.bloque + dt : 0;
    const p = ou(etat.s);
    etat.x = p.x; etat.z = p.z; g.position.set(p.x, .06, p.z); g.rotation.y = p.cap; etat.cap = p.cap;
  };
  etat.avance(0, []);
  return etat;
}

export function pigeons(n) {
  const gris = uni('#8A93A8'), clair = uni('#C9CED8'), orange = uni('#E08A2E'), corpsG = new THREE.SphereGeometry(.17, 9, 7), aileG = new THREE.BoxGeometry(.34, .03, .22);
  const groupe = new THREE.Group(), liste = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group(), c = new THREE.Mesh(corpsG, gris), t = new THREE.Mesh(corpsG, clair), b = new THREE.Mesh(new THREE.ConeGeometry(.03, .1, 4).rotateX(Math.PI / 2), orange), ailes = [-1, 1].map((s) => { const p = new THREE.Group(), a = new THREE.Mesh(aileG, gris); a.position.x = s * .17; p.position.set(s * .1, .28, 0); p.add(a); g.add(p); return p; });
    c.position.y = .2; c.scale.set(.9, .85, 1.4); t.position.set(0, .4, .2); t.scale.setScalar(.55); b.position.set(0, .39, .32); c.castShadow = true;
    g.add(c, t, b); groupe.add(g);
    liste.push({ g, ailes, x: 14 + hasard(-3, 3), z: 32 + hasard(-2.4, 2.4), y: 0, cap: hasard(0, 6), vol: 0, pause: hasard(0, 3), bx: 0, bz: 0 });
  }
  return {
    groupe,
    anime(dt, gens) {
      for (const p of liste) {
        const peur = gens.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < 3.2);
        if (!p.vol && peur) { p.vol = 1; const a = Math.atan2(p.x - peur.x, p.z - peur.z) + hasard(-.5, .5); p.bx = Math.max(-28, Math.min(28, p.x + Math.sin(a) * 13)); p.bz = hasard(29.5, 35.5); }
        if (p.vol) {
          const dx = p.bx - p.x, dz = p.bz - p.z, d = Math.hypot(dx, dz);
          p.cap = versAngle(p.cap, Math.atan2(dx, dz), 6, dt); const v = Math.min(9, d * 2 + 1) * dt / (d || 1);
          p.x += dx * v; p.z += dz * v; p.y = vers(p.y, d > 4 ? 4.5 : 0, 2.6, dt);
          if (d < .4 && p.y < .15) { p.vol = 0; p.y = 0; p.pause = hasard(1, 3); }
          p.ailes.forEach((a, i) => { a.rotation.z = Math.sin(performance.now() / 45) * (i ? 1 : -1); a.scale.x = 1; });
        } else {
          p.pause -= dt; if (p.pause < 0) { p.pause = hasard(.6, 3); p.cap += hasard(-1.4, 1.4); }
          if (p.pause > 1.4) { p.x += Math.sin(p.cap) * dt * .5; p.z = Math.max(29, Math.min(36, p.z + Math.cos(p.cap) * dt * .5)); }
          p.ailes.forEach((a, i) => { a.rotation.z = (i ? -1 : 1) * 1.35; a.scale.x = .5; });
        }
        p.g.position.set(p.x, p.y + (p.vol ? 0 : Math.abs(Math.sin(p.pause * 9)) * .03), p.z); p.g.rotation.set(!p.vol && p.pause < .9 ? .5 : 0, p.cap, 0, 'YXZ');
      }
    },
  };
}

export function sardine() {
  const g = new THREE.Group(), lot = new Lot(), s = new THREE.SphereGeometry(.3, 12, 8);
  lot.ajoute(s.clone().scale(.45, .75, 1.7), '#7FB9E6').ajoute(new THREE.ConeGeometry(.3, .42, 4).rotateX(Math.PI / 2).scale(.3, 1, 1), '#2F7FC9', 0, 0, -.6).ajoute(new THREE.SphereGeometry(.055, 6, 6), '#16181F', .12, .06, .32).ajoute(new THREE.SphereGeometry(.055, 6, 6), '#16181F', -.12, .06, .32);
  g.add(lot.maillage(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#26506E' })));
  return g;
}

export function ballon() {
  const lot = new Lot(), g = new THREE.IcosahedronGeometry(.45, 2);
  lot.ajoute(g, '#FFFFFF');
  for (const v of new THREE.IcosahedronGeometry(1, 0).attributes.position.array.reduce((l, x, i, t) => (i % 3 ? l : [...l, [x, t[i + 1], t[i + 2]]]), [])) lot.ajoute(new THREE.IcosahedronGeometry(.14, 0), '#16181F', v[0] * .36, v[1] * .36, v[2] * .36);
  return lot.maillage(mat());
}
