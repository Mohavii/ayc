/* Association YOUTH CLUBs | Accueil : héros photo
   Le mot du titre roule d'un axe à l'autre (leur scolarité, leur éducation…)
   et la photo suit. Rien ne bouge avec « mouvement réduit ». */
(function () {
  'use strict';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- mot tournant + photo de l'axe ---------- */
  var rot = document.querySelector('[data-sp-rot]');
  var door = document.querySelector('[data-po-door]');
  if (rot) {
    var words = rot.getAttribute('data-sp-words').split('|');
    /* chaque mot en lettres (--n : rang de la lettre, pour le décalage) */
    var spans = words.map(function (w, i) {
      var el = i === 0 ? rot.querySelector('.sp-rot__word') : document.createElement('span');
      el.className = 'sp-rot__word' + (i === 0 ? ' is-on' : '');
      el.textContent = '';
      Array.prototype.forEach.call(w, function (ch, n) {
        var l = document.createElement('span');
        l.className = 'sp-l';
        l.style.setProperty('--n', n);
        l.textContent = ch;
        el.appendChild(l);
      });
      if (i) rot.appendChild(el);
      return el;
    });
    rot.classList.add('is-ready');

    var shots = door ? door.querySelectorAll('.ph__shot') : [];
    var cur = 0, outTimer = 0;

    /* Les photos 2 à 5 n'ont qu'un data-src : elles ne concurrencent pas la
       première au chargement. On les charge juste après (moment calme), ou
       tout de suite si l'on demande une photo avant. */
    var fill = function (img) { var u = img && img.getAttribute('data-src'); if (u) { img.src = u; img.removeAttribute('data-src'); } };
    var fillAll = function () { Array.prototype.forEach.call(shots, function (s) { fill(s.querySelector('img')); }); };
    var afterLoad = function () {
      if (window.requestIdleCallback) window.requestIdleCallback(fillAll, { timeout: 1200 }); else setTimeout(fillAll, 200);
    };
    if (document.readyState === 'complete') afterLoad(); else window.addEventListener('load', afterLoad);

    var show = function (i) {
      if (i === cur) return;
      if (shots[i]) fill(shots[i].querySelector('img'));
      var prev = spans[cur], next = spans[i];
      clearTimeout(outTimer);
      spans.forEach(function (s) { if (s !== prev) s.classList.remove('is-out'); });
      prev.classList.remove('is-on');
      prev.classList.add('is-out');
      next.classList.remove('is-out');
      void next.offsetWidth;            /* repart d'en bas */
      next.classList.add('is-on');
      outTimer = setTimeout(function () { prev.classList.remove('is-out'); }, 600);
      cur = i;
      if (!door) return;
      door.setAttribute('data-ax', i);
      Array.prototype.forEach.call(shots, function (s, k) { s.classList.toggle('is-on', k === i); });
    };

    /* rotation : un mot toutes les 3 s, la photo suit. En attente quand la souris
       est sur le titre, hors écran ou onglet caché ; jamais en mouvement réduit. */
    var STEP = 3000, heroOn = true, held = false;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) { heroOn = e[0].isIntersecting; }).observe(rot);
    }
    var title = rot.closest('h1') || rot;
    title.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') held = true; });
    title.addEventListener('pointerleave', function () { held = false; });
    if (!reduce) setInterval(function () {
      if (heroOn && !held && !document.hidden) show((cur + 1) % spans.length);
    }, STEP);
  }

  /* ---------- les cinq axes : le panneau désigné s'ouvre ----------
     souris et clavier : au survol et au focus. Au doigt, sur grand écran, un
     premier appui ouvre le panneau, le suivant suit le lien. */
  var axes = document.querySelector('[data-axes]');
  if (axes) {
    var wide = matchMedia('(min-width: 1001px)'), wasOn = true;
    var open = function (li) {
      Array.prototype.forEach.call(axes.children, function (o) { o.classList.toggle('is-on', o === li); });
    };
    Array.prototype.forEach.call(axes.children, function (li) {
      li.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') open(li); });
      li.addEventListener('pointerdown', function (e) { wasOn = e.pointerType === 'mouse' || li.classList.contains('is-on'); });
      li.addEventListener('focusin', function () { open(li); });
      li.addEventListener('click', function (e) {
        if (wide.matches && !wasOn) { e.preventDefault(); open(li); }
        wasOn = true;
      });
    });
  }

  /* ---------- apparitions déclenchées plus tôt ----------
     site.js attend qu'un bloc soit visible à 18 % : sur les grands blocs le
     texte arrivait en retard. Ici, il part dès que le haut du bloc entre. */
  if (!reduce && 'IntersectionObserver' in window) {
    var early = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); early.unobserve(e.target); }
      });
    }, { threshold: 0, rootMargin: '0px 0px -6% 0px' });
    Array.prototype.forEach.call(document.querySelectorAll('main [data-reveal], main [data-stagger], main .t-item'), function (el) {
      early.observe(el);
    });
  }
})();
