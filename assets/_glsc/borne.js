// Salle de jeux : on plonge dans l'écran de la borne, on en ressort en revenant du jeu.
// L'écran grandit jusqu'à remplir la page, son image se défait en gros pixels, puis en la couleur sur laquelle le jeu s'ouvre.
// Chargé dans le <head> pour couvrir la page dès la première image au retour. Sans lui, les bornes sont de simples liens.
(function () {
  'use strict';
  // Ce que montre chaque jeu pendant qu'il démarre (son <body> avant le script) : à changer ici si le jeu en change.
  var FONDS = { plus4: '#F1EFE6', president: '#1D4A4E', petitbac: '#D8A56C', vortex: '#12393C', conquest: '#5B3524', casino: '#2C1B2E', stellar: '#86C2B8' };
  var DUREE = 900, ZOOM = 620;                       // ms ; le jeu est demandé dès que l'écran remplit la page
  var racine = document.documentElement;
  var calme = window.matchMedia('(prefers-reduced-motion: reduce)');
  var toile = null, anim = 0;

  function nomDe(url) { try { return new URL(url).hostname.split('.')[0]; } catch (e) { return ''; } }
  function doux(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function borneDe(nom) { return document.querySelector('.borne[href="https://' + nom + '.glsc.fr"]'); }

  function pose() {
    if (toile) toile.remove();
    toile = document.createElement('canvas');
    toile.className = 'plongee';
    toile.setAttribute('aria-hidden', 'true');
    toile.width = racine.clientWidth || window.innerWidth;
    toile.height = window.innerHeight;
    toile.style.cssText = 'position:fixed;top:0;left:0;z-index:90;width:' + toile.width + 'px;height:' + toile.height + 'px';
    racine.appendChild(toile);                       // <body> n'existe pas encore au retour
    return toile.getContext('2d');
  }

  // t de 0 (l'écran est sur sa borne) à 1 (la page a la couleur du jeu)
  function peintre(ctx, img, r, fond) {
    var L = toile.width, H = toile.height, petit = document.createElement('canvas'), p = petit.getContext('2d');
    var carre = Math.max(24, Math.round(Math.max(L, H) / 22));                 // côté des gros pixels
    return function (t) {
      var g = doux(Math.min(1, t * DUREE / ZOOM)), cadre = r.bord * (1 + 5 * g);
      var x = r.x * (1 - g) - cadre * g, y = r.y * (1 - g) - cadre * g;
      var l = r.l + (L + 2 * cadre - r.l) * g, h = r.h + (H + 2 * cadre - r.h) * g;
      ctx.clearRect(0, 0, L, H);
      ctx.fillStyle = '#0C1226';
      ctx.fillRect(x, y, l, h);
      x += cadre; y += cadre; l -= 2 * cadre; h -= 2 * cadre;
      // l'image couvre l'écran sans se déformer
      var e = Math.max(l / img.naturalWidth, h / img.naturalHeight), sl = l / e, sh = h / e;
      var sx = (img.naturalWidth - sl) / 2, sy = (img.naturalHeight - sh) / 2;
      var c = t < .3 ? 0 : t < .42 ? carre / 4 : t < .54 ? carre / 2 : carre;
      if (!c) { ctx.imageSmoothingEnabled = true; ctx.drawImage(img, sx, sy, sl, sh, x, y, l, h); return; }
      var nx = Math.max(1, Math.round(l / c)), ny = Math.max(1, Math.round(h / c));
      petit.width = nx; petit.height = ny;
      p.imageSmoothingQuality = 'high';
      p.drawImage(img, sx, sy, sl, sh, 0, 0, nx, ny);
      var part = (t - .56) / .4;                                               // les pixels passent un à un à la couleur du jeu
      if (part > 0) {
        p.fillStyle = fond;
        for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) {
          var a = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
          if (a - Math.floor(a) < part) p.fillRect(i, j, 1, 1);
        }
      }
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(petit, 0, 0, nx, ny, x, y, l, h);
    };
  }

  function ecran(borne) {
    var img = borne.querySelector('.ecran img'), b = img.getBoundingClientRect();
    return { img: img, x: b.left, y: b.top, l: b.width, h: b.height, bord: parseFloat(getComputedStyle(img).borderTopWidth) || 0 };
  }

  // La salle avance vers la borne pendant que l'écran grandit
  function salle(r) {
    var s = document.querySelector('.salle'), b = s.getBoundingClientRect(), x = r.x + r.l / 2, y = r.y + r.h / 2;
    s.style.transformOrigin = (x - b.left) + 'px ' + (y - b.top) + 'px';
    return { el: s, pres: 'translate(' + (racine.clientWidth / 2 - x) * .6 + 'px,' + (window.innerHeight / 2 - y) * .6 + 'px) scale(2.6)' };
  }

  function range() {
    cancelAnimationFrame(anim);
    if (toile) toile.remove();
    toile = null;
    var s = document.querySelector('.salle');
    if (s && s.getAnimations) s.getAnimations().forEach(function (a) { a.cancel(); });
  }

  function joue(peindre, sens, fin) {
    var debut = 0;
    anim = requestAnimationFrame(function image(t) {
      debut = debut || t;
      var a = Math.min(1, (t - debut) / DUREE);
      peindre(sens > 0 ? a : 1 - a);
      if (a < 1) anim = requestAnimationFrame(image); else if (fin) fin();
    });
  }

  function plonge(borne, nom) {
    var ctx = pose(), r = ecran(borne), s = salle(r);
    toile.style.cursor = 'progress';                 // la toile couvre la page : un second clic ne fait rien
    s.el.animate([{ transform: 'none' }, { transform: s.pres }], { duration: ZOOM, easing: 'cubic-bezier(.65, 0, .35, 1)', fill: 'forwards' });
    joue(peintre(ctx, r.img, r, FONDS[nom]), 1);
    setTimeout(function () { window.location.href = borne.href; }, ZOOM);
    setTimeout(range, 12000);                        // chargement arrêté : on rend la salle
  }

  function ressort(nom) {
    var borne = borneDe(nom), img = borne && borne.querySelector('.ecran img');
    if (!img || !toile) return range();
    var cadre = borne.querySelector('.ecran').getBoundingClientRect();
    if (cadre.top < 0 || cadre.bottom > window.innerHeight) borne.scrollIntoView({ block: 'center', behavior: 'instant' });
    img.decode().then(function () {
      var r = ecran(borne), s = salle(r);
      s.el.animate([{ transform: s.pres }, { transform: 'none' }], { duration: ZOOM, delay: DUREE - ZOOM, easing: 'cubic-bezier(.65, 0, .35, 1)', fill: 'backwards' });
      joue(peintre(toile.getContext('2d'), img, r, FONDS[nom]), -1, range);
    }).catch(range);
  }

  // Retour depuis un jeu : la page commence de la couleur du jeu, puis on recule jusqu'à voir la salle.
  var nav = window.performance && performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
  var venu = nomDe(document.referrer);
  if (FONDS[venu] && /\.glsc\.fr$/.test(new URL(document.referrer).hostname) && nav && nav.type === 'navigate' && !window.location.hash
      && !calme.matches && document.visibilityState === 'visible') {
    var ctx = pose();
    ctx.fillStyle = FONDS[venu];
    ctx.fillRect(0, 0, toile.width, toile.height);
    racine.classList.add('revenu');                  // les écrans restent allumés (games/index.html)
    var secours = setTimeout(range, 2500);
    document.addEventListener('DOMContentLoaded', function () { clearTimeout(secours); ressort(venu); });
  }
  window.addEventListener('pageshow', function (e) { if (e.persisted) range(); });

  document.addEventListener('click', function (e) {
    var borne = e.target.closest && e.target.closest('.borne');
    if (!borne || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    var nom = nomDe(borne.href), img = borne.querySelector('.ecran img');
    if (toile) return e.preventDefault();
    if (calme.matches || !FONDS[nom] || !img || !img.complete || !img.naturalWidth || !borne.animate) return;
    e.preventDefault();
    plonge(borne, nom);
  });
})();
