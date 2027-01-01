/* ==========================================================================
   WordtoWork — the hero story, drawn live
   The 27-second story that used to be a video, rebuilt as vector drawing (SVG)
   and real text (HTML), driven by one clock. Nothing is a picture, so it is
   sharp at any size and on any screen, and there is nothing to stream.
   Everything is laid out on a 1920 x 1080 stage in "film pixels": --u is one
   film pixel (set in styles.css from the width of .hero__film); on phones the
   stage shows its right-hand 1210 px, as the old phone cut did.
   ========================================================================== */
(() => {
  const film = document.querySelector('.hero__film');
  if (!film) return;
  const stage = film.querySelector('.story');
  const toggle = document.querySelector('.hero__toggle');
  const caps = [...film.querySelectorAll('.cap')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const LEN = 27;      // seconds in one pass of the story
  const SPEED = 0.8;   // played a little slower than it was cut, so the captions can be read
  const U = n => `calc(var(--u) * ${n})`;
  const sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  const ramp = (t, a, b) => sm((t - a) / (b - a));
  const win = (t, a, b, c, d) => Math.min(ramp(t, a, b), 1 - ramp(t, c, d));
  const lerp = (a, b, k) => a + (b - a) * k;
  let seed = 11;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

  /* ---------- The office, in three lights ---------- */
  const MOODS = {
    night: { sky: ['#0A1029', '#1C2552'], haze: '#121A3A', bld: '#070B16', lit: .5, litCol: ['#E9C27A', '#A9CBEF', '#E6E1CC'],
      wall: ['#080B12', '#0C1019'], floor: '#06080C', frame: '#04060A', fig: '#090C13', line: 'rgba(226,236,246,.9)', lw: 2.6,
      glow: 'rgba(176,192,255,.34)', lamp: 0, shaft: 'rgba(70,90,170,.09)', cal: .5, desk: '#0A0D14' },
    day: { sky: ['#78848F', '#AAB3BB'], haze: '#8E98A2', bld: '#58616C', lit: 0, litCol: ['#000'],
      wall: ['#30353C', '#3B4048'], floor: '#23272C', frame: '#1B1F24', fig: '#171B20', line: 'rgba(0,0,0,0)', lw: 0,
      glow: 'rgba(220,232,244,.12)', lamp: 0, shaft: 'rgba(205,214,224,.07)', cal: .92, desk: '#1B1F24' },
    dawn: { sky: ['#33264F', '#D48A5C'], haze: '#6A4660', bld: '#281D2D', lit: .16, litCol: ['#F3B266', '#F0C98E'],
      wall: ['#1E1727', '#2B2135'], floor: '#120E16', frame: '#100C14', fig: '#110D13', line: 'rgba(238,156,92,.92)', lw: 2.2,
      glow: 'rgba(120,168,255,.3)', lamp: 1, shaft: 'rgba(226,146,92,.1)', cal: .72, desk: '#0E0B12' },
  };
  const FAR = [[0, 90, 520], [70, 60, 440], [180, 70, 470], [300, 80, 410], [420, 60, 480], [600, 90, 430], [720, 70, 470], [800, 60, 500]];
  const NEAR = [[-10, 70, 580], [56, 82, 466], [150, 50, 540], [232, 58, 508], [296, 44, 600], [380, 58, 356], [446, 42, 566],
    [498, 104, 350, 'spire'], [612, 62, 520], [690, 124, 534], [826, 40, 600]];
  const POSES = {
    up: {
      head: [822, 612, 40],
      torso: 'M786,662 C772,710 770,800 784,866 L902,866 C906,812 892,726 858,668 C840,652 806,650 786,662 Z',
      limbs: [['M850,694 Q886,756 916,790 L978,792', 26], ['M800,850 L976,850', 48], ['M972,850 L990,998', 30], ['M988,1000 L1036,1004', 16]],
    },
    slump: {
      head: [884, 690, 40],
      torso: 'M790,692 C780,742 778,812 786,866 L904,866 C912,818 906,758 882,712 C862,690 814,676 790,692 Z',
      limbs: [['M866,738 Q900,782 936,792 L1004,790', 26], ['M800,850 L976,850', 48], ['M972,850 L990,998', 30], ['M988,1000 L1036,1004', 16]],
    },
  };
  const CHAIR = [['M750,606 Q762,736 758,858', 15], ['M724,864 L952,864', 15], ['M842,872 L842,1004', 11], ['M772,1009 L912,1009', 9]];

  function office(mood, pose, id, cal = true) {
    const M = MOODS[mood], P = POSES[pose];
    seed = mood.length * 97 + 13;
    let lit = '';
    if (M.lit) NEAR.forEach(([x, w, top]) => {
      for (let y = top + 16; y < 740; y += 20) for (let xx = x + 8; xx < x + w - 8; xx += 14)
        if (rnd() < M.lit) lit += `<rect x="${xx}" y="${y}" width="6" height="8" fill="${M.litCol[(rnd() * M.litCol.length) | 0]}" opacity="${(.35 + rnd() * .5).toFixed(2)}"/>`;
    });
    const far = FAR.map(([x, w, top]) => `<rect x="${x}" y="${top}" width="${w}" height="${744 - top}"/>`).join('');
    const near = NEAR.map(([x, w, top, k]) => `<rect x="${x}" y="${top}" width="${w}" height="${744 - top}"/>` +
      (k ? `<path d="M${x + w / 2 - 18},${top} L${x + w / 2},${top - 200} L${x + w / 2 + 18},${top} Z"/>` : '')).join('');
    const shape = (fill, stroke, sw) => {
      const st = stroke ? `stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"` : '';
      const extra = stroke ? sw : 0;
      return `<circle cx="${P.head[0]}" cy="${P.head[1]}" r="${P.head[2]}" fill="${fill}" ${st}/>` +
        `<path d="${P.torso}" fill="${fill}" ${st}/>` +
        [...P.limbs, ...CHAIR].map(([d, w]) => `<path d="${d}" fill="none" stroke="${stroke || fill}" stroke-width="${w + extra}" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
    };
    return `<svg class="office" viewBox="0 0 1920 1080" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${M.sky[0]}"/><stop offset="1" stop-color="${M.sky[1]}"/></linearGradient>
        <linearGradient id="${id}w" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${M.wall[0]}"/><stop offset="1" stop-color="${M.wall[1]}"/></linearGradient>
        <radialGradient id="${id}g"><stop offset="0" stop-color="${M.glow}"/><stop offset="1" stop-color="${M.glow}" stop-opacity="0"/></radialGradient>
        <radialGradient id="${id}l"><stop offset="0" stop-color="rgba(255,190,120,.42)"/><stop offset="1" stop-color="rgba(255,190,120,0)"/></radialGradient>
        <linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${M.shaft}"/><stop offset="1" stop-color="${M.shaft}" stop-opacity="0"/></linearGradient>
        <clipPath id="${id}c"><rect x="0" y="50" width="858" height="694"/></clipPath>
      </defs>
      <rect width="1920" height="1080" fill="url(#${id}w)"/>
      <g clip-path="url(#${id}c)">
        <rect width="858" height="744" fill="url(#${id}s)"/>
        <g fill="${M.haze}" opacity=".55">${far}</g>
        <g fill="${M.bld}">${near}</g>
        ${lit}
      </g>
      <g fill="${M.frame}"><rect x="0" y="38" width="872" height="16"/><rect x="310" y="50" width="14" height="694"/><rect x="856" y="38" width="16" height="714"/><rect x="0" y="740" width="872" height="12"/></g>
      <rect y="752" width="1920" height="328" fill="${M.floor}"/>
      <polygon points="324,752 858,752 1180,1080 420,1080" fill="url(#${id}f)"/>
      <ellipse cx="1170" cy="700" rx="380" ry="190" fill="url(#${id}g)"/>
      ${M.lamp ? `<ellipse cx="1380" cy="770" rx="230" ry="120" fill="url(#${id}l)"/>` : ''}
      <g class="cal" opacity="${cal ? M.cal : 0}" transform="translate(1500 230)">
        <rect width="84" height="104" rx="4" fill="#D5DAE0"/><rect width="84" height="24" rx="4" fill="#C2566B"/><rect y="16" width="84" height="8" fill="#C2566B"/>
        <text class="cal__m" x="42" y="76" text-anchor="middle" font-family="Sora, sans-serif" font-weight="600" font-size="28" fill="#47515C">SEP</text>
        <path d="M14,92 H70" stroke="#9AA4AE" stroke-width="2" stroke-dasharray="6 5"/>
      </g>
      <g fill="${M.desk}">
        <rect x="988" y="790" width="534" height="12" rx="2"/><rect x="1020" y="802" width="10" height="210"/><rect x="1478" y="802" width="10" height="210"/>
      </g>
      ${M.lw ? `<rect x="988" y="789" width="534" height="1.6" fill="${M.line}" opacity=".5"/>` : ''}
      <g fill="${mood === 'night' ? '#0B0E16' : M.fig}" stroke="${M.line}" stroke-width="${M.lw ? 1.6 : 0}">
        <rect x="1188" y="780" width="206" height="9" rx="2"/>
        <path d="M1252,782 L1270,782 L1308,610 L1290,610 Z"/>
        <rect x="1302" y="742" width="34" height="40" rx="3"/>
      </g>
      <g stroke="${M.fig}" fill="${M.fig}">
        <ellipse cx="1452" cy="786" rx="30" ry="6"/>
        <path d="M1452,784 L1472,640 L1404,600" fill="none" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
        <path d="M1396,578 L1444,600 L1350,640 Z"/>
      </g>
      <g class="fig">${shape(M.line, M.line, M.lw * 2)}${shape(M.fig)}</g>
    </svg>`;
  }

  /* ---------- Paper, screens and phone ---------- */
  const QUESTIONS = [['agency?', 1431, 250, 30, 0], ['freelancer?', 1074, 160, 44, .5], ['how much?', 1500, 300, 72, 1, 2.2],
    ['how long?', 1230, 450, 30, 1.5], ['who owns the code?', 1290, 100, 44, 2], ['fixed price?', 1545, 560, 72, 2.4, 2.2], ['reviews?', 1140, 620, 40, 2.9, 1]];

  const bubble = (who, text, t0, extra = '') => `<p class="bub bub--${who}${extra}" data-t="${t0}">${text}</p>`;
  const stamp = (text, t0) => `<p class="chat__day" data-t="${t0}">${text}</p>`;

  const html = `
    <div class="sc" data-sc="night">${office('night', 'up', 'on', false)}
      ${QUESTIONS.map(([q, x, y, s, t0, b]) => `<span class="q" data-t="${t0}" style="left:${U(x)};top:${U(y)};font-size:${U(s)}${b ? `;filter:blur(${U(b)})` : ''}">${q}</span>`).join('')}
    </div>
    <div class="sc sc--desk" data-sc="contract">
      <div class="paper">
        <b class="paper__co">Agency X</b><small class="paper__kind">SERVICES AGREEMENT</small>
        <i class="ln" style="width:92%"></i><i class="ln" style="width:86%"></i><i class="ln" style="width:90%"></i><i class="ln" style="width:58%"></i>
        <dl class="terms">
          <div><dt>Scope</dt><dd>To be confirmed</dd></div>
          <div><dt>Timeline</dt><dd>TBD</dd></div>
          <div><dt>Payment</dt><dd>100% upfront</dd></div>
          <div><dt>Source code</dt><dd>Retained by agency</dd></div>
        </dl>
        <i class="ln" style="width:88%"></i><i class="ln" style="width:70%"></i>
        <svg class="paper__ink" viewBox="0 0 500 690"><path class="sig" d="M64,628 c8,-26 22,-30 27,-10 s-8,24 3,12 s15,-34 25,-16 s-5,20 7,9 s17,-28 26,-12 s1,16 12,5 s14,-18 22,-7 s7,9 17,2 l30,-10"/><path d="M60,642 H260" stroke="#BFC6CC" stroke-width="1.5" fill="none"/></svg>
        <svg class="pen" viewBox="-12 -12 300 260"><g transform="rotate(-140)"><rect x="12" y="-7" width="250" height="14" rx="7" fill="#15171A"/><rect x="150" y="-9" width="70" height="4" rx="2" fill="#9AA1A8"/><path d="M0,0 L14,-6 L14,6 Z" fill="#2A2D31"/></g></svg>
      </div>
    </div>
    <div class="sc" data-sc="day">${office('day', 'up', 'od')}</div>
    <div class="sc sc--dim" data-sc="agency">
      <div class="phone">
        <div class="chat__head"><b>Agency X</b><small>last seen 2 weeks ago</small></div>
        ${stamp('Mar 3', 9.3)}${bubble('me', 'Hi! How is the build going?', 9.4)}${bubble('them', 'Going great, demo soon.', 9.9)}
        ${stamp('Apr 18', 10.3)}${bubble('me', 'Could we see a demo this week?', 10.4)}
        ${stamp('Jun 2', 10.8)}${bubble('me', 'Any update?', 10.9)}${bubble('me', 'Hello?', 11.25)}
      </div>
    </div>
    <div class="sc sc--dim" data-sc="repo">
      <div class="win win--repo">
        <div class="win__bar"><i></i><i></i><i></i><span>code.agency-x.com/your-erp</span></div>
        <div class="repo">
          <svg class="repo__lock" viewBox="0 0 48 56"><rect x="5" y="24" width="38" height="28" rx="5"/><path d="M14,24 V16 a10,10 0 0 1 20,0 V24"/></svg>
          <b>Repository unavailable</b>
          <p>Your access to this project has been removed by the owner.</p>
          <code>Owner: Agency X</code>
        </div>
      </div>
    </div>
    <div class="sc" data-sc="slump">${office('night', 'slump', 'os')}</div>
    <div class="sc sc--warm" data-sc="w2w">
      <div class="phone">
        <div class="chat__head chat__head--us"><svg class="chat__mark"><use href="#mark"/></svg><b>WordtoWork</b><small>online</small></div>
        ${stamp('Today, 6:12 AM', 15.3)}${bubble('them', 'Morning! Your assessment is attached.', 15.5)}
        ${bubble('them', 'Assessment.pdf &middot; Scope and price', 16, ' bub--file')}${bubble('them', 'First demo on Thursday?', 16.6)}
        ${bubble('me', 'Yes. Thank you.', 17.3, ' bub--us')}
      </div>
    </div>
    <div class="sc" data-sc="dawn">${office('dawn', 'up', 'ow')}</div>
    <div class="sc sc--dim" data-sc="dash">
      <div class="win win--dash">
        <div class="win__bar"><i></i><i></i><i></i><span>staging.yourcompany.com</span><em>Demo &middot; week 6</em></div>
        <div class="dash">
          <nav><b>Overview</b><span>Inventory</span><span>Purchasing</span><span>Finance</span><span>Reports</span></nav>
          <div class="dash__main">
            <h3>Good morning.</h3>
            <p>All 12 branches in sync. Month-end closed in 2 days.</p>
            <div class="kpis">
              <div><small>Stock accuracy</small><b data-kpi="99.3,99.8,1,%">99.3%</b></div>
              <div><small>Open orders</small><b data-kpi="205,214,0,">205</b></div>
              <div><small>Cash this month</small><b class="rose" data-kpi="1.17,1.42,2,M">1.17M</b></div>
            </div>
            <div class="chart">
              <svg viewBox="0 0 1000 300" preserveAspectRatio="none">
                <defs><linearGradient id="dashfill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(10,159,214,.35)"/><stop offset="1" stop-color="rgba(10,159,214,0)"/></linearGradient></defs>
                <path class="chart__area" d="M0,240 L80,226 L160,232 L240,204 L320,212 L400,180 L480,186 L560,150 L640,160 L720,122 L800,130 L880,92 L1000,70 L1000,300 L0,300 Z" fill="url(#dashfill)"/>
                <path class="chart__line" d="M0,240 L80,226 L160,232 L240,204 L320,212 L400,180 L480,186 L560,150 L640,160 L720,122 L800,130 L880,92 L1000,70" pathLength="1"/>
              </svg>
              <span class="approve">Approve milestone 3</span>
            </div>
          </div>
          <div class="owner"><small>REPOSITORY</small><b>Owner: Your company</b></div>
        </div>
        <svg class="cursor" viewBox="0 0 24 24"><path d="M4,2 L4,20 L9,15.5 L12.5,22 L15.5,20.6 L12,14 L19,14 Z"/></svg>
      </div>
    </div>`;

  /* ---------- Styles (in film pixels) ---------- */
  const css = `
  .story { position: absolute; inset: 0; overflow: hidden; background: #06080B; opacity: 0; transition: opacity 1.2s; }
  .story.is-on { opacity: 1; }
  .story .sc { position: absolute; top: 0; right: 0; width: ${U(1920)}; height: ${U(1080)}; opacity: 0; visibility: hidden; transform-origin: 62% 58%; }
  .story .office { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
  .story .q { position: absolute; font-family: 'Instrument Serif', Georgia, serif; font-style: italic; color: rgba(196, 208, 228, .62); white-space: nowrap; line-height: 1; }
  .story .sc--desk { background: radial-gradient(ellipse 46% 60% at 68% 46%, #3B2B22 0%, #1A130F 55%, #0B0807 100%); }
  .story .sc--desk::before { content: ""; position: absolute; inset: 0; opacity: .16;
    background: repeating-linear-gradient(0deg, transparent 0 ${U(46)}, #000 ${U(46)} ${U(49)}); }
  .story .sc--dim { background: radial-gradient(ellipse 60% 70% at 64% 46%, #161B24 0%, #0B0E13 60%, #06080B 100%); }
  .story .sc--warm { background: radial-gradient(ellipse 55% 70% at 66% 44%, #3A2230 0%, #1C1219 55%, #0A0709 100%); }
  .story .paper { position: absolute; left: ${U(1050)}; top: ${U(130)}; width: ${U(500)}; height: ${U(690)}; padding: ${U(44)} ${U(40)};
    background: linear-gradient(160deg, #F1F2EE, #DCDFDA); border-radius: ${U(4)}; box-shadow: 0 ${U(30)} ${U(80)} rgba(0,0,0,.6);
    font-family: Sora, sans-serif; color: #2C3338; transform: rotate(-4deg); }
  .story .paper__co { display: block; font-size: ${U(22)}; font-weight: 600; }
  .story .paper__kind { display: block; font-size: ${U(11)}; letter-spacing: .14em; color: #79838A; margin: ${U(4)} 0 ${U(30)}; }
  .story .ln { display: block; height: ${U(7)}; border-radius: ${U(4)}; background: #C9CFD2; margin-bottom: ${U(14)}; }
  .story .terms { margin: ${U(36)} 0 ${U(34)}; display: grid; gap: ${U(16)}; }
  .story .terms div { display: flex; justify-content: space-between; font-size: ${U(15)}; padding-bottom: ${U(10)}; border-bottom: 1px solid #CCD2D5; }
  .story .terms dt { color: #7E888E; } .story .terms dd { font-weight: 600; color: #2C3338; }
  .story .paper__ink { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .story .sig { fill: none; stroke: #1E3A8A; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
  .story .pen { position: absolute; left: 0; top: 0; width: ${U(300)}; height: ${U(260)}; overflow: visible; filter: drop-shadow(${U(10)} ${U(16)} ${U(10)} rgba(0,0,0,.45)); }
  .story .phone { position: absolute; left: ${U(1086)}; top: ${U(110)}; width: ${U(400)}; height: ${U(820)}; padding: ${U(70)} ${U(26)} 0;
    border-radius: ${U(56)}; background: #0D1015; border: ${U(10)} solid #1C2128; box-shadow: 0 ${U(40)} ${U(90)} rgba(0,0,0,.65), inset 0 0 0 1px rgba(255,255,255,.06);
    font-family: Sora, sans-serif; transform: rotate(3deg); display: flex; flex-direction: column; gap: ${U(12)}; }
  .story .phone::before { content: ""; position: absolute; top: ${U(18)}; left: 50%; width: ${U(110)}; height: ${U(30)}; margin-left: ${U(-55)}; border-radius: ${U(20)}; background: #05070A; }
  .story .chat__head { text-align: center; padding-bottom: ${U(16)}; margin-bottom: ${U(6)}; border-bottom: 1px solid rgba(255,255,255,.07); display: grid; justify-items: center; gap: ${U(4)}; }
  .story .chat__head b { font-size: ${U(19)}; color: #E8EEF2; font-weight: 600; }
  .story .chat__head small { font-size: ${U(12)}; color: #6F7C86; }
  .story .chat__head--us small { color: #0A9FD6; }
  .story .chat__mark { width: ${U(42)}; height: ${U(25)}; }
  .story .chat__day { text-align: center; font-size: ${U(11)}; color: #5E6A73; margin: ${U(4)} 0 0; }
  .story .bub { max-width: 82%; padding: ${U(11)} ${U(16)}; border-radius: ${U(18)}; font-size: ${U(15)}; line-height: 1.35; margin: 0; }
  .story .bub--me { align-self: flex-end; background: #4B4F8F; color: #EEF0FA; border-bottom-right-radius: ${U(6)}; }
  .story .bub--them { align-self: flex-start; background: #232A33; color: #DCE3E8; border-bottom-left-radius: ${U(6)}; }
  .story .bub--file { background: rgba(255,45,149,.08); color: #FF7DBA; border: 1px solid rgba(255,45,149,.55); }
  .story .bub--us { background: rgba(10,159,214,.14); color: #CFEFFB; border: 1px solid #0A9FD6; }
  .story .win { position: absolute; border-radius: ${U(14)}; background: #10151B; border: 1px solid rgba(191,217,228,.12); box-shadow: 0 ${U(40)} ${U(100)} rgba(0,0,0,.6); overflow: hidden; font-family: Sora, sans-serif; }
  .story .win__bar { height: ${U(50)}; display: flex; align-items: center; gap: ${U(9)}; padding: 0 ${U(20)}; background: #0B0F14; border-bottom: 1px solid rgba(191,217,228,.08); }
  .story .win__bar i { width: ${U(11)}; height: ${U(11)}; border-radius: 50%; background: #2A323B; }
  .story .win__bar span { margin-left: ${U(18)}; padding: ${U(7)} ${U(18)}; width: ${U(420)}; border-radius: ${U(8)}; background: #161C23; color: #6E7B85; font-size: ${U(13)}; }
  .story .win__bar em { margin-left: auto; font-style: normal; font-size: ${U(12)}; color: #FF6FB0; border: 1px solid rgba(255,45,149,.45); padding: ${U(5)} ${U(12)}; border-radius: ${U(20)}; }
  .story .win--repo { left: ${U(700)}; top: ${U(130)}; width: ${U(1120)}; height: ${U(700)}; }
  .story .repo { padding: ${U(150)} ${U(110)} 0; color: #C3CED5; }
  .story .repo__lock { width: ${U(48)}; height: ${U(56)}; fill: none; stroke: #8796A0; stroke-width: 3; margin-bottom: ${U(26)}; }
  .story .repo b { display: block; font-size: ${U(40)}; font-weight: 600; color: #E3E9ED; letter-spacing: -.02em; }
  .story .repo p { font-size: ${U(18)}; color: #7C8A94; margin: ${U(12)} 0 ${U(22)}; }
  .story .repo code { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: ${U(14)}; color: #5D6A73; }
  .story .win--dash { left: ${U(500)}; top: ${U(96)}; width: ${U(1380)}; height: ${U(820)}; }
  .story .dash { display: flex; height: calc(100% - ${U(50)}); position: relative; }
  .story .dash nav { width: ${U(230)}; padding: ${U(28)} ${U(18)}; display: grid; align-content: start; gap: ${U(8)}; border-right: 1px solid rgba(191,217,228,.07); font-size: ${U(14)}; color: #66737C; }
  .story .dash nav > * { padding: ${U(10)} ${U(14)}; border-radius: ${U(8)}; }
  .story .dash nav b { background: rgba(10,159,214,.16); color: #7FD0F0; font-weight: 500; }
  .story .dash__main { flex: 1; padding: ${U(38)} ${U(40)}; color: #E6ECEF; }
  .story .dash h3 { font-size: ${U(30)}; font-weight: 600; letter-spacing: -.02em; margin: 0; }
  .story .dash__main > p { font-size: ${U(14)}; color: #73818A; margin: ${U(8)} 0 ${U(30)}; }
  .story .kpis { display: grid; grid-template-columns: repeat(3, ${U(250)}); gap: ${U(18)}; }
  .story .kpis div { padding: ${U(20)} ${U(22)}; border-radius: ${U(12)}; background: #151B22; border: 1px solid rgba(191,217,228,.07); }
  .story .kpis small { display: block; font-size: ${U(12)}; color: #6E7C86; margin-bottom: ${U(10)}; }
  .story .kpis b { font-size: ${U(32)}; font-weight: 600; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
  .story .kpis .rose { color: #FF5CA8; }
  .story .chart { position: relative; margin-top: ${U(22)}; width: ${U(786)}; height: ${U(330)}; border-radius: ${U(12)}; background: #121820; border: 1px solid rgba(191,217,228,.07); overflow: hidden; }
  .story .chart svg { position: absolute; left: 0; bottom: 0; width: 100%; height: 75%; }
  .story .chart__line { fill: none; stroke: #2FB4E6; stroke-width: 3; stroke-dasharray: 1; vector-effect: non-scaling-stroke; }
  .story .approve { position: absolute; left: 50%; top: ${U(26)}; transform: translateX(-50%); padding: ${U(9)} ${U(20)}; border-radius: ${U(20)}; font-size: ${U(13)}; white-space: nowrap;
    background: #222A33; color: #C9D3D9; border: 1px solid rgba(191,217,228,.14); transition: background .3s, color .3s; }
  .story .approve.is-done { background: #0A9FD6; color: #fff; border-color: #0A9FD6; }
  .story .owner { position: absolute; right: ${U(40)}; top: ${U(36)}; padding: ${U(16)} ${U(22)}; border-radius: ${U(12)}; background: #151B22; border: 1px solid rgba(255,45,149,.35); }
  .story .owner small { display: block; font-size: ${U(10)}; letter-spacing: .14em; color: #FF6FB0; margin-bottom: ${U(4)}; }
  .story .owner b { font-size: ${U(17)}; font-weight: 600; color: #E6ECEF; }
  .story .cursor { position: absolute; left: 0; top: 0; width: ${U(28)}; height: ${U(28)}; fill: #F4F8FA; stroke: #0A0D10; stroke-width: 1.2; filter: drop-shadow(0 ${U(3)} ${U(4)} rgba(0,0,0,.5)); }
  .story .vig { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse 75% 75% at 60% 50%, transparent 55%, rgba(4,5,8,.6) 100%); }
  `;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
  stage.innerHTML = html + '<div class="vig"></div>';

  /* ---------- Timeline ---------- */
  const $ = s => stage.querySelector(s);
  // [scene, fade in from, fully in, fade out from, gone, camera from [scale, x, y], camera to]
  const SCENES = [
    ['night', -1, 0, 3.9, 4.5, [1, 0, 0], [1.07, -30, -10]],
    ['contract', 3.9, 4.5, 6.6, 7.3, [1.04, 20, 10], [1, 0, 0]],
    ['day', 6.7, 7.3, 9.1, 9.7, [1, 0, 0], [1.05, -20, -8]],
    ['agency', 9.2, 9.8, 11.3, 11.9, [1, 0, 20], [1.04, 0, -10]],
    ['repo', 11.3, 11.9, 13.5, 14.1, [1.03, 0, 0], [1, 0, 0]],
    ['slump', 13.6, 14.2, 14.8, 15.4, [1.04, -20, 0], [1.08, -40, -10]],
    ['w2w', 15, 15.6, 18, 18.6, [1, 0, 20], [1.04, 0, -10]],
    ['dawn', 18, 18.6, 99, 99, [1, 0, 0], [1.06, -30, -12]],
    ['dash', 19, 19.6, 21.6, 22.2, [1.03, 0, 10], [1, 0, 0]],
  ].map(([k, a, b, c, d, c0, c1]) => ({ el: $(`[data-sc="${k}"]`), a, b, c, d, c0, c1, k }));
  const qs = [...stage.querySelectorAll('.q')].map(el => ({ el, t: +el.dataset.t }));
  const pops = [...stage.querySelectorAll('[data-t]:not(.q)')].map(el => ({ el, t: +el.dataset.t }));
  const kpis = [...stage.querySelectorAll('[data-kpi]')].map(el => { const [a, b, d, s] = el.dataset.kpi.split(','); return { el, a: +a, b: +b, d: +d, s }; });
  const sig = $('.sig'), sigLen = sig.getTotalLength(), pen = $('.pen');
  sig.style.strokeDasharray = sigLen;
  const line = $('.chart__line'), area = $('.chart__area'), approve = $('.approve'), owner = $('.owner'), cursor = $('.cursor');
  const calDay = $('[data-sc="day"] .cal__m'), calPage = $('[data-sc="day"] .cal');
  const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN'];
  const CUES = [[0.53, 1.13, 3.7, 4.13], [4.17, 5.3, 6.5, 7], [7.3, 8.17, 10.57, 11.07], [11.6, 12.27, 13.67, 14.17],
    [15.07, 15.7, 18.07, 18.53], [19.23, 19.83, 21.33, 21.83], [22.4, 22.9, 23.37, 23.77], [24, 24.63, 26.07, 27]];

  // The pen: where its tip is (in paper pixels) at film time t
  const P0 = [470, 900], P1 = sig.getPointAtLength(0), P3 = [430, 860];
  function penAt(t) {
    if (t < 5.5) { const k = ramp(t, 4.1, 5.45); return [lerp(P0[0], P1.x, k), lerp(P0[1], P1.y, k), 0]; }
    if (t < 6.3) { const p = sig.getPointAtLength(sigLen * ramp(t, 5.5, 6.3)); return [p.x, p.y, 1]; }
    const e = sig.getPointAtLength(sigLen), k = ramp(t, 6.35, 7);
    return [lerp(e.x, P3[0], k), lerp(e.y, P3[1], k), 0];
  }

  function render(t) {
    const master = Math.min(ramp(t, 0, .6), 1 - ramp(t, 26.3, 27));
    for (const s of SCENES) {
      const o = (s.a < 0 ? 1 : ramp(t, s.a, s.b)) * (1 - ramp(t, s.c, s.d)) * master;
      s.el.style.visibility = o > .002 ? 'visible' : 'hidden';
      if (o <= .002) continue;
      s.el.style.opacity = o.toFixed(3);
      const k = sm((t - Math.max(0, s.a)) / (Math.min(LEN, s.d) - Math.max(0, s.a)));
      const sc = lerp(s.c0[0], s.c1[0], k), x = lerp(s.c0[1], s.c1[1], k), y = lerp(s.c0[2], s.c1[2], k);
      s.el.style.transform = `translate(${U(x)}, ${U(y)}) scale(${sc.toFixed(4)})`;
    }
    // drifting questions
    for (const q of qs) {
      const o = win(t, q.t, q.t + .7, q.t + 2.1, q.t + 3);
      q.el.style.opacity = (o * .9).toFixed(3);
      q.el.style.transform = `translateY(${U(-(t - q.t) * 12)})`;
    }
    // chat lines, dates
    for (const p of pops) {
      const o = ramp(t, p.t, p.t + .35);
      p.el.style.opacity = o.toFixed(3);
      p.el.style.transform = o < 1 ? `translateY(${U((1 - o) * 16)})` : '';
    }
    // the contract: paper drifts, pen signs
    sig.style.strokeDashoffset = (sigLen * (1 - ramp(t, 5.5, 6.3))).toFixed(1);
    const [px, py, down] = penAt(t);
    pen.style.transform = `translate(${U(px)}, ${U(py - (down ? 0 : 10))})`;
    // the calendar turns its months
    const m = Math.max(0, Math.min(5, Math.floor((t - 7) / .45)));
    if (calDay.textContent !== MONTHS[m]) calDay.textContent = MONTHS[m];
    const f = ((t - 7) / .45) % 1;
    calPage.setAttribute('transform', `translate(1500 ${230 - (m < 5 && t > 7 && f > .82 ? (f - .82) * 30 : 0)})`);
    // the dashboard: numbers count up, the chart draws, the milestone is approved
    const grow = ramp(t, 19.4, 21);
    for (const k of kpis) k.el.textContent = lerp(k.a, k.b, ramp(t, 19.6, 21.2)).toFixed(k.d) + k.s;
    line.style.strokeDashoffset = (1 - grow).toFixed(4);
    area.style.opacity = (grow * .9).toFixed(3);
    const cm = ramp(t, 20, 20.7);
    cursor.style.transform = `translate(${U(lerp(980, 646, cm))}, ${U(lerp(660, 340, cm))}) scale(${t > 20.75 && t < 20.9 ? .85 : 1})`;
    approve.classList.toggle('is-done', t > 20.8);
    approve.textContent = t > 20.8 ? 'Milestone 3 approved \u2713' : 'Approve milestone 3';
    const ow = ramp(t, 21, 21.5);
    owner.style.opacity = ow.toFixed(3);
    owner.style.transform = `translateX(${U((1 - ow) * 40)})`;
    // captions
    caps.forEach((el, i) => {
      const [a, b, c, d] = CUES[i];
      const o = Math.min(ramp(t, a, b), 1 - ramp(t, c, d));
      el.style.opacity = o.toFixed(3);
      el.style.transform = t < c && o < 1 ? `translateY(${U((1 - o) * 10)})` : '';
    });
  }

  /* ---------- Clock ---------- */
  let t = 0, wanted = !reduce, inView = true, raf = 0, last = 0;
  const paint = () => {
    toggle.classList.toggle('is-playing', wanted);
    toggle.setAttribute('aria-label', wanted ? 'Pause background film' : 'Play background film');
  };
  function tick(now) {
    raf = 0;
    if (!(wanted && inView)) return;
    if (last) t = (t + Math.min(.1, (now - last) / 1000) * SPEED) % LEN;
    last = now;
    render(t);
    raf = requestAnimationFrame(tick);
  }
  const sync = () => {
    if (wanted && inView && !raf) { last = 0; raf = requestAnimationFrame(tick); }
  };
  toggle.addEventListener('click', () => { wanted = !wanted; paint(); sync(); });
  stage.seek = s => { t = s % LEN; render(t); }; // for checking a frame by hand
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; sync(); }).observe(film);
  if (!wanted) t = 25.2; // still: the closing frame, with the brand card
  const start = () => {
    render(t);
    stage.classList.add('is-on');
    film.classList.add('is-on');
    toggle.hidden = false;
    paint();
    sync();
  };
  // wait for the typefaces so the text does not jump, but never for long
  Promise.race([document.fonts ? document.fonts.ready : 0, new Promise(r => setTimeout(r, 900))]).then(start);
})();
