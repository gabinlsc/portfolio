// Accueil : l'essentiel de tous les modules en un coup d'œil.
import { h, api, icon, card, gauge, columns, pill, num, pct, duration, countdown, dayLabel, ago, sectionHead } from '../lib.js';

const more = (href, label = 'Voir') => h('a', { class: 'more', href }, label, icon('arrow-right'));

export async function render(root) {
  const d = await api('dashboard/summary');
  const now = new Date();
  const hello = now.getHours() < 18 ? 'Salut' : 'Bonsoir';

  root.append(
    sectionHead(`${hello} Gabin`, now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })),
    h('div', { class: 'quicklinks' }, d.links.map((l) => h('a', { class: ['sticker', `c-${l.color}`], href: l.url, target: '_blank', rel: 'noopener' }, l.label, icon('external-link')))),
    alerts(d.alerts),
    h('div', { class: 'grid grid-dash' },
      serverCard(d.health),
      trafficCard(d.traffic),
      gamesCard(d.games, d.sites),
      kanbanCard(d.kanban),
      deadlinesCard(d.deadlines),
      securityCard(d.ssh_fails, d.files),
      commitsCard(d.commits)));
  // rafraîchit discrètement toutes les 60 s
  const timer = setInterval(async () => {
    if (document.hidden || !root.isConnected) return;
    try {
      const fresh = await api('dashboard/summary');
      const old = root.querySelector('.grid-dash');
      if (old) old.replaceWith(h('div', { class: 'grid grid-dash' }, serverCard(fresh.health), trafficCard(fresh.traffic), gamesCard(fresh.games, fresh.sites),
        kanbanCard(fresh.kanban), deadlinesCard(fresh.deadlines), securityCard(fresh.ssh_fails, fresh.files), commitsCard(fresh.commits)));
      root.querySelector('.garde')?.replaceWith(alerts(fresh.alerts));
    } catch { /* silencieux */ }
  }, 60000);
  return () => clearInterval(timer);
}

/** Le chat de garde : endormi si tout va bien, les yeux ouverts s'il y a une alerte. */
const chat = () => {
  return h('svg', { class: 'garde-chat', viewBox: '-250 -450 420 452', 'aria-hidden': 'true' },
    h('path', { d: 'M-90 -30C-190 -20 -240 -120 -190 -190', fill: 'none', stroke: '#111', 'stroke-width': 34, 'stroke-linecap': 'round' }),
    h('path', { d: 'M-120 0C-140 -150 -90 -250 0 -250C90 -250 140 -150 120 0Z M-104 -320L-96 -436L-34 -382Z M104 -320L96 -436L34 -382Z M-116 -296A116 98 0 1 1 116 -296A116 98 0 1 1 -116 -296Z', fill: '#111' }),
    h('path', { 'data-chat': 'dort', d: 'M-76 -296q28 22 56 0M20 -296q28 22 56 0', fill: 'none', stroke: '#FFD84D', 'stroke-width': 12, 'stroke-linecap': 'round' }),
    h('g', { 'data-chat': 'veille' }, [-48, 48].map((x) => [h('circle', { cx: x, cy: -300, r: 34, fill: '#FFD84D' }), h('rect', { x: x - 8, y: -328, width: 16, height: 56, rx: 8, fill: '#111' })])));
};

function alerts(list) {
  const box = list.length
    ? h('div', { class: 'alerts' }, list.map((a) => h('p', { class: ['alert', `alert-${a.level}`] }, a.level === 'bad' ? icon('circle-alert') : icon('triangle-alert'), a.text)))
    : h('p', { class: 'alerts-ok' }, icon('circle-check'), 'Tout va bien, rien à signaler.');
  return h('div', { class: ['garde', list.length && 'alerte'] }, chat(), box);
}

function serverCard(hl) {
  if (!hl) return card('Serveur', h('p', { class: 'muted' }, 'En attente des premières mesures.'), { actions: more('#/health') });
  const memP = pct(hl.mem.used, hl.mem.total), diskP = pct(hl.disk.used, hl.disk.total);
  return card('Serveur', h('div', { class: 'stack-sm' },
    h('div', { class: 'meter' }, h('span', {}, 'CPU'), gauge(hl.cpu, { label: 'CPU' }), h('b', {}, `${Math.round(hl.cpu)} %`)),
    h('div', { class: 'meter' }, h('span', {}, 'RAM'), gauge(memP, { label: 'RAM' }), h('b', {}, `${memP} %`)),
    h('div', { class: 'meter' }, h('span', {}, 'Disque'), gauge(diskP, { warn: 75, bad: 85, label: 'Disque' }), h('b', {}, `${diskP} %`)),
    h('p', { class: 'muted small' }, `En ligne depuis ${duration(hl.uptime)} · charge ${hl.load[0].toFixed(2)}`)), { actions: more('#/health') });
}

function trafficCard(t) {
  if (!t) return card('Trafic', h('p', { class: 'muted' }, 'En attente des premières mesures.'), { actions: more('#/traffic') });
  const diff = t.yesterday ? Math.round((100 * (t.today - t.yesterday)) / t.yesterday) : null;
  return card('Trafic aujourd’hui', h('div', {},
    h('div', { class: 'kpis' },
      h('div', { class: 'kpi' }, h('b', {}, num(t.today)), h('span', {}, 'pages vues')),
      h('div', { class: 'kpi' }, h('b', {}, num(t.visitors)), h('span', {}, 'visiteurs')),
      diff !== null ? h('div', { class: 'kpi' }, h('b', { class: diff >= 0 ? 'up' : 'down' }, `${diff >= 0 ? '+' : ''}${diff} %`), h('span', {}, 'vs hier')) : null),
    columns(t.week.map((d) => ({ label: dayLabel(d.day), value: d.views })), { color: 'sky' })), { actions: more('#/traffic') });
}

function gamesCard(games, sites) {
  const state = (s) => (s === 'running' ? pill('en ligne', 'mint') : pill(s === 'exited' ? 'arrêté' : s || '?', 'coral'));
  return card('Jeux & sites', h('div', { class: 'stack-sm' },
    games.length ? h('ul', { class: 'rows' }, games.map((g) => h('li', {}, h('b', {}, g.name), state(g.state), h('span', { class: 'muted' }, `${g.players} connecté${g.players > 1 ? 's' : ''}`))))
      : h('p', { class: 'muted' }, 'Pas d’info sur les conteneurs.'),
    sites.length ? h('div', { class: 'dots' }, sites.map((s) => h('span', { class: ['dot-item'], title: s.status }, h('i', { class: s.status === 'up' ? 'c-mint' : s.status === 'down' ? 'c-coral' : 'c-banana' }), s.name))) : null),
    { actions: more('#/games') });
}

function kanbanCard(k) {
  if (!k.board) return card('Kanban', h('p', { class: 'muted' }, 'Aucun tableau.'), { actions: more('#/kanban') });
  return card(`Kanban · ${k.board.name}`, h('div', { class: 'kanban-mini' }, k.columns.map((c) => h('div', { class: ['mini-col', `c-${c.color}`] }, h('b', {}, num(c.n)), h('span', {}, c.name)))),
    { actions: more('#/kanban', 'Ouvrir') });
}

function deadlinesCard(list) {
  return card('Prochaines échéances', list.length ? h('ul', { class: 'rows' }, list.map((dl) => {
    const c = countdown(dl.due);
    return h('li', {}, h('span', { class: 'grow' }, h('b', {}, dl.title), dl.course ? h('small', { class: 'muted' }, ' · ' + dl.course) : null), pill(c.text, c.kind === 'bad' ? 'coral' : c.kind === 'warn' ? 'banana' : 'mint'));
  })) : h('p', { class: 'muted' }, 'Rien à rendre, profite.'), { actions: more('#/school') });
}

function securityCard(fails, files) {
  return card('Sécurité & partage', h('div', { class: 'kpis' },
    h('div', { class: 'kpi' }, h('b', {}, fails === null ? '–' : num(fails)), h('span', {}, 'échecs SSH (24 h)')),
    h('div', { class: 'kpi' }, h('b', {}, num(files)), h('span', {}, 'fichiers partagés'))), { actions: more('#/security') });
}

function commitsCard(commits) {
  return card('Derniers commits', commits.length ? h('ul', { class: 'rows' }, commits.map((c) => h('li', {},
    h('span', { class: 'grow' }, h('b', {}, c.repo), ' ', h('span', { class: 'muted' }, c.message)), h('small', { class: 'muted nowrap' }, ago(c.at)))))
    : h('p', { class: 'muted' }, 'Pas encore récupérés.'), { actions: more('#/github') });
}
