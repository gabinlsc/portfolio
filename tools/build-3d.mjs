// Assemble le quartier en 3D (3d/src → 3d/monde.js), avec three.js, les images et la police dedans.
//   npm install, puis npm run build:3d
import { build } from 'esbuild';
import { statSync } from 'node:fs';

const r = await build({
  entryPoints: ['3d/src/main.js'], outfile: '3d/monde.js', bundle: true, minify: true, format: 'iife', target: 'es2020', legalComments: 'inline',
  alias: { 'three/addons': './node_modules/three/examples/jsm' }, loader: { '.webp': 'dataurl', '.woff2': 'dataurl', '.svg': 'dataurl' }, logLevel: 'warning', metafile: true,
});
console.log(`3d/monde.js : ${Math.round(statSync('3d/monde.js').size / 1024)} Ko, ${Object.keys(r.metafile.inputs).length} fichiers`);
