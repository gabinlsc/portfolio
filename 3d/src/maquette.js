// Fond le quartier en une maquette de 42 cm, pour la réalité augmentée : une seule texture, deux matières.
// Tourne dans Chromium pendant `npm run build:table` (tools/build-table.cjs), jamais chez le visiteur.
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { USDZExporter } from 'three/addons/exporters/USDZExporter.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { ville } from './ville.js';
import { visiteur, matou, voiture } from './etres.js';
import onest from '../../assets/_glsc/fonts/onest-latin-variable.woff2';

const ECHELLE = .005, CASE = 32, L = 2048, H = 1024;

window.maquette = async () => {
  const police = new FontFace('Onest', `url(${onest})`, { weight: '100 900' });
  document.fonts.add(police); await police.load();
  let g = 7; Math.random = () => ((g = (g * 16807) % 2147483647) - 1) / 2147483646;          // mêmes fleurs à chaque fois

  const rue = new THREE.Group(), v = ville(), moi = visiteur(), chat = matou(), autos = [voiture('#C4553B', 'x', 1), voiture('#F0B429', 'z', 2.2)];
  v.halos.forEach((h) => h.removeFromParent());                                             // les halos au sol ne passent pas en réalité augmentée
  moi.habille(0); moi.groupe.position.set(-6, .24, 13); moi.groupe.rotation.y = .7; moi.groupe.scale.setScalar(1.35);
  chat.groupe.position.set(-4.2, .24, 14.6); chat.groupe.rotation.y = .4; chat.groupe.scale.setScalar(1.35);
  autos[0].groupe.position.set(-17, .3, 1.75); autos[0].groupe.rotation.y = Math.PI / 2; autos[1].groupe.position.set(1.75, .3, 21); autos[1].groupe.rotation.y = 0;
  rue.add(v.groupe, moi.groupe, chat.groupe, ...autos.map((a) => a.groupe));
  const sans = []; rue.traverse((o) => { if (o.material && 'map' in o.material && (o.isSprite || o.geometry?.type === 'PlaneGeometry')) sans.push(o); });
  for (let i = 0; i < 100 && sans.some((o) => !o.material.map?.image?.width); i++) await new Promise((r) => setTimeout(r, 50));
  rue.updateMatrixWorld(true);

  // ---------- La texture : une case par couleur, puis les images ----------
  const toile = Object.assign(document.createElement('canvas'), { width: L, height: H }), x = toile.getContext('2d');
  x.fillStyle = '#FFF'; x.fillRect(0, 0, L, H);
  const cases = new Map(), c = new THREE.Color();
  const caseDe = (r, v_, b) => {
    const cle = c.setRGB(r, v_, b).getHexString();
    if (!cases.has(cle)) {
      const n = cases.size, a = (n % 64) * CASE, o = Math.floor(n / 64) * CASE;
      if (o >= CASE) throw new Error('trop de couleurs pour la texture');
      x.fillStyle = '#' + cle; x.fillRect(a, o, CASE, CASE); cases.set(cle, [(a + CASE / 2) / L, 1 - (o + CASE / 2) / H]);
    }
    return cases.get(cle);
  };
  const places = new Map(); let px = 0, py = 34, rang = 0;
  const placeDe = (image) => {
    if (!places.has(image)) {
      const k = Math.min(1, 1024 / image.width), w = Math.round(image.width * k), h = Math.round(image.height * k);
      if (px + w > L) { px = 0; py += rang + 2; rang = 0; }
      if (py + h > H) throw new Error('texture trop petite');
      x.drawImage(image, px, py, w, h); places.set(image, [px / L, 1 - (py + h) / H, w / L, h / H]);
      px += w + 2; rang = Math.max(rang, h);
    }
    return places.get(image);
  };

  // ---------- Tout ce qui se voit, à plat dans deux listes : ce que la lumière éclaire, ce qui brille tout seul ----------
  const tas = { mat: { p: [], u: [] }, vif: { p: [], u: [] } }, q = new THREE.Vector3();
  const pose = (geo, monde, tasse, uv) => {
    const n = geo.index ? geo.toNonIndexed() : geo, pos = n.attributes.position;
    for (let i = 0; i < pos.count; i += 3) {
      const t = [0, 1, 2].map((k) => q.fromBufferAttribute(pos, i + k).applyMatrix4(monde).toArray());
      if (Math.min(...t.map((s) => s[1])) < -4.3) continue;                                   // la pointe de l'île volante : ici, elle est posée
      if (t[0].join() === t[1].join() || t[1].join() === t[2].join() || t[0].join() === t[2].join()) continue;      // triangle écrasé
      for (let k = 0; k < 3; k++) {
        const s = t[k];
        if (s[1] > 0 && s[1] <= .2) s[1] *= 4;                                                // routes et trottoirs : assez épais pour ne pas clignoter
        tasse.p.push(...s); tasse.u.push(...uv(n, i + k));
      }
    }
  };
  const image = (im) => { const [a, b, w, h] = placeDe(im), e = .6 / L; return (n, i) => [a + e + n.attributes.uv.getX(i) * (w - 2 * e), b + e + n.attributes.uv.getY(i) * (h - 2 * e)]; };
  rue.traverseVisible((o) => {
    if (o.isSprite) {                                                                       // un vrai panneau, lisible des deux côtés, face au coin du plan
      const petit = o.scale.y < 4, s = o.scale.clone().multiplyScalar(petit ? 1.7 : 1), p = o.position.clone(), uv = image(o.material.map.image);
      if (petit) p.y += s.y * .3;                                                          // lisible de loin, à bout de bras
      for (const dos of [0, Math.PI]) {
        const m = new THREE.Matrix4().makeRotationY(Math.PI / 4 + dos).setPosition(p.x, p.y, p.z);
        pose(new THREE.PlaneGeometry(s.x, s.y).translate(0, 0, .12), m, tas.vif, uv);
      }
      const bord = caseDe(...new THREE.Color(petit ? '#16213F' : '#FFFFFF').toArray()), fin = (g, m) => pose(g, m, tas.mat, () => bord);
      fin(new THREE.BoxGeometry(s.x, s.y, .22), new THREE.Matrix4().makeRotationY(Math.PI / 4).setPosition(p.x, p.y, p.z));
      if (petit) fin(new THREE.BoxGeometry(.4, 4, .4), new THREE.Matrix4().setPosition(p.x, p.y - s.y / 2 - 2, p.z));
      return;
    }
    if (!o.isMesh) return;
    const m = o.material, brille = m.isMeshBasicMaterial, k = m.color;
    if (m.transparent && m.opacity < .1) return;
    if (m.map) return pose(o.geometry, o.matrixWorld, tas.vif, image(m.map.image));
    pose(o.geometry, o.matrixWorld, brille ? tas.vif : tas.mat, (n, i) => { const t = m.vertexColors && n.attributes.color; return t ? caseDe(k.r * t.getX(i), k.g * t.getY(i), k.b * t.getZ(i)) : caseDe(k.r, k.g, k.b); });
  });

  const carte = new THREE.CanvasTexture(toile); carte.colorSpace = THREE.SRGBColorSpace;
  const fait = ({ p, u }, matiere, nom) => {
    const g2 = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
    g2.translate(0, 4.2, 0).scale(ECHELLE, ECHELLE, ECHELLE); g2.computeVertexNormals();       // sommets séparés : facettes nettes
    const o = new THREE.Mesh(mergeVertices(g2, 1e-6), matiere); o.name = nom; return o;
  };
  const scene = new THREE.Scene(); scene.name = 'Quartier';
  scene.add(fait(tas.mat, new THREE.MeshStandardMaterial({ map: carte, roughness: .92, metalness: 0, name: 'Peinture' }), 'Batiments'),
    fait(tas.vif, new THREE.MeshStandardMaterial({ color: '#000', emissive: '#FFF', emissiveMap: carte, roughness: 1, metalness: 0, name: 'Lumiere' }), 'Lumieres'));

  const b64 = (t) => { let s = ''; const o = new Uint8Array(t); for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode(...o.subarray(i, i + 32768)); return btoa(s); };
  const glb = await new GLTFExporter().parseAsync(scene, { binary: true });
  const usdz = await new USDZExporter().parseAsync(scene, { quickLookCompatible: true, maxTextureSize: 2048, ar: { anchoring: { type: 'plane' }, planeAnchoring: { alignment: 'horizontal' } } });
  return { glb: b64(glb), usdz: b64(usdz), triangles: (tas.mat.p.length + tas.vif.p.length) / 9, couleurs: cases.size, images: places.size, texture: toile.toDataURL('image/webp', .8) };
};
