// icônes du menu : clock wallet file-text send
// Accueil de gst.glsc.fr : les actions du jour (calculées par le serveur, lib/gst.php), les chiffres du moment, les encaissements et les échéances.
import { h, api, icon, clear, pill } from '../lib.js';
import { eur, plural, dayMonth, monthName, cap, when, linkBtn, external, URSSAF } from '../gst-ui.js';

/** Boutons d'une action : [libellé, adresse, lien externe ?]. Le premier est le geste attendu. */
const BUTTONS = {
  declaration: (r) => [['Noter la déclaration', `#/accounting?declare=${r.period}`], ['Ouvrir l’URSSAF', URSSAF, true]],
  invoice: (r) => [['Préparer la relance', `#/billing?relance=${r.doc}`], ['Voir la facture', `#/billing?doc=${r.doc}`]],
  quote: (r) => [['Préparer la relance', `#/billing?relance=${r.doc}`], ['Voir le devis', `#/billing?doc=${r.doc}`]],
  quote_accepted: (r) => [['Créer la facture', `#/billing?doc=${r.doc}`]],
  draft: (r) => [['Ouvrir le brouillon', `#/billing?doc=${r.doc}`]],
  reply: (r) => [['Lire et répondre', `#/studio?project=${r.project}`]],
  request: () => [['Voir la demande', '#/studio']],
  prospect: (r) => [['Ouvrir la fiche', `#/prospects?fiche=${r.prospect}`]],
  start: () => [['Ouvrir les réglages', '#/accounting?tab=settings']],
  leads: () => [['Trier', '#/prospects']],
  source: () => [['Voir les intégrations', '#/connections']],
  seller: () => [['Compléter', '#/billing?tab=settings']],
};
const SHOWN = 6;

export async function render(root) {
  const d = await api('gst/home');
  const n = d.actions.length;
  root.append(h('div', { class: 'home' },
    h('header', { class: 'home-head' }, h('h1', {}, n ? `${plural(n, 'action')} à faire aujourd’hui` : 'Tout est à jour'), h('p', {}, summary(d))),
    stats(d),
    h('div', { class: 'two' }, h('div', { class: 'home-col' }, todo(d), projects(d)),
      h('div', { class: 'home-col' }, h('section', {}, head('Encaissements', '#/accounting', 'Ouvrir la compta'), cash(d)), agenda(d)))));
}

const head = (title, href, label) => h('div', { class: 'sec-head' }, h('h2', {}, title), href ? h('a', { href }, label) : null);

function summary(d) {
  const parts = [];
  if (d.test_mode) parts.push('Mode test activé : les documents créés maintenant ne comptent pas ici.');
  const next = d.calendar.find((e) => e.type === 'urssaf');
  if (next) parts.push(`Prochaine déclaration URSSAF : ${next.period.label}, avant le ${dayMonth(next.date)}.`);
  const vat = Math.floor((d.revenue / Math.max(1, d.thresholds.vat_base)) * 100);
  if (vat >= 80) parts.push(vat < 100 ? `Tu es à ${vat} % du seuil de franchise de TVA (${eur(d.thresholds.vat_base)}).` : `Le seuil de franchise de TVA (${eur(d.thresholds.vat_base)}) est dépassé.`);
  if (d.studio_down) parts.push('Le service des demandes ne répond pas : demandes et projets ne sont pas comptés.');
  return parts.join(' ') || 'Rien en attente de ta part.';
}

function stats(d) {
  const month = d.cash.at(-2), before = d.cash.at(-3);
  const diff = before.paid ? Math.round((month.paid / before.paid - 1) * 100) : null;
  const cell = (ic, value, label, text) => h('div', {}, h('dt', {}, label), h('dd', { class: 'value' }, value), h('dd', {}, text), icon(ic));
  return h('dl', { class: 'stats' },
    cell('wallet', eur(month.paid), `Encaissé en ${monthName(month.month)}`, diff === null ? `${eur(d.revenue)} depuis janvier` : `${diff < 0 ? '−' : '+'}${Math.abs(diff)} % par rapport à ${monthName(before.month)}`),
    cell('clock', eur(d.unpaid.total), 'À encaisser', d.unpaid.late_total ? `dont ${eur(d.unpaid.late_total)} en retard` : d.unpaid.count ? `${plural(d.unpaid.count, 'facture')}, aucun retard` : 'aucune facture en attente'),
    cell('file-text', eur(d.to_invoice.total), 'À facturer', d.to_invoice.count ? `sur ${d.to_invoice.count} devis accepté${d.to_invoice.count > 1 ? 's' : ''}` : 'tout est facturé'),
    cell('send', eur(d.quotes_open.total), 'Devis en attente', d.quotes_open.count ? `${d.quotes_open.count} sans réponse` : 'aucun devis envoyé'));
}

function todo(d) {
  const list = h('ul', { class: 'list' });
  const draw = (all) => {
    const shown = all ? d.actions : d.actions.slice(0, SHOWN);
    clear(list, shown.map((a, i) => h('li', {}, h('h3', {}, a.title), a.amount ? h('span', { class: 'amount' }, eur(a.amount)) : h('span', {}), h('p', {}, a.text),
      h('div', { class: 'btn-row' }, BUTTONS[a.type](a.ref).map(([label, href, out], j) => linkBtn(label, href, i || j ? '' : 'primary', out ? external : {}))))),
    all || d.actions.length <= SHOWN ? null : h('li', {}, h('button', { class: 'link', type: 'button', onclick: () => draw(true) }, d.actions.length - SHOWN === 1 ? 'Voir la dernière' : `Voir les ${d.actions.length - SHOWN} autres`)));
  };
  if (d.actions.length) draw(false);
  else clear(list, h('li', {}, h('p', {}, 'Rien à traiter. Les factures en retard, devis sans réponse, déclarations et rappels de prospects s’affichent ici le jour où ils demandent une action.')));
  return h('section', {}, head('À faire'), list);
}

/** Sept mois : encaissé et, au-dessus, facturé pas encore payé. Survol, clic ou clavier pour lire un mois. */
function cash(d) {
  const max = Math.max(1, ...d.cash.map((m) => m.paid + m.due));
  const read = h('p', { class: 'cash-read', 'aria-live': 'polite' });
  let chosen = d.today.slice(0, 7);
  const show = (m) => { read.textContent = `${cap(monthName(m.month))} : ${eur(m.paid)} encaissés${m.due ? `, ${eur(m.due)} facturés pas encore payés` : ''}.`; };
  const buttons = d.cash.map((m) => {
    const total = m.paid + m.due;
    const bar = (v, cls) => (v > 0 ? h('i', { class: cls || null, style: { height: `${Math.max(2, (v / max) * 82)}%` } }) : null);
    return h('button', { type: 'button', 'aria-pressed': String(m.month === chosen), 'aria-label': `${monthName(m.month)} : ${eur(m.paid)} encaissés, ${eur(m.due)} en attente`,
      onclick: () => { chosen = m.month; buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(d.cash[i].month === chosen))); show(m); },
      onpointerenter: () => show(m), onpointerleave: () => show(d.cash.find((x) => x.month === chosen)), onfocus: () => show(m) },
    h('span', {}, total ? short(total) : ''), bar(m.due, 'wait'), bar(m.paid));
  });
  show(d.cash.find((m) => m.month === chosen));
  return h('div', { class: 'card' },
    h('div', { class: 'legend' }, h('span', {}, h('i', {}), 'Encaissé'), h('span', {}, h('i', { class: 'wait' }), 'Facturé, pas encore payé')),
    h('div', { class: 'cash' }, buttons), h('div', { class: 'cash-months', 'aria-hidden': 'true' }, d.cash.map((m) => h('span', {}, monthName(m.month, 'short')))), read);
}
const short = (cents) => (cents >= 100000 ? `${(cents / 100000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} k€` : eur(Math.round(cents / 100) * 100));

function agenda(d) {
  return h('section', {}, head('Prochaines échéances', '#/calendar', 'Toute l’année'),
    h('ul', { class: 'list agenda' }, d.calendar.map((e) => h('li', {}, h('span', { class: 'date' }, dayMonth(e.date, 'short')),
      h('h3', {}, e.title), h('p', {}, `${cap(when(d.today, e.date))}. ${e.period ? `${eur(e.period.revenue)} encaissés sur la période, environ ${eur(Math.round(e.period.contribution / 100) * 100)} de cotisations.` : e.text}`)))));
}

function projects(d) {
  const list = d.projects.length
    ? h('ul', { class: 'list' }, d.projects.map((p) => {
      const total = Math.max(1, p.steps.length);
      return h('li', {}, h('a', { class: 'link', href: `#/studio?project=${p.id}` }, p.client), p.unread ? pill(plural(p.unread, 'message'), 'coral') : h('span', {}),
        h('div', { class: 'meter', role: 'progressbar', 'aria-label': `Avancement de ${p.title}`, 'aria-valuemin': 0, 'aria-valuemax': total, 'aria-valuenow': p.current }, h('div', { class: 'meter-fill', style: { width: `${(p.current / total) * 100}%` } })),
        h('p', {}, `${p.title}, ${(p.steps[Math.min(p.current, total - 1)] || 'à démarrer').toLowerCase()}`));
    }))
    : h('div', { class: 'empty' }, h('p', {}, d.studio_down ? 'Le service des projets ne répond pas pour le moment.' : 'Aucun projet en cours. Crée-en un pour donner à un client un lien où suivre l’avancement.'), d.studio_down ? null : linkBtn('Créer un projet', '#/studio?tab=projects'));
  return h('section', {}, head('Projets en cours', '#/studio?tab=projects', 'Tous les projets'), list);
}
