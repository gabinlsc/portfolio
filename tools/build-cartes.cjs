// Dessine les fonds des cartes de profil (1200 × 630, un par jeu) avec les vraies bornes de games/index.html.
// La sonde de l'admin (admin/collector/glsc_cards.py) n'a plus qu'à écrire le pseudo et les chiffres dessus.
//   npm run build:cartes      (demande Playwright et son Chromium ; à relancer si une borne ou son écran change)
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');

const RACINE = join(__dirname, '..');
const lire = (f) => readFileSync(join(RACINE, f));
const donnees = (type, f) => `data:${type};base64,${lire(f).toString('base64')}`;

const accueil = lire('games/index.html').toString();
const style = accueil.match(/<style>([\s\S]*?)<\/style>/)[1];
const matou = accueil.match(/<svg class="matou"[\s\S]*?<\/svg>/)[0];
const bornes = [...accueil.matchAll(/data-jeu="(\w+)" style="--c:(#\w+)[^"]*">\s*(<span class="meuble">[\s\S]*?)\s*<span class="legende">/g)];
if (bornes.length !== 7) throw new Error(`7 bornes attendues, ${bornes.length} trouvées`);

const page = (couleur, meuble) => `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Onest; font-weight: 100 900; src: url(${donnees('font/woff2', 'assets/_glsc/fonts/onest-latin-variable.woff2')}); }
:root { --marine: #16213F; }
*, *::before, *::after { box-sizing: border-box; }
${style}
body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: linear-gradient(#3E3478 540px, #5446A0 0); font: 400 18px/1.5 Onest; }
.scene { position: absolute; left: 822px; top: 142px; width: 162px; transform: scale(1.94); transform-origin: 0 0; --c: ${couleur}; text-align: center; color: #FFF; }
.scene .matou { position: absolute; left: 50%; bottom: 100%; width: 62px; margin-left: -34px; }
.scene .ecran img { animation: none; }
.scene .coffre { height: 58px; }
</style><div class="scene">${meuble.replace(/<svg class="matou"[\s\S]*?<\/svg>/, '').replace('<strong', matou + '<strong')
    .replace(/\/_glsc\/([a-z]+\/[a-z0-9]+\.webp)(?:\?v=\d+)?/, (_, f) => donnees('image/webp', `assets/_glsc/${f}`))}</div>`;

(async () => {
  const navigateur = await chromium.launch();
  const onglet = await navigateur.newPage({ viewport: { width: 1200, height: 630 } });
  for (const [, jeu, couleur, meuble] of bornes) {
    await onglet.setContent(page(couleur, meuble));
    await onglet.evaluate(() => document.fonts.ready);
    await onglet.screenshot({ path: join(RACINE, `deploy/games/cards/fonds/${jeu}.png`) });
  }
  await navigateur.close();
  console.log(`${bornes.length} fonds de carte refaits`);
})();
