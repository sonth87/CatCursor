/* What the studio and the menu at the tray are built from: CatControls.swift of the Mac app. Every control knows how to show the present
 * value again, so nothing has to be built anew when a setting changes. The little pictures are drawn by the page in `engine`. */
globalThis.CatControls = function (engine) {
  'use strict';
  const S = CatShared, { settings, text, tr } = S, { data } = S, { min, max, round, PI, exp, cos } = Math;
  const COLOURS = ['050505', 'FAF8F5', '8A5A3C', 'EE8E35', 'F3CB57', 'D8392F', 'F2A0B5', '8E4FD0', '3E86D0'], COLORFUL = 'colorful';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function h(tag, props = {}, ...children) {
    const { on, css, ...rest } = props, e = Object.assign(document.createElement(tag), rest); if (tag === 'button') e.type = 'button';
    for (const [k, v] of Object.entries(css || {})) k.startsWith('--') ? e.style.setProperty(k, v) : (e.style[k] = v); for (const [name, f] of Object.entries(on || {})) e.addEventListener(name, f);
    e.append(...children.flat(3).filter((c) => c || c === 0)); return e;
  }
  const mark = (e, on) => { e.classList.toggle('on', !!on); e.setAttribute('aria-pressed', !!on); };
  const fill = (key, words) => Object.entries(words).reduce((s, [k, v]) => s.replace('{' + k + '}', () => v), text(key)); // a name may hold a $
  /** Words that differ between animals: see tr(_:for:) of the Mac app. */
  const word = (key) => text(key, S.style().species, S.animal().family), car = () => S.animal().family === 'vehicle';

  // ---------------------------------------------------------------- what has to be shown again
  let fresh = [];
  const live = (f) => { fresh.push(f); f(); };
  /** Builds something, and tells how to bring it up to date. */
  function part(build) { const before = fresh; fresh = []; const made = build(), mine = fresh; fresh = before; return { made, refresh: () => { const was = fresh; fresh = mine; for (const f of mine) f(); fresh = was; } }; } // what is made meanwhile belongs to it too

  // ---------------------------------------------------------------- signs
  const LINES = {
    dice: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01', copy: 'M8 8h11v11H8zM5 15V5h10M13.5 11v5M11 13.5h5', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.5 11v5.5M13.5 11v5.5',
    search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20', close: 'M6 6l12 12M18 6L6 18', check: 'M5 12.5l4.5 4.5L19 7', plus: 'M12 5v14M5 12h14', undo: 'M5 5v5h5M5.5 9.5A7.5 7.5 0 1 1 4.6 14', power: 'M12 3v9M6.5 6.5a8 8 0 1 0 11 0', save: 'M12 4v10M8 10.5l4 4 4-4M5 16v3h14v-3', next: 'M9 5l7 7-7 7',
    brush: 'M20 4c-5 2-9 6-11 9l2.5 2.5C14.500 13.500 18 9 20 4zM8 14c-2.500 0-3 2-3 3.500 0 1-.5 1.500-1.500 2 3 1 7 0 7-3z', talk: 'M4 5h11v8H9l-3 3v-3H4zM18 9h2v8h-1.500v2.500L16 17h-4v-1',
    gear: 'M12 8.700a3.300 3.300 0 1 0 0 6.600 3.300 3.300 0 0 0 0-6.600zM10.700 3h2.600l.5 2.300 1.700.7 2-1.200 1.800 1.800-1.200 2 .7 1.700 2.300.5v2.600l-2.300.5-.7 1.700 1.200 2-1.800 1.800-2-1.200-1.700.7-.5 2.300h-2.600l-.5-2.300-1.700-.7-2 1.200-1.800-1.800 1.200-2-.7-1.700L3 13.300v-2.600l2.300-.5.7-1.700-1.200-2 1.800-1.800 2 1.200 1.700-.7z',
    follow: 'M12 10l8.500 3.200-3.700 1.600-1.600 3.700zM3.500 8h5M3.500 12h4M5 16h4', near: 'M2.500 12c5-7.500 14-7.500 19 0-5 7.500-14 7.500-19 0zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', roam: 'M12 12c-3 0-5.500 3-5.500 5.300 0 3.200 3.200 1.700 5.500 1.700s5.500 1.500 5.500-1.700C17.500 15 15 12 12 12zM5.300 9.500v1.500M9.300 5.500V8M14.700 5.500V8M18.700 9.500v1.500',
  };
  function sign(name, side = 16, width = 1.9) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: side, height: side, fill: 'none', stroke: 'currentColor', 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v); p.setAttribute('d', LINES[name]); s.append(p); return s;
  }
  /** A drawing of the Mac app in the colour of the text. */
  const icon = (name, side = 24) => h('span', { className: 'icon', css: { width: side + 'px', height: side + 'px', webkitMaskImage: `url("data/icons/${name}.png")`, maskImage: `url("data/icons/${name}.png")` } });

  // ---------------------------------------------------------------- pictures: a few at a time, so that the window answers meanwhile
  const drawn = new Map(), wishes = new Map(), code = (hex) => '#' + hex; let drawing = false;
  const DRAW = {
    body: (style) => engine.renderThumbnail(style, 96), head: (style) => engine.renderStatusHeadIcon(style, 52), power: (style, name) => engine.renderPower(style, 60, name), toy: (style, name) => engine.renderToy(style, 60, name),
    furniture: (accent, kind) => { const r = engine.renderHomeIcon(88, kind, code(accent)); return Array.isArray(r) ? r[0] : r; },
  };
  function picture(img, kind, style, name = '') {
    const key = [kind, name, typeof style === 'string' ? style : JSON.stringify({ ...style, id: '', name: '' })].join('|'); if (img.dataset.key === key) return; img.dataset.key = key;
    if (drawn.has(key)) { wishes.delete(img); img.src = drawn.get(key); return; } wishes.set(img, { key, draw: () => DRAW[kind](style, name) }); if (!drawing) { drawing = true; setTimeout(draw); }
  }
  function draw() {
    const until = performance.now() + 8;
    for (const [img, { key, draw: make }] of wishes) {
      wishes.delete(img); if (!img.isConnected) { delete img.dataset.key; continue; }
      if (!drawn.has(key)) { if (drawn.size > 500) drawn.clear(); let url = ''; try { url = make(); } catch (e) { console.error('no picture of ' + key, e); } drawn.set(key, url); } if (drawn.get(key)) img.src = drawn.get(key); if (performance.now() > until) break;
    }
    if (wishes.size) setTimeout(draw, 8); else drawing = false;
  }

  // ---------------------------------------------------------------- what is drawn by hand: yarn, paws, faces
  const RIM = 'rgba(0,0,0,0.22)';
  const oval = (c, x, y, rx, ry, colour, rim) => { c.beginPath(); c.ellipse(x, y, max(0, rx), max(0, ry), 0, 0, 2 * PI); if (colour) { c.fillStyle = colour; c.fill(); } if (rim) { c.strokeStyle = rim; c.stroke(); } };
  function line(c, points, colour, width, close) { c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (close) c.closePath(); c.strokeStyle = colour; c.lineWidth = width; c.lineCap = c.lineJoin = 'round'; c.stroke(); }
  function ball(c, x, y, r, colour, degrees) {
    c.save(); c.translate(x, y); c.rotate(degrees * PI / 180); c.scale(r / 21, r / 21); c.lineWidth = 1.1; oval(c, 0, 0, 21, 21, colour, 'rgba(0,0,0,0.18)'); c.beginPath(); c.arc(0, 0, 21, 0, 2 * PI); c.clip(); c.lineWidth = 2.3; c.lineCap = 'round';
    for (const [a, b, d, e, f, g, k] of [[-6, 20, -14, 2, -2, -20, 'rgba(0,0,0,0.22)'], [5, 20, -2, 2, 9, -18, 'rgba(0,0,0,0.22)'], [-18, -8, 2, -18, 18, -4, 'rgba(255,255,255,0.58)'], [-20, 1, 2, -11, 21, 4, 'rgba(255,255,255,0.58)'], [-17, 10, 2, -2, 18, 11, 'rgba(255,255,255,0.58)']]) { c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(d, e, f, g); c.strokeStyle = k; c.stroke(); }
    c.restore();
  }
  function face(c, x, y, z, s) {
    c.save(); c.translate(x, y); c.scale(z, z); const ears = [[-17, -2], [-14, -23], [-3, -13], [3, -13], [14, -23], [17, -2]], fur = code(s.fur);
    line(c, ears, 'rgba(0,0,0,0.24)', 5, true); c.lineWidth = 2.4; oval(c, 0, 0, 18, 15, null, 'rgba(0,0,0,0.24)'); line(c, ears, fur, 3, true); c.fillStyle = fur; c.fill(); oval(c, 0, 0, 18, 15, fur);
    for (const [k, eye] of [[-7.5, s.eyeRight], [7.5, s.eye]]) { oval(c, k, 0, 4.5, 4.5, code(eye)); oval(c, k, 0, 2.7, 2.7, code(s.pupil)); } c.restore();
  }
  /** What sits on the slider in the look of the golden cat parts. f: how far it is pushed. Drawn on a field of 52. */
  function knob(c, kind, f, s) {
    const fur = code(s.fur), fur2 = code(s.fur2), pupil = code(s.pupil), eye = code(s.eye); c.lineWidth = 1;
    const paw = (z) => { c.save(); c.translate(26, 27); c.scale(z, z); for (const [x, y, a, b] of [[0, 7, 13, 10.5], [-15, -4, 4.8, 6.5], [-5.5, -12, 4.8, 6.5], [5.5, -12, 4.8, 6.5], [15, -4, 4.8, 6.5]]) oval(c, x, y, a, b, fur, RIM); c.restore(); };
    const box = (x, y, w, b, r) => { c.beginPath(); c.roundRect(x, y, w, b, r); c.fillStyle = fur; c.fill(); c.strokeStyle = RIM; c.lineWidth = 1; c.stroke(); };
    const curve = (a, b, d, colour, width) => { c.beginPath(); c.moveTo(...a); c.bezierCurveTo(...b, ...d); c.strokeStyle = colour; c.lineWidth = width; c.lineCap = 'round'; c.stroke(); };
    if (kind === 'eyeSize') { const r = 8 + 13 * f; c.lineWidth = 1.5; oval(c, 26, 26, r, r, eye, RIM); oval(c, 26, 26, r * 0.6, r * 0.6, pupil); oval(c, 28 + 3 * f, 23 - 3 * f, 2 + 2 * f, 2 + 2 * f, '#fff'); }
    else if (kind === 'pupilSize') { c.lineWidth = 1.5; oval(c, 26, 26, 19.5, 19.5, eye, RIM); oval(c, 26, 26, 3.5 + 12.5 * f, 15.5, pupil); oval(c, 31, 19, 3.4, 3.4, '#fff'); }
    else if (kind === 'body') { for (const x of [20 - 5 * f, 32 + 5 * f]) oval(c, x, 39, 4.5, 4.5, fur2, RIM); box(16 - 9 * f, 13, 20 + 18 * f, 26, 13); }
    else if (kind === 'head') face(c, 26, 29, 0.62 + 0.48 * f, s);
    else if (kind === 'ears') { const tip = 30 - 24 * f; for (const x of [14, 38]) { const e = [[x - 9, 42], [x, tip], [x + 9, 42]]; line(c, e, RIM, 5.5, true); line(c, e, fur, 3.8, true); c.fillStyle = fur; c.fill(); line(c, [[x - 4, 40], [x, tip + 9], [x + 4, 40]], code(s.inner), 0.5, true); c.fillStyle = code(s.inner); c.fill(); } }
    else if (kind === 'tail') for (const [k, w] of [[RIM, 9.5], [fur, 8]]) curve([10, 42], [14 + 21 * f, 46, 22 + 21 * f, 40 - 10 * f], [18 + 18 * f, 34 - 25 * f], k, w);
    else if (kind === 'fluff') for (const [k, w] of [[RIM, 6.5 + 15 * f], [fur, 5 + 15 * f]]) curve([13, 40], [32, 43, 39, 30], [32, 15], k, w);
    else if (kind === 'extras') { const k = code(s.accessoryColor); for (const w of [[[26, 26], [8, 15], [8, 37]], [[26, 26], [44, 15], [44, 37]]]) { line(c, w, RIM, 5.5, true); line(c, w, k, 3.8, true); c.fillStyle = k; c.fill(); } c.lineWidth = 1.4; oval(c, 26, 26, 6, 6, k, 'rgba(0,0,0,0.32)'); }
    else if (kind === 'sticker') { const r = 13 + 4 * f; c.lineWidth = 2.5 + 7.5 * f; oval(c, 26, 26, r, r, null, RIM); c.lineWidth = 1 + 7.5 * f; oval(c, 26, 26, r, r, null, code(s.outline)); oval(c, 26, 26, 12, 12, fur); }
    else if (kind === 'pointer') { const a = [[16, 10], [16, 39], [23, 32], [28, 42], [33, 40], [28, 30], [38, 30]]; line(c, a, '#fff', 5.2, true); c.fillStyle = '#242426'; c.fill(); line(c, a, 'rgba(0,0,0,0.25)', 1, true); }
    else if (kind === 'size') paw(0.46 + 0.58 * f);
    else if (kind === 'opacity') { c.globalAlpha = 0.2 + 0.8 * f; paw(0.92); }
    else if (kind === 'density') [[26, 26, 5], [13, 17, 3.8], [38, 34, 4], [37, 14, 3.4], [14, 37, 3.6], [25, 10, 3], [26, 42, 3], [6.5, 27, 2.8], [45.5, 24, 2.8]].slice(0, 2 + round(f * 7)).forEach(([x, y, r]) => oval(c, x, y, r, r, '#E5B437', RIM));
    else if (kind === 'gap') { oval(c, 14, 26, 5.5, 5.5, 'rgba(0,0,0,0.75)'); paw(0.52); }
    else if (kind === 'speed') { paw(0.72); for (const y of [20, 32]) line(c, [[5, y], [11 + 4 * f, y]], '#E5B437', 3); }
    else if (kind === 'volume') { oval(c, 14, 26, 4 + 2.8 * f, 4 + 2.8 * f, 'rgba(0,0,0,0.8)'); for (let i = 0; i < 3; i++) { const x = 23 + i * 7, y = 7 + i * 4; c.beginPath(); c.moveTo(x, 26 - y); c.quadraticCurveTo(x + 6.5, 26, x, 26 + y); c.strokeStyle = `rgba(0,0,0,${f > i * 0.33 ? 0.82 : 0.16})`; c.lineWidth = 3.8; c.lineCap = 'round'; c.stroke(); } }
  }
  function sheet(canvas, w, hh) { const k = 2, c = canvas.getContext('2d'); if (canvas.width !== round(w * k) || canvas.height !== round(hh * k)) { canvas.width = round(w * k); canvas.height = round(hh * k); canvas.style.height = hh + 'px'; } c.setTransform(k, 0, 0, k, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, w, hh); return c; }

  // ---------------------------------------------------------------- labels
  /** A small i that tells more about a setting while the mouse is over it, or the keyboard is on it. */
  const bubble = h('div', { className: 'bubble', role: 'tooltip', hidden: true }); document.body.append(bubble); let telling = 0;
  function info(key) {
    const words = text(key), hide = () => { clearTimeout(telling); bubble.hidden = true; }, show = () => {
      clearTimeout(telling); telling = setTimeout(() => {
        if (!dot.isConnected) return; (dot.closest('dialog') || document.body).append(bubble); bubble.textContent = words; bubble.hidden = false; const at = dot.getBoundingClientRect(), b = bubble.getBoundingClientRect();
        bubble.style.left = max(8, min(innerWidth - b.width - 8, at.left + at.width / 2 - b.width / 2)) + 'px'; bubble.style.top = (at.top - b.height - 6 > 4 ? at.top - b.height - 6 : at.bottom + 6) + 'px';
      }, 250);
    };
    const dot = h('span', { className: 'info', textContent: 'i', tabIndex: 0, role: 'img', ariaLabel: words, on: { pointerenter: show, pointerleave: hide, focus: show, blur: hide, click: (e) => { e.preventDefault(); e.stopPropagation(); } } }); return dot;
  }
  const label = (title, more) => h('span', { className: 'name' }, h('span', { textContent: title }), more && info(more));

  // ---------------------------------------------------------------- sliders and switches
  function slider(title, [get, set], lo, hi, { icon: kind = 'size', info: more, ended, moved } = {}) {
    const canvas = h('canvas'), box = h('div', { className: 'track', tabIndex: 0, role: 'slider', ariaLabel: title }, canvas); let at = 0, width = 0, off = null, push = 0, since = 0, moving = false, shown = '';
    const R = () => (settings.look === 'parts' ? 20 : 18), run = () => max(1, width - 2 * R());
    function paint() {
      if (!width) return; const c = sheet(canvas, width, 40), x = R() + at * run(), s = S.style();
      if (settings.look === 'parts') {
        const wedge = (colour, until) => { c.save(); c.beginPath(); c.rect(0, 0, until, 40); c.clip(); c.beginPath(); c.moveTo(0, 18.5); c.lineTo(width, 13); c.lineTo(width, 27); c.lineTo(0, 21.5); c.fillStyle = colour; c.fill(); c.restore(); };
        wedge('#E2E0DB', width); wedge('#E5B437', x); c.save(); c.shadowColor = 'rgba(0,0,0,0.26)'; c.shadowBlur = 6; c.shadowOffsetY = 3; oval(c, x, 20, 19, 19, '#fff'); c.restore(); c.save(); c.translate(x - 17, 3); c.scale(34 / 52, 34 / 52); knob(c, kind, at, s); c.restore(); return;
      }
      const gone = performance.now() / 1000 - since, wobble = moving ? push * exp(-gone * 3.6) * cos(gone * 25) : 0, y = 27; c.lineCap = 'round'; c.setLineDash([1, 8.5]); line(c, [[x, y], [width - 4, y]], '#D9C6B1', 3.2); c.setLineDash([]);
      if (x > 7) {
        const waves = max(1, round(x / 20)), step = (x - 4) / waves, high = (4.2 + wobble * 11) * (1 + (1 - at) * 0.45); c.beginPath(); c.moveTo(4, y); for (let i = 0; i < waves; i++) c.quadraticCurveTo(4 + step * (i + 0.5), y + (i % 2 ? -high : high), 4 + step * (i + 1), y);
        c.strokeStyle = '#C23A54'; c.lineWidth = 5.4; c.stroke(); c.strokeStyle = 'rgba(255,255,255,0.42)'; c.lineWidth = 1.8; c.lineCap = 'butt'; c.setLineDash([3, 6]); c.stroke(); c.setLineDash([]); oval(c, 4.2, y, 4.2, 4.2, '#8B6A4A');
      }
      ball(c, x, 20, R() - 1, '#C23A54', x / R() * 56);
    }
    const sway = () => { if (performance.now() / 1000 - since > 1.35 || !box.isConnected) { moving = false; paint(); return; } paint(); requestAnimationFrame(sway); };
    function show() {
      const p = max(0, min(1, (get() - lo) / (hi - lo))), key = [p, settings.look, settings.look === 'parts' && JSON.stringify(S.style())].join(); if (key === shown) return; shown = key; box.setAttribute('aria-valuenow', round(p * 100)); box.setAttribute('aria-valuetext', round(p * 100) + '%');
      if (p !== at && width && !still && settings.look !== 'parts') { const now = performance.now() / 1000; push = max(-1, min(1, (moving ? push * exp(-(now - since) * 3.6) : 0) + (p - at) * 5)); since = now; if (!moving) { moving = true; requestAnimationFrame(sway); } } at = p; paint();
    }
    const put = (p) => { set(lo + max(0, min(1, p)) * (hi - lo)); if (moved) moved(); show(); }, place = (e) => (e.clientX - box.getBoundingClientRect().left);
    box.addEventListener('pointerdown', (e) => { if (e.button) return; box.setPointerCapture(e.pointerId); const d = place(e) - R() - at * run(); off = Math.abs(d) <= R() ? d : 0; put((place(e) - off - R()) / run()); });
    box.addEventListener('pointermove', (e) => { if (off !== null) put((place(e) - off - R()) / run()); }); for (const n of ['pointerup', 'pointercancel']) box.addEventListener(n, () => { if (off === null) return; off = null; if (ended) ended(); });
    box.addEventListener('keydown', (e) => { const d = { ArrowRight: 0.02, ArrowUp: 0.02, ArrowLeft: -0.02, ArrowDown: -0.02, PageUp: 0.1, PageDown: -0.1, Home: -1, End: 1 }[e.key]; if (d) { e.preventDefault(); put(at + d); if (ended) ended(); } });
    new ResizeObserver(() => { const w = box.clientWidth; if (w && w !== width) { width = w; paint(); } }).observe(box); live(show); return h('div', { className: 'slider' }, label(title, more), box);
  }
  /** The switch alone: a ball of yarn that rolls, or a small cat. */
  function knobOf(get) {
    const canvas = h('canvas', { className: 'switch' }), draws = () => {
      const on = get(), c = sheet(canvas, 30, 30); if (settings.look === 'parts') { face(c, 15, 17.4, 30 / 44, S.style()); } else ball(c, 15, 15, 12.5, on ? '#C23A54' : '#B9A58F', 0);
    };
    let shown = ''; const box = h('span', { className: 'rail' }, canvas); live(() => { const key = [get(), settings.look, settings.look === 'parts' && S.style().fur + S.style().eye + S.style().eyeRight].join(); if (key !== shown) { shown = key; draws(); } box.classList.toggle('on', !!get()); }); return box;
  }
  function toggle(title, [get, set], { info: more, compact } = {}) {
    const words = typeof title === 'function' ? h('span', { className: 'name' }) : label(title, more), b = h('button', { className: 'toggle' + (compact ? ' compact' : ''), role: 'switch', on: { click: () => set(!get()) } }, words, knobOf(get));
    if (typeof title === 'function') live(() => { words.textContent = title(); }); live(() => b.setAttribute('aria-checked', !!get())); return b;
  }
  function swatch(title, [get, set], { natural, colorful } = {}) {
    const any = h('input', { type: 'color', title: text('edit.anyColour'), ariaLabel: title, on: { input: () => set(any.value.slice(1).toUpperCase()) } }), wheel = h('span', { className: 'wheel' }, any), plain = () => !get() || get() === COLORFUL;
    const dots = COLOURS.map((c) => h('button', { className: 'dot', title: '#' + c, ariaLabel: title + ' #' + c, css: { background: '#' + c }, on: { click: () => set(c) } })), pills = [[natural, ''], [colorful, COLORFUL]].filter(([t]) => t).map(([t, v]) => [h('button', { className: 'pill small', textContent: t, on: { click: () => set(v) } }), v]);
    live(() => { const v = get().toUpperCase(); any.value = '#' + (plain() ? 'ff8f1f' : v.toLowerCase()); wheel.style.setProperty('--c', plain() ? '#fff' : '#' + v); dots.forEach((b, i) => mark(b, COLOURS[i] === v)); for (const [b, w] of pills) mark(b, get() === w); });
    return h('div', { className: 'swatch' }, h('div', { className: 'above' }, label(title), pills.length > 0 && h('span', { className: 'pills' }, pills.map(([b]) => b))), h('div', { className: 'dots' }, wheel, dots));
  }

  // ---------------------------------------------------------------- tiles
  function tile(title, active, choose, paint, { plate, sign: mark2 } = {}) {
    const img = mark2 ? h('span', { className: 'sign' }, mark2) : h('img', { alt: '' }), b = h('button', { className: 'tile', title, ariaLabel: title, on: { click: choose } }, h('span', { className: 'picture' + (plate ? ' plate' : '') }, img), h('span', { className: 'title', textContent: title })); live(() => { mark(b, active()); if (paint) paint(img); }); return b;
  }
  const tiles = (title, all) => h('div', {}, title && h('div', { className: 'label', textContent: title }), h('div', { className: 'tiles' }, all));

  // ---------------------------------------------------------------- how it lives
  const free = () => settings.shown && settings.manner !== 'follow';
  /** All over the screen, or only along the edge of the taskbar: two small signs, the words are in their tooltips. */
  const floors = () => h('div', { className: 'floors' }, [['all', false], ['bar', true]].map(([n, shelf]) => { const name = text('floor.' + n), b = h('button', { title: name + '\n' + text('floor.' + n + '.note'), ariaLabel: name, on: { click: () => S.change({ shelf }) } }, h('i', { className: n })); live(() => mark(b, !!settings.shelf === shelf)); return b; }));
  const manners = () => { const where = floors(); live(() => { where.hidden = settings.manner === 'follow'; }); return h('div', { className: 'manners' }, ['follow', 'near', 'roam'].map((m) => { const b = h('button', { title: text('manner.' + m + '.note'), on: { click: () => S.change({ manner: m }) } }, sign(m, 18), h('span', { textContent: text('manner.' + m) })); live(() => mark(b, settings.manner === m)); return b; }), where); };
  const through = () => toggle(text('through.title'), [() => settings.through, (v) => S.change({ through: v })], { info: 'through.note' });
  /** On the tile of an animal, while the chosen one goes its own way: let this one out as well, or send it home. */
  function badge(id) {
    const b = h('button', { className: 'badge', on: { click: (e) => { e.stopPropagation(); S.invite(id, !S.friends().includes(id)); } } }); let was = null;
    live(() => { const out = S.friends().includes(id); b.hidden = !(free() && id !== settings.animal && (out || S.friends().length < S.COMPANY)); const s = S.named(id); if (s) b.title = b.ariaLabel = fill(out ? 'pack.home' : 'pack.add', { name: s.name || '…' }); if (out !== was) { was = out; b.replaceChildren(sign(out ? 'check' : 'plus', 11, 3.2)); mark(b, out); } }); return b;
  }
  /** Those that are out with the chosen one. A press sends one home. Always as tall as this, whoever is there. */
  function pack() {
    const hint = h('span', { className: 'hint', textContent: text('pack.hint') }), who = h('span', { className: 'who' }), box = h('div', { className: 'pack' }, h('span', { className: 'about' }, label(text('pack.title'), 'pack.note'), hint), who); let shown = '';
    live(() => {
      const all = S.friends(), key = all.join(); hint.hidden = all.length > 0; box.classList.toggle('some', all.length > 0);
      if (key !== shown) { shown = key; who.replaceChildren(...all.map((id) => { const title = fill('pack.home', { name: S.named(id).name || '…' }), b = h('button', { title, ariaLabel: title, on: { click: () => S.invite(id, false) } }, h('img', { alt: '' }), h('span', { className: 'away' }, sign('close', 8, 4))); b.dataset.id = id; return b; })); }
      for (const b of who.children) picture(b.firstChild, 'body', S.named(b.dataset.id));
    }); return box;
  }
  /** Furniture and toys to put on the desktop. In the menu more than two rows run sideways. */
  function furniture(strip) {
    const box = h('div', { className: 'furniture' + (strip ? ' strip' : '') }); let shown = '';
    live(() => {
      const all = S.things(), key = all.join() + S.lang + S.style().species;
      if (key !== shown) {
        shown = key; box.classList.toggle('long', strip && all.length > 8); box.classList.toggle('four', strip && all.length > 6 && all.length <= 8);
        box.replaceChildren(...all.map((k) => { const b = h('button', { title: tr(data.notes[k]), on: { click: () => S.place(k, !settings.furniture.includes(k)) } }, h('img', { alt: '' }), h('span', { textContent: word('menu.' + k) }), h('i', {}, sign('check', 10, 3.4))); b.dataset.kind = k; return b; }));
      }
      for (const b of box.children) { mark(b, settings.furniture.includes(b.dataset.kind)); picture(b.firstChild, 'furniture', S.theme().accent, b.dataset.kind); }
    }); return box;
  }
  /** What everybody who is out is like, one line each. */
  function tempers() {
    const box = h('div', { className: 'tempers' }); let shown = '';
    live(() => {
      const all = S.everybody(), key = all.join() + S.lang;
      if (key !== shown) { shown = key; box.replaceChildren(...all.map((id) => { const pick = h('select', { ariaLabel: S.named(id).name + ', ' + text('temper.title'), on: { change: () => S.setTemper(id, pick.value) } }, data.tempers.map((t) => h('option', { value: t, textContent: text('temper.' + t) })), h('hr'), h('option', { value: '', textContent: text('temper.random') })), row = h('div', {}, h('img', { alt: '' }), h('span', {}, h('b'), h('small')), pick); row.dataset.id = id; return row; })); }
      for (const row of box.children) { const { id } = row.dataset, t = settings.tempers[id], s = S.named(id); picture(row.firstChild, 'body', s); row.querySelector('b').textContent = s.name || '…'; row.querySelector('small').textContent = t ? text('temper.' + t + '.note') : ''; row.lastChild.value = t || ''; }
    }); return box;
  }

  function dressPage() {
    const root = document.documentElement, on = settings.look === 'parts' ? { accent: '#E5B437', page: '#F2E8CB', card: '#FBF6E8', tile: '#F3EACF', soft: '#6E5A2B', ink: '#8A6200', on: '#000' } : { accent: '#C23A54', page: '#F1DAD9', card: '#FAF3EC', tile: '#F3E6E0', soft: '#7B4349', ink: '#C23A54', on: '#fff' };
    for (const [k, v] of Object.entries(on)) root.style.setProperty('--' + k, v); root.lang = S.lang; root.dataset.look = settings.look;
  }
  /** The wheel of an ordinary mouse moves a strip sideways. */
  const across = (e) => { e.addEventListener('wheel', (w) => { if (Math.abs(w.deltaY) > Math.abs(w.deltaX) && !w.shiftKey && e.scrollWidth > e.clientWidth) { e.scrollLeft += w.deltaY; w.preventDefault(); } }, { passive: false }); return e; };
  const global = (key) => [() => settings[key], (v) => S.change({ [key]: v })], sounds = () => [() => settings.sounds, (v) => { S.change({ sounds: v }); if (v) S.play('meow'); }];
  const login = () => [() => !!settings.login, async (v) => { try { S.change({ login: S.invoke ? await S.invoke('login', { on: v }) : v }); } catch (e) { console.error(e); } }];

  return { h, mark, fill, word, car, live, part, sign, icon, picture, ball, info, label, slider, toggle, swatch, tile, tiles, manners, through, badge, pack, furniture, tempers, dressPage, across, global, sounds, login, free, sheet, still, COLORFUL };
};
