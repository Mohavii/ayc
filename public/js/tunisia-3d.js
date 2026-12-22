/* Association YOUTH CLUBs | Carte 3D de la Tunisie
   Gouvernorats extrudés (three.js), rotation à la souris, survol qui soulève une région,
   clic qui zoome dans le gouvernorat. Rendu à la demande : rien ne tourne quand tout est immobile.
   Si WebGL est indisponible, site.js garde la carte 2D (SVG). */
(function () {
  'use strict';
  var W = 600, H = 1187.5, CX = W / 2, CZ = H / 2;
  var BASE_H = 24, HOVER_H = 40, SELECT_H = 78, DIM_H = 8;

  function supported() {
    if (!window.THREE) return false;
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (e) { return false; }
  }

  function pointInRing(x, y, ring) {
    var inside = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }

  function mount(opts) {
    var THREE = window.THREE;
    var box = opts.box, geo = opts.geo, pins = opts.pins || [];
    var reduce = !!opts.reducedMotion;

    /* ---------- rendu ---------- */
    var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));  /* au-delà, coût GPU x1,8 pour un gain invisible */
    var canvas = renderer.domElement;
    canvas.className = 'tmap__canvas';
    canvas.setAttribute('aria-hidden', 'true');
    box.insertBefore(canvas, box.firstChild);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(28, 1, 20, 8000);
    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    var sun = new THREE.DirectionalLight(0xffffff, 0.7);
    sun.position.set(-380, 620, 460);
    scene.add(sun);

    /* ---------- palette suivant le thème ---------- */
    var P = {};
    function readPalette() {
      var cs = getComputedStyle(document.documentElement);
      var g = function (n, f) { return (cs.getPropertyValue(n) || '').trim() || f; };
      P.soft = new THREE.Color(g('--accent-soft', '#DCE8F7'));
      P.accent = new THREE.Color(g('--accent', '#005D8C'));
      P.ink = new THREE.Color(g('--ink', '#1B1C47'));
      P.bg = new THREE.Color(g('--bg', '#F6F8FC'));
      P.deep = new THREE.Color('#1B1C47');
    }
    readPalette();
    function mix(a, b, t) { return a.clone().lerp(b, t); }

    /* ---------- régions ---------- */
    var regions = geo.map(function (r, i) {
      var shapes = r.p.map(function (poly) {
        var s = new THREE.Shape(poly.o.map(function (p) { return new THREE.Vector2(p[0] - CX, CZ - p[1]); }));
        poly.h.forEach(function (h) { s.holes.push(new THREE.Path(h.map(function (p) { return new THREE.Vector2(p[0] - CX, CZ - p[1]); }))); });
        return s;
      });
      var geom = new THREE.ExtrudeGeometry(shapes, { depth: 1, bevelEnabled: false });
      geom.rotateX(-Math.PI / 2);
      var cap = new THREE.MeshBasicMaterial({ color: 0xffffff });
      var side = new THREE.MeshLambertMaterial({ color: 0xffffff });
      var mesh = new THREE.Mesh(geom, [cap, side]);
      mesh.scale.y = BASE_H;
      mesh.userData.index = i;
      /* contours : fines lignes sur le dessus */
      var lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
      r.p.forEach(function (poly) {
        [poly.o].concat(poly.h).forEach(function (ring) {
          var pts = ring.map(function (p) { return new THREE.Vector3(p[0] - CX, 1.002, p[1] - CZ); });
          var loop = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), lineMat);
          mesh.add(loop);
        });
      });
      scene.add(mesh);
      var minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
      r.p.forEach(function (poly) { poly.o.forEach(function (p) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); }); });
      return { name: r.n, polys: r.p, mesh: mesh, cap: cap, side: side, lineMat: lineMat, h: BASE_H, hT: BASE_H,
               col: new THREE.Color(), colT: new THREE.Color(), colDirty: true, bbox: [minx, miny, maxx, maxy], active: false };
    });
    var meshes = regions.map(function (r) { return r.mesh; });

    /* ombre portée douce sous la carte */
    var sc = document.createElement('canvas'); sc.width = sc.height = 256;
    var sx = sc.getContext('2d'), grad = sx.createRadialGradient(128, 128, 10, 128, 128, 128);
    grad.addColorStop(0, 'rgba(39,40,99,.32)'); grad.addColorStop(0.7, 'rgba(39,40,99,.06)'); grad.addColorStop(1, 'rgba(39,40,99,0)');
    sx.fillStyle = grad; sx.fillRect(0, 0, 256, 256);
    var shadow = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.2, H * 1.0), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.set(12, -2, 18);
    /* ombre retirée : elle devenait une tache grise une fois zoomé */

    function regionOfPoint(x, y) {
      for (var i = 0; i < regions.length; i++) {
        for (var k = 0; k < regions[i].polys.length; k++) if (pointInRing(x, y, regions[i].polys[k].o)) return regions[i].name;
      }
      return null;
    }
    function indexOf(name) { for (var i = 0; i < regions.length; i++) if (regions[i].name === name) return i; return -1; }

    /* ---------- état ---------- */
    var selected = -1, hover = -1;
    var BASE_YAW = -0.18, BASE_ELEV = 1.15;
    var cur = { tx: 0, tz: 0, yaw: BASE_YAW, elev: BASE_ELEV, dist: 2400 };
    var tgt = { tx: 0, tz: 0, yaw: BASE_YAW, elev: BASE_ELEV, dist: 2400 };
    var vw = 1, vh = 1;

    function overviewDist() {
      var a = vw / vh, t = Math.tan(camera.fov * Math.PI / 360);
      var ev = (H * Math.sin(tgt.elev) + 80) / (2 * t), eh = (W * 1.12 + H * Math.abs(Math.sin(tgt.yaw)) * 0.4) / (2 * t * a);
      return Math.max(ev, eh) * (opts.story ? 1.04 : 0.9);  /* récit : un peu plus de recul pour garder Bizerte dans le cadre */
    }
    function regionDist(r) {
      var a = vw / vh, t = Math.tan(camera.fov * Math.PI / 360);
      var bw = r.bbox[2] - r.bbox[0], bh = r.bbox[3] - r.bbox[1];
      var ev = (bh * Math.sin(tgt.elev) + 90) / (2 * t), eh = (bw * 1.2 + 40) / (2 * t * a);
      return Math.max(Math.max(ev, eh) * 1.5, 380);
    }
    function aim() {
      if (selected < 0) {
        tgt.tx = 0; tgt.tz = 0; tgt.dist = overviewDist();
      } else {
        var r = regions[selected];
        tgt.tx = (r.bbox[0] + r.bbox[2]) / 2 - CX; tgt.tz = (r.bbox[1] + r.bbox[3]) / 2 - CZ; tgt.dist = regionDist(r);
      }
    }
    function targets() {
      regions.forEach(function (r, i) {
        var isSel = i === selected, isHover = i === hover && selected < 0 || (i === hover && !isSel);
        var base = r.active ? mix(P.soft, P.accent, 0.55) : mix(P.soft, P.accent, 0.14);
        var c = base;
        if (selected >= 0 && !isSel) c = mix(P.soft, P.bg, 0.5);
        if (isSel) c = P.accent.clone();
        else if (isHover) c = mix(base, P.accent, 0.55);
        r.colT.copy(c);
        r.hT = isSel ? SELECT_H : (selected >= 0 ? DIM_H : (isHover ? HOVER_H : BASE_H));
        r.lineMat.color.copy(P.bg);
      });
    }

    /* ---------- boucle à la demande ---------- */
    var running = false, last = 0, interacting = false;
    function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); } }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) wake(); });
    var lastDraw = 0, IDLE_MS = 48, needDraw = true;  /* needDraw : une image due (redimensionnement, thème) */
    function approach(a, b, k) { return Math.abs(b - a) < 0.0005 * Math.max(1, Math.abs(b)) ? b : a + (b - a) * k; }
    function tick(now) {
      /* onglet caché : on s'arrête ; wake() relance au retour */
      if (document.hidden) { running = false; return; }
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      var k = reduce ? 1 : 1 - Math.exp(-dt * 5.5), moved = false;
      ['tx', 'tz', 'yaw', 'elev', 'dist'].forEach(function (n) { var v = approach(cur[n], tgt[n], k); if (v !== cur[n]) { cur[n] = v; moved = true; } });
      regions.forEach(function (r) {
        var h = approach(r.h, r.hT, k); if (h !== r.h) { r.h = h; r.mesh.scale.y = h; moved = true; }
        /* couleurs : recalculées seulement quand elles changent (plus d'objets créés à chaque image) */
        if (r.colDirty || Math.abs(r.col.r - r.colT.r) + Math.abs(r.col.g - r.colT.g) + Math.abs(r.col.b - r.colT.b) > 0.002) {
          r.col.lerp(r.colT, k); moved = true; r.colDirty = false;
          r.cap.color.copy(r.col); r.side.color.copy(r.col).lerp(P.deep, 0.5);
        }
      });
      if (story && story.update(now, k, reduce)) moved = true;
      /* rien ne bouge sauf les pulsations d'attente : environ 20 images par seconde suffisent */
      if (moved || interacting || needDraw || now - lastDraw >= IDLE_MS) { needDraw = false; lastDraw = now; render(); }
      if (moved || interacting || (story && story.alive())) requestAnimationFrame(tick); else running = false;
    }
    function render() {
      var ce = Math.cos(cur.elev), se = Math.sin(cur.elev);
      camera.position.set(cur.tx + cur.dist * ce * Math.sin(cur.yaw), cur.dist * se, cur.tz + cur.dist * ce * Math.cos(cur.yaw));
      camera.lookAt(cur.tx, 0, cur.tz);
      camera.updateMatrixWorld();
      renderer.render(scene, camera);
      placePins();
    }

    /* ---------- pastilles (vrais boutons HTML projetés sur la carte) ---------- */
    pins.forEach(function (p) { p.region = regionOfPoint(p.x, p.y); p.ri = indexOf(p.region); });
    var v3 = new THREE.Vector3();
    function placePins() {
      var pts = pins.map(function (p) {
        var h = p.ri >= 0 ? regions[p.ri].h : 0;
        v3.set(p.x - CX, h + 1, p.y - CZ).project(camera);
        return { sx: (v3.x + 1) / 2 * vw, sy: (1 - v3.y) / 2 * vh, ox: 0 };
      });
      for (var it = 0; it < 40; it++) {
        for (var a = 0; a < pts.length; a++) for (var b = a + 1; b < pts.length; b++) {
          var dx = (pts[b].sx + pts[b].ox) - (pts[a].sx + pts[a].ox), dy = pts[b].sy - pts[a].sy;
          if (Math.abs(dx) < 34 && Math.abs(dy) < 40) { var s = dx >= 0 ? 1 : -1; pts[a].ox -= s * 1.2; pts[b].ox += s * 1.2; }
        }
      }
      pins.forEach(function (p, i) {
        var q = pts[i];
        p.el.style.left = (q.sx + q.ox).toFixed(1) + 'px';
        p.el.style.top = q.sy.toFixed(1) + 'px';
        var dim = selected >= 0 && p.ri !== selected;
        p.el.classList.toggle('is-dim', dim);
      });
    }


    /* ---------- mode récit (page d'accueil) : balises, liaisons, caméra pilotée par le défilement ---------- */
    var story = null;
    if (opts.story) {
      var pts = opts.points;                      /* [{x, y, hub, from}] en coordonnées carte */
      var group = new THREE.Group(); scene.add(group);
      var hub = pts.filter(function (p) { return p.hub; })[0] || pts[0];
      var beaconMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      var headMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      var ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
      var arcMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
      var items = pts.map(function (p, i) {
        var h = p.hub ? 150 : 96;
        var stem = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 1, 12).translate(0, 0.5, 0), beaconMat);
        var head = new THREE.Mesh(new THREE.SphereGeometry(p.hub ? 12 : 7.5, 16, 16), headMat);
        var ring = new THREE.Mesh(new THREE.RingGeometry(6, 8, 36).rotateX(-Math.PI / 2), ringMat.clone());
        var wx = p.x - CX, wz = p.y - CZ, y0 = BASE_H + 1;
        stem.position.set(wx, y0, wz); ring.position.set(wx, y0 + 0.5, wz); head.position.set(wx, y0, wz);
        stem.scale.y = 0.001; head.visible = false; ring.visible = false;
        group.add(stem, head, ring);
        var arc = null;
        if (!p.hub) {
          var d = Math.hypot(p.x - hub.x, p.y - hub.y);
          var curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(wx, y0 + h * 0.8, wz), new THREE.Vector3((wx + hub.x - CX) / 2, y0 + h + d * 0.28, (wz + hub.y - CZ) / 2), new THREE.Vector3(hub.x - CX, y0 + 150 * 0.8, hub.y - CZ));
          var g = new THREE.TubeGeometry(curve, 28, 1.6, 6, false);
          arc = new THREE.Mesh(g, arcMat); arc.userData.total = g.index.count; g.setDrawRange(0, 0); group.add(arc);
        }
        return { p: p, h: h, stem: stem, head: head, ring: ring, arc: arc, t: 0, tT: 0, at: 0, a: 0, aT: 0, aAt: 0, i: i };
      });
      var step = -1;
      var colors = function () {
        var c = P.accent.clone(); beaconMat.color.copy(c); arcMat.color.copy(c);
        headMat.color.copy(mix(P.accent, new THREE.Color(0xffffff), 0.55));
        items.forEach(function (it) { it.ring.material.color.copy(c); });
      };
      colors();
      var bboxOf = function (list) {
        var minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
        list.forEach(function (p) { minx = Math.min(minx, p.x); maxx = Math.max(maxx, p.x); miny = Math.min(miny, p.y); maxy = Math.max(maxy, p.y); });
        return [minx, miny, maxx, maxy];
      };
      story = {
        go: function (s) {
          if (s === step) return; step = s;
          var now = performance.now();
          items.forEach(function (it) {
            var show = it.p.from <= s;
            it.tT = show ? 1 : 0; it.at = now + (show ? (it.p.hub ? 0 : it.i * 70) : 0);
            it.aT = (show && s >= 2) ? 1 : 0; it.aAt = now + it.i * 55;
          });
          var shown = pts.filter(function (p) { return p.from <= s; });
          regions.forEach(function (r) { r.active = shown.some(function (p) { return regionOfPoint(p.x, p.y) === r.name; }); });
          targets();
          if (s === 0) { tgt.tx = hub.x - CX; tgt.tz = hub.y - CZ; tgt.dist = 760; tgt.elev = 0.95; tgt.yaw = -0.4; }
          else if (s === 1 || s === 2) {
            var bb = bboxOf(pts); var fake = { bbox: [bb[0] - 40, bb[1] - 40, bb[2] + 40, bb[3] + 40] };
            tgt.elev = s === 1 ? 0.92 : 1.02; tgt.yaw = s === 1 ? -0.5 : -0.12;
            tgt.tx = (bb[0] + bb[2]) / 2 - CX; tgt.tz = (bb[1] + bb[3]) / 2 - CZ; tgt.dist = regionDist(fake) * 1.32;
          } else { tgt.elev = BASE_ELEV; tgt.yaw = BASE_YAW; tgt.tx = 0; tgt.tz = 0; tgt.dist = overviewDist(); }
          wake();
        },
        update: function (now, k, reduceM) {
          var busy = false;
          items.forEach(function (it) {
            if (now >= it.at && it.t !== it.tT) { it.t = approach(it.t, it.tT, reduceM ? 1 : Math.min(1, k * 0.9)); busy = true; }
            if (now >= it.aAt && it.a !== it.aT) { it.a = approach(it.a, it.aT, reduceM ? 1 : Math.min(1, k * 0.5)); busy = true; if (it.arc) it.arc.geometry.setDrawRange(0, Math.floor(it.arc.userData.total * it.a / 3) * 3); }
            var e = it.t * it.t * (3 - 2 * it.t);
            it.stem.scale.y = Math.max(0.001, it.h * e);
            it.head.position.y = BASE_H + 1 + it.h * e; it.head.visible = it.t > 0.02; it.head.scale.setScalar(Math.max(0.01, e));
            it.ring.visible = it.t > 0.02;
            if (!reduceM && it.ring.visible) { var ph = ((now / 1600) + it.i * 0.13) % 1; it.ring.scale.setScalar(1 + ph * 2.6); it.ring.material.opacity = (1 - ph) * 0.4 * e; }
            else if (it.ring.visible) { it.ring.scale.setScalar(2); it.ring.material.opacity = 0.35; }
          });
          return busy;
        },
        colors: colors
      };
      var inView = true;
      if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { inView = es[0].isIntersecting; if (inView) wake(); }, { threshold: 0 }).observe(box);
      story.alive = function () { return inView && !reduce; };
    }

    /* ---------- interaction ---------- */
    var ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    function pick(ev) {
      var r = canvas.getBoundingClientRect();
      ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      scene.updateMatrixWorld();
      var hit = ray.intersectObjects(meshes, false)[0];
      return hit ? hit.object.userData.index : -1;
    }
    var drag = null, hoverRaf = 0;
    function bindInteraction() {
    canvas.addEventListener('pointerdown', function (e) {
      drag = { x: e.clientX, y: e.clientY, moved: false, type: e.pointerType };
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      interacting = true; wake();
    });
    canvas.addEventListener('pointermove', function (e) {
      if (drag) {
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 5) drag.moved = true;
        if (drag.moved) {
          tgt.yaw = Math.max(-0.9, Math.min(0.9, tgt.yaw + dx * 0.006));
          if (drag.type !== 'touch') tgt.elev = Math.max(0.42, Math.min(1.35, tgt.elev + dy * 0.005));
          if (selected < 0) tgt.dist = overviewDist();
          drag.x = e.clientX; drag.y = e.clientY; canvas.style.cursor = 'grabbing';
        }
        return;
      }
      if (e.pointerType === 'touch' || hoverRaf) return;
      hoverRaf = requestAnimationFrame(function () {
        hoverRaf = 0;
        var i = pick(e);
        if (i !== hover) { hover = i; canvas.style.cursor = i >= 0 ? 'pointer' : 'grab'; targets(); wake(); if (opts.onHover) opts.onHover(i >= 0 ? regions[i].name : null); }
      });
    });
    function end(e) {
      if (!drag) return;
      var wasClick = !drag.moved; drag = null; interacting = false; canvas.style.cursor = 'grab';
      if (wasClick) {
        var i = pick(e);
        focusRegion(i >= 0 ? regions[i].name : null, false);
      }
      wake();
    }
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', function () { drag = null; interacting = false; });
    canvas.addEventListener('pointerleave', function () { if (!drag && hover >= 0) { hover = -1; targets(); wake(); if (opts.onHover) opts.onHover(null); } });
    canvas.style.cursor = 'grab';
    }
    if (!opts.story) bindInteraction();

    function focusRegion(name, silent) {
      var i = name ? indexOf(name) : -1;
      if (i === selected && i >= 0 && !silent) i = -1;   /* un second clic referme */
      selected = i;
      if (i < 0) { tgt.yaw = BASE_YAW; tgt.elev = BASE_ELEV; } else { tgt.elev = Math.max(tgt.elev, 0.86); tgt.yaw = Math.max(-0.35, Math.min(0.35, tgt.yaw)); }
      aim(); targets(); wake();
      if (!silent && opts.onRegion) opts.onRegion(i >= 0 ? regions[i].name : null);
    }

    /* ---------- taille, thème ---------- */
    function resize() {
      vw = Math.max(1, box.clientWidth); vh = Math.max(1, box.clientHeight);
      renderer.setSize(vw, vh, false);
      camera.aspect = vw / vh; camera.updateProjectionMatrix();
      aim();
      if (!running) { cur.dist = tgt.dist; }
      needDraw = true; wake();
    }
    var ro = ('ResizeObserver' in window) ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(box); else window.addEventListener('resize', resize);
    function theme() { readPalette(); if (story) story.colors(); targets(); regions.forEach(function (r) { r.col.copy(r.colT); r.colDirty = true; }); needDraw = true; wake(); }
    new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme);

    resize();
    regions.forEach(function (r) { r.col.copy(P.soft); });
    targets();
    cur.dist = tgt.dist = overviewDist();
    /* entrée : la carte se soulève depuis le sol */
    if (!reduce) regions.forEach(function (r) { r.h = 0.5; r.mesh.scale.y = 0.5; r.cap.color.copy(r.col); });
    wake();

    return {
      focusRegion: focusRegion,
      go: function (s) { if (story) story.go(s); },
      regionOfPoint: regionOfPoint,
      names: regions.map(function (r) { return r.name; }),
      setActive: function (names) { regions.forEach(function (r) { r.active = names.indexOf(r.name) !== -1; }); targets(); wake(); },
      hasClubs: function (name) { var i = indexOf(name); return i >= 0 && regions[i].active; }
    };
  }

  window.AYCMap3D = { supported: supported, mount: mount };
})();
