/* Justin Ramaputra, portfolio. No libraries. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var css = function (n) { return getComputedStyle(root).getPropertyValue(n).trim(); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var smooth = function (a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  var easeInOut = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var nf = new Intl.NumberFormat('en-IE');
  var euro = function (v) { return '€' + nf.format(Math.round(v)); };
  var redraw = [];

  /* An interruptible tween: calling it again starts from the current value. */
  function tween(ms, step, done) {
    var id, t0 = performance.now();
    if (reduce.matches) { step(1); if (done) done(); return function () {}; }
    (function frame(now) {
      var t = clamp((now - t0) / ms, 0, 1);
      step(easeInOut(t));
      if (t < 1) id = requestAnimationFrame(frame); else if (done) done();
    })(t0);
    return function () { cancelAnimationFrame(id); };
  }
  function press(buttons, btn) { buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); }); }

  /* ---------- Theme ---------- */
  var themeBtn = $('#theme');
  function paintTheme() {
    var light = root.dataset.theme === 'light';
    themeBtn.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
    $('meta[name="theme-color"]').content = css('--bg');
    redraw.forEach(function (f) { f(); });
  }
  themeBtn.addEventListener('click', function () {
    root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    try { localStorage.setItem('theme', root.dataset.theme); } catch (e) {}
    paintTheme();
  });

  /* ---------- Menu ---------- */
  var toggle = $('#toggle'), menu = $('#menu');
  function setMenu(open) {
    menu.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  }
  toggle.addEventListener('click', function () { setMenu(!menu.classList.contains('is-open')); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.classList.contains('is-open')) { setMenu(false); toggle.focus(); } });
  window.matchMedia('(min-width: 961px)').addEventListener('change', function () { setMenu(false); });

  /* ---------- Hero: tangled lines become ordered ones ---------- */
  (function () {
    var cv = $('#lines'), c = cv.getContext('2d'), btn = $('#pause');
    var W, H, N, S, bandTop, bandBot, lines, grad, colors, t = 0, last = 0, raf = 0, seen = true, paused = reduce.matches;
    var ptr = { x: -9999, y: -9999, tx: -9999, ty: -9999, on: 0, ton: 0 }, hov = { x: -999, y: -999, on: false }, lit = false;
    var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2), b = cv.getBoundingClientRect();
      W = b.width; H = b.height; cv.width = W * dpr; cv.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0);
      var nm = $('.hero__name').getBoundingClientRect(), ny = nm.top - b.top, nh = nm.height, sm = W < 760; bandTop = Math.max(H * 0.1, 84); bandBot = ny + nh * (sm ? 0.3 : 0.55);
      cv.style.setProperty('--fade', Math.round(ny + nh * (sm ? 0.7 : 1)) + 'px');
      N = W < 760 ? 24 : 44; S = W < 760 ? 80 : 150; seed = 7; lines = [];
      for (var i = 0; i < N; i++) lines.push({ u: i / (N - 1), a: rnd() * 6.28, b: rnd() * 6.28, d: rnd() * 6.28, f: 5 + rnd() * 6, g: 9 + rnd() * 9, k: 0.5 + rnd() * 0.5, w: 0.12 + rnd() * 0.2, h: 0, x: -99, y: -99, on: 0, pulse: rnd() < 0.42 ? rnd() : -1, sp: 0.07 + rnd() * 0.06 });
      /* 20% more stars, on lines that have none yet, so the tangle itself keeps its shape */
      var free = lines.filter(function (l) { return l.pulse < 0; }), more = Math.round((N - free.length) * 0.2);
      for (i = 0; i < more; i++) free.splice(Math.floor(rnd() * free.length), 1)[0].pulse = rnd();
      ship.size(); paint();
    }
    function paint() {
      var a = css('--c-tangle'), b = css('--c-order'), d = css('--c-star'), light = root.dataset.theme === 'light';
      grad = c.createLinearGradient(0, 0, W, 0);
      grad.addColorStop(0, 'rgba(' + a + ',0.15)'); grad.addColorStop(0.16, 'rgba(' + a + ',' + (light ? 0.75 : 0.7) + ')');
      grad.addColorStop(0.42, 'rgba(' + a + ',0.65)'); grad.addColorStop(0.58, 'rgba(' + b + ',0.9)'); grad.addColorStop(1, 'rgba(' + b + ',0.55)');
      colors = d; if (!raf) draw();
    }
    /* ---------- A small rocket that leaves from behind the portrait ----------
       Two routes take turns: the first goes left, flies across the name and comes out through the opening of the n,
       the second goes right, crosses the name the other way and threads the hole of the p. Three layers let it pass
       behind the portrait, behind the letters and in front of them. */
    var ship = (function () {
      var host = $('.hero__in'), photo = $('.hero__photo'), pic = $('img', photo), words = $$('.hero__name > span');
      var cs = ['back', 'mid', 'front'].map(function (k) { var e = document.createElement('canvas'); e.className = 'ship ship--' + k; e.setAttribute('aria-hidden', 'true'); photo.after(e); return e; });
      var g = cs.map(function (e) { return e.getContext('2d'); }), dirty = [false, false, false];
      var BACK = 0, MID = 1, FRONT = 2, GAP = 3, routes = [], puffs = [], turn = 0, wait = 1.6, at = -1, spill = 0, len = 36;

      /* points are [x, y, layer from here on]; a fourth value marks the gate, the line where the rocket comes out from behind a letter */
      function route(pts) {
        var out = [], i, k, n = 26;
        for (i = 0; i < pts.length - 1; i++) {
          var a = pts[Math.max(0, i - 1)], b = pts[i], d = pts[i + 1], e = pts[Math.min(pts.length - 1, i + 2)];
          var ta = Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])) || 1, tb = Math.sqrt(Math.hypot(d[0] - b[0], d[1] - b[1])) || 1, tc = Math.sqrt(Math.hypot(e[0] - d[0], e[1] - d[1])) || 1;
          var m1 = [0, 1].map(function (j) { return d[j] - b[j] + tb * ((b[j] - a[j]) / ta - (d[j] - a[j]) / (ta + tb)); });
          var m2 = [0, 1].map(function (j) { return d[j] - b[j] + tb * ((e[j] - d[j]) / tc - (e[j] - b[j]) / (tb + tc)); });
          for (k = 0; k < n; k++) {
            var s = k / n, s2 = s * s, s3 = s2 * s, h = [2 * s3 - 3 * s2 + 1, s3 - 2 * s2 + s, -2 * s3 + 3 * s2, s3 - s2];
            out.push({ x: h[0] * b[0] + h[1] * m1[0] + h[2] * d[0] + h[3] * m2[0], y: h[0] * b[1] + h[1] * m1[1] + h[2] * d[1] + h[3] * m2[1], z: b[2] });
          }
        }
        var end = pts[pts.length - 1]; out.push({ x: end[0], y: end[1], z: end[2] });
        /* even speed on the straights, slower through tight bends */
        var base = 130 + W * 0.17, dist = [], turnAt = [];
        for (i = 0; i < out.length; i++) {
          var p = out[Math.max(0, i - 1)], q = out[Math.min(out.length - 1, i + 1)]; out[i].r = Math.atan2(q.y - p.y, q.x - p.x);
          dist[i] = i ? Math.hypot(out[i].x - out[i - 1].x, out[i].y - out[i - 1].y) : 0;
        }
        for (i = 0; i < out.length; i++) { if (i) { while (out[i].r - out[i - 1].r > Math.PI) out[i].r -= 2 * Math.PI; while (out[i].r - out[i - 1].r < -Math.PI) out[i].r += 2 * Math.PI; } turnAt[i] = i ? Math.abs(out[i].r - out[i - 1].r) / (dist[i] || 1) : 0; }
        out[0].t = out[0].d = 0;
        for (i = 1; i < out.length; i++) {
          var sum = 0, cnt = 0; for (k = Math.max(1, i - 14); k <= Math.min(out.length - 1, i + 14); k++) { sum += turnAt[k]; cnt++; }
          out[i].d = out[i - 1].d + dist[i];
          out[i].t = out[i - 1].t + dist[i] / (base * clamp(1.15 - (sum / cnt) * 22, 0.42, 1));
        }
        pts.forEach(function (q, j) { if (q[3]) out.gate = out[j * n]; });
        return out;
      }
      /* is this spot close enough to the gate for the rocket to be half behind the letter and half in front? */
      function near(r, q) { return r.gate && Math.abs(q.d - r.gate.d) < len * 1.1; }
      function size() {
        var b = cv.getBoundingClientRect(), o = host.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
        cs.forEach(function (e, i) { e.style.left = b.left - o.left + 'px'; e.style.width = W + 'px'; e.style.height = H + 'px'; e.width = W * dpr; e.height = H * dpr; g[i].setTransform(dpr, 0, 0, dpr, 0, 0); });
        function letter(w, i) { var r = document.createRange(); r.setStart(w.firstChild, i); r.setEnd(w.firstChild, i + 1); var q = r.getBoundingClientRect(); return { l: q.left - b.left, r: q.right - b.left }; }
        var f = parseFloat(getComputedStyle(words[0]).fontSize), small = W < 760, top = $('h1', host).getBoundingClientRect().top - b.top;
        /* offsetTop ignores the entrance movement of the letters */
        var base1 = top + words[0].offsetTop + f * 0.8, base2 = top + words[1].offsetTop + f * 0.8, n = letter(words[0], 5), p = letter(words[1], 4), J = letter(words[0], 0), E = letter(words[1], 8), hx = p.l + f * 0.253, hy = base2 - f * 0.28, nx = n.l + f * 0.253;
        /* the part of the picture box that the portrait really fills; undo its entrance movement */
        var ph = photo.getBoundingClientRect(), pw = pic.offsetWidth, hh = Math.min(pic.offsetHeight, pw * pic.getAttribute('height') / pic.getAttribute('width')), cx = ph.left - b.left + ph.width / 2, bottom = ph.bottom - b.top;
        var on = function (u, v) { return [cx + (u - 0.5) * pw, bottom - hh * (1 - v)]; };
        len = small ? 25 : clamp(W * 0.025, 28, 38);
        if (small) {
          var s = on(0.346, 0.457), w = on(0.76, 0.41), c = f * 0.8, y = base1 - c * 0.42, gx = n.r + f * 0.3;
          routes = [
            route([on(0.5, 0.5).concat(BACK), s.concat(BACK), [s[0] * 0.55, s[1] + 18, BACK], [22, lerp(s[1], y, 0.45), BACK], [J.l - 10, lerp(s[1], y, 0.75), FRONT], [J.l + 4, y, FRONT], [lerp(J.l, n.l, 0.45), y + 8, FRONT], [n.l, y + 11, FRONT], [gx - 8, y + 13, FRONT], [gx + 10, y + 1, MID], [gx - 8, y - 10, MID], [nx, y - 5, FRONT, 1], [n.l - 8, y + 5, FRONT], [n.l, y + 20, FRONT], [nx + 6, y + 24, FRONT], [gx + 6, y + 22, FRONT], [lerp(gx, W, 0.45), base2 - c * 0.45, FRONT], [lerp(gx, W, 0.72), base2 - c * 0.5, FRONT], [W + 50, base1 - c * 0.2, FRONT]]),
            route([on(0.55, 0.5).concat(BACK), w.concat(BACK), [lerp(w[0], W, 0.6), w[1] + 26, BACK], [W - 10, lerp(w[1], base2, 0.4), BACK], [W - 9, lerp(w[1], base2, 0.7), FRONT], [E.r + 2, base2 - 4, FRONT], [lerp(p.r, E.r, 0.5), base2 + c * 0.08, FRONT], [hx + 22, base2 + 11, MID], [hx - 14, base2 + 12, MID], [hx - 38, base2 - 4, MID], [hx - 30, hy - 3, MID], [hx, hy - 4, FRONT, 1], [hx + 30, hy + 3, FRONT], [hx + 34, base2 - 2, FRONT], [hx + 8, base2 + 5, FRONT], [hx - 26, base2 - 4, FRONT], [lerp(J.l, p.l, 0.6), base2 - c * 0.32, FRONT], [lerp(J.l, p.l, 0.2), base2 - c * 0.22, FRONT], [-50, base2 - c * 0.75, FRONT]])
          ];
          return;
        }
        /* drawn on a 1615px wide screen: name from x 167 to 1448, capitals from y 432 to 582 */
        var k = (E.r - J.l) / 1286, X = function (x) { return J.l + (x - 164) * k; }, Y = function (y) { return base1 + (y - 582) * k; };
        var leave = function (x0, y0, x1, y1, o) { return function (x, y, z) { return [lerp(o[0], X(x1), (x - x0) / (x1 - x0)), lerp(o[1], Y(y1), (y - y0) / (y1 - y0)), z]; }; };
        var A = leave(685, 277, 143, 462, on(0.346, 0.457)), B = leave(1118, 348, 1480, 520, on(0.89, 0.6)), T = function (x, y, z) { return [X(x), Y(y), z]; };
        routes = [
          route([A(790, 300, BACK), A(685, 277, BACK), A(600, 292, BACK), A(500, 314, BACK), A(415, 332, BACK), A(365, 357, BACK), A(285, 390, BACK), A(190, 418, BACK), A(152, 438, BACK), A(143, 462, FRONT), T(160, 485, FRONT), T(235, 501, FRONT), T(330, 516, FRONT), T(440, 532, FRONT), T(530, 546, FRONT), T(615, 552, FRONT), T(652, 530, MID), T(626, 506, MID), [nx, Y(512), FRONT, 1], T(520, 526, FRONT), T(512, 556, FRONT), T(552, 575, FRONT), T(630, 572, FRONT), T(700, 575, FRONT), T(780, 600, FRONT), T(880, 617, FRONT), T(945, 592, FRONT), T(1015, 545, FRONT), T(1085, 490, FRONT), T(1170, 459, FRONT), T(1260, 446, FRONT), T(1430, 438, FRONT), [Math.max(W + 60, X(1675)), Y(433), FRONT]]),
          route([on(0.5, 0.56).concat(BACK), B(1118, 348, BACK), B(1215, 341, BACK), B(1330, 372, BACK), B(1400, 406, BACK), B(1452, 455, BACK), B(1480, 520, FRONT), T(1415, 566, FRONT), T(1310, 589, FRONT), T(1200, 618, FRONT), T(1130, 632, MID), T(1078, 634, MID), T(1036, 606, MID), T(1038, 556, MID), [hx, hy, FRONT, 1], T(1172, 540, FRONT), T(1186, 580, FRONT), T(1140, 606, FRONT), T(1070, 594, FRONT), T(1000, 558, FRONT), T(900, 538, FRONT), T(770, 529, FRONT), T(690, 553, FRONT), T(625, 578, FRONT), T(500, 571, FRONT), T(330, 552, FRONT), T(215, 527, FRONT), T(120, 484, FRONT), [Math.min(-60, X(0)), Y(452), FRONT]])
        ];
      }
      function where(r, t) {
        var lo = 0, hi = r.length - 1; if (t >= r[hi].t) return null;
        while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (r[mid].t <= t) lo = mid; else hi = mid; }
        var a = r[lo], b = r[hi], u = (t - a.t) / ((b.t - a.t) || 1); return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), r: lerp(a.r, b.r, u), d: lerp(a.d, b.d, u), z: a.z };
      }
      function rocket(c, p) {
        var s = len / 36, f = 0.75 + 0.25 * Math.sin(t * 38) + 0.12 * Math.sin(t * 61);
        c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.scale(s, s); c.lineJoin = 'round';
        var fl = c.createLinearGradient(-13, 0, -13 - 15 * f, 0); fl.addColorStop(0, '#fff6c9'); fl.addColorStop(0.4, '#ffc24a'); fl.addColorStop(1, 'rgba(255,96,40,0)');
        c.fillStyle = fl; c.beginPath(); c.moveTo(-12, -4); c.quadraticCurveTo(-17, -5, -13 - 16 * f, 0); c.quadraticCurveTo(-17, 5, -12, 4); c.fill();
        c.strokeStyle = 'rgba(8,14,34,.7)'; c.lineWidth = 1.2; c.fillStyle = '#e8323c';
        c.beginPath(); c.moveTo(-5, -6); c.quadraticCurveTo(-11, -8, -16, -12.5); c.lineTo(-13, -3); c.lineTo(-13, 3); c.lineTo(-16, 12.5); c.quadraticCurveTo(-11, 8, -5, 6); c.closePath(); c.fill(); c.stroke();
        var bd = c.createLinearGradient(0, -8, 0, 8); bd.addColorStop(0, '#ffffff'); bd.addColorStop(1, '#c5d2f4');
        c.fillStyle = bd; c.beginPath(); c.moveTo(-13, -4.5); c.quadraticCurveTo(-1, -10, 10, -5.4); c.quadraticCurveTo(16, -2.6, 19, 0); c.quadraticCurveTo(16, 2.6, 10, 5.4); c.quadraticCurveTo(-1, 10, -13, 4.5); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#e8323c'; c.beginPath(); c.moveTo(10, -5.4); c.quadraticCurveTo(16, -2.6, 19, 0); c.quadraticCurveTo(16, 2.6, 10, 5.4); c.quadraticCurveTo(12, 0, 10, -5.4); c.fill(); c.stroke();
        c.fillStyle = '#2f6bff'; c.beginPath(); c.arc(1.5, 0, 3.1, 0, 6.29); c.fill(); c.stroke();
        c.restore();
      }
      function step(dt) {
        var i, p = null; if (!routes.length) return;
        if (at < 0) { wait -= dt; if (wait <= 0) { at = 0; spill = 0; } }
        else {
          at += dt; p = where(routes[turn], at);
          if (!p) { at = -1; wait = GAP; turn = 1 - turn; }
          else for (spill += dt; spill > 0.008; spill -= 0.008) { /* spread the smoke along the path, whatever the frame rate */
            var b = where(routes[turn], Math.max(0, at - spill)) || p;
            var q = { x: b.x - Math.cos(b.r) * len * 0.5, y: b.y - Math.sin(b.r) * len * 0.5 }, G = routes[turn].gate, z = b.z;
            if (near(routes[turn], b)) z = (q.x - G.x) * Math.cos(G.r) + (q.y - G.y) * Math.sin(G.r) < 0 ? MID : FRONT;
            puffs.push({ x: q.x + (Math.random() - 0.5) * 3, y: q.y + (Math.random() - 0.5) * 3, z: z, a: spill / 0.6, s: len / 36 * (1.6 + Math.random() * 1.8) });
          }
        }
        for (i = 0; i < 3; i++) if (dirty[i]) { g[i].clearRect(0, 0, W, H); dirty[i] = false; }
        puffs = puffs.filter(function (q) { q.a += dt / 0.6; return q.a < 1; });
        puffs.forEach(function (q) { var c = g[q.z], e = 1 - q.a; dirty[q.z] = true; c.fillStyle = 'rgba(255,' + Math.round(120 + 110 * e) + ',' + Math.round(60 + 90 * e) + ',' + 0.6 * e * e + ')'; c.beginPath(); c.arc(q.x, q.y, q.s * (0.35 + 0.65 * e), 0, 6.29); c.fill(); });
        if (p && near(routes[turn], p)) { /* threading the letter: the tail is still behind it while the nose is already in front */
          [MID, FRONT].forEach(function (z) {
            var c = g[z], G = routes[turn].gate; c.save(); c.translate(G.x, G.y); c.rotate(G.r); c.beginPath(); c.rect(z === MID ? -200 : 0, -100, 200.5, 200); c.rotate(-G.r); c.translate(-G.x, -G.y); c.clip();
            rocket(c, p); c.restore(); dirty[z] = true;
          });
        } else if (p) { rocket(g[p.z], p); dirty[p.z] = true; }
      }
      return { size: size, step: step };
    })();
    function point(l, p, out) {
      var top = bandTop, bot = bandBot, mid = (top + bot) / 2, half = (bot - top) / 2;
      var m = 1 - smooth(0.30, 0.55, p), y0 = top + l.u * (bot - top), x = p * W * 1.04 - W * 0.02;
      if (m > 0 && ptr.on > 0.01) { var dx = x - ptr.x, dy = y0 - ptr.y; m *= 1 - ptr.on * Math.exp(-(dx * dx) / 26000 - (dy * dy) / 60000); }
      if (m > 0) {
        var yt = mid + half * l.k * (0.62 * Math.sin(p * l.f * 2 + l.a + t * l.w) + 0.42 * Math.sin(p * l.g * 2 + l.b - t * l.w * 0.8));
        x += m * W * 0.055 * Math.sin(p * l.g * 2.4 + l.d + t * l.w * 0.7);
        y0 = lerp(y0, yt, m);
      }
      out.x = x; out.y = y0; return out;
    }
    var o = { x: 0, y: 0 };
    /* four-pointed star with curved sides */
    function star(x, y, r, turn, thin) {
      var k = r * (thin || 0.16); c.save(); c.translate(x, y); if (turn) c.rotate(turn); c.beginPath(); c.moveTo(0, -r);
      c.quadraticCurveTo(k, -k, r, 0); c.quadraticCurveTo(k, k, 0, r);
      c.quadraticCurveTo(-k, k, -r, 0); c.quadraticCurveTo(-k, -k, 0, -r); c.fill(); c.restore();
    }
    function draw() {
      c.clearRect(0, 0, W, H); c.lineWidth = 1.15; c.lineJoin = 'round'; c.strokeStyle = grad;
      for (var i = 0; i < N; i++) {
        c.beginPath();
        var px = 0, py = 0;
        for (var s = 0; s <= S; s++) {
          point(lines[i], s / S, o);
          if (!s) c.moveTo(o.x, o.y); else c.quadraticCurveTo(px, py, (px + o.x) / 2, (py + o.y) / 2);
          px = o.x; py = o.y;
        }
        c.lineTo(px, py); c.stroke();
      }
      for (i = 0; i < N; i++) {
        var l = lines[i]; if (l.pulse < 0) continue;
        var q = l.pulse, p = 0.52 + q * 0.5; point(l, p, o);
        var on = smooth(0, 0.12, q), tw = 0.5 + 0.5 * Math.sin(t * 2.2 + l.a), h = l.h, x = o.x, y = o.y;
        l.x = x; l.y = y; l.on = on;
        var r = (W < 760 ? 6 : 7.5) * (0.82 + 0.3 * tw) * (1 + 0.85 * h);
        /* soft light around the star; brighter and wider while the pointer is on it */
        var gr = r * (1.7 + 2.6 * h), g = c.createRadialGradient(x, y, 0, x, y, gr);
        g.addColorStop(0, 'rgba(' + colors + ',' + on * (0.2 + 0.12 * tw + 0.45 * h) + ')'); g.addColorStop(0.45, 'rgba(' + colors + ',' + on * (0.06 + 0.16 * h) + ')'); g.addColorStop(1, 'rgba(' + colors + ',0)');
        c.fillStyle = g; c.beginPath(); c.arc(x, y, gr, 0, 6.29); c.fill();
        if (h > 0.01) { c.fillStyle = 'rgba(' + colors + ',' + on * h * (0.55 + 0.25 * Math.sin(t * 7)) + ')'; star(x, y, r * (1.5 + 0.18 * Math.sin(t * 7)), 0.785 + t * 0.5, 0.05); star(x, y, r * 1.9, 0, 0.05); }
        c.fillStyle = 'rgba(' + colors + ',' + on + ')'; star(x, y, r);
        if (h > 0.01) { c.fillStyle = 'rgba(255,255,255,' + on * h * 0.9 + ')'; star(x, y, r * 0.55); }
      }
    }
    /* each star eases towards lit while the pointer is close to it, and back again after */
    function glow(dt) {
      lit = false;
      for (var i = 0; i < N; i++) {
        var l = lines[i]; if (l.pulse < 0) continue;
        var dx = l.x - hov.x, dy = l.y - hov.y, hit = hov.on && l.on > 0.3 && dx * dx + dy * dy < 22 * 22 ? 1 : 0;
        l.h += (hit - l.h) * (1 - Math.exp(-dt * (hit ? 16 : 6)));
        if (l.h < 0.002) l.h = 0; else lit = true;
        if (!paused) l.pulse = (l.pulse + dt * l.sp * (1 - 0.8 * l.h)) % 1; /* a lit star slows down so it can be enjoyed */
      }
    }
    function loop(now) {
      raf = 0; if ((paused && !hov.on && !lit) || !seen || document.hidden) return;
      var dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; if (!paused) { t += dt; ship.step(dt); } glow(dt);
      ptr.x += (ptr.tx - ptr.x) * 0.12; ptr.y += (ptr.ty - ptr.y) * 0.12; ptr.on += (ptr.ton - ptr.on) * 0.06;
      draw(); raf = requestAnimationFrame(loop);
    }
    function go() { if (!raf && (!paused || hov.on) && seen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } }
    function label() { btn.classList.toggle('is-paused', paused); btn.setAttribute('aria-label', paused ? 'Play the background animation' : 'Pause the background animation'); }
    btn.addEventListener('click', function () { paused = !paused; label(); go(); });
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      $('.hero').addEventListener('pointermove', function (e) { var b = cv.getBoundingClientRect(); ptr.tx = e.clientX - b.left; ptr.ty = e.clientY - b.top; hov.x = ptr.tx; hov.y = ptr.ty; if (!hov.on) { hov.on = true; go(); } if (ptr.ton === 0 && ptr.on < 0.05) { ptr.x = ptr.tx; ptr.y = ptr.ty; } ptr.ton = 1; });
      $('.hero').addEventListener('pointerleave', function () { ptr.ton = 0; hov.on = false; });
    }
    new IntersectionObserver(function (e) { seen = e[0].isIntersecting; go(); }).observe(cv);
    document.addEventListener('visibilitychange', go);
    var rw = 0; window.addEventListener('resize', function () { if (window.innerWidth !== rw || window.innerWidth > 760) { rw = window.innerWidth; size(); } });
    redraw.push(paint); label(); size(); go();
    if (document.fonts) document.fonts.ready.then(size);
  })();

  /* ---------- WARM: the linear programme, solved as the slider moves ---------- */
  (function () {
    /* name, unit cost, unit revenue, 2026 forecast demand. Ordered by revenue per euro of cost. */
    var P = [['Green V-Neck', 90, 725, 925], ['Brown V-Neck', 100, 750, 991], ['Green Round-Neck', 115, 795, 1019], ['Brown High-Neck', 150, 995, 1318], ['Brown Round-Neck', 125, 825, 1158], ['Green High-Neck', 140, 895, 1272]];
    var input = $('#budget'), box = $('#bars'), max = 1318, rows = P.map(function (p) {
      var d = document.createElement('div'); d.className = 'bar';
      d.innerHTML = '<span>' + p[0] + '</span><div class="bar__track"><i style="width:' + (p[3] / max * 100) + '%"></i><b></b></div><span class="bar__n"></span>';
      box.appendChild(d); return d;
    });
    function run() {
      var B = +input.value, left = B, rev = 0, units = 0, cut = [], none = [];
      P.forEach(function (p, i) {
        var n = Math.min(p[3], Math.floor(left / p[1])); left -= n * p[1]; rev += n * p[2]; units += n;
        if (n === 0) none.push(p[0]); else if (n < p[3]) cut.push(p[0]);
        $('b', rows[i]).style.transform = 'scaleX(' + (n / max) + ')';
        rows[i].lastChild.innerHTML = '<b>' + nf.format(n) + '</b> of ' + nf.format(p[3]);
      });
      input.style.setProperty('--p', ((B - input.min) / (input.max - input.min) * 100) + '%');
      input.setAttribute('aria-valuetext', euro(B));
      $('#budgetOut').textContent = euro(B);
      $('#warmRev').textContent = '€' + (rev / 1e6).toFixed(2) + 'm';
      $('#warmUnits').textContent = nf.format(units);
      $('#warmLeft').textContent = euro(left);
      var say = cut.length + none.length === 0 ? 'Every sweater in the forecast gets made. Demand is the limit, not money.'
        : (none.length ? '<b>' + none.reverse().join('</b> and <b>') + '</b> ' + (none.length > 1 ? 'are' : 'is') + ' dropped' + (cut.length ? ', and <b>' + cut[0] + '</b> is cut back.' : '.') : '<b>' + cut[0] + '</b> is cut first, because it earns the least per euro of cost.');
      $('#warmSay').innerHTML = say;
    }
    input.addEventListener('input', run); run();
  })();

  /* ---------- Trading simulator ---------- */
  (function () {
    var NS = 'http://www.w3.org/2000/svg', svg = $('#tradeSvg'), T = DATA.trade, cur = 'NOVA', stop = function () {}, vals, scale, hover = -1;
    var W, H, M = { l: 44, r: 8, t: 14, b: 24 }, n = T.NOVA.a.length;
    var facts = { NOVA: ['+72.6%', '+5.7%', '6.7%', '15.9%'], QBIT: ['+28.7%', '−81.3%', '33.0%', '87.0%'], VOLT: ['+111.2%', '−66.2%', '27.8%', '75.3%'], ZNTH: ['+29.3%', '+17.6%', '15.5%', '38.2%'] };
    var el = function (t, a) { var e = document.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); svg.appendChild(e); return e; };
    var ticks = [0, 1, 2].map(function () { return { l: el('line', { 'class': 'g' }), t: el('text', { 'class': 'ax', x: 0 }) }; });
    var d0 = el('text', { 'class': 'ax' }), d1 = el('text', { 'class': 'ax', 'text-anchor': 'end' });
    var lb = el('path', { 'class': 'lb' }), la = el('path', { 'class': 'la' }), hair = el('line', { 'class': 'hair', visibility: 'hidden' });
    var tb = el('text', { 'class': 'lab lab--b', 'text-anchor': 'end' }), ta = el('text', { 'class': 'lab', 'text-anchor': 'end' });
    d0.textContent = 'Day 1'; d1.textContent = 'Day 750';
    var X = function (i) { return M.l + i / (n - 1) * (W - M.l - M.r); }, Y = function (v) { return H - M.b - v / scale * (H - M.t - M.b); };
    var top = function (m) { return Math.max.apply(null, T[m].a.concat(T[m].b)) * 1.12; };
    var line = function (a) { return 'M' + a.map(function (v, i) { return X(i).toFixed(1) + ' ' + Y(v).toFixed(1); }).join('L'); };
    function draw() {
      la.setAttribute('d', line(vals.a)); lb.setAttribute('d', line(vals.b));
      var step = scale > 24000 ? 10000 : 10000;
      ticks.forEach(function (k, i) { var v = i * step, vis = v < scale; k.l.style.display = k.t.style.display = vis ? '' : 'none'; k.l.setAttribute('x1', M.l); k.l.setAttribute('x2', W - M.r); k.l.setAttribute('y1', Y(v)); k.l.setAttribute('y2', Y(v)); k.t.setAttribute('y', Y(v) + 5); k.t.textContent = v ? '$' + v / 1000 + 'k' : '$0'; });
      d0.setAttribute('x', M.l); d0.setAttribute('y', H - 2); d1.setAttribute('x', W - M.r); d1.setAttribute('y', H - 2);
      var i = hover < 0 ? n - 1 : hover, ya = Y(vals.a[i]), yb = Y(vals.b[i]), x = X(i), end = hover < 0 || x > W * 0.45;
      hair.setAttribute('visibility', hover < 0 ? 'hidden' : 'visible'); hair.setAttribute('x1', x); hair.setAttribute('x2', x); hair.setAttribute('y1', M.t); hair.setAttribute('y2', H - M.b);
      var A = 'Agent $' + nf.format(Math.round(vals.a[i])), B = 'Buy and hold $' + nf.format(Math.round(vals.b[i]));
      [[ta, ya - 12, A], [tb, yb + 22, B]].forEach(function (q) { q[0].setAttribute('x', hover < 0 ? W - M.r : x + (end ? -10 : 10)); q[0].setAttribute('text-anchor', end ? 'end' : 'start'); q[0].textContent = q[2]; });
      var a = ya - 12, b = yb + 22;
      if (hover < 0) { var f = Math.floor(n * 0.5); a = Math.min.apply(null, vals.a.slice(f).map(Y)) - 10; b = Math.max.apply(null, vals.b.slice(f).map(Y)) + 22; }
      if (b > H - M.b - 6) b = Math.min.apply(null, vals.b.slice(Math.floor(n * 0.5)).map(Y)) - 12; if (Math.abs(a - b) < 20) b = a + 20; if (a < 14) a = 14;
      ta.setAttribute('y', a); tb.setAttribute('y', b);
    }
    function set(m, jump) {
      cur = m; stop(); hover = -1; var to = T[m], s1 = top(m), f = facts[m];
      svg.setAttribute('aria-label', m + ' market. Agent ' + f[0] + ', buy and hold ' + f[1] + ' over 750 days');
      $('#tradeSay').innerHTML = 'On ' + m + ' the agent returned <b>' + f[0] + '</b> against ' + f[1] + ' for buying and holding. Its worst fall was ' + f[2] + ', against ' + f[3] + '.';
      if (jump || !vals) { vals = { a: to.a.slice(), b: to.b.slice() }; scale = s1; draw(); return; }
      var a = vals.a.slice(), b = vals.b.slice(), s0 = scale;
      stop = tween(520, function (e) { vals = { a: a.map(function (v, i) { return lerp(v, to.a[i], e); }), b: b.map(function (v, i) { return lerp(v, to.b[i], e); }) }; scale = lerp(s0, s1, e); draw(); });
    }
    function size() { svg.setAttribute('viewBox', '0 0 10 10'); var b = svg.parentNode.getBoundingClientRect(); W = b.width; H = Math.max(250, b.height); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('preserveAspectRatio', 'none'); if (vals) draw(); }
    svg.addEventListener('pointermove', function (e) { var b = svg.getBoundingClientRect(); hover = clamp(Math.round((e.clientX - b.left - M.l) / (W - M.l - M.r) * (n - 1)), 0, n - 1); draw(); });
    svg.addEventListener('pointerleave', function () { hover = -1; draw(); });
    var bs = $$('#markets button'); bs.forEach(function (b) { b.addEventListener('click', function () { press(bs, b); set(b.textContent); }); });
    window.addEventListener('resize', size); size(); set('NOVA', true);
  })();

  /* ---------- Theft: one circle per Garda station ---------- */
  (function () {
    var cv = $('#stations'), c = cv.getContext('2d'), tip = $('#stTip'), G = DATA.theft, W, H, k, cx, cy, year = 0, at = 0, stop = function () {}, hit = null, col, played = false, timer;
    var total = [68207, 51508, 46810, 65955], say = [
      '<b>68,207</b> thefts recorded in 2019. The 41 Dublin stations hold 54% of them.',
      '<b>51,508</b> in 2020, down 24.5%. Shops were shut and people stayed home.',
      '<b>46,810</b> in 2021, down another 9.1%. The lowest of the four years.',
      '<b>65,955</b> in 2022, up 40.9% once restrictions ended. Still 3.3% below 2019.'];
    var R = function (v) { return v <= 0 ? 0.8 : Math.max(1.1, Math.sqrt(v) * 0.92); };
    var radius = function (s) { var i = Math.floor(at), f = at - i, a = R(s[3 + i]); return f ? lerp(a, R(s[3 + Math.min(3, i + 1)]), f) : a; };
    function size() {
      var b = cv.parentNode.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2), gap = 46, need = 2 * (G[0].r + G[1].r) + gap, rm = Math.max(G[0].r, G[1].r);
      W = b.width; H = b.height; cv.width = W * dpr; cv.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (W < 520) { k = Math.min(W / (2 * rm), (H - 80) / (2 * (G[0].r + G[1].r))); cx = [W / 2, W / 2]; cy = [30 + G[0].r * k, 72 + (2 * G[0].r + G[1].r) * k]; draw(); return; }
      k = Math.min(W / need, (H - 34) / (2 * rm));
      var x0 = (W - need * k) / 2, mid = 30 + (H - 30) / 2; cx = [x0 + G[0].r * k, x0 + (2 * G[0].r + gap + G[1].r) * k]; cy = [mid, mid]; draw();
    }
    function theme() { col = { d: css('--dot-dublin'), r: css('--dot-region'), i: css('--ink'), m: css('--muted') }; if (W) draw(); }
    function draw() {
      c.clearRect(0, 0, W, H);
      G.forEach(function (g, q) {
        c.fillStyle = q ? col.r : col.d; c.beginPath();
        g.s.forEach(function (s) { var r = Math.max(0.7, radius(s) * k), x = cx[q] + s[1] * k, y = cy[q] + s[2] * k; c.moveTo(x + r, y); c.arc(x, y, r, 0, 6.2832); });
        c.fill();
        c.fillStyle = col.i; c.font = '600 15px "DM Sans", sans-serif'; c.textAlign = 'center'; c.fillText(q ? 'Rest of Ireland, 523 stations' : 'Dublin, 41 stations', cx[q], Math.max(16, cy[q] - g.r * k - 12));
      });
      if (hit) { var s = hit.s, r = Math.max(3, radius(s) * k) + 2; c.strokeStyle = col.i; c.lineWidth = 2; c.beginPath(); c.arc(cx[hit.q] + s[1] * k, cy[hit.q] + s[2] * k, r, 0, 6.2832); c.stroke(); }
    }
    var bs = $$('#years button');
    function set(y, jump) {
      year = y; press(bs, bs[y]); $('#theftSay').innerHTML = say[y]; stop(); var a = at;
      if (jump) { at = y; draw(); } else stop = tween(700, function (e) { at = lerp(a, y, e); draw(); });
      if (hit) label();
    }
    function label() { tip.textContent = ''; var b = document.createElement('b'); b.textContent = hit.s[0]; tip.appendChild(b); tip.appendChild(document.createElement('br')); tip.appendChild(document.createTextNode(nf.format(hit.s[3 + year]) + ' thefts in ' + (2019 + year))); }
    cv.addEventListener('pointermove', function (e) {
      var b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, best = null, bd = 1e9;
      G.forEach(function (g, q) { g.s.forEach(function (s) { var d = Math.hypot(cx[q] + s[1] * k - x, cy[q] + s[2] * k - y) - Math.max(2, radius(s) * k); if (d < bd) { bd = d; best = { q: q, s: s }; } }); });
      hit = bd < 7 ? best : null; cv.style.cursor = hit ? 'pointer' : ''; tip.hidden = !hit;
      if (hit) { label(); var w = tip.offsetWidth; tip.style.transform = 'translate(' + clamp(x - w / 2, 0, W - w) + 'px,' + Math.max(0, y - tip.offsetHeight - 16) + 'px)'; }
      draw();
    });
    cv.addEventListener('pointerleave', function () { hit = null; tip.hidden = true; draw(); });
    bs.forEach(function (b, i) { b.addEventListener('click', function () { played = true; clearTimeout(timer); set(i); }); });
    /* Plays the four years once when the chart is first seen. */
    new IntersectionObserver(function (e, ob) {
      if (!e[0].isIntersecting || played) return; played = true; ob.disconnect(); if (reduce.matches) return;
      var y = 0; (function next() { timer = setTimeout(function () { set(++y); if (y < 3) next(); }, y ? 1900 : 1200); })();
    }, { threshold: 0.6 }).observe(cv);
    redraw.push(theme); theme(); window.addEventListener('resize', size); size(); set(0, true);
    if (document.fonts) document.fonts.ready.then(draw);
  })();

  /* ---------- Work experience: two small scenes standing on the line above the projects ----------
     Alam Sutera: buildings and trees come up and go again. Freeport: a mining truck drives to and fro.
     Whatever is under the pointer waits and grows a little. */
  (function () {
    var paused = reduce.matches, buttons = [], all = [], TAU = Math.PI * 2, rnd = function (a, b) { return a + Math.random() * (b - a); };
    var DARK = { wall: ['#1b2848', '#22335d', '#182240'], edge: '#40558c', off: '#31446f', lit: '#ffe08a', leaf: ['#2c7656', '#3a9069', '#4ba67c'], trunk: '#7a5d47', dust: '146,157,184' };
    var LIGHT = { wall: ['#c6d0e6', '#b5c3e1', '#d2daeb'], edge: '#8294bf', off: '#f3f6fc', lit: '#f2b22e', leaf: ['#4d9f78', '#62b18a', '#3b8a64'], trunk: '#8b6a50', dust: '120,130,155' };

    function scene(job, build) {
      var cv = document.createElement('canvas'), c = cv.getContext('2d'), more = $('.more', job), btn = document.createElement('button'), H = 150, G = H - 1;
      var s = { c: c, W: 0, G: G, pal: DARK, hit: null, on: false }, raf = 0, last = 0, seen = false, ptr = { x: 0, y: 0, on: false, until: 0 }, lines = [], show = false;
      cv.className = 'scene'; cv.setAttribute('aria-hidden', 'true'); btn.type = 'button'; btn.className = 'icon-btn hero__pause scene__pause'; btn.innerHTML = $('#pause').innerHTML;
      job.appendChild(cv); more.before(btn); buttons.push(btn);
      /* how high something may stand between x0 and x1 before it meets the text above */
      s.cap = function (x0, x1) { var m = H - 12; lines.forEach(function (l) { if (l[0] + 12 > x0 + s.X && l[2] > 0) m = Math.min(m, l[1] - 8); }); return m; };
      var part = build(s);
      function size() {
        var o = job.getBoundingClientRect(), d = more.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2), low = 0; lines = [];
        $$('.job__text > *', job).forEach(function (n) { var r = document.createRange(); r.selectNodeContents(n); Array.prototype.forEach.call(r.getClientRects(), function (q) { var up = d.top - q.bottom; lines.push([q.right - o.left, up, q.width]); if (up < 66) low = Math.max(low, q.right - o.left); }); });
        /* beside the text on a wide screen, in a row of its own below it on a narrow one */
        var row = window.innerWidth <= 900, X = row ? 0 : Math.max(low + 34, o.width - 580), w = o.width - X; show = w >= 260; cv.hidden = btn.hidden = !show; if (!show) return;
        s.X = X; cv.style.left = X + 'px'; cv.style.top = d.top - o.top - G + 'px'; cv.style.width = w + 'px'; cv.style.height = H + 'px'; btn.style.top = d.top - o.top - (row ? 104 : 140) + 'px';
        cv.width = w * dpr; cv.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0); s.pal = root.dataset.theme === 'light' ? LIGHT : DARK;
        if (Math.abs(w - s.W) > 1) { s.W = w; s.hit = null; part.reset(paused); } paint();
      }
      function paint() { c.clearRect(0, 0, s.W, H); part.draw(); }
      function loop(now) {
        raf = 0; if (!seen || !show || document.hidden) return;
        var dt = Math.min(0.04, (now - last) / 1000 || 0.016); last = now; if (ptr.until && now > ptr.until) { ptr.on = false; ptr.until = 0; }
        s.hit = ptr.on && ptr.y < G + 4 ? part.pick(ptr.x, ptr.y, s.hit) : null;
        var busy = part.step(dt, paused); paint(); if (!paused || busy || ptr.on) raf = requestAnimationFrame(loop);
      }
      s.go = function () { if (!raf && seen && show && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };
      function aim(e) { var b = cv.getBoundingClientRect(); ptr.x = e.clientX - b.left; ptr.y = e.clientY - b.top; var was = ptr.on; ptr.on = ptr.x > -10 && ptr.y > 0 && ptr.y < G + 4; if (ptr.on || was) s.go(); }
      job.addEventListener('pointermove', function (e) { if (show && e.pointerType !== 'touch') { ptr.until = 0; aim(e); } });
      job.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') ptr.on = false; });
      job.addEventListener('click', function (e) { if (show && e.pointerType === 'touch') { aim(e); ptr.until = performance.now() + 3000; } });
      btn.addEventListener('click', function () { paused = !paused; label(); all.forEach(function (a) { a.go(); }); });
      new IntersectionObserver(function (e) { seen = e[0].isIntersecting; s.go(); }).observe(cv);
      document.addEventListener('visibilitychange', s.go); window.addEventListener('resize', function () { size(); s.go(); }); redraw.push(function () { size(); });
      size(); if (document.fonts) document.fonts.ready.then(function () { size(); s.go(); }); all.push(s); s.part = part;
    }
    function label() { buttons.forEach(function (b) { b.classList.toggle('is-paused', paused); b.setAttribute('aria-label', paused ? 'Play the small animations' : 'Pause the small animations'); }); }

    /* small loose pieces: leaves drift, stones drop and bounce */
    function bits(s) {
      var list = [];
      return {
        add: function (b) { b.t = 0; list.push(b); },
        step: function (dt) {
          list = list.filter(function (b) {
            b.t += dt; if (b.down) { b.rest = (b.rest || 0) + dt; return b.rest < 0.9; }
            if (b.leaf) { b.x += (Math.sin(b.t * 4 + b.p) * 16 + b.vx) * dt; b.y += b.vy * dt; b.r += dt * b.vr; if (b.y > s.G - 1.5) { b.y = s.G - 1.5; b.down = 1; } }
            else { b.vy += 420 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt; if (b.y > s.G - b.s) { b.y = s.G - b.s; if (b.vy > 60) { b.vy *= -0.34; b.vx *= 0.6; } else b.down = 1; } }
            return true;
          }); return list.length > 0;
        },
        draw: function () {
          var c = s.c; list.forEach(function (b) {
            c.save(); c.globalAlpha = b.down ? 1 - (b.rest || 0) / 0.9 : Math.min(1, b.t * 8); c.translate(b.x, b.y); c.rotate(b.r); c.fillStyle = b.c; c.beginPath();
            if (b.leaf) c.ellipse(0, 0, 3, 1.5, 0, 0, TAU); else { c.moveTo(-b.s, b.s * 0.3); c.lineTo(-b.s * 0.4, -b.s); c.lineTo(b.s * 0.7, -b.s * 0.7); c.lineTo(b.s, b.s * 0.4); c.lineTo(b.s * 0.1, b.s); } c.fill(); c.restore();
          });
        }
      };
    }

    /* ----- buildings and trees ----- */
    function town(s) {
      var items = [], loose = bits(s), IN = 1, OUT = 0.75;
      function fresh(m) {
        var n = items.length || 1, dome = 0.6 + 0.4 * Math.sin(Math.PI * (m.i + 0.5) / n), x = (m.i + 0.5) * s.W / m.n + rnd(-6, 6);
        m.x = x; m.seed = Math.random() * 10; m.col = Math.floor(rnd(0, 3)); m.stay = rnd(10, 15); m.gone = rnd(2.5, 5); m.g = m.vg = 0; m.left = 0;
        if (m.tree) { m.h = rnd(34, 48) * (0.75 + 0.25 * dome); m.w = m.h * 0.62; m.kind = Math.floor(rnd(0, 3)); }
        else { m.kind = (m.kind + 1 + Math.floor(rnd(0, 2))) % 4; if (m.kind === 3 && items.some(function (q) { return q !== m && !q.tree && q.kind === 3 && q.t > 0; })) m.kind = Math.floor(rnd(0, 3)); m.cols = m.kind === 3 ? 2 : Math.floor(rnd(3, 5)); m.w = m.kind === 3 ? 34 : m.cols * 10 + 6; m.h = m.kind === 3 ? 34 : rnd(62, 94) * dome; m.h = Math.min(m.h, (s.cap(x - m.w / 2 - 6, x + m.w / 2) - 6) / 1.13); }
      }
      function reset(still) {
        var n = clamp(Math.floor(s.W / (s.W < 420 ? 66 : 78)), 4, 7), i; items = [];
        for (i = 0; i < n; i++) items.push({ i: i, n: n, tree: i % 2 === 0, kind: i, t: 0 });
        items.forEach(function (m) { fresh(m); m.t = still ? 3 : -0.25 - 0.32 * ((m.i * 3) % n); m.stay = still ? 60 : 3.5 + 2.1 * ((m.i * 3) % n); }); /* they leave one at a time, never together */
      }
      function up(m) { var out = IN + m.stay; return m.t < 0 ? 0 : m.t < IN ? m.t / IN : m.t < out ? 1 : m.t < out + OUT ? 1 - (m.t - out) / OUT : 0; }
      function tree(m, c) {
        var u = up(m), e = u <= 0 ? 0 : m.t < IN ? 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2) : u * u * (3 - 2 * u); if (e <= 0.01) return;
        var L = s.pal.leaf, h = m.h, w = m.w, sway = Math.sin(m.age * 1.3 + m.seed) * 0.025;
        c.save(); c.globalAlpha = Math.min(1, u * 3); c.translate(m.x, s.G); c.scale(e * (1 + 0.13 * m.g), e * (1 + 0.32 * m.g)); c.transform(1, 0, -sway, 1, 0, 0);
        c.fillStyle = s.pal.trunk; c.beginPath(); c.moveTo(-2.4, 0); c.lineTo(-1.5, -h * 0.5); c.lineTo(1.5, -h * 0.5); c.lineTo(2.4, 0); c.fill();
        var blob = function (x, y, r, k) { c.fillStyle = L[k]; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
        if (m.kind === 0) { blob(-w * 0.24, -h * 0.5, w * 0.3, 0); blob(w * 0.25, -h * 0.52, w * 0.29, 0); blob(0, -h * 0.7, w * 0.42, 1); blob(-w * 0.1, -h * 0.79, w * 0.22, 2); }
        else if (m.kind === 1) { for (var k = 0; k < 3; k++) { var y = -h * (0.24 + k * 0.23), q = w * (0.5 - k * 0.1); c.fillStyle = L[k]; c.beginPath(); c.moveTo(-q, y); c.quadraticCurveTo(0, y + 4, q, y); c.lineTo(0, y - h * 0.33); c.fill(); } }
        else { c.fillStyle = L[0]; c.beginPath(); c.ellipse(0, -h * 0.63, w * 0.34, h * 0.37, 0, 0, TAU); c.fill(); c.fillStyle = L[1]; c.beginPath(); c.ellipse(-w * 0.07, -h * 0.68, w * 0.22, h * 0.27, 0, 0, TAU); c.fill(); }
        c.restore();
      }
      function house(m, c) {
        var u = up(m), e = u * u * (3 - 2 * u); if (e <= 0.01) return;
        var P = s.pal, w = m.w, h = m.h, k = 1 + 0.12 * m.g, i, j;
        /* it rises out of the ground, then the windows come on one by one */
        c.save(); c.beginPath(); c.rect(m.x - w, 0, w * 2, s.G); c.clip(); c.globalAlpha = Math.min(1, u * 2.5); c.translate(m.x, s.G); c.scale(k, k); c.translate(-w / 2, (1 - e) * h);
        c.fillStyle = P.wall[m.col]; c.strokeStyle = P.edge; c.lineWidth = 1; c.lineJoin = 'round';
        var box = function (x, y, a, b) { c.beginPath(); c.rect(x + 0.5, y + 0.5, a - 1, b); c.fill(); c.stroke(); }, top = -h, body = h;
        if (m.kind === 0) { c.beginPath(); c.moveTo(w * 0.5, -h); c.lineTo(w * 0.5, -h + 10); c.stroke(); body = h - 10; box(0, -body, w, body); box(w * 0.28, -body - 3, w * 0.44, 3); }
        else if (m.kind === 1) { body = h * 0.72; box(5, -h, w - 10, h); box(0, -body, w, body); }
        else if (m.kind === 2) { body = h - 9; c.beginPath(); c.moveTo(0.5, 0); c.lineTo(0.5, -h + 0.5); c.lineTo(w - 0.5, -body); c.lineTo(w - 0.5, 0); c.closePath(); c.fill(); c.stroke(); }
        else { body = h * 0.58; box(3, -body, w - 6, body); c.fillStyle = P.wall[(m.col + 1) % 3]; c.beginPath(); c.moveTo(0.5, -body); c.lineTo(w / 2, -h); c.lineTo(w - 0.5, -body); c.closePath(); c.fill(); c.stroke(); }
        var gap = (w - m.cols * 5) / (m.cols + 1), rows = Math.max(1, Math.floor((body - 14) / 10)), n = 0;
        for (j = 0; j < rows; j++) for (i = 0; i < m.cols; i++, n++) {
          var r = Math.sin(m.seed * 91 + n * 12.9898) * 43758.5453; r -= Math.floor(r); var lit = r < 0.34 + 0.4 * m.g && m.t > IN * 0.8 + r * 4;
          c.fillStyle = lit ? P.lit : P.off; c.globalAlpha = Math.min(1, u * 2.5) * (lit ? 0.9 : 0.75); c.fillRect(gap + i * (5 + gap), -body + 6 + j * 10, 5, 5);
        }
        c.globalAlpha = Math.min(1, u * 2.5); c.fillStyle = P.edge; c.fillRect(w / 2 - 2.5, -6, 5, 6); c.restore();
      }
      return {
        reset: reset, items: function () { return items; },
        pick: function (x, y, old) {
          var found = null, test = function (m) { var pad = m === old ? 9 : 4; return up(m) > 0.6 && Math.abs(x - m.x) < m.w / 2 * (1 + 0.13 * m.g) + pad && y > s.G - m.h * (1 + 0.32 * m.g) - pad; };
          if (old && test(old)) return old; items.forEach(function (m) { if (test(m) && (!found || (m.tree && !found.tree))) found = m; }); return found;
        },
        step: function (dt, still) {
          var busy = false;
          items.forEach(function (m) {
            var on = m === s.hit, goal = on ? 1 : 0; m.age = (m.age || 0) + (still && !on ? 0 : dt);
            m.vg += ((goal - m.g) * 70 - m.vg * 13) * dt; m.g += m.vg * dt; if (!on && Math.abs(m.g) < 0.003 && Math.abs(m.vg) < 0.02) m.g = m.vg = 0; if (on || m.g) busy = true;
            if (on) { /* it waits, fully grown */
              if (m.t < IN) m.t = Math.min(IN, m.t + dt); else if (m.t > IN + m.stay) m.t = Math.max(IN + m.stay - 0.01, m.t - dt); else if (m.t > IN + m.stay - 1.5) m.t = IN + m.stay - 1.5;
              if (m.tree) { m.left -= dt; if (m.left <= 0) { m.fell = (m.fell || 0) + 1; m.left = m.fell < 8 ? rnd(0.06, 0.16) : rnd(0.7, 1.3); loose.add({ leaf: 1, x: m.x + rnd(-0.4, 0.4) * m.w, y: s.G - m.h * rnd(0.55, 1.1), vx: rnd(-7, 7), vy: rnd(20, 34), r: rnd(0, 6), vr: rnd(-3, 3), p: rnd(0, 6), c: s.pal.leaf[Math.floor(rnd(0, 3))] }); } }
            } else { m.fell = 0; m.left = 0; if (!still && !m.g) m.t += dt; }
            if (m.t > IN + m.stay + OUT + m.gone) { fresh(m); m.t = 0; }
          });
          return loose.step(dt) || busy;
        },
        draw: function () { items.forEach(function (m) { if (!m.tree) house(m, s.c); }); items.forEach(function (m) { if (m.tree) tree(m, s.c); }); loose.draw(); }
      };
    }

    /* ----- the mining truck ----- */
    function mine(s) {
      var T = { x: 0, dir: 1, v: 0, roll: 0, g: 0, vg: 0, wait: 0.5, age: 0, left: 0, fell: 0 }, loose = bits(s), dust = [], puff = 0, K = 0.9, HALF = 50, ROCK = ['#8d857f', '#a97a52', '#6f6a6c', '#bd8a5a'];
      function alpha() { var f = s.W < 420 ? 30 : 62; return T.wait > 0 ? 0 : smooth(HALF - 8, HALF + f, T.x) * (1 - smooth(s.W - HALF - f, s.W - HALF + 8, T.x)); }
      function wheel(c, x, r) {
        c.save(); c.translate(x, -r); c.fillStyle = '#20232d'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.strokeStyle = '#4b5162'; c.lineWidth = 1.2; c.stroke();
        c.rotate(T.roll / r); c.fillStyle = '#e0a527'; c.beginPath(); c.arc(0, 0, r * 0.5, 0, TAU); c.fill(); c.fillStyle = '#20232d'; for (var i = 0; i < 5; i++) { c.beginPath(); c.arc(Math.cos(i * TAU / 5) * r * 0.31, Math.sin(i * TAU / 5) * r * 0.31, 1.1, 0, TAU); c.fill(); } c.restore();
      }
      function poly(c, f, p) { c.fillStyle = f; c.beginPath(); for (var i = 0; i < p.length; i += 2) if (i) c.lineTo(p[i], p[i + 1]); else c.moveTo(p[i], p[i + 1]); c.closePath(); c.fill(); c.stroke(); }
      function truck(c) {
        var a = alpha(); if (a <= 0.01) return; var k = K * (1 + 0.14 * T.g), hum = Math.sin(T.age * 31) * (0.25 + 0.35 * T.g) + Math.sin(T.age * 7) * 0.5 * Math.min(1, T.v / 30);
        c.save(); c.globalAlpha = a; c.translate(T.x, s.G); c.scale(k * T.dir, k); c.lineJoin = 'round'; c.lineWidth = 1; c.strokeStyle = '#7a5512';
        c.save(); c.translate(0, hum * 0.6);
        poly(c, '#343946', [-40, -25, 44, -25, 47, -15, -36, -15]);
        poly(c, '#f2b632', [19, -24, 19, -40, 40, -40, 51, -32, 53, -15, 40, -15, 37, -24]); /* bonnet */
        poly(c, '#ffc94a', [21, -38, 21, -52, 37, -52, 41, -38]); poly(c, '#bfe0ff', [25, -41, 25, -49, 34.5, -49, 37, -41]);
        c.fillStyle = '#343946'; c.fillRect(46, -27, 6, 7); c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(50.5, -17.5, 1.9, 0, TAU); c.fill();
        c.strokeStyle = '#7a5512'; c.beginPath(); c.moveTo(42, -40); c.lineTo(42, -46); c.lineTo(50, -40); c.lineTo(50, -33); c.stroke();
        /* the bed tips on its back hinge */
        c.save(); c.translate(-34, -27); c.rotate(-0.13 * T.g); c.translate(34, 27);
        c.fillStyle = '#7d7672'; c.strokeStyle = '#5a5452'; c.beginPath(); c.moveTo(-46, -46); c.lineTo(-39, -54); c.lineTo(-31, -53); c.lineTo(-24, -61); c.lineTo(-13, -60); c.lineTo(-6, -64); c.lineTo(4, -58); c.lineTo(12, -56); c.lineTo(15, -46); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#b47f51'; [[-34, -51, 3], [-17, -56, 3.6], [-1, -57, 3], [7, -52, 2.4], [-25, -54, 2.2]].forEach(function (q) { c.beginPath(); c.arc(q[0], q[1], q[2], 0, TAU); c.fill(); });
        c.strokeStyle = '#7a5512'; poly(c, '#ffc53f', [-54, -43, -49, -49, 13, -51, 18, -58, 45, -60, 45, -56.5, 23, -54, 13, -28, -34, -26]);
        c.strokeStyle = 'rgba(122,85,18,.55)'; [-30, -16, -2].forEach(function (x) { c.beginPath(); c.moveTo(x, -49); c.lineTo(x + 3, -28); c.stroke(); });
        c.restore(); c.restore();
        wheel(c, -25, 13); wheel(c, 31, 13); c.restore();
      }
      function reset(still) { T.dir = 1; T.x = still ? s.W / 2 : HALF; T.v = 0; T.wait = still ? 0 : 0.5; dust = []; }
      return {
        reset: reset, items: function () { return T; },
        pick: function (x, y, old) { var p = old ? 14 : 5, k = K * (1 + 0.14 * T.g); return alpha() > 0.35 && Math.abs(x - T.x) < 54 * k + p && y > s.G - 64 * k - p ? T : null; },
        step: function (dt, still) {
          var on = s.hit === T, moving = !still && !on; T.vg += (((on ? 1 : 0) - T.g) * 70 - T.vg * 13) * dt; T.g += T.vg * dt; if (!on && Math.abs(T.g) < 0.003 && Math.abs(T.vg) < 0.02) T.g = T.vg = 0;
          if (!still || on || T.g) T.age += dt;
          if (T.wait > 0) { if (!still) T.wait -= dt; }
          else {
            T.v += ((moving ? 44 : 0) - T.v) * (1 - Math.exp(-dt * (moving ? 1.8 : 7))); var d = T.v * dt; if (still && !on && T.v < 1) d = 0; T.x += d * T.dir; T.roll += d / K;
            if (T.dir > 0 ? T.x > s.W - HALF + 8 : T.x < HALF - 8) { T.dir *= -1; T.x = T.dir > 0 ? HALF - 7 : s.W - HALF + 7; T.v = 20; T.wait = 1.6; }
            puff -= d; if (puff < 0 && d > 0) { puff = 9; dust.push({ x: T.x - T.dir * 38 * K, y: s.G - 3, r: rnd(1.6, 3), t: 0, a: alpha() }); }
          }
          if (on) { T.left -= dt; if (T.left <= 0) { T.fell++; T.left = T.fell < 7 ? rnd(0.09, 0.2) : rnd(0.55, 1.1); var k = K * 1.14; loose.add({ x: T.x - T.dir * rnd(49, 55) * k, y: s.G - rnd(44, 50) * k, vx: -T.dir * rnd(8, 30), vy: rnd(-25, 10), s: rnd(1.6, 3.4), r: rnd(0, 6), vr: rnd(-8, 8), c: ROCK[Math.floor(rnd(0, 4))] }); } } else { T.fell = 0; T.left = 0.12; }
          dust = dust.filter(function (q) { q.t += dt; q.x -= T.dir * 5 * dt; q.y -= 5 * dt; return q.t < 1.1; });
          return loose.step(dt) || on || T.g !== 0 || dust.length > 0 || T.v > 1;
        },
        draw: function () { var c = s.c; dust.forEach(function (q) { c.fillStyle = 'rgba(' + s.pal.dust + ',' + 0.28 * q.a * (1 - q.t / 1.1) + ')'; c.beginPath(); c.arc(q.x, q.y, q.r + q.t * 5, 0, TAU); c.fill(); }); truck(c); loose.draw(); }
      };
    }
    var jobs = $$('.job--words'); scene(jobs[0], town); scene(jobs[1], mine); label();
  })();

  /* ---------- Published paper: closed books fall down the empty side ----------
     A book under the pointer opens and floats; let go and it closes and falls on. */
  (function () {
    var card = $('#paper'), box = $('#books'), c = box.getContext('2d'), btn = $('#booksPause'), links = $('.paper__links', card);
    var LOOK = [[13, 27, 74, '#ffe68a'], [244, 246, 253, '#1f5bea'], [232, 50, 60, '#ffffff'], [255, 223, 122, '#0d1b4a'], [169, 193, 255, '#0d1b4a']];
    var books = [], L = 0, R = 0, W = 0, end = 0, h = 0, last = 0, raf = 0, seen = false, paused = reduce.matches, ptr = { x: 0, y: 0, on: false, until: 0 }, held = null;

    function fresh(b) { b.x = b.home = L + (b.i + 0.5) * (R - L) / books.length + (Math.random() - 0.5) * 22; b.sp0 = 48 + Math.random() * 14; b.v = b.sp0; b.a = Math.random() * 6; }
    /* the free space is whatever the title and the text leave on the right, down to the buttons */
    function size() {
      var q = card.getBoundingClientRect(), r = document.createRange(), used = 0, dpr = Math.min(window.devicePixelRatio || 1, 2); W = q.width; h = q.height;
      box.width = W * dpr; box.height = h * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0);
      $$('h3, .meta, .paper__row p', card).forEach(function (n) { r.selectNodeContents(n); used = Math.max(used, r.getBoundingClientRect().right); });
      var l = used - q.left + 44, w = W - 40 - l, n = w < 190 ? 0 : clamp(Math.round(w / 112), 3, 5), k = links.getBoundingClientRect();
      var same = n === books.length && Math.abs(l - L) < 2 && Math.abs(W - 40 - R) < 2; L = l; R = W - 40; end = k.top - q.top; btn.hidden = !n; box.style.setProperty('--end', end + 'px'); if (same) { draw(); return; }
      held = null; books = [];
      for (var i = 0; i < n; i++) books.push({ i: i, look: LOOK[i % LOOK.length], o: 0, vo: 0, turn: 0 });
      books.forEach(function (b, i) { fresh(b); b.y = -50 + ((i * 2 + (n % 2 ? 1 : i >= n / 2 ? 1 : 0)) % n + 0.45) / n * (end + 90); }); draw();
    }
    /* One book in 3D: two halves hinged on the spine. Every corner is turned, put in perspective
       and filled in an order that is always right, because the front never turns away. */
    var BW = 62, BH = 44, PW = 58, PH = 41, D = 8, P = 640, RAD = Math.PI / 180;
    function paint(b) {
      var o = b.o, f = 1 - o, col = b.look, a = b.a;
      var ry = (f * (24 * Math.sin(a * 0.9) - 22) + o * 5 * Math.sin(a * 1.3)) * RAD, rx = (f * 16 * Math.sin(a * 0.7 + 1) - o * (15 + 4 * Math.sin(a * 1.1))) * RAD, rz = (f * 26 * Math.sin(a * 0.55 + b.i) + o * 3 * Math.sin(a)) * RAD;
      var cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz), k = 1 + 0.32 * o, X = b.x, Y = b.y + o * 5 * Math.sin(a * 1.7), shift = -BW / 2 * f;
      /* corner (x, y, z) of a part that is hinged at the spine by the angle h */
      function at(x, y, z, h) {
        var ch = Math.cos(h), sh = Math.sin(h), x1 = x * ch + z * sh + shift, z1 = z * ch - x * sh, x2 = x1 * cy + z1 * sy, z2 = z1 * cy - x1 * sy, y2 = y * cx - z2 * sx, z3 = y * sx + z2 * cx, q = k * P / (P - z3 * k);
        return [X + (x2 * cz - y2 * sz) * q, Y + (x2 * sz + y2 * cz) * q];
      }
      function path(pts) { c.beginPath(); pts.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.closePath(); }
      function area(p) { return (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]); }
      function flat(h, z, x0, y0, x1, y1) { return [at(x0, y0, z, h), at(x1, y0, z, h), at(x1, y1, z, h), at(x0, y1, z, h)]; }
      function shade(v) { return 'rgb(' + col.slice(0, 3).map(function (n) { return Math.round(n * v); }).join(',') + ')'; }
      function line(p, q, w, s) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); }
      function cover(h, z, front) {
        var r = 4, v = 1 - 0.06 * Math.abs(Math.sin(ry + h)) - (front ? 0 : 0.14), e = [at(0, -BH, z, h), at(BW - r, -BH, z, h), at(BW - 1.2, -BH + 1.2, z, h), at(BW, -BH + r, z, h), at(BW, BH - r, z, h), at(BW - 1.2, BH - 1.2, z, h), at(BW - r, BH, z, h), at(0, BH, z, h)];
        c.fillStyle = c.strokeStyle = shade(v); c.lineWidth = 1; path(e); c.fill(); c.stroke();
        if (!front) return;
        c.fillStyle = 'rgba(0,0,0,.2)'; path(flat(h, z, 0, -BH, 4.5, BH)); c.fill(); line(at(5, -BH, z, h), at(5, BH, z, h), 1, 'rgba(255,255,255,.22)');
        c.globalAlpha = 0.6; c.strokeStyle = col[3]; c.lineWidth = 1.1; path(flat(h, z, 13, -34, 54, 34)); c.stroke(); c.globalAlpha = 1;
        var st = [], n; for (n = 0; n < 8; n++) { var g = n * Math.PI / 4, l = n % 2 ? 3.4 : 13; st.push(at(33.5 + Math.sin(g) * l, -Math.cos(g) * l, z, h)); }
        c.fillStyle = col[3]; path(st); c.fill();
      }
      /* the paper: its edges where they face us, with a few lines for the sheets */
      function edges(h, z0, z1) {
        var sides = [[at(PW, -PH, z1, h), at(PW, -PH, z0, h), at(PW, PH, z0, h), at(PW, PH, z1, h), '#f1e8cd'], [at(0, PH, z1, h), at(PW, PH, z1, h), at(PW, PH, z0, h), at(0, PH, z0, h), '#e0d5b3'], [at(0, -PH, z0, h), at(PW, -PH, z0, h), at(PW, -PH, z1, h), at(0, -PH, z1, h), '#fbf5e2']];
        sides.forEach(function (q, n) {
          if (area(q) <= 0) return; c.fillStyle = c.strokeStyle = q[4]; c.lineWidth = 0.7; path(q.slice(0, 4)); c.fill(); c.stroke();
          for (var i = 1; i < 4; i++) { var z = lerp(z0, z1, i / 4); if (n) line(at(0, n === 1 ? PH : -PH, z, h), at(PW, n === 1 ? PH : -PH, z, h), 0.6, 'rgba(120,100,50,.35)'); else line(at(PW, -PH, z, h), at(PW, PH, z, h), 0.6, 'rgba(120,100,50,.35)'); }
        });
      }
      function page(h, z, title) {
        var q = flat(h, z, 0, -PH, PW, PH), g = c.createLinearGradient(q[0][0], q[0][1], q[1][0], q[1][1]), i; g.addColorStop(0, '#d9cfb2'); g.addColorStop(0.17, '#fbf6e6'); g.addColorStop(1, '#fffdf5');
        c.fillStyle = g; c.strokeStyle = '#d8cfb4'; c.lineWidth = 0.6; path(q); c.fill(); c.stroke();
        if (title) { c.fillStyle = col[0] > 240 && col[2] > 200 ? col[3] : shade(0.95); path(flat(h, z, 11, -31, 37, -25)); c.fill(); }
        for (i = title ? 2 : 0; i < 10; i++) line(at(11, -29 + i * 6.4, z, h), at(i % 5 === 4 ? 34 : 49, -29 + i * 6.4, z, h), 1.3, 'rgba(40,52,90,.42)');
      }
      if (o > 0.01) { var gl = c.createRadialGradient(X, Y, 0, X, Y, 150); gl.addColorStop(0, 'rgba(255,255,255,' + 0.42 * clamp(o, 0, 1) + ')'); gl.addColorStop(0.5, 'rgba(255,255,255,' + 0.13 * clamp(o, 0, 1) + ')'); gl.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gl; c.fillRect(X - 150, Y - 150, 300, 300); }
      var hr = -9 * o * RAD, hl = -171 * o * RAD, u = smooth(0.25, 0.8, b.turn % 1), hm = -(10.5 + 159 * u) * o * RAD, over = hl + ry < -Math.PI / 2, leafOver = hm + ry < -Math.PI / 2;
      c.lineJoin = 'round';
      cover(hr, -D, false); c.fillStyle = shade(0.78); path([at(0, -BH, -D, hr), at(0, -BH, D, hl), at(0, BH, D, hl), at(0, BH, -D, hr)]); c.fill();
      if (over) cover(hl, D, false);
      edges(hr, -D, 0); if (o > 0.004) page(hr, 0, false);
      if (over) { edges(hl, 0, D); page(hl, 0, true); page(hm, 0, leafOver); }
      else { if (o > 0.004) page(hm, 0, false); edges(hl, 0, D); cover(hl, D, true); }
    }
    function draw() { c.clearRect(0, 0, W, h); books.forEach(function (b) { if (b !== held && !b.o) paint(b); }); books.forEach(function (b) { if (b === held || b.o) paint(b); }); }
    function pick(now) {
      if (ptr.until && now > ptr.until) { ptr.on = false; ptr.until = 0; }
      if (held && ptr.on) { var dx = Math.abs(ptr.x - held.x), dy = Math.abs(ptr.y - held.y); if (dx < 52 + 40 * held.o && dy < 66) return; }
      held = null; if (!ptr.on) return;
      var best = 1; books.forEach(function (b) { var d = Math.pow((ptr.x - b.x) / 46, 2) + Math.pow((ptr.y - b.y) / 56, 2); if (d < best && b.y < end + 6) { best = d; held = b; } });
    }
    function loop(now) {
      raf = 0; if (!seen || document.hidden) return;
      var dt = Math.min(0.04, (now - last) / 1000 || 0.016), busy = false; last = now; pick(now);
      books.forEach(function (b) {
        var on = b === held, goal = on ? 1 : 0;
        /* a spring, so a half-open book can change its mind */
        b.vo += ((goal - b.o) * (on ? 95 : 130) - b.vo * (on ? 15 : 22)) * dt; b.o += b.vo * dt; if (!on && b.o < 0.002 && b.vo <= 0) b.o = b.vo = 0;
        if (on) { b.v *= Math.exp(-dt * 9); b.turn += dt * 0.42 * clamp(b.o, 0, 1); }
        else if (b.o < 0.35) { if (!b.o) b.turn = 0; b.v += (b.sp0 - b.v) * (1 - Math.exp(-dt * 1.6)); }
        var moving = !paused || on || b.o > 0; if (moving) { busy = busy || on || b.o > 0; b.a += dt; }
        if (!paused || on) b.y += b.v * dt;
        /* an open book is wider: keep it clear of the text, the card edge and the buttons */
        var tx = on ? clamp(b.home, L + 62, R - 62) : b.home; b.x += (tx - b.x) * (1 - Math.exp(-dt * 6));
        if (on) b.y += (clamp(b.y, 78, Math.max(80, end - 72)) - b.y) * (1 - Math.exp(-dt * 5));
        if (b.y > end + 66) { b.y = -62; fresh(b); }
      });
      draw();
      if (!paused || busy || ptr.on) raf = requestAnimationFrame(loop);
    }
    function go() { if (!raf && seen && !document.hidden && books.length) { last = performance.now(); raf = requestAnimationFrame(loop); } }
    function label() { btn.classList.toggle('is-paused', paused); btn.setAttribute('aria-label', paused ? 'Play the falling books' : 'Pause the falling books'); }
    function aim(e) { var q = card.getBoundingClientRect(); ptr.x = e.clientX - q.left; ptr.y = e.clientY - q.top; ptr.on = !(e.target.closest && e.target.closest('a, button')); go(); }
    btn.addEventListener('click', function () { paused = !paused; label(); go(); });
    card.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' || e.pointerType === 'pen') { ptr.until = 0; aim(e); } });
    card.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') ptr.on = false; });
    /* on a touch screen a tap opens the book for a few seconds */
    card.addEventListener('click', function (e) { if (e.pointerType === 'touch') { aim(e); ptr.until = performance.now() + 3200; } });
    new IntersectionObserver(function (e) { seen = e[0].isIntersecting; go(); }).observe(card);
    document.addEventListener('visibilitychange', go); window.addEventListener('resize', function () { size(); go(); });
    label(); size(); if (document.fonts) document.fonts.ready.then(function () { size(); go(); });
  })();

  /* ---------- Dietio: the Figma prototype, loaded only when asked for ---------- */
  (function () {
    var box = $('#proto'), msg = $('#protoMsg'), frame, timer;
    var SRC = 'https://embed.figma.com/proto/qfh4DFbGTAt00QrTVO7Eon/UAP-UI-UX--Dietio-?node-id=57-453&starting-point-node-id=57%3A453&scaling=scale-down&content-scaling=fixed&footer=false&viewport-controls=false&hotspot-hints=true&embed-host=justin-ramaputra-portfolio';
    function fail() { if (!frame) return; clearTimeout(timer); frame.remove(); frame = null; box.classList.remove('is-live', 'is-ready'); msg.textContent = 'Figma is blocked here. Use Open in Figma instead.'; }
    /* some viewers do not allow other sites inside a page */
    document.addEventListener('securitypolicyviolation', function (e) { if (/^(frame|child)-src/.test(e.effectiveDirective || e.violatedDirective) || /figma/.test(e.blockedURI)) fail(); });
    $('#protoStart').addEventListener('click', function () {
      if (frame) return;
      frame = document.createElement('iframe');
      frame.title = 'Dietio app prototype'; frame.allowFullscreen = true;
      frame.addEventListener('load', function () { clearTimeout(timer); if (frame) { box.classList.add('is-ready'); msg.textContent = ''; } });
      msg.textContent = 'Loading the app from Figma'; box.classList.add('is-live');
      timer = setTimeout(fail, 20000);
      frame.src = SRC; box.appendChild(frame);
    });
  })();

  /* ---------- Contact: an old telephone that rings every three seconds ---------- */
  (function () {
    var btn = $('#phone'), hand = $('#phHand'), base = $('#phBase'), noise = $('#phNoise'), cords = [$('#phCordA'), $('#phCordB')];
    var REST = 3, RING = 2.3, clock = REST - 0.7, lag = { x: 0, y: 0 }, raf = 0, last = 0, seen = false, muted = reduce.matches, T = 2 * Math.PI;
    /* a coiled cord: a curve from the handset to the body with loops wound round it */
    function cord(hx, hy) {
      var a = [hx, hy], b = [-16 + lag.x * 0.7, 96 + lag.y * 0.5], c = [-12 + lag.x * 1.6, 268 + lag.y * 0.9], d = [98, 186], d1 = '', n = 340, turns = 19;
      for (var i = 0; i <= n; i++) {
        var s = i / n, u = 1 - s, k = [u * u * u, 3 * u * u * s, 3 * u * s * s, s * s * s], x = k[0] * a[0] + k[1] * b[0] + k[2] * c[0] + k[3] * d[0], y = k[0] * a[1] + k[1] * b[1] + k[2] * c[1] + k[3] * d[1];
        var tx = u * u * (b[0] - a[0]) + 2 * u * s * (c[0] - b[0]) + s * s * (d[0] - c[0]), ty = u * u * (b[1] - a[1]) + 2 * u * s * (c[1] - b[1]) + s * s * (d[1] - c[1]), l = Math.hypot(tx, ty) || 1, w = smooth(0.07, 0.16, s), q = s * turns * T, r = 8.5 * w;
        x += (-ty * Math.cos(q) * r + tx * Math.sin(q) * r * 0.55) / l; y += (tx * Math.cos(q) * r + ty * Math.sin(q) * r * 0.55) / l;
        d1 += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
      }
      cords[0].setAttribute('d', d1); cords[1].setAttribute('d', d1);
    }
    /* s is the time since the ring began; two hard bursts, each wilder towards its end */
    function pose(s, dt) {
      var one = s < 1.1, q = one ? s : s - 1.2, on = s >= 0 && s < RING ? smooth(0, 0.07, q) * (1 - smooth(0.98, 1.1, q)) : 0, wild = on * (0.45 + 0.55 * smooth(0.1, 0.85, q));
      var hop = Math.abs(Math.sin(Math.PI * 5.2 * s)), after = s - RING, settle = after > 0 && after < 0.7 ? 7 * Math.abs(Math.sin(after * 13)) * Math.exp(-after * 7) : 0;
      var lift = wild * (6 + 32 * hop) + settle, tilt = wild * (0.4 + 0.6 * hop) * (11 * Math.sin(T * 1.9 * s + 0.6) + 5 * Math.sin(T * 6.7 * s)), side = wild * 7 * Math.sin(T * 2.7 * s);
      hand.setAttribute('transform', 'translate(' + side.toFixed(2) + ' ' + (-lift).toFixed(2) + ') rotate(' + tilt.toFixed(2) + ' 160 66)');
      base.setAttribute('transform', 'translate(' + (on * 2.2 * Math.sin(T * 15 * s)).toFixed(2) + ' ' + (-on * 2.4 * Math.abs(Math.sin(T * 5.2 * s))).toFixed(2) + ') rotate(' + (on * 2.6 * Math.sin(T * 11 * s)).toFixed(2) + ' 160 220)');
      noise.style.opacity = (on * (0.35 + 0.65 * Math.abs(Math.sin(T * 4 * s)))).toFixed(2);
      noise.setAttribute('transform', 'translate(160 ' + (68 - lift * 0.75).toFixed(1) + ') scale(' + (1.06 + 0.07 * on * Math.sin(T * 8 * s)).toFixed(3) + ') translate(-160 -70)');
      /* where the cord leaves the handset, turned and moved with it; the rest of the cord follows late */
      var r = tilt * Math.PI / 180, px = 50 - 160, py = 96 - 66, hx = 160 + px * Math.cos(r) - py * Math.sin(r) + side, hy = 66 + px * Math.sin(r) + py * Math.cos(r) - lift, f = 1 - Math.exp(-dt * 11);
      lag.x += ((hx - 50) * 1.5 - lag.x) * f; lag.y += ((hy - 96) * 1.1 - lag.y) * f; cord(hx, hy);
      return on > 0 || settle > 0.05 || Math.abs(lag.x) + Math.abs(lag.y) > 0.15;
    }
    function loop(now) {
      raf = 0; if (!seen || document.hidden) return;
      var dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; clock += dt; if (!muted && clock >= REST + RING) clock -= REST + RING;
      /* the clock runs through the rest first, then the ring; just after a ring the handset still settles */
      var s = clock >= REST ? clock - REST : clock + RING; if (muted && s < RING) { s = RING; clock = 0; }
      var busy = pose(s, dt); if (!muted || busy) raf = requestAnimationFrame(loop);
    }
    function go() { if (!raf && seen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } }
    function label() { var l = muted ? 'Let the telephone ring' : 'Stop the telephone ringing'; btn.setAttribute('aria-label', l); btn.title = l; }
    btn.addEventListener('click', function () { muted = !muted; clock = muted ? 0 : REST; label(); go(); });
    new IntersectionObserver(function (e) { var was = seen; seen = e[0].isIntersecting; if (seen && !was && !muted) clock = REST - 0.7; go(); }, { threshold: 0.5 }).observe(btn);
    document.addEventListener('visibilitychange', go); label(); pose(RING + 1, 0);
  })();

  /* ---------- Section links: keep the address clean, so a copied link opens at the top ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;
    setTimeout(function () { try { history.replaceState(null, '', location.pathname + location.search); } catch (x) {} }, 0);
  });

  /* ---------- Stories ---------- */
  var opener = null;
  function openStory(id, from) { var d = document.getElementById('story-' + id); if (!d || d.open) return; opener = from || null; d.showModal(); $('.story__in', d).scrollTop = 0; try { history.replaceState(null, '', '#story-' + id); } catch (e) {} }
  /* House prices: one dashboard page per airport */
  var cityBtns = $$('#cities button'), cityImgs = $$('[data-city]');
  cityBtns.forEach(function (b) { b.addEventListener('click', function () { press(cityBtns, b); cityImgs.forEach(function (im) { im.hidden = im.dataset.city !== b.dataset.show; }); }); });

  /* ---------- Larger picture ---------- */
  (function () {
    var z = $('#zoom'), img = $('#zoomImg'), box = $('.zoom__box'), from;
    $$('[data-zoom]').forEach(function (b) {
      b.addEventListener('click', function () {
        var s = $('img', b); from = b;
        img.width = s.getAttribute('width'); img.height = s.getAttribute('height'); img.src = s.getAttribute('src'); img.alt = s.alt;
        $('#zoomTitle').textContent = b.dataset.zoom; z.showModal(); box.scrollLeft = 0; box.scrollTop = 0;
      });
    });
    z.addEventListener('click', function (e) { if (e.target === z || e.target.closest('[data-close]')) z.close(); });
    z.addEventListener('close', function () { if (from) from.focus({ preventScroll: true }); });
  })();

  $$('[data-story]').forEach(function (b) { b.addEventListener('click', function () { openStory(b.dataset.story, b); }); });
  $$('dialog.story').forEach(function (d) {
    d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
    d.addEventListener('close', function () { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} if (opener) opener.focus({ preventScroll: true }); });
  });
  if (location.hash.indexOf('#story-') === 0) openStory(location.hash.slice(7));

  paintTheme();
})();
