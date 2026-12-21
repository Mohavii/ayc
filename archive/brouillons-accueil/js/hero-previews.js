/* Aperçus de héros (preview-spark.html, preview-oyster.html).
   Rien ici ne touche la page d'accueil réelle. */
(function () {
  'use strict';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Spark : éventail qui s'ouvre en défilant, halo au curseur ---------- */
  var sp = document.querySelector('[data-sp]');
  if (sp && !reduce) {
    /* les variables sont posées sur le plus petit élément concerné (l'éventail,
       le halo) et seulement quand la valeur change : moins de recalcul de style */
    var fan = sp.querySelector('.sp__fan');
    var halo = sp.querySelector('.sp__wave b');
    var raf = 0, lastP = -1, spH = sp.offsetHeight;
    window.addEventListener('resize', function () { spH = sp.offsetHeight; }, { passive: true });
    var onScroll = function () {
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        var p = Math.round(Math.min(1, Math.max(0, window.scrollY / (spH * 0.6))) * 100) / 100;
        if (p === lastP || !fan) return;
        lastP = p;
        fan.style.setProperty('--sp-p', p);
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    if (halo && matchMedia('(hover: hover) and (pointer: fine)').matches) {
      var mx = 0, my = 0, hraf = 0;
      sp.addEventListener('pointermove', function (e) {
        var r = sp.getBoundingClientRect();
        mx = e.clientX - r.left; my = e.clientY - r.top;
        if (hraf) return;
        hraf = requestAnimationFrame(function () {
          hraf = 0;
          halo.style.setProperty('--mx', mx + 'px');
          halo.style.setProperty('--my', my + 'px');
        });
        sp.classList.add('is-lit');
      });
      sp.addEventListener('pointerleave', function () { sp.classList.remove('is-lit'); });
    }
  }

  /* ---------- Spark : mot tournant (les cinq axes) ----------
     d'après « Text Cycle » et « Word Rotate » (21st.dev) : la boîte prend la
     largeur du mot suivant, les lettres de l'ancien sortent vers le haut, celles
     du nouveau entrent par le bas, une à une. Arrêt hors écran, onglet caché ou
     mouvement réduit (le premier mot reste alors affiché). */
  var rot = document.querySelector('[data-sp-rot]');
  if (rot && !reduce) {
    var words = rot.getAttribute('data-sp-words').split('|');
    var spans = words.map(function (w, i) {
      var el = i === 0 ? rot.querySelector('.sp-rot__word') : document.createElement('span');
      el.className = 'sp-rot__word' + (i === 0 ? ' is-on' : '');
      el.textContent = '';
      Array.prototype.forEach.call(w, function (ch, n) {
        var l = document.createElement('span');
        l.className = 'sp-l';
        l.style.setProperty('--n', n);
        l.textContent = ch === ' ' ? ' ' : ch;
        el.appendChild(l);
      });
      if (i) rot.appendChild(el);
      return el;
    });
    var cur = 0, widths = [];
    var measure = function () {
      widths = spans.map(function (el) { return el.offsetWidth; });
      rot.style.width = widths[cur] + 'px';
    };
    rot.classList.add('is-ready');
    measure();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    window.addEventListener('resize', measure, { passive: true });

    var heroOn = true;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) { heroOn = e[0].isIntersecting; }).observe(rot);
    }
    setTimeout(function () {
      setInterval(function () {
        if (!heroOn || document.hidden) return;
        var prev = spans[cur];
        cur = (cur + 1) % spans.length;
        var next = spans[cur];
        prev.classList.remove('is-on');
        prev.classList.add('is-out');
        next.classList.remove('is-out');
        /* repart d'en bas : on retire is-out avant le prochain rendu */
        void next.offsetWidth;
        next.classList.add('is-on');
        rot.style.width = widths[cur] + 'px';
        /* pour qui veut suivre le mot (la porte du héros « La porte ») */
        rot.dispatchEvent(new CustomEvent('sp-rot', { detail: cur }));
        setTimeout(function () { prev.classList.remove('is-out'); }, 600);
      }, 1800);
    }, 700);
  }

  /* ---------- La porte : la photo et la légende suivent le mot ----------
     Mot n°i = axe n°i : la photo du club change, la légende nomme l'axe.
     Sans mouvement (ou sans JS), la première photo et le premier axe restent. */
  var door = document.querySelector('[data-po-door]');
  if (door && rot) {
    var shots = door.querySelectorAll('.po__shot');
    var ticks = door.querySelectorAll('.po__ticks i');
    var axNum = door.querySelector('[data-po-num]');
    var axName = door.querySelector('[data-po-name]');
    var axes = (door.getAttribute('data-po-axes') || '').split('|');
    rot.addEventListener('sp-rot', function (e) {
      var i = e.detail;
      door.setAttribute('data-ax', i);
      Array.prototype.forEach.call(shots, function (s, k) { s.classList.toggle('is-on', k === i); });
      Array.prototype.forEach.call(ticks, function (t, k) { t.classList.toggle('is-on', k === i); });
      if (axNum) axNum.textContent = '0' + (i + 1);
      if (axName && axes[i]) axName.textContent = axes[i];
    });
  }

  /* ---------- Reste de la page : apparitions déclenchées plus tôt ----------
     site.js attend qu'un bloc soit visible à 18 % : sur les grands blocs le
     texte arrivait en retard. Ici, il part dès que le haut du bloc entre. */
  if (!reduce && 'IntersectionObserver' in window) {
    var early = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); early.unobserve(e.target); }
      });
    }, { threshold: 0, rootMargin: '0px 0px -6% 0px' });
    Array.prototype.forEach.call(document.querySelectorAll('main [data-reveal], main [data-stagger], main [data-words], main .t-item'), function (el) {
      if (!el.closest('[data-sp]')) early.observe(el);
    });
  }

  /* ---------- Spark : repères entre lauriers ----------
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

  /* ---------- Oyster : carte de la Tunisie en points ---------- */
  var map = document.querySelector('[data-oy-map]');
  var geoEl = document.querySelector('[data-story-geo]');
  if (!map || !geoEl) return;

  var W = 600, H = 1187.5, STEP = 15;
  var geo;
  try { geo = JSON.parse(geoEl.textContent); } catch (e) { return; }

  var rings = [];
  geo.forEach(function (g) { g.p.forEach(function (p) { rings.push(p.o); }); });

  var inside = function (x, y, r) {
    var hit = false;
    for (var i = 0, j = r.length - 1; i < r.length; j = i++) {
      var xi = r[i][0], yi = r[i][1], xj = r[j][0], yj = r[j][1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  };

  var NS = 'http://www.w3.org/2000/svg';
  var svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  svg.setAttribute('aria-hidden', 'true');
  var dots = [];
  for (var y = STEP / 2; y < H; y += STEP) {
    /* une rangée sur deux décalée : trame en quinconce */
    var off = (Math.round(y / STEP) % 2) ? STEP / 2 : 0;
    for (var x = STEP / 2 + off; x < W; x += STEP) {
      for (var k = 0; k < rings.length; k++) {
        if (inside(x, y, rings[k])) {
          var c = document.createElementNS(NS, 'circle');
          c.setAttribute('cx', x.toFixed(1));
          c.setAttribute('cy', y.toFixed(1));
          c.setAttribute('r', '4.2');
          svg.appendChild(c);
          dots.push(c);
          break;
        }
      }
    }
  }
  map.insertBefore(svg, map.firstChild);

  var pins = Array.prototype.slice.call(map.querySelectorAll('.oy-pin'));
  var order = pins.map(function (p) { return +p.getAttribute('data-order'); });
  var step = 0, lit = [];

  var tick = function () {
    lit.forEach(function (c) { c.classList.remove('is-lit'); });
    lit = [];
    for (var n = 0; n < 6 && dots.length; n++) {
      var d = dots[Math.floor(Math.random() * dots.length)];
      d.classList.add('is-lit');
      lit.push(d);
    }
    var want = step % pins.length;
    pins.forEach(function (p, i) { p.classList.toggle('is-on', order[i] === want); });
    step++;
  };

  tick();
  if (reduce) return;

  var visible = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(map);
  }
  setInterval(function () {
    if (visible && !document.hidden) tick();
  }, 2600);
})();
