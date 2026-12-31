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
