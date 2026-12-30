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
