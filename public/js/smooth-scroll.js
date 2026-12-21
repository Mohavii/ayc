/* ---------------------------------------------------------------
   Défilement doux (molette de souris / pavé tactile sur ordinateur)
   Même principe que Lenis, sans dépendance : la molette fixe une
   cible, la page la rejoint en douceur image par image. On fait
   défiler la vraie page (window.scrollTo), donc les éléments
   collants, les animations liées au défilement et les
   IntersectionObserver fonctionnent comme avant.
   Rien ne change sur écran tactile, au clavier ni avec la barre de
   défilement. Si « réduire les animations » est activé, pas de glisse :
   la page saute directement, mais les arrêts dans les scènes restent.
   --------------------------------------------------------------- */
(function () {
  'use strict';
  var mq = function (q) { return window.matchMedia && window.matchMedia(q).matches; };
  if (!mq('(hover: hover) and (pointer: fine)')) return;
  var instant = mq('(prefers-reduced-motion: reduce)');

  var root = document.documentElement;
  var TAU = 95;          /* ms : plus grand = plus de glisse */
  var MAX_STEP = 360;    /* px : une impulsion de molette ne va jamais plus loin */
  var target = window.scrollY, current = target, lastSet = -1, raf = 0, prev = 0;

  var maxScroll = function () { return Math.max(0, root.scrollHeight - window.innerHeight); };
  var clamp = function (v) { return Math.min(maxScroll(), Math.max(0, v)); };
  var locked = function () { return root.classList.contains('menu-open') || root.classList.contains('is-locked') || document.body.style.overflow === 'hidden'; };

  /* un élément sous le pointeur sait-il défiler lui-même dans ce sens ? (chat, menu, fenêtres…) */
  var innerScroller = function (el, dy) {
    for (; el && el !== document.body && el !== root; el = el.parentElement) {
      if (el.nodeType !== 1) continue;
      var oy = getComputedStyle(el).overflowY;
      if ((oy === 'auto' || oy === 'scroll' || oy === 'overlay') && el.scrollHeight > el.clientHeight + 1) {
        if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
      }
    }
    return false;
  };

  var stop = function () {
    if (raf) cancelAnimationFrame(raf);
    raf = 0; lastSet = -1;
    root.style.scrollBehavior = '';
  };

  var loop = function (now) {
    /* quelqu'un d'autre a fait défiler la page (barre, clavier, lien) : on lui laisse la main */
    if (lastSet >= 0 && Math.abs(window.scrollY - lastSet) > 2) { target = current = window.scrollY; stop(); return; }
    var dt = Math.min(64, now - (prev || now - 16)); prev = now;
    current += (target - current) * (1 - Math.exp(-dt / TAU));
    if (Math.abs(target - current) < 0.5) current = target;
    window.scrollTo(0, current);
    lastSet = window.scrollY;
    if (current !== target) raf = requestAnimationFrame(loop);
    else stop();
  };

  /* ---- Arrêts dans les scènes à étapes (carte, axes, valeurs) ----
     Un geste rapide ne peut franchir qu'une étape : la cible s'arrête sur la
     prochaine borne, puis la suite du même geste (rafale, inertie du pavé) est
     absorbée. Un nouveau geste (pause ≥ GAP) ou HOLD ms d'attente relâchent
     l'arrêt : on avance au plus d'une étape par HOLD. À l'entrée et à la sortie d'une scène,
     seul un nouveau geste relâche : jamais « jusqu'à la lune ». */
  /* GAP : pause qui sépare deux gestes. HOLD : arrêt minimal sur une étape intérieure.
     HARD_MAX : filet de sécurité en entrée/sortie de scène (une molette tournée sans
     aucune pause finit par repartir). Un nouveau geste se reconnaît aussi sans pause :
     l'inertie du pavé ralentit toujours, un nouveau coup de doigt ré-accélère. */
  var GAP = 200, HOLD = 800, HARD_MAX = 2600, ABS_MAX = 6000;
  var stops = [], exits = [], lastWheel = 0, latchedAt = 0, latchDir = 0, hard = false, lastAbs = 0, minAbs = 0;
  var readStops = function () {
    var out = [], y = window.scrollY; exits = [];
    Array.prototype.forEach.call(document.querySelectorAll('[data-stepper] .step-marker'), function (m) {
      if (!m.getClientRects().length) return;
      var t = Math.round(m.getBoundingClientRect().top + y) + 2;   /* 2 px dans l'étape : jamais pile sur la frontière entre deux étapes */
      out.push(t);
      /* entrée et sortie de scène : arrêts « durs » */
      if (m.classList.contains('step-exit') || m === m.parentNode.querySelector('.step-marker')) exits.push(t);
    });
    return out.sort(function (a, b) { return a - b; });
  };
  /* première borne strictement franchie entre a et b, dans le sens du geste
     (1,5 px de marge : celle où l'on est posé ne compte pas, mais une borne
     à 2 px devant compte, sinon un geste pouvait la sauter) */
  var crossed = function (a, b) {
    var i;
    if (b > a) { for (i = 0; i < stops.length; i++) if (stops[i] > a + 1.5 && stops[i] <= b) return stops[i]; }
    else { for (i = stops.length - 1; i >= 0; i--) if (stops[i] < a - 1.5 && stops[i] >= b) return stops[i]; }
    return null;
  };

  window.addEventListener('wheel', function (e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || locked()) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    var dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1);
    if (!dy || innerScroller(e.target, dy)) return;
    e.preventDefault();
    var now = performance.now(), newGesture = now - lastWheel >= GAP, abs = Math.abs(dy);
    lastWheel = now;
    /* même flux d'événements, mais ça ré-accélère nettement après avoir ralenti : nouveau geste */
    if (!newGesture && latchedAt && minAbs > 0 && abs > minAbs * 2.5 + 6 && abs > lastAbs * 1.6) newGesture = true;
    /* l'inertie d'un pavé ralentit sans cesse ; une molette qu'on tourne garde son allure */
    /* un pavé envoie des valeurs entières : en fin d'inertie la même petite valeur se répète.
       Sous 40 px, ne pas ré-accélérer compte donc comme de l'inertie ; une molette (crans de 50 px et plus) non. */
    var coasting = abs < lastAbs * 0.98 || (abs <= lastAbs && abs < 40);
    lastAbs = abs; minAbs = latchedAt ? (minAbs ? Math.min(minAbs, abs) : abs) : 0;
    stops = readStops();   /* à chaque fois : des images qui finissent de charger décalent les étapes */
    if (latchedAt) {
      /* en sortie de scène, seule une nouvelle impulsion repart : l'inertie du geste s'éteint ici.
         Repartir dans l'autre sens libère tout de suite. */
      var held = now - latchedAt;
      /* l'inertie d'un pavé peut durer 2 à 3 s : tant qu'elle ralentit, elle ne relâche jamais
         l'arrêt (ABS_MAX seulement, au cas où) */
      if (newGesture || (dy > 0 ? 1 : -1) !== latchDir || held >= ABS_MAX || (!coasting && held >= (hard ? HARD_MAX : HOLD))) latchedAt = 0;
      else return;                                   /* même geste : on reste sur l'étape */
    }
    if (!raf) { current = window.scrollY; target = current; prev = 0; }
    dy = Math.max(-MAX_STEP, Math.min(MAX_STEP, dy));
    var next = clamp(target + dy), stopAt = crossed(target, next);
    if (stopAt !== null) { target = stopAt; latchedAt = now; latchDir = dy > 0 ? 1 : -1; hard = exits.indexOf(stopAt) > -1; minAbs = 0; }
    else target = next;
    if (instant) {                                   /* mouvement réduit : pas de glisse */
      root.style.scrollBehavior = 'auto';
      window.scrollTo(0, target); current = target = window.scrollY;
      root.style.scrollBehavior = '';
      return;
    }
    if (!raf) {
      root.style.scrollBehavior = 'auto';   /* sinon le « smooth » du CSS ralentirait chaque image */
      raf = requestAnimationFrame(loop);
    }
  }, { passive: false });

  /* un clic (lien d'ancre, bouton « haut de page », rail des années) prend la main :
     on s'arrête avant, pour que son propre défilement doux ne soit pas coupé */
  window.addEventListener('click', function () { if (raf) { target = current = window.scrollY; stop(); } }, true);
  window.addEventListener('hashchange', function () { if (raf) { target = current = window.scrollY; stop(); } });

  /* la page change de hauteur (images, sections) : la cible reste dans les bornes */
  window.addEventListener('resize', function () { target = clamp(target); });
  /* l'onglet passe en arrière-plan : on s'arrête net, sans à-coup au retour */
  document.addEventListener('visibilitychange', function () { if (document.hidden && raf) { target = current = window.scrollY; stop(); } });
})();
