// Petites briques propres à gst.glsc.fr (le reste vient de lib.js, partagé avec l'admin).
import { h } from './lib.js';

const whole = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
/** Centimes → « 1 200 € », avec les centimes seulement quand il y en a. */
export const eur = (cents) => ((cents || 0) % 100 ? exact : whole).format((cents || 0) / 100);
export const toCents = (v) => { const n = parseFloat(String(v).replace(/[^\d,.-]/g, '').replace(',', '.')); return Number.isFinite(n) ? Math.round(n * 100) : 0; };
export const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;
const at = (iso) => new Date(iso + 'T12:00');
export const dayMonth = (iso, month = 'long') => at(iso).toLocaleDateString('fr-FR', { day: 'numeric', month });
export const dateFull = (iso) => at(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
export const monthName = (ym, month = 'long') => at(ym + '-01').toLocaleDateString('fr-FR', { month });
export const daysBetween = (a, b) => Math.round((at(b) - at(a)) / 86400000);
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** « aujourd’hui », « dans 3 jours », « en retard de 2 jours ». */
export function when(today, iso) {
  const n = daysBetween(today, iso);
  return n === 0 ? 'aujourd’hui' : n === 1 ? 'demain' : n > 0 ? `dans ${n} jours` : `en retard de ${plural(-n, 'jour')}`;
}
/** Lien qui a l'allure d'un bouton. */
export const linkBtn = (label, href, kind = '', props = {}) => h('a', { class: ['btn', kind && `btn-${kind}`], href, ...props }, label);
export const external = { target: '_blank', rel: 'noopener noreferrer' };
export const URSSAF = 'https://www.autoentrepreneur.urssaf.fr';

export const SOURCES = [['email', 'E-mail'], ['instagram', 'Instagram'], ['site', 'Site'], ['bouche', 'Bouche à oreille'], ['autre', 'Autre']];
export const STAGES = [['todo', 'À contacter'], ['contacted', 'Contacté'], ['quote', 'Devis envoyé'], ['won', 'Signé'], ['lost', 'Perdu']];
