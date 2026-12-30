// Script de la page — glsc.fr (index.html)
// Sans lui, tout marche déjà : les portes sont des <details>, les bâtiments des liens.
(function () {
  'use strict';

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
      if (d.open) return;
      e.preventDefault();
      ouvrir(cle);
      d.scrollIntoView({ block: 'nearest' });
    });
  });
  lever();

  // ---------- La loupe : la rue tourne au survol, le clic fait décoller le plan vers la 3D ----------
  // 3d.glsc.fr s'ouvre sur ce même quartier vu du ciel : on place le plan pareil avant de partir, et il « devient » 3D.
  var racine = document.documentElement;
  var plan = document.querySelector('.plan');
  var calme = window.matchMedia('(prefers-reduced-motion: reduce)');
  var loupes = Array.prototype.slice.call(document.querySelectorAll('.loupe'));
  Array.prototype.slice.call(document.querySelectorAll('.loupe, .lui')).forEach(function (a) {
    function tourne(oui) { return function (e) { if (e.pointerType === 'mouse') loupes.forEach(function (l) { l.classList.toggle('encore', oui); }); }; }
    a.addEventListener('pointerenter', tourne(true));
    a.addEventListener('pointerleave', tourne(false));
    a.addEventListener('click', function (e) {
      if (calme.matches || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || racine.classList.contains('depart')) return;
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
