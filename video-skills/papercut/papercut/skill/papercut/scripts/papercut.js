/* Papercut runtime v2. Every frame is a pure function of t (seconds).
   Numbers come from reference/study-joshrenders.md.
   Elements carry data-on / data-off (seconds) and data-fx (what they do while on); data-kf adds keyframed motion. */
(function () {
  var FPS = 30;
  var RED = '#D22836';                 // measured on MATHEMATICS
  var BAR_F = 2;                       // white/black bar holds 2 frames before the word (7.667, 14.867)
  // grey -> red sweep -> white flicker after the bar, frame by frame (2.983-3.317 and 14.967-15.267)
  var FLICK = [['#7a7a7a', '#7a7a7a'], ['#bdbdbd', '#bdbdbd'], ['#a9a9a9', '#c99aa2'], ['#e98b96', RED],
    ['#f6c7cc', RED], ['#9b9b9b', RED], ['#ababab', '#d65a66'], ['#ffffff', '#f3c9ce'], ['#9c9c9c', '#9c9c9c'],
    ['#d8d8d8', '#d8d8d8']];
  var root = document.getElementById('root');
  var stage = document.getElementById('stage');
  var all = Array.prototype.slice.call(root.querySelectorAll('[data-on]'));
  var fx = document.getElementById('fx');
  var ctx = fx.getContext('2d');
  var env = window.PC_ENV || [];
  var TALK0 = window.PC_TALK0 || 0;
  var IMPACTS = window.PC_IMPACTS || [];   // [[t, strength 0-1], ...]
  var kfs = new Map();
  all.forEach(function (el) { if (el.dataset.kf) kfs.set(el, JSON.parse(el.dataset.kf)); });

  function rng(seed) {
    var s = (seed * 2654435761) >>> 0 || 1;
    return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return (s % 1000003) / 1000003; };
  }
  function grad(el, a, b) {
    el.style.backgroundImage = 'linear-gradient(90deg,' + a + ' 0%,' + a + ' 28%,' + b + ' 72%,' + b + ' 100%)';
  }
  function clamp(x) { return Math.max(0, Math.min(1, x)); }
  function easeOut(x) { x = clamp(x); return 1 - Math.pow(1 - x, 3); }
  function easeInOut(x) { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function easeIn(x) { x = clamp(x); return x * x * x; }
  var EASE = { out: easeOut, lin: clamp, io: easeInOut, in: easeIn };

  // keyframes: [[dt, x, y, s, r, o, sx], ...]  dt seconds after on; sx optional (scaleX multiplier)
  function applyKF(el, k, age) {
    var e = EASE[el.dataset.ease || 'out'];
    var a = k[0], b = k[k.length - 1], v;
    if (age <= a[0]) v = a.slice();
    else if (age >= b[0]) v = b.slice();
    else {
      for (var i = 0; i < k.length - 1; i++) if (age >= k[i][0] && age < k[i + 1][0]) { a = k[i]; b = k[i + 1]; break; }
      var p = e((age - a[0]) / Math.max(1e-6, b[0] - a[0]));
      v = []; for (var j = 0; j < 7; j++) { var A = a[j] == null ? 1 : a[j], B = b[j] == null ? 1 : b[j]; v.push(A + (B - A) * p); }
    }
    var sx = v[6] == null ? 1 : v[6];
    el.style.transform = (el.dataset.base || '') + ' translate(' + v[1].toFixed(1) + 'px,' + v[2].toFixed(1) + 'px) rotate(' +
      v[4].toFixed(2) + 'deg) scale(' + (v[3] * sx).toFixed(4) + ',' + v[3].toFixed(4) + ')';
    el.style.opacity = v[5].toFixed(3);
  }

  function stairCircle(cx, cy, R, N, Rin) {
    // a circle drawn with N square cells across: the reference's portal mask (4.230-4.297)
    var c = (2 * R) / N, m = (N - 1) / 2, pts = [], rows = [];
    for (var k = -m; k <= m; k++) {
      var ym = Math.abs(k * c);
      if (ym > Rin) continue;
      var hi = Math.floor(Math.sqrt(Rin * Rin - ym * ym) / c + 1e-6);
      rows.push([cy + k * c - c / 2, cy + k * c + c / 2, (hi + 0.5) * c]);
    }
    rows.forEach(function (r) { pts.push([cx - r[2], r[0]], [cx - r[2], r[1]]); });
    rows.slice().reverse().forEach(function (r) { pts.push([cx + r[2], r[1]], [cx + r[2], r[0]]); });
    return 'polygon(' + pts.map(function (p) { return p[0].toFixed(1) + 'px ' + p[1].toFixed(1) + 'px'; }).join(',') + ')';
  }

  function dots(box, t0, t, color, seed, dur) {
    var age = t - t0;
    if (age < 0 || age > (dur || 0.5)) return;
    var f = Math.floor(age * FPS + 1e-3);
    var r = rng(seed);
    var x = box[0], y = box[1], w = box[2], h = box[3];
    ctx.fillStyle = color;
    for (var k = 0; k < 22; k++) {
      var life = 4 + Math.floor(r() * 12), born = Math.floor(r() * 6);
      var cxp = x - 0.35 * w + r() * 1.7 * w, cyp = y - 0.6 * h + r() * 2.2 * h;
      var cols = 3 + Math.floor(r() * 6), rows = 2 + Math.floor(r() * 4), cs = 6 + Math.floor(r() * 4);
      var pat = []; for (var q = 0; q < cols * rows; q++) pat.push(r() > 0.45);
      if (f < born || f > born + life) continue;
      var jr = rng(seed * 31 + k * 7 + Math.floor(f / 2));
      var ox = (jr() - 0.5) * 22, oy = (jr() - 0.5) * 12;
      for (var a = 0; a < cols; a++) for (var b = 0; b < rows; b++) {
        if (!pat[a * rows + b] || ((f + a + b) % 4) === 0) continue;
        ctx.fillRect(Math.round(cxp + ox + a * cs), Math.round(cyp + oy + b * cs), cs - 2, cs - 2);
      }
    }
  }

  function rings(t, on, cx, cy, color) {
    var age = t - on;
    ctx.strokeStyle = color; ctx.lineWidth = 3;
    for (var k = 0; k < 6; k++) {
      var p = (age * 1.5 - k * 0.2);
      if (p < 0 || p > 1) continue;
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.beginPath(); ctx.arc(cx, cy, 40 + p * 560, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function speedlines(t, on, color) {
    var f = Math.floor((t - on) * FPS), r = rng(900 + Math.floor(f / 2));
    ctx.strokeStyle = color;
    for (var k = 0; k < 46; k++) {
      var a = r() * Math.PI * 2, r0 = 260 + r() * 420, len = 60 + r() * 260;
      ctx.globalAlpha = 0.2 + r() * 0.5; ctx.lineWidth = 1 + r() * 3;
      ctx.beginPath(); ctx.moveTo(960 + Math.cos(a) * r0, 540 + Math.sin(a) * r0);
      ctx.lineTo(960 + Math.cos(a) * (r0 + len), 540 + Math.sin(a) * (r0 + len)); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function wave(cv, t, on) {
    var c2 = cv.getContext('2d'), W = cv.width, H = cv.height;
    c2.clearRect(0, 0, W, H);
    var i0 = Math.floor((t - TALK0) * FPS);
    var bars = 26, bw = W / bars;
    c2.fillStyle = '#ffffff';
    for (var b = 0; b < bars; b++) {
      var e = env[Math.max(0, Math.min(env.length - 1, i0 - (bars - 1 - b)))] || 0;
      var grow = easeOut((t - on) * 4 - b * 0.02);
      var hh = Math.max(4, Math.pow(e, 0.7) * H * 0.82 * grow);
      c2.fillRect(b * bw + bw * 0.22, (H - hh) / 2, bw * 0.56, hh);
    }
    c2.fillStyle = RED; c2.fillRect(W * 0.5 - 1, 0, 2, H);
  }


  // 10x10 grid of 100 squares: fill (reps landing), x (red X stamped on each), pick (10 light up with a red ring), next (a new 100 cascades in)
  function grid100(cv, age, d) {
    var c2 = cv.getContext('2d'), W = cv.width, H = cv.height, n = 10, g = 6, s = (W - g * (n - 1)) / n;
    var mode = d.mode || 'fill', rate = +d.rate || 160, ink = d.ink || '#111', paper = d.paper || '#e2e2e2';
    c2.clearRect(0, 0, W, H);
    var pick = [7, 13, 26, 34, 48, 52, 61, 75, 83, 99], shown = Math.floor(age * rate);
    for (var k = 0; k < 100; k++) {
      var cx = (k % n) * (s + g), cy = Math.floor(k / n) * (s + g);
      if (mode === 'fill') {
        if (k >= shown) { c2.fillStyle = paper; c2.globalAlpha = 0.35; c2.fillRect(cx, cy, s, s); c2.globalAlpha = 1; continue; }
        c2.fillStyle = (k === shown - 1 || k === shown - 2) ? RED : ink; c2.fillRect(cx, cy, s, s);
      } else if (mode === 'x' || mode === 'pick') {
        var isPick = mode === 'pick' && pick.indexOf(k) >= 0;
        var pk = mode === 'pick' ? pick.indexOf(k) : -1, lit = isPick && pk < Math.floor(age * (+d.prate || 16));
        c2.fillStyle = lit ? '#ffffff' : paper; c2.globalAlpha = mode === 'pick' && !lit ? 0.55 : 1; c2.fillRect(cx, cy, s, s);
        if (mode === 'pick' || k < shown) {
          if (!lit) {
            c2.strokeStyle = RED; c2.lineWidth = Math.max(3, s * 0.1); c2.beginPath();
            c2.moveTo(cx + s * 0.22, cy + s * 0.22); c2.lineTo(cx + s * 0.78, cy + s * 0.78);
            c2.moveTo(cx + s * 0.78, cy + s * 0.22); c2.lineTo(cx + s * 0.22, cy + s * 0.78); c2.stroke();
          }
        }
        c2.globalAlpha = 1;
        if (lit) { c2.strokeStyle = RED; c2.lineWidth = 5; c2.beginPath(); c2.arc(cx + s / 2, cy + s / 2, s * 0.62, 0, Math.PI * 2); c2.stroke(); }
      } else if (mode === 'next') {
        var wave = ((k % n) + Math.floor(k / n)) / 18, p = clamp((age * (+d.speed || 2.2)) - wave);
        if (p <= 0) continue;
        var sc = 0.4 + 0.6 * easeOut(p * 1.6);
        c2.fillStyle = p < 0.25 ? RED : ink; c2.globalAlpha = Math.min(1, p * 3);
        c2.fillRect(cx + s * (1 - sc) / 2, cy + s * (1 - sc) / 2, s * sc, s * sc); c2.globalAlpha = 1;
      }
    }
  }

  function tc(sec) {
    var fr = Math.floor(sec * FPS + 1e-3), ff = fr % FPS, s = Math.floor(fr / FPS);
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return '00:00:' + p(s) + ':' + p(ff);
  }

  function impact(t) {
    var dx = 0, dy = 0, sc = 1;
    for (var i = 0; i < IMPACTS.length; i++) {
      var age = t - IMPACTS[i][0], amp = IMPACTS[i][1];
      if (age < 0 || age > 0.3) continue;
      var f = Math.floor(age * FPS), d = Math.pow(0.62, f) * amp, r = rng(77 + i * 13 + f);
      dx += (r() - 0.5) * 34 * d; dy += (r() - 0.5) * 22 * d; sc += 0.045 * d;
    }
    stage.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + sc.toFixed(4) + ')';
  }

  function renderAt(t) {
    ctx.clearRect(0, 0, 1920, 1080);
    impact(t);
    for (var i = 0; i < all.length; i++) {
      var el = all[i], d = el.dataset;
      var on = +d.on, off = d.off ? +d.off : 1e9;
      var vis = t >= on - 1e-4 && t < off - 1e-4;
      el.style.display = vis ? '' : 'none';
      if (!vis) continue;
      var age = t - on, f = Math.floor(age * FPS + 1e-3);
      var kind = d.fx || '';
      if (kfs.has(el)) applyKF(el, kfs.get(el), age);
      var bar = el.querySelector(':scope > .bar');
      if (kind === 'flick' || kind === 'bar' || kind === 'bardark') {
        var showBar = f < BAR_F;
        if (bar) bar.style.display = showBar ? '' : 'none';
        if (kind === 'flick') {
          var k = f - BAR_F;
          if (showBar) grad(el, 'transparent', 'transparent');
          else if (k < FLICK.length) grad(el, FLICK[k][0], FLICK[k][1]);
          else grad(el, d.c || '#fff', d.c || '#fff');
        } else if (kind === 'bar') {
          var g = f - BAR_F, col = g < 1 ? '#777' : g < 3 ? '#a8a8a8' : (d.c || '#fff');
          if (showBar) grad(el, 'transparent', 'transparent'); else grad(el, col, col);
        } else {
          var cc = showBar ? 'transparent' : (d.c || '#0b0b0b'); grad(el, cc, cc);
        }
      } else if (kind === 'grey') {
        var gc = f < 6 ? '#a3a3a3' : (d.c || '#0b0b0b'); grad(el, gc, gc);
      } else if (kind === 'rgb') {
        var o = f < 6 ? (6 - f) * 5 : 0;
        el.style.textShadow = o ? (o + 'px 0 0 rgba(0,220,255,0.8), ' + (-o) + 'px 0 0 rgba(255,0,70,0.8)') : 'none';
      } else if (kind === 'zoom') {
        var s = 1 + (+d.amt || 0.16) * easeOut(age / (off - on));
        el.style.transform = 'translate(-50%,-50%) scale(' + s.toFixed(4) + ')';
      } else if (kind === 'bigin') {
        var from = +d.from || 1.6, s2 = from + (1 - from) * easeOut(f / 5);
        el.style.transform = 'translate(-50%,-50%) scale(' + s2.toFixed(4) + ')';
      } else if (kind === 'portal') {
        var cx = +d.cx || 960, cy = +d.cy || 540, R = +d.r || 330, clip;
        if (f < 2) clip = 'polygon(' + (cx - R) + 'px 0px,' + (cx + R) + 'px 0px,' + (cx + R) + 'px 1080px,' + (cx - R) + 'px 1080px)';
        else if (f < 4) clip = stairCircle(cx, cy, R, 3, R * 0.9);
        else if (f < 6) clip = stairCircle(cx, cy, R, 5, R * 1.0);
        else clip = stairCircle(cx, cy, R, 11, R * 1.02);
        el.style.clipPath = clip; el.style.webkitClipPath = clip;
        var imgs = el.querySelectorAll(':scope > .pimg'), n = imgs.length, hold = +d.hold || 2;
        var idx = f < hold * (n - 1) ? Math.floor(f / hold) : n - 1;
        for (var j = 0; j < n; j++) imgs[j].style.display = j === idx ? '' : 'none';
      } else if (kind === 'seq') {
        var fr = el.querySelectorAll(':scope > .sq'), m = fr.length, ix = Math.floor(age * (+d.fps || 12)) % m;
        for (var q = 0; q < m; q++) fr[q].style.display = q === ix ? '' : 'none';
      } else if (kind === 'zoomthru') {
        var zi = el.querySelectorAll(':scope > .zi'), nz = zi.length, p = age * (+d.speed || 2.2), Z = +d.z || 5;
        for (var u = 0; u < nz; u++) {
          var sz = Math.pow(Z, p - u) * 0.2;
          var showz = sz > 0.02 && sz < 9;
          zi[u].style.display = showz ? '' : 'none';
          if (showz) zi[u].style.transform = 'translate(-50%,-50%) scale(' + sz.toFixed(4) + ')';
        }
      } else if (kind === 'spin') {
        el.style.transform = (d.base || '') + ' rotate(' + (age * (+d.speed || 200)).toFixed(1) + 'deg)';
      } else if (kind === 'draw') {
        var len = +d.len || 2000, pd = clamp(age / (+d.dur || 0.3));
        el.querySelectorAll('.st').forEach(function (s_) { s_.style.strokeDashoffset = (len * (1 - easeOut(pd))).toFixed(1); });
      } else if (kind === 'type') {
        var full = d.text || '', nch = Math.min(full.length, Math.floor(age * (+d.cps || 30)));
        el.textContent = full.slice(0, nch) + (nch < full.length && f % 2 === 0 ? '_' : '');
      } else if (kind === 'dust') {
        el.style.opacity = (Math.floor(t * 7.5) % 4) === +d.k ? '1' : '0';
      } else if (kind === 'tc') {
        el.textContent = tc(age + (+d.base || 0));
      } else if (kind === 'wave') {
        wave(el, t, on);
      } else if (kind === 'scope') {
        var hgt = 1080 * (0.77 + (0.58 - 0.77) * easeOut(f / 20));   // 468 -> 355 of 608, 20 frames
        var bh = (1080 - hgt) / 2;
        el.querySelector('.lbT').style.height = bh.toFixed(1) + 'px';
        el.querySelector('.lbB').style.height = bh.toFixed(1) + 'px';
      } else if (kind === 'grid100') {
        grid100(el, age, d);
      } else if (kind === 'count') {
        var a0 = +d.from || 0, b0 = +d.to || 100, du = +d.dur || 1, pad = +d.pad || 3;
        var vv = Math.round(a0 + (b0 - a0) * clamp(age / du)); var sv = String(vv); while (sv.length < pad) sv = '0' + sv;
        el.textContent = (d.pre || '') + sv + (d.post || '');
      } else if (kind === 'push') {
        var pp = age / Math.max(0.2, off - on);
        el.style.transform = 'scale(' + (1 + 0.05 * pp).toFixed(4) + ')';
      } else if (kind === 'rings') {
        rings(t, on, +d.cx, +d.cy, d.c || '#fff');
      } else if (kind === 'speed') {
        speedlines(t, on, d.c || '#fff');
      }
      if (d.dots) {
        var a2 = d.dots.split(',').map(Number);
        dots([a2[1], a2[2], a2[3], a2[4]], a2[0], t, d.dotc || '#111', a2[5] || (i + 3), a2[6]);
      }
    }
  }

  var proxy = { t: 0 };
  var DUR = +root.dataset.duration;
  var tl = gsap.timeline({ paused: true });
  tl.to(proxy, { t: DUR, duration: DUR, ease: 'none', onUpdate: function () { renderAt(proxy.t); } }, 0);
  window.__timelines = window.__timelines || {};
  window.__timelines['main'] = tl;
  renderAt(0);
})();
