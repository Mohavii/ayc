/* Stratégie : cinq portes, cinq mondes en 3D (three.js r147, le même fichier que la carte).
   Un seul décor continu : la caméra part de la rue, passe chaque porte et s'arrête devant chaque sous-axe.
   Tout est modelé ici, aucune image ni modèle à télécharger. */
(function () {
  'use strict';
  var COL = ['#ED6930', '#C31F33', '#0D9A39', '#1B496A', '#F7A420'];   /* les cinq axes, charte graphique */
  var CREAM = '#FFF1DC', NAVY = '#272863', BLUE = '#3976BB', INK = '#23263B', WARM = '#FFC95C';
  var D = 46, DW = 5, DH = 8.4;   /* distance entre deux portes, largeur et hauteur d'une porte */

  function supported() {
    try { var c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
  }

  function create(opt) {
    var T = window.THREE;
    T.ColorManagement.legacyMode = false;   /* couleurs lues en sRGB : sans cela tout sort délavé */
    var scene = new T.Scene();
    var renderer = new T.WebGLRenderer({ canvas: opt.canvas, antialias: true, preserveDrawingBuffer: !!opt.still, powerPreference: 'high-performance' });
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = opt.low ? T.PCFShadowMap : T.PCFSoftShadowMap;
    var frames = 0; if (opt.low) renderer.shadowMap.autoUpdate = false;   /* téléphone : ombres refaites une image sur trois */
    var camera = new T.PerspectiveCamera(38, 1, 0.1, 160);
    var V = function (x, y, z) { return new T.Vector3(x, y, z); };
    var seed = 5, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    var R = function (a, b) { return a + rnd() * (b - a); };
    var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
    var span = function (t, a, b) { return clamp((t - a) / (b - a)); };
    var ease = function (t) { return t * t * (3 - 2 * t); };
    var back = function (t) { if (t <= 0) return 0; if (t >= 1) return 1; var c = 1.4, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };

    /* ---------- lumière ---------- */
    var sun = new T.DirectionalLight('#FFE6C4', 1.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(opt.low ? 1024 : 2048, opt.low ? 1024 : 2048);
    sun.shadow.radius = 5; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
    var sc = sun.shadow.camera; sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -22; sc.near = 1; sc.far = 90;
    scene.add(sun, sun.target);
    scene.add(new T.HemisphereLight('#DDE9FF', '#E2A070', 0.34));
    (function () {   /* reflets doux : un studio très simple */
      var s = new T.Scene(), g = new T.SphereGeometry(10, 32, 16);
      s.add(new T.Mesh(g, new T.MeshBasicMaterial({ color: '#8F8A86', side: T.BackSide })));
      var p = function (x, y, z, w, h, k) { var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k, k, k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
      p(0, 8, 0, 9, 9, 2.2); p(-8, 3, 4, 5, 8, 1.8); p(8, 2, 2, 3, 7, 1.1);
      var gen = new T.PMREMGenerator(renderer); scene.environment = gen.fromScene(s, 0.035).texture; gen.dispose();
    })();

    /* ---------- matières et formes ---------- */
    var mats = {};
    var mat = function (c, rough, metal, extra) {
      var k = c + '|' + (rough === undefined ? 0.62 : rough) + '|' + (metal || 0) + (extra ? JSON.stringify(extra) : '');
      if (!mats[k]) { var o = { color: c, roughness: rough === undefined ? 0.62 : rough, metalness: metal || 0, envMapIntensity: 0.55 }; for (var x in extra) o[x] = extra[x]; mats[k] = new T.MeshStandardMaterial(o); }
      return mats[k];
    };
    var glow = function (c) { var k = 'g' + c; return mats[k] || (mats[k] = new T.MeshBasicMaterial({ color: c })); };
    var metal = function () { return mat(INK, 0.32, 0.75); };
    var mesh = function (g, m, x, y, z, parent, noCast) {
      var o = new T.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = !noCast && m.type !== 'MeshBasicMaterial'; o.receiveShadow = true; if (parent) parent.add(o); return o;
    };
    var group = function (x, y, z, parent) { var g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); if (parent) parent.add(g); return g; };
    var ext = function (s, d, b, seg) { b = b === undefined ? 0.06 : b; var g = new T.ExtrudeGeometry(s, { depth: Math.max(0.001, d - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 3, curveSegments: seg || 20 }); g.translate(0, 0, -d / 2 + b); return g; };
    var rect = function (w, h, r) { var s = new T.Shape(), x = -w / 2, y = -h / 2; r = r || 0.001; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, 1.5 * Math.PI); return s; };
    var rbox = function (w, h, d, r) { r = Math.min(r === undefined ? 0.12 : r, w / 2.1, h / 2.1, d / 2.1); return ext(rect(w, h, r), d, r, 5); };
    var archS = function (w, h, C) { var s = new (C || T.Shape)(), r = w / 2; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-r, 0); return s; };
    var arch = function (w, h, d, b) { return ext(archS(w, h), d, b === undefined ? 0.04 : b, 24); };
    var lathe = function (pts, seg, soft) { var v = pts.map(function (p) { return new T.Vector2(p[0], p[1]); }); if (soft) v = new T.SplineCurve(v).getPoints(soft).map(function (p) { p.x = Math.max(0, p.x); return p; }); return new T.LatheGeometry(v, seg || 40); };
    var ball = function (r, a, b) { return new T.SphereGeometry(r, a || 36, b || 24); };
    var cyl = function (a, b, h, s) { return new T.CylinderGeometry(a, b, h, s || 28); };
    var tube = function (pts, r, s) { return new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(function (p) { return V(p[0], p[1], p[2]); })), s || 40, r, 12); };
    var merge = function (list) {
      var n = 0, a = list.map(function (g) { g = g.index ? g.toNonIndexed() : g; n += g.attributes.position.count; return g; });
      var p = new Float32Array(n * 3), q = new Float32Array(n * 3), o = 0;
      a.forEach(function (g) { p.set(g.attributes.position.array, o); q.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; });
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(q, 3)); return g;
    };
    var many = function (g, m, list, parent, cols) {   /* list : [x,y,z, échelle ou [sx,sy,sz], rx,ry,rz] */
      var o = new T.InstancedMesh(g, m, list.length), d = new T.Object3D(), c = new T.Color();
      list.forEach(function (p, i) { var s = p[3] === undefined ? 1 : p[3]; d.position.set(p[0], p[1], p[2]); if (s.length) d.scale.set(s[0], s[1], s[2]); else d.scale.setScalar(s); d.rotation.set(p[4] || 0, p[5] || 0, p[6] || 0); d.updateMatrix(); o.setMatrixAt(i, d.matrix); if (cols) o.setColorAt(i, c.set(cols[i % cols.length])); });
      o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (parent) parent.add(o); return o;
    };
    var canvasTex = function (w, h, fn) { var c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
    var mix = function (a, b, t) { return '#' + new T.Color(a).lerp(new T.Color(b), t).getHexString(); };

    /* ---------- la porte cloutée du logo ---------- */
    var makeDoor = function (color, parent) {
      var g = group(0, 0, 0, parent), W = DW, H = DH, r = W / 2, j = 0.62, A = [], B = [], i;
      var n = 17, wedge = function (a0, a1) { var s = new T.Shape(); s.absarc(0, 0, r + j, a0, a1, false); s.absarc(0, 0, r + 0.02, a1, a0, true); return ext(s, 1.3, 0.05, 6).translate(0, H - r, 0); };
      for (i = 0; i < n; i++) (i % 2 ? B : A).push(wedge(Math.PI * i / n, Math.PI * (i + 1) / n));
      var nb = 8, bh = (H - r) / nb;
      for (i = 0; i < nb; i++) [-1, 1].forEach(function (s) { ((nb - i) % 2 ? B : A).push(rbox(j, bh, 1.3, 0.05).translate(s * (r + j / 2 + 0.01), bh * (i + 0.5), 0)); });
      mesh(merge(A), mat(color, 0.5), 0, 0, 0, g); mesh(merge(B), mat(CREAM, 0.6), 0, 0, 0, g);
      mesh(rbox(W + 2.4, 0.24, 2.2, 0.08), mat(CREAM), 0, 0.06, 0.2, g);
      var dark = mat(mix(color, '#140A20', 0.32), 0.55), leaves = [];
      [-1, 1].forEach(function (sd) {
        var L = group(sd * r, 0, 0, g), s = new T.Shape();
        s.moveTo(0, 0.14); s.lineTo(-sd * (r - 0.02), 0.14); s.lineTo(-sd * (r - 0.02), H - 0.02);
        s.absarc(-sd * r, H - r, r - 0.02, Math.PI / 2, sd > 0 ? 0 : Math.PI, sd > 0); s.lineTo(0, 0.14);
        mesh(ext(s, 0.3, 0.04, 24), mat(color, 0.46), 0, 0, 0, L);
        var gv = [], k; for (k = 1; k < 5; k++) { var px = k * r / 5, ph = H - r + Math.sqrt(Math.max(0, r * r - Math.pow(r - px, 2))) - 0.25; gv.push(new T.BoxGeometry(0.045, ph, 0.02).translate(-sd * px, ph / 2 + 0.16, 0.152)); }
        mesh(merge(gv), dark, 0, 0, 0, L, true);
        var st = [], S = function (x, y, q) { if (x > 0.12 && x < r - 0.1) st.push([-sd * x, y, 0.16, q || 1]); };
        [0.55, 0.85, 3.55, 3.85].forEach(function (y) { for (var x = 0.25; x < r; x += 0.25) S(x, y); });
        var cx = r * 0.54, cy = 5.15, u; for (k = 0; k <= 12; k++) { u = Math.PI * k / 12; S(cx + 0.82 * Math.cos(u), cy + 0.82 * Math.sin(u)); }
        for (k = 1; k < 5; k++) { S(cx - 0.82, cy - k * 0.22); S(cx + 0.82, cy - k * 0.22); }
        for (k = 0; k < 8; k++) { u = Math.PI * k / 4; var q = k % 2 ? 0.3 : 0.4; S(cx + q * Math.cos(u), cy + q * Math.sin(u)); } S(cx, cy, 1.9);
        for (var a = -3; a <= 3; a++) for (var b = -3; b <= 3; b++) if (Math.abs(a) + Math.abs(b) <= 3 && (a + b) % 2) S(cx + a * 0.21, 2.2 + b * 0.3);
        many(ball(0.062, 12, 8), metal(), st, L);
        mesh(ball(0.15), metal(), -sd * (r - 0.34), 3.12, 0.2, L);
        mesh(new T.TorusGeometry(0.27, 0.055, 12, 32), metal(), -sd * (r - 0.34), 2.84, 0.27, L);
        leaves.push(L);
      });
      return { g: g, open: function (a) { leaves[0].rotation.y = a * 1.78; leaves[1].rotation.y = -a * 1.78; } };
    };

    /* ---------- décor commun ---------- */
    var skyTex = function (stops) { return canvasTex(8, 512, function (x, w, h) { var g = x.createLinearGradient(0, h, 0, 0); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); x.fillStyle = g; x.fillRect(0, 0, w, h); }); };
    var wall = function (parent, z, stops, hole) {
      var W = 420, H = 76, s = new T.Shape(); s.moveTo(-W / 2, -1); s.lineTo(W / 2, -1); s.lineTo(W / 2, H); s.lineTo(-W / 2, H); s.lineTo(-W / 2, -1);
      if (hole) s.holes.push(archS(DW + 0.7, DH + 0.35, T.Path));
      var g = new T.ShapeGeometry(s, 32), t = skyTex(stops); t.repeat.set(1 / W, 1 / 34); t.wrapS = T.RepeatWrapping;
      return mesh(g, new T.MeshBasicMaterial({ map: t, side: T.DoubleSide }), 0, 0, z, parent);
    };
    var floor = function (parent, c, z, d) { var m = mesh(new T.PlaneGeometry(420, d), mat(c, 0.9), 0, 0, z, parent, true); m.rotation.x = -Math.PI / 2; return m; };
    var hill = function (parent, x, z, w, h, c) { var m = mesh(ball(1, 48, 24), mat(c, 0.85), x, -0.2, z, parent, true); m.scale.set(w, h, w * 0.45); return m; };
    var cloudG = null, cloud = function (parent, x, y, z, s, c) {
      cloudG = cloudG || merge([[0, 0, 0, 1.25], [1.35, -0.2, 0.1, 0.95], [-1.4, -0.25, 0, 0.9], [0.65, 0.55, -0.1, 0.95], [-0.7, 0.4, 0.15, 0.85], [2.3, -0.45, 0, 0.55], [-2.25, -0.45, 0, 0.55]].map(function (b) { return ball(b[3], 28, 18).scale(1, 0.86, 0.9).translate(b[0], b[1], b[2]); }));
      var m = mesh(cloudG, mat(c || '#FFFFFF', 0.95), x, y, z, parent); m.scale.setScalar(s); return m;
    };
    var cypG = null, cypress = function (parent, x, z, h, c) {
      cypG = cypG || lathe([[0, 0.1], [0.1, 0.1], [0.155, 0.2], [0.165, 0.32], [0.14, 0.5], [0.095, 0.72], [0.04, 0.92], [0, 1]], 28);
      var g = group(x, 0, z, parent), m = mesh(cypG, mat(c || '#2E6B45', 0.8), 0, 0, 0, g); m.scale.setScalar(h);
      mesh(cyl(0.025 * h, 0.03 * h, 0.14 * h), mat('#6B3F26'), 0, 0.07 * h, 0, g); return g;
    };
    var pot = function (parent, x, z, s, c, leaf) {
      var g = group(x, 0, z, parent); g.scale.setScalar(s);
      mesh(lathe([[0, 0], [0.42, 0], [0.62, 0.75], [0.7, 0.78], [0.7, 0.95], [0.58, 0.95], [0.55, 0.8], [0, 0.8]]), mat(c || '#C9663A', 0.75), 0, 0, 0, g);
      var l = []; for (var i = 0; i < 26; i++) { var a = R(0, 6.28), q = R(0.1, 0.62); l.push([Math.cos(a) * q, R(1.05, 1.9) - q * 0.5, Math.sin(a) * q, R(0.2, 0.34)]); }
      many(ball(1, 14, 10), mat('#FFFFFF', 0.8), l, g, leaf || ['#2E7D4F', '#3B9560', '#256B42']); return g;
    };

    /* chaque monde : { g, parts, tick(t), beat(k) , focus:[[pos caméra, point regardé], …] } */
    var worlds = [];
    var world = function (i, sky, ground, hasNext) {
      var g = group(0, 0, -i * D, scene), w = { g: g, parts: [], ticks: [], focus: [], beats: [] };
      floor(g, ground, -D / 2, D); wall(g, -D, sky, hasNext);
      w.pop = function (o, at) { w.parts.push({ o: o, at: at || 0, s: o.scale.clone() }); return o; };
      worlds[i] = w; return w;
    };
    var cy = function (t, n, ph) { return Math.sin((t * n / 6 + (ph || 0)) * Math.PI * 2); };   /* tout boucle en 6 s */

    /* ===== 1. Scolarité : l'école, au matin ===== */
    (function () {
      var w = world(0, [[0, '#F7B27A'], [0.12, '#FBC38A'], [0.45, '#F08C50'], [1, '#D9572A']], '#EE9A62', true), g = w.g;
      hill(g, 33, -42, 25, 7, '#E27B45'); hill(g, -34, -42, 24, 6, '#E27B45'); hill(g, 48, -36, 20, 5, '#D96A36');
      var s = mesh(ball(7, 48, 32), glow('#FFD98A'), 11, 11, -44, g); s.scale.z = 0.12; w.sunBall = s;
      var c1 = cloud(g, -15, 13, -38, 1.5, '#FFE9D2'), c2 = cloud(g, 24, 15, -38, 1.7, '#FFE9D2'), c3 = cloud(g, 0, 17, -40, 1, '#FFE9D2');
      w.ticks.push(function (t) { c1.position.x = -15 + cy(t, 1); c2.position.x = 24 - cy(t, 1, 0.2); c3.position.x = cy(t, 1, 0.5) * 0.8; });
      var e = group(7.5, 0, -23, g);
      w.pop(mesh(rbox(13, 4.8, 6, 0.22), mat(CREAM), 0, 2.4, 0, e), 0);
      w.pop(mesh(rbox(13.7, 0.5, 6.7, 0.14), mat(BLUE, 0.45), 0, 4.95, 0, e), 0.12);
      var tw = group(0, 5.15, 0, e), ts = rect(4.4, 4, 0.12); ts.holes.push((function () { var p = archS(2.1, 2.9, T.Path); p.curves.forEach(function (c) { ['v1', 'v2'].forEach(function (k) { if (c[k]) c[k].y -= 1.6; }); if (c.aY !== undefined) c.aY -= 1.6; }); return p; })());
      mesh(ext(ts, 3.8, 0.08, 20), mat(CREAM), 0, 2, 0, tw);
      mesh(rbox(5, 0.42, 4.4, 0.12), mat(BLUE, 0.45), 0, 4.15, 0, tw);
      mesh(new T.SphereGeometry(2, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), mat('#3976BB', 0.28), 0, 4.3, 0, tw);
      w.pop(tw, 0.25);
      var bell = group(0, 3.15, 0.3, tw);
      mesh(lathe([[0, 0], [0.2, -0.02], [0.36, -0.2], [0.42, -0.7], [0.56, -1.05], [0.72, -1.22], [0.66, -1.25], [0, -1.1]]), mat('#FFB02E', 0.3, 0.12), 0, 0, 0, bell); mesh(ball(0.16), metal(), 0, -1.28, 0, bell);
      w.ring = 0; w.ticks.push(function (t) { bell.rotation.z = cy(t, 4) * (0.16 + 0.34 * w.ring); });
      var pole = group(0, 6.2, 0, tw); mesh(cyl(0.06, 0.06, 3.6), metal(), 0, 1.6, 0, pole); mesh(ball(0.14), mat(WARM, 0.3, 0.5), 0, 3.45, 0, pole);
      var fg = new T.PlaneGeometry(2.6, 1.7, 20, 8).translate(1.36, 2.4, 0), base = fg.attributes.position.array.slice();
      var ft = canvasTex(520, 340, function (x) { x.fillStyle = '#E11D2E'; x.fillRect(0, 0, 520, 340); x.fillStyle = '#fff'; x.beginPath(); x.arc(260, 170, 85, 0, 7); x.fill(); x.fillStyle = '#E11D2E'; x.beginPath(); x.arc(256, 170, 62, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(272, 170, 50, 0, 7); x.fill(); x.fillStyle = '#E11D2E'; x.beginPath(); for (var i = 0; i < 10; i++) { var a = Math.PI + i * Math.PI / 5, r = i % 2 ? 14 : 36; x.lineTo(280 + r * Math.cos(a), 170 + r * Math.sin(a)); } x.fill(); });
      mesh(fg, new T.MeshStandardMaterial({ map: ft, side: T.DoubleSide, roughness: 0.7 }), 0, 0, 0, pole);
      w.ticks.push(function (t) { var p = fg.attributes.position.array; for (var i = 0; i < p.length; i += 3) { var x = base[i]; p[i + 2] = Math.sin(x * 2.6 - t * Math.PI * 2) * 0.2 * (x / 2.6); p[i + 1] = base[i + 1] + Math.sin(x * 2 - t * Math.PI * 2) * 0.06 * x / 2.6; } fg.attributes.position.needsUpdate = true; fg.computeVertexNormals(); });
      var wins = group(0, 0, 3.02, e); [-5.2, -3.6, 3.6, 5.2].forEach(function (x) { mesh(arch(1.12, 2.1, 0.16), mat(BLUE, 0.45), x, 1.35, 0, wins); mesh(arch(0.82, 1.84, 0.12), glow(WARM), x, 1.47, 0.07, wins); }); w.pop(wins, 0.4);
      var dg = group(0, 0.3, 3.05, e), dr = makeDoor('#3976BB', dg); dg.scale.setScalar(0.42); mesh(arch(DW, DH, 0.2), glow('#FFE2A0'), 0, 0, -0.55, dg); w.pop(dg, 0.45); w.door = dr;
      /* marches et rampe */
      var stp = group(0, 0, 3.1, e); mesh(rbox(4, 0.3, 2.6, 0.06), mat('#FFE3C4'), 0.3, 0.12, 1, stp); mesh(rbox(4, 0.3, 1.7, 0.06), mat('#FFE3C4'), 0.3, 0.32, 0.6, stp);
      var rs = new T.Shape(); rs.moveTo(0, 0); rs.lineTo(5.2, 0); rs.lineTo(0, 0.5); rs.lineTo(0, 0); mesh(ext(rs, 1.8, 0.03), mat('#3976BB', 0.5), 2.3, 0, 0.95, stp);
      [0.05, 1.85].forEach(function (z) { mesh(tube([[2.3, 1.5, z], [4.8, 1.25, z], [7.3, 1, z]], 0.055), mat(CREAM, 0.4), 0, 0, 0, stp); [2.4, 4.8, 7.2].forEach(function (x, i) { mesh(cyl(0.05, 0.05, 1.2), mat(CREAM, 0.4), x, 0.86 - i * 0.24, z, stp); }); }); w.pop(stp, 0.5);
      var path = new T.Shape(); path.moveTo(-1.7, 0); path.bezierCurveTo(-1.6, -5, -5, -8, -9.5, -17); path.lineTo(-5, -17); path.bezierCurveTo(-2.6, -9, 1.9, -6, 2.1, 0); var pm = mesh(new T.ShapeGeometry(path, 30), mat('#FFE3C4', 0.9), 7.6, 0.02, -18.2, g, true); pm.rotation.x = -Math.PI / 2; pm.scale.set(1, 1, 1);
      [[-1.4, -20, 5.4], [-2.7, -22.5, 4.2], [16.2, -20.5, 6], [17.8, -23, 4.6], [-15, -30, 6.4], [-17, -33, 5]].forEach(function (c, i) { var o = w.pop(cypress(g, c[0], c[1], c[2], i % 2 ? '#3B8156' : '#2E6B45'), 0.3 + i * 0.06); w.ticks.push(function (t) { o.rotation.z = cy(t, 1, i * 0.17) * 0.02; }); });
      /* le cartable */
      var bag = group(3.1, 0, -14.2, g); bag.rotation.y = 0.5; mesh(rbox(1.7, 1.9, 0.85, 0.28), mat('#C31F33', 0.55), 0, 0.98, 0, bag); mesh(rbox(1.25, 0.85, 0.3, 0.12), mat('#E0525F', 0.55), 0, 0.66, 0.5, bag); mesh(rbox(1.74, 0.7, 0.9, 0.24), mat('#9E1F30', 0.5), 0, 1.62, 0.04, bag); mesh(rbox(0.26, 0.34, 0.12, 0.05), mat(WARM, 0.3, 0.4), 0, 1.24, 0.52, bag); mesh(new T.TorusGeometry(0.28, 0.065, 10, 24, Math.PI), mat('#9E1F30'), 0, 1.93, 0, bag); w.pop(bag, 0.55);
      w.focus = [[[3.6, 3.4, -9], [7.5, 2.3, -20]], [[4.6, 7.2, -10.5], [7.6, 8.4, -23]], [[15.5, 3.4, -10.5], [9.5, 1.5, -19.5]]];
      w.beats.push(function (k) { dr.open(k[0]); w.ring = k[1]; });
      w.hero = [[0.5, 4.4, -1], [7.2, 5.6, -23]];
    })();

    /* ===== 2. Éducation formelle : la tour de livres ===== */
    (function () {
      var w = world(1, [[0, '#E2636A'], [0.14, '#D84C59'], [0.5, '#B22238'], [1, '#6F1129']], '#D9555F', true), g = w.g;
      var book = function (bw, bh, bd, c, parent) { var b = group(0, 0, 0, parent); mesh(rbox(bw - 0.3, bh - 0.22, bd - 0.24, 0.05), mat('#FFF3E2', 0.85), 0.1, 0, 0, b); mesh(rbox(bw, 0.16, bd, 0.06), mat(c, 0.42), 0, bh / 2 - 0.08, 0, b); mesh(rbox(bw, 0.16, bd, 0.06), mat(c, 0.42), 0, -bh / 2 + 0.08, 0, b); mesh(rbox(0.3, bh, bd, 0.13), mat(c, 0.42), -bw / 2 + 0.12, 0, 0, b);
        var ln = []; for (var i = 1; i < 6; i++) ln.push(new T.BoxGeometry(bw - 0.5, 0.012, 0.01).translate(0.12, -bh / 2 + 0.16 + i * (bh - 0.32) / 6, bd / 2 - 0.115)); mesh(merge(ln), mat('#D9B79A'), 0, 0, 0, b, true); return b; };
      /* ville de livres au fond */
      var cs = ['#A51E34', '#8D1830', '#C23A4B', NAVY, '#94203A'], x = -34; while (x < 40) { var bw = R(1.6, 3), bh = R(5, 12.5); if (x + bw < -4.4 || x > 4.4) { var bz = R(-43, -39), b = mesh(rbox(bw, bh, 3, 0.25), mat(cs[Math.floor(rnd() * 5)], 0.5), x + bw / 2, bh / 2, bz, g); [0.82, 0.76].forEach(function (q) { mesh(rbox(bw - 0.3, 0.16, 0.1, 0.03), mat(WARM, 0.35, 0.3), x + bw / 2, bh * q, bz + 1.5, g, true); }); w.pop(b, R(0, 0.3)); } x += bw + 0.12; }
      var e = group(7.2, 0, -21, g), y = 0;
      var op = group(0, 0, 1.2, e); [-1, 1].forEach(function (s) { var sh = new T.Shape(); sh.moveTo(0, 0); sh.lineTo(0, 0.45); sh.bezierCurveTo(s * 1.6, 1.15, s * 4, 1, s * 6.4, 0.55); sh.lineTo(s * 6.4, 0); mesh(ext(sh, 8, 0.04, 20), mat('#FFF3E2', 0.8), 0, 0.12, 0, op); }); mesh(rbox(13.4, 0.16, 8.5, 0.07), mat('#8D1830', 0.45), 0, 0.08, 0, op); w.pop(op, 0);
      var stack = []; [[6, 1.25, 4.2, NAVY, 0.1], [5.2, 1.05, 3.9, '#F7A420', -0.12], [5.5, 0.95, 3.8, '#E4525F', 0.06], [4.7, 1.1, 3.5, '#2B8F5C', -0.1], [4.9, 0.85, 3.4, '#F6DFC0', 0.14], [4.1, 0.95, 3.1, '#3976BB', -0.05]].forEach(function (b, i) { var o = book(b[0], b[1], b[2], b[3], e); y += b[1] / 2; o.position.set((i % 2 ? 0.2 : -0.15), y + 1.05, 0); o.rotation.y = b[4]; y += b[1] / 2; stack.push(o); w.pop(o, 0.1 + i * 0.08); });
      y += 1.05; w.stackTop = y;
      mesh(arch(0.95, 0.98, 0.1), glow(WARM), 0.2, 1.2, 2.13, e);
      var gl = group(0, y, 0, e); mesh(lathe([[0, 0], [1.1, 0], [1.05, 0.18], [0.3, 0.32], [0.14, 0.7], [0, 0.7]]), mat('#5A0F22', 0.35, 0.3), 0, 0, 0, gl); var arcM = mesh(new T.TorusGeometry(1.85, 0.09, 12, 48, Math.PI * 1.15), mat(WARM, 0.28, 0.6), 0, 2.5, 0, gl); arcM.rotation.z = -Math.PI * 0.72;
      var ge = mesh(ball(1.62, 48, 32), new T.MeshStandardMaterial({ roughness: 0.32, envMapIntensity: 0.6, map: canvasTex(1024, 512, function (c) { c.fillStyle = '#3F86DE'; c.fillRect(0, 0, 1024, 512); c.fillStyle = '#7CCB92'; var bl = [[500, 215, 78, 62], [548, 300, 58, 92], [470, 160, 50, 34], [620, 150, 120, 56], [730, 190, 88, 56], [800, 130, 90, 42], [840, 345, 52, 34], [215, 165, 88, 58], [265, 120, 70, 34], [300, 325, 48, 88], [272, 255, 26, 40], [160, 130, 54, 30], [690, 240, 24, 40]]; bl.forEach(function (b) { c.beginPath(); c.ellipse(b[0], b[1], b[2], b[3], 0.2, 0, 7); c.fill(); }); c.fillStyle = '#F2FAFF'; c.fillRect(0, 0, 1024, 26); c.fillRect(0, 482, 1024, 30); }) }), 0, 2.5, 0, gl);
      w.ticks.push(function (t) { ge.rotation.y = t / 6 * Math.PI * 2; }); w.pop(gl, 0.62);
      var ld = group(3.6, 0.9, 2.1, e), lr = [cyl(0.07, 0.07, 8).translate(-0.42, 4, 0), cyl(0.07, 0.07, 8).translate(0.42, 4, 0)]; for (var r = 0; r < 11; r++) lr.push(cyl(0.05, 0.05, 0.84).rotateZ(Math.PI / 2).translate(0, 0.5 + r * 0.7, 0)); mesh(merge(lr), mat(WARM, 0.45), 0, 0, 0, ld); ld.rotation.set(-0.2, 0.15, 0.1); w.pop(ld, 0.55);
      /* crayon et équerre géants */
      var pn = group(14.4, 0, -25, g); mesh(cyl(0.62, 0.62, 7.4, 6), mat('#F7A420', 0.42), 0, 5.4, 0, pn); mesh(cyl(0.62, 0.05, 1.6, 6), mat('#FBE0BC'), 0, 0.9, 0, pn); mesh(cyl(0.2, 0.02, 0.5, 6), mat(NAVY), 0, 0.32, 0, pn); mesh(cyl(0.65, 0.65, 0.6), mat('#B9C3D2', 0.25, 0.7), 0, 9.4, 0, pn); mesh(cyl(0.6, 0.6, 0.7), mat('#F2929B'), 0, 10, 0, pn); pn.rotation.z = -0.13; w.pop(pn, 0.4);
      var sq = new T.Shape(); sq.moveTo(0, 0); sq.lineTo(4.6, 0); sq.lineTo(0, 6.4); sq.lineTo(0, 0); var sh = new T.Path(); sh.moveTo(0.8, 0.8); sh.lineTo(0.8, 4); sh.lineTo(3.1, 0.8); sh.lineTo(0.8, 0.8); sq.holes.push(sh); var eq = mesh(ext(sq, 0.22, 0.05), mat('#4C93E6', 0.25), -13, 0, -29, g); eq.rotation.y = 0.4; w.pop(eq, 0.35);
      var pg = (function () { var g = new T.BufferGeometry(), v = [0, 0, 1.5, -1, 0.12, -1, -0.1, 0.05, -0.9, 0, 0, 1.5, -0.1, 0.05, -0.9, 0, -0.45, -0.85, 0, 0, 1.5, 0, -0.45, -0.85, 0.1, 0.05, -0.9, 0, 0, 1.5, 0.1, 0.05, -0.9, 1, 0.12, -1]; g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; })();
      var pmt = new T.MeshStandardMaterial({ color: '#FFFFFF', side: T.DoubleSide, roughness: 0.7, flatShading: true });
      [[4.2, 1.1, 9.8, 0, 0.72], [5.6, 1.5, 7.2, 0.4, 0.85], [6.6, 1, 11.4, 0.7, 0.6]].forEach(function (p) { var o = mesh(pg, pmt, 0, 0, 0, e); o.scale.setScalar(p[4]); w.ticks.push(function (t) { var a = (t / 6 + p[3]) * Math.PI * 2; o.position.set(Math.cos(a) * p[0], p[2] + Math.sin(a * 2) * p[1] * 0.5, Math.sin(a) * p[0] * 0.8); o.rotation.set(Math.cos(a * 2) * -0.25, -a, 0.35, 'YXZ'); }); });
      w.focus = [[[1.6, 4.2, -9], [7.2, 3.9, -21]], [[4.6, 10.4, -11.5], [7.4, 9.6, -21]]];
      w.beats.push(function (k) { stack.forEach(function (o, i) { o.position.x = (i % 2 ? 0.2 : -0.15) + Math.sin(k[0] * Math.PI) * (i % 2 ? 0.55 : -0.55); }); });
      w.hero = [[0.4, 5, 0.5], [7.2, 6.2, -21]];
    })();

    /* ===== 3. Santé : l'arbre cœur ===== */
    (function () {
      var w = world(2, [[0, '#BFE6B4'], [0.14, '#CDECC0'], [0.5, '#8FD0A0'], [1, '#4FAA77']], '#6FC07F', true), g = w.g;
      hill(g, 33, -42, 25, 7.5, '#4FAE70'); hill(g, -34, -42, 24, 6, '#5AB67A'); hill(g, 44, -36, 20, 5, '#3F9E63');
      var c1 = cloud(g, -14, 14, -38, 1.4), c2 = cloud(g, 23, 16, -39, 1.6); w.ticks.push(function (t) { c1.position.x = -14 + cy(t, 1); c2.position.x = 23 - cy(t, 1, 0.3); });
      var e = group(7.4, 0, -22, g);
      var tr = mesh(tube([[0, -0.2, 0], [0.12, 1.4, 0], [-0.1, 2.8, 0], [0, 4.2, 0]], 0.42), mat('#8A5230', 0.8), 0, 0, 0, e); w.pop(tr, 0); [[1, 0.7], [-1, 0.6]].forEach(function (s) { mesh(tube([[0, 2.2, 0], [s[0] * 0.8, 3.1, 0.1], [s[0] * 1.7, 4.4, 0.1]], 0.2), mat('#8A5230', 0.8), 0, 0, 0, tr); });
      var crown = group(0, 3.1, 0, e), L = [], O = [], tries = 0;
      var inH = function (x, y, z) { var a = x / 1.0, b = z / 0.55, q = a * a + 2.25 * b * b * 0.6 + y * y - 1; return q * q * q - a * a * y * y * y - 0.1125 * b * b * y * y * y < 0; };
      while (L.length < 520 && tries++ < 60000) { var x = R(-1.2, 1.2), y = R(-1.05, 1.3), z = R(-0.75, 0.75); if (inH(x, y, z) && !inH(x * 1.2, y * 1.2, z * 1.3)) L.push([x * 4.3, (y + 1.02) * 3.7, z * 3.6, R(0.48, 0.74)]); }
      L.sort(function (a, b) { return a[1] - b[1]; });
      many(ball(1, 16, 12), mat('#FFFFFF', 0.7), L, crown, ['#2F9A58', '#3CAB66', '#238A4B', '#52BC75', '#2A9252']);
      var core = new T.Shape(); core.moveTo(0, 0.5); core.bezierCurveTo(-1.5, 2, -3.6, 3.6, -3.5, 5.6); core.bezierCurveTo(-3.4, 7.6, -1, 7.9, 0, 6.3); core.bezierCurveTo(1, 7.9, 3.4, 7.6, 3.5, 5.6); core.bezierCurveTo(3.6, 3.6, 1.5, 2, 0, 0.5); mesh(ext(core, 2.2, 0.5), mat('#238A4B', 0.8), 0, 0, 0, crown);
      L.filter(function (p) { return p[2] > 1; }).forEach(function (p, i, a) { if (O.length < 15 && O.every(function (o) { return Math.hypot(o[0] - p[0], o[1] - p[1]) > 1.25; })) O.push([p[0], p[1], p[2] + p[3] * 0.92, 0.36]); });
      many(ball(1, 24, 18), mat('#F58A2A', 0.42), O, crown); many(ball(1, 10, 8), mat('#1F7A43'), O.map(function (o) { return [o[0] + 0.1, o[1] + 0.36, o[2], [0.17, 0.06, 0.1], 0, 0, 0.4]; }), crown);
      w.pop(crown, 0.15); w.pulse = 0;
      w.crown = crown; w.beatAmt = function (t) { var u = (t / 1.5) % 1, b = Math.exp(-Math.pow((u - 0.14) / 0.06, 2)) + 0.6 * Math.exp(-Math.pow((u - 0.36) / 0.07, 2)); return 1 + b * (0.018 + 0.05 * w.pulse); };
      var rv = new T.Shape(); rv.moveTo(12, 24); rv.bezierCurveTo(6, 18, 22, 16, 15, 10); rv.bezierCurveTo(9, 5, 4, 5, 1, 0); rv.lineTo(5.5, 0); rv.bezierCurveTo(8, 4, 15, 5, 19.5, 10); rv.bezierCurveTo(25, 17, 10, 18, 14, 24); var rm = mesh(new T.ShapeGeometry(rv, 30), mat('#58B4EA', 0.12), 1, 0.03, -14, g, true); rm.rotation.x = -Math.PI / 2;
      /* corps : pomme et verre d'eau ; esprit : lune et hamac d'étoiles ; lien : banc à deux */
      var ap = group(1.3, 0, -13.4, g); mesh(lathe([[0, 0.12], [0.3, 0.02], [0.62, 0.12], [0.98, 0.62], [1.08, 1.12], [0.92, 1.62], [0.5, 1.86], [0.18, 1.74], [0, 1.6]], 56, 60), mat('#DB3440', 0.28), 0, 0, 0, ap); mesh(tube([[0, 1.6, 0], [0.04, 2, 0], [0.18, 2.35, 0]], 0.055), mat('#6B3F26'), 0, 0, 0, ap); var lf = mesh(ball(0.36), mat('#2F9A58', 0.5), 0.5, 2.2, 0, ap); lf.scale.set(1, 0.22, 0.55); lf.rotation.z = 0.35; w.pop(ap, 0.5);
      var gs = group(3.8, 0, -12.6, g); mesh(lathe([[0, 0.05], [0.62, 0.05], [0.8, 2.3], [0.74, 2.3], [0.57, 0.14], [0, 0.14]], 40), new T.MeshStandardMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.34, roughness: 0.05, envMapIntensity: 1.6 }), 0, 0, 0, gs, true); mesh(lathe([[0, 0.15], [0.56, 0.15], [0.68, 1.62], [0, 1.62]], 40), mat('#56B2F0', 0.1), 0, 0, 0, gs); w.pop(gs, 0.55);
      var ms = new T.Shape(); ms.absarc(0, 0, 1.7, 0.867, 5.416, false); ms.absarc(1, 0, 1.3, 4.789, 1.494, true); var mn = group(-1.8, 9.6, -24, g), mm = mesh(ext(ms, 0.6, 0.1, 48).rotateZ(0.35), mat('#FFE08A', 0.35), 0, 0, 0, mn); [[1.7, 1.3, 0.24], [1.5, -1, 0.16], [2.6, 0.2, 0.18]].forEach(function (s) { mesh(ball(s[2]), mat('#FFF3C4', 0.4), s[0], s[1], 0, mn); }); w.pop(mn, 0.4); w.ticks.push(function (t) { mm.rotation.z = cy(t, 1) * 0.09; mn.position.y = 9.6 + cy(t, 1, 0.3) * 0.25; });
      var bn = group(13.8, 0, -17.6, g); bn.rotation.y = -0.45; [0, 1, 2].forEach(function (k) { mesh(rbox(4.4, 0.16, 0.4, 0.06), mat('#C98A52', 0.6), 0, 1.05, k * 0.46 - 0.46, bn); }); [1.6, 2.1].forEach(function (y) { mesh(rbox(4.4, 0.36, 0.14, 0.06), mat('#C98A52', 0.6), 0, y, -0.76, bn); }); [-1.8, 1.8].forEach(function (x) { mesh(rbox(0.16, 1.05, 1.3, 0.05), metal(), x, 0.52, 0, bn); mesh(rbox(0.16, 1.4, 0.14, 0.05), metal(), x, 1.6, -0.9, bn); }); [[-1, '#ED6930'], [1, '#3976BB']].forEach(function (c) { mesh(rbox(1.25, 1.1, 0.42, 0.2), mat(c[1], 0.8), c[0], 1.7, -0.35, bn).rotation.x = -0.2; }); w.pop(bn, 0.45);
      var fl = [], st = []; for (var i = 0; i < 60; i++) { var fx = R(-22, 26), fz = R(-34, -5); if (fx > -8 && fx < 3.4) continue; if (Math.hypot(fx - 7, fz + 22) < 3) continue; var fh = R(0.4, 0.85); fl.push([fx, fh, fz, [0.24, 0.17, 0.24]]); st.push([fx, fh / 2, fz, [1, fh, 1]]); }
      many(ball(1, 16, 10), mat('#FFFFFF', 0.5), fl, g, ['#E8414B', '#FFFFFF', '#FFD058']); many(cyl(0.03, 0.03, 1, 6), mat('#2A8A4E'), st, g);
      w.focus = [[[-0.2, 2.9, -5.6], [2.6, 1.3, -13]], [[-6.5, 7, -10], [-1.4, 9.4, -24]], [[10.6, 3.6, -8.6], [13.6, 1.8, -17.6]], [[6.4, 6.8, -8.6], [7.4, 7.2, -22]]];
      w.beats.push(function (k) { w.pulse = k[3]; });
      w.hero = [[0.6, 5, 0.5], [7, 5.6, -22]];
    })();

    /* ===== 4. Citoyenneté : la ville blanche ===== */
    (function () {
      var w = world(3, [[0, '#D9ECFC'], [0.14, '#BFDDF8'], [0.5, '#7FB4EE'], [1, '#3D7DD0']], '#EADBC0', true), g = w.g;
      var sea = mesh(new T.PlaneGeometry(190, 20), mat('#2F7FD8', 0.14), 0, 0.03, -37, g, true); sea.rotation.x = -Math.PI / 2;
      var wv = []; for (var i = 0; i < 40; i++) wv.push([R(-40, 44), 0.06, R(-45, -29), [R(0.8, 2.4), 0.03, 0.05]]); var wm = many(new T.SphereGeometry(1, 12, 6), mat('#FFFFFF', 0.5), wv, g); w.ticks.push(function (t) { wm.position.x = cy(t, 1) * 0.7; });
      var c1 = cloud(g, -17, 15, -40, 1.7), c2 = cloud(g, 27, 17, -41, 1.9); w.ticks.push(function (t) { c1.position.x = -17 + cy(t, 1); c2.position.x = 27 - cy(t, 1, 0.2); });
      var v = group(9, 0, -24, g), frames = [], lights = [], doors = [], fl = [];
      var house = function (x, y, z, a, h, d, dome, at) {
        var o = group(x, y, z, v); mesh(rbox(a, h, d, 0.14), mat('#FFFDF6', 0.7), 0, h / 2, 0, o); mesh(rbox(a + 0.16, 0.2, d + 0.16, 0.06), mat('#FFFFFF', 0.6), 0, h, 0, o);
        if (dome) mesh(new T.SphereGeometry(a * 0.36, 36, 18, 0, 6.2832, 0, Math.PI / 2), mat(dome === 2 ? '#3976BB' : '#FFFDF6', dome === 2 ? 0.28 : 0.6), 0, h + 0.08, 0, o);
        var n = Math.max(1, Math.floor(a / 1.15)); for (var k = 0; k < n; k++) { var wx = (k - (n - 1) / 2) * 1.05; mesh(arch(0.56, 0.95, 0.12, 0.03), mat(BLUE, 0.4), wx, h - 1.45, d / 2 + 0.02, o); lights.push(mesh(arch(0.36, 0.74, 0.1, 0.02), glow('#0F2C5E'), wx, h - 1.38, d / 2 + 0.05, o)); }
        w.pop(o, at); return o;
      };
      [[-4.4, 0, 1.4, 3, 2.7, 3, 0], [-1.3, 0, 1.9, 2.9, 3.1, 3, 1], [1.8, 0, 1.6, 3.1, 2.6, 3, 0], [4.9, 0, 1.2, 2.9, 3.2, 3, 0], [-3.2, 2.3, -1.2, 3, 2.7, 3, 0], [-0.1, 2.6, -0.9, 3, 2.7, 3, 0], [3.1, 2.3, -1.2, 3, 2.9, 3, 1], [-1.7, 4.8, -3.2, 3, 2.7, 3, 1], [1.4, 4.7, -3.2, 2.9, 2.9, 3, 0], [0, 7, -5, 2.6, 2.8, 2.6, 2]].forEach(function (h, i) { house(h[0], h[1], h[2], h[3], h[4], h[5], h[6], 0.05 + i * 0.05); });
      mesh(rbox(11.5, 3.5, 6, 0.3), mat('#F3E9D6'), 0, 1.4, -3.6, v); mesh(rbox(7, 6, 5, 0.3), mat('#F3E9D6'), 0, 2.6, -5, v);
      var bg = []; [[-5.4, 2.8, 2.9], [-2.6, 5, 0.4], [2.9, 2.6, 3.1], [1.9, 7.6, -1.6], [5.9, 3.2, 2.6]].forEach(function (p) { for (var k = 0; k < 26; k++) bg.push([p[0] + R(-0.8, 0.8), p[1] - Math.abs(R(-1.1, 0.5)), p[2] + R(-0.15, 0.25), R(0.14, 0.28)]); }); w.pop(many(ball(1, 12, 8), mat('#FFFFFF', 0.7), bg, v, ['#E64583', '#D42F70', '#F47FAA']), 0.55);
      /* éoliennes */
      [[-2.6, -33, 11, 0], [18.5, -35, 13, 0.3], [25.5, -38, 10, 0.6]].forEach(function (q, i) { var o = group(q[0] - (i ? 0 : 7), 0, q[1], g); mesh(cyl(0.13, 0.28, q[2]), mat('#FFFFFF', 0.5), 0, q[2] / 2, 0, o); mesh(rbox(0.55, 0.55, 1.2, 0.2), mat('#FFFFFF', 0.5), 0, q[2], 0.1, o); var ro = group(0, q[2], 0.8, o); mesh(ball(0.32), mat(BLUE, 0.4), 0, 0, 0, ro); for (var k = 0; k < 3; k++) { var bs = new T.Shape(); bs.moveTo(-0.12, 0); bs.bezierCurveTo(-0.5, 1.2, -0.16, 3.2, 0, 4.3); bs.bezierCurveTo(0.14, 3, 0.2, 1.2, 0.12, 0); var bl = mesh(ext(bs, 0.1, 0.03), mat('#FFFFFF', 0.45), 0, 0, 0, ro); bl.rotation.z = k * 2.0944; } w.pop(o, 0.35 + i * 0.1); w.ticks.push(function (t) { ro.rotation.z = -(t / 6 * (i === 1 ? 1 : 2) + q[3]) * Math.PI * 2 / 1; }); });
      /* bateau */
      var bt = group(-9, 0.1, -31, g); var hs = new T.Shape(); hs.moveTo(-1.9, 1); hs.lineTo(1.9, 1); hs.bezierCurveTo(1.7, 0.2, 1.1, -0.1, 0.6, -0.1); hs.lineTo(-0.9, -0.1); hs.bezierCurveTo(-1.5, -0.1, -1.8, 0.4, -1.9, 1); mesh(ext(hs, 1.3, 0.2), mat('#D3303D', 0.4), 0, 0, 0, bt); mesh(cyl(0.06, 0.06, 4.6), mat('#8A5230'), 0, 3.2, 0, bt); var s1 = new T.Shape(); s1.moveTo(0.12, 1.4); s1.lineTo(1.9, 1.4); s1.quadraticCurveTo(1.7, 3.6, 0.12, 5.3); mesh(ext(s1, 0.08, 0.02), mat('#FFFFFF', 0.7), 0, 0, 0, bt); var s2 = new T.Shape(); s2.moveTo(-0.12, 1.4); s2.lineTo(-1.4, 1.4); s2.quadraticCurveTo(-1.1, 3.2, -0.12, 4.6); mesh(ext(s2, 0.08, 0.02), mat(WARM, 0.7), 0, 0, 0, bt); w.pop(bt, 0.5); w.ticks.push(function (t) { bt.rotation.z = cy(t, 2) * 0.05; bt.position.y = 0.1 + cy(t, 2, 0.25) * 0.1; });
      /* l'étal du marché */
      var mk = group(3.4, 0, -13.2, g); mk.rotation.y = 0.18; mesh(rbox(4.6, 1.2, 1.6, 0.1), mat('#C98A52', 0.6), 0, 0.62, 0, mk); [-2.1, 2.1].forEach(function (x) { mesh(cyl(0.08, 0.08, 4), mat(CREAM), x, 2, 0.7, mk); mesh(cyl(0.08, 0.08, 4.4), mat(CREAM), x, 2.2, -0.7, mk); }); for (i = 0; i < 8; i++) { var aw = group(-2.19 + i * 0.625, 4.1, 0, mk), am = mat(i % 2 ? '#FFFFFF' : '#3976BB', 0.65); mesh(rbox(0.625, 0.09, 2.3, 0.03), am, 0, 0, 0.1, aw).rotation.x = 0.24; var sc2 = mesh(cyl(0.3125, 0.3125, 0.09), am, 0, -0.32, 1.2, aw); sc2.rotation.x = Math.PI / 2; }
      var fr = []; [[-1.5, '#F58A2A'], [0, '#DB3440'], [1.5, '#6FBF5C']].forEach(function (c) { mesh(rbox(1.3, 0.35, 1.2, 0.05), mat('#E3B27A', 0.7), c[0], 1.36, 0.1, mk); var l = []; for (var k = 0; k < 14; k++) l.push([c[0] + (k % 4 - 1.5) * 0.29, 1.6 + (k > 11 ? 0.2 : 0), 0.45 - Math.floor(k / 4) * 0.3, 0.17]); many(ball(1, 16, 12), mat(c[1], 0.4), l, mk); }); w.pop(mk, 0.5);
      /* trois bacs de tri */
      var bi = group(17.6, 0, -16.4, g); bi.rotation.y = -0.4; [['#F7A420', -1.5], ['#0D9A39', 0], ['#3976BB', 1.5]].forEach(function (c) { mesh(rbox(1.2, 1.7, 1.1, 0.16), mat(c[0], 0.45), c[1], 0.9, 0, bi); mesh(rbox(1.34, 0.22, 1.24, 0.09), mat(mix(c[0], '#0B1030', 0.25), 0.4), c[1], 1.82, 0, bi); mesh(cyl(0.24, 0.24, 0.06), mat('#FFFFFF', 0.5), c[1], 1.02, 0.55, bi).rotation.x = Math.PI / 2; }); w.pop(bi, 0.55);
      [[-13.5, -14, 1.3], [-15.4, -15.6, 1]].forEach(function (p) { pot(g, p[0], p[1], p[2]); });
      w.focus = [[[0, 3.6, -5], [3.3, 2.2, -13.2]], [[5.4, 6, -8.6], [8.8, 4.6, -24]], [[11.6, 4.4, -7.8], [17.8, 4, -20]]];
      var dk = new T.Color('#0F2C5E'), lt = new T.Color('#FFD36B'); w.beats.push(function (k) { glow('#0F2C5E').color.copy(dk).lerp(lt, k[1]); });
      w.hero = [[0.4, 5.2, 0.5], [8, 5.4, -23]];
    })();

    /* ===== 5. Vie active : l'escalier et les engrenages ===== */
    (function () {
      var w = world(4, [[0, '#FFE2A0'], [0.14, '#FFD782'], [0.5, '#F5B445'], [1, '#DB8420']], '#F3BC5A', false), g = w.g;
      var c1 = cloud(g, -16, 15, -40, 1.6, '#FFF4DC'), c2 = cloud(g, 26, 17, -41, 1.8, '#FFF4DC'); w.ticks.push(function (t) { c1.position.x = -16 + cy(t, 1); c2.position.x = 26 - cy(t, 1, 0.2); });
      var gear = function (r, n, c, parent, x, y, z, dir, turns) {
        var s = new T.Shape(), k, a, W = Math.PI * 2 / n; for (k = 0; k < n; k++) [[-0.3, 0.84], [-0.18, 1], [0.18, 1], [0.3, 0.84]].forEach(function (f, m) { a = (k + f[0]) * W; s[k || m ? 'lineTo' : 'moveTo'](r * f[1] * Math.cos(a), r * f[1] * Math.sin(a)); });
        for (k = 0; k < 5; k++) { a = k * 1.2566; var h = new T.Path(); h.absarc(0, 0, r * 0.64, a + 0.16, a + 1.1, false); h.absarc(0, 0, r * 0.28, a + 0.95, a + 0.31, true); s.holes.push(h); }
        var o = mesh(ext(s, r * 0.2, 0.08, 16), mat(c, 0.35, 0.15), x, y, z, parent); mesh(cyl(r * 0.13, r * 0.13, r * 0.34), mat(CREAM, 0.4), 0, 0, 0, o).rotation.x = Math.PI / 2;
        w.ticks.push(function (t) { o.rotation.z = dir * (t / 6) * Math.PI * 2 * turns / n; }); return o;
      };
      w.pop(gear(7.6, 20, '#FFD266', g, 8, 11, -41, 1, 2), 0); w.pop(gear(4, 12, '#E0862A', g, 19.2, 14.4, -40, -1, 2), 0.1); w.pop(gear(3.4, 10, '#C31F33', g, -3, 15, -40, -1, 2), 0.15);
      var bc = ['#D98A2F', '#C87722', '#E39A3E'], x = -32; while (x < 44) { var bw = R(3, 6), bh = R(4, 9); if (x + bw < -4 || x > 15) { var o = group(x + bw / 2, 0, R(-41, -37), g); mesh(rbox(bw, bh, 4, 0.2), mat(bc[Math.floor(rnd() * 3)], 0.65), 0, bh / 2, 0, o); if (rnd() > 0.5) { mesh(cyl(0.4, 0.5, 3), mat('#A85E17'), bw * 0.25, bh + 1.3, 0, o); } var l = []; for (var i = 0; i < Math.floor(bw / 1.2); i++) for (var j = 0; j < Math.floor(bh / 2); j++) if (rnd() > 0.3) l.push([(i - Math.floor(bw / 1.2) / 2 + 0.5) * 1.1, 0.7 + j * 1.9, 2.02]); if (l.length) many(arch(0.5, 0.95, 0.06, 0.02), glow('#FFF0B8'), l, o); w.pop(o, R(0.05, 0.4)); } x += bw + 0.3; }
      var e = group(8, 0, -24, g), n = 10; for (var k = 0; k < n; k++) w.pop(mesh(rbox(10 - k * 0.42, 0.52, 9 - k * 0.8, 0.09), mat(k % 2 ? '#FFF6E2' : CREAM, 0.6), 0, 0.26 + k * 0.52, -k * 0.4, e), 0.1 + k * 0.05);
      var pt = group(0, n * 0.52, -4.4, e), pd = makeDoor('#C31F33', pt); pt.scale.setScalar(0.66); var lgt = mesh(arch(DW, DH, 0.1), glow('#FFFBE6'), 0, 0, -0.5, pt); w.pop(pt, 0.62);
      var beam = mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: '#FFFDF0', transparent: true, opacity: 0, depthWrite: false }), 0, 0, 0, pt, true); beam.visible = false;
      /* grue */
      var cr = group(20.5, 0, -27, g), lat = []; for (i = 0; i < 12; i++) { lat.push(new T.BoxGeometry(0.1, 1.35, 0.1).rotateZ(0.78).translate(0, 0.5 + i, 0.45), new T.BoxGeometry(0.1, 1.35, 0.1).rotateZ(-0.78).translate(0, 0.5 + i, -0.45)); } [-0.45, 0.45].forEach(function (a) { [-0.45, 0.45].forEach(function (b) { lat.push(new T.BoxGeometry(0.14, 12.4, 0.14).translate(a, 6.2, b)); }); }); lat.push(rbox(10, 0.36, 0.6, 0.08).translate(-2.6, 12.6, 0), rbox(1.4, 1.2, 1.2, 0.12).translate(0, 12, 0)); mesh(merge(lat), mat('#D3303D', 0.45), 0, 0, 0, cr); var ld = group(-6.4, 12.4, 0, cr); mesh(cyl(0.035, 0.035, 5), metal(), 0, -2.5, 0, ld); mesh(rbox(1.9, 1.5, 1.5, 0.14), mat('#3976BB', 0.5), 0, -5.7, 0, ld); w.pop(cr, 0.4); w.ticks.push(function (t) { ld.rotation.z = cy(t, 1) * 0.06; });
      /* métier : mallette ; vie pratique : clé, marteau, clé plate ; communauté : jarres */
      var br = group(2.6, 0, -13, g); br.rotation.y = 0.35; mesh(rbox(3.2, 2.1, 1, 0.26), mat('#9A4F20', 0.42), 0, 1.06, 0, br); mesh(rbox(3.26, 0.24, 1.06, 0.08), mat('#6E3412', 0.4), 0, 1.3, 0, br); mesh(rbox(0.5, 0.55, 0.14, 0.05), mat(WARM, 0.25, 0.6), 0, 1.24, 0.54, br); mesh(new T.TorusGeometry(0.5, 0.1, 12, 28, Math.PI), mat('#6E3412', 0.4), 0, 2.08, 0, br); w.pop(br, 0.5);
      var tl = group(15.8, 0, -16.8, g); tl.rotation.y = -0.35; mesh(rbox(3.6, 1.4, 1.6, 0.14), mat('#3976BB', 0.45), 0, 0.72, 0, tl); mesh(rbox(3.7, 0.2, 1.7, 0.07), mat(NAVY, 0.4), 0, 1.36, 0, tl);
      var hm = group(-1, 1.3, 0, tl); mesh(cyl(0.13, 0.15, 2.8), mat('#E3B27A', 0.6), 0, 1.3, 0, hm); mesh(rbox(1.35, 0.55, 0.55, 0.1), mat('#B9C3D2', 0.25, 0.75), 0.05, 2.75, 0, hm); hm.rotation.z = 0.14;
      var ws = new T.Shape(); ws.moveTo(-0.17, 0); ws.lineTo(0.17, 0); ws.lineTo(0.17, 2.2); ws.bezierCurveTo(0.62, 2.4, 0.66, 2.9, 0.44, 3.25); ws.lineTo(0.2, 2.8); ws.lineTo(-0.2, 2.8); ws.lineTo(-0.44, 3.25); ws.bezierCurveTo(-0.66, 2.9, -0.62, 2.4, -0.17, 2.2); mesh(ext(ws, 0.24, 0.05), mat('#D3303D', 0.35, 0.2), 0.15, 1.2, 0, tl).rotation.z = -0.06;
      var ky = group(1.25, 1.35, 0, tl); mesh(new T.TorusGeometry(0.42, 0.13, 14, 32), mat(WARM, 0.25, 0.6), 0, 2.2, 0, ky); mesh(cyl(0.11, 0.11, 1.9), mat(WARM, 0.25, 0.6), 0, 0.85, 0, ky); [0.3, 0.7].forEach(function (y) { mesh(rbox(0.5, 0.2, 0.16, 0.04), mat(WARM, 0.25, 0.6), 0.28, y, 0, ky); }); ky.rotation.z = -0.16; w.pop(tl, 0.55);
      var jar = function (x, z, s, c, d) { var o = group(x, 0, z, g), p = [[0, 0], [0.45, 0], [0.85, 0.6], [1, 1.25], [0.86, 1.9], [0.46, 2.35], [0.4, 2.65], [0.56, 2.85], [0.46, 2.85], [0.3, 2.6], [0, 2.4]]; mesh(lathe(p, 56, 70), mat(c, 0.5), 0, 0, 0, o); [[0.98, 1.06], [0.945, 1.62]].forEach(function (q) { mesh(new T.TorusGeometry(q[0], 0.05, 10, 48), mat(d, 0.5), 0, q[1], 0, o).rotation.x = Math.PI / 2; }); var dz = []; for (var i = 0; i < 16; i++) { var a = i / 16 * 6.2832; dz.push([Math.cos(a) * 0.985, 1.34, Math.sin(a) * 0.985, 0.075]); } many(ball(1, 12, 8), mat(d, 0.5), dz, o); o.scale.setScalar(s); w.pop(o, 0.6); };
      jar(-10.4, -20, 1.25, '#C9663A', '#FFF1DC'); jar(-12.9, -21.4, 1.6, '#3976BB', '#FFF1DC'); jar(-11.4, -17.6, 0.85, '#FFF1DC', '#3976BB');
      var lp = group(-14.6, 0, -18.4, g); mesh(rbox(1.5, 1.4, 1.5, 0.12), mat(BLUE, 0.5), 0, 0.7, 0, lp); mesh(lathe([[0, 0], [0.55, 0], [0.62, 0.2], [0.62, 1.3], [0.3, 1.75], [0, 1.9]], 8), mat(WARM, 0.25, 0.6), 0, 1.4, 0, lp); mesh(cyl(0.5, 0.5, 0.9, 8), glow('#FFF0B8'), 0, 2.15, 0, lp).scale.set(1.27, 1, 1.27); w.pop(lp, 0.6);
      w.focus = [[[-0.6, 3.8, -5.2], [3.6, 2.4, -14]], [[12.4, 4, -8.4], [15.8, 2.3, -16.8]], [[-6.4, 4, -10.6], [-12, 1.9, -19.6]]];
      w.beats.push(function (k, q) { pd.open(ease(span(q, 0.7, 1))); });
      w.hero = [[0.6, 5, 0.5], [7.6, 6.2, -24]];
    })();

    /* ---------- la rue de départ, puis les cinq grandes portes ---------- */
    var street = group(0, 0, 0, scene);
    var paint = function (parent) {
      floor(parent, '#EBCFA4', 20, 40);
      var W = 190, s = new T.Shape(); s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, 13.5); s.lineTo(-W / 2, 13.5); s.holes.push(archS(DW + 0.7, DH + 0.35, T.Path));
      mesh(ext(s, 1, 0.12, 32), mat('#FFF7E8', 0.85), 0, 0, -0.1, parent); mesh(rbox(W, 0.5, 1.7, 0.16), mat('#FFFFFF', 0.7), 0, 13.6, 0, parent);
      var b = mesh(new T.PlaneGeometry(220, 60), new T.MeshBasicMaterial({ map: skyTex([[0, '#DDEEFB'], [0.4, '#A9D0F5'], [1, '#5E9FE6']]) }), 0, 38, -2.5, parent, true);
      var li = []; for (var i = 0; i < 5; i++) li.push(new T.BoxGeometry(190, 0.015, 0.06).translate(0, 0.01, 3 + i * 4)); for (i = -14; i < 15; i++) li.push(new T.BoxGeometry(0.06, 0.015, 24).translate(i * 3.2, 0.01, 12)); mesh(merge(li), mat('#D3AF7E', 0.9), 0, 0, 0, parent, true);
      [[-8.4, 1.6, 1.7], [8.4, 1.6, 1.7], [-10.6, 2.4, 1.15], [11, 2.6, 1.2]].forEach(function (p) { pot(parent, p[0], p[1], p[2], '#C9663A'); });
      [-14, 14].forEach(function (x) { mesh(arch(2.6, 4, 0.5), mat(BLUE, 0.45), x, 4.4, 0.35, parent); mesh(arch(2.1, 3.6, 0.5), mat(NAVY, 0.4), x, 4.55, 0.42, parent); var bars = []; for (var i = -2; i <= 2; i++) bars.push(cyl(0.05, 0.05, 3.3, 8).translate(i * 0.4, 1.6, 0)); [0.7, 1.5, 2.3].forEach(function (y) { bars.push(cyl(0.05, 0.05, 2.1, 8).rotateZ(Math.PI / 2).translate(0, y, 0)); }); mesh(merge(bars), mat('#FFFFFF', 0.5), x, 4.55, 0.8, parent); });
    };
    if (!opt.extra) paint(street);
    var gates = opt.extra ? [] : COL.map(function (c, i) { var d = makeDoor(c, scene); d.g.position.z = -i * D; return d; });

    /* deux décors seulement pour les images du bas de page */
    var extra = opt.extra ? group(0, 0, 60, scene) : null, extraTick = null;
    if (opt.extra === 'rue') {
      var S = group(0, 0, 0, extra); floor(S, '#EBCFA4', 20, 40); mesh(rbox(120, 13, 1, 0.1), mat('#FFF7E8', 0.85), 0, 6.5, -0.7, S); mesh(rbox(120, 0.5, 1.7, 0.16), mat('#FFFFFF', 0.7), 0, 13.1, -0.4, S); mesh(new T.PlaneGeometry(220, 60), new T.MeshBasicMaterial({ map: skyTex([[0, '#DDEEFB'], [0.4, '#A9D0F5'], [1, '#5E9FE6']]) }), 0, 38, -4, S, true);
      var ds = COL.map(function (c, i) { var d = makeDoor(c, S); d.g.position.set((i - 2) * 8, 0, 0); mesh(arch(DW, DH, 0.1), glow('#FFE9A8'), (i - 2) * 8, 0, -0.17, S); return d; }); [-12, -4, 4, 12].forEach(function (x) { pot(S, x, 1.7, 1); });
      extraTick = function (t) { ds.forEach(function (d, i) { var u = ((t / 6 - i * 0.2) % 1 + 1) % 1; d.open(ease(span(u, 0, 0.14)) * (1 - ease(span(u, 0.26, 0.42))) * 0.62); }); };
    }
    if (opt.extra === 'arene') {
      var Q = group(0, 0, 0, extra); floor(Q, '#1B3A7A', 0, 80); mesh(new T.PlaneGeometry(220, 90), new T.MeshBasicMaterial({ map: skyTex([[0, '#3E74C8'], [0.3, '#1F4C9C'], [1, '#272863']]) }), 0, 44, -38, Q, true);
      var tiers = [[13, 0, 4.2, 26], [12.4, 4.2, 3.9, 26], [11.8, 8.1, 3.6, 26]], gA = [], gB = [];
      tiers.forEach(function (q, lv) { for (var i = 0; i < q[3]; i++) { var a = Math.PI * 2 * i / q[3]; if (lv === 2 && a > 0.2 && a < 2) continue; var bw = 2 * q[0] * Math.tan(Math.PI / q[3]) + 0.06, s = rect(bw, q[2]); var h = archS(bw * 0.6, q[2] * 0.76, T.Path); h.curves.forEach(function (c) { ['v1', 'v2'].forEach(function (k) { if (c[k]) c[k].y -= q[2] / 2 - 0.12; }); if (c.aY !== undefined) c.aY -= q[2] / 2 - 0.12; }); s.holes.push(h); var gg = ext(s, 1.3, 0.05, 14).translate(0, q[1] + q[2] / 2, q[0]).rotateY(a); gA.push(gg); gB.push(rbox(bw + 0.1, 0.3, 1.7, 0.08).translate(0, q[1] + q[2], q[0]).rotateY(a)); } });
      var ar = group(0, 0, -12, Q); ar.scale.set(1.35, 1, 1); mesh(merge(gA), mat('#E8B26E', 0.75), 0, 0, 0, ar); mesh(merge(gB), mat('#F6CF95', 0.7), 0, 0, 0, ar); mesh(cyl(11.2, 11.2, 11, 48), glow('#FFB53D'), 0, 5.4, 0, ar).material.side = T.DoubleSide;
      var bm = [-1, 1].map(function (s) { var o = mesh(cyl(3, 0.3, 34, 32).translate(0, 17, 0), new T.MeshBasicMaterial({ color: '#FFF3C9', transparent: true, opacity: 0.13, depthWrite: false }), s * 7, 8, -14, Q, true); return o; });
      var ln = [], pn2 = []; [0, 1].forEach(function (r) { var p = []; for (var i = 0; i <= 20; i++) { var u = i / 20; p.push([(u - 0.5) * 42, 17.5 - r * 2.2 - 4 * (2.2 - r * 0.4) * u * (1 - u), 6 + r]); } mesh(tube(p, 0.05, 80), mat(CREAM), 0, 0, 0, Q); for (i = 0; i < 20; i++) { var u2 = (i + 0.5) / 20, pg2 = group((u2 - 0.5) * 42, 17.4 - r * 2.2 - 4 * (2.2 - r * 0.4) * u2 * (1 - u2), 6 + r, Q); mesh(arch(1.15, 1.5, 0.1), mat(COL[(i + r * 2) % 5], 0.55), 0, 0, 0, pg2).rotation.z = Math.PI; pn2.push([pg2, i]); } });
      var stars = []; for (var si = 0; si < 60; si++) stars.push([R(-55, 55), R(14, 44), -37, R(0.06, 0.16)]); many(ball(1, 8, 6), glow('#FFF3D0'), stars, Q);
      extraTick = function (t) { bm[0].rotation.z = 0.2 + cy(t, 1) * 0.16; bm[1].rotation.z = -0.2 + cy(t, 1, 0.3) * 0.16; pn2.forEach(function (p) { p[0].rotation.x = cy(t, 2, p[1] * 0.1) * 0.22; }); };
    }

    /* ---------- le parcours ---------- */
    var A3 = function (a, z) { return V(a[0], a[1], a[2] + z); };
    var START = [V(0, 4.4, 23), V(0, 4.9, 0)];
    var last = function (i) { if (i < 0) return START; var w = worlds[i], f = w.focus[w.focus.length - 1]; return [A3(f[0], -i * D), A3(f[1], -i * D)]; };
    var TRAVEL = 0.44;
    var trips = worlds.map(function (w, i) {
      var a = last(i - 1), z = -i * D, h = [A3(w.hero[0], z), A3(w.hero[1], z)], P, Lk;
      if (i) { P = [a[0], V(-5.5, 5, z + D - 14), V(-5.2, 4.6, z + 17), V(0, 4.3, z + 7), V(0, 4.3, z + 0.5), h[0]]; Lk = [a[1], V(1, 4.6, z), V(0, 4.4, z), V(0, 4.4, z - 6), V(3, 4.8, z - 18), h[1]]; }
      else { P = [a[0], V(0, 4.3, 12), V(0, 4.3, 5), h[0]]; Lk = [a[1], V(0, 4.5, -4), V(2, 4.7, -14), h[1]]; }
      return { p: new T.CatmullRomCurve3(P, false, 'centripetal'), l: new T.CatmullRomCurve3(Lk, false, 'centripetal') };
    });
    var look = V(0, 4, 0), pos = V(0, 4, 20), k4 = [0, 0, 0, 0], W0 = 1, H0 = 1;

    var setParts = function (w, q) { w.parts.forEach(function (p) { var s = back(clamp((q - p.at * 0.72) / 0.28)); p.o.visible = s > 0.001; p.o.scale.set(p.s.x * s, p.s.y * s, p.s.z * s); }); };
    var beatsOf = function (i) { return worlds[i].focus.length; };
    /* numéro du sous-axe en cours (-1 : arrivée) */
    var beatAt = function (i, t) { var n = beatsOf(i), u = (t - TRAVEL - 0.05) / (1 - TRAVEL - 0.05); return u < 0 ? -1 : Math.min(n - 1, Math.max(0, Math.floor(u * n - 0.22))); };

    var pose = function (p, time) {
      var i = Math.max(0, Math.min(4, Math.floor(p))), t = Math.max(0, p - i); if (p >= 5) { i = 4; t = 1; }
      var w = worlds[i], u = ease(span(t, 0, TRAVEL)), n = beatsOf(i), z = -i * D, j;
      if (t < TRAVEL) { trips[i].p.getPoint(u, pos); trips[i].l.getPoint(u, look); }
      else {
        var st = [w.hero].concat(w.focus), v = (t - TRAVEL - 0.05) / (1 - TRAVEL - 0.05) * n, seg = Math.max(0, Math.min(n - 1, Math.floor(v))), f = v < 0 ? 0 : ease(span(v - seg, 0, 0.55));
        var a = st[seg], b = st[seg + 1]; pos.set(a[0][0], a[0][1], a[0][2]).lerp(new T.Vector3(b[0][0], b[0][1], b[0][2]), f); look.set(a[1][0], a[1][1], a[1][2]).lerp(new T.Vector3(b[1][0], b[1][1], b[1][2]), f); pos.z += z; look.z += z;
      }
      worlds.forEach(function (o, k) {
        var on = k === i || (k === i - 1 && u < 0.86) || (k === i + 1 && t > 0.97); o.g.visible = on; if (!on) return;
        var q = k < i ? 1 : k > i ? 0 : span(u, 0.34, 1); setParts(o, q);
        for (j = 0; j < 4; j++) { var nn = beatsOf(k), vv = (t - TRAVEL - 0.05) / (1 - TRAVEL - 0.05) * nn - j; k4[j] = k !== i || j >= nn ? 0 : ease(span(vv, 0.1, 0.5)) * (j === nn - 1 ? 1 : 1 - ease(span(vv, 1.05, 1.4))); }
        o.beats.forEach(function (b) { b(k4, q); }); o.ticks.forEach(function (b) { b(time); });
        if (o.crown && q >= 1) o.crown.scale.setScalar(o.beatAmt(time));
      });
      gates.forEach(function (d, k) { d.g.visible = k === i || (k === i + 1); d.open(k < i ? 1 : k > i ? 0 : k === 0 ? ease(span(u, 0.12, 0.52)) : ease(span(u, 0.4, 0.72))); });
      street.visible = i === 0 && u < 0.98;
      sun.target.position.set(4, 0, pos.z - 17); sun.position.set(-13, 27, pos.z + 6);
      camera.position.copy(pos); camera.position.x += cy(time, 1) * 0.06; camera.position.y += cy(time, 1, 0.25) * 0.05; camera.lookAt(look);
    };
    var size = function (w, h, dpr) { W0 = w; H0 = h; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 0.8 ? 56 : w / h < 1.2 ? 46 : 38; camera.updateProjectionMatrix(); };

    return {
      renderer: renderer, camera: camera, scene: scene, worlds: worlds, TRAVEL: TRAVEL, beatAt: beatAt, size: size,
      /* p : avancée de 0 à 5 ; sx, sy : décalage de l'image en px, pour laisser la place au texte */
      render: function (p, time, sx, sy) { pose(p, time); camera.setViewOffset(W0, H0, -(sx || 0), -(sy || 0), W0, H0); if (opt.low && frames++ % 3 === 0) renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); },
      noShadow: function () { sun.castShadow = false; },
      /* images fixes et boucles : un monde vu de face, ou un des deux décors du bas de page */
      still: function (i, time) {
        if (opt.extra) { worlds.forEach(function (w) { w.g.visible = false; }); extraTick(time); sun.target.position.set(0, 0, 54); sun.position.set(-14, 27, 78); if (opt.extra === 'rue') { camera.position.set(0, 7, 107); camera.lookAt(0, 6.6, 60); } else { camera.position.set(0, 5.2, 98); camera.lookAt(0, 9.4, 50); } renderer.render(scene, camera); return; }
        pose(i + 0.4999, time); setParts(worlds[i], 1); if (worlds[i].crown) worlds[i].crown.scale.setScalar(worlds[i].beatAmt(time)); worlds[i].beats.forEach(function (b) { b([0, 0, 0, 0], 1); }); if (gates[i]) gates[i].g.visible = false; street.visible = false;
        var h = worlds[i].hero[1], z = -i * D; camera.position.set(h[0] - 1.2, 5.4, z + 3); camera.lookAt(h[0], h[1] + (opt.lift || 0), z + h[2]); renderer.render(scene, camera);
      },
      dispose: function () { renderer.dispose(); }
    };
  }
  window.AYCWalk3D = { supported: supported, create: create };
})();
