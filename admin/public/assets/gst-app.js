// Coquille de gst.glsc.fr (admin pro de StudioGLSC) : barre du haut, navigation par #ancre, chargement des pages à la demande.
import { h, clear, toast } from './lib.js';

const PAGES = {
  home: { label: 'Accueil', eyebrow: 'Admin pro', module: 'gst-home' },
  prospects: { label: 'Prospects', eyebrow: 'Activité', module: 'prospects' },
  studio: { label: 'Demandes & projets', eyebrow: 'Activité', module: 'studio' },
  billing: { label: 'Devis & factures', eyebrow: 'Gestion', module: 'billing' },
  accounting: { label: 'Compta', eyebrow: 'Gestion', module: 'accounting' },
  calendar: { label: 'Échéances', eyebrow: 'Gestion', module: 'calendar' },
  connections: { label: 'Intégrations', eyebrow: 'Réglages', module: 'connections' },
};
const LINKS = [
  ['Sites', [['studio.glsc.fr', 'https://studio.glsc.fr'], ['Portail pro', 'https://pro.glsc.fr']]],
  ['Démarches', [['Déclarer à l’URSSAF', 'https://www.autoentrepreneur.urssaf.fr'], ['Impots.gouv.fr', 'https://www.impots.gouv.fr/accueil']]],
];
// la version de ce fichier suit chaque déploiement : on la transmet aux pages pour ne jamais servir une ancienne copie du cache
const VERSION = new URL(import.meta.url).search;

document.body.dataset.instance = 'gst'; // les pages partagées avec l'admin adaptent leur titre
const app = document.getElementById('app');
let cleanup = null;
let turn = 0;

const logout = async () => {
  try {
    await fetch('/logout', { method: 'POST', headers: { 'X-CSRF-Token': document.querySelector('meta[name="csrf-token"]').content } });
  } finally {
    location.href = '/';
  }
};

const nav = h('nav', { class: 'nav', 'aria-label': 'Menu principal' }, Object.entries(PAGES).map(([id, p]) => h('a', { href: `#/${id}`, dataset: { page: id } }, p.label)));
const main = h('main', { class: 'main', id: 'main', tabindex: '-1' });
clear(app,
  h('header', { class: 'top' }, h('div', { class: 'top-in' },
    h('a', { class: 'brand', href: '#/home' }, h('img', { class: 'logo-img', src: '/assets/gst-logo-sombre.svg', alt: 'StudioGLSC, accueil' })),
    nav, h('button', { class: 'nav-out', type: 'button', onclick: logout }, 'Déconnexion'))),
  main,
  h('footer', { class: 'foot' }, h('div', { class: 'foot-in' }, LINKS.map(([title, links]) => h('div', {}, h('h2', {}, title),
    h('ul', {}, links.map(([label, href]) => h('li', {}, h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, label)))))))));

async function route() {
  const mine = ++turn;
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const id = Object.hasOwn(PAGES, path) ? path : 'home';
  // les paramètres (ouvrir tel document, telle période) ne servent qu'une fois : on les retire de l'adresse
  if (query) history.replaceState(null, '', `#/${id}`);
  document.querySelectorAll('.overlay').forEach((o) => o.remove());
  for (const a of nav.children) {
    if (a.dataset.page === id) { a.setAttribute('aria-current', 'page'); a.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } else a.removeAttribute('aria-current');
  }
  document.title = `${PAGES[id].label} · Admin pro`;
  main.dataset.eyebrow = PAGES[id].eyebrow;
  if (typeof cleanup === 'function') cleanup();
  cleanup = null;
  clear(main, h('p', { class: 'loading' }, 'Chargement…'));
  const box = h('div', {});
  try {
    const mod = await import(`./modules/${PAGES[id].module}.js${VERSION}`);
    const stop = await mod.render(box, new URLSearchParams(query));
    if (mine !== turn) { if (typeof stop === 'function') stop(); return; } // une autre page a été demandée entre-temps
    cleanup = stop;
    clear(main, box);
  } catch (e) {
    console.error(e);
    if (mine !== turn) return;
    clear(main, h('div', { class: 'stack' }, h('h1', {}, PAGES[id].label), h('p', { class: 'error', role: 'alert' }, e.message || 'Impossible de charger cette page.'),
      h('div', {}, h('button', { class: 'btn', type: 'button', onclick: route }, 'Réessayer'))));
  }
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);
window.addEventListener('unhandledrejection', (e) => toast(e.reason?.message || 'Erreur inattendue', 'bad'));
route();
