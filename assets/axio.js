/* AXIO Medical site. Every word and picture is in the page without this
   script; it adds the turning view, the dose slider, tabs, charts and zoom. */
{
  const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)], still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (n, a = {}, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); e.append(...kids); return e; };

  /* menu */
  const menu = $('.menu'), nav = $('.top nav');
  menu?.addEventListener('click', () => { const open = nav.classList.toggle('open'); menu.setAttribute('aria-expanded', open); menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); });
  nav?.addEventListener('click', e => { if (e.target.closest('a')) { nav.classList.remove('open'); menu.setAttribute('aria-expanded', false); } });

  /* the turning view: frames around the patient, drawn on a canvas and turned by dragging or with the arrow keys */
  const turn = $('.turn[data-frames]'), light = matchMedia('(max-width: 860px)').matches || navigator.connection?.saveData;   // phones and data savers keep the one picture
  if (turn && !light) {
    const n = Number(turn.dataset.frames), src = i => turn.dataset.src.replace('#', String(i).padStart(2, '0')), pics = new Array(n), cv = document.createElement('canvas'), cx = cv.getContext('2d'); let at = 0, shown = -1, speed = 0, held = null;
    const draw = () => {
      let i = ((Math.round(at) % n) + n) % n, d = 0; while (d < n && !pics[(i + d) % n]?.ok) d++; if (d === n) return; i = (i + d) % n; if (i === shown) return; shown = i;
      const p = pics[i], W = cv.width, H = cv.height, s = Math.max(W / p.naturalWidth, H / p.naturalHeight), w = p.naturalWidth * s, h = p.naturalHeight * s; cx.clearRect(0, 0, W, H); cx.drawImage(p, (W - w) * .5, (H - h) * .42, w, h);
    };
    const size = () => { const r = turn.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1); cv.width = r.width * k; cv.height = r.height * k; shown = -1; draw(); };
    const tick = () => { if (!held && Math.abs(speed) > .004) { at += speed; speed *= .94; draw(); requestAnimationFrame(tick); } };
    const load = i => new Promise(done => { const p = new Image(); p.decoding = 'async'; p.onload = () => { p.ok = true; pics[i] = p; done(); }; p.onerror = done; p.src = src(i); });
    addEventListener('load', async () => {
      await load(0); if (!pics[0]) return; turn.append(cv); size(); new ResizeObserver(size).observe(turn);
      const order = []; for (const step of [8, 4, 2, 1]) for (let i = 0; i < n; i += step) if (!order.includes(i)) order.push(i);   // coarse first, so that turning works early
      for (let i = 1; i < order.length; i += 4) await Promise.all(order.slice(i, i + 4).map(load));
      if (!still) { speed = .34; tick(); }
    });
    turn.addEventListener('pointerdown', e => { held = { x: e.clientX, at }; speed = 0; turn.setPointerCapture(e.pointerId); });
    turn.addEventListener('pointermove', e => { if (!held) return; const next = held.at - (e.clientX - held.x) / turn.clientWidth * n * .8; speed = (next - at) * .5; at = next; draw(); });
    for (const t of ['pointerup', 'pointercancel']) turn.addEventListener(t, () => { if (held) { held = null; if (!still) tick(); } });
    turn.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { at += d; draw(); e.preventDefault(); } });
  }

  /* dose settling */
  const settle = $('.settle');
  if (settle) {
    const r = $('input', settle), pics = $$('.plate img', settle), steps = JSON.parse(settle.dataset.steps), out = $$('output', settle);
    const show = () => { const i = Number(r.value), s = steps[i]; pics.forEach((p, k) => p.classList.toggle('on', k === i)); out[0].textContent = s.photons; out[1].textContent = s.noise; out[2].textContent = s.time; r.style.setProperty('--at', `${100 * i / (steps.length - 1)}%`); r.setAttribute('aria-valuetext', `${s.photons} photons, uncertainty ${s.noise}`); };
    r.addEventListener('input', show); show();
  }

  /* tabs */
  for (const list of $$('[role=tablist]')) {
    const tabs = $$('[role=tab]', list), pick = (t, focus) => { for (const q of tabs) { const on = q === t; q.setAttribute('aria-selected', on); q.tabIndex = on ? 0 : -1; $('#' + q.getAttribute('aria-controls')).hidden = !on; } if (focus) t.focus(); };
    list.addEventListener('click', e => { const t = e.target.closest('[role=tab]'); if (t) pick(t); });
    list.addEventListener('keydown', e => { const i = tabs.indexOf(document.activeElement), to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key]; if (i >= 0 && to !== undefined) { e.preventDefault(); pick(tabs[(to + tabs.length) % tabs.length], true); } });
  }

  /* zoom */
  const box = $('dialog');
  if (box) {
    const big = $('img', box); for (const p of $$('img[data-full]')) { p.tabIndex = 0; p.setAttribute('role', 'button'); p.setAttribute('aria-label', 'Enlarge: ' + p.alt); const open = () => { big.src = p.dataset.full || p.src; big.alt = p.alt; box.showModal(); }; p.addEventListener('click', open); p.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }); }
    box.addEventListener('click', () => box.close());
  }

  /* agreement with Geant4, patient by patient */
  const g = $('#agree');
  if (g) {
    const rows = $$('tbody tr', g.closest('figure')).map(r => [...r.cells].map(c => c.textContent)), tip = Object.assign(document.createElement('div'), { className: 'tip', hidden: true }); g.closest('figure').append(tip);
    const draw = () => {
      const W = Math.max(300, g.clientWidth), small = W < 560, L = small ? 78 : 112, R = 54, H = 44, T = 34, x = v => L + (v - 50) / 50 * (W - L - R), h = T + rows.length * H + 44; g.setAttribute('viewBox', `0 0 ${W} ${h}`); g.replaceChildren();
      for (const t of [50, 60, 70, 80, 90, 100]) { g.append(el('line', { x1: x(t), x2: x(t), y1: T - 8, y2: h - 40, stroke: '#e3e5e8' }), el('text', { x: x(t), y: h - 16, 'text-anchor': 'middle', fill: '#4a5058' }, t + (t === 100 ? '%' : ''))); }
      rows.forEach(([name, region, mc, fast], i) => {
        const y = T + i * H + 14, a = Number(mc), b = Number(fast), row = el('g', { tabindex: 0, role: 'img', 'aria-label': `${name}: Monte Carlo ${mc}%, fast engine ${fast}%` });
        row.append(el('rect', { x: 0, y: y - H / 2, width: W, height: H, fill: 'transparent' }), el('text', { x: 0, y: y + 5, fill: '#0b0d10' }, name), el('line', { x1: x(b), x2: x(a), y1: y, y2: y, stroke: '#c9cdd3', 'stroke-width': 2 }), el('circle', { cx: x(b), cy: y, r: 6, fill: '#8b919a', stroke: '#fff', 'stroke-width': 2 }), el('circle', { cx: x(a), cy: y, r: 7.5, fill: '#1f5fd6', stroke: '#fff', 'stroke-width': 2 }), el('text', { x: W, y: y + 5, 'text-anchor': 'end', fill: '#0b0d10', 'font-weight': 560 }, mc));
        const on = () => { tip.textContent = `${name}: Monte Carlo ${mc}%, fast engine ${fast}%`; tip.hidden = false; const k = g.getBoundingClientRect(), f = g.closest('figure').getBoundingClientRect(); tip.style.left = Math.min(f.width - 150, Math.max(150, x((a + b) / 2) * k.width / W)) + 'px'; tip.style.top = k.top - f.top + y * k.height / h + 'px'; };
        row.addEventListener('pointerenter', on); row.addEventListener('focus', on); row.addEventListener('pointerleave', () => (tip.hidden = true)); row.addEventListener('blur', () => (tip.hidden = true)); g.append(row);
      });
    };
    const ro = new ResizeObserver(draw); ro.observe(g);
  }
}
