/* WordtoWork: interactions (vanilla, no dependencies) */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  /* ---------- Loader ----------
     The lenses rise and tilt into the W (CSS) while the count runs to 100;
     then the screen wipes up and the film starts from its first frame.
     It plays once per browser: after the first page, the head script leaves is-loading off. */
  if ($('.loader') && !document.documentElement.classList.contains('is-loading')) $('.loader').remove();
  else if ($('.loader')) {
    const root = document.documentElement, loader = $('.loader'), count = $('.loader__count');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t0 = performance.now(), MS = reduce ? 200 : 1800;
    const finish = () => {
      loader.classList.add('done');
      root.classList.remove('is-loading');
      setTimeout(() => loader.remove(), 1200);
    };
    const fonts = document.fonts ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]) : Promise.resolve();
    (function tick(now) {
      const p = Math.min(1, (now - t0) / MS);
      count.textContent = String(Math.round((1 - Math.pow(1 - p, 3)) * 100)).padStart(3, '0');
      if (p < 1) return requestAnimationFrame(tick);
      fonts.then(finish);
    })(t0);
  }

  $('[data-year]').textContent = new Date().getFullYear();

  /* ---------- Old links to sections of the one-page site go to their pages now ---------- */
  {
    const moved = { services: '/services/', industries: '/industries/', work: '/work/', pledge: '/pledge/', wont: '/pledge/', story: '/story/', about: '/story/', contact: '/contact/' };
    const id = location.hash.slice(1);
    if (moved[id] && !document.getElementById(id)) location.replace(moved[id]);
  }

  /* ---------- The demo: a working stock book ---------- */
  if ($('[data-rows]')) {
    const START = [
      ['Oil, 20 L', 14, 64, 8], ['Fuel, 20 L', 9, 38, 8], ['Phone', 5, 240, 4],
      ['T-shirt', 22, 12, 10], ['Steel sheet', 6, 81, 6], ['Coffee, 1 kg', 17, 21, 8],
    ];
    const rows = $('[data-rows]'), log = $('[data-log]');
    const money = n => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    let items, sold, invoice;
    const note = t => { const li = document.createElement('li'); li.textContent = t; log.prepend(li); while (log.children.length > 5) log.lastChild.remove(); };
    const draw = () => {
      items.forEach((it, i) => {
        const tr = rows.children[i], cell = tr.children[1], low = it.n <= it.min;
        cell.className = low ? 'is-low' : '';
        cell.innerHTML = low ? `${it.n}<small>${it.n ? 'running low' : 'sold out'}</small>` : it.n;
        $('[data-sell]', tr).disabled = !it.n;
      });
      $('[data-sold]').textContent = money(sold);
      $('[data-value]').textContent = money(items.reduce((s, it) => s + it.n * it.price, 0));
      const low = items.filter(it => it.n <= it.min).length;
      $('[data-low]').textContent = low ? `${low} item${low > 1 ? 's' : ''}` : 'Nothing';
    };
    const reset = () => {
      items = START.map(([name, n, price, min]) => ({ name, n, price, min })); sold = 0; invoice = 1042;
      log.replaceChildren(); note('Day started. Stock and accounts agree.'); draw();
    };
    rows.innerHTML = START.map(([name, , price], i) => `<tr><th scope="row">${name}</th><td></td><td>${money(price)}</td>
      <td><button type="button" data-sell="${i}" aria-label="Sell one ${name}">Sell 1</button><button type="button" data-add="${i}" aria-label="Receive ten ${name}">Receive 10</button></td></tr>`).join('');
    rows.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.sell) {
        const it = items[b.dataset.sell]; if (!it.n) return;
        it.n--; sold += it.price;
        note(`Invoice ${++invoice}: ${it.name}, ${money(it.price)}.`);
        if (it.n === it.min) note(`${it.name} added to the reorder list.`);
      } else {
        const it = items[b.dataset.add]; it.n += 10;
        note(`Delivery: 10 × ${it.name}.`);
      }
      draw();
    });
    $('[data-reset]').addEventListener('click', reset);
    reset();
  }

  /* ---------- Common problems: start the message, and say what it usually means ---------- */
  if ($('.picks')) {
    const box = $('#f-words'), cover = $('.cover'), picks = $$('.picks button');
    picks.forEach(b => b.addEventListener('click', () => {
      const now = box.value.trim();
      // never overwrite something the visitor typed
      if (!now || picks.some(x => x.textContent === now)) box.value = b.textContent;
      else if (!now.includes(b.textContent)) box.value = `${now}\n${b.textContent}`;
      picks.forEach(x => x.setAttribute('aria-pressed', x === b));
      cover.textContent = b.dataset.cover;
      cover.hidden = false;
      box.focus({ preventScroll: true });
    }));
  }

  /* ---------- Services: open and close smoothly, one at a time ----------
     Native <details> snap; here the height eases and the text fades in.
     Without JavaScript they still work as a plain accordion. */
  if ($('.svc')) {
    const items = $$('.svc'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // /services/#ai and the like open that service (the home page's cards link here)
    const asked = location.hash && items.find(d => '#' + d.id === location.hash);
    if (asked) items.forEach(d => { d.open = d === asked; });
    const EASE = 'cubic-bezier(.2, .8, .2, 1)', h = d => d.getBoundingClientRect().height;
    const run = (d, from, to, done) => {
      if (d._a) d._a.cancel();
      d.style.overflow = 'hidden';
      const a = d._a = d.animate({ height: [`${from}px`, `${to}px`] }, { duration: still ? 0 : 520, easing: EASE });
      a.onfinish = () => { d._a = null; d.style.overflow = ''; if (done) done(); };
    };
    // Closing a service above the one clicked would pull it up the page, so the
    // clicked title is held where it was while the heights ease. When it has
    // opened, the page scrolls just enough to show the rest, never past the title.
    let pinRaf = 0;
    const stopPin = () => cancelAnimationFrame(pinRaf);
    addEventListener('wheel', stopPin, { passive: true }); addEventListener('touchstart', stopPin, { passive: true });
    const jump = dy => scrollBy({ top: dy, behavior: 'instant' });
    const pin = d => {
      const s = d.querySelector('summary'), y0 = s.getBoundingClientRect().top, end = performance.now() + (still ? 0 : 560);
      stopPin();
      const step = () => {
        const dy = s.getBoundingClientRect().top - y0;
        if (Math.abs(dy) > .5) jump(dy);
        if (performance.now() < end) { pinRaf = requestAnimationFrame(step); return; }
        const r = d.getBoundingClientRect(), nav = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav')) || 60;
        const over = r.bottom + 24 - innerHeight, room = s.getBoundingClientRect().top - nav - 16;
        if (over > 0 && room > 0) scrollBy({ top: Math.min(over, room), behavior: still ? 'instant' : 'smooth' });
      };
      pinRaf = requestAnimationFrame(step);
    };
    const open = d => {
      items.forEach(o => { if (o !== d && o.open && !o.classList.contains('is-closing')) close(o); });
      pin(d);
      const from = h(d);
      if (d._a) d._a.cancel();
      if (d._f) { d._f.cancel(); d._f = null; }
      d.classList.remove('is-closing'); d.open = true;
      run(d, from, h(d));
      if (!still) d.lastElementChild.animate({ opacity: [0, 1], transform: ['translateY(10px)', 'none'] }, { duration: 480, delay: 90, easing: EASE, fill: 'backwards' });
    };
    const close = d => {
      const from = h(d);
      if (d._a) d._a.cancel();
      d.open = false; const to = h(d); d.open = true;
      d.classList.add('is-closing');
      run(d, from, to, () => { d.open = false; d.classList.remove('is-closing'); if (d._f) { d._f.cancel(); d._f = null; } });
      if (!still) d._f = d.lastElementChild.animate({ opacity: [1, 0] }, { duration: 260, easing: 'ease-out', fill: 'forwards' });
    };
    items.forEach(d => {
      d.removeAttribute('name'); // one-at-a-time is handled here, so closing can animate
      d.querySelector('summary').addEventListener('click', e => {
        e.preventDefault();
        (d.open && !d.classList.contains('is-closing') ? close : open)(d);
      });
    });
  }

  /* ---------- Our story: each line settles in as it reaches the reader ---------- */
  if ($('.story')) {
    const lines = $$('.story [data-line]');
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
    lines.forEach(l => io.observe(l));
  }

  /* ---------- Tagline: the circle is drawn round "problems" when it comes into view ---------- */
  if ($('.love')) {
    const love = $('.love');
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { love.classList.add('in'); io.disconnect(); } }, { threshold: .45 });
    io.observe(love);
  }

  /* ---------- Globe ----------
     A dotted horizon: the top of a large globe, its land picked out in rows of
     dots (from a Natural Earth land mask, assets/globe-land.webp), under a
     cerulean rim of light. Arcs of light fan out from the hub (Dubai) to the
     markets we serve, and pulses run along them. The globe and its dots are
     drawn once to an offscreen canvas; only the arcs move. It runs only while on
     screen, and reduced motion gets a still frame. */
  if ($('.globe')) {
    const wrap = $('.globe');
    const cv = $('.globe__canvas'), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const g = cv.getContext('2d');
    const rad = d => d * Math.PI / 180;
    const LAT0 = rad(-30), LON0 = rad(38);     // the point of the globe facing us (below the frame)
    const HUB = [25.2, 55.3];
    // London, Berlin, Madrid, Istanbul, Cairo, Lagos, Nairobi, Johannesburg, Riyadh, Mumbai, Delhi, Singapore, Hong Kong, Shanghai, New York, Sao Paulo
    const ENDS = [[51.5, -0.1], [52.5, 13.4], [40.4, -3.7], [41, 29], [30, 31.2], [6.5, 3.4], [-1.3, 36.8], [-26.2, 28], [24.7, 46.7],
      [19.1, 72.9], [28.6, 77.2], [1.35, 103.8], [22.3, 114.2], [31.2, 121.5], [40.7, -74], [-23.5, -46.6]];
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
      body.addColorStop(0, '#081833'); body.addColorStop(1, '#0E2A52');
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
        const lift = .012 + w * .055, N = 120, pts = [];
        for (let j = 0; j <= N; j++) {
          const u = j / N, p = slerp(a, b, u, w), h = 1 + lift * Math.sin(Math.PI * u);
          const [x, y, z] = view([p[0] * h, p[1] * h, p[2] * h]);
          pts.push([...scr([x, y]), z > -.02 || Math.hypot(x, y) > 1]);
        }
        const [ex, ey, ez] = view(b);
        return { pts, end: ez > 0 ? scr([ex, ey]) : null, delay: i * .09 + (i % 3) * .05, period: 3.2 + (i * 1.37) % 2.4, phase: (i * .61) % 1 };
      });
    }

    const easeOut = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
    // a point part-way along an arc (s counts points, fractional), so ends glide instead of stepping
    const at = (pts, s) => {
      const j = Math.max(0, Math.min(pts.length - 2, Math.floor(s))), f = s - j, p = pts[j], q = pts[j + 1];
      return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] && q[2]];
    };
    // stroke an arc from s0 to s1, lifting the pen where it passes behind the globe
    const trace = (pts, s0, s1) => {
      let pen = false;
      const put = p => { if (!p[2]) { pen = false; return; } pen ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); pen = true; };
      g.beginPath(); put(at(pts, s0));
      for (let j = Math.floor(s0) + 1; j < s1; j++) put(pts[j]);
      put(at(pts, s1)); g.stroke();
    };
    function draw(t) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, cv.width, cv.height);
      g.drawImage(layer, 0, 0);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.lineCap = 'round';
      const [hx, hy] = arcs[0].pts[0];
      for (const a of arcs) {
        const grow = easeOut((t - .3 - a.delay) / 1.6), n = a.pts.length - 1, upto = grow * n;
        if (upto < .5) continue;
        // the arc, one stroke: brightest at the hub, fading toward its end
        const last = at(a.pts, upto);
        const lg = g.createLinearGradient(hx, hy, last[0], last[1]);
        lg.addColorStop(0, 'rgba(110,205,240,.75)'); lg.addColorStop(1, `rgba(10,159,214,${.25 + .1 * (1 - grow)})`);
        g.strokeStyle = lg; g.lineWidth = 1.2; trace(a.pts, 0, upto);
        if (grow < 1) continue;
        // a pulse running out along it
        const pp = ((t / a.period) + a.phase) % 1, head = pp * 1.25 * n, tail = head - n * .16;
        if (tail < n) {
          const s0 = Math.max(0, tail), s1 = Math.min(n, head);
          if (s1 > s0) {
            const p0 = at(a.pts, s0), p1 = at(a.pts, s1);
            const pg = g.createLinearGradient(p0[0], p0[1], p1[0], p1[1]);
            pg.addColorStop(0, 'rgba(200,240,255,0)'); pg.addColorStop(1, 'rgba(220,245,255,.95)');
            g.strokeStyle = pg; g.lineWidth = 2; trace(a.pts, s0, s1);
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

  /* ---------- Offer a translation in the visitor's own language ----------
     If the browser's language is not English, a small card asks, in that
     language, whether to view the page translated. Translate opens this page
     through Google Translate; nothing from Google loads unless it is clicked.
     No thanks is remembered. */
  {
    const host = location.hostname;
    // ?translate=fr previews the card in that language, whatever the browser is set to
    const force = (new URLSearchParams(location.search).get('translate') || '').toLowerCase();
    // With an English browser, suggest the main language of the visitor's time
    // zone. Places where English is widely used, or no one language leads, are left out.
    const TZ = {
      'Asia/Kolkata': 'hi', 'Asia/Calcutta': 'hi', 'Asia/Karachi': 'ur', 'Asia/Dhaka': 'bn', 'Asia/Tehran': 'fa',
      'Asia/Dubai': 'ar', 'Asia/Riyadh': 'ar', 'Asia/Qatar': 'ar', 'Asia/Bahrain': 'ar', 'Asia/Kuwait': 'ar', 'Asia/Muscat': 'ar',
      'Asia/Baghdad': 'ar', 'Asia/Amman': 'ar', 'Asia/Beirut': 'ar', 'Asia/Damascus': 'ar', 'Asia/Aden': 'ar',
      'Africa/Cairo': 'ar', 'Africa/Khartoum': 'ar', 'Africa/Tripoli': 'ar', 'Africa/Tunis': 'ar', 'Africa/Algiers': 'ar', 'Africa/Casablanca': 'ar',
      'Africa/Nairobi': 'sw', 'Africa/Dar_es_Salaam': 'sw', 'Africa/Dakar': 'fr', 'Africa/Abidjan': 'fr', 'Africa/Kinshasa': 'fr', 'Africa/Douala': 'fr',
      'Europe/Berlin': 'de', 'Europe/Vienna': 'de', 'Europe/Zurich': 'de', 'Europe/Paris': 'fr', 'Europe/Madrid': 'es', 'Europe/Lisbon': 'pt',
      'Europe/Rome': 'it', 'Europe/Amsterdam': 'nl', 'Europe/Istanbul': 'tr', 'Europe/Moscow': 'ru', 'Europe/Warsaw': 'pl',
      'America/Mexico_City': 'es', 'America/Bogota': 'es', 'America/Lima': 'es', 'America/Santiago': 'es', 'America/Caracas': 'es',
      'America/Argentina/Buenos_Aires': 'es', 'America/Buenos_Aires': 'es', 'America/Sao_Paulo': 'pt',
      'Asia/Shanghai': 'zh-cn', 'Asia/Chongqing': 'zh-cn', 'Asia/Taipei': 'zh-tw', 'Asia/Hong_Kong': 'zh-tw',
      'Asia/Tokyo': 'ja', 'Asia/Seoul': 'ko', 'Asia/Jakarta': 'id', 'Asia/Bangkok': 'th', 'Asia/Ho_Chi_Minh': 'vi', 'Asia/Saigon': 'vi',
    };
    let zone = ''; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    const browser = ((navigator.languages && navigator.languages[0]) || navigator.language || 'en').toLowerCase();
    const pref = force || (browser.split('-')[0] === 'en' && TZ[zone]) || browser;
    const base = pref.split('-')[0];
    let said = null; try { said = localStorage.getItem('w2w-translate'); } catch (e) {}
    const local = !host || host === 'localhost' || /^[\d.]+$/.test(host);
    if (base !== 'en' && (force || (said !== 'no' && !local)) && !host.endsWith('.translate.goog')) {
      // Google's codes: Chinese by script, Hebrew and Filipino by their older codes
      const tl = base === 'zh' ? (/-(tw|hk|mo|hant)/.test(pref) ? 'zh-TW' : 'zh-CN') : base === 'he' ? 'iw' : base === 'fil' ? 'tl' : base;
      let name = base;
      try { name = new Intl.DisplayNames([base], { type: 'language' }).of(base) || base; } catch (e) {}
      const T = {
        ar: ['عرض هذه الصفحة باللغة {l}؟', 'ترجمة', 'لا، شكرًا'],
        de: ['Diese Seite auf {l} anzeigen?', 'Übersetzen', 'Nein, danke'],
        es: ['¿Ver esta página en {l}?', 'Traducir', 'No, gracias'],
        fa: ['این صفحه به {l} نمایش داده شود؟', 'ترجمه', 'نه، ممنون'],
        fr: ['Voir cette page en {l} ?', 'Traduire', 'Non merci'],
        hi: ['क्या यह पेज {l} में देखना चाहेंगे?', 'अनुवाद करें', 'नहीं, धन्यवाद'],
        id: ['Lihat halaman ini dalam bahasa {l}?', 'Terjemahkan', 'Tidak, terima kasih'],
        it: ['Vedere questa pagina in {l}?', 'Traduci', 'No, grazie'],
        ja: ['このページを{l}で表示しますか？', '翻訳する', 'いいえ'],
        ko: ['이 페이지를 {l}로 보시겠습니까?', '번역', '아니요'],
        nl: ['Deze pagina in het {l} bekijken?', 'Vertalen', 'Nee, bedankt'],
        pt: ['Ver esta página em {l}?', 'Traduzir', 'Não, obrigado'],
        ru: ['Перевести эту страницу на {l}?', 'Перевести', 'Нет, спасибо'],
        sw: ['Ungependa kuona ukurasa huu kwa {l}?', 'Tafsiri', 'Hapana, asante'],
        tr: ['Bu sayfa {l} olarak görüntülensin mi?', 'Çevir', 'Hayır, teşekkürler'],
        ur: ['کیا یہ صفحہ {l} میں دیکھنا چاہیں گے؟', 'ترجمہ کریں', 'نہیں، شکریہ'],
        zh: ['要以{l}查看此页面吗？', '翻译', '不用了'],
        'zh-TW': ['要以{l}檢視此頁面嗎？', '翻譯', '不用了'],
      }[tl === 'zh-TW' ? 'zh-TW' : base] || ['View this page in {l}?', 'Translate', 'No thanks'];
      // Google's page proxy: dashes doubled, dots become dashes
      const proxy = `https://${host.replace(/-/g, '--').replace(/\./g, '-')}.translate.goog${location.pathname}?_x_tr_sl=en&_x_tr_tl=${encodeURIComponent(tl)}&_x_tr_hl=${encodeURIComponent(tl)}${location.hash}`;
      const box = document.createElement('aside');
      box.className = 'tr'; box.lang = base; box.setAttribute('aria-label', T[1]);
      if (['ar', 'fa', 'ur', 'he'].includes(base)) box.dir = 'rtl';
      box.innerHTML = '<p></p><div><a class="tr__yes"></a><button type="button" class="tr__no"></button></div>';
      box.querySelector('p').textContent = T[0].replace('{l}', name);
      const yes = box.querySelector('.tr__yes'), no = box.querySelector('.tr__no');
      yes.textContent = T[1]; yes.href = proxy; yes.rel = 'noopener';
      no.textContent = T[2];
      const hide = () => { box.classList.remove('is-in'); setTimeout(() => box.remove(), 400); };
      no.addEventListener('click', () => { try { localStorage.setItem('w2w-translate', 'no'); } catch (e) {} hide(); });
      yes.addEventListener('click', hide);
      // after the loader, so it never sits on top of the opening
      const reveal = () => { document.body.append(box); requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('is-in'))); };
      const show = () => { if (window.__w2wAsk) addEventListener('w2w-consent', () => setTimeout(reveal, 600), { once: true }); else reveal(); };
      const html = document.documentElement;
      if (!html.classList.contains('is-loading')) setTimeout(show, 1200);
      else new MutationObserver((m, o) => { if (!html.classList.contains('is-loading')) { o.disconnect(); setTimeout(show, 1200); } }).observe(html, { attributes: true, attributeFilter: ['class'] });
    }
  }

  /* ---------- The pink bar in the nav ----------
     Sits under the current page's link and glides to whichever link is
     hovered or focused, then back. On the home page it fades in under the
     first link pointed at. It carries a view-transition name, so it stays put
     while the next page fades in. */
  {
    const links = $('.links'), cur = $('.links a[aria-current="page"]');
    if (links) {
      const mark = document.createElement('i');
      mark.className = 'navmark is-idle'; mark.setAttribute('aria-hidden', 'true');
      links.append(mark);
      const jump = fn => { mark.style.transition = 'none'; fn(); void mark.offsetWidth; mark.style.transition = ''; };
      const put = a => { mark.style.transform = `translateX(${a.offsetLeft}px)`; mark.style.width = a.offsetWidth + 'px'; };
      const to = a => {
        if (!a) return mark.classList.add('is-idle');
        if (mark.classList.contains('is-idle')) jump(() => put(a));  // appear in place, do not slide in from the left
        else put(a);
        mark.classList.remove('is-idle');
      };
      const rest = () => to(cur);
      jump(rest);
      $$('a', links).forEach(a => { a.addEventListener('mouseenter', () => to(a)); a.addEventListener('focus', () => to(a)); });
      links.addEventListener('mouseleave', rest);
      links.addEventListener('focusout', e => { if (!links.contains(e.relatedTarget)) rest(); });
      addEventListener('resize', () => jump(rest));
      if (document.fonts) document.fonts.ready.then(() => jump(rest));
    }
  }

  /* ---------- Moving between pages, where view transitions are missing ----------
     Chrome, Edge and Safari animate page changes in CSS (styles.css). Other
     browsers get a short fade: out on click, in on arrival. */
  if (!('onpagereveal' in window) && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const root = document.documentElement;
    root.classList.add('no-vt');
    document.addEventListener('click', e => {
      const a = e.target.closest('a');
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.hasAttribute('download')) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
      e.preventDefault();
      root.classList.add('is-leaving');
      setTimeout(() => { location.href = u.href; }, 180);
    });
    addEventListener('pageshow', e => { if (e.persisted) root.classList.remove('is-leaving'); });
  }

  /* ---------- Analytics consent, for visitors in Europe and the UK ----------
     The head script keeps analytics cookies off for them until they say yes. */
  if (window.__w2wAsk) {
    const card = document.createElement('div');
    card.className = 'consent'; card.setAttribute('role', 'region'); card.setAttribute('aria-label', 'Cookie choice');
    card.innerHTML = '<p>We use Google Analytics cookies to see which pages help visitors. Nothing is used for advertising.</p>'
      + '<div><button class="btn" type="button" data-yes>Accept</button><button type="button" data-no>Decline</button></div>';
    const answer = yes => {
      try { localStorage.setItem('w2w-consent', yes ? 'yes' : 'no'); } catch (e) {}
      if (yes) gtag('consent', 'update', { analytics_storage: 'granted' });
      window.__w2wAsk = false;
      card.classList.remove('is-in'); setTimeout(() => card.remove(), 400);
      dispatchEvent(new Event('w2w-consent'));
    };
    $('[data-yes]', card).addEventListener('click', () => answer(true));
    $('[data-no]', card).addEventListener('click', () => answer(false));
    const open = () => { document.body.append(card); requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add('is-in'))); };
    const root = document.documentElement;
    if (!root.classList.contains('is-loading')) setTimeout(open, 800);
    else new MutationObserver((m, o) => { if (!root.classList.contains('is-loading')) { o.disconnect(); setTimeout(open, 800); } }).observe(root, { attributes: true, attributeFilter: ['class'] });
  }

  /* ---------- Menu on small screens ---------- */
  {
    const btn = $('.menu'), links = $('.links');
    const open = v => { links.classList.toggle('is-open', v); btn.setAttribute('aria-expanded', v); btn.textContent = v ? 'Close' : 'Menu'; };
    btn.addEventListener('click', () => open(!links.classList.contains('is-open')));
    links.addEventListener('click', e => { if (e.target.closest('a')) open(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && links.classList.contains('is-open')) { open(false); btn.focus(); } });
  }

  /* ---------- "Ask for a walkthrough" fills in the form's request ----------
     On the contact page it is set at once; from any other page it is carried
     over and filled in when the contact page opens. */
  const carry = (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) {} };
  $$('[data-want]').forEach(a => a.addEventListener('click', e => {
    if ($('#f-want')) { e.preventDefault(); $('#f-want').value = a.dataset.want; $('#contact').scrollIntoView(); }
    else carry('w2w-want', a.dataset.want);
  }));

  /* ---------- "Something else?" carries the visitor's own words into the enquiry ---------- */
  if ($('.wish')) {
    const wish = $('.wish'), input = $('#wish'), note = $('#wish-note');
    const warn = on => { input.classList.toggle('is-invalid', on); input.setAttribute('aria-invalid', on); note.hidden = !on; note.textContent = on ? 'Type what you want first.' : ''; };
    input.addEventListener('input', () => { if (input.value.trim()) warn(false); });
    wish.addEventListener('submit', e => {
      e.preventDefault();
      const text = input.value.trim(); warn(!text);
      if (!text) return input.focus();
      carry('w2w-words', `I want: ${text}`); carry('w2w-want', 'A general question answered');
      location.href = '/contact/';
    });
  }

  /* ---------- Product demonstrations (illustrative data) ---------- */
  if ($('[data-orders]')) {
    // export order: each team signs off its own stage
    const box = $('[data-orders]'), steps = $$('.stages li', box), note = $('[data-stage-note]', box), btn = $('[data-sign]', box);
    let at = 2;
    const draw = () => {
      steps.forEach((li, i) => { li.className = i < at ? 'done' : i === at ? 'now' : ''; if (i === at) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
      const name = steps[at] && steps[at].textContent;
      note.textContent = name ? `Waiting for ${name.toLowerCase()} to sign off` : 'All five stages signed off';
      btn.textContent = name ? `Sign off ${name.toLowerCase()}` : 'Start again';
    };
    btn.addEventListener('click', () => { at = at >= steps.length ? 0 : at + 1; draw(); });
    draw();
  }
  if ($('[data-assistant]')) {
    // assistant: nothing goes out until someone approves it
    const box = $('[data-assistant]'), note = $('[data-approve-note]', box), btn = $('[data-approve]', box), first = note.textContent;
    btn.addEventListener('click', () => { const sent = box.classList.toggle('is-sent'); note.textContent = sent ? 'Approved by you, and sent' : first; btn.textContent = sent ? 'Start again' : 'Approve and send'; });
  }
  if ($('[data-plan]')) {
    // planning: one click deals out the slides
    const box = $('[data-plan]'), note = $('[data-plan-note]', box), btn = $('[data-make]', box), first = note.textContent;
    btn.addEventListener('click', () => { const made = box.classList.toggle('is-made'); note.textContent = made ? 'Goal plan.pptx, 18 slides' : first; btn.textContent = made ? 'Start again' : 'Make plan'; });
    if ('IntersectionObserver' in window) new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { box.classList.add('is-seen'); o.disconnect(); } }, { threshold: .4 }).observe(box);
    else box.classList.add('is-seen');
  }

  /* ---------- Contact form ----------
     Sent straight to our inbox through Web3Forms when the form carries an access
     key (data-key). Without a key, or if sending fails, the visitor's email app
     opens with the message ready, so no enquiry is lost. */
  const form = $('.start__form');
  if (form) {
  // a small card and a burst of confetti once an enquiry has gone through
  const celebrate = () => {
    $('.sent')?.remove();
    const card = document.createElement('div');
    card.className = 'sent'; card.setAttribute('role', 'status');
    card.innerHTML = '<span class="sent__tick" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>'
      + '<span><b>Enquiry sent!</b><span>One of the founders will reply within 72 hours.</span></span>'
      + '<button class="sent__x" type="button" aria-label="Close">&times;</button>';
    document.body.append(card);
    let timer;
    const close = () => { clearTimeout(timer); card.classList.remove('is-in'); setTimeout(() => card.remove(), 400); };
    $('.sent__x', card).addEventListener('click', close);
    timer = setTimeout(close, 6000);
    requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add('is-in')));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) return;
    const r = card.getBoundingClientRect(), x0 = r.left + r.width / 2, y0 = r.top + 10;
    const COLOURS = ['#FF2D95', '#FF5CAD', '#1B5FB4', '#0A9FD6', '#FFFFFF'];
    for (let i = 0; i < 36; i++) {
      const bit = document.createElement('i');
      bit.className = 'confetti';
      bit.style.background = COLOURS[i % COLOURS.length];
      bit.style.left = x0 + 'px'; bit.style.top = y0 + 'px';
      document.body.append(bit);
      const a = -Math.PI / 2 + (Math.random() - .5) * 2.2, v = 160 + Math.random() * 220;
      const dx = Math.cos(a) * v, dy = Math.sin(a) * v, spin = (Math.random() - .5) * 900;
      bit.animate([
        { transform: 'translate(-50%, -50%) rotate(0deg)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${spin / 2}deg)`, opacity: 1, offset: .45 },
        { transform: `translate(calc(-50% + ${dx * 1.35}px), calc(-50% + ${dy + 260}px)) rotate(${spin}deg)`, opacity: 0 }
      ], { duration: 1500 + Math.random() * 700, easing: 'cubic-bezier(.2, .7, .4, 1)', delay: 120 }).onfinish = () => bit.remove();
    }
  };

  // carried over from "Ask for a walkthrough" or "Something else?" on another page
  {
    let want = null, words = null;
    try { want = sessionStorage.getItem('w2w-want'); words = sessionStorage.getItem('w2w-words'); sessionStorage.removeItem('w2w-want'); sessionStorage.removeItem('w2w-words'); } catch (e) {}
    if (want && [...form.want.options].some(o => o.text === want)) form.want.value = want;
    if (words) { form.words.value = words; form.words.focus({ preventScroll: true }); }
  }
  form.addEventListener('submit', e => {
    e.preventDefault();
    const words = form.words, email = form.email, note = $('.start__note', form);
    words.classList.toggle('is-invalid', !words.value.trim());
    email.classList.toggle('is-invalid', !email.validity.valid || !email.value);
    if (!words.value.trim() || !email.validity.valid || !email.value) {
      note.textContent = 'Please add a short description and a valid work email.';
      (words.value.trim() ? email : words).focus();
      return;
    }
    const subject = `${form.want.value} (website enquiry)`;
    const body = `${words.value}\n\nRequest: ${form.want.value}\nIndustry: ${form.industry.value}\nRegion: ${form.region.value}\nReply to: ${email.value}`;
    const byMail = lead => {
      location.href = `mailto:hello@wordtowork.net?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      note.textContent = `${lead}Your email app should now be open with the message ready to send. If not, write to hello@wordtowork.net.`;
    };
    const key = form.dataset.key, btn = $('button[type="submit"]', form);
    if (!key) return byMail('');
    const done = () => { form.reset(); $('.cover', form).hidden = true; note.textContent = 'Thank you. Your enquiry has reached us, and one of the founders will reply within 72 hours.'; celebrate(); if (window.gtag) gtag('event', 'generate_lead', { form_name: 'contact', request: form.want.value }); };
    if (form.botcheck.checked) return done();  // a bot filled the hidden box: pretend, send nothing
    btn.disabled = true; btn.textContent = 'Sending…'; note.textContent = '';
    fetch('https://api.web3forms.com/submit', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ access_key: key, subject, from_name: 'WordtoWork website', replyto: email.value, email: email.value,
        message: words.value, request: form.want.value, industry: form.industry.value, region: form.region.value })
    }).then(r => r.json().then(d => { if (!r.ok || !d.success) throw new Error(d.message || r.status); }))
      .then(done, () => byMail('We could not send it from here just now. '))
      .finally(() => { btn.disabled = false; btn.textContent = 'Send enquiry'; });
  });
  }
})();
