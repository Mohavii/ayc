/* Association YOUTH CLUBs | site public | comportements
   Aucune dépendance. IntersectionObserver plutôt que "scroll" (sauf la traversée de la page Stratégie).
   Tout le mouvement respecte prefers-reduced-motion. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------------
     En-tête : fond translucide une fois la page défilée (sentinelle)
     --------------------------------------------------------------- */
  var header = document.querySelector('[data-header]');
  var sentinel = document.querySelector('[data-header-sentinel]');
  if (header && sentinel && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      header.classList.toggle('is-scrolled', !entries[0].isIntersecting);
    }, { rootMargin: '-8px 0px 0px 0px' }).observe(sentinel);
  }

  /* ---------------------------------------------------------------
     Menu plein écran
     --------------------------------------------------------------- */
  var menu = document.getElementById('menu');
  var toggle = document.querySelector('[data-menu-toggle]');
  var inertTargets = Array.prototype.slice.call(document.querySelectorAll('main, .site-footer'));
  function setMenu(open) {
    if (!menu || !toggle) return;
    root.classList.toggle('menu-open', open);
    root.classList.toggle('is-locked', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
    menu.inert = !open;
    menu.setAttribute('aria-hidden', String(!open));
    inertTargets.forEach(function (el) { el.inert = open; });
    if (open) {
      var first = menu.querySelector('a');
      window.setTimeout(function () { if (first) first.focus({ preventScroll: true }); }, 350);
    }
  }
  if (menu && toggle) {
    menu.inert = true;
    toggle.addEventListener('click', function () { setMenu(!root.classList.contains('menu-open')); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && root.classList.contains('menu-open')) { setMenu(false); toggle.focus(); }
    });
  }

  /* ---------------------------------------------------------------
     Apparitions au défilement
     --------------------------------------------------------------- */
  var revealEls = document.querySelectorAll('[data-reveal], [data-stagger], .t-item');
  Array.prototype.forEach.call(document.querySelectorAll('[data-stagger]'), function (group) {
    Array.prototype.forEach.call(group.children, function (child, i) { child.style.setProperty('--i', i); });
  });
  if ('IntersectionObserver' in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
    Array.prototype.forEach.call(revealEls, function (el) { io.observe(el); });
  } else {
    Array.prototype.forEach.call(revealEls, function (el) { el.classList.add('is-in'); });
  }

  /* ---------------------------------------------------------------
     Chiffres : compteur à l'arrivée dans l'écran
     --------------------------------------------------------------- */
  var counters = document.querySelectorAll('[data-count]');
  function runCount(el) {
    var end = parseInt(el.getAttribute('data-count') || el.getAttribute('data-count-lazy'), 10);
    if (reduceMotion || isNaN(end)) { el.textContent = end; return; }
    var dur = 1600, t0 = null;
    function tick(t) {
      if (t0 === null) t0 = t;
      var p = Math.min(1, (t - t0) / dur);
      var eased = 1 - Math.pow(1 - p, 4);
      el.textContent = Math.round(end * eased);
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
  if ('IntersectionObserver' in window) {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { runCount(en.target); cio.unobserve(en.target); }
      });
    }, { threshold: 0.6 });
    Array.prototype.forEach.call(counters, function (el) { cio.observe(el); });
  }

  /* ---------------------------------------------------------------
     Icônes d'axe : le trait se dessine quand l'élément apparaît
     --------------------------------------------------------------- */
  var drawPaths = document.querySelectorAll('.axis-draw');
  Array.prototype.forEach.call(drawPaths, function (p) {
    var len = Math.ceil(p.getTotalLength ? p.getTotalLength() : 2000);
    p.style.setProperty('--len', len);
  });
  /* Stratégie : cinq portes cloutées. Dans le hero chacune s'ouvre sur sa scène. Plus bas, sur ordinateur,
     on les traverse : la porte s'ouvre et grandit avec le défilement, puis le texte de l'axe entre.
     Seul endroit du site qui lit la position de défilement ; rien ne tourne quand la section est hors écran. */
  var arcade = document.querySelector('.arcade');
  if (arcade) (function () {
    var doors = Array.prototype.slice.call(arcade.querySelectorAll('.door'));
    var axc = document.querySelector('.axc');
    var grid = axc.querySelector('.axc__grid'), pin = axc.querySelector('.axc__pin');
    var axcItems = Array.prototype.slice.call(axc.querySelectorAll('.axc__item'));
    var hasIO = 'IntersectionObserver' in window;

    doors.forEach(function (d, i) {
      setTimeout(function () { d.classList.add('is-open'); }, reduceMotion ? 0 : 450 + i * 170);
    });

    /* téléphone, tablette, écran bas : une porte avec chaque axe */
    var picDoors = axcItems.map(function (it, i) {
      var d = doors[i].cloneNode(true);
      d.classList.remove('is-open');
      it.querySelector('.axc__pic').appendChild(d);
      return d;
    });
    if (hasIO && !reduceMotion) {
      var picIO = new IntersectionObserver(function (ens) {
        ens.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-open'); picIO.unobserve(en.target); } });
      }, { threshold: 0.35 });
      picDoors.forEach(function (d) { picIO.observe(d); });
    } else picDoors.forEach(function (d) { d.classList.add('is-open'); });
    /* les boucles 3D (portes, cartes) : chargées et lues seulement quand elles sont à l'écran */
    var paused = false, seen = [];
    var saver = navigator.connection && navigator.connection.saveData;
    var playLoop = function (im, on) {
      var v = im.nextElementSibling;
      if (on && !paused && !reduceMotion && !saver) {
        if (!v) {
          v = document.createElement('video');
          v.muted = v.loop = v.playsInline = true; v.disablePictureInPicture = true; v.tabIndex = -1;
          v.addEventListener('playing', function () { v.style.opacity = 1; });   /* l'image fixe reste dessous */
          v.src = im.getAttribute('data-loop');
          im.parentNode.appendChild(v);
        }
        var q = v.play(); if (q && q.catch) q.catch(function () {});
      } else if (v) v.pause();
    };
    var loops = Array.prototype.slice.call(document.querySelectorAll('img[data-loop]'));
    if (hasIO) {
      var loopIO = new IntersectionObserver(function (ens) {
        ens.forEach(function (en) { seen[loops.indexOf(en.target)] = en.isIntersecting; playLoop(en.target, en.isIntersecting); });
      });
      loops.forEach(function (v) { loopIO.observe(v); });
    }

    /* ---- la traversée ----
       Un seul décor 3D (js/strategie-3d.js) : le défilement avance la caméra. Elle passe la porte,
       puis s'arrête devant chaque sous-axe, dont la ligne s'allume dans le panneau.
       Sur téléphone, la même traversée avec une fiche en bas et un rendu plus léger.
       Sans WebGL, sur écran bas, en mouvement réduit ou en économie de données (téléphone) : la page normale, une porte par axe. */
    var STEP = 2.6;    /* hauteurs d'écran par axe */
    var READ = 0.52;   /* moment d'un axe où le texte est posé */
    var walk = null, walking = false, near = false, frame = 0, engine = null, broken = false, loading = false;
    var clamp01 = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
    var span = function (t, a, b) { return clamp01((t - a) / (b - a)); };
    var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };

    var phone = window.matchMedia('(max-width:900px)');
    var gpu = null;
    var hasGPU = function () {
      if (gpu !== null) return gpu;
      try {
        var x = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
        gpu = !!x; if (x) { var l = x.getExtension('WEBGL_lose_context'); if (l) l.loseContext(); }
      } catch (e) { gpu = false; }
      return gpu;
    };

    var buildWalk = function () {
      var box = document.createElement('div'), canvas = document.createElement('canvas');
      box.className = 'wk'; box.setAttribute('aria-hidden', 'true'); box.appendChild(canvas);
      pin.insertBefore(box, pin.firstChild);
      var nav = document.createElement('nav'); nav.className = 'wk__nav'; nav.setAttribute('aria-label', 'Axes');
      var links = axcItems.map(function (it, i) {
        var a = document.createElement('a'); a.href = '#' + it.id; a.style.setProperty('--c', 'var(--ax-' + (i + 1) + ')');
        a.setAttribute('aria-label', it.querySelector('h2').textContent); nav.appendChild(a); return a;
      });
      pin.appendChild(nav);
      canvas.addEventListener('webglcontextlost', function () { fail(); });
      return { canvas: canvas, nav: nav, links: links, intros: axcItems.map(function (it) { return it.querySelector('.axc__p'); }), rows: axcItems.map(function (it) { return Array.prototype.slice.call(it.querySelectorAll('.axc__sub > div')); }) };
    };
    /* le décor ne vient pas : on garde l'axe qu'on lisait et on repasse à la page normale */
    var fail = function () {
      if (broken) return;
      broken = true; engine = null;
      var was = walking, i = Math.floor(progress()); setMode();
      if (was && i >= 0 && i < 5) axcItems[i].scrollIntoView({ block: 'start', behavior: 'instant' });
    };
    var script = function (src, then) {
      var s = document.createElement('script'); s.src = src; s.onload = then; s.onerror = fail; document.head.appendChild(s);
    };
    var loadEngine = function () {
      if (loading || broken || !walking) return;
      loading = true;
      script('js/vendor/three.min.js', function () { script('js/strategie-3d.js?v=2', function () {
        try { engine = window.AYCWalk3D.create({ canvas: walk.canvas, low: phone.matches }); } catch (e) { fail(); return; }
        fit();
        /* un premier rendu de chaque monde avant d'y arriver : pas d'à-coup à la porte */
        var warm = [0.3, 1.3, 2.3, 3.3, 4.3];
        (function next() {
          if (!engine) return;
          if (warm.length) { engine.render(warm.shift(), 0, 0, 0); setTimeout(next, 30); return; }
          walk.warm = true; ask();
        })();
      }); });
    };

    var ratio = Math.min(window.devicePixelRatio || 1, 1.5), wide = 0, high = 0, time = 0, last = 0, slow = 0, shown = null;
    var fitted = '';
    var fit = function () {
      wide = pin.clientWidth; high = pin.clientHeight;
      var key = wide + 'x' + high + '@' + ratio;   /* la barre d'adresse déclenche « resize » sans rien changer ici */
      if (engine && key !== fitted) { fitted = key; engine.size(wide, high, ratio); }
    };
    var progress = function () { return -grid.getBoundingClientRect().top / (pin.clientHeight * STEP); };

    var draw = function (now) {
      frame = 0;
      if (!walking) return;
      var p = progress(), dt = last ? now - last : 16; last = now;
      /* machine lente : on baisse la finesse de l'image plutôt que la fluidité */
      if (walk.warm && dt < 200) { slow = slow * 0.95 + dt * 0.05; if (slow > 26 && ratio > 0.7) { ratio = Math.max(0.7, ratio * 0.8); slow = 16; fit(); } else if (slow > 34 && engine) { engine.noShadow(); slow = 16; } }
      if (!paused) time = (time + Math.min(dt, 60) / 1000) % 6;
      var q = Math.max(0, Math.min(5, p));
      if (shown === null || Math.abs(q - shown) > 0.8) shown = q; else shown += (q - shown) * (1 - Math.exp(-dt / 90));
      if (Math.abs(q - shown) < 0.0004) shown = q;
      var cur = Math.min(4, Math.floor(shown)), shift = 0, lift = 0, small = phone.matches;
      axcItems.forEach(function (it, i) {
        var t = shown - i, inn = easeOut(small ? span(t, 0.28, 0.4) : span(t, 0.36, 0.5)), out = i === 4 ? 0 : span(t, 1, 1.09), on = inn > 0 && out < 1;
        it.style.visibility = on ? 'visible' : 'hidden';
        if (!on) return;
        /* la fiche du téléphone repart par le bas ; le décor se centre dans la place qui reste */
        it.style.transform = 'translateY(' + (small ? 1 - inn + out * out : 1 - inn - out * out) * high + 'px)';
        if (small) lift = Math.max(lift, Math.min(inn, 1 - out) * (it.offsetHeight - 60) / 2);
        else shift = Math.max(shift, Math.min(inn, 1 - out) * (it.offsetLeft + it.offsetWidth) / 2);
        var beat = engine && !(small && t < 0.54) ? engine.beatAt(i, Math.min(t, 1)) : -1;   /* téléphone : le temps de lire l'axe d'abord */
        walk.rows[i].forEach(function (r, k) { r.classList.toggle('is-now', k === beat); });
        walk.intros[i].classList.toggle('is-now', beat < 0);
      });
      walk.links.forEach(function (a, i) {
        if (i === cur && p > -0.2) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
      root.classList.toggle('in-walk', p > -0.12 && p < 5.12);
      if (engine && walk.warm) { engine.render(shown, time, shift, -lift); walk.canvas.classList.add('is-ready'); }
      if (near && !document.hidden && (!paused || shown !== q)) frame = requestAnimationFrame(draw); else last = 0;
    };
    var ask = function () { if (walking && near && !frame) frame = requestAnimationFrame(draw); };
    var goAxis = function (i) {
      window.scrollTo({ top: grid.getBoundingClientRect().top + window.scrollY + (i + READ) * pin.clientHeight * STEP, behavior: 'instant' });
      shown = null;
    };

    var setMode = function () {
      var ok = !broken && !reduceMotion && hasIO && (phone.matches
        ? window.matchMedia('(orientation:portrait) and (min-height:480px)').matches && !saver && !(navigator.deviceMemory < 3)
        : window.matchMedia('(min-height:560px)').matches) && hasGPU();
      if (ok) {
        if (!walk) walk = buildWalk();
        axc.classList.add('is-walk');
        axc.style.setProperty('--len', 5 * STEP * 100 + 'lvh');
        /* texte agrandi : si un panneau déborde, on garde la page normale */
        ok = axcItems.every(function (it) { return it.offsetHeight < parseFloat(getComputedStyle(it).maxHeight) - 1; });
      }
      if (!ok) {
        axc.classList.remove('is-walk'); root.classList.remove('in-walk');
        axcItems.forEach(function (it) { it.style.transform = it.style.visibility = ''; });
      }
      walking = ok;
      if (ok) { fit(); if (near) loadEngine(); }
      ask();
    };
    var axisOf = function (h) { for (var i = 0; i < axcItems.length; i++) if ('#' + axcItems[i].id === h) return i; return -1; };
    setMode();
    window.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', setMode);
    document.addEventListener('visibilitychange', ask);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(setMode);
    if (hasIO) new IntersectionObserver(function (es) { near = es[0].isIntersecting; if (near) loadEngine(); ask(); }, { rootMargin: '20% 0px' }).observe(grid);
    /* le décor se charge une fois la page affichée, avant qu'on y arrive */
    window.addEventListener('load', function () { setTimeout(loadEngine, saver ? 1e8 : 1200); });
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      var i = a && walking ? axisOf(a.getAttribute('href')) : -1;
      if (i < 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      history.pushState(null, '', a.getAttribute('href'));
      goAxis(i);
      if (frame) cancelAnimationFrame(frame);
      draw(performance.now());   /* le panneau doit être visible pour recevoir le focus */
      var h = axcItems[i].querySelector('h2'); h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true });
    });
    var fromHash = function () { var i = axisOf(location.hash); if (walking && i > -1) { goAxis(i); ask(); } };
    window.addEventListener('load', fromHash);
    window.addEventListener('popstate', fromHash);

    var pauseBtn = document.querySelector('[data-pause]');
    if (pauseBtn && !reduceMotion) {
      pauseBtn.hidden = false;
      pauseBtn.addEventListener('click', function () {
        paused = root.classList.toggle('scenes-off');
        pauseBtn.querySelector('span').textContent = paused ? 'Relancer les animations' : 'Mettre les animations en pause';
        loops.forEach(function (v, i) { playLoop(v, !!seen[i]); });
        ask();
      });
    }
  })();

  var drawHosts = document.querySelectorAll('[data-draw]');
  if ('IntersectionObserver' in window && !reduceMotion) {
    var dio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-drawn'); dio.unobserve(en.target); }
      });
    }, { threshold: 0.4 });
    Array.prototype.forEach.call(drawHosts, function (el) { dio.observe(el); });
  } else {
    Array.prototype.forEach.call(drawHosts, function (el) { el.classList.add('is-drawn'); });
  }


  /* ---------------------------------------------------------------
     Scènes à arrêts (axes, valeurs) : le défilement s'arrête à chaque étape,
     l'étape active suit le défilement, un clic saute directement à une étape.
     --------------------------------------------------------------- */
  var makeStepper = function (sec, onStep) {
    var ms = Array.prototype.slice.call(sec.querySelectorAll('.step-marker:not(.step-exit)'));
    if (!ms.length || !('IntersectionObserver' in window)) return null;
    var sio2 = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) onStep(ms.indexOf(e.target)); });
    }, { rootMargin: '0px 0px -99% 0px', threshold: 0 });
    ms.forEach(function (m) { sio2.observe(m); });
    return { go: function (i) { var t = ms[i]; if (t) window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY + 2, behavior: reduceMotion ? 'auto' : 'smooth' }); } };
  };

  var axSec = document.querySelector('.h-axes');
  var axTabs = Array.prototype.slice.call(document.querySelectorAll('.ax-tab'));
  var axPanels = Array.prototype.slice.call(document.querySelectorAll('.ax-panel'));
  if (axSec && axTabs.length) {
    var axStep = makeStepper(axSec, function (i) {
      if (i < 0) return;
      axTabs.forEach(function (t, k) { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
      axPanels.forEach(function (p, k) { p.classList.toggle('is-active', k === i); });
    });
    axTabs.forEach(function (t, i) {
      t.addEventListener('click', function () { if (axStep) axStep.go(i); });
      t.addEventListener('keydown', function (e) {
        var n = axTabs.length, k = e.key, to = -1;
        if (k === 'ArrowDown' || k === 'ArrowRight') to = (i + 1) % n;
        else if (k === 'ArrowUp' || k === 'ArrowLeft') to = (i + n - 1) % n;
        else if (k === 'Home') to = 0; else if (k === 'End') to = n - 1;
        if (to > -1) { e.preventDefault(); axTabs[to].focus({ preventScroll: true }); if (axStep) axStep.go(to); }
      });
    });
  }

  var vSec = document.querySelector('.h-values');
  var vItems = Array.prototype.slice.call(document.querySelectorAll('.vitem'));
  var vDescs = Array.prototype.slice.call(document.querySelectorAll('.vdesc'));
  if (vSec && vItems.length) {
    var vStep = makeStepper(vSec, function (i) {
      if (i < 0) return;
      vItems.forEach(function (it, k) { it.classList.toggle('is-active', k === i); it.querySelector('button').setAttribute('aria-current', k === i ? 'true' : 'false'); });
      vDescs.forEach(function (d, k) { d.classList.toggle('is-active', k === i); });
    });
    vItems.forEach(function (it, i) { it.querySelector('button').addEventListener('click', function () {
      /* écran court : la scène n'est pas épinglée, on change la valeur sur place */
      if (window.matchMedia('(max-height:619px)').matches) {
        vItems.forEach(function (o, k) { o.classList.toggle('is-active', k === i); o.querySelector('button').setAttribute('aria-current', k === i ? 'true' : 'false'); });
        vDescs.forEach(function (d, k) { d.classList.toggle('is-active', k === i); });
      } else if (vStep) vStep.go(i);
    }); });
  }

  /* ---------------------------------------------------------------
     Arrêts de défilement
     Souris / pavé tactile : js/smooth-scroll.js (un geste = une étape).
     Écrans tactiles : aimantation native du navigateur (scroll-snap), toujours
     active en CSS (voir .step-marker) : jamais allumée ou éteinte en plein geste,
     ce qui faisait sauter la page.
     --------------------------------------------------------------- */
  var scenes = Array.prototype.slice.call(document.querySelectorAll('[data-stepper]'));
  var sceneActive = function (sec) { return !sec.classList.contains('story') || sec.classList.contains('has-3d'); };

  /* ---------------------------------------------------------------
     Flèches des scènes à étapes (carte, axes, valeurs)
     Un petit dock ↑ « 2 / 5 » ↓ apparaît tant qu'une scène est épinglée ;
     les touches fléchées (et Page préc./suiv.) font de même. Avant la 1re
     étape et après la dernière, les flèches font sortir de la scène.
     --------------------------------------------------------------- */
  if (scenes.length && 'IntersectionObserver' in window) {
    var arrow = function (d) { return '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'; };
    var dock = document.createElement('nav');
    dock.className = 'stepdock';
    dock.setAttribute('aria-label', 'Étapes de la section');
    dock.innerHTML = '<button type="button" class="stepdock__b" data-dir="-1" aria-label="Étape précédente">' + arrow('M5 12.5 10 7.5l5 5') + '</button>' +
      '<span class="stepdock__n"></span>' +
      '<button type="button" class="stepdock__b" data-dir="1" aria-label="Étape suivante">' + arrow('M5 7.5l5 5 5-5') + '</button>';
    document.body.appendChild(dock);
    var dockN = dock.querySelector('.stepdock__n');
    var curScene = null, curMarker = null, curIdx = -1;
    var stepsOf = function (sec) { return Array.prototype.slice.call(sec.querySelectorAll('.step-marker:not(.step-exit)')); };
    var topOf = function (el) { return el.getBoundingClientRect().top + window.scrollY; };
    var render = function () {
      /* le dock se masque : un bouton qui avait le focus le rend à la section, pas au haut de page */
      if (!curScene && dock.contains(document.activeElement) && curMarker) {
        var host = curMarker.closest('[data-stepper]') || curMarker.parentNode, h = host && host.querySelector('h2');
        if (h) { if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
      }
      dock.classList.toggle('is-on', !!curScene);
      if (curScene) {
        var tot = stepsOf(curScene).length;
        dockN.textContent = (curIdx + 1) + ' / ' + tot;
        dockN.setAttribute('aria-label', 'Étape ' + (curIdx + 1) + ' sur ' + tot);
      }
    };
    var stepGo = function (dir) {
      if (!curScene) return;
      var ms = stepsOf(curScene), i = curIdx + dir, y;
      if (i < 0) y = topOf(curScene) - window.innerHeight * 0.5;                 /* sortie par le haut */
      else if (i >= ms.length) y = topOf(curScene) + curScene.offsetHeight;      /* section suivante */
      else y = topOf(ms[i]) + 2;
      /* une autre scène commence juste à côté (carte → axes) : on se pose sur sa 1re étape, pas au milieu */
      if (i < 0 || i >= ms.length) scenes.forEach(function (o) {
        if (o === curScene || !sceneActive(o) || !o.getClientRects().length) return;
        var f = o.querySelector('.step-marker:not(.step-exit)'); if (!f) return;
        var fy = topOf(f), lastY = topOf(o.querySelector('.step-exit') || f);
        if (dir > 0 && Math.abs(fy - y) < window.innerHeight * 0.6) y = fy + 2;
        if (dir < 0 && Math.abs(lastY - y) < window.innerHeight * 0.6) { var oms = stepsOf(o); y = topOf(oms[oms.length - 1]) + 2; }
      });
      window.scrollTo({ top: Math.max(0, y), behavior: reduceMotion ? 'auto' : 'smooth' });
    };
    var dockIo = new IntersectionObserver(function (es) {
      var hit = null;
      es.forEach(function (e) { if (e.isIntersecting) hit = e.target; });
      if (hit) {
        var sec = hit.closest('[data-stepper]');
        if (hit.classList.contains('step-exit')) { curScene = null; curMarker = hit; }
        else { curScene = sec; curMarker = hit; curIdx = stepsOf(sec).indexOf(hit); }
      } else if (es.some(function (e) { return e.target === curMarker; })) { curScene = null; curMarker = null; }
      render();
    }, { rootMargin: '0px 0px -99% 0px', threshold: 0 });
    scenes.forEach(function (sec) { Array.prototype.forEach.call(sec.querySelectorAll('.step-marker'), function (m) { dockIo.observe(m); }); });
    dock.addEventListener('click', function (e) {
      var b = e.target.closest('.stepdock__b');
      if (b) stepGo(+b.getAttribute('data-dir'));
    });
    document.addEventListener('keydown', function (e) {
      if (!curScene || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      /* Maj + flèche : sélection de texte, on laisse faire */
      if (e.shiftKey && e.key !== ' ') return;
      if (root.classList.contains('menu-open') || root.classList.contains('is-locked')) return;
      var t = e.target, tag = t && t.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
      /* fenêtres, menus, chat : leurs flèches leur appartiennent */
      if (t && t.closest && t.closest('[role="dialog"],[role="menu"],[role="listbox"],[role="slider"],.ayc-chat-root,details[open]')) return;
      var k = e.key, dir = 0;
      if (k === 'ArrowDown' || k === 'PageDown') dir = 1;
      else if (k === 'ArrowUp' || k === 'PageUp') dir = -1;
      /* Espace (Maj + Espace) : une étape aussi, sauf sur un bouton ou un lien qu'elle active */
      else if (k === ' ' && tag !== 'BUTTON' && tag !== 'A' && tag !== 'SUMMARY') dir = e.shiftKey ? -1 : 1;
      if (!dir) return;
      e.preventDefault();
      stepGo(dir);
    });
  }

  /* ---------------------------------------------------------------
     Accueil : récit sur la carte 3D (la caméra suit les chapitres)
     Sans WebGL : les chapitres s'affichent simplement à la suite.
     --------------------------------------------------------------- */
  var story = document.querySelector('[data-story]');
  if (story) {
    var chapters = Array.prototype.slice.call(story.querySelectorAll('.chapter'));
    var markers = Array.prototype.slice.call(story.querySelectorAll('.step-marker:not(.step-exit)'));
    var storyBox = story.querySelector('[data-story-box]');
    var storyTag = story.querySelector('[data-story-tag]');
    var railBtns = Array.prototype.slice.call(story.querySelectorAll('[data-rail]'));
    var storyMap = null, storyStarted = false, factsRan = false, storyIdx = 0;
    var activate = function (i) {
      if (i < 0) return;
      storyIdx = i;
      chapters.forEach(function (c, k) { c.classList.toggle('is-active', k === i); });
      if (storyMap) storyMap.go(i);
      railBtns.forEach(function (b, k) { b.classList.toggle('is-on', k <= i); b.classList.toggle('is-current', k === i); b.setAttribute('aria-current', k === i ? 'step' : 'false'); });
      if (storyTag) storyTag.classList.toggle('is-on', i === 0);
      if (i === 3 && !factsRan) { factsRan = true; Array.prototype.forEach.call(story.querySelectorAll('[data-count-lazy]'), runCount); }
    };
    /* La mise en page « récit » (et ses étapes de défilement) est posée dès le
       chargement si le navigateur sait afficher la 3D : un défilement rapide qui
       arrive avant la carte s'arrête quand même sur 2013, et la page ne s'allonge
       pas sous le visiteur quand la carte arrive. Si la 3D échoue, retour au texte simple. */
    var webgl = (function () {
      try { var c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl'))); }
      catch (e) { return false; }
    })();
    var storyIo = null;
    var dropStory = function () {
      story.classList.remove('has-3d'); storyMap = null;
      if (storyIo) { storyIo.disconnect(); storyIo = null; }
      chapters.forEach(function (c) { c.classList.remove('is-active'); });
      if (chapters[0]) chapters[0].classList.add('is-active');
    };
    if (webgl && story.querySelector('[data-story-geo]')) {
      story.classList.add('has-3d');
      if ('IntersectionObserver' in window) {
        storyIo = new IntersectionObserver(function (es) {
          es.forEach(function (e) { if (e.isIntersecting) activate(markers.indexOf(e.target)); });
        }, { rootMargin: '0px 0px -99% 0px', threshold: 0 });
        markers.forEach(function (m) { storyIo.observe(m); });
      }
      /* Rail des années : il a sa rangée sous le texte. Si l'écran est trop court pour les deux,
         il serait repoussé sous le bord : on le masque alors (le défilement suffit). */
      var rail = story.querySelector('.story__rail'), sticky = story.querySelector('.story__sticky');
      var fitRail = function () {
        if (!rail || !sticky || !story.classList.contains('has-3d')) return;
        story.classList.remove('rail-off');
        if (getComputedStyle(rail).display === 'none') return;
        var limit = sticky.getBoundingClientRect().bottom - (parseFloat(getComputedStyle(sticky).paddingBottom) || 0);
        if (rail.getBoundingClientRect().bottom > limit + 1) story.classList.add('rail-off');
      };
      var fitT = 0;
      window.addEventListener('resize', function () { clearTimeout(fitT); fitT = setTimeout(fitRail, 150); });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitRail);
      fitRail();
      railBtns.forEach(function (b) {
        b.addEventListener('click', function () {
          var m = markers[+b.getAttribute('data-rail')];
          if (m) window.scrollTo({ top: m.getBoundingClientRect().top + window.scrollY + 2, behavior: reduceMotion ? 'auto' : 'smooth' });
        });
      });
    }
    var startStory = function () {
      if (storyStarted) return; storyStarted = true;
      if (!story.classList.contains('has-3d')) return;
      if (!(window.AYCMap3D && AYCMap3D.supported())) return dropStory();
      var geo = [], pts = [];
      try { geo = JSON.parse(story.querySelector('[data-story-geo]').textContent); pts = JSON.parse(story.querySelector('[data-story-points]').textContent); } catch (e) { return dropStory(); }
      try { storyMap = AYCMap3D.mount({ box: storyBox, geo: geo, story: true, points: pts, reducedMotion: reduceMotion }); }
      catch (err) { return dropStory(); }
      storyMap.go(storyIdx);   /* la carte arrive sur le chapitre déjà affiché */
    };
    /* Démarrage différé : monter la carte (géométrie + shaders) bloque le fil
       principal ~200 ms ; au chargement, cela figeait l'entrée du héros. On la
       monte donc au premier moment calme après cette entrée, ou plus tôt si le
       visiteur approche du récit. three.js est chargé à ce moment-là s'il ne
       l'est pas déjà (les pages qui ne l'incluent pas le reçoivent à la demande). */
    var storyBooted = false;
    var idle = function (f, o) { return window.requestIdleCallback ? window.requestIdleCallback(f, o) : window.setTimeout(f, 1); };
    var loadThree = function (cb) {
      if (window.THREE || !window.AYCMap3D) return cb();
      var s = document.createElement('script');
      s.src = 'js/vendor/three.min.js';
      s.onload = cb; s.onerror = cb;
      document.head.appendChild(s);
    };
    var bootStory = function () {
      if (storyBooted) return; storyBooted = true;
      loadThree(function () { idle(startStory, { timeout: 800 }); });
    };
    if ('IntersectionObserver' in window) {
      var nearIo = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { nearIo.disconnect(); bootStory(); }
      }, { rootMargin: '0px 0px 120% 0px' });
      nearIo.observe(story);
    }
    /* Préchargement « au calme » seulement sur ordinateur avec une bonne connexion :
       sur téléphone, données limitées ou réseau lent, three.js (~600 Ko) n'est
       chargé que si le visiteur approche du récit (observateur ci-dessus). */
    var conn = navigator.connection || {};
    var lightMode = conn.saveData || /(^|-)2g|3g/.test(conn.effectiveType || '') ||
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    var afterLoad = function () { window.setTimeout(function () { idle(bootStory, { timeout: 2500 }); }, 1600); };
    if (!lightMode) { if (document.readyState === 'complete') afterLoad(); else window.addEventListener('load', afterLoad); }
  }

  /* ---------------------------------------------------------------
     Page Rejoindre : recherche, filtre par ville et carte 3D de la Tunisie
     Tout est lu depuis les cartes générées par le build (nom = h3, ville = p) :
     aucun réglage à faire quand un nouveau club ou une nouvelle ville apparaît.
     --------------------------------------------------------------- */
  var finder = document.querySelector('[data-finder]');
  var grid = document.querySelector('[data-finder-grid]');
  if (finder && grid) {
    var cards = Array.prototype.slice.call(grid.querySelectorAll('.school-card'));
    if (cards.length <= 1) {
      /* rien à filtrer : on retire le filtre et la carte */
      finder.hidden = true;
      var tm0 = document.querySelector('[data-tmap]'); if (tm0) tm0.hidden = true;
      var lay0 = finder.closest('.finder-layout'); if (lay0) lay0.classList.remove('has-map');
    }
    if (cards.length > 1) {
      var chipsBox = finder.querySelector('[data-finder-chips]');
      var countEl = finder.querySelector('[data-finder-count]');
      var emptyEl = document.querySelector('[data-finder-empty]');
      var input = finder.querySelector('input');
      var norm = function (s) { return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(); };
      var data = cards.map(function (el) {
        var name = (el.querySelector('h3') || {}).textContent || '';
        var city = (el.querySelector('p') || {}).textContent || '';
        return { el: el, city: city.trim(), hay: norm(name + ' ' + city) };
      });
      var cities = [];
      data.forEach(function (d) { if (d.city && cities.indexOf(d.city) === -1) cities.push(d.city); });
      cities.sort(function (a, b) { return a.localeCompare(b, 'fr'); });
      var current = '', regionCities = null, regionName = '', chips = [], pins = [], map3d = null;
      var map = document.querySelector('[data-tmap]');
      var captionEl = map && map.querySelector('[data-tmap-caption]');
      var regionSel = map && map.querySelector('[data-tmap-region]');
      var resetBtn = map && map.querySelector('[data-tmap-reset]');
      var defaultCaption = captionEl ? captionEl.textContent : '';
      var plural = function (n) { return n + (n > 1 ? ' établissements' : ' établissement'); };

      var apply = function () {
        var q = norm(input.value), shown = 0;
        data.forEach(function (d) {
          var ok = (!current || d.city === current) && (!regionCities || regionCities.indexOf(d.city) !== -1) && (!q || d.hay.indexOf(q) !== -1);
          d.el.hidden = !ok;
          if (ok) shown++;
        });
        countEl.textContent = plural(shown);
        if (emptyEl) emptyEl.hidden = shown !== 0;
      };
      var setCaption = function (title, text) {
        if (!captionEl) return;
        if (!title) { captionEl.textContent = defaultCaption; return; }
        captionEl.innerHTML = '<b></b> : <span></span>';
        captionEl.querySelector('b').textContent = title;
        captionEl.querySelector('span').textContent = text;
      };
      var refresh = function () {
        chips.forEach(function (c, i) { c.setAttribute('aria-pressed', String((i === 0 && !current && !regionCities) || (i > 0 && cities[i - 1] === current))); });
        pins.forEach(function (p) { p.el.setAttribute('aria-pressed', String(p.city === current)); });
        if (resetBtn) resetBtn.hidden = !(current || regionCities);
        if (regionSel) regionSel.value = regionName || '';
        if (current) setCaption(current, plural(data.filter(function (d) { return d.city === current; }).length) + '. Clique à nouveau pour tout afficher.');
        else if (regionName) {
          var n = data.filter(function (d) { return regionCities && regionCities.indexOf(d.city) !== -1; }).length;
          setCaption('Gouvernorat de ' + regionName, n ? plural(n) + '.' : 'aucun club pour le moment. Lance le premier depuis le formulaire plus bas.');
        } else setCaption('', '');
        apply();
      };
      var cityRegion = function (city) {
        var xy = map3d && pos3[norm(city)];
        return xy ? map3d.regionOfPoint(xy[0] * 6, xy[1] * 11.875) : null;
      };
      var pos3 = {};
      /* ville : filtre exact (et zoom sur son gouvernorat en 3D) */
      var select = function (label) {
        current = label || ''; regionCities = null; regionName = '';
        if (map3d) { var r = current ? cityRegion(current) : null; regionName = r || ''; map3d.focusRegion(r, true); }
        refresh();
      };
      /* gouvernorat : filtre par toutes les villes qu'il contient */
      var selectRegion = function (name) {
        if (!name) { select(''); return; }
        var list = cities.filter(function (c) { return cityRegion(c) === name; });
        regionName = name; regionCities = list; current = '';
        if (list.length === 1) { current = list[0]; regionCities = null; }
        refresh();
      };

      ['Toutes'].concat(cities).forEach(function (label, i) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'chip'; b.textContent = label;
        b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
        b.addEventListener('click', function () { select(i === 0 ? '' : label); });
        chipsBox.appendChild(b); chips.push(b);
      });
      input.addEventListener('input', apply);
      finder.hidden = false;
      apply();

      /* ---- Carte ---- */
      if (map) {
        try { pos3 = JSON.parse(map.querySelector('[data-tmap-pos]').textContent); } catch (e) { pos3 = {}; }
        var geo = [];
        try { geo = JSON.parse(map.querySelector('[data-tmap-geo]').textContent); } catch (e) { geo = []; }
        var box = map.querySelector('.tmap__box');
        var pinsBox = map.querySelector('[data-tmap-pins]');
        var leaders = map.querySelector('[data-tmap-leaders]');
        cities.forEach(function (city) {
          var xy = pos3[norm(city)];
          if (!xy) return;
          var n = data.filter(function (d) { return d.city === city; }).length;
          var el = document.createElement('button');
          el.type = 'button'; el.className = 'pin';
          el.setAttribute('aria-pressed', 'false');
          el.setAttribute('aria-label', city + ', ' + plural(n));
          el.style.setProperty('--p', pins.length);
          el.innerHTML = '<span class="pin__glyph" aria-hidden="true">' + n + '</span><span class="pin__tip" aria-hidden="true"></span>';
          el.querySelector('.pin__tip').textContent = city;
          el.addEventListener('click', function () { select(current === city ? '' : city); });
          pinsBox.appendChild(el);
          pins.push({ el: el, city: city, x: xy[0], y: xy[1] });
        });
        if (!pins.length) { map.hidden = true; finder.closest('.finder-layout').classList.remove('has-map'); }
        if (pins.length) {
          finder.closest('.finder-layout').classList.add('has-map');
          map.hidden = false;

          var start3D = function () {
            if (!(window.AYCMap3D && AYCMap3D.supported() && geo.length)) return false;
            try {
              map3d = AYCMap3D.mount({
                box: box, geo: geo, reducedMotion: reduceMotion,
                pins: pins.map(function (p) { return { el: p.el, city: p.city, x: p.x * 6, y: p.y * 11.875 }; }),
                onHover: function (name) { if (!current && !regionName) { if (name) setCaption(name, 'clique pour l’agrandir.'); else setCaption('', ''); } },
                onRegion: function (name) { selectRegion(name); }
              });
            } catch (err) { map3d = null; return false; }
            map.classList.add('tmap--3d');
            var withClubs = [];
            cities.forEach(function (c) { var r = cityRegion(c); if (r && withClubs.indexOf(r) === -1) withClubs.push(r); });
            map3d.setActive(withClubs);
            if (regionSel) {
              map3d.names.slice().sort(function (a, b) { return a.localeCompare(b, 'fr'); }).forEach(function (n) {
                var o = document.createElement('option'); o.value = n; o.textContent = n + (withClubs.indexOf(n) !== -1 ? ' (clubs)' : ''); regionSel.appendChild(o);
              });
              regionSel.hidden = false;
              regionSel.addEventListener('change', function () { var v = regionSel.value; map3d.focusRegion(v || null, true); selectRegion(v); });
            }
            return true;
          };
          var layout2D = function () {
            var W = box.clientWidth, H = box.clientHeight, minX = 34, minY = 46;
            if (!W || !H) return;
            var pts = pins.map(function (p, i) { return { tx: p.x / 100 * W, ty: p.y / 100 * H, x: p.x / 100 * W, y: p.y / 100 * H, i: i }; });
            for (var it = 0; it < 80; it++) {
              for (var a = 0; a < pts.length; a++) for (var b = a + 1; b < pts.length; b++) {
                var dx = pts[b].x - pts[a].x, dy = pts[b].y - pts[a].y;
                if (Math.abs(dx) < minX && Math.abs(dy) < minY) {
                  if (dx === 0 && dy === 0) { dx = (b - a) * 0.5; }
                  var sx = dx >= 0 ? 1 : -1;
                  pts[a].x -= sx * 1.5; pts[b].x += sx * 1.5;
                }
              }
            }
            leaders.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
            var svg = '';
            pts.forEach(function (p) {
              pins[p.i].el.style.left = p.x + 'px'; pins[p.i].el.style.top = p.y + 'px';
              if (Math.hypot(p.x - p.tx, p.y - p.ty) > 6) svg += '<line x1="' + p.tx + '" y1="' + p.ty + '" x2="' + p.x + '" y2="' + p.y + '"/><circle cx="' + p.tx + '" cy="' + p.ty + '" r="2.5"/>';
            });
            leaders.innerHTML = svg;
          };
          var begin = function () {
            map.classList.add('is-in');
            if (!start3D()) {
              /* repli : carte 2D */
              layout2D();
              if ('ResizeObserver' in window) new ResizeObserver(layout2D).observe(box); else window.addEventListener('resize', layout2D);
              var govs = map.querySelectorAll('.tmap__gov');
              Array.prototype.forEach.call(govs, function (g) {
                g.addEventListener('mouseenter', function () { if (!current) setCaption(g.getAttribute('data-name'), 'gouvernorat'); });
                g.addEventListener('mouseleave', function () { if (!current) setCaption('', ''); });
              });
            }
          };
          if (resetBtn) resetBtn.addEventListener('click', function () { select(''); });
          if ('IntersectionObserver' in window && !reduceMotion) {
            var mio = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { mio.unobserve(map); begin(); } }); }, { threshold: 0.2 });
            mio.observe(map);
          } else { begin(); }
        }
      }
    }
  }

  /* ---------------------------------------------------------------
     Modale : ouvrir un club (page Rejoindre)
     Les attributs data-* et les identifiants de champs sont ceux du site d'origine.
     --------------------------------------------------------------- */
  var overlay = document.querySelector('[data-modal-overlay]');
  if (overlay) {
    var panel = overlay.querySelector('.modal__panel');
    var openBtns = document.querySelectorAll('[data-modal-open]');
    var closeBtn = overlay.querySelector('[data-modal-close]');
    var formWrap = overlay.querySelector('[data-modal-form-wrap]');
    var success = overlay.querySelector('[data-modal-success]');
    var form = overlay.querySelector('[data-club-form]');
    var opener = null;

    function focusables() {
      return Array.prototype.slice.call(panel.querySelectorAll('a[href], button:not([disabled]), input, select, textarea'))
        .filter(function (el) { return el.offsetParent !== null; });
    }
    function openModal(e) {
      opener = (e && e.currentTarget) || document.activeElement;
      if (formWrap) formWrap.hidden = false;
      if (success) success.classList.remove('is-visible');
      overlay.classList.add('is-open');
      root.classList.add('is-locked');
      var f = focusables();
      window.setTimeout(function () { if (f[1]) f[1].focus(); }, 80);
    }
    function closeModal() {
      overlay.classList.remove('is-open');
      if (!root.classList.contains('menu-open')) root.classList.remove('is-locked');
      if (opener && opener.focus) opener.focus();
    }
    Array.prototype.forEach.call(openBtns, function (b) { b.addEventListener('click', openModal); });
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) closeModal(); });
    document.addEventListener('keydown', function (e) {
      if (!overlay.classList.contains('is-open')) return;
      if (e.key === 'Escape') { closeModal(); return; }
      if (e.key === 'Tab') {
        var f = focusables(); if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        var inList = f.indexOf(document.activeElement) > -1;
        if (e.shiftKey && (document.activeElement === first || !inList)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });

    if (form) {
      var messages = {
        valueMissing: 'Ce champ est obligatoire.',
        typeMismatch: 'Vérifie le format de cette saisie.',
        rangeUnderflow: 'La valeur est trop basse.',
        rangeOverflow: 'La valeur est trop élevée.'
      };
      function describe(input) {
        for (var k in messages) { if (input.validity[k]) return messages[k]; }
        return 'Saisie invalide.';
      }
      function check(input) {
        var err = input.parentNode.querySelector('.form-error');
        if (input.checkValidity()) {
          input.removeAttribute('aria-invalid');
          if (err) err.textContent = '';
          return true;
        }
        input.setAttribute('aria-invalid', 'true');
        if (err) err.textContent = describe(input);
        return false;
      }
      Array.prototype.forEach.call(form.querySelectorAll('input'), function (input) {
        input.addEventListener('blur', function () { if (input.value) check(input); });
        input.addEventListener('input', function () { if (input.getAttribute('aria-invalid')) check(input); });
      });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var firstBad = null;
        Array.prototype.forEach.call(form.querySelectorAll('input'), function (input) {
          if (!check(input) && !firstBad) firstBad = input;
        });
        if (firstBad) { firstBad.focus(); return; }
        /* Aucun service d'envoi n'est branché : on prépare un email que la personne
           envoie elle-même. Ne jamais afficher « envoyé » ici. */
        var val = function (n) { return (form.elements[n].value || '').trim(); };
        var to = 'adhesion@youthclubs.tn', subject = 'Ouvrir un YOUTH CLUB : ' + val('school');
        var text = 'Bonjour,\n\nJe souhaite ouvrir un YOUTH CLUB dans mon établissement.\n\nNom : ' + val('name') + '\nÂge : ' + val('age') +
          '\nÉtablissement : ' + val('school') + '\nTéléphone : ' + val('phone') + '\nEmail : ' + val('email') + '\n';
        var href = 'mailto:' + to + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text.replace(/\n/g, '\r\n'));
        var openA = overlay.querySelector('[data-mail-open]'), copyB = overlay.querySelector('[data-mail-copy]'), state = overlay.querySelector('[data-mail-state]');
        if (openA) openA.href = href;
        if (copyB) copyB.onclick = function () {
          var full = 'À : ' + to + '\nObjet : ' + subject + '\n\n' + text;
          var ok = function () { state.textContent = 'Message copié. Colle-le dans un email à ' + to + '.'; };
          var ko = function () { state.textContent = 'La copie est bloquée. Écris directement à ' + to + '.'; };
          if (navigator.clipboard) navigator.clipboard.writeText(full).then(ok, ko); else ko();
        };
        window.location.href = href;
        if (formWrap) formWrap.hidden = true;
        if (success) { success.classList.add('is-visible'); var h = success.querySelector('h3'); if (h) { h.setAttribute('tabindex', '-1'); h.focus(); } }
      });
    }
  }

  /* ---------------------------------------------------------------
     Éléments inspirés de 21st.dev, recréés sans dépendance :
     - boutons « expanding / morphing arrow » : la pastille s'étire, le
       chevron devient flèche ;
     - « text roll » sur les liens du pied de page et du menu ;
     - compteur à rouleaux (number ticker) pour les repères chiffrés ;
     - « hover image list » : l'image des grandes lignes suit le curseur.
     --------------------------------------------------------------- */
  /* flèche des boutons : un chevron qui devient flèche (voir .arw dans site.css) */
  var ARW = '<svg class="arw" viewBox="0 0 18 18" aria-hidden="true" focusable="false"><path class="arw__stem" pathLength="1" d="M14 9H3"/><path class="arw__head" d="M9.5 4.5 14 9l-4.5 4.5"/></svg>';
  Array.prototype.forEach.call(document.querySelectorAll('.btn .btn__arrow'), function (el) {
    if (el.querySelector('use[href="#i-arrow-right"]')) el.innerHTML = ARW;
  });

  Array.prototype.forEach.call(document.querySelectorAll('.footer__col a, .menu__nav a'), function (a) {
    if (a.children.length || a.querySelector('.tr')) return;
    var text = a.textContent.replace(/\s+/g, ' ').trim(); if (!text) return;
    a.setAttribute('aria-label', a.getAttribute('aria-label') || text);
    var wrap = document.createElement('span'); wrap.className = 'tr'; wrap.setAttribute('aria-hidden', 'true');
    ['tr__a', 'tr__b'].forEach(function (cls) {
      var row = document.createElement('span'); row.className = cls;
      Array.prototype.forEach.call(text, function (ch, j) {
        var c = document.createElement('span'); c.textContent = ch === ' ' ? '\u00a0' : ch; c.style.setProperty('--j', j); row.appendChild(c);
      });
      wrap.appendChild(row);
    });
    a.textContent = ''; a.appendChild(wrap); a.classList.add('has-tr');
  });

  var ticks = document.querySelectorAll('[data-tick]');
  Array.prototype.forEach.call(ticks, function (el) {
    var txt = el.textContent.trim();
    var real = document.createElement('span'); real.className = 'sr-only'; real.textContent = txt;
    var od = document.createElement('span'); od.className = 'od'; od.setAttribute('aria-hidden', 'true');
    var col = 0;
    Array.prototype.forEach.call(txt, function (ch) {
      if (/\d/.test(ch)) {
        var c = document.createElement('span'); c.className = 'od__col'; c.style.setProperty('--d', ch); c.style.setProperty('--c', col++);
        var reel = document.createElement('span'); reel.className = 'od__reel';
        for (var k = 0; k < 10; k++) { var g = document.createElement('span'); g.textContent = k; reel.appendChild(g); }
        c.appendChild(reel); od.appendChild(c);
      } else { var t = document.createElement('span'); t.className = 'od__ch'; t.textContent = ch; od.appendChild(t); }
    });
    el.textContent = ''; el.appendChild(real); el.appendChild(od);
  });
  if (ticks.length) {
    if (reduceMotion || !('IntersectionObserver' in window)) Array.prototype.forEach.call(ticks, function (el) { el.classList.add('is-in'); });
    else {
      var tio = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); tio.unobserve(e.target); } }); }, { threshold: 0.6 });
      Array.prototype.forEach.call(ticks, function (el) { tio.observe(el); });
    }
  }

  /* (grandes lignes : la photo reste à sa place, voir .bigrow__img) */


  /* ---------------------------------------------------------------
     Curseur compagnon (d'après « Cursor Follower », UI Layouts, 21st.dev)
     Un anneau suit la souris avec un léger retard ; il grossit sur ce qui
     se clique et devient une pastille avec un mot là où la page le demande
     (data-cursor). Le curseur du système reste visible. Souris seulement,
     jamais au tactile ni en mouvement réduit ; une seule boucle d'animation,
     qui s'arrête dès que l'anneau a rejoint la souris.
     --------------------------------------------------------------- */
  if (!reduceMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    var cur = document.createElement('div');
    cur.className = 'cur'; cur.setAttribute('aria-hidden', 'true');
    cur.innerHTML = '<div class="cur__r"><span class="cur__c"></span><span class="cur__t"></span></div>';
    document.body.appendChild(cur);
    var curR = cur.firstChild, curT = cur.querySelector('.cur__t');
    var cmx = 0, cmy = 0, crx = 0, cry = 0, cRaf = 0, cOn = false;
    var cLoop = function () {
      crx += (cmx - crx) * 0.24; cry += (cmy - cry) * 0.24;
      if (Math.abs(cmx - crx) < 0.15 && Math.abs(cmy - cry) < 0.15) { crx = cmx; cry = cmy; cRaf = 0; }
      else cRaf = requestAnimationFrame(cLoop);
      curR.style.transform = 'translate3d(' + crx.toFixed(1) + 'px,' + cry.toFixed(1) + 'px,0)';
    };
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      cmx = e.clientX; cmy = e.clientY;
      if (!cOn) { cOn = true; crx = cmx; cry = cmy; cur.classList.add('is-on'); }
      if (!cRaf) cRaf = requestAnimationFrame(cLoop);
    }, { passive: true });
    var HOT = 'a[href], button, [role="tab"], label, summary, select';
    var DARK = '.ph, .panel, .menu';
    var NONE = 'input, textarea, select, [contenteditable="true"], iframe, canvas, .ayc-chat-root';
    document.addEventListener('pointerover', function (e) {
      if (e.pointerType !== 'mouse' || !e.target.closest) return;
      var t = e.target, z = t.closest('[data-cursor]');
      if (z) curT.textContent = z.getAttribute('data-cursor');
      cur.classList.toggle('is-label', !!z);
      cur.classList.toggle('is-hot', !z && !!t.closest(HOT));
      cur.classList.toggle('is-dark', !!t.closest(DARK));
      cur.classList.toggle('is-text', !!t.closest(NONE));
    }, { passive: true });
    var cHide = function () { cOn = false; cur.classList.remove('is-on'); };
    document.documentElement.addEventListener('mouseleave', cHide);
    window.addEventListener('blur', cHide);
    window.addEventListener('pointerdown', function () { cur.classList.add('is-down'); }, { passive: true });
    window.addEventListener('pointerup', function () { cur.classList.remove('is-down'); }, { passive: true });
  }

  /* ---------------------------------------------------------------
     Retour en haut (d'après « Circular Scroll Progress », Skiper UI, 21st.dev)
     L'anneau se remplit avec la lecture (CSS, scroll-timeline). Le bouton
     n'apparaît qu'après le premier écran (sentinelle, pas d'écouteur scroll).
     --------------------------------------------------------------- */
  var totop = document.createElement('button');
  totop.type = 'button'; totop.className = 'totop';
  totop.setAttribute('aria-label', 'Revenir en haut de la page');
  totop.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"><circle class="totop__track" cx="24" cy="24" r="22"/><circle class="totop__bar" cx="24" cy="24" r="22" pathLength="1"/><path class="totop__arw" d="M24 31V17M18.5 22.5 24 17l5.5 5.5"/></svg>';
  document.body.appendChild(totop);
  totop.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    var home = document.querySelector('.site-header .brand');
    if (home) home.focus({ preventScroll: true });
  });
  if ('IntersectionObserver' in window) {
    var tSent = document.createElement('div');
    tSent.setAttribute('aria-hidden', 'true');
    tSent.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:1px;pointer-events:none;visibility:hidden';
    document.body.appendChild(tSent);
    /* repère d'1 px en haut de page ; la marge du haut (110 % de l'écran) le garde « visible »
       jusqu'au-delà du premier écran, sans allonger les pages courtes */
    new IntersectionObserver(function (es) { totop.classList.toggle('is-on', !es[0].isIntersecting); }, { rootMargin: '110% 0px 0px 0px' }).observe(tSent);
  }

  /* ---------------------------------------------------------------
     Copier une adresse e-mail du pied de page (d'après « Copy Button », 21st.dev)
     L'icône devient une coche, une bulle dit « Copiée », un lecteur d'écran
     l'entend. Seulement là où le presse-papiers est disponible (https, localhost).
     --------------------------------------------------------------- */
  if (navigator.clipboard && window.isSecureContext) {
    var live = document.createElement('p');
    live.className = 'sr-only'; live.setAttribute('aria-live', 'polite');
    var foot = document.querySelector('.site-footer');
    if (foot) foot.appendChild(live);
    Array.prototype.forEach.call(document.querySelectorAll('.footer__col a[href^="mailto:"]'), function (a) {
      var addr = a.getAttribute('href').replace(/^mailto:/, '').split('?')[0];
      var wrap = document.createElement('span'); wrap.className = 'mail';
      a.parentNode.insertBefore(wrap, a); wrap.appendChild(a);
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'mail__copy';
      b.setAttribute('aria-label', 'Copier l\u2019adresse ' + addr);
      b.innerHTML = '<svg class="mail__ic" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M13 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/></svg><svg class="mail__ok" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M4.5 10.5 8 14l7.5-8"/></svg><span class="mail__tip" aria-hidden="true">Copiée</span>';
      wrap.appendChild(b);
      var t = 0;
      b.addEventListener('click', function () {
        navigator.clipboard.writeText(addr).then(function () {
          b.classList.add('is-done'); live.textContent = 'Adresse copiée : ' + addr;
          clearTimeout(t); t = setTimeout(function () { b.classList.remove('is-done'); }, 1600);
        }).catch(function () { /* presse-papiers refusé : le lien mailto reste */ });
      });
    });
  }
})();

/* Navigation instantanée : la page visée est préchargée (prérendu) dès que
   le pointeur s'attarde sur un lien interne, pour que la transition parte
   sans attendre le réseau. Chrome et Edge ; ailleurs, rien ne change. */
(function () {
  'use strict';
  if (!HTMLScriptElement.supports || !HTMLScriptElement.supports('speculationrules')) return;
  var s = document.createElement('script');
  s.type = 'speculationrules';
  s.textContent = JSON.stringify({
    prerender: [{ where: { and: [
      { href_matches: '/*' },
      { not: { href_matches: '/portal/*' } },
      { not: { href_matches: '/api/*' } },
      { not: { selector_matches: '[target], [download], [rel~=nofollow]' } }
    ] }, eagerness: 'moderate' }]
  });
  document.head.appendChild(s);
})();

/* dernière ligne : tout s'est exécuté, l'en-tête garde la classe « js » */
window.__ayc = 1;
