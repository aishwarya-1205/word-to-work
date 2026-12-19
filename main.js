/* ==========================================================================
   WordtoWork — interactions (vanilla, no dependencies)
   ========================================================================== */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- Entrance ---------- */
  const ready = () => document.documentElement.classList.add('is-ready');
  // wait for the typeface, but never hold the page back for it
  Promise.race([document.fonts ? document.fonts.ready : 0, new Promise(r => setTimeout(r, 600))]).then(ready);

  /* ---------- Clocks ---------- */
  const clocks = $$('[data-clock]').map(el => [el, new Intl.DateTimeFormat('en-GB', {
    timeZone: el.dataset.clock, hour: '2-digit', minute: '2-digit', hour12: false,
  })]);
  const tickClocks = () => clocks.forEach(([el, f]) => { el.textContent = f.format(new Date()); });
  tickClocks(); setInterval(tickClocks, 5000);
  $('[data-year]').textContent = new Date().getFullYear();

  /* ---------- Nav ---------- */
  const nav = $('.nav');
  const onNav = () => nav.classList.toggle('is-scrolled', scrollY > 24);
  addEventListener('scroll', onNav, { passive: true });
  onNav();

  const burger = $('.nav__burger');
  const menu = $('.menu');
  const setMenu = open => {
    document.body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.body.style.overflow = open ? 'hidden' : '';
  };
  burger.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
  matchMedia('(min-width: 961px)').addEventListener('change', e => { if (e.matches) setMenu(false); });

  /* ---------- Reveal on view ---------- */
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  $$('.reveal, .pcard, .wont__list li').forEach(el => io.observe(el));

  /* ---------- Manifesto word scrub ---------- */
  const scrub = $('[data-scrub]');
  scrub.innerHTML = scrub.textContent.trim().split(/\s+/)
    .map(w => `<span class="w">${w}</span>`).join(' ');
  const words = $$('.w', scrub);
  const manifesto = $('.manifesto');

  /* ---------- Process horizontal scroll ---------- */
  const proc = $('.process');
  const track = $('.process__track');
  const bar = $('.process__progress i');
  const mobile = matchMedia('(max-width: 760px), (max-height: 620px)');

  function onScroll() {
    const vh = innerHeight;

    // manifesto
    const mr = manifesto.getBoundingClientRect();
    const mp = clamp((-mr.top + vh * 0.45) / (mr.height - vh * 0.65), 0, 1);
    const lit = Math.floor(mp * words.length * 1.02);
    words.forEach((w, i) => w.classList.toggle('on', i < lit));

    // process
    if (!mobile.matches) {
      const r = proc.getBoundingClientRect();
      const p = clamp(-r.top / (r.height - vh), 0, 1);
      const dist = Math.max(0, track.scrollWidth - document.documentElement.clientWidth);
      track.style.transform = `translate3d(${-p * dist}px,0,0)`;
      bar.style.transform = `scaleX(${p})`;
    }
  }
  addEventListener('scroll', () => requestAnimationFrame(onScroll), { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* ---------- Contact form (mailto fallback — wire to your backend/CRM) ---------- */
  const form = $('.start__form');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const words = form.words, email = form.email, note = $('.start__note', form);
    words.classList.toggle('is-invalid', !words.value.trim());
    email.classList.toggle('is-invalid', !email.validity.valid || !email.value);
    if (!words.value.trim() || !email.validity.valid || !email.value) {
      note.classList.remove('ok');
      note.textContent = 'Please add a short description and a valid work email.';
      (words.value.trim() ? email : words).focus();
      return;
    }
    const body = `${words.value}\n\n${email.value} (${form.region.value})`;
    location.href = `mailto:hello@wordtowork.com?subject=${encodeURIComponent('New project enquiry')}&body=${encodeURIComponent(body)}`;
    note.classList.add('ok');
    note.textContent = 'Your email app should now be open with the message ready to send. If not, write to hello@wordtowork.com.';
  });

  /* ==========================================================================
     HERO — the lens machine
     One client sentence at a time is typed out, dissolves into particles,
     passes through the (intact) neon W, and leaves as a working module.
     ========================================================================== */
  const canvas = $('.hero__canvas');
  const ctx = canvas.getContext('2d');
  const PAIRS = [
    ['Our invoices live in six Excel files', 'ERP · Finance'],
    ['Stock never matches the warehouse', 'ERP · Inventory sync'],
    ['We need a site people book on', 'Web · Booking platform'],
    ['Staff retype data into three systems', 'Automation · Data bridge'],
    ['Can AI reply to our WhatsApp leads?', 'AI · Lead agent'],
    ['Sales follow-ups keep slipping', 'CRM · Sales pipeline'],
    ['Approvals take a week over email', 'Workflow · Approvals'],
    ['Our drivers still use paper forms', 'Mobile · Field app'],
    ['Reports take our team two days', 'Dashboard · Live KPIs'],
    ['We lost access to our own code', 'Recovery · Code and access'],
    ['Payroll runs across four entities', 'ERP · HR and WPS payroll'],
    ['Customers ask the same 50 questions', 'AI · Support assistant'],
    ['We can’t see which branch is profitable', 'BI · Branch P&L'],
    ['Quotations take us three days', 'Automation · Instant quotes'],
  ];
  // The neon mark, in its own 188×110 coordinate space (same as #mark in index.html)
  const LENS = [
    { x: 36.88, rx: 9.52, ry: 44.8, r: -24, c: '0,123,167', a: 0.6 },
    { x: 74.96, rx: 11.76, ry: 45.92, r: 24, c: '0,123,167', a: 0.82 },
    { x: 113.04, rx: 14, ry: 47.04, r: -24, c: '10,159,214', a: 1 },
    { x: 151.12, rx: 17.36, ry: 49.28, r: 24, c: '255,45,149', a: 1 },
  ];
  // one cycle (seconds)
  const T_TYPE = 1.4, T_HOLD = 3.2, T_ABSORB = 3.2, ABSORB_LEN = 1.2, T_PULSE = 4.0, T_EMIT = 4.6, CYCLE = 6.4;

  let W = 0, H = 0, DPR = 1, last = 0, clock = 0, pairIdx = 0, cur = null, chips = [];
  let pad = 20;
  const hlOut = $('.hl--out');
  let visible = true;

  function size() {
    DPR = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * DPR; canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    pad = parseFloat(getComputedStyle($('.hero')).paddingLeft);
    hlOut.style.left = `${layout().outX}px`;
    if (cur) cur.fs = 0; // re-fit text
  }
  const small = () => W < 760;
  const ease = t => 1 - Math.pow(1 - t, 3);
  const easeIn = t => t * t * t;

  function layout() {
    const sm = small();
    const logoH = sm ? clamp(H * 0.3, 64, 90) : clamp(Math.min(H * 0.5, W * 0.13), 84, 170);
    const s = logoH / 110;
    const cx = W * 0.5, cy = H * (sm ? 0.53 : 0.56);
    const ox = cx - 94 * s, oy = cy - 55 * s;
    const lenses = LENS.map(l => ({ ...l, X: ox + l.x * s, Y: cy, RX: l.rx * s, RY: l.ry * s }));
    return {
      pad, sm, s, cx, cy, lenses,
      left: ox, right: ox + 188 * s,
      // where the sentence sits
      qx: pad, qy: sm ? 52 : cy - 18, qMax: sm ? W - pad * 2 : ox - pad - 56,
      // where finished modules stack
      outX: sm ? pad : ox + 188 * s + 72, outY: sm ? H - 44 : cy,
    };
  }

  function next() {
    const [say, get] = PAIRS[pairIdx++ % PAIRS.length];
    cur = { say, get, fs: 0, emitted: false, seeds: [...say].map(() => Math.random()) };
  }

  function fitFont(G) {
    if (cur.fs) return;
    let fs = G.sm ? 19 : 24;
    do { ctx.font = `400 ${fs}px Sora, sans-serif`; } while (ctx.measureText(cur.say).width > G.qMax && --fs > 12);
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
    if (glow > 0.01) { ctx.shadowColor = `rgba(${L.c},${0.55 * glow})`; ctx.shadowBlur = 22 * glow; }
    ctx.fillStyle = `rgba(${L.c},${Math.min(1, L.a + 0.25 * glow)})`;
    ctx.beginPath(); ctx.ellipse(0, 0, L.RX, L.RY, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    if (glow > 0.01) { // brief white-hot core as the pulse passes
      ctx.fillStyle = `rgba(255,255,255,${0.12 * glow})`;
      ctx.beginPath(); ctx.ellipse(0, 0, L.RX * 0.45, L.RY * 0.8, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible || !W) return;
    const dt = Math.min((now - (last || now)) / 1000, 0.05); last = now;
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
    ctx.font = `400 ${fs}px Sora, sans-serif`;
    ctx.textBaseline = 'alphabetic';
    const typed = reduce ? n : Math.floor(clamp(t / T_TYPE, 0, 1) * n);
    for (let i = 0; i < n; i++) {
      if (i >= typed) break;
      const gx = G.qx + cur.xs[i], gy = G.qy;
      // characters nearest the lens leave first
      const d = T_ABSORB + (1 - i / n) * 0.45 + (cur.seeds[i % cur.seeds.length] || 0) * 0.08;
      const p = reduce ? 0 : clamp((t - d) / (ABSORB_LEN - 0.4), 0, 1);
      if (p <= 0) {
        const fresh = typed === n ? 1 : clamp((typed - i) / 3, 0.35, 1);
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
        ctx.fillStyle = '#0A9FD6'; ctx.fillRect(cx, G.qy - fs * 0.78, 2, fs * 0.92);
      }
    }

    // the W: intact, with a pulse running lens 1 → 4 after the words arrive
    G.lenses.forEach((L, i) => {
      const pt = (t - T_PULSE - i * 0.11) / 0.42;
      const glow = reduce ? 0 : (pt > 0 && pt < 1 ? Math.sin(pt * Math.PI) : 0) * (i === 3 ? 1 : 0.8);
      drawLens(L, glow);
    });

    if (!cur.emitted && t >= T_EMIT) { cur.emitted = true; emit(G, cur.get); }

    // finished modules: an editorial line item — category, name, hairline.
    // Newest sits on the axis; older ones step up and fade.
    const k = 1 - Math.exp(-dt * 7);
    const lane = G.sm ? 0 : Math.min(H * 0.2, 72);
    const nfs = G.sm ? 17 : 21, cfs = 12;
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
      ctx.font = `500 ${cfs}px Sora, sans-serif`;
      ctx.fillStyle = '#0A9FD6';
      ctx.fillText(cat, 0, -nfs * 0.95);
      // module name
      ctx.font = `500 ${nfs}px Sora, sans-serif`;
      ctx.fillStyle = '#F4F8FA';
      ctx.fillText(name || cat, 0, nfs * 0.35);
      const nw = ctx.measureText(name || cat).width;
      // hairline that draws in as the item lands; rose on the newest
      const draw = ease(clamp(c.k * 1.15, 0, 1));
      ctx.fillStyle = c.slot === 0 ? '#0A9FD6' : 'rgba(126,148,159,.6)';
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
    clock = reduce ? T_HOLD - 0.1 : T_TYPE; // the first sentence is already readable on arrival
  }
  addEventListener('resize', size);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(frame));
})();
