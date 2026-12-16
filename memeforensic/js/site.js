// MemeForensic — grain, arrivals, nav state, and the hero trace
'use strict';
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- grain: a faint noise tile over the page
  {
    const t = document.createElement('canvas'); t.width = t.height = 140;
    const g = t.getContext('2d'), d = g.createImageData(140, 140);
    for (let i = 0; i < 140 * 140; i++) { const r = Math.random(); d.data.set([214, 235, 170, r > .58 ? (r - .58) * 40 : 0], i * 4); }
    g.putImageData(d, 0, 0);
    const el = document.createElement('div'); el.className = 'grain'; el.setAttribute('aria-hidden', 'true');
    el.style.backgroundImage = `url(${t.toDataURL()})`;
    document.body.append(el);
  }

  // ---- mobile menu closes when a link is chosen
  const menu = document.querySelector('.menu');
  if (menu) menu.addEventListener('click', (e) => { if (e.target.closest('a')) menu.open = false; });

  // ---- arrivals: headings are cut in, the rest rises
  if (!reduce && 'IntersectionObserver' in window) {
    const els = [...document.querySelectorAll('main h2, main .head .lead, main .guard, main .sub, main .rows, main .chips, main .ticks, main .steps, main .hops, main .roles, main .names, main .inset, main .span, main .pipe, main .ladder li, main .vows p, main .stack, main .never li, main .phases > li, main .aims li, main .creed, main .cols p, main .chains')];
    const io = new IntersectionObserver((list) => {
      for (const v of list) {
        if (!v.isIntersecting) continue;
        io.unobserve(v.target); v.target.classList.remove('wait'); v.target.classList.add('come');
      }
    }, { rootMargin: '0px 0px -7% 0px' });
    requestAnimationFrame(() => els.forEach((e) => { if (e.getBoundingClientRect().top > innerHeight) { e.classList.add('wait'); io.observe(e); } }));
    addEventListener('animationend', (e) => { if (e.animationName === 'come' || e.animationName === 'cut') e.target.classList.remove('come'); });
  }

  // ---- nav: mark the section in view
  {
    const map = new Map([['moteurs', '#moteurs'], ['indexeur', '#moteurs'], ['trace', '#moteurs'], ['origine', '#moteurs'], ['wallets', '#moteurs'], ['exchanges', '#moteurs'], ['bridges', '#moteurs'], ['clusters', '#moteurs'], ['temps-reel', '#moteurs'], ['preuves', '#preuves'], ['infra', '#infra'], ['securite', '#infra'], ['feuille', '#feuille']]);
    const links = [...document.querySelectorAll('.links a')];
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((list) => {
        for (const v of list) if (v.isIntersecting) { const h = map.get(v.target.id); links.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === h)); }
      }, { rootMargin: '-45% 0px -50% 0px' });
      [...map.keys(), 'dossier', 'mission', 'objectif'].forEach((id) => { const s = document.getElementById(id); if (s) io.observe(s); });
    }
  }

  // ---- hero: a multi-hop trace drawn hop by hop
  const cv = document.getElementById('scene');
  if (!cv) return;
  const cx = cv.getContext('2d');
  const css = getComputedStyle(document.documentElement);
  const C = { accent: css.getPropertyValue('--accent').trim(), accent2: css.getPropertyValue('--accent-2').trim(), ink: css.getPropertyValue('--ink').trim(), amber: css.getPropertyValue('--amber').trim(), brk: css.getPropertyValue('--break').trim(), ground: css.getPropertyValue('--ground').trim() };

  // positions are fractions of the drawing area (right part of the hero on desktop, full width on mobile)
  const N = { S: [.10, .90], A: [.04, .46], B: [.27, .20], C: [.47, .47], D: [.70, .18], F: [.62, .80], E: [.94, .44], X: [.90, .92] };
  const LABEL = { S: 'Source', A: 'A', B: 'B', C: 'C', D: 'D', F: 'F', E: 'E', X: 'Exchange' };
  // kind: v = verified transfer, s = shared funding, h = hypothesis
  const EDGES = [
    ['A', 'B', 'v', '12.40 SOL'], ['B', 'C', 'v', '12.39 SOL'], ['C', 'D', 'v', '8.00 SOL'], ['C', 'F', 'v', '4.38 SOL'],
    ['D', 'E', 'v', '7.99 SOL'], ['F', 'E', 'v', '4.37 SOL'], ['S', 'A', 's', ''], ['S', 'F', 's', ''], ['F', 'X', 'h', ''],
  ];
  const STEP = 0.9, HOLD = 4.2, TOTAL = EDGES.length * STEP + HOLD;

  let W = 0, H = 0, box = { x: 0, y: 0, w: 0, h: 0 }, dust = [], mobile = false;
  const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

  function size() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    mobile = W < 900;
    box = mobile ? { x: 30, y: 30, w: W - 60, h: H - 96 } : { x: W * .5, y: H * .2, w: W * .44, h: H * .6 };
    dust = [];
    const n = Math.round(W * H / (mobile ? 5200 : 9000));
    for (let i = 0; i < n; i++) dust.push([rnd() * W, rnd() * H, rnd()]);
  }
  const P = (k) => [box.x + N[k][0] * box.w, box.y + N[k][1] * box.h];

  function draw(t) {
    cx.clearRect(0, 0, W, H);

    // the ledger behind: thousands of unrelated accounts, a few stray links
    for (let i = 0; i < dust.length; i++) {
      const [x, y, r] = dust[i];
      const left = mobile ? 1 : Math.min(1, Math.max(0, (x / W - .3) / .25));
      cx.fillStyle = `rgba(236,235,228,${(.05 + r * .16) * left})`;
      cx.fillRect(x, y, r > .85 ? 2 : 1.2, r > .85 ? 2 : 1.2);
      if (r > .93 && i > 0) {
        const [x2, y2] = dust[i - 1];
        if (Math.hypot(x2 - x, y2 - y) < 260) { cx.strokeStyle = `rgba(236,235,228,${.05 * left})`; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x2, y2); cx.stroke(); }
      }
    }

    const R = mobile ? 15 : 21;
    const reach = new Set(['A']);
    cx.font = `500 ${mobile ? 9.5 : 11}px "Geist Mono", ui-monospace, monospace`;
    cx.textBaseline = 'middle';

    EDGES.forEach(([a, b, kind, amt], i) => {
      const p = Math.min(1, Math.max(0, (t - i * STEP) / STEP));
      if (p <= 0) return;
      const [x1, y1] = P(a), [x2, y2] = P(b);
      const d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d;
      const sx = x1 + ux * (R + 5), sy = y1 + uy * (R + 5), len = d - 2 * (R + 5);
      const ex = sx + ux * len * p, ey = sy + uy * len * p;
      cx.lineWidth = kind === 'v' ? 1.8 : 1.4;
      cx.strokeStyle = kind === 'v' ? C.accent : kind === 's' ? C.amber : C.ink;
      cx.globalAlpha = kind === 'h' ? .6 : 1;
      cx.setLineDash(kind === 'v' ? [] : kind === 's' ? [7, 6] : [2, 6]);
      if (kind === 'v') { cx.shadowColor = C.accent; cx.shadowBlur = 12; }
      cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(ex, ey); cx.stroke();
      cx.shadowBlur = 0; cx.setLineDash([]); cx.globalAlpha = 1;
      if (p < 1) { cx.fillStyle = kind === 'v' ? C.accent2 : cx.strokeStyle; cx.beginPath(); cx.arc(ex, ey, 3.2, 0, 7); cx.fill(); }
      if (p >= 1) {
        reach.add(a); reach.add(b);
        if (kind === 'v') { // arrow head
          cx.fillStyle = C.accent; cx.beginPath(); cx.moveTo(ex, ey); cx.lineTo(ex - ux * 9 - uy * 4.5, ey - uy * 9 + ux * 4.5); cx.lineTo(ex - ux * 9 + uy * 4.5, ey - uy * 9 - ux * 4.5); cx.fill();
        }
        if (amt && !mobile) {
          const mx = (sx + ex) / 2, my = (sy + ey) / 2, w = cx.measureText(amt).width + 12;
          cx.fillStyle = C.ground; cx.fillRect(mx - w / 2, my - 9, w, 18);
          cx.fillStyle = C.accent2; cx.textAlign = 'center'; cx.fillText(amt, mx, my + .5);
        }
      }
    });

    // nodes
    for (const k in N) {
      const [x, y] = P(k), on = reach.has(k), ends = k === 'A' || k === 'E';
      cx.globalAlpha = on ? 1 : .32;
      if (k === 'X') { // the exchange: a square, and where the trail stops
        cx.fillStyle = C.ground; cx.strokeStyle = C.ink; cx.lineWidth = 1.4;
        cx.fillRect(x - R, y - R, R * 2, R * 2); cx.strokeRect(x - R, y - R, R * 2, R * 2);
        if (on) { cx.save(); cx.translate(x, y); cx.rotate(Math.PI / 4); cx.fillStyle = C.brk; cx.shadowColor = C.brk; cx.shadowBlur = 16; cx.fillRect(-5, -5, 10, 10); cx.restore(); }
      } else {
        cx.fillStyle = C.ground; cx.strokeStyle = on && ends ? C.accent : k === 'S' ? C.amber : C.ink; cx.lineWidth = 1.5;
        if (on && ends) { cx.shadowColor = C.accent; cx.shadowBlur = 20; }
        cx.beginPath(); cx.arc(x, y, R, 0, 7); cx.fill(); cx.stroke(); cx.shadowBlur = 0;
        if (k !== 'S') { cx.fillStyle = on && ends ? C.accent2 : C.ink; cx.textAlign = 'center'; cx.font = `400 ${mobile ? 17 : 23}px "Instrument Serif", Georgia, serif`; cx.fillText(k, x, y + 1.5); }
      }
      if (k === 'S' || k === 'X') {
        cx.font = `500 ${mobile ? 9 : 10.5}px "Geist Mono", ui-monospace, monospace`;
        cx.fillStyle = k === 'S' ? C.amber : on ? C.brk : C.ink; cx.textAlign = 'center';
        cx.fillText((k === 'X' && on ? 'RUPTURE' : LABEL[k]).toUpperCase(), x, k === 'S' ? y + R + 14 : y - R - 12);
      }
      cx.font = `500 ${mobile ? 9.5 : 11}px "Geist Mono", ui-monospace, monospace`;
      cx.globalAlpha = 1;
    }
  }

  let start = 0, raf = 0, seen = true;
  function frame(now) {
    if (!start) start = now;
    draw(((now - start) / 1000) % TOTAL);
    if (seen) raf = requestAnimationFrame(frame);
  }
  function go() { size(); if (reduce) draw(TOTAL - .01); else if (!raf) raf = requestAnimationFrame(frame); }
  addEventListener('resize', () => { size(); if (reduce) draw(TOTAL - .01); });
  if ('IntersectionObserver' in window && !reduce) new IntersectionObserver(([v]) => { seen = v.isIntersecting; cancelAnimationFrame(raf); raf = 0; if (seen) raf = requestAnimationFrame(frame); }).observe(cv);
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(go);
})();
