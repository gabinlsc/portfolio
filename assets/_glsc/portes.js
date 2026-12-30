// Les portes du quartier (dessin : portes.css). Chargé dans le <head> de l'accueil, du CV, de l'atelier, du grenier et de la salle,
// pour que la porte soit là dès la première image. Sans lui, tous les liens marchent pareil.
(function () {
  'use strict';
  var racine = document.documentElement, ici = racine.getAttribute('data-lieu');
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  function ote() { racine.removeAttribute('data-entree'); racine.removeAttribute('data-sens'); }

  // La page d'avant a fermé la porte et le dit dans l'adresse : « #porte » vers un site, « #porte-cv » vers l'accueil.
  // La marque est retirée aussitôt : ni le rechargement ni le bouton retour ne rejouent l'effet.
  var marque = /^#porte(?:-(jeux|projets|cv|archives))?$/.exec(window.location.hash);
  if (marque) {
    history.replaceState(history.state, '', window.location.pathname + window.location.search);
    if (document.visibilityState === 'visible') {
      if (ici === 'accueil' && marque[1]) {
        racine.setAttribute('data-entree', marque[1]);
        racine.classList.add('revenu');
        racine.setAttribute('data-sens', 'rentre');                     // hub.js prend la suite ; s'il manque, on ouvre quand même
        setTimeout(function () { if (racine.getAttribute('data-sens') === 'rentre') ote(); }, 2500);
      } else if (ici !== 'accueil' && !marque[1]) {
        racine.setAttribute('data-entree', ici);
        setTimeout(ote, 1100);
      }
    }
  }
  window.addEventListener('pageshow', function (e) { if (e.persisted) ote(); });

  // « Retour au quartier » : la porte se referme, l'accueil la remet sur son bâtiment
  if (ici !== 'accueil') document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href="https://glsc.fr"]');
    if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    ote();
    void racine.offsetWidth;
    racine.setAttribute('data-sens', 'ferme');
    racine.setAttribute('data-entree', ici);
    setTimeout(function () { window.location.href = 'https://glsc.fr/#porte-' + ici; }, 560);
    setTimeout(ote, 12000);                                             // chargement arrêté : on rend la page
  });
})();
