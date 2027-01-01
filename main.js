/* ==========================================================================
   WordtoWork — interactions (vanilla, no dependencies)
   ========================================================================== */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- Entrance ---------- */
  const ready = () => document.documentElement.classList.add('is-ready');
  // wait for the typeface, but never hold the page back for it
  Promise.race([document.fonts ? document.fonts.ready : 0, new Promise(r => setTimeout(r, 600))]).then(ready);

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

  /* ---------- Services deck ----------
     The cards sit in one grid cell; data-p is each card's place in the stack
     (0 = front). Next sends the front card out to the right and round to the
     back; the tabs, arrows, arrow keys and a swipe all move the deck. While it
     is on screen and not being used, it advances itself: the active tab's bar
     fills over --deck-ms and its animationend turns the next card. */
  {
    const deck = $('[data-deck]');
    const cards = $$('.card', deck);
    const tabs = $$('.deck__tab', deck);
    const now = $('[data-deck-now]', deck);
    const stage = $('.deck__stage', deck);
    const tablist = $('.deck__tabs', deck);
    const n = cards.length;
    let front = 0;

    const place = () => {
      cards.forEach((card, i) => {
        const p = (i - front + n) % n;
        card.dataset.p = p;
        card.style.setProperty('--p', Math.min(p, 3));
        card.inert = p !== 0;
        card.setAttribute('aria-hidden', p !== 0);
      });
      tabs.forEach((t, i) => {
        const on = i === front;
        t.setAttribute('aria-selected', on);
        t.tabIndex = on ? 0 : -1;
        if (on) { // keep the active chip in view on phones without moving the page
          const l = t.offsetLeft - tablist.offsetLeft - 16;
          if (tablist.scrollWidth > tablist.clientWidth) tablist.scrollTo({ left: l, behavior: reduce ? 'auto' : 'smooth' });
        }
      });
      now.textContent = String(front + 1).padStart(2, '0');
    };
    const once = (el, cls) => {
      el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
      el.addEventListener('animationend', () => el.classList.remove(cls), { once: true });
    };
    const go = (to, dir = 1) => {
      to = (to + n) % n;
      if (to === front) return;
      const was = cards[front];
      front = to;
      if (dir > 0) once(was, 'is-out'); // old front flies out and round to the back
      else once(cards[front], 'is-in'); // new front swings in from the side
      place();
    };
    const next = () => go(front + 1, 1);
    const prev = () => go(front - 1, -1);

    $('[data-deck-next]', deck).addEventListener('click', next);
    $('[data-deck-prev]', deck).addEventListener('click', prev);
    tabs.forEach((t, i) => t.addEventListener('click', () => go(i, i > front ? 1 : -1)));
    tablist.addEventListener('keydown', e => {
      const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (k === undefined && e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault();
      if (e.key === 'Home') go(0, -1); else if (e.key === 'End') go(n - 1, 1); else go(front + k, k);
      tabs[front].focus();
    });

    // swipe or drag the front card
    let drag = null;
    stage.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('button')) return;
      drag = { x: e.clientX, y: e.clientY, dx: 0, card: cards[front], on: false };
    });
    addEventListener('pointermove', e => {
      if (!drag) return;
      drag.dx = e.clientX - drag.x;
      if (!drag.on && Math.abs(drag.dx) > 8 && Math.abs(drag.dx) > Math.abs(e.clientY - drag.y)) {
        drag.on = true; drag.card.classList.add('is-dragging'); deck.classList.add('is-held');
      }
      if (drag.on) drag.card.style.transform = `translateX(${drag.dx}px) rotate(${drag.dx / 28}deg)`;
    });
    const endDrag = () => {
      if (!drag) return;
      const { card, dx, on } = drag; drag = null;
      if (!on) return;
      card.classList.remove('is-dragging'); card.style.transform = '';
      deck.classList.remove('is-held');
      if (dx < -60) next(); else if (dx > 60) prev();
    };
    addEventListener('pointerup', endDrag);
    addEventListener('pointercancel', endDrag);

    // autoplay: only on screen, never while hovered or focused, never for reduced motion
    if (!reduce) {
      deck.addEventListener('animationend', e => {
        if (e.target.classList.contains('deck__bar') && deck.classList.contains('is-auto')) next();
      });
      const hold = on => () => deck.classList.toggle('is-held', on);
      deck.addEventListener('pointerenter', hold(true));
      deck.addEventListener('pointerleave', hold(false));
      deck.addEventListener('focusin', hold(true));
      deck.addEventListener('focusout', e => { if (!deck.contains(e.relatedTarget)) deck.classList.remove('is-held'); });
      new IntersectionObserver(([e]) => deck.classList.toggle('is-auto', e.isIntersecting), { threshold: 0.35 }).observe(deck);
    }
    place();
  }

  /* ---------- Globe ----------
     A dotted horizon: the top of a large globe, its land picked out in rows of
     dots (from a Natural Earth land mask, assets/globe-land.webp), under a
     cerulean rim of light. Arcs of light fan out from one point in the Atlantic
     to the continents, and pulses run along them. The globe and its dots are
     drawn once to an offscreen canvas; only the arcs move. It runs only while on
     screen, and reduced motion gets a still frame. */
  {
    const wrap = $('.globe');
    const cv = $('.globe__canvas');
    const g = cv.getContext('2d');
    const rad = d => d * Math.PI / 180;
    const LAT0 = rad(-22), LON0 = rad(-20);     // the point of the globe facing us (below the frame)
    const HUB = [31, -26];
    const ENDS = [[40.7, -74], [43.7, -79.4], [25.8, -80.2], [19.4, -99.1], [4.7, -74.1], [-23.5, -46.6],
      [51.5, -0.1], [40.4, -3.7], [52.5, 13.4], [6.5, 3.4], [30, 31.2], [25.2, 55.3], [-1.3, 36.8]];
    let mask = null, layer = null, W = 0, H = 0, dpr = 1, R = 0, cx = 0, cy = 0;
    let arcs = [], t0 = 0, running = false, seen = false;

    const unit = (la, lo) => { la = rad(la); lo = rad(lo); return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)]; };
    const view = ([x, y, z]) => { // turn the world so (LAT0, LON0) faces us, north up
      const cl = Math.cos(LON0), sl = Math.sin(LON0);
      const x1 = x * cl - z * sl, z1 = x * sl + z * cl;
      const c = Math.cos(LAT0), s = Math.sin(LAT0);
      return [x1, y * c - z1 * s, y * s + z1 * c];
    };
    const scr = ([x, y]) => [cx + x * R, cy - y * R];
    const slerp = (a, b, t, w) => {
      const s = Math.sin(w), k1 = Math.sin((1 - t) * w) / s, k2 = Math.sin(t * w) / s;
      return [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2];
    };

    const size = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      R = Math.max(W * .6, H * 1.3);
      cx = W / 2; cy = H * .17 + R;
    };

    // the globe, rim and dots: drawn once per size
    function paintLayer() {
      layer = document.createElement('canvas');
      layer.width = cv.width; layer.height = cv.height;
      const l = layer.getContext('2d');
      l.scale(dpr, dpr);
      // rim of light: a soft glow hugging the limb, brightest at the crown
      const rim = l.createLinearGradient(cx - R, 0, cx + R, 0);
      rim.addColorStop(0, 'rgba(0,101,138,0)'); rim.addColorStop(.3, 'rgba(0,123,167,.55)');
      rim.addColorStop(.5, 'rgba(10,159,214,.95)'); rim.addColorStop(.7, 'rgba(0,123,167,.55)'); rim.addColorStop(1, 'rgba(0,101,138,0)');
      l.save(); l.filter = `blur(${Math.round(R * .03)}px)`; l.strokeStyle = rim; l.lineWidth = R * .022;
      l.beginPath(); l.arc(cx, cy, R, 0, Math.PI * 2); l.stroke(); l.restore();
      l.save(); l.filter = `blur(${Math.round(R * .09)}px)`; l.globalAlpha = .5; l.strokeStyle = rim; l.lineWidth = R * .05;
      l.beginPath(); l.arc(cx, cy, R + R * .02, 0, Math.PI * 2); l.stroke(); l.restore();
      // the body, dark, a little lighter under the rim
      const body = l.createRadialGradient(cx, cy, R * .82, cx, cy, R);
      body.addColorStop(0, '#0A0E12'); body.addColorStop(1, '#0F1B23');
      l.fillStyle = body; l.beginPath(); l.arc(cx, cy, R, 0, Math.PI * 2); l.fill();
      // rows of dots: land bright, sea a faint grid
      const step = Math.max(.9, Math.min(1.6, 1500 / R)); // degrees between dots, finer on a bigger globe
      const land = [], sea = [];
      for (let la = -84; la <= 84; la += step) {
        const d = step / Math.cos(rad(la));
        for (let lo = -180; lo < 180; lo += d) {
          const [x, y, z] = view(unit(la, lo));
          if (z <= 0.02) continue;
          const [sx, sy] = scr([x, y]);
          if (sy > H + 4 || sx < -4 || sx > W + 4) continue;
          const mx = Math.floor((lo + 180) / 360 * mask.w) % mask.w, my = Math.min(mask.h - 1, Math.floor((90 - la) / 180 * mask.h));
          (mask.d[(my * mask.w + mx) * 4] > 127 ? land : sea).push(sx, sy, z);
        }
      }
      const dots = (pts, col, a0, a1, r0) => {
        for (let k = 0; k < 4; k++) { // four depth bands: dots shrink and fade toward the limb
          l.fillStyle = `rgba(${col},${a0 + (a1 - a0) * k / 3})`; l.beginPath();
          for (let i = 0; i < pts.length; i += 3) {
            const z = pts[i + 2]; if (Math.min(3, z * 4.6 | 0) !== k) continue;
            const r = r0 * (.45 + .55 * Math.sqrt(z));
            l.moveTo(pts[i] + r, pts[i + 1]); l.arc(pts[i], pts[i + 1], r, 0, Math.PI * 2);
          }
          l.fill();
        }
      };
      const dr = Math.max(.9, Math.min(1.5, R / 700));
      dots(sea, '120,160,180', .1, .24, dr * .85);
      dots(land, '150,210,235', .38, .9, dr * 1.15);
      // a crisp limb line over the glow
      l.strokeStyle = 'rgba(120,205,240,.5)'; l.lineWidth = 1;
      l.beginPath(); l.arc(cx, cy, R, Math.PI * 1.08, Math.PI * 1.92); l.stroke();
    }

    function buildArcs() {
      const a = unit(...HUB);
      arcs = ENDS.map((e, i) => {
        const b = unit(...e), w = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
        const lift = .012 + w * .055, N = 48, pts = [];
        for (let j = 0; j <= N; j++) {
          const u = j / N, p = slerp(a, b, u, w), h = 1 + lift * Math.sin(Math.PI * u);
          const [x, y, z] = view([p[0] * h, p[1] * h, p[2] * h]);
          pts.push([...scr([x, y]), z > -.02 || Math.hypot(x, y) > 1]);
        }
        const [ex, ey, ez] = view(b);
        return { pts, end: ez > 0 ? scr([ex, ey]) : null, delay: i * .12 + (i % 3) * .05, period: 3.2 + (i * 1.37) % 2.4, phase: (i * .61) % 1 };
      });
    }

    const easeOut = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
    function draw(t) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, cv.width, cv.height);
      g.drawImage(layer, 0, 0);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.lineCap = 'round';
      const [hx, hy] = arcs[0].pts[0];
      for (const a of arcs) {
        const grow = easeOut((t - .3 - a.delay) / 1.6), n = a.pts.length - 1, upto = Math.floor(grow * n);
        if (upto < 1) continue;
        // the arc, one stroke: brightest at the hub, fading toward its end
        const last = a.pts[upto];
        const lg = g.createLinearGradient(hx, hy, last[0], last[1]);
        lg.addColorStop(0, 'rgba(110,205,240,.75)'); lg.addColorStop(1, `rgba(10,159,214,${.25 + .1 * (1 - grow)})`);
        g.strokeStyle = lg; g.lineWidth = 1.2; g.beginPath();
        let pen = false;
        for (let j = 0; j <= upto; j++) { const p = a.pts[j]; if (!p[2]) { pen = false; continue; } pen ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); pen = true; }
        g.stroke();
        if (grow < 1) continue;
        // a pulse running out along it
        const pp = ((t / a.period) + a.phase) % 1, head = pp * 1.25 * n, tail = head - n * .16;
        if (tail < n) {
          const j0 = Math.max(0, Math.floor(tail)), j1 = Math.min(n, Math.floor(head));
          if (j1 > j0) {
            const pg = g.createLinearGradient(a.pts[j0][0], a.pts[j0][1], a.pts[j1][0], a.pts[j1][1]);
            pg.addColorStop(0, 'rgba(200,240,255,0)'); pg.addColorStop(1, 'rgba(220,245,255,.95)');
            g.strokeStyle = pg; g.lineWidth = 2; g.beginPath(); pen = false;
            for (let j = j0; j <= j1; j++) { const p = a.pts[j]; if (!p[2]) { pen = false; continue; } pen ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); pen = true; }
            g.stroke();
          }
        }
        // its landing point, which flares as a pulse arrives
        if (a.end) {
          const [ex, ey] = a.end, f = Math.max(0, 1 - Math.abs(head - n) / (n * .12));
          g.fillStyle = `rgba(10,159,214,${.22 + .3 * f})`; g.beginPath(); g.arc(ex, ey, 5 + 5 * f, 0, Math.PI * 2); g.fill();
          g.fillStyle = `rgba(190,235,250,${.75 + .25 * f})`; g.beginPath(); g.arc(ex, ey, 2.2, 0, Math.PI * 2); g.fill();
        }
      }
      // the hub: a white core in a breathing halo, with a ripple
      const on = easeOut((t - .1) / .8), br = .5 + .5 * Math.sin(t * 2.2), rp = (t % 2.6) / 2.6;
      let halo = g.createRadialGradient(hx, hy, 0, hx, hy, 26);
      halo.addColorStop(0, `rgba(10,159,214,${(.45 + .15 * br) * on})`); halo.addColorStop(1, 'rgba(10,159,214,0)');
      g.fillStyle = halo; g.beginPath(); g.arc(hx, hy, 26, 0, Math.PI * 2); g.fill();
      g.strokeStyle = `rgba(120,210,245,${.5 * (1 - rp) * on})`; g.lineWidth = 1.2;
      g.beginPath(); g.arc(hx, hy, 6 + rp * 22, 0, Math.PI * 2); g.stroke();
      g.fillStyle = `rgba(255,255,255,${on})`; g.beginPath(); g.arc(hx, hy, 4.2, 0, Math.PI * 2); g.fill();
    }

    function frame(now) {
      if (!running) return;
      requestAnimationFrame(frame);
      draw((now - t0) / 1000);
    }
    const run = on => {
      on = on && !!layer;
      if (on === running) return;
      running = on && !reduce;
      if (running) requestAnimationFrame(frame);
    };
    const setup = () => { size(); paintLayer(); buildArcs(); draw(reduce ? 99 : (performance.now() - t0) / 1000); };

    addEventListener('resize', () => { if (!mask) return; const w = cv.clientWidth, h = cv.clientHeight; if (w !== W || h !== H) setup(); });
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !seen) {
        seen = true;
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas'); c.width = 720; c.height = 360;
          const x = c.getContext('2d'); x.drawImage(img, 0, 0, 720, 360);
          mask = { w: 720, h: 360, d: x.getImageData(0, 0, 720, 360).data };
          t0 = performance.now(); setup(); wrap.classList.add('is-ready'); run(true);
        };
        img.onerror = () => { wrap.hidden = true; };
        img.src = 'assets/globe-land.webp';
      } else run(e.isIntersecting);
    }, { rootMargin: '100px' }).observe(wrap);
  }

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
    const body = `${words.value}\n\nRequest: ${form.want.value}\nIndustry: ${form.industry.value}\nRegion: ${form.region.value}\nReply to: ${email.value}`;
    location.href = `mailto:hello@wordtowork.net?subject=${encodeURIComponent(form.want.value + ' (website enquiry)')}&body=${encodeURIComponent(body)}`;
    note.classList.add('ok');
    note.textContent = 'Your email app should now be open with the message ready to send. If not, write to hello@wordtowork.net.';
  });
})();
