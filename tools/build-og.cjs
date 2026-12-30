// Refait og.png (1200 × 630, l'image montrée quand on partage glsc.fr) à partir du quartier d'index.html.
//   npm run build:og      (demande Playwright et son Chromium)
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');

const RACINE = join(__dirname, '..');
const lire = (f) => readFileSync(join(RACINE, f));
const donnees = (type, f) => `data:${type};base64,${lire(f).toString('base64')}`;

const plan = lire('index.html').toString()
  .match(/<svg class="plan"[\s\S]*?<\/svg>(?=\s*<!-- \/QUARTIER -->)/)[0]
  .replace(/\/_glsc\/(quartier\/[a-z]+\.webp)(?:\?v=\d+)?/g, (_, f) => donnees('image/webp', `assets/_glsc/${f}`));

const page = `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Onest; font-weight: 100 900; src: url(${donnees('font/woff2', 'assets/_glsc/fonts/onest-latin-variable.woff2')}); }
body { margin: 0; width: 1200px; height: 630px; position: relative; overflow: hidden; background: #DCE5EF; color: #16213F; font: 400 29px/1.35 Onest; }
h1 { position: absolute; left: 60px; top: 150px; margin: 0; font-size: 88px; font-weight: 800; line-height: 1; letter-spacing: -.04em; }
p { position: absolute; left: 62px; top: 352px; margin: 0; width: 360px; }
b { position: absolute; left: 62px; bottom: 54px; }
.plan { position: absolute; right: 24px; top: 24px; height: 582px; width: 761px; overflow: visible; }
.plan text { font: 700 21px Onest; fill: #FFF; text-anchor: middle; }
</style><h1>Le quartier<br>de Gabin</h1><p>Des jeux, des projets, un CV et un studio.</p><b>glsc.fr</b>${plan}`;

(async () => {
  const navigateur = await chromium.launch();
  const onglet = await navigateur.newPage({ viewport: { width: 1200, height: 630 } });
  await onglet.setContent(page);
  await onglet.evaluate(() => document.fonts.ready);
  await onglet.screenshot({ path: join(RACINE, 'og.png') });
  await navigateur.close();
  console.log('og.png refait');
})();
