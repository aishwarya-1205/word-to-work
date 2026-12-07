/* ==========================================================================
   WordtoWork — interactions (vanilla, no dependencies)
   ========================================================================== */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- Loader ---------- */
  const loader = $('.loader');
  const count = $('.loader__count');
  const t0 = performance.now();
  const LOAD_MS = reduce ? 200 : 1500;
  (function tick(now) {
    const p = clamp((now - t0) / LOAD_MS, 0, 1);
    count.textContent = String(Math.round((1 - Math.pow(1 - p, 3)) * 100)).padStart(3, '0');
    if (p < 1) return requestAnimationFrame(tick);
    const finish = () => {
      loader.classList.add('done');
      document.body.classList.remove('is-loading');
      setTimeout(() => document.body.classList.add('is-ready'), 250);
      setTimeout(() => loader.remove(), 1300);
    };
    document.fonts ? document.fonts.ready.then(finish) : finish();
  })(t0);

  /* ---------- Clocks ---------- */
  const fmt = {};
  const clockEls = $$('[data-clock]');
  function tickClocks() {
    const now = new Date();
    clockEls.forEach(el => {
      const tz = el.dataset.clock, sec = el.hasAttribute('data-sec');
      const key = tz + sec;
      fmt[key] ||= new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', ...(sec && { second: '2-digit' }), hour12: false });
      el.textContent = fmt[key].format(now);
    });
  }
  tickClocks(); setInterval(tickClocks, 1000);
  $('[data-year]').textContent = new Date().getFullYear();

  /* ---------- Nav ---------- */
  const nav = $('.nav');
  let lastY = 0;
  addEventListener('scroll', () => {
    const y = scrollY;
    nav.classList.toggle('is-scrolled', y > 40);
    nav.classList.toggle('is-hidden', y > lastY && y > 400 && !document.body.classList.contains('menu-open'));
    lastY = y;
  }, { passive: true });

  const burger = $('.nav__burger');
  const menu = $('.menu');
  const setMenu = open => {
    document.body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', open);
    menu.setAttribute('aria-hidden', !open);
    document.body.style.overflow = open ? 'hidden' : '';
  };
  burger.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));

  /* ---------- Reveal on view ---------- */
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
  $$('.reveal, .pcard').forEach(el => io.observe(el));
  // "What we'll never do": strike on the way in, un-strike on the way out, so it replays on every pass
  const strikeIO = new IntersectionObserver(entries => {
    entries.forEach(e => e.target.classList.toggle('in', e.isIntersecting));
  }, { threshold: 0.6 });
  $$('.wont__list li').forEach(el => strikeIO.observe(el));

  /* ---------- Manifesto word scrub ---------- */
  const scrub = $('[data-scrub]');
  const HOT = ['opposite', 'written', 'click,', 'yours.'];
  scrub.innerHTML = scrub.textContent.trim().split(/\s+/)
    .map(w => `<span class="w${HOT.includes(w) ? ' hot' : ''}">${w}</span>`).join(' ');
  const words = $$('.w', scrub);
  const manifesto = $('.manifesto');

  /* ---------- Process horizontal scroll ---------- */
  const proc = $('.process');
  const track = $('.process__track');
  const bar = $('.process__progress i');
  const mobile = matchMedia('(max-width: 760px)');

  function onScroll() {
    const vh = innerHeight;

    // manifesto
    const mr = manifesto.getBoundingClientRect();
    const mp = clamp((-mr.top + vh * 0.25) / (mr.height - vh * 0.6), 0, 1);
    const lit = Math.floor(mp * words.length * 1.02);
    words.forEach((w, i) => w.classList.toggle('on', i < lit));

    // process
    if (!mobile.matches) {
      const r = proc.getBoundingClientRect();
      const p = clamp(-r.top / (r.height - vh), 0, 1);
      const dist = track.scrollWidth - innerWidth;
      track.style.transform = `translate3d(${-p * dist}px,0,0)`;
      bar.style.transform = `scaleX(${p})`;
    }
  }
  addEventListener('scroll', () => requestAnimationFrame(onScroll), { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* ---------- Services accordion ---------- */
  $$('.svc__row').forEach(row => {
    const btn = $('.svc__top', row);
    btn.addEventListener('click', () => {
      const open = !row.classList.contains('is-open');
      $$('.svc__row.is-open').forEach(r => { r.classList.remove('is-open'); $('.svc__top', r).setAttribute('aria-expanded', 'false'); });
      row.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', open);
    });
  });

  /* ---------- Cursor + magnetic ---------- */
  if (fine && !reduce) {
    const cur = $('.cursor'), label = $('.cursor__label');
    let mx = innerWidth / 2, my = innerHeight / 2, cx = mx, cy = my;
    addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; cur.classList.add('is-on'); }, { passive: true });
    document.addEventListener('mouseleave', () => cur.classList.remove('is-on'));
    (function loop() {
      cx = lerp(cx, mx, 0.2); cy = lerp(cy, my, 0.2);
      cur.style.transform = `translate3d(${cx}px,${cy}px,0)`;
      requestAnimationFrame(loop);
    })();
    document.addEventListener('mouseover', e => {
      const lab = e.target.closest('[data-cursor]');
      const link = e.target.closest('a, button, select, textarea, input');
      cur.classList.toggle('is-label', !!lab);
      label.textContent = lab ? lab.dataset.cursor : '';
      cur.classList.toggle('is-link', !lab && !!link);
    });

    $$('.magnetic').forEach(el => {
      el.addEventListener('mousemove', e => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
        el.style.transform = `translate(${x * 0.22}px, ${y * 0.32}px)`;
      });
      el.addEventListener('mouseleave', () => { el.style.transform = ''; });
    });
  }

  /* ---------- Contact form (mailto fallback — wire to your backend/CRM) ---------- */
  const form = $('.start__form');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const words = form.words, email = form.email, note = $('.start__note', form);
    words.classList.toggle('is-invalid', !words.value.trim());
    email.classList.toggle('is-invalid', !email.validity.valid || !email.value);
    if (!words.value.trim() || !email.validity.valid || !email.value) {
      note.textContent = 'Just two things needed: your words, and an email to reply to.';
      return;
    }
    const body = `${words.value}\n\n— ${email.value} (${form.region.value})`;
    location.href = `mailto:hello@wordtowork.com?subject=${encodeURIComponent('New project — in my words')}&body=${encodeURIComponent(body)}`;
    note.classList.add('ok');
    note.textContent = 'Received. A senior engineer will reply within one business day.';
  });

  /* ==========================================================================
     HERO — the lens machine
     One client sentence at a time is typed out, dissolves into particles,
     passes through the (intact) neon W, and leaves as a working module.
     ========================================================================== */
  const canvas = $('.hero__canvas');
  const ctx = canvas.getContext('2d');
  const PAIRS = [
    ['our invoices live in six excel files', 'ERP · Finance'],
    ['stock never matches the warehouse', 'ERP · Inventory sync'],
    ['we need a site people actually book on', 'Web · Booking platform'],
    ['staff retype data into three systems', 'Automation · Data bridge'],
    ['can AI reply to our WhatsApp leads?', 'AI · Lead agent'],
    ['approvals take a week over email', 'Workflow · Approvals'],
    ['reports take our team two days', 'Dashboard · Live KPIs'],
    ['our last developer vanished', 'Rescue · Code recovered'],
    ['payroll across 4 entities, 3 visas', 'ERP · HR & WPS payroll'],
    ['customers ask the same 50 questions', 'AI · Support assistant'],
    ['we can’t see which branch is profitable', 'BI · Branch P&L'],
    ['quotations take us three days', 'Automation · Instant quotes'],
  ];
  // The neon mark, in its own 188×110 coordinate space (same as #mark in index.html)
  const LENS = [
    { x: 36.88, rx: 9.52, ry: 44.8, r: -24, c: '0,123,167', a: 0.6 },
    { x: 74.96, rx: 11.76, ry: 45.92, r: 24, c: '0,123,167', a: 0.82 },
    { x: 113.04, rx: 14, ry: 47.04, r: -24, c: '10,159,214', a: 1 },
    { x: 151.12, rx: 17.36, ry: 49.28, r: 24, c: '255,45,149', a: 1 },
  ];
  // one cycle (seconds)
  const T_TYPE = 1.3, T_HOLD = 2.4, T_ABSORB = 2.4, ABSORB_LEN = 1.0, T_PULSE = 3.05, T_EMIT = 3.55, CYCLE = 4.6;

  let W = 0, H = 0, DPR = 1, last = 0, clock = 0, pairIdx = 0, cur = null, chips = [];
  let mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  let visible = true;

  function size() {
    DPR = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * DPR; canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (cur) cur.fs = 0; // re-fit text
  }
  const small = () => W < 760;
  const ease = t => 1 - Math.pow(1 - t, 3);
  const easeIn = t => t * t * t;

  function layout() {
    const pad = clamp(W * 0.04, 20, 64);
    const sm = small();
    const logoH = sm ? clamp(H * 0.3, 64, 100) : clamp(H * 0.5, 110, 230);
    const s = logoH / 110;
    const cx = W * (sm ? 0.5 : 0.5) + mouse.x * 6, cy = H * (sm ? 0.56 : 0.5) + mouse.y * 4;
    const ox = cx - 94 * s, oy = cy - 55 * s;
    const lenses = LENS.map(l => ({ ...l, X: ox + l.x * s, Y: cy, RX: l.rx * s, RY: l.ry * s }));
    return {
      pad, sm, s, cx, cy, lenses,
      left: ox, right: ox + 188 * s,
      // where the sentence sits
      qx: pad, qy: sm ? H * 0.18 + 36 : cy - 22, qMax: sm ? W - pad * 2 : ox - pad - 56,
      // where finished modules stack
      outX: sm ? pad : ox + 188 * s + 72, outY: sm ? H * 0.9 : cy,
    };
  }

  function next() {
    const [say, get] = PAIRS[pairIdx++ % PAIRS.length];
    cur = { say: `“${say}”`, get, fs: 0, emitted: false, seeds: [...say].map(() => Math.random()) };
  }

  function fitFont(G) {
    if (cur.fs) return;
    let fs = G.sm ? 22 : 38;
    do { ctx.font = `italic 400 ${fs}px "Instrument Serif", serif`; } while (ctx.measureText(cur.say).width > G.qMax && --fs > 14);
    cur.fs = fs;
    // per-character x offsets, so each glyph can become its own particle
    const chars = [...cur.say]; let acc = '';
    cur.xs = chars.map(ch => { const x = ctx.measureText(acc).width; acc += ch; return x; });
    cur.ws = chars.map(ch => ctx.measureText(ch).width);
  }

  function emit(G, label) {
    chips.forEach(c => c.slot++);
    chips.push({ label, slot: 0, x: G.lenses[3].X, y: G.cy, k: 0 });
    chips = chips.filter(c => c.slot < 3);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function drawLens(L, glow) {
    ctx.save();
    ctx.translate(L.X, L.Y);
    ctx.rotate((L.r * Math.PI) / 180);
    if (glow > 0.01) { ctx.shadowColor = `rgba(${L.c},${0.9 * glow})`; ctx.shadowBlur = 36 * glow; }
    ctx.fillStyle = `rgba(${L.c},${Math.min(1, L.a + 0.25 * glow)})`;
    ctx.beginPath(); ctx.ellipse(0, 0, L.RX, L.RY, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    if (glow > 0.01) { // brief white-hot core as the pulse passes
      ctx.fillStyle = `rgba(255,255,255,${0.22 * glow})`;
      ctx.beginPath(); ctx.ellipse(0, 0, L.RX * 0.45, L.RY * 0.8, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible || !W) return;
    const dt = Math.min((now - (last || now)) / 1000, 0.05); last = now;
    mouse.x = lerp(mouse.x, mouse.tx, 0.05); mouse.y = lerp(mouse.y, mouse.ty, 0.05);
    if (!reduce) clock += dt;
    if (clock >= CYCLE) { clock -= CYCLE; next(); }
    const t = clock;

    ctx.clearRect(0, 0, W, H);
    const G = layout();
    fitFont(G);
    const fs = cur.fs, chars = [...cur.say], n = chars.length;
    const inlet = { x: G.lenses[0].X - G.lenses[0].RX, y: G.cy };

    // guide rails: input axis (desktop) and output arrow
    if (!G.sm) {
      const grd = ctx.createLinearGradient(G.pad, 0, inlet.x, 0);
      grd.addColorStop(0, 'rgba(126,148,159,0)'); grd.addColorStop(1, 'rgba(126,148,159,.35)');
      ctx.strokeStyle = grd; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(G.pad, G.cy); ctx.lineTo(inlet.x - 8, G.cy); ctx.stroke();
      ctx.strokeStyle = 'rgba(244,248,250,.28)';
      ctx.beginPath(); ctx.moveTo(G.right + 10, G.cy); ctx.lineTo(G.outX - 18, G.cy); ctx.stroke();
      ctx.fillStyle = 'rgba(244,248,250,.5)'; ctx.beginPath();
      ctx.moveTo(G.outX - 10, G.cy); ctx.lineTo(G.outX - 18, G.cy - 4.5); ctx.lineTo(G.outX - 18, G.cy + 4.5); ctx.closePath(); ctx.fill();
    }

    // the sentence: typed → held → dissolving into particles that stream into the W
    ctx.font = `italic 400 ${fs}px "Instrument Serif", serif`;
    ctx.textBaseline = 'alphabetic';
    const typed = reduce ? n : Math.floor(clamp(t / T_TYPE, 0, 1) * n);
    for (let i = 0; i < n; i++) {
      if (i >= typed) break;
      const gx = G.qx + cur.xs[i], gy = G.qy;
      // characters nearest the lens leave first
      const d = T_ABSORB + (1 - i / n) * 0.45 + (cur.seeds[i % cur.seeds.length] || 0) * 0.08;
      const p = reduce ? 0 : clamp((t - d) / (ABSORB_LEN - 0.4), 0, 1);
      if (p <= 0) {
        const fresh = clamp((typed - i) / 3, 0.35, 1);
        ctx.fillStyle = `rgba(244,248,250,${0.92 * fresh})`;
        ctx.fillText(chars[i], gx, gy);
        continue;
      }
      if (p >= 1 || chars[i] === ' ') continue;
      // glyph → particle on a gentle arc into the first lens
      const e = easeIn(p);
      const sx = gx + cur.ws[i] / 2, sy = gy - fs * 0.32;
      const x = lerp(sx, inlet.x, e);
      const y = lerp(sy, inlet.y, ease(p)) + Math.sin(p * Math.PI) * (cur.seeds[i % cur.seeds.length] - 0.5) * 24;
      const m = clamp(p * 1.4, 0, 1);
      ctx.fillStyle = `rgba(${Math.round(lerp(244, 10, m))},${Math.round(lerp(248, 159, m))},${Math.round(lerp(250, 214, m))},${1 - p * 0.3})`;
      if (p < 0.18) { // glyph shrinking away
        ctx.save(); ctx.translate(gx, gy); ctx.globalAlpha = 1 - p / 0.18;
        ctx.fillText(chars[i], (x - sx), (y - sy)); ctx.restore();
      }
      ctx.beginPath(); ctx.arc(x, y, lerp(2.2, 1.2, p), 0, Math.PI * 2); ctx.fill();
    }
    // typing caret
    if (!reduce && t < T_HOLD) {
      const on = t < T_TYPE || Math.floor(t * 2.5) % 2 === 0;
      if (on) {
        const cx = G.qx + (typed < n ? cur.xs[typed] : cur.xs[n - 1] + cur.ws[n - 1]) + 3;
        ctx.fillStyle = '#FF2D95'; ctx.fillRect(cx, G.qy - fs * 0.78, 2, fs * 0.92);
      }
    }

    // the W: intact, with a pulse running lens 1 → 4 after the words arrive
    G.lenses.forEach((L, i) => {
      const pt = (t - T_PULSE - i * 0.11) / 0.42;
      const glow = reduce ? 0 : (pt > 0 && pt < 1 ? Math.sin(pt * Math.PI) : 0) * (i === 3 ? 1 : 0.8);
      drawLens(L, glow + (i === 3 ? 0.12 + 0.08 * Math.sin(now / 700) : 0));
    });

    if (!cur.emitted && t >= T_EMIT) { cur.emitted = true; emit(G, cur.get); }

    // finished modules: an editorial line item — category, name, hairline.
    // Newest sits on the axis; older ones step up and fade.
    const k = 1 - Math.exp(-dt * 7);
    const lane = G.sm ? 0 : Math.min(H * 0.2, 72);
    const nfs = G.sm ? 17 : 21, cfs = G.sm ? 10 : 11;
    chips.forEach(c => {
      const tx = G.outX, ty = G.outY - c.slot * lane;
      c.x = lerp(c.x, tx, reduce ? 1 : k); c.y = lerp(c.y, ty, reduce ? 1 : k); c.k = lerp(c.k, 1, reduce ? 1 : k);
      const alpha = [1, 0.36, 0][c.slot] * c.k * (G.sm && c.slot > 0 ? 0 : 1);
      if (alpha < 0.01) return;
      const [cat, name] = c.label.split(' · ');
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(c.x, c.y);
      ctx.textBaseline = 'alphabetic';
      // category
      ctx.font = `500 ${cfs}px "JetBrains Mono", monospace`;
      ctx.fillStyle = '#0A9FD6';
      ctx.fillText(cat.toUpperCase().split('').join(String.fromCharCode(8202)), 0, -nfs * 0.95);
      // module name
      ctx.font = `500 ${nfs}px Sora, sans-serif`;
      ctx.fillStyle = '#F4F8FA';
      ctx.fillText(name || cat, 0, nfs * 0.35);
      const nw = ctx.measureText(name || cat).width;
      // hairline that draws in as the item lands; rose on the newest
      const draw = ease(clamp(c.k * 1.15, 0, 1));
      ctx.fillStyle = c.slot === 0 ? '#FF2D95' : 'rgba(126,148,159,.6)';
      ctx.fillRect(0, nfs * 0.85, (nw + 28) * draw, 1);
      ctx.restore();
    });
  }

  size();
  // start mid-story: two modules already delivered, the next sentence ready to type
  {
    const G = layout();
    [0, 1].forEach(() => { const [, get] = PAIRS[pairIdx++ % PAIRS.length]; emit(G, get); });
    chips.forEach(c => { c.k = 1; c.x = G.outX; c.y = G.outY - c.slot * (G.sm ? 0 : Math.min(H * 0.2, 72)); });
    next();
    if (reduce) clock = T_HOLD - 0.1;
  }
  addEventListener('resize', size);
  if (fine) addEventListener('mousemove', e => {
    mouse.tx = (e.clientX / innerWidth - 0.5) * 2;
    mouse.ty = (e.clientY / innerHeight - 0.5) * 2;
  }, { passive: true });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(frame));
})();
