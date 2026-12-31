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
        const conn = navigator.connection;
        const downlink = conn?.downlink; // Mbit/s where the browser reports it (Chrome caps it at 10)
        const slow = conn?.saveData || /(^|-)2g|3g/.test(conn?.effectiveType || '') || (downlink && downlink < 4);
        const hls = new Hls({
          capLevelToPlayerSize: true, // never fetch more pixels than the screen shows
          abrEwmaDefaultEstimate: downlink ? downlink * 8e5 : 5e6, // first-chunk guess, bit/s
          abrEwmaDefaultEstimateMax: 2e7,
          abrBandWidthUpFactor: 0.85, // step up to sharper chunks sooner (default 0.7)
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
        // Start at the sharpest quality the screen can use unless the connection
        // looks slow; hls.js would otherwise begin low while it measures.
        hls.on(Hls.Events.MANIFEST_PARSED, (_, d) => { if (!slow) hls.startLevel = d.levels.length - 1; });
        // The whole film stays buffered and every loop replays it from memory, so a
        // chunk fetched soft (while the connection was being measured, or during a
        // dip) would stay soft for good. When the film loops and the connection now
        // supports better, refetch it at that quality. The first second is black,
        // so the brief re-buffer is not seen.
        const got = new Map(); // fragment number -> quality level it was buffered at
        let upgrading = false, upgrades = 0;
        hls.on(Hls.Events.FRAG_BUFFERED, (_, d) => {
          if (d.frag.type !== 'main') return;
          got.set(d.frag.sn, d.frag.level);
          if (upgrading) { upgrading = false; hls.loadLevel = -1; } // back to automatic, no flush
        });
        film.addEventListener('seeking', () => {
          if (film.currentTime > 0.5 || upgrading || upgrades >= 3 || !got.size) return; // only the loop back to the start
          const best = hls.nextAutoLevel;
          if (![...got.values()].some(l => l < best)) return;
          upgrades++; upgrading = true; got.clear();
          hls.currentLevel = best; // flushes the buffer and refetches from here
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
     The globe is built from the WordtoWork mark. Seen from outside, each line of
     longitude is a lens, the same shape as the four lenses of the W; as the globe
     turns, each lens swells from a hairline to a full disc and back. The axis
     leans 24 degrees, the angle of the lenses in the mark (and close to Earth's
     own 23.4). The palette is the mark's: three ceruleans and one rose lens. Land
     is a faint layer of fine dots from a 360x180 Natural Earth bitmap
     (assets/globe-land.bin). Drag to turn it; it pauses when off screen. */
  {
    const wrap = $('.globe');
    const cv = $('.globe__canvas');
    const g = cv.getContext('2d');
    const AXIS = 24 * Math.PI / 180, SPIN = 0.16; // lean of the axis; radians per second
    // the mark's lenses: colour and opacity, cycled round the globe; rose appears once
    const INK = [['0,123,167', .5], ['0,123,167', .62], ['10,159,214', .55], ['0,123,167', .5], ['0,123,167', .62], ['10,159,214', .55], ['0,123,167', .5], ['255,45,149', .42]];
    const N = INK.length;
    let dots = null, W = 0, R = 0, dpr = 1, rot = 0.4, vel = SPIN, last = 0, seen = false, running = false, held = null;

    const size = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = cv.clientWidth; cv.width = cv.height = Math.round(W * dpr);
      R = W * 0.38;
    };
    const build = buf => {
      const bits = new Uint8Array(buf), out = [], step = 1.25;
      const land = (la, lo) => {
        const row = Math.min(179, Math.floor(90 - la)), col = Math.floor(((lo + 180) % 360 + 360) % 360);
        return (bits[row * 45 + (col >> 3)] >> (7 - (col & 7))) & 1;
      };
      for (let la = -84; la <= 84; la += step) {
        const d = step / Math.cos(la * Math.PI / 180);
        for (let lo = -180; lo < 180; lo += d) if (land(la, lo)) {
          const a = la * Math.PI / 180, b = lo * Math.PI / 180;
          out.push(Math.cos(a), Math.sin(a), b);
        }
      }
      return new Float32Array(out);
    };

    function draw() {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, W);
      g.translate(W / 2, W / 2);
      g.rotate(AXIS);

      // a dark body so the lenses read as glass over a sphere
      let gr = g.createRadialGradient(-R * .3, -R * .35, R * .05, 0, 0, R);
      gr.addColorStop(0, '#111b22'); gr.addColorStop(1, '#090d10');
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();

      // the lenses: meridian i sits at longitude rot + i*pi/N and projects to an
      // ellipse R wide by R|sin| across, drawn additively so overlaps brighten
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < N; i++) {
        const s = Math.sin(rot + i * Math.PI / N), rx = Math.max(.6, R * Math.abs(s));
        const [c, a] = INK[i];
        const lg = g.createLinearGradient(-rx, 0, rx, 0); // light falls from the left, as on the mark
        lg.addColorStop(0, `rgba(${c},${a * .36})`); lg.addColorStop(.55, `rgba(${c},${a * .17})`); lg.addColorStop(1, `rgba(${c},${a * .05})`);
        g.fillStyle = lg;
        g.beginPath(); g.ellipse(0, 0, rx, R, 0, 0, 7); g.fill();
        // its rim catches the light most when the lens is thin and edge-on
        g.strokeStyle = `rgba(${c},${.22 + .6 * (1 - Math.abs(s))})`; g.lineWidth = i === N - 1 ? 1.4 : 1;
        g.stroke();
      }
      g.globalCompositeOperation = 'source-over';

      // land: dark ink dots on the near side, like a map etched into the glass
      if (dots) {
        const buckets = [[], [], [], []];
        for (let i = 0; i < dots.length; i += 3) {
          const cl = dots[i], lo = dots[i + 2] + rot;
          const z = cl * Math.cos(lo);
          if (z <= 0.04) continue;
          buckets[Math.min(3, z * 4 | 0)].push(cl * Math.sin(lo) * R, -dots[i + 1] * R);
        }
        buckets.forEach((pts, k) => {
          g.fillStyle = `rgba(4,8,11,${.28 + k * .14})`;
          const sz = 1.1 + k * .22;
          g.beginPath();
          for (let j = 0; j < pts.length; j += 2) g.rect(pts[j] - sz / 2, pts[j + 1] - sz / 2, sz, sz);
          g.fill();
        });
      }

      // a crisp outline and a highlight on the lit edge
      g.strokeStyle = 'rgba(191,217,228,.22)'; g.lineWidth = 1;
      g.beginPath(); g.arc(0, 0, R, 0, 7); g.stroke();
      g.strokeStyle = 'rgba(232,246,252,.35)'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(0, 0, R - .5, Math.PI * .95, Math.PI * 1.35); g.stroke();
    }
    function frame(now) {
      if (!running) return;
      requestAnimationFrame(frame);
      const t = now / 1000, dt = Math.min(0.05, t - (last || t)); last = t;
      if (!held) { vel += (SPIN - vel) * Math.min(1, dt * 1.2); rot += vel * dt; }
      draw();
    }
    const run = on => {
      if (on === running || !dots) return;
      running = on && !reduce;
      if (running) { last = 0; requestAnimationFrame(frame); } else draw();
    };

    wrap.addEventListener('pointerdown', e => {
      held = { x: e.clientX, rot, t: performance.now() };
      wrap.setPointerCapture(e.pointerId);
    });
    wrap.addEventListener('pointermove', e => {
      if (!held) return;
      const nr = held.rot + (e.clientX - held.x) * 2.4 / W, now = performance.now();
      vel = (nr - rot) / Math.max(0.016, (now - held.t) / 1000); held.t = now;
      rot = nr;
      if (!running) draw();
    });
    const release = () => { held = null; vel = Math.max(-3, Math.min(3, vel)); };
    wrap.addEventListener('pointerup', release);
    wrap.addEventListener('pointercancel', release);
    addEventListener('resize', () => { size(); if (dots && !running) draw(); });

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
