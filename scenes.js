/* WordtoWork: the animations, drawn on canvas: no video, no libraries.
   1. The film retells the story of the original hero video. An owner signs with the wrong agency,
      loses everything, then finds a partner who shows up.
   2. Four small loops, one per industry. */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const inOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const out = t => 1 - Math.pow(1 - t, 3);
  // the same "random" every visit, so the city always looks the same
  const seeded = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = c => Math.round(clamp(c * k, 0, 255)); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };

  /* Quality steps down by itself on slow devices: sharpness 2x, 1.5x, 1x, then 30 frames a second.
     The screen's own refresh rate is measured while the page is still light (the loader is up), so a
     device that cannot keep up is told apart from a screen that simply refreshes slowly. */
  const loading = () => document.documentElement.classList.contains('is-loading');
  const Q = { level: 0, refresh: 0, since: 0 }, DPR = [2, 1.5, 1, 1], frames = [];
  const dpr = () => Math.min(DPR[Q.level], devicePixelRatio || 1);
  {
    const gaps = [], t0 = performance.now(); let last = 0;
    const probe = t => {
      if (last) gaps.push(t - last); last = t;
      if (t - t0 < 1200 && gaps.length < 120) return requestAnimationFrame(probe);
      gaps.sort((a, b) => a - b); Q.refresh = gaps.length > 10 ? Math.max(6, gaps[gaps.length >> 1]) : 16.7;
    };
    requestAnimationFrame(probe);
  }
  const watch = (gap, s) => {
    const t = performance.now();
    if (!Q.refresh || Q.level >= 3 || still || gap > 250 || t - Q.since < 1200 || t - s.seen < 1000) return;
    frames.push(gap); if (frames.length < 45) return;
    const avg = frames.reduce((a, b) => a + b, 0) / frames.length; frames.length = 0;
    if (avg > Math.max(Q.refresh * 1.45, 24)) { // below about 41 frames a second, whatever the screen
      Q.level++; Q.since = t; document.documentElement.dataset.quality = Q.level;
      stages.forEach(st => st.fit());
    }
  };

  /* Sizes a canvas to its box and runs draw(ctx, w, h, seconds) only while it is on screen. */
  let paused = false;
  const stages = [];
  const stage = (canvas, draw, pausable) => {
    const ctx = canvas.getContext('2d');
    const s = { on: false, w: 0, h: 0, d: 1, time: 0, last: 0, drawn: 0, seen: 0 };
    const paint = () => { if (s.w) { ctx.setTransform(s.d, 0, 0, s.d, 0, 0); ctx.clearRect(0, 0, s.w, s.h); draw(ctx, s.w, s.h, s.time); } };
    const fit = () => {
      s.w = canvas.clientWidth; s.h = canvas.clientHeight; s.d = dpr();
      canvas.width = Math.round(s.w * s.d); canvas.height = Math.round(s.h * s.d); paint();
    };
    const tick = now => {
      if (!s.on) return;
      // never negative: the first frame's timestamp can come from just before the stage was seen
      const dt = Math.max(0, Math.min(.05, (now - s.last) / 1000)); s.last = now;
      // hold on the first frame while the loader is up
      if (!(pausable && paused) && !loading()) {
        s.time += dt;
        if (Q.level < 3 || now - s.drawn > 30) { paint(); if (s.drawn) watch(now - s.drawn, s); s.drawn = now; }
      } else s.drawn = 0;
      if (!still) requestAnimationFrame(tick);
    };
    new ResizeObserver(fit).observe(canvas);
    new IntersectionObserver(([e]) => {
      const was = s.on; s.on = e.isIntersecting;
      if (s.on && !was) { s.last = s.seen = performance.now(); s.drawn = 0; requestAnimationFrame(tick); }
    }).observe(canvas);
    s.paint = paint; s.fit = fit; stages.push(s);
    return s;
  };

  const poly = (c, pts, fill) => { c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); c.closePath(); c.fillStyle = fill; c.fill(); };

  /* ---------- Shared pieces for the loops ---------- */
  const isoOf = (ox, oy, s) => (x, y, z) => [ox + (x - z) * .866 * s, oy + (x + z) * .5 * s - y * s];
  const block = (c, I, x, y, z, w, h, d, col) => { // x, z are the far corner; y is the bottom
    poly(c, [I(x, y + h, z), I(x + w, y + h, z), I(x + w, y + h, z + d), I(x, y + h, z + d)], shade(col, 1.06));
    poly(c, [I(x, y, z + d), I(x + w, y, z + d), I(x + w, y + h, z + d), I(x, y + h, z + d)], shade(col, .9));
    poly(c, [I(x + w, y, z), I(x + w, y, z + d), I(x + w, y + h, z + d), I(x + w, y + h, z)], shade(col, .72));
  };

  /* ---------- 1. The film: one office, one owner, 28 seconds ---------- */
  if ($('.film__art')) {
    const canvas = $('.film__art'), film = $('.film'), copy = $('.film__copy');
    const LEN = 28, SPEED = .86, rnd = seeded(31), FONT = '"Host Grotesk", sans-serif';
    const mark = new Image(); mark.src = 'assets/mark-neon.svg';
    const back = t => { t = clamp(t) - 1; return 1 + 2.3 * t * t * t + 1.3 * t * t; };
    const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
    const key = (t, ks) => { let i = 0; while (i < ks.length - 2 && t > ks[i + 1][0]) i++; const [a, b] = [ks[i], ks[i + 1]]; return [a[1], b[1], smooth((t - a[0]) / (b[0] - a[0]))]; };
    const num = (t, ks) => mix(...key(t, ks));
    const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const tint = (a, b, k) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(mix(v, B[i], clamp(k))).toString(16).padStart(2, '0')).join(''); };

    /* Our message (story seconds 15 to 18.3) plays more slowly, easing in and out, so it lands.
       The table maps time on the clock to time in the story. */
    const SLOW_FROM = 15, SLOW_TO = 18.3, SLOW = 1.75, STEP = .005, realAt = [0];
    for (let t = STEP; t <= LEN + 1e-9; t += STEP) {
      const k = smooth((t - (SLOW_FROM - .45)) / .45) * (1 - smooth((t - SLOW_TO) / .45));
      realAt.push(realAt[realAt.length - 1] + STEP * (1 + (SLOW - 1) * k));
    }
    const REAL_LEN = realAt[realAt.length - 1];
    const storyAt = r => {
      let lo = 0, hi = realAt.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (realAt[m] <= r) lo = m; else hi = m; }
      return (lo + (r - realAt[lo]) / (realAt[hi] - realAt[lo])) * STEP;
    };

    const towers = [[0, 60, 210], [56, 74, 300], [126, 52, 240], [174, 66, 350, 1], [236, 84, 200], [316, 56, 290], [368, 78, 380], [442, 92, 250]].map(([x, w, h, spire]) => ({
      x, w, h, spire, lit: Array.from({ length: 40 }, () => rnd()),
    }));
    const NOTES = [['Which\nagency?', 535, 130, -.06, '#FF3D94', .5], ['How\nmuch?', 715, 105, .05, '#FFD23F', 1], ['Who owns\nthe code?', 895, 140, -.03, '#B6F03C', 1.5],
      ['Fixed\nprice?', 560, 315, .07, '#FF8A1F', 2], ['How\nlong?', 740, 295, -.05, '#FBFAF6', 2.4], ['Any\nreviews?', 905, 330, .04, '#FF3D94', 2.8]];

    let c, now;
    const rect = (x, y, w, h, col, r = 0) => { c.fillStyle = col; c.beginPath(); r ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); c.fill(); };
    const disc = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    const limb = (pts, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); c.stroke(); };
    const text = (s, x, y, size, col, weight = 500, align = 'left') => { c.font = `${weight} ${size}px ${FONT}`; c.textAlign = align; c.fillStyle = col; s.split('\n').forEach((l, i) => c.fillText(l, x, y + i * size * 1.14)); };
    // a prop comes out of the laptop, hangs in the air, and leaves; draw() works around its own centre
    const prop = (a, b, x, y, rot, draw, exit = 'back') => {
      if (now < a || now > b + .6) return;
      const i = back((now - a) / .65), o = inOut(clamp((now - b) / .6)), float = Math.sin(now * 1.7 + a) * 5;
      c.save();
      c.translate(mix(690, x, i) + (exit === 'away' ? o * 700 : 0), mix(540, y, i) + float + (exit === 'drop' ? o * 800 : exit === 'away' ? -o * 260 : 0));
      c.rotate(rot * i + (exit === 'back' ? 0 : o * .5));
      const k = Math.max(.001, i * (exit === 'back' ? 1 - o : 1)); c.scale(k, k); draw(); c.restore();
    };
    const bubble = (me, str, y, at, col, ink) => {
      if (now < at) return;
      const k = back((now - at) / .35), size = 25, lines = str.split('\n'); c.font = `500 ${size}px ${FONT}`;
      const w = Math.max(...lines.map(l => c.measureText(l).width)) + 34, h = lines.length * size * 1.14 + 22, x = me ? 148 - w : -148;
      c.save(); c.translate(me ? 148 : -148, y + h); c.scale(k, k); c.translate(me ? -148 : 148, -y - h);
      rect(x, y, w, h, col, 18); text(str, x + 17, y + 35, size, ink); c.restore();
    };
    const handset = head => { rect(-178, -258, 356, 516, '#0C1A33', 46); rect(-164, -244, 328, 488, '#F4F6F8', 34); head(); rect(-148, -152, 296, 2, '#D5DAE0'); };

    const scenery = (w, h, ox, oy, s) => {
      // three nights and days go by while nobody answers
      const lapse = now > 7.4 && now < 11.2, L = lapse ? .5 + .5 * Math.cos((now - 7.4) / 3.8 * 6 * Math.PI) : num(now, [[0, 0], [6.5, 0], [7.4, 1], [11.2, 1], [13.2, 0], [28, 0]]);
      const W = num(now, [[0, 0], [16.4, 0], [19.6, 1], [26.6, 1], [28, 0]]), day = num(now, [[0, 0], [6.5, 0], [7.4, 1], [11.2, .8], [13.2, 0], [28, 0]]);
      const wall = tint(tint('#153F7E', '#1B5FB4', day), '#2467BD', W), floor = shade(wall, .74);
      c.setTransform(s.d, 0, 0, s.d, 0, 0); rect(0, 0, w, h, wall); rect(0, oy + 740 * s.k, w, h, floor);
      c.translate(ox, oy); c.scale(s.k, s.k);
      // the window
      c.save(); c.beginPath(); c.rect(90, 50, 530, 520); c.clip();
      rect(90, 50, 530, 520, tint(tint('#0A1C42', '#A8CCF2', L), '#F9AFC9', W));
      if (W < .5) { [[150, 110], [230, 180], [300, 90], [420, 150], [520, 100], [570, 210], [190, 250]].forEach(([x, y], i) => { c.globalAlpha = (1 - L) * (1 - W * 2) * (.6 + .4 * Math.sin(now * 2 + i)); rect(x, y, 5, 5, '#FFFFFF'); }); c.globalAlpha = 1; }
      if (lapse) { const u = ((now - 7.4) / 3.8 * 3 + .5) % 1; disc(mix(60, 660, u), 330 - Math.sin(u * Math.PI) * 190, 38, L > .5 ? '#FFD23F' : '#E6EDF6'); }
      else if (now < 7 || (now > 12.4 && W < .6)) { c.globalAlpha = 1 - Math.max(L, W * 1.6); disc(505, 150, 36, '#E6EDF6'); disc(521, 140, 32, tint('#0A1C42', '#F9AFC9', W)); c.globalAlpha = 1; }
      if (W > 0) { const y = mix(640, 300, W); disc(470, y, 118, '#FFD0A6'); disc(470, y, 84, '#FF8A1F'); }
      const bld = tint(tint('#05102A', '#6C9CD3', L), '#A93F74', W);
      towers.forEach(b => {
        const x = 90 + b.x, y = 570 - b.h; rect(x, y, b.w, b.h, bld); if (b.spire) poly(c, [[x + 20, y], [x + b.w / 2, y - 90], [x + b.w - 20, y]], bld);
        c.globalAlpha = clamp(1 - L - W * .8); b.lit.forEach((v, i) => { const gx = x + 9 + i % 4 * (b.w - 14) / 4, gy = y + 14 + (i / 4 | 0) * 26; if (v > .5 && Math.sin(now * .5 + v * 60) > -.8) rect(gx, gy, 8, 11, '#FFD23F'); }); c.globalAlpha = 1;
      });
      c.restore();
      const frame = tint('#0B2450', '#F4F6F8', Math.max(day * .9, W)); c.strokeStyle = frame; c.lineWidth = 14; c.lineCap = 'butt'; c.lineJoin = 'miter'; c.strokeRect(90, 50, 530, 520); rect(349, 50, 12, 520, frame); rect(74, 570, 562, 18, frame);
      return { L, W, day };
    };

    const calendar = () => {
      const k = now > 6.9 && now < 15.6 ? back((now - 6.9) / .5) * (1 - inOut(clamp((now - 15) / .5))) : 0; if (k <= 0) return;
      const M = ['Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'], f = clamp((now - 7.5) / 3.7) * 6, m = Math.floor(f), turn = m < 6 ? inOut(clamp((f - m - .55) / .45)) : 0;
      c.save(); c.translate(912, 190); c.scale(k * .88, k * .88); rect(-76, -84, 152, 176, '#0C2A5A', 6); rect(-82, -90, 152, 176, '#FBFAF6', 6);
      text(M[Math.min(6, m + (turn > 0 ? 1 : 0))], -6, 42, 52, '#15171A', 500, 'center');
      if (turn > 0) { c.save(); c.translate(-6, -46); c.scale(1, 1 - turn * 1.7); rect(-76, 0, 152, 132, '#FBFAF6'); if (turn < .55) text(M[m], 0, 88, 52, '#15171A', 500, 'center'); c.restore(); }
      rect(-82, -90, 152, 46, '#FF3D94', 6); disc(-46, -68, 6, '#FBFAF6'); disc(34, -68, 6, '#FBFAF6'); c.restore();
    };

    const person = () => {
      const skin = '#B4764C', skin2 = '#96603C', hair = '#1C1412', shirt = '#FBFAF6', shirt2 = '#D3DCE8', legs = '#0B1B38', breathe = Math.sin(now * 2.1) * 2.5;
      const lean = num(now, [[0, .06], [4.4, .06], [5.1, .2], [6.4, .2], [7, .05], [8, .05], [11.2, .24], [12, .12], [13, .32], [15, .32], [16, .1], [19, .04], [22.5, .04], [23.1, -.1], [26.6, -.1], [28, .06]]);
      const nod = num(now, [[0, -.16], [4.2, -.16], [5, .22], [6.4, .22], [7, 0], [8, 0], [11.2, .34], [11.8, -.05], [12.4, -.05], [13, .72], [15, .72], [15.8, .02], [19, -.1], [22.5, -.1], [23.1, -.2], [26.6, -.2], [28, -.16]]) + Math.sin(now * 1.3) * .02;
      const mood = num(now, [[0, 0], [7, .1], [10, -.6], [13, -1], [15.3, -1], [16.4, .4], [20, 1], [26.6, 1], [28, 0]]);
      const hip = [296, 640], sh = [hip[0] + Math.sin(lean) * 182, hip[1] - Math.cos(lean) * 182 + breathe], nk = [sh[0] + Math.sin(lean + nod * .4) * 52 + 6, sh[1] - Math.cos(lean + nod * .4) * 52];
      const hd = [nk[0] + Math.sin(lean * .5 + nod) * 50 + 8, nk[1] - Math.cos(lean * .5 + nod) * 50];
      const typing = (now > 18.4 && now < 22.3) || (now > 7.2 && now < 10) ? 1 : 0, scribble = now > 5.3 && now < 6.3 ? 1 : 0;
      const spot = { chin: [hd[0] + 42, hd[1] + 62], desk: [572 + scribble * Math.sin(now * 17) * 12, 572 - typing * Math.abs(Math.sin(now * 11)) * 9], face: [hd[0] + 52, hd[1] + 24], up: [sh[0] + 128, sh[1] - 258 + Math.sin(now * 9) * 10], rest: [548, 572] };
      const at = ks => { const [a, b, k] = key(now, ks); return [mix(spot[a][0], spot[b][0], k), mix(spot[a][1], spot[b][1], k)]; };
      const front = at([[0, 'chin'], [4.1, 'chin'], [4.9, 'desk'], [12.3, 'desk'], [13.1, 'face'], [15.1, 'face'], [15.9, 'desk'], [22.3, 'desk'], [22.9, 'up'], [25, 'up'], [25.7, 'rest'], [27, 'rest'], [28, 'chin']]);
      const rear = at([[0, 'rest'], [12.3, 'rest'], [13.1, 'face'], [15.1, 'face'], [15.9, 'rest'], [22.4, 'rest'], [23, 'up'], [25, 'up'], [25.7, 'rest'], [28, 'rest']]);
      const arm = (from, to, sleeve, hand) => {
        const A = 148, B = 152, dx = Math.max(6, to[0] - from[0]), dy = to[1] - from[1], d = Math.min(A + B - 1, Math.hypot(dx, dy)), q = (A * A - B * B + d * d) / (2 * d), hgt = Math.sqrt(Math.max(0, A * A - q * q)), n = Math.hypot(dx, dy);
        const el = [from[0] + dx / n * q - dy / n * hgt, from[1] + dy / n * q + dx / n * hgt], end = [from[0] + dx / n * d, from[1] + dy / n * d], cuff = [mix(el[0], end[0], .62), mix(el[1], end[1], .62)];
        limb([cuff, end], 25, hand); disc(end[0], end[1], 19, hand); limb([from, el, cuff], 42, sleeve);
      };
      // chair behind, far arm, legs, body, head, near arm
      limb([[222, 440], [232, 676]], 24, '#0B2450'); limb([[296, 690], [296, 790]], 15, '#0B2450'); limb([[226, 812], [296, 788], [366, 812]], 13, '#0B2450'); disc(226, 816, 9, '#05102A'); disc(366, 816, 9, '#05102A');
      arm([sh[0] + 14, sh[1] + 20], [rear[0] + 26, rear[1] - 4], shirt2, skin2);
      limb([[306, 652], [446, 660], [462, 790]], 52, shade(legs, .7)); limb([[300, 654], [426, 662], [430, 792]], 56, legs); limb([[432, 806], [474, 808]], 24, '#FF3D94'); limb([[232, 688], [366, 688]], 24, '#0B2450');
      limb([[hip[0], hip[1] - 4], [sh[0], sh[1] + 30]], 104, shirt);
      limb([[sh[0] + 2, sh[1] - 4], nk], 36, skin2);
      c.save(); c.translate(hd[0], hd[1]); c.rotate(lean * .5 + nod);
      c.fillStyle = skin; c.beginPath(); c.ellipse(4, 2, 47, 54, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(46, -8); c.quadraticCurveTo(66, 10, 46, 16); c.fill();
      // a man in his forties: dark hair with a touch of grey at the temple and a short, dark trimmed beard
      const q = (...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 4) c.quadraticCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3]); };
      c.fillStyle = '#231B18'; q(40, -32, 37, -75, -8, -70, -66, -62, -56, 4, -54, 40, -30, 44, -18, 20, -10, -4, -2, -30, 40, -32); c.fill();
      c.fillStyle = '#6F6762'; q(-10, -4, -14, 10, -20, 24, -26, 20, -26, 10, -22, -2, -17, -8, -13, -9, -10, -4); c.fill();
      c.fillStyle = '#2E2420'; q(-10, 16, -9, 42, 12, 53, 33, 57, 46, 39, 50, 31, 47, 24, 37, 33, 24, 33, 8, 31, 1, 19, -4, 12, -10, 16); c.fill();
      q(26, 23, 37, 17, 49, 20, 46, 25, 38, 25, 31, 25, 26, 23); c.fill();
      disc(-9, 8, 11, skin2);
      const eye = '#1C1412', blink = now % 3.1 < .13 || (now > 13 && now < 15.1); if (blink) rect(23, -3, 13, 3.5, eye); else { c.fillStyle = eye; c.beginPath(); c.ellipse(30, -2, 4.6, 6.4, 0, 0, 7); c.fill(); }
      c.strokeStyle = '#231B18'; c.lineWidth = 4.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(20, -17 - mood * 2); c.lineTo(38, -17 + mood * -2 + (mood < 0 ? mood * 5 : 0)); c.stroke();
      c.strokeStyle = '#6B3626'; c.beginPath(); c.moveTo(22, 30); c.quadraticCurveTo(33, 30 + mood * 10, 42, 27 - mood * 2); c.stroke(); c.restore();
      return () => arm([sh[0] - 4, sh[1] + 26], front, tint('#FBFAF6', '#E4EAF2', .6), skin);
    };

    const desk = env => {
      const dark = clamp(1 - env.day - env.W), lamp = dark * num(now, [[0, 1], [12.6, 1], [12.75, 0], [28, 0]]) + (now > 27 ? now - 27 : 0);
      if (lamp > .02) { c.globalAlpha = .2 * Math.min(1, lamp); poly(c, [[812, 468], [868, 486], [900, 586], [640, 586]], '#FFD23F'); c.globalAlpha = 1; }
      limb([[690 + 30, 578], [762, 446]], 11, '#DCE3EC'); rect(570, 574, 156, 12, '#F4F6F8', 5);
      const glow = now > 12.5 && now < 15 ? .15 : 1; c.globalAlpha = .17 * glow * (.3 + .7 * dark); poly(c, [[752, 452], [716, 574], [560, 574], [470, 430]], '#DFF0FF'); c.globalAlpha = 1;
      limb([[880, 582], [906, 500], [846, 448]], 9, '#0B2450'); rect(846, 576, 66, 12, '#0B2450', 5); poly(c, [[830, 434], [880, 456], [864, 490], [806, 466]], '#FF8A1F');
      rect(792, 540, 40, 46, '#FF3D94', 6); c.strokeStyle = '#FF3D94'; c.lineWidth = 7; c.beginPath(); c.arc(834, 560, 11, -1.4, 1.4); c.stroke();
      if (now < 5 || now > 18) { c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 4; c.lineCap = 'round'; [804, 820].forEach((x, i) => { c.beginPath(); for (let k = 0; k < 7; k++) c[k ? 'lineTo' : 'moveTo'](x + Math.sin(now * 3 + k * .9 + i) * 4, 530 - k * 6); c.stroke(); }); }
      rect(440, 586, 500, 20, '#C98F57'); rect(440, 606, 500, 7, '#94683D'); rect(470, 613, 16, 202, '#94683D'); rect(894, 613, 16, 202, '#94683D');
    };

    const props = () => {
      // 1. the questions, as notes on the wall; they all drop when the contract arrives
      NOTES.forEach(([s, x, y, r, col, a], i) => {
        if (now < a || now > 5.4) return; const k = back((now - a) / .4), f = clamp((now - 4 - i * .07) / .8);
        c.save(); c.translate(x, y + f * f * 900); c.rotate(r + f * (i % 2 ? 1.2 : -1.2) + Math.sin(now * 1.6 + i) * .012); c.scale(k, k); rect(-74, -74, 158, 158, 'rgba(6,20,48,.25)'); rect(-79, -79, 158, 158, col); text(s, -64, -30, 28, '#15171A'); c.restore();
      });
      // 2. the contract
      prop(4.2, 6.8, 690, 290, -.045, () => {
        rect(-188, -246, 392, 508, 'rgba(6,20,48,.25)'); rect(-196, -254, 392, 508, '#FBFAF6'); text('Agency X', -164, -200, 36, '#15171A'); text('Services agreement', -164, -166, 22, '#5C636B');
        [['Scope', 'To be confirmed'], ['Timeline', 'TBD'], ['Payment', '100% upfront'], ['Code', 'Kept by agency']].forEach(([a, b], i) => { const y = -108 + i * 54; if (i > 1) { const k = out(clamp((now - 4.9 - i * .12) / .4)); rect(170 - 190 * k, y - 25, 190 * k, 35, '#FFC2DC'); } text(a, -164, y, 23, '#5C636B'); text(b, 164, y, 23, '#15171A', 500, 'right'); rect(-164, y + 17, 328, 2, '#DADDE1'); });
        rect(-164, 196, 240, 2, '#9AA1A8'); const u = clamp((now - 5.4) / .9), P = k => [-150 + k * 205, 176 - Math.sin(k * 23) * 22 * (1 - k * .5)];
        if (u > 0) { c.strokeStyle = '#1B5FB4'; c.lineWidth = 4.5; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let k = 0; k <= 60 * u; k++) c[k ? 'lineTo' : 'moveTo'](...P(k / 60)); c.stroke(); }
        const q = P(u), away = clamp((now - 6.3) / .4), near = clamp((now - 4.9) / .5), px = mix(160, q[0], near) + away * 120, py = mix(90, q[1], near) - away * 60; c.save(); c.translate(px, py); c.rotate(-.75); poly(c, [[0, 0], [18, -9], [18, 9]], '#FFD23F'); rect(18, -10, 150, 20, '#0C1A33', 4); rect(118, -10, 20, 20, '#FF3D94'); c.restore();
      }, 'away');
      // 3. the chat that goes quiet
      prop(7, 11, 655, 282, .035, () => { handset(() => { disc(-122, -196, 24, '#9AA1A8'); text('X', -122, -186, 28, '#fff', 500, 'center'); text('Agency X', -86, -200, 27, '#15171A'); text('last seen 2 weeks ago', -86, -172, 20, '#5C636B'); });
        bubble(1, 'How is the build going?', -132, 7.5, '#1B5FB4', '#fff'); bubble(0, 'Great! Demo soon.', -70, 8.1, '#DDE2E8', '#15171A'); bubble(1, 'Could we see a demo?', -2, 8.9, '#1B5FB4', '#fff'); bubble(1, 'Any update?', 60, 9.7, '#1B5FB4', '#fff'); bubble(1, 'Hello?', 122, 10.3, '#1B5FB4', '#fff');
      }, 'drop');
      // 4. locked out
      prop(11.4, 14.4, 752, 232, 0, () => { c.scale(.86, .86);
        const sh = now > 12 && now < 12.5 ? Math.sin(now * 46) * 9 * (12.5 - now) * 2 : 0; c.translate(sh, 0); rect(-252, -172, 520, 372, 'rgba(6,20,48,.25)'); rect(-260, -180, 520, 372, '#F4F6F8', 10); rect(-260, -180, 520, 54, '#0C1A33', 10); rect(-260, -140, 520, 14, '#0C1A33'); [0, 1, 2].forEach(i => disc(-234 + i * 24, -152, 7, '#4A5B78')); text('code.agency-x.com', -150, -145, 21, '#C9D3E2');
        const shut = back((now - 11.95) / .25) * (now > 11.95), y = mix(-34, -10, clamp(shut)); c.strokeStyle = '#15171A'; c.lineWidth = 13; c.lineCap = 'butt'; c.beginPath(); c.arc(0, y - 42, 31, Math.PI, 0); c.lineTo(31, y - 4); c.moveTo(-31, y - 42); c.lineTo(-31, y - 4 + 10); c.stroke(); rect(-52, -20, 104, 82, '#FF3D94', 10); disc(0, 14, 10, '#15171A'); rect(-4, 16, 8, 24, '#15171A');
        text('Repository unavailable', 0, 114, 34, '#15171A', 500, 'center'); text('Your access has been removed.', 0, 150, 24, '#5C636B', 400, 'center');
      }, 'drop');
      // 5. a message from us
      prop(15.1, 18.2, 690, 282, -.03, () => { handset(() => { if (mark.naturalWidth) { const h = 42, w = h * mark.naturalWidth / mark.naturalHeight; c.drawImage(mark, -148, -214, w, h); } text('WordtoWork', -60, -196, 27, '#15171A'); text('online', -60, -169, 20, '#1B5FB4'); });
        bubble(0, 'Morning! Your written\nassessment is ready.', -130, 15.6, '#DDE2E8', '#15171A'); bubble(0, 'Assessment.pdf', -38, 16.2, '#B6F03C', '#15171A'); bubble(0, 'First demo, Thursday?', 26, 16.8, '#DDE2E8', '#15171A'); bubble(1, 'Yes. Thank you!', 94, 17.4, '#1B5FB4', '#fff');
      });
      // 6. the weekly demo
      prop(18.6, 22.1, 695, 275, 0, () => {
        rect(-272, -202, 560, 434, 'rgba(6,20,48,.25)'); rect(-280, -210, 560, 434, '#F4F6F8', 10); rect(-280, -210, 560, 54, '#0C1A33', 10); rect(-280, -170, 560, 14, '#0C1A33'); text('yourcompany.com', -256, -175, 21, '#C9D3E2'); text('Demo, week 6', 256, -175, 21, '#B6F03C', 500, 'right');
        const g = smooth((now - 19) / 1.5); [['Stock accuracy', mix(91, 99.8, g).toFixed(1) + '%'], ['Open orders', Math.round(mix(160, 214, g)) + '']].forEach(([a, b], i) => { const x = -256 + i * 196; text(a, x, -116, 21, '#5C636B'); text(b, x, -74, 42, '#15171A'); });
        for (let i = 0; i < 9; i++) { const h = (34 + i * 9 + (i % 3) * 13) * out(clamp((now - 19 - i * .08) / .7)); rect(-256 + i * 36, 128 - h, 26, h, i === 8 ? '#FF8A1F' : '#1B5FB4'); } rect(-256, 130, 324, 3, '#C9CED4');
        const ow = back((now - 21) / .45) * (now > 21); if (ow) { c.save(); c.translate(168, -84); c.scale(ow, ow); rect(-84, -46, 172, 92, '#B6F03C'); text('Code owner', -68, -12, 20, '#15171A'); text('You', -68, 26, 34, '#15171A'); c.restore(); }
        const ok = now > 20.7; rect(84, 74, 172, 58, ok ? '#1B5FB4' : '#15171A'); text(ok ? 'Approved' : 'Approve', 170, 111, 25, '#fff', 500, 'center'); text('Milestone 3', 84, 56, 21, '#5C636B');
        const m = smooth((now - 19.9) / .7), x = mix(300, 196, m), y = mix(210, 104, m), k = now > 20.6 && now < 20.8 ? .8 : 1; c.save(); c.translate(x, y); c.scale(k * 1.5, k * 1.5); poly(c, [[0, 0], [0, 27], [7, 21], [12, 32], [17, 30], [12, 19], [21, 19]], '#FFFFFF'); c.strokeStyle = '#15171A'; c.lineWidth = 2; c.lineJoin = 'round'; c.stroke(); c.restore();
      });
      // 7. the name on the wall
      const k = now > 23.4 ? back((now - 23.4) / .6) * (1 - inOut(clamp((now - 27) / .7))) : 0;
      if (k > 0) { c.save(); c.translate(810, 250); c.scale(k, k); if (mark.naturalWidth) { const h = 92, w = h * mark.naturalWidth / mark.naturalHeight; c.drawImage(mark, -w / 2, -126, w, h); } text('WordtoWork', 0, 26, 52, '#fff', 500, 'center'); text('From words to work.', 0, 66, 27, '#fff', 400, 'center'); c.restore(); }
    };

    let floorPx = -1;
    const s = stage(canvas, (ctx, w, h, time) => {
      c = ctx; now = still ? 25.9 : storyAt(time * SPEED % REAL_LEN);
      const big = matchMedia('(min-width: 1000px)').matches, lift = big ? 0 : 40, top = big ? 24 : copy.offsetTop + copy.offsetHeight + 10;
      const k = Math.min(big ? w * .56 / 1000 : w / 900, (h - lift - top) / 880), ox = big ? w - 1000 * k : (w - 900 * k) / 2 - 75 * k, oy = h - lift - 880 * k;
      // tell the page how tall the floor strip is, so on desktop the copy centres in the wall above it
      const fl = Math.round(h - oy - 740 * k);
      if (fl !== floorPx) { floorPx = fl; film.style.setProperty('--floor', fl + 'px'); }
      const env = scenery(w, h, ox, oy, { d: s ? s.d : 1, k });
      calendar(); const nearArm = person(); desk(env); nearArm(); props();
    }, true);
    mark.onload = () => s.paint(); document.fonts?.ready.then(() => s.paint());
    new ResizeObserver(() => s.paint()).observe(film);
  }

  /* ---------- 2. Logistics: a crane lifts containers off a ship and onto trucks ---------- */
  if ($('[data-scene="port"]')) {
    const canvas = $('[data-scene="port"]'), LOAD = 6, LOOP = LOAD * 4 + 3, W = 165, H = 84, DECK = -76, BED = -58, TRUCK = 448;
    const NAVY = '#10294D', STEEL = '#F4F6F8', GREY = '#B9C9DE', INK = '#0B1B33';
    // where each container waits on the ship; the top row goes first
    const cargo = [[192, 1, '#FF3D94'], [20, 1, '#FBFAF6'], [192, 0, '#9CCBF5'], [20, 0, '#F7C9DD']];
    const part = (q, a, b) => inOut(clamp((q - a) / (b - a)));
    let c;
    const rect = (x, y, w, h, col, r = 0) => { c.fillStyle = col; c.beginPath(); r ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); c.fill(); };
    const disc = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    const line = (pts, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...p)); c.stroke(); };
    // x, y is the bottom left corner
    const box = (x, y, col) => {
      rect(x, y - H, W, H, col); for (let i = 0; i < 9; i++) rect(x + 13 + i * 16, y - H + 13, 7, H - 26, shade(col, .87));
      rect(x, y - H, W, 7, shade(col, .78)); rect(x, y - 7, W, 7, shade(col, .78)); rect(x, y - H, 6, H, shade(col, .78)); rect(x + W - 6, y - H, 6, H, shade(col, .78));
    };
    const truck = (x, dip, load) => {
      if (load) box(x, BED + dip, load);
      rect(x - 6, BED + dip, 216, 13, INK); rect(x + 196, -42, 92, 18, INK);
      c.fillStyle = '#FF3D94'; c.beginPath(); c.moveTo(x + 196, -30); c.lineTo(x + 196, -140); c.lineTo(x + 248, -140); c.quadraticCurveTo(x + 260, -140, x + 265, -128); c.lineTo(x + 284, -84); c.lineTo(x + 284, -30); c.fill();
      poly(c, [[x + 214, -126], [x + 249, -126], [x + 265, -86], [x + 214, -86]], '#CFE6FA'); rect(x + 274, -62, 10, 14, '#FFFFFF', 3);
      [28, 84, 240].forEach(w => { const a = x * .042; disc(x + w, -23, 23, INK); disc(x + w, -23, 10, GREY); line([[x + w - Math.cos(a) * 7, -23 - Math.sin(a) * 7], [x + w + Math.cos(a) * 7, -23 + Math.sin(a) * 7]], 3, INK); });
    };

    stage(canvas, (ctx, w, h, time) => {
      c = ctx; const t = (time + 2.3) % LOOP, n = Math.min(3, Math.floor(t / LOAD)), q = t / LOAD - n; // q passes 1 only while the next ship docks
      const ground = clamp(h * .2, 72, 112), k = Math.min(w / 800, (h - ground) / 580), side = (w - 800 * k) / 2 / k, oy = h - ground, boom = -clamp(oy / k - 92, 470, 640);
      c.translate(side * k, oy); c.scale(k, k);
      const L = -side - 20, R = 820 + side, high = boom + 104;

      // the crane stands behind everything it lifts
      rect(412, boom, 18, -boom, STEEL); rect(764, boom, 18, -boom, GREY); rect(412, boom + 150, 370, 12, GREY); line([[430, boom + 156], [764, boom + 22]], 6, GREY);
      line([[30, boom + 4], [421, boom - 66], [800, boom + 4]], 5, GREY); rect(415, boom - 68, 12, 70, STEEL); rect(6, boom, 806, 20, STEEL, 4); rect(640, boom - 44, 104, 44, '#CFE6FA', 4); rect(656, boom - 30, 72, 7, '#1B5FB4'); rect(656, boom - 17, 72, 7, '#1B5FB4');

      // the ship, still carrying whatever has not been lifted; an empty one makes way for a full one
      const gone = t < 20 ? 0 : t < 23.4 ? part(t, 20, 23.4) : 1 - out(clamp((t - 23.4) / 3.4)), fresh = t >= 23.4;
      c.save(); c.translate(-gone * (430 + side), Math.sin(time * 1.1) * 2.5);
      rect(-190, DECK - 250, 140, 250, STEEL); rect(-204, DECK - 268, 168, 20, GREY); for (let i = 0; i < 3; i++) rect(-176, DECK - 226 + i * 62, 112, 24, '#1B5FB4', 3);
      cargo.forEach(([x, up, col], i) => { if (fresh || i > n || (i === n && q < .13)) box(x, DECK - up * H, col); });
      poly(c, [[-620, DECK], [392, DECK], [352, 90], [-620, 90]], NAVY); poly(c, [[-620, DECK], [392, DECK], [388, DECK + 14], [-620, DECK + 14]], '#FF3D94');
      c.restore();

      // water on the left, the quay on the right
      rect(L, 22, 420 - L, 400, '#0E4590'); for (let i = 0; i < 4; i++) { const y = 34 + i % 2 * 8, x = ((i * 137 + time * 14) % (440 - L)) + L - 40; c.globalAlpha = .35; line([[x, y], [x + 34, y]], 4, '#9CCBF5'); } c.globalAlpha = 1;
      rect(404, 0, R - 404, 500, NAVY); rect(404, 0, R - 404, 9, GREY); [16, 46].forEach(y => rect(396, y, 10, 18, INK, 3));

      // the truck backs in empty, takes one container, drives off
      const away = R - TRUCK + 30, moving = q < .74 ? away * (1 - part(q, -.02, .38)) : q < 1 ? away * Math.pow((q - .74) / .26, 2) : away, set = clamp((q - .64) / .1);
      truck(TRUCK + moving, set > 0 && set < 1 ? Math.sin(set * Math.PI) * 5 : 0, q >= .64 && cargo[n][2]);

      // trolley, cables and the container in the air
      const [from, up, col] = cargo[n], next = cargo[(n + 1) % 4][0], over = part(q, .3, .5), back = part(q, .8, 1);
      const x = q < .8 ? mix(from, TRUCK, over) : mix(TRUCK, next, back), pick = DECK - up * H - H, drop = BED - H;
      const y = q < .13 ? mix(high, pick, part(q, 0, .12)) : q < .5 ? mix(pick, high, part(q, .14, .3)) : q < .66 ? mix(high, drop, part(q, .48, .64)) : mix(drop, high, part(q, .68, .8));
      const sway = Math.sin(over * Math.PI * 2) * -7 + Math.sin(back * Math.PI * 2) * 7, m = x + W / 2;
      line([[m - 26, boom + 30], [m - 52 + sway, y - 12]], 3, INK); line([[m + 26, boom + 30], [m + 52 + sway, y - 12]], 3, INK);
      rect(m - 44, boom + 14, 88, 20, '#FF3D94', 4); [-30, 30].forEach(d => disc(m + d, boom + 12, 7, INK)); rect(m + 50, boom + 22, 40, 42, STEEL, 5); rect(m + 56, boom + 32, 28, 18, '#1B5FB4', 3);
      if (q >= .13 && q < .64) box(x + sway, y + H, col);
      rect(x + 8 + sway, y - 13, W - 16, 13, INK, 3);
    }, true);
  }

  /* ---------- 3. Manufacturing: material comes in, is made, packed, dispatched and driven away ---------- */
  if ($('[data-scene="plant"]')) {
    const canvas = $('[data-scene="plant"]'), BEAT = 1.25, GROUND = 560, OIL = '#E9A814', INK = '#15171A', NAVY = '#10294D';
    const CAN = 380, FLOOR = 500; // the heights of the two belts
    const step = f => inOut(clamp(f / .45)); // belts move for part of each beat, then wait
    let c, T;
    const rect = (x, y, w, h, col, r = 0) => { c.fillStyle = col; c.beginPath(); r ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); c.fill(); };
    const disc = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    const line = (pts, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...p)); c.stroke(); };
    const belt = (x0, x1, y, run) => {
      for (let x = x0 + 30; x < x1; x += 130) rect(x, y + 14, 12, GROUND - y - 14, '#8FA3BF');
      rect(x0, y, x1 - x0, 20, NAVY, 10); for (let x = x0 + 12; x < x1 - 4; x += 26) { disc(x, y + 10, 6, '#5C7BA8'); const a = run * .1; line([[x, y + 10], [x + Math.cos(a) * 5, y + 10 + Math.sin(a) * 5]], 2, NAVY); }
    };
    const drum = (x, y) => { rect(x - 24, y - 66, 48, 66, '#1B5FB4', 5); rect(x - 26, y - 48, 52, 6, '#0E3F80'); rect(x - 26, y - 24, 52, 6, '#0E3F80'); rect(x - 24, y - 66, 48, 8, OIL, 4); };
    const can = (x, y, fill, cap) => { rect(x - 18, y - 56, 36, 56, '#DCE3EC', 5); if (fill > 0) rect(x - 18, y - 56 * fill, 36, 56 * fill, OIL, fill > .95 ? 5 : 3); if (cap) { rect(x - 9, y - 65, 18, 11, INK, 2); rect(x - 18, y - 38, 36, 18, '#FBFAF6'); } };
    const carton = (x, y, k, shut, label) => {
      c.save(); c.translate(x, y); c.scale(k, k); rect(-66, -76, 132, 76, '#D3A56C');
      if (shut < 1) { const a = shut * Math.PI * .5 + .5; line([[-64, -76], [-64 - Math.cos(a + .6) * 34, -76 - Math.sin(a) * 30]], 6, '#B98754'); line([[64, -76], [64 + Math.cos(a + .6) * 34, -76 - Math.sin(a) * 30]], 6, '#B98754'); }
      else { rect(-66, -76, 132, 9, '#B98754'); rect(-11, -76, 22, 30, '#F3E2C0'); }
      if (label > 0) { const s = out(label); rect(18, -44 * s, 36 * s, 30 * s, '#FF3D94'); } c.restore();
    };
    // the back of the truck is at x; dir 1 has its cab on the right, -1 on the left
    const truck = (x, dir, col, load) => {
      c.save(); c.translate(x, 0); c.scale(dir, 1); const roll = x * .03;
      rect(0, FLOOR, 372, 16, NAVY); load();
      c.fillStyle = col; c.beginPath(); c.moveTo(282, FLOOR + 16); c.lineTo(282, 388); c.lineTo(336, 388); c.quadraticCurveTo(350, 388, 356, 404); c.lineTo(374, 450); c.lineTo(374, FLOOR + 24); c.lineTo(282, FLOOR + 24); c.fill();
      poly(c, [[304, 404], [338, 404], [354, 448], [304, 448]], '#BFE0F7'); rect(362, 478, 14, 14, '#FFD23F', 3);
      [62, 124, 328].forEach(w => { disc(w, 534, 28, INK); disc(w, 534, 12, '#C9CED4'); line([[w - Math.cos(roll) * 9, 534 - Math.sin(roll) * 9], [w + Math.cos(roll) * 9, 534 + Math.sin(roll) * 9]], 3, INK); }); c.restore();
    };
    const label = (s, x) => { c.font = '500 27px "Host Grotesk", sans-serif'; c.textAlign = 'center'; c.fillStyle = INK; c.fillText(s, x, 622); };

    const building = () => {
      rect(1120, 20, 46, 130, '#0E3F80'); for (let i = 0; i < 4; i++) { const u = (T * .16 + i / 4) % 1; c.globalAlpha = .75 * (1 - u); disc(1143 + u * 70 + Math.sin(u * 7 + i) * 7, 8 - u * 84, 13 + u * 24, '#FFFFFF'); } c.globalAlpha = 1;
      for (let i = 0; i < 5; i++) { const x = 340 + i * 210; poly(c, [[x, 138], [x, 62], [x + 210, 138]], '#1B5FB4'); poly(c, [[x + 10, 128], [x + 10, 80], [x + 62, 99], [x + 62, 128]], '#BFE0F7'); }
      rect(340, 130, 1050, GROUND - 130, '#FBFAF6'); rect(340, 130, 1050, 14, '#0E3F80');
      [[410, 92], [900, 120], [1180, 120]].forEach(([x, w]) => { rect(x, 176, w, 76, '#DCEAF7'); rect(x + w / 2 - 3, 176, 6, 76, '#FBFAF6'); });
      // walls with the two loading doors left open
      rect(340, 130, 16, 250, '#0E3F80'); rect(1374, 130, 16, 250, '#0E3F80');
      for (let i = 0; i < 4; i++) { rect(330, 366 + i * 5, 36, 4, '#8FA3BF'); rect(1364, 366 + i * 5, 36, 4, '#8FA3BF'); }
    };

    const incoming = () => {
      const u = T / BEAT % 12, x = u < 1.3 ? mix(-560, 334, out(u / 1.3)) : u > 10 ? mix(334, -900, Math.pow(clamp((u - 10) / 1.5), 2)) : 334;
      const sent = d => clamp((u - 1.5 - d * 2) / 1.8);
      truck(x, -1, '#FF8A1F', () => { for (let d = 0; d < 4; d++) if (!sent(d)) drum(34 + d * 58, FLOOR); });
      for (let d = 0; d < 4; d++) { const k = sent(d); if (k > 0 && k < 1) drum(mix(300 - d * 58, 490, inOut(k)), FLOOR); }
    };

    const making = f => {
      // intake, pipe, mixing tank
      rect(440, 410, 104, GROUND - 410, '#1B5FB4', 8); rect(452, 424, 80, 30, '#0E3F80', 4); [0, 1, 2].forEach(i => disc(470 + i * 22, 439, 6, Math.sin(T * 4 + i * 2) > 0 ? '#B6F03C' : '#5C7BA8'));
      line([[492, 410], [492, 168], [640, 168], [640, 200]], 20, '#8FA3BF'); c.save(); c.setLineDash([16, 20]); c.lineDashOffset = -T * 60; c.lineCap = 'butt'; c.strokeStyle = OIL; c.lineWidth = 8; c.beginPath(); c.moveTo(492, 410); c.lineTo(492, 168); c.lineTo(640, 168); c.lineTo(640, 200); c.stroke(); c.restore();
      rect(572, 420, 14, 140, '#8FA3BF'); rect(694, 420, 14, 140, '#8FA3BF'); rect(560, 190, 160, 242, '#C5D0DE', 26);
      c.save(); c.beginPath(); c.roundRect(580, 218, 120, 176, 14); c.clip(); rect(580, 218, 120, 176, '#EEF3F8');
      const top = 264 + Math.sin(T * .7) * 12; c.fillStyle = OIL; c.beginPath(); c.moveTo(580, 400); for (let i = 0; i <= 12; i++) c.lineTo(580 + i * 10, top + Math.sin(T * 5 + i * .8) * 4); c.lineTo(700, 400); c.fill();
      rect(636, 200, 8, 170, '#5C7BA8'); [318, 362].forEach((y, i) => { const w = Math.cos(T * 4 + i * 1.5) * 44; rect(640 - Math.abs(w), y - 7, Math.abs(w) * 2, 14, '#0E3F80', 5); });
      for (let i = 0; i < 5; i++) { const q = (T * .5 + i * .21) % 1; c.globalAlpha = .6 * (1 - q); disc(596 + i * 22, 390 - q * 110, 4 + i % 3, '#FFE08A'); } c.globalAlpha = 1; c.restore();
      rect(620, 176, 40, 18, '#0E3F80', 4);
      // filling and capping heads
      const pour = f > .48 && f < .95, press = Math.sin(clamp((f - .5) / .4) * Math.PI) * 24;
      line([[720, 250], [811, 250], [811, 284]], 14, '#8FA3BF'); rect(789, 280, 44, 22, '#1B5FB4', 4); if (pour) rect(807, 302, 8, 68, OIL);
      rect(926, 200, 12, 70 + press, '#8FA3BF'); rect(908, 190, 48, 26, '#1B5FB4', 4); rect(914, 264 + press, 36, 18, '#FF3D94', 4);
    };

    const worker = x => {
      const b = Math.sin(T * 2) * 2, reach = Math.sin(clamp((T / BEAT % 3 - 1) / .9) * Math.PI);
      line([[x - 12, 440], [x - 12, 552]], 24, NAVY); line([[x + 14, 440], [x + 14, 552]], 24, NAVY); line([[x, 348 + b], [x, 428]], 62, '#FF8A1F'); rect(x - 31, 378 + b, 62, 9, '#FFE08A'); line([[x, 320 + b], [x, 306 + b]], 20, '#96603C');
      disc(x, 284 + b, 27, '#B4764C'); disc(x - 9, 285 + b, 3, INK); disc(x + 9, 285 + b, 3, INK); c.strokeStyle = '#6B3626'; c.lineWidth = 3; c.beginPath(); c.arc(x, 291 + b, 8, .3, 2.84); c.stroke();
      c.fillStyle = '#FFD23F'; c.beginPath(); c.arc(x, 276 + b, 30, Math.PI, 0); c.fill(); rect(x - 36, 272 + b, 72, 8, '#FFD23F', 4);
      return () => { line([[x - 30, 346 + b], [x - 44, 392], [x - 30 + reach * 8, 412 + reach * 22]], 17, '#F4A04A'); line([[x + 30, 346 + b], [x + 46, 392], [x + 32, 412 + reach * 40]], 17, '#F4A04A'); disc(x - 30 + reach * 8, 414 + reach * 22, 10, '#B4764C'); disc(x + 32, 414 + reach * 40, 10, '#B4764C'); };
    };

    stage(canvas, (ctx, w, h, time) => {
      c = ctx; T = time + 40; // start with the line already running
      const beat = T / BEAT, N = Math.floor(beat), f = beat - N, wide = w > 860;
      const k = wide ? Math.min(w / 1870, (h - 60) / 700) : (h - 50) / 700;
      // on small screens the view follows the goods from one end of the plant to the other
      const tour = time % 26, look = tour < 21 ? mix(150, 1620, inOut(clamp(tour / 21)) * .35 + clamp(tour / 21) * .65) : mix(1620, 150, inOut((tour - 21) / 5));
      const ox = wide ? (w - 1732 * k) / 2 : w / 2 - clamp(still ? 1050 : look, w / 2 / k, 1800 - w / 2 / k) * k, oy = h - 660 * k;
      rect(0, oy + GROUND * k, w, h, '#CFC5B1'); c.translate(ox, oy); c.scale(k, k);
      building(); belt(356, 470, FLOOR, T * 40);
      incoming(); belt(690, 1036, CAN, beat * 60); belt(880, 1392, FLOOR, beat * 60);

      // cans: out of the tank, filled, capped, dropped into the carton three at a time
      const cartons = [], first = Math.floor((N - 13) / 3);
      for (let b = first; b <= first + 5; b++) cartons.push({ b, m: beat - 3 * b - 6 });
      const filling = cartons.find(q => q.m >= -3 && q.m < 0), fx = b => 1062 - (1 - step(clamp(b.m + 3, 0, 1))) * 150;
      if (filling) { rect(fx(filling) - 62, FLOOR - 76, 124, 70, '#94683D'); }
      for (let n = 0; n <= 3; n++) {
        const i = N - n, x = 690 + 121 * (n - 1 + step(f)), slot = ((i % 3) + 3) % 3 - 1; if (n === 0) continue;
        const fall = n === 3 ? clamp((f - .42) / .34) : 0, fill = n === 1 ? clamp((f - .5) / .45) : 1;
        can(n === 3 ? mix(x, 1062 + slot * 38, fall) : x, CAN + fall * fall * (FLOOR - 4 - CAN), n === 1 ? fill : 1, n > 2 || (n === 2 && f > .68));
      }
      if (filling) for (let i = 3 * filling.b; i < 3 * filling.b + 3; i++) if (N - i > 3) can(1062 + (((i % 3) + 3) % 3 - 1) * 38, FLOOR - 4, 1, true);
      making(f);
      rect(856, 420, 74, GROUND - 420, '#1B5FB4', 8); rect(868, 436, 50, 10, '#0E3F80', 3); rect(868, 454, 50, 10, '#0E3F80', 3);

      // the lorry leaves with six cartons; an empty one backs in
      const p = ((beat - 28) % 18 + 18) % 18, aboard = p < 1.6 ? 6 : Math.floor(p / 3), dx = p < 1.6 ? p * p * 380 : p < 2.3 ? 980 * (1 - out((p - 1.6) / .7)) : 0;
      const spot = q => [236 - (q % 3) * 84, FLOOR - (q > 2 ? 48 : 0)];
      truck(1398 + dx, 1, '#FF3D94', () => { rect(0, 378, 276, 10, '#B9C6D6'); rect(0, 388, 276, 112, '#E6ECF3'); for (let q = 0; q < aboard; q++) carton(...spot(q), .62, 1, 1); });
      const arms = worker(1212);
      cartons.forEach(({ b, m }) => {
        if (m < -3 || m >= 7) return;
        if (m < 0) return carton(fx({ m }), FLOOR, 1, 0, 0);
        const q = ((b % 6) + 6) % 6, [sx, sy] = spot(q), go = inOut(clamp(m - 6));
        const x = 1062 + 150 * step(clamp(m, 0, 1)) + 136 * step(clamp(m - 3, 0, 1));
        carton(mix(x, 1398 + sx, go), mix(FLOOR, sy, go) - Math.sin(go * Math.PI) * 14, mix(1, .62, go), clamp((m - .5) / .4), clamp((m - 1.5) / .4));
      });
      arms();
      label('Material in', 190); label('Making', 590); label('Filling', 872); label('Packing', 1130); label('Dispatch', 1560);
    }, true);
  }

  /* ---------- 4. Trading: three distributors send their orders to one stack ---------- */
  if ($('[data-scene="branches"]')) {
    const canvas = $('[data-scene="branches"]');
    const shops = [{ x: -5.6, z: .7, c: '#FF8A1F', o: 0 }, { x: -3.1, z: -3.9, c: '#FF3D94', o: .37 }, { x: 1.2, z: -5.3, c: '#B6F03C', o: .7 }];
    stage(canvas, (c, w, h, time) => {
      const u = Math.min(w / 16, h / 9.8), I = isoOf(w * .51, h * .69, u), end = [2.2, 1.9];
      const sheet = (x, y, z, tab) => { const a = .85, b = .6; poly(c, [I(x - a, y, z - b), I(x + a, y, z - b), I(x + a, y, z + b), I(x - a, y, z + b)], '#FBFAF6'); poly(c, [I(x - a + .15, y, z + b - .32), I(x - a + .55, y, z + b - .32), I(x - a + .55, y, z + b), I(x - a + .15, y, z + b)], tab); };
      c.lineWidth = Math.max(1.5, u * .05); c.strokeStyle = 'rgba(255,255,255,.22)';
      const way = s => { const a = [s.x + 1, s.z + 2.1], flip = Math.abs(a[0] - end[0]) > Math.abs(a[1] - end[1]); return [a, flip ? [end[0], a[1]] : [a[0], end[1]], end]; };
      shops.forEach(s => { c.beginPath(); way(s).forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...I(q[0], 0, q[1]))); c.stroke(); });
      shops.slice().sort((a, b) => a.x + a.z - b.x - b.z).forEach(s => {
        block(c, I, s.x, 0, s.z, 2, 1.75, 1.7, '#F1EEE6');
        const f = s.z + 1.7; poly(c, [I(s.x + .2, 0, f), I(s.x + .75, 0, f), I(s.x + .75, 1.05, f), I(s.x + .2, 1.05, f)], '#1B5FB4'); poly(c, [I(s.x + .95, .4, f), I(s.x + 1.8, .4, f), I(s.x + 1.8, 1.05, f), I(s.x + .95, 1.05, f)], '#A9C8EA');
        for (let k = 0; k < 5; k++) { const a = s.x - .05 + k * .42; poly(c, [I(a, 1.6, f), I(a + .42, 1.6, f), I(a + .42, 1.18, f + .6), I(a, 1.18, f + .6)], k % 2 ? '#FFFFFF' : s.c); }
      });
      // the stack gains a sheet with every arrival, and is filed away when it is full
      const rate = .3, trips = shops.map(s => time * rate + s.o), landed = trips.reduce((n, t) => n + Math.floor(t), 0), full = 26, n = landed % full + 4;
      for (let k = 0; k < n; k++) block(c, I, end[0] - .95, k * .1, end[1] - .7, 1.9, .085, 1.4, k % 5 === 3 ? '#DCE5EF' : '#FBFAF6');
      for (let k = 2; k < n; k += 4) { const y = k * .1, f = end[1] + .7; poly(c, [I(end[0] - .6, y, f), I(end[0] - .25, y, f), I(end[0] - .25, y - .16, f), I(end[0] - .6, y - .16, f)], shops[k / 2 % 3 | 0].c); }
      shops.forEach((s, i) => {
        const t = trips[i] % 1, e = inOut(clamp(t / .96)), [a, b, d] = way(s), l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(d[0] - b[0], d[1] - b[1]), at = e * (l1 + l2);
        const q = at < l1 ? [mix(a[0], b[0], at / l1), mix(a[1], b[1], at / l1)] : [mix(b[0], d[0], (at - l1) / l2), mix(b[1], d[1], (at - l1) / l2)];
        sheet(q[0], .12 + clamp((e - .72) / .28) * (n * .1 + .3), q[1], s.c);
      });
    }, true);
  }

  /* ---------- 5. Professional services: a client's papers are reviewed and come back as one report ---------- */
  if ($('[data-scene="meeting"]')) {
    const canvas = $('[data-scene="meeting"]'), title = canvas.nextElementSibling, LOOP = 14.5;
    const NAVY = '#10294D', BLUE = '#1B5FB4', PINK = '#FF3D94', INK = '#15171A', PALE = '#C3CDDA';
    const part = (t, a, b) => inOut(clamp((t - a) / (b - a)));
    // a point that moves through [time, x, y] stops
    const along = (t, stops) => { let p = stops[0]; for (const s of stops) { if (t < s[0]) { const e = part(t, p[0], s[0]); return [mix(p[1], s[1], e), mix(p[2], s[2], e)]; } p = s; } return [p[1], p[2]]; };
    let c;
    const rect = (x, y, w, h, col, r = 0) => { c.fillStyle = col; c.beginPath(); r ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); c.fill(); };
    const disc = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    const line = (pts, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...p)); c.stroke(); };
    const text = (s, x, y, size, col, align = 'left') => { c.font = `500 ${size}px "Host Grotesk", sans-serif`; c.textAlign = align; c.fillStyle = col; c.fillText(s, x, y); };
    const arm = ([sx, sy], [hx, hy], side, sleeve, skin) => {
      const dx = hx - sx, dy = hy - sy, d = Math.min(198, Math.hypot(dx, dy)) || 1, b = Math.min(d * .24, Math.sqrt(Math.max(0, 1e4 - d * d / 4)));
      const ex = sx + dx / 2 - side * dy / d * b, ey = sy + dy / 2 + side * dx / d * b;
      line([[sx, sy], [ex, ey], [hx, hy]], 30, sleeve); disc(hx, hy, 15, skin);
    };
    // one of the client's papers: a letter, a table or a chart
    const paper = (kind, x, y, k, marks, tick) => {
      c.save(); c.translate(x, y); c.scale(k, k); rect(-38, -50, 80, 104, '#AEBBCB', 3); rect(-40, -52, 80, 104, '#FFFFFF', 3);
      rect(-30, -42, 34, 8, BLUE);
      if (kind === 0) [0, 1, 2, 3, 4].forEach(i => rect(-30, -24 + i * 14, [60, 52, 60, 44, 30][i], 6, PALE));
      if (kind === 1) for (let r = 0; r < 4; r++) for (let q = 0; q < 3; q++) rect(-30 + q * 21, -24 + r * 17, 18, 12, r ? '#DCE4EE' : PALE);
      if (kind === 2) { [22, 38, 30, 50].forEach((v, i) => rect(-29 + i * 16, 40 - v, 11, v, '#9CCBF5')); rect(-30, 40, 62, 3, PALE); }
      if (marks > 0) [[-30, 4, 60, 6], [-9, 10, 18, 12], [19, -10, 11, 50]].forEach((m, i) => { if (i === kind) { c.globalAlpha *= marks; rect(...m, PINK); } });
      if (tick > 0) { c.globalAlpha = 1; disc(34, -46, 17 * out(tick), BLUE); if (tick > .6) line([[26, -46], [32, -39], [43, -53]], 5, '#FFFFFF'); }
      c.restore();
    };
    const report = (x, y, k) => {
      c.save(); c.translate(x, y); c.scale(k, k); rect(-42, -56, 92, 118, '#FFFFFF', 4); rect(-48, -62, 92, 118, PINK, 4); rect(-48, -62, 10, 118, shade(PINK, .82), 3);
      text('Report', -28, -32, 21, '#FFFFFF'); [18, 30, 46].forEach((v, i) => rect(-26 + i * 20, 38 - v, 14, v, '#FFFFFF')); c.restore();
    };
    const person = (x, look, skin, top, hair, smile, suit) => {
      const b = Math.sin(look.t * 1.8 + x) * 2;
      if (!suit) { c.fillStyle = hair; c.beginPath(); c.roundRect(x - 45, -262 + b, 90, 112, [44, 44, 20, 20]); c.fill(); }
      c.fillStyle = top; c.beginPath(); c.roundRect(x - 68, -160 + b, 136, 190, [44, 44, 0, 0]); c.fill();
      if (suit) { poly(c, [[x - 24, -161 + b], [x + 24, -161 + b], [x, -66 + b]], '#FFFFFF'); poly(c, [[x - 7, -152 + b], [x + 7, -152 + b], [x + 9, -100 + b], [x, -84 + b], [x - 9, -100 + b]], PINK); }
      line([[x, -184 + b], [x, -160 + b]], 30, shade(skin, .88)); if (suit) poly(c, [[x - 24, -162 + b], [x + 24, -162 + b], [x, -140 + b]], '#FFFFFF');
      disc(x, -214 + b, 38, skin);
      c.fillStyle = hair; c.beginPath();
      if (suit) { c.arc(x, -222 + b, 40, Math.PI * .98, Math.PI * 2.02); c.quadraticCurveTo(x + 8, -240 + b, x - 40, -222 + b); }
      else { c.arc(x, -218 + b, 42, Math.PI, 0); c.quadraticCurveTo(x + 22, -246 + b, x + 4, -247 + b); c.quadraticCurveTo(x - 30, -244 + b, x - 42, -218 + b); }
      c.fill();
      const fx = x + look.x * 7, blink = look.t % 4.3 < .12 ? .15 : 1;
      [-13, 13].forEach(d => { c.fillStyle = INK; c.beginPath(); c.ellipse(fx + d, -212 + b + look.y * 3, 4, 4.6 * blink, 0, 0, 7); c.fill(); });
      c.strokeStyle = INK; c.lineWidth = 3.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(fx - 10, -195 + b); c.quadraticCurveTo(fx, -195 + b + smile * 11, fx + 10, -195 + b); c.stroke();
    };

    stage(canvas, (ctx, w, h, time) => {
      c = ctx; const t = still ? 11.4 : (time + .2) % LOOP;
      const head = title.offsetTop + title.offsetHeight + 16, k = Math.min(w / 720, (h - head) / 590), side = (w / k - 720) / 2;
      const spare = (h - head) / k - 590, foot = 178 + clamp(spare * .5, 0, 90), TOP = -clamp(412 + spare * .5, 412, 470);
      c.translate(side * k, h - foot * k); c.scale(k, k);
      rect(-side - 5, 96, 730 + side * 2, 400, '#D5DEE9');

      // the screen: papers are collected, read, then turned into one clear summary
      const SX = 206, SW = 308, SH = -176 - TOP, mid = TOP + 40 + (SH - 40) / 2, sum = part(t, 6, 6.7), wipe = 1 - part(t, 13.5, 14.2);
      rect(SX - 10, TOP - 10, SW + 20, SH + 20, NAVY, 10); rect(SX, TOP, SW, SH, '#F7F9FC', 3); rect(SX, TOP, SW, 38, BLUE, 3);
      c.globalAlpha = wipe; text(sum < .5 ? 'Client documents' : 'Summary', SX + 14, TOP + 27, 22, '#FFFFFF'); c.globalAlpha = 1;
      const slots = [0, 1, 2].map(i => [SX + 58 + i * 96, mid]), scan = clamp((t - 3.7) / 1.7);
      if (sum > 0) {
        c.globalAlpha = wipe; const base = TOP + SH - 24;
        [46, 68, 60, 92, 118].forEach((v, i) => { const g = part(t, 6.4 + i * .16, 7.1 + i * .16) * (SH - 40) / 196; rect(SX + 24 + i * 34, base - v * g, 24, v * g, i === 4 ? PINK : ['#9CCBF5', '#6FAFEA', '#3F86D2', BLUE][i]); });
        rect(SX + 18, base, 176, 4, NAVY);
        [0, 1, 2].forEach(i => { const g = clamp((t - 7 - i * .25) / .3), y = TOP + 72 + i * (SH - 84) / 3; if (!g) return; disc(SX + 218, y, 10 * out(g), BLUE); line([[SX + 213, y], [SX + 217, y + 4], [SX + 223, y - 4]], 3, '#FFFFFF'); rect(SX + 236, y - 4, [54, 42, 50][i] * g, 8, PALE); });
        c.globalAlpha = 1;
      }

      const hand = along(t, [[0, 540, -14], [.3, 500, -74], [3, 500, -74], [3.6, 540, -14], [9, 540, -14], [9.5, 440, -96], [10.1, 540, -92], [10.7, 372, -84], [12.5, 372, -84], [13.1, 540, -14]]);
      const own = along(t, [[0, 180, -14], [3.3, 180, -14], [3.9, 236, -196], [7.6, 236, -196], [8.3, 262, -104], [8.8, 262, -104], [9.5, 346, -100], [10, 300, -60], [10.7, 348, -84], [12.5, 348, -84], [13.1, 180, -14]]);
      const shake = t > 10.7 && t < 12.4 ? Math.sin((t - 10.7) * 11) * 7 : 0; hand[1] += shake; own[1] += shake;
      const glad = part(t, 6.8, 7.6) * (1 - part(t, 13.4, 14.2)), watch = part(t, .5, 1) * (1 - part(t, 8.2, 8.8));
      person(118, { x: 1, y: -watch, t: time }, '#8C5A3C', NAVY, '#1E1512', 1, true);
      person(602, { x: -1, y: -watch, t: time }, '#DDA37A', '#8EC1EF', '#5A3325', mix(-.12, 1, glad), false);

      // the table
      rect(20, 0, 680, 22, BLUE, 5); rect(52, 22, 616, 74, '#154A8F');
      rect(70, -7, 84, 8, '#F7C9DD', 2); rect(74, -14, 78, 8, '#FFFFFF', 2); rect(648, -30, 26, 30, '#FFFFFF', 4); c.strokeStyle = '#FFFFFF'; c.lineWidth = 5; c.beginPath(); c.arc(676, -17, 8, -1.4, 1.4); c.stroke();

      // papers go up to the screen one by one
      if (sum < 1) slots.forEach(([x, y], i) => {
        const go = part(t, .4 + i * .95, 1.4 + i * .95); if (t < .3 + i * .95) return;
        c.save(); c.globalAlpha = 1 - sum;
        paper(i, mix(mix(488, x, go), 360, sum), mix(mix(-96, y, go), mid, sum) - Math.sin(go * Math.PI) * 24, mix(1.02, mix(1, .4, sum), go), clamp((scan - .2 - i * .2) * 5), clamp((t - 5.1 - i * .18) / .3)); c.restore();
      });
      if (scan > 0 && scan < 1) rect(mix(SX + 6, SX + SW - 10, scan), TOP + 44, 5, SH - 50, PINK);

      // the finished report: off the screen, across the table, kept by the client
      const inHand = t > 9.9, at = along(t, [[7.6, 360, mid], [8.4, 290, -116], [8.8, 290, -116], [9.5, 394, -112], [10.1, 500, -104], [10.7, 614, -74], [13.1, 614, -74], [13.9, 614, 90]]);
      const held = () => { if (t > 7.6 && t < 13.9) { c.save(); c.beginPath(); c.rect(-side, -900, 720 + side * 2, 900); c.clip(); report(...at, mix(.3, 1, part(t, 7.6, 8.4))); c.restore(); } };
      if (inHand) held();
      arm([66, -128], [70, -14], 1, '#1A3A68', '#8C5A3C');
      arm([654, -128], along(t, [[10.1, 640, -14], [10.7, 654, -50], [13.1, 654, -50], [13.6, 640, -14]]), -1, '#79B1E4', '#DDA37A');
      if (!inHand) held();
      arm([172, -128], own, 1, '#1A3A68', '#8C5A3C'); arm([548, -128], hand, -1, '#79B1E4', '#DDA37A');

      // where the work has got to
      const now = t < 3.6 ? 0 : t < 7.6 ? 1 : 2;
      ['Documents in', 'Reviewed', 'Report out'].forEach((s, i) => { const x = [130, 360, 590][i], on = i === now; text(s, x, 144, 28, on ? INK : '#566274', 'center'); if (on) rect(x - 50, 156, 100, 5, PINK); });
    }, true);
  }

  /* ---------- Pause ---------- */
  const btns = [...document.querySelectorAll('[data-pause]')];
  if (still) btns.forEach(b => { b.hidden = true; });
  btns.forEach(b => b.addEventListener('click', () => { paused = !paused; btns.forEach(x => { x.textContent = paused ? 'Play animations' : 'Pause animations'; }); }));
})();
