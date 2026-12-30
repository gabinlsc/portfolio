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
