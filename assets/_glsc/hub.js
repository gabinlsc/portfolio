// Script de la page — glsc.fr (index.html)
// Sans lui, tout marche déjà : les portes sont des <details>, les bâtiments des liens.
(function () {
  'use strict';

  var racine = document.documentElement;
  var plan = document.querySelector('.plan');
  var calme = window.matchMedia('(prefers-reduced-motion: reduce)');

  // ---------- Portes (liste) et bâtiments (dessin) bougent ensemble ----------
  var portes = Array.prototype.slice.call(document.querySelectorAll('[data-porte]'));
  var bats = Array.prototype.slice.call(document.querySelectorAll('[data-bat]'));

  function porte(cle) { return portes.filter(function (d) { return d.dataset.porte === cle; })[0]; }

  function lever() {
    bats.forEach(function (b) { b.classList.toggle('leve', porte(b.dataset.bat).open); });
  }

  function ouvrir(cle) {
    portes.forEach(function (d) { d.open = d.dataset.porte === cle; });
  }

  portes.forEach(function (d) {
    d.addEventListener('toggle', function () {
      // Navigateurs sans <details name> : on referme les autres nous-mêmes.
      if (d.open) portes.forEach(function (o) { if (o !== d) o.open = false; });
      lever();
    });
  });

  bats.forEach(function (b) {
    var cle = b.dataset.bat;
    // Souris : le survol choisit, le clic entre.
    b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') ouvrir(cle); });
    // Doigt : le premier appui choisit, le second entre.
    b.addEventListener('click', function (e) {
      var d = porte(cle);
      if (d.open) return entrer(cle, b.href.baseVal || b.getAttribute('href'), e);
      e.preventDefault();
      ouvrir(cle);
      d.scrollIntoView({ block: 'nearest' });
    });
  });
  lever();

  // ---------- Entrer par la porte : elle grandit jusqu'à remplir l'écran, le site s'ouvre derrière (portes.css) ----------
  var COURBE = 'cubic-bezier(.65, 0, .25, 1)';
  function simple(e) { return !(e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey); }

  function battant(cle) {
    var b = bats.filter(function (x) { return x.dataset.bat === cle; })[0];
    var c = b.dataset.seuil.split(' ').map(Number), m = b.getScreenCTM(), L = racine.clientWidth, H = window.innerHeight;
    function ecran(i) { return [c[i] * m.a + m.e, c[i + 1] * m.d + m.f]; }
    var hg = ecran(0), hd = ecran(2), bg = ecran(4);
    var el = document.createElement('div');
    el.className = 'battant';
    el.dataset.porte = cle;
    document.body.appendChild(el);
    return { el: el, x: (hd[0] + bg[0]) / 2, y: (hd[1] + bg[1]) / 2,
      pose: 'matrix(' + [(hd[0] - hg[0]) / L, (hd[1] - hg[1]) / L, (bg[0] - hg[0]) / H, (bg[1] - hg[1]) / H, hg[0], hg[1]].join(',') + ')' };
  }

  function avance(p, zoom) {                                           // le plan suit la porte
    var boite = plan.getBoundingClientRect();
    plan.style.transformOrigin = (p.x - boite.left) + 'px ' + (p.y - boite.top) + 'px';
    return 'translate(' + (racine.clientWidth / 2 - p.x) * .6 + 'px,' + (window.innerHeight / 2 - p.y) * .6 + 'px) scale(' + zoom + ')';
  }

  function entrer(cle, url, e) {
    if (racine.classList.contains('sort') || racine.classList.contains('depart')) return e.preventDefault();
    if (calme.matches || !simple(e) || !plan.animate) return;
    e.preventDefault();
    var p = battant(cle);
    racine.classList.add('sort');
    plan.animate([{ transform: 'none' }, { transform: avance(p, 2.4) }], { duration: 640, easing: COURBE, fill: 'forwards' });
    p.el.animate([{ transform: p.pose }, { transform: 'matrix(1,0,0,1,0,0)' }], { duration: 640, easing: COURBE, fill: 'forwards' });
    setTimeout(function () { window.location.href = cle === 'studio' ? url : url.replace(/\/?$/, '/#porte'); }, 600);
    setTimeout(range, 12000);                                          // chargement arrêté : on rend l'accueil
  }

  Array.prototype.slice.call(document.querySelectorAll('.portes .btn')).forEach(function (a) {
    a.addEventListener('click', function (e) { entrer(a.closest('[data-porte]').dataset.porte, a.href, e); });
  });

  // On revient d'un site : sa porte couvre déjà l'écran (portes.js), elle retourne sur son bâtiment.
  function range() {
    racine.classList.remove('sort');
    racine.removeAttribute('data-entree');
    racine.removeAttribute('data-sens');
    plan.getAnimations && plan.getAnimations().forEach(function (a) { a.cancel(); });
    Array.prototype.slice.call(document.querySelectorAll('.battant')).forEach(function (b) { b.remove(); });
  }
  if (racine.dataset.sens === 'rentre' && plan.animate) {
    var venu = racine.dataset.entree;
    ouvrir(venu);
    lever();
    requestAnimationFrame(function () {
      var p = battant(venu);
      racine.removeAttribute('data-entree');
      plan.animate([{ transform: avance(p, 2.4) }, { transform: 'none' }], { duration: 700, easing: COURBE });
      p.el.animate([{ transform: 'matrix(1,0,0,1,0,0)' }, { transform: p.pose, opacity: 1, offset: .94 }, { transform: p.pose, opacity: 0 }], { duration: 740, easing: COURBE, fill: 'forwards' }).onfinish = range;
    });
  }

  // ---------- La loupe : la rue tourne au survol, le clic fait décoller le plan vers la 3D ----------
  // 3d.glsc.fr s'ouvre sur ce même quartier vu du ciel : on place le plan pareil avant de partir, et il « devient » 3D.
  var loupes = Array.prototype.slice.call(document.querySelectorAll('.loupe'));
  Array.prototype.slice.call(document.querySelectorAll('.loupe, .lui')).forEach(function (a) {
    function tourne(oui) { return function (e) { if (e.pointerType === 'mouse') loupes.forEach(function (l) { l.classList.toggle('encore', oui); }); }; }
    a.addEventListener('pointerenter', tourne(true));
    a.addEventListener('pointerleave', tourne(false));
    a.addEventListener('click', function (e) {
      if (calme.matches || !simple(e) || racine.classList.contains('sort') || racine.classList.contains('depart')) return;
      e.preventDefault();
      var m = plan.getScreenCTM(), L = racine.clientWidth, H = window.innerHeight, h = new Date().getHours();
      var large = (L < H ? .316 : .737) * H;                           // largeur du quartier sur la première image en 3D
      var k = large / (956 * m.a), boite = plan.getBoundingClientRect();
      racine.classList.add('depart');
      document.body.style.backgroundColor = h >= 9 && h < 17 ? '#CFE6F5' : h >= 7 && h < 20 ? '#FFC58F' : '#2B3A6E';
      plan.style.transformOrigin = (520 * m.a + m.e - boite.left) + 'px ' + (481 * m.d + m.f - boite.top) + 'px';
      plan.style.transform = 'translate(' + (L / 2 - 520 * m.a - m.e) + 'px,' + (H * .477 - 481 * m.d - m.f) + 'px) scale(' + k + ')';
      setTimeout(function () { window.location.href = 'https://3d.glsc.fr/'; }, 620);
    });
  });
  // Retour en arrière : la page revient telle qu'on l'a quittée, on remet tout en place.
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    range();
    racine.classList.remove('depart');
    document.body.style.backgroundColor = '';
    plan.style.transform = '';
  });

  // ---------- Remonter le temps : les bâtiments rentrent sous terre et en ressortent (data-des : tools/build-quartier.py) ----------
  var ETAPES = [
    ['Avant déc. 2025', 'Rien, à part Gabin et une idée.'],
    ['Déc. 2025', 'Le serveur est installé, les premiers sites arrivent.'],
    ['Févr. 2026', 'L’atelier ouvre avec ses premiers projets.'],
    ['Sept. 2026', 'Six projets de plus, et StudioGLSC se lance.'],
    ['Oct. 2026', 'La salle de jeux ouvre avec quatre jeux, et le CV s’élève.'],
    ['Nov. 2026', 'Conquest et ses 34 205 villes s’installent.'],
    ['Déc. 2026', 'Casino et Stellar complètent la salle, et le quartier passe en 3D.']
  ];
  var curseur = document.getElementById('curseur'), epoque = document.getElementById('epoque');
  var dates = Array.prototype.slice.call(plan.querySelectorAll('[data-des], [data-jusque]'));

  function voyage() {
    var t = Number(curseur.value), e = ETAPES[t];
    if (!racine.classList.contains('voyage')) {
      racine.classList.add('voyage', 'revenu');                        // plus d'animation d'arrivée
      Array.prototype.slice.call(plan.querySelectorAll('[data-coupe]')).forEach(function (g) { g.setAttribute('clip-path', 'url(#' + g.dataset.coupe + ')'); });
      void plan.getBoundingClientRect();
    }
    dates.forEach(function (g) {
      if (g.dataset.jusque) return g.classList.toggle('cache', t > Number(g.dataset.jusque));
      var absent = Number(g.dataset.des) > t;
      g.classList.toggle('pas-encore', absent);
      if (g.dataset.haut) g.style.transform = absent ? 'translateY(' + g.dataset.haut + 'px)' : '';
    });
    curseur.style.setProperty('--fait', t / 6 * 100 + '%');
    curseur.setAttribute('aria-valuetext', e[0]);
    epoque.textContent = '';
    var quand = document.createElement('b');
    quand.textContent = e[0];
    epoque.append(quand, ' : ' + e[1].charAt(0).toLowerCase() + e[1].slice(1));
  }
  document.getElementById('temps').hidden = false;
  curseur.value = 6;
  curseur.setAttribute('aria-valuetext', ETAPES[6][0]);
  curseur.addEventListener('input', voyage);
  var temps = document.getElementById('temps'), remonter = document.getElementById('remonter');
  function frise(ouverte) {
    temps.classList.toggle('ouvert', ouverte);
    document.getElementById('frise').hidden = !ouverte;
    remonter.setAttribute('aria-expanded', ouverte);
    remonter.title = ouverte ? 'Revenir à aujourd’hui' : 'Remonter le temps';
    remonter.setAttribute('aria-label', remonter.title);
    if (!ouverte && curseur.value !== '6') { curseur.value = 6; voyage(); }   // en refermant, le quartier revient à aujourd'hui
  }
  remonter.addEventListener('click', function () { frise(!temps.classList.contains('ouvert')); });
  temps.addEventListener('keydown', function (e) { if (e.key === 'Escape' && temps.classList.contains('ouvert')) { frise(false); remonter.focus(); } });

  // ---------- Sous le quartier : état et mesures du vrai serveur, écrits chaque minute par la sonde de status.glsc.fr ----------
  var dessous = document.querySelector('.dessous'), lu = document.getElementById('lu');
  var machines = Array.prototype.slice.call(dessous.querySelectorAll('.machine')), services = {}, demande = false;

  function mesures(d) {
    var liste = d.services || [], bons = 0, s = d.server || {}, dl = document.getElementById('chiffres');
    liste.forEach(function (x) { services[x.id] = x; if (x.state === 'up') bons++; });
    machines.forEach(function (m) {
      var x = services[m.dataset.service];
      m.classList.toggle('vivant', !!x && x.state === 'up');
      m.classList.toggle('panne', !!x && x.state !== 'up');
    });
    document.getElementById('bilan').textContent = bons === liste.length ? 'Les ' + bons + ' services marchent en ce moment.' : bons + ' services sur ' + liste.length + ' marchent en ce moment.';
    dl.textContent = '';
    [['Allumé depuis', s.uptime_s && Math.floor(s.uptime_s / 86400) + ' jours'],
      ['Processeur', s.load && s.cpus && Math.min(100, Math.round(s.load[1] / s.cpus * 100)) + ' %'],
      ['Mémoire', s.mem_pct && Math.round(s.mem_pct) + ' %'],
      ['Disque', s.disk_pct && Math.round(s.disk_pct) + ' %']].forEach(function (l) {
      if (!l[1]) return;
      var dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = l[0];
      dd.textContent = l[1];
      dl.append(dt, dd);
    });
    document.getElementById('mesures').hidden = !liste.length;
    if (liste.length) lu.textContent = (window.matchMedia('(hover: hover)').matches ? 'Survolez' : 'Touchez') + ' une machine pour l’interroger.';
  }

  function vise(m) {
    machines.forEach(function (o) { o.classList.toggle('visee', o === m); });
    var x = m && services[m.dataset.service];
    if (x) lu.textContent = x.name + (x.state !== 'up' ? ' est en panne.' : x.latency_ms ? ' répond en ' + x.latency_ms + ' ms.' : ' est en marche.');
  }
  dessous.querySelector('.coupe').addEventListener('pointerover', function (e) { vise(e.target.closest('.machine')); });
  dessous.querySelector('.coupe').addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') vise(null); });

  if (window.IntersectionObserver) new IntersectionObserver(function (vus) {
    var visible = vus[vus.length - 1].isIntersecting;
    dessous.classList.toggle('marche', visible && !calme.matches);     // rien ne tourne hors de l'écran
    if (!visible || demande) return;
    demande = true;
    fetch('https://status.glsc.fr/status.json').then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
      .then(mesures).catch(function () { demande = false; });          // sans réponse, le texte suffit ; on réessaie au prochain passage
  }, { rootMargin: '80px' }).observe(dessous);

  // ---------- Copier l'adresse ----------
  var bouton = document.getElementById('copier');
  var retour = document.getElementById('copie');
  var minuteur;
  if (navigator.clipboard && window.isSecureContext) {
    bouton.hidden = false;
    bouton.addEventListener('click', function () {
      navigator.clipboard.writeText('pro@glsc.fr').then(
        function () { retour.textContent = 'Adresse copiée.'; },
        function () { retour.textContent = 'Copie impossible.'; }
      );
      clearTimeout(minuteur);
      minuteur = setTimeout(function () { retour.textContent = ''; }, 3000);
    });
  }
})();
