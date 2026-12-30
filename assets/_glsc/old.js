// Script de la page — old.glsc.fr (old/index.html) : le chat du grenier.
// Il suit le curseur des yeux, saute à côté de l'objet survolé et répond quand on le caresse.
(function () {
  'use strict';
  document.getElementById('year').textContent = new Date().getFullYear();

  var maison = document.querySelector('.maison');
  var chat = document.querySelector('.chat');
  var pupilles = chat.querySelector('.pupilles');
  var bulle = chat.querySelector('.miaou');
  var calme = window.matchMedia('(prefers-reduced-motion: reduce)');
  var souris = window.matchMedia('(hover: hover)');

  // ---------- Les yeux ----------
  document.addEventListener('pointermove', function (ev) {
    var r = chat.getBoundingClientRect();
    var x = ev.clientX - (r.left + r.width * .6), y = ev.clientY - (r.top + r.height * .33);
    var d = Math.hypot(x, y) || 1, k = Math.min(15, d / 6) / d;
    pupilles.setAttribute('transform', 'translate(' + (x * k).toFixed(1) + ' ' + (y * k * .5).toFixed(1) + ')');
  }, { passive: true });

  // ---------- Les sauts ----------
  var ici = { x: 0, y: 0 }, cible = null, attente = 0;

  function sauter(piece) {
    if (piece === cible) return;
    cible = piece;
    var but = { x: 0, y: 0 }, saut = chat.getAnimations()[0];
    if (saut) { // repris en plein vol : il repart de là où il est
      var m = new DOMMatrix(getComputedStyle(chat).transform);
      ici = { x: m.e, y: m.f };
      saut.cancel();
    }
    if (piece) {
      var o = piece.querySelector('.objet').getBoundingClientRect(), r = maison.getBoundingClientRect();
      var cote = o.left + o.width / 2 > r.left + r.width / 2 ? -chat.offsetWidth + 6 : o.width - 6; // vers le milieu de la maison
      but = { x: o.left - r.left + cote - chat.offsetLeft, y: piece.offsetTop + piece.offsetParent.offsetTop + piece.querySelector('.nom').offsetTop - chat.offsetHeight - chat.offsetTop };
    }
    var fin = 'translate(' + but.x + 'px, ' + but.y + 'px)';
    var haut = Math.min(ici.y, but.y) - 46;
    chat.animate([
      { transform: 'translate(' + ici.x + 'px, ' + ici.y + 'px)', easing: 'cubic-bezier(.2, .7, .6, 1)' },
      { transform: 'translate(' + (ici.x + but.x) / 2 + 'px, ' + haut + 'px)', easing: 'cubic-bezier(.4, 0, .8, .4)' },
      { transform: fin }
    ], { duration: 460 });
    chat.style.transform = fin;
    ici = but;
  }
  function bientot(piece, delai) {
    clearTimeout(attente);
    if (calme.matches || window.innerWidth <= 960) return;
    attente = setTimeout(function () { sauter(piece); }, delai);
  }

  maison.addEventListener('pointerover', function (ev) {
    var piece = souris.matches && ev.target.closest('.piece');
    if (piece) bientot(piece, 110);
  });
  maison.addEventListener('pointerleave', function () { bientot(null, 700); });
  maison.addEventListener('focusin', function (ev) {
    var piece = ev.target.closest('.piece');
    if (piece && piece.matches(':focus-visible')) bientot(piece, 0);
  });
  window.addEventListener('resize', function () {
    clearTimeout(attente);
    chat.getAnimations().forEach(function (a) { a.cancel(); });
    chat.style.transform = '';
    ici = { x: 0, y: 0 };
    cible = null;
  });

  // ---------- Les caresses ----------
  var mots = ['Miaou.', 'Rrrrr.', 'Encore.'], tour = 0, silence = 0;
  chat.addEventListener('click', function () {
    bulle.textContent = mots[tour++ % mots.length];
    clearTimeout(silence);
    silence = setTimeout(function () { bulle.textContent = ''; }, 1600);
  });
})();
