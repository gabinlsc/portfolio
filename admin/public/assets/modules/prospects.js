// Prospects : un seul tableau pour tous les contacts, quelle que soit l'origine. Les demandes de studio.glsc.fr y figurent aussi (elles restent dans leur service).
import { h, api, attempt, toast, modal, confirmBox, formModal, sectionHead, btn, clear, copy, pill, ago } from '../lib.js';
import { eur, toCents, plural, dayMonth, daysBetween, linkBtn, SOURCES, STAGES } from '../gst-ui.js';

const SOURCE = Object.fromEntries(SOURCES), STAGE = Object.fromEntries(STAGES);
const TO_REQUEST = { todo: 'new', contacted: 'contacted', quote: 'quote', won: 'won', lost: 'lost' }; // étapes ↔ statuts du service studio
const FROM_REQUEST = Object.fromEntries(Object.entries(TO_REQUEST).map(([a, b]) => [b, a]));

export async function render(root, params) {
  const state = { source: 'all', lost: false, items: [], leads: [], today: '', down: null };
  const box = h('div', {});
  root.append(box);
  const load = async () => {
    const d = await api('prospects/list');
    Object.assign(state, { today: d.today, down: d.down, leads: d.leads, items: [
      ...d.prospects.map((p) => ({ ...p, ref: `PRO-${String(p.id).padStart(3, '0')}`, key: `p${p.id}` })),
      ...d.requests.map((r) => ({ key: `r${r.id}`, request: r.id, ref: 'Formulaire', name: r.name, need: r.service, amount: 0, stage: FROM_REQUEST[r.status] || 'todo', source: 'site',
        email: r.email || '', phone: r.phone || '', note: r.note || '', message: r.message || '', updated: r.at, details: [r.activity, r.timing].filter(Boolean).join(', ') })),
    ] });
    draw();
  };
  const draw = () => clear(box, view(state, load, draw));
  await load();
  const wanted = params?.get('fiche');
  const found = wanted && state.items.find((x) => String(x.id) === wanted);
  if (found) setTimeout(() => sheet(found, state, load), 0);
}

function view(state, load, draw) {
  const open = state.items.filter((x) => x.stage !== 'won' && x.stage !== 'lost');
  const value = open.reduce((a, x) => a + x.amount, 0);
  const sources = [['all', 'Tous'], ...SOURCES.filter(([k]) => state.items.some((x) => x.source === k))];
  const lost = state.items.filter((x) => x.stage === 'lost').length;
  const filter = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Filtrer par origine' }, sources.map(([k, label]) =>
    h('button', { type: 'button', class: ['seg', state.source === k && 'active'], 'aria-pressed': String(state.source === k), onclick: () => { state.source = k; draw(); } }, label)));
  const head = sectionHead('Prospects', open.length ? `${plural(open.length, 'contact')} en cours${value ? `, pour ${eur(value)} de projets possibles` : ''}.` : 'Tous tes contacts au même endroit, de la première prise de contact à la signature.',
    h('div', { class: 'row' }, state.items.length ? filter : null, lost ? btn(state.lost ? 'Masquer les perdus' : `Voir les perdus (${lost})`, () => { state.lost = !state.lost; draw(); }, { kind: 'ghost' }) : null),
    h('div', { class: 'row' }, btn('Coller une liste', () => importList(load)), btn('Nouveau prospect', () => edit(null, state, load), { kind: 'primary', iconName: 'plus' })));
  const down = state.down ? h('p', { class: 'muted' }, `Les demandes de studio.glsc.fr ne sont pas affichées : ${state.down}`) : null;
  const inbox = state.leads.length ? sorting(state, load, draw) : null;
  if (!state.items.length) {
    return h('div', { class: 'stack' }, head, down, inbox, h('div', { class: 'empty' }, h('p', {}, 'Aucun prospect pour l’instant. Branche ta boîte mail et Instagram pour que gst te propose tes contacts ; les demandes reçues sur studio.glsc.fr arrivent ici toutes seules.'), linkBtn('Ouvrir les intégrations', '#/connections')));
  }
  const stages = STAGES.filter(([k]) => k !== 'lost' || state.lost);
  return h('div', { class: 'stack' }, head, down, inbox,
    h('div', { class: ['board', stages.length > 4 && 'five'] }, stages.map(([k, label]) => column(k, label, state, load))));
}

/** Personnes inconnues qui ont écrit par e-mail ou sur Instagram : un clic pour en faire un prospect, un autre pour ne plus les voir. */
const LEADS_SHOWN = 4;
function sorting(state, load, draw) {
  const shown = state.allLeads ? state.leads : state.leads.slice(0, LEADS_SHOWN);
  const act = async (path, l, ok) => { if (await attempt(() => api(path, { body: { id: l.id } }), ok)) load(); };
  return h('section', {},
    h('div', { class: 'sec-head' }, h('h2', {}, `À trier (${state.leads.length})`), h('span', { class: 'muted' }, 'Ils ont écrit et ne sont pas encore dans tes prospects')),
    h('ul', { class: 'list leads' }, shown.map((l) => h('li', {},
      h('h3', {}, l.name, l.name.toLowerCase() === l.address ? null : [' ', h('span', { class: 'id' }, l.source === 'instagram' ? `@${l.address}` : l.address)]),
      h('span', { class: 'muted' }, `${SOURCE[l.source]}, ${ago(l.at)}`),
      l.subject ? h('p', { class: 'lead-subject' }, l.subject) : null,
      l.excerpt ? h('p', { class: 'lead-text' }, l.excerpt.replace(/\n{2,}/g, '\n')) : null,
      h('div', { class: 'btn-row' }, btn('Ajouter aux prospects', () => act('connections/lead/add', l, `${l.name} ajouté aux prospects`)),
        btn('Ignorer', () => act('connections/lead/ignore', l, `${l.name} ne sera plus proposé`), { kind: 'ghost' })))),
    state.leads.length > shown.length ? h('li', {}, h('button', { class: 'link', type: 'button', onclick: () => { state.allLeads = true; draw(); } }, `Voir les ${state.leads.length} contacts`)) : null));
}

function column(stage, label, state, load) {
  const items = state.items.filter((x) => x.stage === stage && (state.source === 'all' || x.source === state.source)).sort((a, b) => (a.follow_up || '9').localeCompare(b.follow_up || '9') || b.updated - a.updated);
  const total = items.reduce((a, x) => a + x.amount, 0);
  const col = h('section', { class: 'kcol', 'aria-label': label,
    ondragover: (e) => { if (state.drag) { e.preventDefault(); col.classList.add('over'); } },
    ondragleave: (e) => { if (!col.contains(e.relatedTarget)) col.classList.remove('over'); },
    ondrop: (e) => { e.preventDefault(); col.classList.remove('over'); const x = state.drag; state.drag = null; if (x && x.stage !== stage) move(x, stage, load); } },
  h('header', { class: 'kcol-head' }, h('h2', {}, label), h('span', {}, String(items.length)), h('span', {}, total ? eur(total) : '')),
  items.length ? items.map((x) => cardOf(x, state, load)) : h('p', { class: 'none' }, 'Personne à cette étape'));
  return col;
}

function cardOf(x, state, load) {
  const select = h('select', { class: 'stage', 'aria-label': `Étape de ${x.name}`, onchange: () => move(x, select.value, load, true) }, STAGES.map(([k, l]) => h('option', { value: k, selected: k === x.stage || null }, l)));
  const due = x.follow_up && x.stage !== 'won' && x.stage !== 'lost' ? daysBetween(state.today, x.follow_up) : null;
  const el = h('article', { class: 'kcard', draggable: 'true', dataset: { key: x.key },
    ondragstart: (e) => { state.drag = x; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', x.name); el.classList.add('dragging'); },
    ondragend: () => { state.drag = null; el.classList.remove('dragging'); } },
  h('div', { class: 'row-between' }, h('span', { class: 'id' }, x.ref), h('span', { class: 'pill' }, SOURCE[x.source])),
  h('button', { class: 'link', type: 'button', onclick: () => sheet(x, state, load) }, x.name),
  x.need ? h('p', {}, x.need) : null,
  due !== null ? h('div', {}, pill(due < 0 ? `Rappel du ${dayMonth(x.follow_up)}` : due === 0 ? 'Rappel aujourd’hui' : `Rappel le ${dayMonth(x.follow_up)}`, due <= 0 ? 'coral' : 'sky')) : null,
  h('div', { class: 'row-between' }, h('span', {}, x.amount ? eur(x.amount) : ''), select));
  return el;
}

const setStage = (x, stage) => (x.request ? api('studio/request', { body: { id: x.request, status: TO_REQUEST[stage] } }) : api('prospects/stage', { body: { id: x.id, stage } }));
async function move(x, stage, load, focus) {
  await attempt(() => setStage(x, stage), `${x.name} : ${STAGE[stage].toLowerCase()}`);
  await load(); // même en cas d'échec : le tableau revient à l'état réel
  if (focus) document.querySelector(`[data-key="${x.key}"] select`)?.focus();
}

// ---------------------------------------------------------------- fiche
function sheet(x, state, load) {
  const row = (label, value) => (value ? [h('dt', {}, label), h('dd', {}, value)] : null);
  const subject = encodeURIComponent('Votre projet avec StudioGLSC');
  const note = x.request ? h('textarea', { class: 'input', rows: 3, 'aria-label': 'Notes privées', placeholder: 'Notes privées' }, x.note) : null;
  const remove = async () => {
    if (!(await confirmBox(`Supprimer ${x.name} et ses notes ? C’est définitif.`))) return;
    if (await attempt(() => (x.request ? api('studio/request/delete', { body: { id: x.request } }) : api('prospects/delete', { body: { id: x.id } })), 'Prospect supprimé')) { close(); load(); }
  };
  const quote = async () => {
    const r = await attempt(() => (x.request ? clientOf(x) : api('prospects/client', { body: { id: x.id } })));
    if (r) location.hash = `#/billing?new=quote&client=${r.client_id}&subject=${encodeURIComponent(x.need || '')}`;
  };
  const close = modal({ title: x.name, body: h('div', { class: 'stack' },
    h('div', { class: 'row' }, h('span', { class: 'id' }, x.ref), h('span', { class: 'pill' }, STAGE[x.stage]), h('span', { class: 'pill' }, SOURCE[x.source])),
    h('dl', { class: 'facts' },
      row('Besoin', x.need), row('Montant', x.amount ? eur(x.amount) : null), row('Contact', x.contact), row('Détails', x.details),
      row('E-mail', x.email ? h('a', { href: `mailto:${encodeURIComponent(x.email)}?subject=${subject}` }, x.email) : null),
      row('Instagram', x.handle ? h('a', { href: `https://www.instagram.com/${encodeURIComponent(x.handle)}/`, target: '_blank', rel: 'noopener noreferrer' }, `@${x.handle}`) : null),
      row('Téléphone', x.phone ? h('a', { href: `tel:${x.phone.replace(/[^\d+]/g, '')}` }, x.phone) : null),
      row('Rappel', x.follow_up ? dayMonth(x.follow_up) : null)),
    x.message ? h('p', { class: 'pre-wrap' }, x.message) : null,
    note || (x.note ? h('p', { class: 'pre-wrap muted' }, x.note) : null)),
  actions: [
    btn('Supprimer', remove, { kind: 'ghost' }),
    x.request ? btn('Enregistrer la note', async () => { if (await attempt(() => api('studio/request', { body: { id: x.request, note: note.value } }), 'Note enregistrée')) { close(); load(); } })
      : btn('Modifier', () => { close(); edit(x, state, load); }),
    btn('Préparer un devis', quote, { kind: 'primary' }),
  ] });
}

/** Client d'une demande du site : celui qui a déjà cet e-mail, sinon une nouvelle fiche. */
async function clientOf(x) {
  const known = (await api('billing/overview')).clients.find((c) => c.email && c.email.toLowerCase() === x.email.toLowerCase());
  return { client_id: known ? known.id : (await api('billing/client', { body: { name: x.name, email: x.email, phone: x.phone.slice(0, 30) } })).id };
}

function edit(x, state, load) {
  formModal({ title: x ? `Modifier ${x.name}` : 'Nouveau prospect', submit: x ? 'Enregistrer' : 'Ajouter',
    fields: [
      { name: 'name', label: 'Nom ou entreprise', required: true, max: 120, value: x?.name },
      { name: 'need', label: 'Besoin', max: 200, value: x?.need, placeholder: 'Site vitrine, réservation en ligne…' },
      { name: 'source', label: 'Origine', type: 'select', value: x?.source || (state.source === 'all' ? 'email' : state.source), options: SOURCES },
      { name: 'stage', label: 'Étape', type: 'select', value: x?.stage || 'todo', options: STAGES },
      { name: 'amount', label: 'Montant estimé (€)', max: 14, value: x?.amount ? String(x.amount / 100).replace('.', ',') : '' },
      { name: 'follow_up', label: 'Me le rappeler le', type: 'date', value: x?.follow_up || '', hint: 'Ce jour-là, il apparaît dans « À faire » sur l’accueil.' },
      { name: 'contact', label: 'Personne à contacter', max: 80, value: x?.contact },
      { name: 'email', label: 'E-mail', type: 'email', max: 120, value: x?.email },
      { name: 'handle', label: 'Compte Instagram', max: 60, value: x?.handle, placeholder: 'nom.du.compte' },
      { name: 'phone', label: 'Téléphone', max: 30, value: x?.phone },
      { name: 'note', label: 'Notes', type: 'textarea', rows: 3, max: 2000, value: x?.note }],
    onSubmit: async (v) => {
      await api('prospects/save', { body: { ...v, amount: toCents(v.amount), id: x?.id } });
      await load();
      toast(x ? 'Prospect enregistré' : 'Prospect ajouté', 'good');
    } });
}

// ---------------------------------------------------------------- ajout groupé
const FORMAT = 'Nom ; besoin ; montant ; origine ; e-mail ou @instagram';
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function parseLines(text) {
  return text.split('\n').map((l) => l.split(/[;\t]/).map((c) => c.trim())).filter((c) => c[0]).map(([name, need = '', amount = '', source = '', contact = '']) => {
    const handle = contact.startsWith('@') ? contact.slice(1) : '';
    const key = SOURCES.find(([k, l]) => source && (plain(l) === plain(source) || k === plain(source)))?.[0] || (handle ? 'instagram' : contact ? 'email' : 'autre');
    return { name, need, amount: toCents(amount), source: key, email: handle ? '' : contact, handle };
  });
}

function importList(load) {
  formModal({ title: 'Coller une liste', submit: 'Ajouter',
    fields: [{ name: 'text', label: 'Un prospect par ligne', type: 'textarea', rows: 8, required: true, placeholder: 'Hôtel Bellevue ; Réservation en ligne ; 5400 ; Instagram ; @hotel.bellevue', hint: `Format : ${FORMAT}. Seul le nom est obligatoire. Les noms déjà présents sont ignorés.` }],
    extra: [h('div', {}, btn('Copier le format pour Muse', () => copy(`Donne-moi mes prospects, un par ligne, dans ce format exact, sans autre texte :\n${FORMAT}\nOrigine : E-mail, Instagram, Site, Bouche à oreille ou Autre.`, 'Consigne copiée')))],
    onSubmit: async (v) => {
      const rows = parseLines(v.text);
      if (!rows.length) throw new Error('Aucune ligne lisible.');
      const r = await api('prospects/import', { body: { rows } });
      await load();
      toast(`${plural(r.added, 'prospect')} ajouté${r.added > 1 ? 's' : ''}${r.skipped ? `, ${r.skipped} déjà présent${r.skipped > 1 ? 's' : ''}` : ''}`, 'good');
    } });
}
