/* Association YOUTH CLUBs | Accueil : héros photo
   Le mot du titre roule d'un axe à l'autre (leur scolarité, leur éducation…),
   la photo et les onglets des axes suivent. Les onglets sont des boutons : le
   visiteur peut choisir un axe lui-même. La rotation s'arrête quand la souris
   est sur les onglets ou qu'un onglet a le focus, hors écran, onglet caché ;
   avec « mouvement réduit », elle ne démarre pas (les onglets marchent
   toujours, sans animation). */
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
    var ticks = door ? door.querySelectorAll('.ph__ax') : [];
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
      Array.prototype.forEach.call(ticks, function (t, k) {
        t.classList.toggle('is-on', k === i);
        t.setAttribute('aria-pressed', String(k === i));
      });
    };

    /* rotation : un axe toutes les 3 s ; le trait sous l'onglet en cours se
       remplit pendant ce temps (CSS, .is-timing). En pause quand la souris est
       sur les onglets ou qu'un onglet a le focus, hors écran, onglet caché. */
    /* AUTO : rotation automatique, coupée (unslop) ; le visiteur choisit l'axe */
    var AUTO = false, STEP = 3000, timer = 0, heroOn = true, held = false, paused = false;
    var plan = function () {
      clearTimeout(timer);
      if (!AUTO || reduce || !door) return;
      if (paused) { door.classList.remove('is-timing'); return; }
      /* relance le remplissage du trait depuis zéro */
      door.classList.remove('is-timing'); void door.offsetWidth; door.classList.add('is-timing');
      timer = setTimeout(function () {
        if (!heroOn || held || document.hidden) { timer = setTimeout(function wait() {
          if (!heroOn || held || document.hidden) { timer = setTimeout(wait, 400); return; }
          show((cur + 1) % spans.length); plan();
        }, 400); return; }
        show((cur + 1) % spans.length); plan();
      }, STEP);
    };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) { heroOn = e[0].isIntersecting; }).observe(rot);
    }
    if (!reduce) setTimeout(plan, 600);

    var tabs = door && door.querySelector('.ph__axes');
    if (tabs) {
      var hold = function (on) { held = on; door.classList.toggle('is-held', on); if (!on) plan(); };
      tabs.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hold(true); });
      tabs.addEventListener('pointerleave', function () { if (held) hold(false); });
      tabs.addEventListener('focusin', function () { hold(true); });
      tabs.addEventListener('focusout', function (e) { if (!tabs.contains(e.relatedTarget)) hold(false); });
      Array.prototype.forEach.call(ticks, function (t, k) {
        t.addEventListener('click', function () { show(k); if (!held) plan(); });
      });
    }

    /* bouton pause : arrête la rotation pour de bon, jusqu'au prochain clic */
    var pauseBtn = door && door.querySelector('[data-ph-pause]');
    if (pauseBtn) {
      pauseBtn.addEventListener('click', function () {
        paused = !paused;
        pauseBtn.setAttribute('aria-pressed', String(paused));
        door.classList.toggle('is-paused', paused);
        if (paused) { clearTimeout(timer); door.classList.remove('is-timing'); }
        else plan();
      });
    }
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
    Array.prototype.forEach.call(document.querySelectorAll('main [data-reveal], main [data-stagger], main [data-words], main .t-item'), function (el) {
      early.observe(el);
    });
  }


  /* ---------- repères entre lauriers ----------
     Quand la rangée entre à l'écran : les blocs montent, les lauriers se
     tracent (CSS, .is-in) et chaque chiffre compte jusqu'à sa valeur
     (d'après « Count Up », 21st.dev). Le vrai chiffre reste lisible par les
     lecteurs d'écran (span.sr-only) ; le compteur est aria-hidden. */
  var awardRow = document.querySelector('[data-sp-awards]');
  if (awardRow) {
    var counters = Array.prototype.map.call(awardRow.querySelectorAll('[data-sp-count]'), function (el, i) {
      var m = /^(\d+)(.*)$/.exec(el.textContent.trim());
      if (!m) return null;
      var to = +m[1];
      return { el: el, to: to, from: to >= 1000 ? to - 25 : 0, suffix: m[2], delay: 60 + i * 45 };
    }).filter(Boolean);
    var ease = function (t) { return t === 1 ? 1 : 1 - Math.pow(2, -10 * t); };
    var run = function (c) {
      var t0 = null, dur = 700;
      var step = function (now) {
        if (t0 === null) t0 = now;
        var t = Math.min(1, (now - t0) / dur);
        c.el.textContent = Math.round(c.from + (c.to - c.from) * ease(t)) + c.suffix;
        if (t < 1) requestAnimationFrame(step);
      };
      setTimeout(function () { requestAnimationFrame(step); }, c.delay);
    };
    if (reduce || !('IntersectionObserver' in window)) {
      awardRow.classList.add('is-in');
    } else {
      counters.forEach(function (c) { c.el.textContent = c.from + c.suffix; });
      var aio = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        awardRow.classList.add('is-in');
        counters.forEach(run);
        aio.disconnect();
      }, { threshold: 0.4 });
      aio.observe(awardRow);
    }
  }
})();
