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

  /* ---------- Hero film ---------- */
  {
    const film = $('.hero__video');
    const toggle = $('.hero__toggle');
    let wanted = !reduce && !navigator.connection?.saveData; // should it be running?
    let inView = true;
    const showStill = () => { film.poster = film.dataset.poster; film.classList.add('is-on'); };
    const paint = () => {
      toggle.classList.toggle('is-playing', wanted);
      toggle.setAttribute('aria-label', wanted ? 'Pause background film' : 'Play background film');
    };
    const giveUp = () => { wanted = false; showStill(); paint(); };

    // Adaptive (HLS) streaming: the film is stored at 1080p, 720p, 480p and 360p in
    // 3-second chunks, and quality follows the visitor's connection, so a slow
    // network lowers the picture instead of stopping it. Apple browsers stream HLS
    // natively; everywhere else hls.js (self-hosted, loaded on first play) does it.
    let attaching = null;
    const attach = () => attaching || (attaching = new Promise((resolve, reject) => {
      const src = matchMedia('(min-width: 761px)').matches ? film.dataset.src : film.dataset.srcMobile;
      const native = film.canPlayType('application/vnd.apple.mpegurl');
      if (native && navigator.vendor === 'Apple Computer, Inc.') { film.src = src; resolve(); return; }
      const script = document.createElement('script');
      script.src = 'assets/vendor/hls.light.min.js';
      script.onload = () => {
        const Hls = window.Hls;
        if (!Hls || !Hls.isSupported()) {
          if (native) { film.src = src; resolve(); } else reject(new Error('HLS unsupported'));
          return;
        }
        const downlink = navigator.connection?.downlink; // Mbit/s, where the browser reports it
        const hls = new Hls({
          capLevelToPlayerSize: true, // never fetch more pixels than the screen shows
          abrEwmaDefaultEstimate: downlink ? downlink * 7e5 : 1e6, // first-chunk guess, bit/s
          maxBufferLength: 30, // the whole 27 s film once it is flowing
          // A 3 s chunk that has not arrived within 6 s is abandoned and fetched again
          // at a lower quality, so a sudden slowdown costs a moment, not a long freeze.
          fragLoadPolicy: { default: {
            maxTimeToFirstByteMs: 4000, maxLoadTimeMs: 6000,
            timeoutRetry: { maxNumRetry: 4, retryDelayMs: 0, maxRetryDelayMs: 0 },
            errorRetry: { maxNumRetry: 6, retryDelayMs: 1000, maxRetryDelayMs: 8000 },
          } },
        });
        let recovered = false;
        hls.on(Hls.Events.ERROR, (_, d) => {
          if (!d.fatal) return; // hls.js retries these itself
          if (d.type === Hls.ErrorTypes.NETWORK_ERROR) hls.startLoad();
          else if (d.type === Hls.ErrorTypes.MEDIA_ERROR && !recovered) { recovered = true; hls.recoverMediaError(); }
          else { hls.destroy(); giveUp(); }
        });
        hls.loadSource(src);
        hls.attachMedia(film);
        resolve();
      };
      script.onerror = () => reject(new Error('hls.js failed to load'));
      document.head.append(script);
    }));

    const sync = () => {
      if (!wanted || !inView) { film.pause(); return; }
      attach().then(() => wanted && inView && film.play()).catch(err => {
        if (err.name === 'AbortError') return; // paused again before it started
        giveUp(); // autoplay blocked (e.g. low power mode) or the stream is unavailable
      });
    };
    film.muted = true;
    // Play the film a little slower than it was cut (27 s becomes about 34 s), so the
    // captions have time to be read. Browsers can reset the rate when a source loads.
    const SPEED = 0.8;
    const setSpeed = () => { film.defaultPlaybackRate = SPEED; film.playbackRate = SPEED; };
    setSpeed();
    film.addEventListener('loadedmetadata', setSpeed);
    film.addEventListener('playing', () => film.classList.add('is-on'));
    toggle.addEventListener('click', () => { wanted = !wanted; paint(); sync(); });
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; sync(); }).observe(film);
    toggle.hidden = false;
    if (!wanted) showStill();
    paint();
  }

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
     A dotted Earth: land is a 360x180 bitmap (assets/globe-land.bin, one bit per
     degree, from Natural Earth). Dots are spaced evenly over the land, turned,
     tilted and projected each frame; arcs of light travel between unnamed hubs.
     Drag to turn it. It pauses when off screen. */
  {
    const wrap = $('.globe');
    const cv = $('.globe__canvas');
    const g = cv.getContext('2d');
    const TILT = 0.36, SPIN = 0.09; // radians; radians per second
    const HUBS = [[40.7, -74], [37.8, -122.4], [19.4, -99.1], [-23.5, -46.6], [51.5, -0.1], [48.9, 2.4], [52.5, 13.4],
      [25.2, 55.3], [24.7, 46.7], [-1.3, 36.8], [6.5, 3.4], [28.6, 77.2], [19.1, 72.9], [1.35, 103.8], [22.3, 114.2],
      [35.7, 139.7], [-33.9, 151.2], [-37.8, 145], [43.7, -79.4], [-33.9, 18.4]].map(([la, lo]) => [la * Math.PI / 180, lo * Math.PI / 180]);
    let dots = null, W = 0, R = 0, dpr = 1, rot = 0.6, tilt = TILT, vel = 0, last = 0, seen = false, running = false;
    let arcs = [], nextArc = 0, held = null;

    const unit = (la, lo) => [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)];
    const view = ([x, y, z]) => { // spin about the pole, then tilt toward the viewer
      const cr = Math.cos(rot), sr = Math.sin(rot), ct = Math.cos(tilt), st = Math.sin(tilt);
      const x1 = x * cr + z * sr, z1 = -x * sr + z * cr;
      return [x1, y * ct - z1 * st, y * st + z1 * ct];
    };
    const size = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = cv.clientWidth; cv.width = cv.height = Math.round(W * dpr);
      R = W * 0.4;
    };
    const build = buf => {
      const bits = new Uint8Array(buf), out = [], step = 1.55;
      const land = (la, lo) => {
        const row = Math.min(179, Math.floor(90 - la)), col = Math.floor(((lo + 180) % 360 + 360) % 360);
        return (bits[row * 45 + (col >> 3)] >> (7 - (col & 7))) & 1;
      };
      for (let la = -84; la <= 84; la += step) {
        const d = step / Math.cos(la * Math.PI / 180);
        for (let lo = -180; lo < 180; lo += d) if (land(la, lo)) out.push(unit(la * Math.PI / 180, lo * Math.PI / 180));
      }
      return out;
    };
    const slerp = (a, b, t) => {
      const w = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])), s = Math.sin(w) || 1;
      const k1 = Math.sin((1 - t) * w) / s, k2 = Math.sin(t * w) / s;
      return [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2];
    };
    const spawn = t => {
      let a, b, w;
      do { a = HUBS[Math.random() * HUBS.length | 0]; b = HUBS[Math.random() * HUBS.length | 0];
        w = Math.acos(Math.min(1, unit(...a).reduce((s, v, i) => s + v * unit(...b)[i], 0))); } while (w < 0.6 || w > 2.4);
      arcs.push({ a: unit(...a), b: unit(...b), w, t0: t, life: 2.2 + w * 0.6 });
    };

    function draw(t) {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, W);
      const c = W / 2;
      // atmosphere and body
      let gr = g.createRadialGradient(c, c, R * 0.9, c, c, R * 1.28);
      gr.addColorStop(0, 'rgba(10,159,214,.22)'); gr.addColorStop(1, 'rgba(10,159,214,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(c, c, R * 1.28, 0, 7); g.fill();
      gr = g.createRadialGradient(c - R * .35, c - R * .4, R * .1, c, c, R);
      gr.addColorStop(0, '#13202a'); gr.addColorStop(1, '#0a1014');
      g.fillStyle = gr; g.beginPath(); g.arc(c, c, R, 0, 7); g.fill();
      g.strokeStyle = 'rgba(10,159,214,.35)'; g.lineWidth = 1; g.stroke();
      // land dots, grouped into brightness buckets so each bucket is one fill
      const buckets = Array.from({ length: 7 }, () => []);
      for (const d of dots) {
        const [x, y, z] = view(d);
        const k = z > 0 ? 1 + Math.min(5, Math.floor(z * 6)) : (z > -0.5 ? 0 : -1);
        if (k >= 0) buckets[k].push(c + x * R, c - y * R, z);
      }
      buckets.forEach((pts, k) => {
        if (!pts.length) return;
        g.fillStyle = k === 0 ? 'rgba(10,159,214,.07)' : `rgba(${k > 4 ? '120,205,240' : '10,159,214'},${0.3 + k * 0.12})`;
        const s = k === 0 ? 1.1 : 1.2 + k * 0.14;
        g.beginPath();
        for (let i = 0; i < pts.length; i += 3) g.rect(pts[i] - s / 2, pts[i + 1] - s / 2, s, s);
        g.fill();
      });
      // arcs of light between hubs
      g.lineCap = 'round';
      arcs = arcs.filter(a => t - a.t0 < a.life);
      for (const a of arcs) {
        const p = (t - a.t0) / a.life, head = Math.min(1, p * 1.7), tail = Math.max(0, (p - 0.45) * 1.8);
        const N = 40, lift = 0.12 + a.w * 0.09;
        let prev = null;
        for (let i = 0; i <= N; i++) {
          const u = tail + (head - tail) * i / N;
          const q = slerp(a.a, a.b, u), h = 1 + lift * Math.sin(Math.PI * u);
          const [x, y, z] = view([q[0] * h, q[1] * h, q[2] * h]);
          const pt = [c + x * R, c - y * R], vis = z > -0.05 || Math.hypot(x, y) > 1;
          if (prev && vis && prev[2]) {
            g.strokeStyle = `rgba(80,196,240,${0.25 + 0.75 * i / N})`; g.lineWidth = 1.6;
            g.beginPath(); g.moveTo(prev[0], prev[1]); g.lineTo(pt[0], pt[1]); g.stroke();
          }
          prev = [pt[0], pt[1], vis];
        }
        // hub pulses: origin as the arc leaves, destination as it lands
        for (const [end, k] of [[a.a, p], [a.b, head >= 1 ? (p - 1 / 1.7) * 2.2 : -1]]) {
          if (k < 0 || k > 1) continue;
          const [x, y, z] = view(end);
          if (z <= 0) continue;
          g.strokeStyle = `rgba(120,205,240,${1 - k})`; g.lineWidth = 1.2;
          g.beginPath(); g.arc(c + x * R, c - y * R, 2 + k * 10, 0, 7); g.stroke();
          g.fillStyle = '#E8F6FC'; g.beginPath(); g.arc(c + x * R, c - y * R, 1.8, 0, 7); g.fill();
        }
      }
    }
    function frame(now) {
      if (!running) return;
      requestAnimationFrame(frame);
      const t = now / 1000, dt = Math.min(0.05, t - (last || t)); last = t;
      if (!held) { vel += (SPIN - vel) * Math.min(1, dt * 1.5); rot += vel * dt; tilt += (TILT - tilt) * Math.min(1, dt * 2); }
      if (t > nextArc) { spawn(t); nextArc = t + 0.55 + Math.random() * 0.6; }
      draw(t);
    }
    const run = on => {
      if (on === running || !dots) return;
      running = on && !reduce;
      if (running) { last = 0; requestAnimationFrame(frame); } else draw(performance.now() / 1000);
    };

    wrap.addEventListener('pointerdown', e => {
      held = { x: e.clientX, y: e.clientY, rot, tilt, t: performance.now() };
      wrap.setPointerCapture(e.pointerId);
    });
    wrap.addEventListener('pointermove', e => {
      if (!held) return;
      const k = 2.4 / W, nr = held.rot + (e.clientX - held.x) * k;
      vel = (nr - rot) / Math.max(0.016, (performance.now() - held.t) / 1000); held.t = performance.now();
      rot = nr; tilt = Math.max(-0.5, Math.min(1, held.tilt + (e.clientY - held.y) * k));
      if (!running) draw(performance.now() / 1000);
    });
    const release = () => { held = null; vel = Math.max(-3, Math.min(3, vel)); };
    wrap.addEventListener('pointerup', release);
    wrap.addEventListener('pointercancel', release);
    addEventListener('resize', () => { size(); if (dots && !running) draw(performance.now() / 1000); });

    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !seen) {
        seen = true;
        fetch('assets/globe-land.bin').then(r => r.arrayBuffer()).then(buf => {
          dots = build(buf); size(); run(true);
        }).catch(() => { wrap.hidden = true; });
      } else run(e.isIntersecting);
    }, { rootMargin: '200px' }).observe(wrap);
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
    const body = `${words.value}\n\n${email.value} (${form.region.value})`;
    location.href = `mailto:hello@wordtowork.com?subject=${encodeURIComponent('New project enquiry')}&body=${encodeURIComponent(body)}`;
    note.classList.add('ok');
    note.textContent = 'Your email app should now be open with the message ready to send. If not, write to hello@wordtowork.com.';
  });
})();
