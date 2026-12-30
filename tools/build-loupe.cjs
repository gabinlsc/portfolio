// Refait les deux images de la loupe de l'accueil (« Visiter en 3D »), prises dans le vrai quartier en 3D :
//   assets/_glsc/quartier/rue.webp    le tour complet de la rue, qui défile en boucle
//   assets/_glsc/quartier/gabin.webp  Gabin de dos et le chat, fond transparent
//   npm run build:3d, puis npm run build:loupe      (demande Playwright et Chromium)
const { chromium } = require('playwright');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');

const racine = path.join(__dirname, '..'), sortie = path.join(racine, 'assets/_glsc/quartier');
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };

(async () => {
  const serveur = http.createServer((q, r) => {
    const f = path.join(racine, '3d', path.basename(q.url.split('?')[0]) || 'index.html');
    if (!fs.existsSync(f)) return r.writeHead(404).end();
    r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f));
  }).listen(0, '127.0.0.1');
  await new Promise((r) => serveur.once('listening', r));
  const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await nav.newPage({ viewport: { width: 300, height: 300 } });
  await page.goto(`http://127.0.0.1:${serveur.address().port}/#essai`);
  await page.waitForFunction(() => window.quartier);
  await page.evaluate(() => {
    const q = window.quartier; q.intro = 0; q.heure = 0;
    Object.assign(q.j, { x: -.95, z: -2.4, cap: Math.PI }); Object.assign(q.c, { x: .85, z: -2.7, cap: -1.2, etat: 'assis', temps: 99 });
    q.autos[0].s = 20; q.autos[1].s = 62;
  });
  await page.waitForTimeout(5000);                                                          // le jour se lève, le chat s'assoit
  const images = await page.evaluate(() => {
    const q = window.quartier, { rendu, oeil, monde } = q, H = 300, FOV = 52, focale = H / 2 / Math.tan(FOV * Math.PI / 360);
    rendu.setAnimationLoop(null); rendu.setPixelRatio(1);
    const toile = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
    const vers = (c, qualite) => c.toDataURL('image/webp', qualite);
    const ou = { x: 0, y: 2.9, z: 3 };

    // La rue : 180 tranches de 2 degrés autour de l'œil, cadrées un peu vers le bas
    q.moi.groupe.visible = q.chat.groupe.visible = false;
    const large = Math.round(2 * Math.PI * focale), pas = large / 180, rue = toile(large, H), x = rue.getContext('2d');
    rendu.setSize(16, H, false); oeil.position.set(ou.x, ou.y, ou.z); oeil.fov = FOV; oeil.aspect = 16 / H;
    q.ciel.position.copy(oeil.position);
    for (let i = 0; i < 180; i++) {
      oeil.rotation.set(0, -(i + .5) * Math.PI / 90, 0); oeil.setViewOffset(16, H, 0, 34, 16, H);
      oeil.updateProjectionMatrix(); rendu.render(monde, oeil);
      x.drawImage(rendu.domElement, 8 - pas / 2, 0, pas, H, i * pas, 0, pas + .6, H);
    }

    // Gabin et le chat : rendus sur noir puis sur blanc, la différence donne la transparence
    q.moi.groupe.visible = q.chat.groupe.visible = true; q.rue.visible = false; q.ciel.visible = false;
    monde.children.filter((o) => !o.isLight && o !== q.moi.groupe && o !== q.chat.groupe).forEach((o) => { o.visible = false; });
    rendu.setSize(H, H, false); oeil.aspect = 1; oeil.rotation.set(0, 0, 0); oeil.setViewOffset(H, H, 0, 34, H, H); oeil.updateProjectionMatrix();
    const pris = (couleur) => { monde.background.set(couleur); rendu.render(monde, oeil); const c = toile(H, H), y = c.getContext('2d'); y.drawImage(rendu.domElement, 0, 0); return y.getImageData(0, 0, H, H); };
    const noir = pris('#000'), blanc = pris('#FFF');
    for (let i = 0; i < noir.data.length; i += 4) {
      const a = 255 - (blanc.data[i + 1] - noir.data[i + 1]);
      for (let k = 0; k < 3; k++) noir.data[i + k] = a ? Math.min(255, noir.data[i + k] * 255 / a) : 0;
      noir.data[i + 3] = a;
    }
    const lui = toile(H, H); lui.getContext('2d').putImageData(noir, 0, 0);
    return { large, rue: vers(rue, .72), gabin: vers(lui, .85) };
  });
  for (const nom of ['rue', 'gabin']) {
    fs.writeFileSync(path.join(sortie, `${nom}.webp`), Buffer.from(images[nom].split(',')[1], 'base64'));
    console.log(`${nom}.webp : ${Math.round(fs.statSync(path.join(sortie, `${nom}.webp`)).size / 1024)} Ko`);
  }
  console.log(`rue : ${images.large} × 300`);
  await nav.close(); serveur.close();
})();
