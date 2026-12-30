// 3d.glsc.fr : le quartier de glsc.fr, en vrai. Boucle de jeu, commandes, caméra, portes.
import * as THREE from 'three';
import { ville, BORD } from './ville.js';
import { salle, OX } from './salle.js';
import { visiteur, matou, voiture, pigeons, sardine, ballon, TENUES } from './etres.js';
import { P, borne, vers, versAngle, hasard, Lot, mat } from './outils.js';
import onest from '../../assets/_glsc/fonts/onest-latin-variable.woff2';

const $ = (id) => document.getElementById(id);
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const garde = { lit(k, d) { try { return JSON.parse(localStorage.getItem('quartier3d.' + k)) ?? d; } catch { return d; } }, met(k, v) { try { localStorage.setItem('quartier3d.' + k, JSON.stringify(v)); } catch { /* navigation privée */ } } };

async function ouvre() {
  const police = new FontFace('Onest', `url(${onest})`, { weight: '100 900' });
  document.fonts.add(police);
  await police.load().catch(() => {});

  let rendu;
  try { rendu = new THREE.WebGLRenderer({ canvas: $('monde'), antialias: true, powerPreference: 'high-performance' }); } catch { $('secours').hidden = false; return; }
  const tactile = matchMedia('(pointer: coarse)').matches;
  let finesse = Math.min(devicePixelRatio || 1, tactile ? 1.6 : 2);
  rendu.setPixelRatio(finesse);
  rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFShadowMap;

  const monde = new THREE.Scene(), oeil = new THREE.PerspectiveCamera(46, 1, .3, 420);
  const taille = () => { rendu.setSize(innerWidth, innerHeight, false); oeil.aspect = innerWidth / innerHeight; oeil.fov = innerWidth < innerHeight ? 58 : 46; oeil.updateProjectionMatrix(); };
  addEventListener('resize', taille); taille();

  // ---------- Ciel et lumière ----------
  const JOUR = { haut: '#5FA8DE', bas: '#CFE6F5', astre: '#FFF4DC', soleil: 2.3, sol: '#CBD6C0', ambiance: '#FFFFFF', fond: 2.5, vitres: '#C9D3E2', halo: 0, etoiles: 0, lampe: 0, hauteur: 46 };
  const SOIR = { haut: '#5A6FB5', bas: '#FFC58F', astre: '#FFB46B', soleil: 2.3, sol: '#B79C92', ambiance: '#FFE3D0', fond: 1.95, vitres: '#FFFFFF', halo: .35, etoiles: .15, lampe: 4, hauteur: 17 };
  const NUIT = { haut: '#0E1534', bas: '#2B3A6E', astre: '#9FB4FF', soleil: .8, sol: '#39426B', ambiance: '#93A6EA', fond: 1.35, vitres: '#FFFFFF', halo: .85, etoiles: 1, lampe: 16, hauteur: 40 };
  const HEURES = [['Jour', JOUR], ['Soir', SOIR], ['Nuit', NUIT]];
  const h = new Date().getHours();
  let heure = h >= 9 && h < 17 ? 0 : (h >= 7 && h < 20) ? 1 : 2;
  const air = { ...HEURES[heure][1] };
  for (const k of ['haut', 'bas', 'astre', 'sol', 'ambiance', 'vitres']) air[k] = new THREE.Color(air[k]);
  const ciel = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { haut: { value: air.haut }, bas: { value: air.bas } },
    vertexShader: 'varying float y; void main(){ y = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 haut; uniform vec3 bas; varying float y; void main(){ gl_FragColor = vec4(mix(bas, haut, smoothstep(-.25, .55, y)), 1.); \n#include <colorspace_fragment>\n }' }));
  monde.add(ciel);
  const pts = new Float32Array(900); for (let i = 0; i < 300; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(280); v.y = Math.abs(v.y) * .9 + 12; v.toArray(pts, i * 3); }
  const etoiles = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pts, 3)), new THREE.PointsMaterial({ color: '#FFF', size: 2.2, sizeAttenuation: false, transparent: true, depthWrite: false }));
  monde.add(etoiles);
  const soleil = new THREE.DirectionalLight('#FFF', 2), fond = new THREE.HemisphereLight('#FFF', '#888', 1.5), lampe = new THREE.PointLight('#FFD9A0', 0, 13, 1.4);
  soleil.castShadow = true; soleil.shadow.mapSize.setScalar(tactile ? 1024 : 2048); soleil.shadow.bias = -.0006; soleil.shadow.normalBias = .05;
  Object.assign(soleil.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 150 });
  monde.add(soleil, soleil.target, fond, lampe);
  const nuages = new THREE.Group();
  for (let i = 0; i < 16; i++) {
    const lot = new Lot(), n = 3 + i % 3;
    for (let j = 0; j < n; j++) lot.boule((j - n / 2) * 3.4, 0, hasard(-1, 1), hasard(2.2, 3.4), '#FFFFFF', .55);
    const m = lot.maillage(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: '#FFFFFF', emissiveIntensity: .25 }), false), a = 1.75 + i / 15 * 4.35 + hasard(-.1, .1), d = hasard(62, 130);
    m.position.set(Math.cos(a) * d, i % 2 ? hasard(20, 46) : hasard(-26, -6), Math.sin(a) * d); m.rotation.y = hasard(0, 3); m.scale.setScalar(hasard(.8, 1.7)); nuages.add(m);
  }
  monde.add(nuages);

  // ---------- Le décor et ses habitants ----------
  const dehors = ville(), dedans = salle();
  dedans.groupe.visible = false;
  const rue = new THREE.Group(); rue.add(dehors.groupe);
  const autos = [voiture('#C4553B', 'x', 1), voiture('#F0B429', 'z', 2.2)], volee = pigeons(9), balle = ballon();
  rue.add(...autos.map((a) => a.groupe), volee.groupe, balle);
  const moi = visiteur(), chat = matou();
  monde.add(rue, dedans.groupe, moi.groupe, chat.groupe);
  let tenue = garde.lit('tenue', 0); moi.habille(tenue);

  const j = { x: -1.5, y: 0, z: 37, vx: 0, vz: 0, vy: 0, cap: Math.PI, sol: true, moi: true };
  const c = { x: 2.2, y: 0, z: 34.2, cap: -.4, v: 0, etat: 'assis', temps: 6, but: null, suit: 0 };
  const b = { x: -36, y: .45, z: -15.2, vx: 0, vy: 0, vz: 0 };
  const vue = { lacet: 0, hauteur: .36, recul: 13.5, cible: new THREE.Vector3(j.x, 2, j.z), libre: 0, dist: 13.5 };
  let marche = 0, ici = 'rue', but = null, sautDemande = 0, intro = calme ? 0 : 3.2, joue = false, buts = 0;
  try {                                                                                    // retour en arrière depuis une porte : on reprend où on était
    const r = performance.getEntriesByType('navigation')[0]?.type !== 'navigate' && JSON.parse(sessionStorage.getItem('quartier3d.ici'));
    if (r) {
      [ici, j.x, j.z, j.cap, vue.lacet, heure] = r; intro = 0; vue.cible.set(j.x, 2, j.z);
      const dans = ici === 'salle'; dedans.groupe.visible = dans; rue.visible = nuages.visible = !dans; chat.groupe.visible = !dans;
      document.documentElement.classList.toggle('dedans', dans);
    }
  } catch { /* premier passage */ }
  const murs = () => (ici === 'rue' ? dehors.murs : dedans.murs);

  // ---------- Les sardines du chat ----------
  const CACHETTES = [['rue', P(172), .9, -31], ['rue', -33.7, 5.8, 15.6], ['rue', -23, .9, -33.5], ['rue', 39.6, .9, 2.6], ['rue', 28, .9, 17], ['auto', 0, 3.3, 0], ['salle', OX + 14.4, .9, 5.4]];
  const prises = new Set(garde.lit('sardines', []));
  const poissons = CACHETTES.map(([ou, x, y, z], i) => { const g = sardine(); g.position.set(x, y, z); g.visible = false; monde.add(g); return { g, ou, x, y, z, i }; });
  const compte = () => { const n = prises.size; $('sardines').hidden = !n; $('sardines').textContent = n === 7 ? 'Les 7 sardines sont au chat' : `${n} sardine${n > 1 ? 's' : ''} sur 7`; chat.couronne.visible = n === 7; };
  compte();

  // ---------- Confettis ----------
  const N = 120, confettis = new THREE.InstancedMesh(new THREE.PlaneGeometry(.22, .14), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N), grains = [], pion = new THREE.Object3D();
  for (let i = 0; i < N; i++) { confettis.setColorAt(i, new THREE.Color(['#F0B429', '#E2543A', '#2447D6', '#4FB36A', '#FFFFFF'][i % 5])); grains.push({ t: 0, p: new THREE.Vector3(0, -99, 0), v: new THREE.Vector3() }); }
  confettis.frustumCulled = false; confettis.visible = false; monde.add(confettis);
  const fete = (x, y, z) => { if (calme) return; confettis.visible = true; for (const g of grains) { g.t = hasard(1.6, 2.8); g.p.set(x, y, z); g.v.set(hasard(-5, 5), hasard(5, 11), hasard(-5, 5)); } };

  // ---------- Bulles ----------
  const bulle = { temps: 0, qui: null, pos: new THREE.Vector3() };
  const dit = (qui, texte, temps = 2.4) => { bulle.qui = qui; bulle.temps = temps; $('bulle').textContent = texte; $('bulle').hidden = false; };
  const auHasard = (l) => l[Math.floor(Math.random() * l.length)];

  // ---------- Portes ----------
  const passe = (lieu) => {
    $('voile').classList.add('ferme'); joue = false;
    setTimeout(() => {
      ici = lieu; document.documentElement.classList.toggle('dedans', lieu === 'salle'); dedans.groupe.visible = lieu === 'salle'; rue.visible = nuages.visible = lieu === 'rue';
      const e = lieu === 'salle' ? dedans.entree : { x: P(480), z: P(234) + 2.4 };
      Object.assign(j, { x: e.x, y: 0, z: e.z, vx: 0, vz: 0, vy: 0, cap: lieu === 'salle' ? Math.PI : 0 }); but = null;
      if (c.suit) Object.assign(c, { x: e.x + 1.4, z: e.z + .4, y: 0 });
      vue.lacet = 0; vue.hauteur = lieu === 'salle' ? .2 : .36; vue.cible.set(j.x, 2, j.z); vue.dist = 6;
      chat.groupe.visible = !!c.suit || lieu === 'rue'; $('voile').classList.remove('ferme'); joue = true;
    }, calme ? 0 : 300);
  };
  const LIEUX = [
    { x: P(480), z: P(234) + 1.6, r: 2.6, texte: 'Entrer dans la salle de jeux', fait: () => passe('salle') },
    { x: P(173), z: P(128) + 1.6, r: 2.6, texte: 'Lire le CV', url: 'https://cv.glsc.fr' },
    { x: P(50), z: P(234) + 1.6, r: 2.6, texte: 'Fouiller les archives', url: 'https://old.glsc.fr' },
    { x: P(184), z: P(560) + 1.6, r: 3, texte: 'Entrer dans l’atelier', url: 'https://share.glsc.fr' },
    { x: P(511), z: P(558) + 1.6, r: 3, texte: 'Pousser la porte du Studio', url: 'https://studio.glsc.fr' },
    { x: P(362), z: P(248), r: 2.4, texte: 'M’écrire : pro@glsc.fr', url: 'mailto:pro@glsc.fr' }];
  const DANS = [...dedans.bornes.map((q) => ({ x: q.x, z: q.z, r: 2, texte: `Jouer ${{ '+4': 'au +4', 'Le Président': 'au Président', 'Petit Bac': 'au Petit Bac', Casino: 'au Casino' }[q.nom] || 'à ' + q.nom}`, url: q.url })), { x: dedans.sortie.x, z: dedans.sortie.z, r: 2.2, texte: 'Ressortir', fait: () => passe('rue') }];
  let lieu = null;
  const caresse = { texte: 'Caresser le chat', fait: () => { c.suit = 60; c.etat = 'suit'; moi.salue(); dit(c, auHasard(['Rrrrr. Je te suis.', 'Encore.', prises.size < 7 ? 'J’ai perdu mes sept sardines.' : 'Ces sardines, un délice.', 'Plus à gauche. Voilà.']), 3); } };
  const montre = (l) => { if (l === lieu) return; lieu = l; const a = $('action'); a.hidden = !l; if (l) { a.textContent = l.texte; a.href = l.url || '#'; $('aide').classList.add('parti'); } };
  $('action').addEventListener('click', (e) => { if (lieu?.fait) { e.preventDefault(); lieu.fait(); } });

  // ---------- Commandes ----------
  const touches = new Set(), stick = { x: 0, y: 0, id: null, ox: 0, oy: 0 }, prise = { id: null, x: 0, y: 0, t: 0, chemin: 0 };
  const DIR = { ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  $('aide').textContent = tactile ? 'Pouce gauche pour marcher, pouce droit pour regarder.' : 'Flèches ou ZQSD pour marcher, Espace pour sauter, souris pour regarder.';
  document.documentElement.classList.toggle('doigt', tactile);
  const demarre = () => { intro = Math.min(intro, .6); };
  addEventListener('keydown', (e) => {
    if (e.target.closest?.('button, summary, a, input') && !(e.code in DIR)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code in DIR) { touches.add(e.code); but = null; demarre(); e.preventDefault(); }
    if (e.code === 'Space') { sautDemande = .15; demarre(); e.preventDefault(); }
    if ((e.code === 'KeyE' || e.code === 'Enter') && lieu && !e.repeat) $('action').click();
  });
  addEventListener('keyup', (e) => touches.delete(e.code));
  addEventListener('blur', () => { touches.clear(); stick.x = stick.y = 0; });
  $('saut').addEventListener('pointerdown', (e) => { e.preventDefault(); sautDemande = .15; });
  $('saut').addEventListener('click', (e) => { if (!e.detail) sautDemande = .15; });
  const toile = $('monde'), viseur = new THREE.Raycaster(), plan = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), point = new THREE.Vector3();
  toile.addEventListener('contextmenu', (e) => e.preventDefault());
  toile.addEventListener('pointerdown', (e) => {
    demarre(); document.querySelector('.aller').open = false;
    toile.setPointerCapture(e.pointerId);
    if (e.pointerType === 'touch' && e.clientX < innerWidth * .45 && stick.id === null) {
      Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0, t: performance.now() });
      const m = $('manche'); m.hidden = false; m.style.left = e.clientX + 'px'; m.style.top = e.clientY + 'px'; m.firstChild.style.transform = '';
    } else if (prise.id === null) Object.assign(prise, { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), chemin: 0 });
  });
  toile.addEventListener('pointermove', (e) => {
    if (e.pointerId === stick.id) {
      const dx = e.clientX - stick.ox, dy = e.clientY - stick.oy, d = Math.hypot(dx, dy), k = d > 48 ? 48 / d : 1;
      stick.x = d < 6 ? 0 : dx * k / 48; stick.y = d < 6 ? 0 : -dy * k / 48; if (d > 6) but = null;
      $('manche').firstChild.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    } else if (e.pointerId === prise.id) {
      const dx = e.clientX - prise.x, dy = e.clientY - prise.y; prise.x = e.clientX; prise.y = e.clientY; prise.chemin += Math.abs(dx) + Math.abs(dy);
      if (prise.chemin > 6) { vue.lacet -= dx * .0055; vue.hauteur = borne(vue.hauteur + dy * .004, .04, 1.25); vue.libre = 2.5; }
    }
  });
  const vise = (x, y) => {                                                                 // un clic : on y va
    viseur.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), oeil);
    if (viseur.ray.intersectPlane(plan, point) && point.distanceTo(oeil.position) < 110) but = { x: point.x, z: point.z, bloque: 0 };
  };
  const lache = (e) => {
    if (e.pointerId === stick.id) { if (e.type === 'pointerup' && performance.now() - stick.t < 220 && !stick.x && !stick.y) vise(e.clientX, e.clientY); stick.id = null; stick.x = stick.y = 0; $('manche').hidden = true; }
    if (e.pointerId === prise.id) { if (e.type === 'pointerup' && prise.chemin <= 6 && performance.now() - prise.t < 350) vise(e.clientX, e.clientY); prise.id = null; }
  };
  toile.addEventListener('pointerup', lache); toile.addEventListener('pointercancel', lache);
  toile.addEventListener('wheel', (e) => { e.preventDefault(); vue.recul = borne(vue.recul * (1 + e.deltaY * .001), 5, 26); }, { passive: false });
  const nommeHeure = () => { $('heure').textContent = ['Soir', 'Nuit', 'Jour'][heure]; document.documentElement.classList.toggle('nuit', heure === 2); };
  $('heure').addEventListener('click', () => { heure = (heure + 1) % 3; nommeHeure(); }); nommeHeure();
  $('tenue').addEventListener('click', () => { tenue = (tenue + 1) % TENUES.length; moi.habille(tenue); garde.met('tenue', tenue); moi.salue(); vue.libre = 0; });

  // ---------- Un pas de temps ----------
  const SOMMEIL = [[2.2, 34.2], [-6, 14], [12, -4.6], [-20, -4], [-14, 33], [24, 34], [-8, -20], [5.6, 12]];
  function avance(dt) {
    // Le visiteur
    let mx = stick.x, my = stick.y;
    for (const t of touches) { mx += DIR[t][0]; my += DIR[t][1]; }
    if (!joue || intro > .6) { mx = my = 0; }
    let dx = 0, dz = 0, force = Math.min(1, Math.hypot(mx, my));
    if (force > .05) { const n = Math.hypot(mx, my), s = Math.sin(vue.lacet), k = Math.cos(vue.lacet); dx = (mx * k - my * s) / n; dz = (-mx * s - my * k) / n; }
    else if (but) { const ex = but.x - j.x, ez = but.z - j.z, d = Math.hypot(ex, ez); if (d < .35 || but.bloque > .5) but = null; else { dx = ex / d; dz = ez / d; force = Math.min(1, d / 1.2 + .25); } }
    else force = 0;
    const allure = 8.6 * force;
    j.vx = vers(j.vx, dx * allure, j.sol ? 13 : 6, dt); j.vz = vers(j.vz, dz * allure, j.sol ? 13 : 6, dt);
    const ax = j.x, az = j.z;
    j.x += j.vx * dt; j.z += j.vz * dt; murs().pousse(j, .42, j.y);
    if (ici === 'rue') for (const a of autos) {                                             // on ne traverse pas les voitures, on peut monter dessus
      const s = Math.sin(a.cap), k = Math.cos(a.cap), lx = (j.x - a.x) * k - (j.z - a.z) * s, lz = (j.x - a.x) * s + (j.z - a.z) * k;
      if (Math.abs(lx) < 1.5 && Math.abs(lz) < 2.7) {
        if (j.y > 1.9 - Math.max(0, -j.vy) * dt && j.vy <= 0) { if (j.y <= 2.4) { j.y = 2.4; j.vy = 0; j.sol = true; j.x += s * a.v * dt; j.z += k * a.v * dt; } }
        else if (j.y < 1.9) { const l = 1.5 - Math.abs(lx), m = 2.7 - Math.abs(lz), nx = l < m ? Math.sign(lx) * l : 0, nz = l < m ? 0 : Math.sign(lz) * m; j.x += nx * k + nz * s; j.z += -nx * s + nz * k; }
      }
    }
    const fait = Math.hypot(j.x - ax, j.z - az) / Math.max(dt, .001);
    if (but) but.bloque = fait < 1 ? but.bloque + dt : 0;
    if (fait > .6 && force > .05) j.cap = versAngle(j.cap, Math.atan2(dx, dz), 12, dt);
    const surIle = ici === 'salle' || (Math.abs(j.x) < BORD && Math.abs(j.z) < BORD), h0 = surIle ? murs().sol(j.x, j.z, j.y) : -999;
    const auto = ici === 'rue' && j.sol && j.y === 2.4 && autos.some((a) => Math.hypot(j.x - a.x, j.z - a.z) < 3.2);
    sautDemande -= dt;
    if (sautDemande > 0 && j.sol && joue) { j.vy = 10.4; j.sol = false; sautDemande = 0; j.y += .02; }
    if (!auto || j.vy > 0) {
      j.vy -= 25 * dt; j.y += j.vy * dt;
      if (j.y <= h0) { if (!j.sol) moi.atterrit(-j.vy); j.y = h0; j.vy = 0; j.sol = true; } else if (j.y > h0 + .06) j.sol = false;
    }
    if (j.y < -34) { Object.assign(j, { x: -1.5, z: 30, y: 26, vx: 0, vz: 0, vy: 0 }); but = null; dit(j, auHasard(['Ah. Il y a un bord.', 'On va dire que personne n’a vu.', 'Rebonjour.']), 3); }
    moi.groupe.position.set(j.x, j.y, j.z); moi.groupe.rotation.y = j.cap; moi.anime(dt, Math.hypot(j.vx, j.vz), !j.sol);

    // Le chat
    c.temps -= dt; c.suit = Math.max(0, c.suit - dt);
    const loin = Math.hypot(j.x - c.x, j.z - c.z);
    let vise2 = null, vc = 0;
    if (c.suit) { if (loin > 2.4) { vise2 = j; vc = Math.min(8.8, 2 + loin * 1.3); } else if (!c.dit && c.suit < 30) { c.dit = 1; dit(c, prises.size < 7 ? auHasard(['Ça sent la sardine, par ici.', 'Tu as regardé derrière le CV ?', 'J’en ai vu une passer en voiture.', 'Il y en a une dans la mare. Vas-y, toi.']) : 'Miaou.', 3); } if (c.suit < .1) { c.dit = 0; c.suit = 0; c.etat = 'assis'; c.temps = 8; } }
    else if (c.etat === 'assis') { if (c.temps < 0) { c.etat = 'balade'; c.but = auHasard(SOMMEIL); c.temps = 22; } }
    else { vise2 = { x: c.but[0], z: c.but[1] }; vc = 2.6; if (Math.hypot(vise2.x - c.x, vise2.z - c.z) < .5 || c.temps < 0) { c.etat = 'assis'; c.temps = hasard(6, 14); vise2 = null; } }
    c.v = vers(c.v, vise2 ? vc : 0, 8, dt);
    if (vise2) c.cap = versAngle(c.cap, Math.atan2(vise2.x - c.x, vise2.z - c.z), 7, dt); else if (loin < 7) c.cap = versAngle(c.cap, Math.atan2(j.x - c.x, j.z - c.z), 3, dt);
    if (chat.groupe.visible && (ici === 'rue' || c.suit)) { c.x += Math.sin(c.cap) * c.v * dt; c.z += Math.cos(c.cap) * c.v * dt; murs().pousse(c, .35, 0); }
    if (c.suit && loin > 26) { c.x = j.x - Math.sin(j.cap) * 3; c.z = j.z - Math.cos(j.cap) * 3; }
    if (ici === 'rue') { c.x = borne(c.x, -BORD + 1, BORD - 1); c.z = borne(c.z, -BORD + 1, BORD - 1); }
    chat.groupe.position.set(c.x, .04, c.z); chat.groupe.rotation.y = c.cap; chat.anime(dt, c.v, c.v < .25);

    if (ici === 'rue') {
      autos.forEach((a, i) => {
        a.avance(dt, [j, c, b, ...(i ? [{ x: autos[0].x, z: autos[0].z, auto: true }] : [])]);
        if (a.bloque > 1.4) { a.bloque = -4; dit(a, auHasard(['Tut tut !', 'On traverse ou on discute ?', 'Pouet.'])); }
      });
      volee.anime(dt, [j, ...(c.v > 1 ? [c] : [])]);

      // Le ballon
      const ex = b.x - j.x, ez = b.z - j.z, d = Math.hypot(ex, ez);
      if (d < .95 && j.y < b.y + .5) { const v = Math.hypot(j.vx, j.vz), p = Math.max(2, v * 1.55), n = d || 1; b.vx = ex / n * p; b.vz = ez / n * p; b.vy = Math.max(b.vy, v * .42); b.x = j.x + ex / n * .96; b.z = j.z + ez / n * .96; }
      const bAuSol = b.y <= .46;
      const frein = Math.exp(-(bAuSol ? .9 : .1) * dt); b.vx *= frein; b.vz *= frein;
      b.vy -= 22 * dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt;
      const choc = dehors.murs.pousse(b, .45, b.y - .45); if (choc) { const k = b.vx * choc.x + b.vz * choc.z; if (k < 0) { b.vx -= 1.7 * k * choc.x; b.vz -= 1.7 * k * choc.z; } }
      if (Math.abs(b.x) < BORD && Math.abs(b.z) < BORD) { if (b.y < .45 && b.y > -1) { b.y = .45; b.vy = b.vy < -1.5 ? -b.vy * .55 : 0; } }
      if (b.y < -30) Object.assign(b, { x: -36, y: 9, z: -15.2, vx: 0, vy: 0, vz: 0 });
      balle.position.set(b.x, b.y, b.z);
      const v = Math.hypot(b.vx, b.vz); if (v > .05) balle.rotateOnWorldAxis(point.set(b.vz / v, 0, -b.vx / v), v * dt / .45);
      for (const g of dehors.buts) if (b.x > g.x1 && b.x < g.x2 && b.z > g.z1 && b.z < g.z2 && b.y < 2.3 && !b.dedans) {
        b.dedans = true; buts++; fete(b.x, 2, b.z); dit(j, buts === 1 ? 'But !' : `Et de ${buts} !`);
        setTimeout(() => { Object.assign(b, { x: -36, y: 5, z: -15.2, vx: 0, vy: 0, vz: 0, dedans: false }); }, 1600);
      }
    }

    // Sardines
    for (const s of poissons) {
      const la = !prises.has(s.i) && (s.ou === 'salle' ? ici === 'salle' : ici === 'rue');
      s.g.visible = la; if (!la) continue;
      if (s.ou === 'auto') s.g.position.set(autos[1].x, s.y, autos[1].z);
      s.g.position.y = s.y + Math.sin(performance.now() / 420 + s.i) * .14; s.g.rotation.y += dt * 1.8;
      if (Math.hypot(s.g.position.x - j.x, s.g.position.z - j.z) < (s.ou === 'auto' ? 1.9 : 1.35) && Math.abs(s.g.position.y - j.y - .9) < 1.7) {
        prises.add(s.i); garde.met('sardines', [...prises]); compte(); fete(s.g.position.x, s.g.position.y, s.g.position.z);
        if (prises.size === 7) { c.suit = 60; Object.assign(c, { x: j.x + 1.5, z: j.z + 1 }); chat.groupe.visible = true; dit(c, 'Sept ! Je suis le roi du quartier.', 5); } else dit(j, prises.size === 1 ? 'Une sardine ? Le chat va être content.' : `Encore ${7 - prises.size}.`);
      }
    }

    // Ce qu'on peut faire ici
    let pres = null, dm = 9;
    if (joue && intro <= 0) for (const l of ici === 'rue' ? LIEUX : DANS) { const d = Math.hypot(l.x - j.x, l.z - j.z); if (d < l.r && d < dm) { dm = d; pres = l; } }
    if (!pres && joue && intro <= 0 && loin < 2.1 && c.suit < 50 && chat.groupe.visible) pres = caresse;
    montre(pres);
    const v = Math.hypot(j.vx, j.vz); marche += v * dt; if (marche > 14) $('aide').classList.add('parti');
    return v;
  }

  const lisse = (t) => t * t * (3 - 2 * t), pos = new THREE.Vector3(), regard = new THREE.Vector3(), base = new THREE.Vector3();
  function regarde(dt, allure) {
    vue.libre -= dt;
    if (allure > 2 && vue.libre < 0 && ici === 'rue') vue.lacet = versAngle(vue.lacet, j.cap + Math.PI, Math.abs(Math.sin(j.cap - vue.lacet)) * .9, dt);
    vue.cible.x = vers(vue.cible.x, j.x, 9, dt); vue.cible.z = vers(vue.cible.z, j.z, 9, dt); vue.cible.y = vers(vue.cible.y, Math.max(j.y, -6) + 2, 6, dt);
    const recul = ici === 'salle' ? Math.min(vue.recul, 12) : vue.recul, k = Math.cos(vue.hauteur);
    pos.set(vue.cible.x + Math.sin(vue.lacet) * k * recul, vue.cible.y + Math.sin(vue.hauteur) * recul, vue.cible.z + Math.cos(vue.lacet) * k * recul);
    const t = murs().libre(vue.cible, pos); vue.dist = t * recul < vue.dist ? t * recul : vers(vue.dist, t * recul, 5, dt);
    pos.sub(vue.cible).setLength(Math.max(1.6, vue.dist)).add(vue.cible); if (pos.y < .4) pos.y = .4;
    regard.copy(vue.cible);
    if (intro > 0) {                                                                       // l'arrivée : du plan vu d'en haut jusqu'au visiteur
      const e = lisse(borne((intro - .0) / 3.2, 0, 1)), large = oeil.aspect < 1 ? 1.8 : 1;
      pos.lerp(base.set(84 * large, 62 * large, 84 * large), e); regard.lerp(base.set(0, -3, 0), e);
      intro = Math.max(0, intro - dt);
    }
    oeil.position.copy(pos); oeil.lookAt(regard); ciel.position.copy(pos); etoiles.position.copy(pos);
  }

  const teinte = new THREE.Color();
  function eclaire(dt) {
    const v = HEURES[heure][1], k = calme ? 99 : 2.2, q = 1 - Math.exp(-k * dt), noirci = ici === 'salle';
    for (const n in v) if (air[n].isColor) air[n].lerp(teinte.set(v[n]), q); else air[n] += (v[n] - air[n]) * q;
    soleil.color.copy(air.astre); soleil.intensity = noirci ? .7 : air.soleil; fond.color.copy(air.ambiance); fond.groundColor.copy(air.sol); fond.intensity = air.fond;
    if (noirci) { fond.color.set('#CFC4FF'); fond.groundColor.set('#5446A0'); fond.intensity = 2.6; }
    soleil.position.set(j.x + 22, noirci ? 40 : air.hauteur, j.z + 26); soleil.target.position.set(j.x, 0, j.z);
    if (intro > .4) { soleil.position.x -= j.x; soleil.position.z -= j.z; soleil.target.position.set(0, 0, 0); }
    const portee = intro > .4 ? 60 : 34; if (soleil.shadow.camera.right !== portee) { Object.assign(soleil.shadow.camera, { left: -portee, right: portee, top: portee, bottom: -portee }); soleil.shadow.camera.updateProjectionMatrix(); }
    dehors.vitres.material.color.copy(air.vitres); for (const x of dehors.halos) { x.visible = air.halo > .02; x.material.opacity = air.halo; }
    etoiles.material.opacity = air.etoiles; etoiles.visible = air.etoiles > .02 && !noirci; ciel.visible = !noirci;
    lampe.intensity = noirci ? 0 : air.lampe; lampe.position.set(j.x, j.y + 4.5, j.z + 1);
    nuages.rotation.y += dt * .006;
  }
  monde.background = new THREE.Color('#2B2350');

  function ecrit(dt) {
    if (bulle.temps > 0) {
      bulle.temps -= dt; const q = bulle.qui;
      bulle.pos.set(q.x, (q.y > 0 ? q.y : 0) + (q === c ? 1.7 : q === j ? 3 : 3.4), q.z).project(oeil);
      const el = $('bulle'); el.hidden = bulle.temps <= 0 || bulle.pos.z > 1;
      el.style.transform = `translate(${borne((bulle.pos.x + 1) / 2 * innerWidth, 12, innerWidth - el.offsetWidth - 12)}px, ${borne((1 - bulle.pos.y) / 2 * innerHeight, 90, innerHeight - 90)}px) translateY(-100%)`;
    }
    if (confettis.visible) {
      let vit = false;
      grains.forEach((g, i) => { g.t -= dt; if (g.t > 0) { vit = true; g.v.y -= 14 * dt; g.v.multiplyScalar(1 - .9 * dt); g.p.addScaledVector(g.v, dt); if (g.p.y < .1 && g.p.y > -1) g.p.y = .1; } else g.p.y = -99; pion.position.copy(g.p); pion.rotation.set(g.t * 7 + i, g.t * 5, i); pion.updateMatrix(); confettis.setMatrixAt(i, pion.matrix); });
      confettis.instanceMatrix.needsUpdate = true; confettis.visible = vit;
    }
  }

  // ---------- Fluidité : si l'appareil peine, on baisse la finesse, puis les ombres ----------
  let images = 0, duree = 0;
  function surveille(dt) {
    if (dt > .25) return; images++; duree += dt;
    if (images < 80) return;
    const m = duree / images; images = duree = 0;
    if (m > .026) { if (finesse > .8) { finesse = Math.max(.75, finesse - .3); rendu.setPixelRatio(finesse); taille(); } else if (soleil.castShadow) soleil.castShadow = false; }
  }

  let avant = performance.now();
  joue = true;
  rendu.setAnimationLoop((t) => {
    const reel = Math.min(.5, (t - avant) / 1000); avant = t; if (reel <= 0) return;
    let reste = Math.min(reel, .1), allure = 0;
    while (reste > 0) { const p = Math.min(reste, 1 / 50); allure = avance(p); reste -= p; }
    const dt = Math.min(reel, .1);
    regarde(dt, allure); eclaire(dt); ecrit(dt); rendu.render(monde, oeil); surveille(reel);
  });
  addEventListener('pagehide', () => { try { sessionStorage.setItem('quartier3d.ici', JSON.stringify([ici, j.x, j.z, j.cap, vue.lacet, heure])); } catch { /* navigation privée */ } });
  if (location.hash === '#essai') window.quartier = { monde, oeil, rendu, rue, moi, chat, ciel, j, c, b, vue, autos, prises, passe, infos: rendu.info, get ici() { return ici; }, get intro() { return intro; }, set intro(v) { intro = v; }, set heure(v) { heure = v; nommeHeure(); }, get finesse() { return finesse; }, saute: () => { sautDemande = .15; } };
}
ouvre().catch((e) => { console.error(e); $('secours').hidden = false; });
