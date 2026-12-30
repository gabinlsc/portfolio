// Refait les icônes PNG et ICO à partir de branding/favicon.svg, le logo carré de GLSC.fr, et les copie là où les sites les servent.
//   npm run build:logo      (demande Playwright et son Chromium)
// Les jeux ont leur propre copie de favicon.svg, dans leur dépôt : la remplacer aussi si le logo change.
const { copyFileSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');

const RACINE = join(__dirname, '..');
const MARQUE = join(RACINE, 'branding');
const SERVIES = join(RACINE, 'assets/_glsc');
const svg = readFileSync(join(MARQUE, 'favicon.svg'), 'utf8');

// Un .ico est un petit sommaire suivi des PNG.
function ico(images) {
  const tete = Buffer.alloc(6 + 16 * images.length);
  tete.writeUInt16LE(1, 2);
  tete.writeUInt16LE(images.length, 4);
  let place = tete.length;
  images.forEach(({ taille, png }, i) => {
    const o = 6 + 16 * i;
    tete.writeUInt8(taille, o);
    tete.writeUInt8(taille, o + 1);
    tete.writeUInt16LE(1, o + 4);
    tete.writeUInt16LE(32, o + 6);
    tete.writeUInt32LE(png.length, o + 8);
    tete.writeUInt32LE(place, o + 12);
    place += png.length;
  });
  return Buffer.concat([tete, ...images.map((x) => x.png)]);
}

(async () => {
  const navigateur = await chromium.launch();
  const onglet = await navigateur.newPage();
  const dessiner = async (taille, source) => {
    await onglet.setViewportSize({ width: taille, height: taille });
    await onglet.setContent(`<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${source}`);
    return onglet.screenshot({ omitBackground: true });
  };
  const png = {};
  for (const taille of [16, 32, 48, 64, 192, 512]) {
    png[taille] = await dessiner(taille, svg);
    writeFileSync(join(MARQUE, `favicon-${taille}.png`), png[taille]);
  }
  // iPhone arrondit lui-même les coins : fond plein.
  writeFileSync(join(MARQUE, 'apple-touch-icon.png'), await dessiner(180, svg.replace(' rx="16"', '')));
  writeFileSync(join(MARQUE, 'favicon.ico'), ico([16, 32, 48].map((taille) => ({ taille, png: png[taille] }))));
  await navigateur.close();

  for (const f of ['favicon.svg', 'favicon.ico', 'favicon-32.png', 'apple-touch-icon.png']) copyFileSync(join(MARQUE, f), join(SERVIES, f));
  copyFileSync(join(MARQUE, 'favicon.svg'), join(RACINE, 'admin/public/assets/favicon.svg'));
  console.log('icônes refaites');
})();
