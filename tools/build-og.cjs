// Refait, à partir du quartier d'index.html, og.png (1200 × 630, l'image montrée quand on partage glsc.fr)
// et branding/banniere-1500x500.png (en-tête des réseaux sociaux ; le coin bas gauche reste vide pour la photo de profil).
//   npm run build:og      (demande Playwright et son Chromium)
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');

const RACINE = join(__dirname, '..');
const lire = (f) => readFileSync(join(RACINE, f));
const donnees = (type, f) => `data:${type};base64,${lire(f).toString('base64')}`;

const plan = lire('index.html').toString().replace(/<!--loupe-->.*?<!--\/loupe-->|<g data-jusque=.*?<\/g><\/g>/gs, '')              // pas de lien sur une image
  .match(/<svg class="plan"[\s\S]*?<\/svg>(?=\s*<!-- \/QUARTIER -->)/)[0]
  .replace(/\/_glsc\/(quartier\/[a-z]+\.webp)(?:\?v=\d+)?/g, (_, f) => donnees('image/webp', `assets/_glsc/${f}`));

const page = (css, texte) => `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Onest; font-weight: 100 900; src: url(${donnees('font/woff2', 'assets/_glsc/fonts/onest-latin-variable.woff2')}); }
body { margin: 0; width: 100vw; height: 100vh; position: relative; overflow: hidden; background: #DCE5EF; color: #16213F; font: 400 29px/1.35 Onest; }
.plan text { font: 700 21px Onest; fill: #FFF; text-anchor: middle; }
${css}</style>${texte}${plan}`;

const images = [
  ['og.png', 1200, 630, `h1 { position: absolute; left: 60px; top: 150px; margin: 0; font-size: 88px; font-weight: 800; line-height: 1; letter-spacing: -.04em; }
p { position: absolute; left: 62px; top: 352px; margin: 0; width: 360px; }
b { position: absolute; left: 62px; bottom: 54px; }
.plan { position: absolute; right: 24px; top: 24px; height: 582px; width: 761px; overflow: visible; }`,
    '<h1>Le quartier<br>de Gabin</h1><p>Des jeux, des projets, un CV et un studio.</p><b>glsc.fr</b>'],
  ['branding/banniere-1500x500.png', 1500, 500, `h1 { position: absolute; left: 70px; top: 92px; margin: 0; font-size: 100px; font-weight: 800; line-height: 1; letter-spacing: -.04em; white-space: nowrap; }
p { position: absolute; left: 74px; top: 210px; margin: 0; font-size: 34px; }
b { position: absolute; left: 74px; top: 272px; font-size: 34px; }
.plan { position: absolute; right: 60px; top: 14px; height: 472px; width: 617px; overflow: visible; }`,
    '<h1>Gabin Lescoat</h1><p>Développeur informatique en alternance</p><b>glsc.fr</b>'],
];

(async () => {
  const navigateur = await chromium.launch();
  for (const [fichier, width, height, css, texte] of images) {
    const onglet = await navigateur.newPage({ viewport: { width, height } });
    await onglet.setContent(page(css, texte));
    await onglet.evaluate(() => document.fonts.ready);
    await onglet.screenshot({ path: join(RACINE, fichier) });
    console.log(`${fichier} refait`);
  }
  await navigateur.close();
})();
