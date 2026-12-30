// Script de la page — share.glsc.fr (projets/index.html)
// Sans lui, une caisse s'ouvre quand même : son lien mène à sa fiche (#stellar…).
(function () {
  'use strict';
  document.getElementById('year').textContent = new Date().getFullYear();
  document.documentElement.classList.add('js');

  // ---------- Caisses ----------
  var caisses = Array.prototype.slice.call(document.querySelectorAll('.caisse[href^="#"]'));
  function fiche(c) { return document.getElementById(c.getAttribute('href').slice(1)); }

  function ouvrir(choix, defiler) {
    caisses.forEach(function (c) {
      var on = c === choix;
      c.setAttribute('aria-expanded', on ? 'true' : 'false');
      fiche(c).classList.toggle('ouvert', on);
    });
    history.replaceState(null, '', choix ? choix.getAttribute('href') : location.pathname + location.search);
    if (choix && defiler) {
      var calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      // La caisse reste en vue, sa fiche juste dessous.
      choix.scrollIntoView({ block: fiche(choix).getBoundingClientRect().bottom > window.innerHeight ? 'start' : 'nearest', behavior: calme ? 'auto' : 'smooth' });
    }
  }
  function depuisAdresse() {
    var c = caisses.filter(function (x) { return x.getAttribute('href') === location.hash; })[0];
    ouvrir(c || null, !!c);
  }

  caisses.forEach(function (c) {
    c.setAttribute('aria-controls', c.getAttribute('href').slice(1));
    c.addEventListener('click', function (ev) {
      ev.preventDefault();
      ouvrir(c.getAttribute('aria-expanded') === 'true' ? null : c, true);
    });
    fiche(c).querySelector('.fermer').addEventListener('click', function (ev) {
      ev.preventDefault();
      ouvrir(null);
      c.focus();
    });
  });
  window.addEventListener('hashchange', depuisAdresse);
  depuisAdresse();

  // ---------- Familles : les autres caisses passent dans l'ombre ----------
  var filtres = Array.prototype.slice.call(document.querySelectorAll('[data-filtre]'));
  filtres[0].parentNode.hidden = false;
  filtres.forEach(function (b) {
    b.addEventListener('click', function () {
      var f = b.dataset.filtre;
      filtres.forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
      caisses.forEach(function (c) { c.classList.toggle('eteinte', !!f && !c.parentNode.classList.contains(f)); });
    });
  });
})();

// Mesure d'audience maison (sans cookie) : un clic important = une requête vers /_glsc/b.gif?e=…, comptée par admin.glsc.fr.
(function () {
  'use strict';
  function track(e) {
    try { fetch('/_glsc/b.gif?e=' + encodeURIComponent(e), { keepalive: true, cache: 'no-store' }).catch(function () {}); } catch (err) { /* rien */ }
  }
  window.glscTrack = track;
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest ? ev.target.closest('a, button') : null;
    if (!el) return;
    var e = el.getAttribute('data-track') || (function (a) {
      var card = a.closest('.proj');
      if (!card || a.tagName !== 'A') return '';
      if (a.classList.contains('fermer')) return '';
      var title = card.dataset.nom || '';
      title = title.split('·')[0].replace(/[^\w\u00C0-\u017F -]/g, '').trim().slice(0, 30);
      return 'project:' + title + (a.classList.contains('act-play') ? ' (jouer)' : ' (code)');
    })(el);
    if (e) track(e);
  });
})();

// Activité GitHub en direct : /github.json est écrit par la sonde de admin.glsc.fr (toutes les 15 min).
(function () {
  'use strict';
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function pluriel(n, mot) { return n + ' ' + mot + (n > 1 ? 's' : ''); }
  function ago(t) {
    var s = Math.max(0, Date.now() / 1000 - t);
    if (s < 3600) return 'il y a ' + pluriel(Math.max(1, Math.round(s / 60)), 'minute');
    if (s < 86400) return 'il y a ' + pluriel(Math.round(s / 3600), 'heure');
    var d = Math.round(s / 86400);
    if (d < 31) return 'il y a ' + pluriel(d, 'jour');
    var m = Math.round(d / 30.4);
    return m < 12 ? 'il y a ' + m + ' mois' : 'il y a plus d’un an';
  }

  fetch('/github.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (data) {
    if (!data || !Array.isArray(data.repos)) return;
    var depots = {};
    data.repos.forEach(function (r) { depots[r.name.toLowerCase()] = r; });

    document.querySelectorAll('.proj').forEach(function (p) {
      var a = p.querySelector('a[href^="https://github.com/gabinlsc/"]');
      var r = a && depots[a.getAttribute('href').split('/')[4].toLowerCase()];
      if (r) p.querySelector('.techno').after(el('p', 'gh', 'Mis à jour ' + ago(r.pushed) + (r.commits30 ? ', ' + pluriel(r.commits30, 'commit') + ' en 30 jours.' : '.')));
    });

    if (!Array.isArray(data.recent) || !data.recent.length) return;
    var hote = document.getElementById('gh-feed'), liste = el('ol');
    data.recent.slice(0, 5).forEach(function (x) {
      var r = depots[x.repo.toLowerCase()];
      if (!r) return;
      var li = el('li'), a = el('a');
      a.href = r.url + '/commit/' + x.sha;
      a.append(el('strong', null, x.repo), ', ' + ago(x.at), el('span', null, x.message));
      li.append(a);
      liste.append(li);
    });
    hote.append(liste);
    hote.hidden = false;
  }).catch(function () { /* pas de données : la page reste telle quelle */ });
})();
