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

    // Captions. The film's own were burnt in and went soft when scaled; they are
    // now text over it, faded on the film's clock. Each card: [fade in from,
    // fully in at, fade out from, gone at], in film seconds, read off the cut.
    const caps = $$('.cap');
    const CUES = [[0.53, 1.13, 3.7, 4.13], [4.17, 5.3, 6.5, 7], [7.3, 8.17, 10.57, 11.07], [11.6, 12.27, 13.67, 14.17],
      [15.07, 15.7, 18.07, 18.53], [19.23, 19.83, 21.33, 21.83], [22.4, 22.9, 23.37, 23.77], [24, 24.63, 26.07, 27]];
    const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
    let capRaf = 0;
    const cue = () => {
      const still = film.readyState < 2; // poster showing: it is the closing frame, with the brand card
      const t = film.currentTime;
      caps.forEach((el, i) => {
        const [a, b, c, d] = CUES[i];
        const o = still ? +(i === CUES.length - 1) : Math.min(ease((t - a) / (b - a)), 1 - ease((t - c) / (d - c)));
        const rise = still || t > c ? 0 : (1 - o) * 10;
        el.style.opacity = o.toFixed(3);
        el.style.transform = rise ? `translateY(calc(var(--u) * ${rise.toFixed(2)}))` : '';
      });
    };
    const capLoop = () => { cue(); capRaf = film.paused ? 0 : requestAnimationFrame(capLoop); };
    film.addEventListener('play', () => { if (!capRaf) capRaf = requestAnimationFrame(capLoop); });
    ['pause', 'seeked', 'loadeddata', 'emptied'].forEach(ev => film.addEventListener(ev, cue));
    toggle.addEventListener('click', () => { wanted = !wanted; paint(); sync(); });
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; sync(); }).observe(film);
    toggle.hidden = false;
    if (!wanted) showStill();
    cue();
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
     A night Earth, drawn by a WebGL shader. Two equirectangular textures, built
     offline: land (Natural Earth 1:50m, public domain) and city lights, splatted
     from the GeoNames places of 1,000+ people and weighted by population
     (assets/globe-LICENSE.txt). Each pixel of the disc is turned into a point on
     the sphere, tilted and spun, and looked up in both. Lights glow cool and soft against
     a moonlit surface under a faint cerulean haze. Drag to turn it; it pauses off
     screen, and draws one still frame for reduced motion. */
  {
    const wrap = $('.globe');
    const cv = $('.globe__canvas');
    const gl = cv.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true });
    const LEAN = 0.36, TILT = 0.34, SPIN = 0.07; // radians; radians per second
    let lon = -0.55, vel = -SPIN, last = 0, seen = false, running = false, held = null, ready = false, px = 1, uM, uPx;

    const VS = `#version 300 es
      in vec2 a; out vec2 p;
      void main() { p = a; gl_Position = vec4(a, 0., 1.); }`;
    const FS = `#version 300 es
      precision highp float;
      in vec2 p; out vec4 o;
      uniform sampler2D uLand, uLights; uniform mat3 uM; uniform float uPx;
      const float R = .8;
      const vec3 SKY = vec3(.04, .62, .84);
      void main() {
        vec2 q = p / R; float r = length(q), aa = uPx / R * 1.5;
        float h = max(r - 1., 0.);
        float glow = exp(-h * 18.) * .16 + exp(-h * 90.) * .12;     // haze beyond the limb
        vec3 col = SKY * glow; float al = glow;
        if (r < 1.) {
          vec3 n = vec3(q, sqrt(1. - r * r));
          vec3 w = uM * n;
          vec2 uv = vec2(atan(w.x, w.z) / 6.2831853 + .5, .5 - asin(clamp(w.y, -1., 1.)) / 3.1415927);
          // pick the derivatives that do not jump at the date line
          vec2 u2 = vec2(fract(uv.x + .5) - .5, uv.y);
          vec2 dx = dFdx(uv), dy = dFdy(uv);
          if (fwidth(uv.x) > fwidth(u2.x)) { dx = dFdx(u2); dy = dFdy(u2); }
          float land = textureGrad(uLand, uv, dx, dy).r;
          float shelf = textureGrad(uLand, uv, dx * 20., dy * 20.).r;
          float city = textureGrad(uLights, uv, dx, dy).r;
          float halo = textureGrad(uLights, uv, dx * 10., dy * 10.).r;
          vec3 L = normalize(vec3(-.6, .55, .58));
          float d = max(dot(n, L), 0.), fres = pow(1. - n.z, 3.);
          vec3 sea = mix(vec3(.010, .020, .030), vec3(.020, .055, .075), shelf * .9);
          vec3 base = mix(sea, vec3(.075, .105, .125), land) * (.35 + 1.1 * d);
          base += (1. - land) * pow(max(dot(n, normalize(L + vec3(0, 0, 1))), 0.), 40.) * vec3(.05, .16, .24);
          float limb = smoothstep(.0, .3, n.z);
          base += (vec3(.6, .82, .92) * pow(city, 1.9) * .6 + SKY * halo * .12) * limb;
          base = mix(base, SKY * .32, fres * .6);
          base += SKY * pow(1. - n.z, 10.) * .16;                     // thin bright rim
          float e = smoothstep(1., 1. - aa, r);
          col = mix(col, base, e); al = mix(al, 1., e);
        }
        o = vec4(col, al);
      }`;

    const matrix = () => { // view -> world: lean in the screen plane, tilt toward us, spin
      const cl = Math.cos(LEAN), sl = Math.sin(LEAN), ct = Math.cos(TILT), st = Math.sin(TILT), cr = Math.cos(lon), sr = Math.sin(lon);
      const f = ([x, y, z]) => {
        [x, y] = [x * cl - y * sl, x * sl + y * cl];
        [y, z] = [y * ct + z * st, -y * st + z * ct];
        return [x * cr + z * sr, y, -x * sr + z * cr];
      };
      return [...f([1, 0, 0]), ...f([0, 1, 0]), ...f([0, 0, 1])];
    };
    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2), s = Math.round(cv.clientWidth * dpr);
      if (cv.width !== s) { cv.width = cv.height = s; }
      px = 2 / s;
    };
    function draw() {
      if (!ready) return;
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniformMatrix3fv(uM, false, matrix()); gl.uniform1f(uPx, px);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function frame(now) {
      if (!running) return;
      requestAnimationFrame(frame);
      const t = now / 1000, dt = Math.min(0.05, t - (last || t)); last = t;
      if (!held) { vel += (-SPIN - vel) * Math.min(1, dt * 1.2); lon += vel * dt; }
      draw();
    }
    const run = on => {
      on = on && ready && !reduce;
      if (on === running) return;
      running = on;
      if (running) { last = 0; requestAnimationFrame(frame); }
    };
    const setup = imgs => {
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
      const pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error('globe shader');
      gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
      imgs.forEach((img, i) => {
        gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      });
      gl.uniform1i(gl.getUniformLocation(pr, 'uLand'), 0); gl.uniform1i(gl.getUniformLocation(pr, 'uLights'), 1);
      uM = gl.getUniformLocation(pr, 'uM'); uPx = gl.getUniformLocation(pr, 'uPx');
      ready = true; size(); draw();
      wrap.classList.add('is-ready');
    };
    const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

    if (!gl) wrap.hidden = true;
    else {
      wrap.addEventListener('pointerdown', e => {
        held = { x: e.clientX, lon, t: performance.now() };
        wrap.setPointerCapture(e.pointerId);
      });
      wrap.addEventListener('pointermove', e => {
        if (!held) return;
        const nl = held.lon - (e.clientX - held.x) * 2.6 / cv.clientWidth, now = performance.now();
        vel = (nl - lon) / Math.max(0.016, (now - held.t) / 1000); held.t = now;
        lon = nl;
        if (!running) draw();
      });
      const release = () => { held = null; vel = Math.max(-3, Math.min(3, vel)); };
      wrap.addEventListener('pointerup', release);
      wrap.addEventListener('pointercancel', release);
      addEventListener('resize', () => { if (ready) { size(); draw(); } });
      cv.addEventListener('webglcontextlost', () => { ready = false; running = false; });

      new IntersectionObserver(([e]) => {
        if (e.isIntersecting && !seen) {
          seen = true;
          Promise.all([load('assets/globe-land.webp'), load('assets/globe-lights.webp')])
            .then(imgs => { setup(imgs); run(true); })
            .catch(() => { wrap.hidden = true; });
        } else run(e.isIntersecting);
      }, { rootMargin: '200px' }).observe(wrap);
    }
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
