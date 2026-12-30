// Script de la page — status.glsc.fr : l'armoire électrique du quartier, un disjoncteur par service.
// /status.json est écrit chaque minute par la sonde (status/collector). Tout le texte passe par textContent.
(function () {
  'use strict';

  var REFRESH_MS = 60000;
  var TITRES = {
    up: ['Tout marche', 'Rien à signaler sur les sites et les jeux.'],
    degraded: ['Ça rame un peu', 'Tout répond, mais plus lentement que d’habitude.'],
    partial: ['Une partie est coupée', 'Les services au levier baissé ne répondent plus. Les autres marchent.'],
    down: ['Tout est coupé', 'Aucun service ne répond pour le moment.'],
    error: ['On ne sait pas', 'L’état des services n’a pas pu être chargé. Nouvel essai dans une minute.']
  };
  var GROUPES = { 'Sites web': 'Les sites', 'Jeux': 'Les jeux', 'Infrastructure': 'Les bases de données' };
  // Messages techniques de la sonde, en clair.
  var CAUSES = { URLError: 'ne répondait pas', ConnectionRefusedError: 'connexion refusée', TimeoutError: 'trop long à répondre', timeout: 'trop long à répondre' };

  var data = null, noeuds = {}, plan = '', ouvert = null, fiche = null;
  var $ = function (id) { return document.getElementById(id); };
  $('year').textContent = new Date().getFullYear();

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function duree(sec) {
    sec = Math.max(0, Math.round(sec));
    if (sec < 60) return sec + '\u00a0s';
    if (sec < 3600) return Math.floor(sec / 60) + '\u00a0min';
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    if (h < 24) return h + ' h ' + (m < 10 ? '0' : '') + m;
    return Math.floor(h / 24) + ' j ' + (h % 24) + ' h';
  }
  function pct(v) { return v == null ? '–' : (v >= 99.995 ? '100' : v.toFixed(2).replace('.', ',')) + '\u00a0%'; }
  function jours(n) { return n + ' jour' + (n > 1 ? 's' : ''); }
  function cause(d) {
    var http = /^HTTP (\d+)$/.exec(d || '');
    return http ? 'erreur ' + http[1] : CAUSES[d] || d || '';
  }
  function svg(tag, attrs) {
    var e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    return e;
  }

  // ---------- Le titre donne la réponse ----------
  function titre(etat) {
    var t = TITRES[etat] || TITRES.error;
    if ($('overall-title').textContent !== t[0]) $('overall-title').textContent = t[0];
    $('overall-text').textContent = t[1];
    $('armoire').dataset.etat = etat === 'up' ? 'calme' : 'alerte'; // le chat se réveille
  }

  // ---------- Compteur et cadrans ----------
  function cadran(id, v) {
    if (v == null) return;
    $('m-' + id).textContent = Math.round(v) + ' %';
    $('g-' + id).style.setProperty('--p', Math.min(100, Math.max(0, v)));
  }
  function mesures(s) {
    if (!s) return;
    $('server').hidden = false;
    if (s.uptime_s != null) {
      var j = Math.floor(s.uptime_s / 86400), h = Math.floor(s.uptime_s / 3600);
      var chiffres = String(j || h);
      while (chiffres.length < 3) chiffres = '0' + chiffres;
      $('m-uptime').textContent = '';
      chiffres.split('').forEach(function (c) { $('m-uptime').append(el('b', null, c)); });
      var unite = (j ? 'jour' : 'heure') + ((j || h) > 1 ? 's' : '');
      $('m-uptime').setAttribute('aria-label', (j || h) + ' ' + unite);
      $('m-uptime-unit').textContent = unite;
    }
    if (s.load && s.cpus) cadran('load', 100 * s.load[0] / s.cpus);
    cadran('mem', s.mem_pct);
    cadran('disk', s.disk_pct);
  }

  // ---------- Les disjoncteurs ----------
  function disjoncteur(s) {
    var li = el('li'), b = el('button', 'disjoncteur');
    b.type = 'button';
    b.setAttribute('aria-expanded', 'false');
    var m = svg('svg', { 'class': 'manette', viewBox: '0 0 40 74', 'aria-hidden': 'true' });
    m.append(svg('path', { fill: '#16213F', d: 'M2 6h36v62H2z' }), svg('path', { fill: '#3A4560', d: 'M7 11h26v52H7z' }));
    var g = svg('g', { 'class': 'levier' });
    g.append(svg('path', { d: 'M5 12h30v24H5z' }), svg('rect', { x: 11, y: 20, width: 18, height: 3, fill: '#FFF' }), svg('rect', { x: 11, y: 26, width: 18, height: 3, fill: '#FFF' }));
    m.append(g);
    b.append(m, el('strong', null, s.name), el('span'));
    b.addEventListener('click', function () { ouvrir(ouvert === s.id ? null : s.id); });
    li.append(b);
    return li;
  }
  function services(d) {
    var root = $('groups'), cle = d.services.map(function (s) { return s.group + s.id + s.name; }).join('|');
    if (cle !== plan) { // la liste a changé : on remonte l'armoire
      plan = cle; noeuds = {}; fiche = null; root.textContent = '';
      var rangees = {};
      d.services.forEach(function (s) {
        if (!rangees[s.group]) {
          rangees[s.group] = el('ul', 'rangee');
          root.append(el('h2', null, GROUPES[s.group] || s.group), rangees[s.group]);
        }
        rangees[s.group].append(noeuds[s.id] = disjoncteur(s));
      });
    }
    d.services.forEach(function (s) {
      var b = noeuds[s.id].firstChild;
      b.dataset.etat = s.state;
      b.lastChild.textContent = s.state === 'down' ? 'Coupé' : s.state === 'degraded' ? 'Lent' : 'Marche';
    });
    $('armoire').hidden = false;
  }

  // ---------- La fiche, glissée sous la rangée du disjoncteur ----------
  function ouvrir(id) {
    if (ouvert && noeuds[ouvert]) noeuds[ouvert].firstChild.setAttribute('aria-expanded', 'false');
    if (fiche) fiche.remove();
    fiche = null;
    var s = id && data.services.filter(function (x) { return x.id === id; })[0];
    ouvert = s ? id : null;
    if (!s) return;
    var li = noeuds[id], dernier = li;
    li.firstChild.setAttribute('aria-expanded', 'true');
    while (dernier.nextElementSibling && dernier.nextElementSibling.offsetTop === li.offsetTop) dernier = dernier.nextElementSibling;
    fiche = el('li', 'fiche');
    remplir(s);
    dernier.after(fiche);
  }
  function remplir(s) {
    fiche.textContent = '';
    fiche.append(el('h3', null, s.name));
    var etat = s.state === 'down' ? 'Coupé en ce moment' + (s.detail ? ' (' + cause(s.detail) + ')' : '') + '.'
      : (s.state === 'degraded' ? 'Répond lentement, en ' : 'Répond en ') + s.latency_ms + ' ms.';
    fiche.append(el('p', null, etat + ' Disponible ' + pct(s.uptime_24h) + ' du temps sur 24 h et ' + pct(s.uptime_30d) + ' sur 30 jours.'
      + (s.cert_days != null ? ' Certificat valable encore ' + jours(s.cert_days) + '.' : '')));
    var suivis = s.days.filter(function (v) { return v != null; });
    var rates = suivis.filter(function (v) { return v < 100; }).length;
    fiche.append(el('p', null, jours(suivis.length) + (suivis.length > 1 ? ' suivis' : ' suivi') + ', ' + (rates ? 'dont ' + rates + ' avec au moins un raté.' : 'sans aucun raté.')));
    var bande = el('div', 'jours');
    bande.setAttribute('aria-hidden', 'true');
    s.days.forEach(function (v, i) {
      var b = el('i', v == null ? null : v >= 99.9 ? 'ok' : v >= 95 ? 'moyen' : 'bas-niveau');
      b.title = new Date(data.day_labels[i] + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) + ' : ' + (v == null ? 'pas de données' : pct(v));
      bande.append(b);
    });
    var dates = el('p', 'dates');
    dates.setAttribute('aria-hidden', 'true');
    dates.append(el('span', null, 'Il y a ' + s.days.length + ' jours'), el('span', null, 'Aujourd’hui'));
    fiche.append(bande, dates);
    if (s.link) {
      var a = el('a', 'lien', 'Ouvrir ' + s.link.replace(/^https?:\/\//, ''));
      a.href = s.link;
      fiche.append(a);
    }
  }

  // ---------- Les coupures ----------
  function coupures(liste) {
    var box = $('incidents');
    box.textContent = '';
    if (!liste.length) { box.append(el('p', null, 'Aucune pour l’instant.')); return; }
    var noms = {};
    data.services.forEach(function (s) { noms[s.id] = s.name; });
    var ul = el('ul');
    liste.forEach(function (i) {
      var li = el('li', 'coupure' + (i.end ? '' : ' ouverte'));
      var quand = new Date(i.start).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
      var c = cause(i.detail);
      li.append(el('strong', null, noms[i.service] || i.name), el('span', null, quand),
        el('span', null, (i.end ? duree(i.duration_s) : 'En cours depuis ' + duree(i.duration_s)) + (c ? ', ' + c : '')));
      ul.append(li);
    });
    box.append(ul);
  }

  function fraicheur() {
    if (!data) return;
    var age = (Date.now() - new Date(data.generated_at).getTime()) / 1000;
    var vieux = age > 3 * (data.interval_s || 60);
    $('updated').classList.toggle('vieux', vieux);
    $('updated').textContent = vieux ? 'Attention, ces données datent d’il y a ' + duree(age) + '.' : 'Vérifié il y a ' + duree(age) + '.';
  }

  function load() {
    fetch('/status.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) {
        var premiere = !data;
        data = d;
        titre(d.overall);
        mesures(d.server);
        services(d);
        coupures(d.incidents || []);
        fraicheur();
        if (fiche) {
          var s = d.services.filter(function (x) { return x.id === ouvert; })[0];
          if (s && !fiche.contains(document.activeElement)) remplir(s);
        } else if (premiere) { // une panne ? sa fiche s'ouvre d'office
          var malade = d.services.filter(function (x) { return x.state === 'down'; })[0] || d.services.filter(function (x) { return x.state !== 'up'; })[0];
          if (malade) ouvrir(malade.id);
        }
      })
      .catch(function () {
        if (data) { fraicheur(); return; }
        titre('error');
        $('incidents').textContent = '';
        $('incidents').append(el('p', null, 'La liste est indisponible pour le moment.'));
      });
  }

  // Le nombre de disjoncteurs par ligne change avec la largeur : la fiche se replace.
  var largeur = window.innerWidth;
  window.addEventListener('resize', function () {
    if (window.innerWidth === largeur) return;
    largeur = window.innerWidth;
    if (ouvert) ouvrir(ouvert);
  });

  load();
  setInterval(load, REFRESH_MS);
  setInterval(fraicheur, 5000);
})();
