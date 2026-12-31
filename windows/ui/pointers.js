/* The sets of pointers from Fletch, and the simple shapes: PointerPacks.swift and PointerRecolor.swift of the Mac app.
 * Windows is given real pointers, made here as the files it knows: .cur, or .ani for those that move. */
globalThis.CatPointers = (function () {
  'use strict';
  const { max, min, round, hypot, PI, cos, sin, atan2, abs, pow, cbrt } = Math;
  let packs = [], words = {};
  async function open() { [packs, words] = await Promise.all(['pointers/index.json', 'data/pointers.json'].map(async (f) => (await fetch(f)).json())); api.packs = packs; api.words = words; }
  const pack = (id) => (id ? packs.find((p) => p.id === id) : undefined);

  async function inflate(name) {
    const r = await fetch('pointers/' + name + '.deflate'); if (!r.ok) throw new Error('no pointers ' + name);
    return JSON.parse(await new Response(r.body.pipeThrough(new DecompressionStream('deflate-raw'))).text());
  }
  // The pack in use and the last ones looked at. The two pointers that turn are opened when they are first needed
  const files = new Map();
  function file(name) { if (!files.has(name)) { if (files.size > 5) files.delete(files.keys().next().value); files.set(name, inflate(name)); files.get(name).catch(() => files.delete(name)); } return files.get(name); }
  async function cursor(id, role) {
    const body = await file(id); let found;
    if (role === 'busy' || role === 'wait') found = (await file(id + '-wait').catch(() => ({})))[role];
    return { shadow: body.shadow, ...(found || body.cursors[role] || body.cursors.arrow) };
  }

  // ---------------------------------------------------------------- another colour, from https://github.com/dttdrv/fletch, MIT: see THIRD_PARTY_NOTICES.md
  // A colour as people see it (OKLCH), so that a step in lightness looks the same in yellow and in blue
  function tone(hex) {
    const n = parseInt(hex.slice(1), 16), [r, g, b] = [16, 8, 0].map((s) => { const p = (n >> s & 255) / 255; return p <= 0.04045 ? p / 12.92 : pow((p + 0.055) / 1.055, 2.4); });
    const l = cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, c = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: hypot(a, c), h: (atan2(c, a) * 180 / PI + 360) % 360 };
  }
  function hexOf({ l: L, c: C, h: H }) { // less colourful where a screen has no such colour
    for (let c = C; ; c *= 0.95) {
      const a = c * cos(H * PI / 180), b = c * sin(H * PI / 180), l = pow(L + 0.3963377774 * a + 0.2158037573 * b, 3), m = pow(L - 0.1055613458 * a - 0.0638541728 * b, 3), s = pow(L - 0.0894841775 * a - 1.291485548 * b, 3);
      const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
      if (c < 0.002 || rgb.every((v) => v > -0.001 && v < 1.001)) return '#' + rgb.map((v) => { v = min(max(v, 0), 1); v = v <= 0.0031308 ? v * 12.92 : 1.055 * pow(v, 1 / 2.4) - 0.055; return round(v * 255).toString(16).padStart(2, '0').toUpperCase(); }).join('');
    }
  }
  const gray = (t) => t.c < 0.03, COLOUR = /#[0-9a-fA-F]{6}(?![0-9A-Za-z_])/g;
  function recolor(svg, from, to) {
    if (!from || !to) return svg; const base = tone(from), chosen = tone(to), flipsDark = chosen.l < 0.35 && base.l >= 0.35;
    // yellow is close to white too. It takes a dark edge from a plain pack, but patterns in a coloured one turn muddy
    const flipsLight = hypot(1 - chosen.l, chosen.c) < (gray(base) ? 0.24 : 0.18) && base.l <= 0.82;
    const shade = (t) => { const room = 1 - chosen.l, darker = 1 - t.l / base.l, lighter = t.l - base.l; return { l: lighter > 0 ? chosen.l + min(room * lighter / (1 - base.l), lighter * 1.5) : flipsDark ? chosen.l + room * min(darker * 1.25, 1) : chosen.l * (1 - darker), c: chosen.c * min(t.c / base.c, 1.2), h: chosen.h }; };
    const painted = (hex) => { // null for a colour that is not the pack's
      if (hex.toUpperCase() === from.toUpperCase()) return to.toUpperCase(); const t = tone(hex), d = abs(t.h - base.h);
      if (gray(base)) return gray(t) && abs(t.l - base.l) < 0.04 ? to.toUpperCase() : null; return t.c > 0.012 && min(d, 360 - d) < 30 ? hexOf(shade(t)) : null;
    };
    const edge = (hex) => { const t = tone(hex); return t.c >= 0.06 ? hex : flipsLight && t.l > 0.88 ? '#17171B' : flipsDark && t.l < 0.4 ? '#FFFFFF' : hex; };
    const known = new Map(), of = (hex) => { if (!known.has(hex)) known.set(hex, [painted(hex), edge(hex)]); return known.get(hex); };
    // a rain cloud that only shares its outline with the pack stays a white cloud
    const hasBody = (svg.match(COLOUR) || []).some((hex) => of(hex)[0] && abs(tone(hex).l - base.l) < 0.2);
    return svg.replace(COLOUR, (hex, at) => of(hex)[0] || (hasBody && svg.slice(at - 12, at) !== 'stop-color="' ? of(hex)[1] : hex)); // white in a gradient is a gleam and not an edge
  }

  // ---------------------------------------------------------------- drawings
  const picture = (url) => new Promise((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => fail(new Error('a pointer cannot be drawn')); i.src = url; });
  /** density: pixels per point; frame: only this picture of those that move. -> { frames: [canvas], seconds, width, height in points, hotspot } */
  async function sprite(p, role, { color = '', scale = 1, density = 2, opacity = 1, frame } = {}) {
    const q = await cursor(p.id, role), width = max(1, round(q.size[0] * scale * density)), height = max(1, round(q.size[1] * scale * density)), frames = [];
    for (const f of frame === undefined ? q.frames : q.frames.slice(frame, frame + 1)) {
      const bitmap = f.startsWith('base64:'), code = bitmap ? f.slice(7) : recolor(f, p.color, color && '#' + color), kind = !bitmap ? 'svg+xml' : code.startsWith('/9j') ? 'jpeg' : 'png';
      const image = await picture(bitmap ? 'data:image/' + kind + ';base64,' + code : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(code)), canvas = document.createElement('canvas'), c = canvas.getContext('2d');
      canvas.width = width; canvas.height = height; c.globalAlpha = opacity; c.imageSmoothingQuality = 'high';
      if (q.shadow) { c.shadowColor = `rgba(0,0,0,${q.shadow.opacity})`; c.shadowBlur = q.shadow.blur * scale * density; c.shadowOffsetY = q.shadow.y * scale * density; }
      c.drawImage(image, 0, 0, width, height); frames.push(canvas);
    }
    return { frames, seconds: q.duration, count: q.frames.length, width: width / density, height: height / density, hotspot: [q.hotspot[0] * scale, q.hotspot[1] * scale] };
  }
  function ink(canvas) { // the part that is not clear. The shadow is fainter and does not count
    const { width, height } = canvas, d = canvas.getContext('2d').getImageData(0, 0, width, height).data; let l = width, r = -1, t = height, b = -1;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (d[(y * width + x) * 4 + 3] > 100) { l = min(l, x); r = max(r, x); t = min(t, y); b = max(b, y); }
    return r < l ? null : [l, t, r + 1, b + 1];
  }
  const inks = new Map();
  /** How to show a pointer with its drawn part this long and in the middle: an arrow sits in a corner of its canvas. */
  async function fit(p, role, length) {
    const key = p.id + '/' + role;
    if (!inks.has(key)) { const s = await sprite(p, role), all = s.frames.map(ink).filter(Boolean); if (!all.length) return null; inks.set(key, { box: all.reduce((a, b) => [min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3])]).map((v) => v / 2), s: { width: s.width, height: s.height, hotspot: s.hotspot } }); }
    const { box: [l, t, r, b], s } = inks.get(key), scale = length / max(r - l, b - t, max(s.width, s.height) / 4), x = (l + r) / 2, y = (t + b) / 2;
    return { scale, centre: [(s.width / 2 - x) * scale, (s.height / 2 - y) * scale], tip: [(s.hotspot[0] - x) * scale, (s.hotspot[1] - y) * scale] };
  }

  function shape(c, style, { fill, border, size, opacity = 1 }) { // round the origin
    if (style === 'none') return; const s = max(6, min(32, size)); c.save(); c.globalAlpha *= max(0.05, min(1, opacity)); c.shadowColor = 'rgba(0,0,0,0.3)'; c.shadowBlur = 2.2;
    const circle = (r) => { c.beginPath(); c.arc(0, 0, r, 0, 2 * PI); };
    if (style === 'dot') { circle(s / 2); c.fillStyle = '#' + fill; c.fill(); c.strokeStyle = '#' + border; c.lineWidth = max(1.4, s * 0.16); c.stroke(); }
    else { circle(s * 0.62); c.strokeStyle = '#' + border; c.lineWidth = max(2.2, s * 0.28) + 2; c.stroke(); c.strokeStyle = '#' + fill; c.lineWidth = max(1.2, s * 0.15); c.stroke(); circle(max(1.3, s * 0.12)); c.fillStyle = '#' + fill; c.fill(); }
    c.restore();
  }
  function shapeImage(style, look, side, density = 2) {
    const canvas = document.createElement('canvas'), c = canvas.getContext('2d'); canvas.width = canvas.height = side * density; c.scale(density, density);
    if (style === 'none') { c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 2; c.beginPath(); c.arc(side / 2, side / 2, side * 0.23, 0, 2 * PI); c.moveTo(side * 0.34, side * 0.66); c.lineTo(side * 0.66, side * 0.34); c.stroke(); }
    else { c.translate(side / 2, side / 2); shape(c, style, look); } return canvas;
  }

  // ---------------------------------------------------------------- the files of Windows
  /** One picture as a .cur: { width, height, data: RGBA from the top } with its hotspot, in pixels. */
  function cur({ width: w, height: h, data }, [hx, hy]) {
    const row = Math.ceil(w / 32) * 4, size = 40 + w * h * 4 + row * h, out = new Uint8Array(22 + size), v = new DataView(out.buffer);
    v.setUint16(2, 2, true); v.setUint16(4, 1, true); out[6] = w > 255 ? 0 : w; out[7] = h > 255 ? 0 : h; v.setUint16(10, max(0, min(w - 1, round(hx))), true); v.setUint16(12, max(0, min(h - 1, round(hy))), true); v.setUint32(14, size, true); v.setUint32(18, 22, true);
    v.setUint32(22, 40, true); v.setInt32(26, w, true); v.setInt32(30, 2 * h, true); v.setUint16(34, 1, true); v.setUint16(36, 32, true); v.setUint32(42, w * h * 4 + row * h, true);
    const mask = 62 + w * h * 4;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { // from the bottom, blue first
      const from = (y * w + x) * 4, to = 62 + ((h - 1 - y) * w + x) * 4; out[to] = data[from + 2]; out[to + 1] = data[from + 1]; out[to + 2] = data[from]; out[to + 3] = data[from + 3];
      if (!data[from + 3]) out[mask + (h - 1 - y) * row + (x >> 3)] |= 128 >> (x & 7);
    }
    return out;
  }
  /** Several of them, each shown for so many sixtieths of a second. */
  function ani(frames, jiffies) {
    const parts = [], text = (s) => Uint8Array.from(s, (ch) => ch.charCodeAt(0)), number = (...n) => new Uint8Array(new Uint32Array(n).buffer);
    const chunk = (id, body) => [text(id), number(body.length), body, ...(body.length % 2 ? [new Uint8Array(1)] : [])], join = (list) => { const all = new Uint8Array(list.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of list) { all.set(p, at); at += p.length; } return all; };
    parts.push(text('ACON'), ...chunk('anih', number(36, frames.length, frames.length, 0, 0, 0, 0, max(1, round(jiffies)), 1)), ...chunk('LIST', join([text('fram'), ...frames.flatMap((f) => chunk('icon', f))])));
    return join(chunk('RIFF', join(parts)));
  }
  function base64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); }
  const pixels = (canvas) => canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);

  // What Windows calls them. It has no pointer of its own for the others
  const SYSTEM = { arrow: 32512, text: 32513, wait: 32514, crosshair: 32515, 'resize-nwse': 32642, 'resize-nesw': 32643, 'resize-x': 32644, 'resize-y': 32645, move: 32646, 'not-allowed': 32648, link: 32649, busy: 32650, help: 32651 };
  const LIMIT = 24; // pictures of one that moves: more would only make a large file
  /** All pointers of the settings: [{ id, moving, width, height, file: base64 }], or null while the arrow of Windows stays. */
  async function forWindows(s, density) {
    if (!s.replace) return null; const p = s.pointer === 'none' ? null : pack(s.pack);
    if (!p) { // a simple shape is the same everywhere; none at all is a clear one
      const side = s.pointer === 'none' ? 32 : Math.ceil((s.pointerSize * 1.6 + 8) * density), canvas = document.createElement('canvas'), c = canvas.getContext('2d'); canvas.width = canvas.height = side;
      if (s.pointer !== 'none') { c.translate(side / 2, side / 2); c.scale(density, density); shape(c, s.pointer, { fill: s.pointerColor, border: s.pointerBorder, size: s.pointerSize, opacity: s.pointerOpacity }); }
      const file = base64(cur(pixels(canvas), [side / 2, side / 2])); return Object.values(SYSTEM).map((id) => ({ id, moving: false, width: side, height: side, file }));
    }
    const all = [];
    for (const [role, id] of Object.entries(SYSTEM)) {
      const q = await sprite(p, role, { color: s.packColor, scale: s.packScale, density, opacity: s.pointerOpacity }), step = Math.ceil(q.frames.length / LIMIT), hot = q.hotspot.map((v) => v * density);
      const frames = q.frames.filter((_, i) => i % step === 0).map((f) => cur(pixels(f), hot)), moving = frames.length > 1;
      all.push({ id, moving, width: q.frames[0].width, height: q.frames[0].height, file: base64(moving ? ani(frames, q.seconds * step * 60) : frames[0]) });
      await new Promise((r) => setTimeout(r)); // the animals go on meanwhile
    }
    return all;
  }

  const api = { open, pack, packs, words, sprite, fit, shape, shapeImage, recolor, cur, ani, forWindows, SYSTEM, TILE: 46 };
  return api;
})();
