// Recalcule la CSP des pages d'erreur : le style et le script en ligne y sont autorisés par leur empreinte SHA-256.
// 404.html sert à tous les sites, jeux et admin compris ; panne.html quand un jeu redémarre ;
// gst.glsc.fr.html est la 404 propre à gst.glsc.fr (voir deploy/nginx/glsc-404.inc).
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

for (const name of ['404.html', 'panne.html', 'gst.glsc.fr.html']) {
  const file = new URL(`../errors/${name}`, import.meta.url);
  const html = readFileSync(file, 'utf8');
  const hash = (tag) => {
    const m = html.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
    return m && `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`;
  };
  const script = hash('script');
  const csp = [
    "default-src 'none'",
    `style-src 'self' ${hash('style')}`,
    ...(script ? [`script-src ${script}`] : []),
    name === 'gst.glsc.fr.html' ? "img-src data:" : "img-src 'self' data:",
    "font-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
  const out = html.replace(/(<meta http-equiv="Content-Security-Policy" content=")[^"]*(")/, `$1${csp}$2`);
  if (out !== html) writeFileSync(file, out);
  console.log(`errors/${name} : CSP ${out === html ? 'déjà à jour' : 'mise à jour'}`);
}
