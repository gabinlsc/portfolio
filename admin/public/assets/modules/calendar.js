// Échéances de l'année : déclarations URSSAF (avec leur état), CFE, options, impôt, facturation électronique. Règles dans lib/accounting.php (acct_calendar).
import { h, api, modal, pill, sectionHead, icon, clear } from '../lib.js';
import { eur, dateFull, monthName, cap, when, linkBtn, external, URSSAF } from '../gst-ui.js';

const PERIOD = { open: ['Période en cours', 'sky'], todo: ['À déclarer', 'banana'], late: ['En retard', 'coral'], declared: ['Déclarée, à payer', 'peach'], paid: ['Payée', 'mint'] };

const stateOf = (p, today) => (p.status === 'open' && p.from > today ? ['À venir', 'paper'] : PERIOD[p.status]);

export async function render(root) {
  const thisYear = new Date().getFullYear();
  const state = { year: thisYear };
  const box = h('div', {});
  root.append(box);
  const load = async (year) => {
    const d = await api(`accounting/calendar?year=${year}`);
    state.year = year;
    clear(box, view(d, thisYear, load));
  };
  await load(state.year);
}

function view(d, thisYear, load) {
  const next = d.events.find((e) => !e.done && (e.late || e.date >= d.today));
  const step = (y, label, name) => h('button', { class: 'icon-btn', type: 'button', 'aria-label': label, disabled: y > thisYear + 1 || y < 2024 || null, onclick: () => load(y).then(() => document.querySelector(`[data-go=${name}]`)?.focus()), dataset: { go: name } }, icon(name === 'prev' ? 'arrow-left' : 'arrow-right'));
  const intro = next ? `Prochaine échéance : ${next.title.charAt(0).toLowerCase()}${next.title.slice(1)}, ${when(d.today, next.date)} (${dateFull(next.date)}).` : `Plus aucune échéance en ${d.year}.`;
  const months = Array.from({ length: 12 }, (_, i) => `${d.year}-${String(i + 1).padStart(2, '0')}`);
  return h('div', { class: 'stack' },
    sectionHead(`Échéances ${d.year}`, intro,
      h('div', { class: 'row' }, step(d.year - 1, 'Année précédente', 'prev'), h('b', {}, String(d.year)), step(d.year + 1, 'Année suivante', 'next')),
      h('div', { class: 'row' }, linkBtn('Déclarer à l’URSSAF', URSSAF, '', external),
        next ? h('a', { class: 'btn btn-primary', href: `/api/accounting/export?type=calendar&year=${d.year}`, download: '' }, icon('calendar'), h('span', {}, 'Ajouter à mon agenda')) : null)),
    h('div', { class: 'cal' }, months.map((m) => {
      const events = d.events.filter((e) => e.date.startsWith(m));
      const now = d.today.slice(0, 7);
      return h('section', { class: ['cal-month', m === now && 'now', m < now && 'past'] }, h('h3', {}, cap(monthName(m))),
        h('ul', {}, events.map((e) => h('li', { class: [(e.done || (e.date < d.today && !e.late)) && 'done', e.late && 'late'] }, h('span', { class: 'cal-day' }, String(Number(e.date.slice(8)))),
          h('button', { class: 'link', type: 'button', onclick: () => detail(e, d.today) }, e.title), e.period ? pill(...stateOf(e.period, d.today)) : null))));
    })),
    h('p', { class: 'muted' }, 'Le fichier d’agenda contient les échéances à venir de l’année affichée et de la suivante, avec un rappel 7 jours puis 1 jour avant, sans montant ni nom de client. Les dates réglementaires viennent de service-public.gouv.fr ; la date de CFE exacte est sur ton avis.'));
}

function detail(e, today) {
  const p = e.period;
  const close = modal({ title: e.title, body: h('div', { class: 'stack' },
    h('p', {}, `${dateFull(e.date)}, ${e.done ? 'c’est fait' : e.date < today && !e.late ? 'date passée' : when(today, e.date)}.`),
    h('p', { class: 'muted' }, e.text),
    p ? h('dl', { class: 'facts' }, h('dt', {}, 'État'), h('dd', {}, stateOf(p, today)[0]), h('dt', {}, 'Encaissé sur la période'), h('dd', {}, eur(p.revenue)), h('dt', {}, 'Cotisations estimées'), h('dd', {}, eur(p.contribution)),
      p.declared_at ? [h('dt', {}, 'Déclarée le'), h('dd', {}, dateFull(p.declared_at))] : null, p.paid_at ? [h('dt', {}, 'Payée le'), h('dd', {}, dateFull(p.paid_at))] : null) : null),
  actions: p ? [linkBtn('Ouvrir l’URSSAF', URSSAF, '', external), linkBtn(p.declared_at ? 'Modifier la déclaration' : 'Noter la déclaration', `#/accounting?declare=${p.key}`, 'primary')]
    : [h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Fermer')] });
}
