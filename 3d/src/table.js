// 3d.glsc.fr/table : montre la maquette, et la pose dans la pièce avec l'appareil photo du téléphone.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const $ = (id) => document.getElementById(id), calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const CV = 'https://cv.glsc.fr/', ici = new URL('.', location.href).href;

// ---------- Le bouton : Quick Look sur iPhone, Scene Viewer sur Android ----------
const lien = document.createElement('a'), android = /android/i.test(navigator.userAgent), apple = Boolean(lien.relList.supports?.('ar'));
const mobile = android || /iPhone|iPad/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
const dit = (texte) => { $('refus').textContent = texte; $('refus').hidden = !texte; };
const parametres = (o) => Object.entries(o).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');          // des %20 : un « + » s'afficherait tel quel
$('scanner').hidden = mobile;
if (apple || android) {
  $('poser').hidden = $('conseil').hidden = false;
  lien.className = 'ancre'; lien.tabIndex = -1; lien.setAttribute('aria-hidden', 'true');
  if (apple) {
    lien.rel = 'ar'; lien.append(document.createElement('img'));                            // Safari exige une image dans le lien
    lien.href = `${ici}quartier.usdz#${parametres({ callToAction: 'Lire le CV', checkoutTitle: 'Le quartier de Gabin', checkoutSubtitle: 'Développeur en alternance', canonicalWebPageURL: ici })}`;
    lien.addEventListener('message', (e) => { if (e.data === '_apple_ar_quicklook_button_tapped') location.href = CV; });
  } else {
    lien.href = `intent://arvr.google.com/scene-viewer/1.0?${parametres({ file: `${ici}quartier.glb`, mode: 'ar_preferred', title: 'Le quartier de Gabin', link: CV })}#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=${encodeURIComponent(`${ici}#sans`)};end;`;
  }
  document.body.append(lien);
  $('poser').addEventListener('click', () => lien.click());
} else if (mobile) dit('Ton navigateur ne sait pas la poser. Ouvre cette page dans Safari.');
const sans = () => { if (location.hash === '#sans') dit('Ton téléphone n’a pas la réalité augmentée. Tu peux quand même faire tourner la maquette, ou t’y promener.'); };
addEventListener('hashchange', sans); sans();

// ---------- La maquette, qu'on fait tourner du doigt ----------
function montre() {
  const toile = $('maquette');
  let rendu;
  try { rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: true, alpha: true }); } catch { return; }
  rendu.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), oeil = new THREE.PerspectiveCamera(28, 1, .05, 10), soleil = new THREE.DirectionalLight('#FFF4E0', 2.6), plateau = new THREE.Group();
  soleil.position.set(.5, .9, .35); soleil.castShadow = true; soleil.shadow.mapSize.setScalar(2048); soleil.shadow.bias = -.0004; soleil.shadow.normalBias = .0006;
  Object.assign(soleil.shadow.camera, { left: -.45, right: .45, top: .45, bottom: -.45, near: .2, far: 2.2 });
  const bois = (r, h, y, c) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 72), new THREE.MeshLambertMaterial({ color: c })); m.position.y = y; m.receiveShadow = true; return m; };
  scene.add(new THREE.HemisphereLight('#FFFFFF', '#D9C3A6', 2.1), soleil, plateau, bois(.44, .022, -.0112, '#D8A56C'), bois(.035, 1.6, -.82, '#8A6242'));
  let tour = -Math.PI / 4, vitesse = calme ? 0 : .22, tenu = null, prete = false, visible = true;
  const taille = () => {
    const w = toile.clientWidth, h = toile.clientHeight; rendu.setSize(w, h, false);
    oeil.aspect = w / h; const d = Math.max(1.62, 1.12 / oeil.aspect); oeil.position.set(0, .5 * d, .84 * d); oeil.lookAt(0, -.01, 0); oeil.updateProjectionMatrix(); dessine();
  };
  const dessine = () => { if (prete) { plateau.rotation.y = tour; rendu.render(scene, oeil); } };
  new GLTFLoader().load('quartier.glb', ({ scene: q }) => {
    q.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = o.name === 'Batiments'; for (const t of [o.material.map, o.material.emissiveMap]) if (t) t.anisotropy = 8; } });
    plateau.add(q); prete = true; document.documentElement.classList.add('prete'); taille();
  });
  toile.addEventListener('pointerdown', (e) => { tenu = e.clientX; toile.setPointerCapture(e.pointerId); });
  toile.addEventListener('pointermove', (e) => { if (tenu === null) return; vitesse = (e.clientX - tenu) * .35; tour += (e.clientX - tenu) * .008; tenu = e.clientX; if (calme) { vitesse = 0; dessine(); } });
  for (const n of ['pointerup', 'pointercancel']) toile.addEventListener(n, () => { tenu = null; });
  toile.addEventListener('keydown', (e) => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) { e.preventDefault(); tour += s * .2; dessine(); } });
  new IntersectionObserver((v) => { visible = v[v.length - 1].isIntersecting; }).observe(toile);
  new ResizeObserver(taille).observe(toile);
  let avant = 0;
  if (!calme) rendu.setAnimationLoop((t) => {
    const dt = Math.min(.05, (t - avant) / 1000); avant = t;
    if (!visible || !prete) return;
    if (tenu === null) { vitesse += ((vitesse < 0 ? -.22 : .22) - vitesse) * Math.min(1, dt * 1.6); tour += vitesse * dt; }
    dessine();
  });
}
montre();
