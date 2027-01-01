/* WordtoWork: interactions (vanilla, no dependencies) */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  /* ---------- Loader ----------
     The lenses rise and tilt into the W (CSS) while the count runs to 100;
     then the screen wipes up and the film starts from its first frame. */
  {
    const root = document.documentElement, loader = $('.loader'), count = $('.loader__count');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t0 = performance.now(), MS = reduce ? 200 : 2500;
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

  /* ---------- Theme ----------
     The head script has already set data-theme. The button flips it and saves
     the choice; until someone chooses, the page follows the device. */
  {
    const root = document.documentElement, btn = $('.theme');
    const isDark = () => root.dataset.theme === 'dark';
    const store = v => { try { if (v) localStorage.setItem('w2w-theme', v); return localStorage.getItem('w2w-theme'); } catch (e) { return null; } };
    const set = v => { root.dataset.theme = v; btn.textContent = isDark() ? 'Light' : 'Dark'; btn.setAttribute('aria-label', `Switch to ${isDark() ? 'light' : 'dark'} mode`); };
    btn.addEventListener('click', () => { const v = isDark() ? 'light' : 'dark'; store(v); set(v); });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => { if (!store()) set(e.matches ? 'dark' : 'light'); });
    set(root.dataset.theme);
  }

  /* ---------- The demo: a working stock book ---------- */
  {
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
  {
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
  {
    const items = $$('.svc'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const EASE = 'cubic-bezier(.2, .8, .2, 1)', h = d => d.getBoundingClientRect().height;
    const run = (d, from, to, done) => {
      if (d._a) d._a.cancel();
      d.style.overflow = 'hidden';
      const a = d._a = d.animate({ height: [`${from}px`, `${to}px`] }, { duration: still ? 0 : 520, easing: EASE });
      a.onfinish = () => { d._a = null; d.style.overflow = ''; if (done) done(); };
    };
    const open = d => {
      items.forEach(o => { if (o !== d && o.open && !o.classList.contains('is-closing')) close(o); });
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
  {
    const lines = $$('.story [data-line]');
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
    lines.forEach(l => io.observe(l));
  }

  /* ---------- Tagline: the circle is drawn round "problems" when it comes into view ---------- */
  {
    const love = $('.love');
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { love.classList.add('in'); io.disconnect(); } }, { threshold: .45 });
    io.observe(love);
  }

  /* ---------- Menu on small screens ---------- */
  {
    const btn = $('.menu'), links = $('.links');
    const open = v => { links.classList.toggle('is-open', v); btn.setAttribute('aria-expanded', v); btn.textContent = v ? 'Close' : 'Menu'; };
    btn.addEventListener('click', () => open(!links.classList.contains('is-open')));
    links.addEventListener('click', e => { if (e.target.closest('a')) open(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && links.classList.contains('is-open')) { open(false); btn.focus(); } });
  }

  /* ---------- "Ask for a walkthrough" fills in the form's request ---------- */
  $$('[data-want]').forEach(a => a.addEventListener('click', () => { $('#f-want').value = a.dataset.want; }));

  /* ---------- Product demonstrations (illustrative data) ---------- */
  {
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
  {
    // assistant: nothing goes out until someone approves it
    const box = $('[data-assistant]'), note = $('[data-approve-note]', box), btn = $('[data-approve]', box), first = note.textContent;
    btn.addEventListener('click', () => { const sent = box.classList.toggle('is-sent'); note.textContent = sent ? 'Approved by you, and sent' : first; btn.textContent = sent ? 'Start again' : 'Approve and send'; });
  }
  {
    // planning: one click deals out the slides
    const box = $('[data-plan]'), note = $('[data-plan-note]', box), btn = $('[data-make]', box), first = note.textContent;
    btn.addEventListener('click', () => { const made = box.classList.toggle('is-made'); note.textContent = made ? 'Goal plan.pptx, 18 slides' : first; btn.textContent = made ? 'Start again' : 'Make plan'; });
    if ('IntersectionObserver' in window) new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { box.classList.add('is-seen'); o.disconnect(); } }, { threshold: .4 }).observe(box);
    else box.classList.add('is-seen');
  }

  /* ---------- Contact form (mailto fallback — wire to your backend/CRM) ---------- */
  const form = $('.start__form');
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
    const body = `${words.value}\n\nRequest: ${form.want.value}\nIndustry: ${form.industry.value}\nRegion: ${form.region.value}\nReply to: ${email.value}`;
    location.href = `mailto:hello@wordtowork.net?subject=${encodeURIComponent(form.want.value + ' (website enquiry)')}&body=${encodeURIComponent(body)}`;
    note.textContent = 'Your email app should now be open with the message ready to send. If not, write to hello@wordtowork.net.';
  });
})();
