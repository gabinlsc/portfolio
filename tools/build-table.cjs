// « Le quartier sur la table » (3d.glsc.fr/table) : la maquette pour iPhone (USDZ) et Android (GLB), et le petit script de la page.
//   npm run build:table      (après un changement de décor dans 3d/src ; demande Playwright et Chromium)
const { build } = require('esbuild');
const { chromium } = require('playwright');
const fs = require('node:fs'), path = require('node:path');
const { spawnSync } = require('node:child_process');

const racine = path.join(__dirname, '..'), sortie = path.join(racine, '3d/table');
const commun = { bundle: true, minify: true, format: 'iife', target: 'es2020', logLevel: 'warning', alias: { 'three/addons': path.join(racine, 'node_modules/three/examples/jsm') },
  loader: { '.webp': 'dataurl', '.woff2': 'dataurl', '.svg': 'dataurl' } };
const poids = (f) => `${path.basename(f)} : ${Math.round(fs.statSync(f).size / 1024)} Ko`;

(async () => {
  const script = path.join(sortie, 'table.js');
  await build({ ...commun, entryPoints: [path.join(racine, '3d/src/table.js')], outfile: script, legalComments: 'inline' });
  console.log(poids(script));
  const code = (await build({ ...commun, entryPoints: [path.join(racine, '3d/src/maquette.js')], write: false })).outputFiles[0].text;
  const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await nav.newPage();
  page.on('pageerror', (e) => console.error(e));
  await page.addScriptTag({ content: code });
  const r = await page.evaluate(() => window.maquette());
  for (const ext of ['glb', 'usdz']) { const f = path.join(sortie, `quartier.${ext}`); fs.writeFileSync(f, Buffer.from(r[ext], 'base64')); console.log(poids(f)); }
  if (process.env.TEXTURE) fs.writeFileSync(process.env.TEXTURE, Buffer.from(r.texture.split(',')[1], 'base64'));
  console.log(`${r.triangles} triangles, ${r.couleurs} couleurs, ${r.images} images`);
  await nav.close();
  const python = process.env.PYTHON || 'python3';
  if (spawnSync(python, ['-c', 'import pxr, PIL']).status) console.log('usd-core absent : USDZ laissé en texte (voir tools/usdz.py)');
  else if (spawnSync(python, [path.join(__dirname, 'usdz.py'), path.join(sortie, 'quartier.usdz')], { stdio: 'inherit' }).status) process.exitCode = 1;
})();
