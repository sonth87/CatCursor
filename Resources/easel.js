// A canvas for the scripts without a browser around them (Sources/CatCursor/Easel): every stroke becomes a few numbers in a list,
// and the app draws the whole list at once. Only what the scripts use is here. In a browser this file is not loaded.
'use strict';
var window = globalThis;
globalThis.quickCanvas = true; // a picture takes 2 to 6 ms here
globalThis.matchMedia = () => ({ matches: app.calm() });
globalThis.performance = Object.create({ now: () => app.now() });
globalThis.addEventListener = () => {};
globalThis.requestAnimationFrame = globalThis.setTimeout = () => 0; // nothing runs here but what the app asks for
globalThis.cancelAnimationFrame = globalThis.clearTimeout = () => {};
globalThis.console = { log() {}, warn() {}, error: (...a) => app.log(a.join(' ')) };
{
  // the numbers of the operations are those of Easel.play
  const SHEET = 0, BEGIN = 1, MOVE = 2, LINE = 3, QUAD = 4, CURVE = 5, CLOSE = 6, RECT = 7, ARC = 8, SAVE = 10, RESTORE = 11, TURN = 12, ALPHA = 20, COLOUR = 21, GRADIENT = 22, FILL = 23, PEN = 24, INK = 25, STROKE = 26, CLIP = 27, DASH = 28, CLEAR = 29, FILLRECT = 30, IMAGE = 31, MIX = 32, SHADOW = 33;
  const MIXES = { 'source-over': 0, 'destination-in': 1, 'destination-out': 2, 'source-atop': 3, lighter: 4, 'destination-over': 5, multiply: 6, 'source-in': 7 }, CAPS = { butt: 0, round: 1, square: 2 }, JOINS = { miter: 0, round: 1, bevel: 2 };
  const list = new Float32Array(1 << 15), colours = new Map(), TAU = Math.PI * 2; let n = 0, sheet = -1, sheets = 0;
  app.list(list);
  const flush = app.flush = () => { if (n) { const k = n; n = 0; sheet = -1; app.play(k); } };
  const put = (id, op, ...a) => { if (n + a.length + 4 > list.length) flush(); if (id !== sheet) { list[n++] = SHEET; list[n++] = sheet = id; } list[n++] = op; for (let i = 0; i < a.length; i++) list[n++] = a[i]; };
  const colour = (s) => {
    let q = colours.get(s); if (q) return q; const t = String(s).trim().toLowerCase();
    if (t[0] === '#') { const h = t.length < 6 ? [...t.slice(1)].map((c) => c + c).join('') : t.slice(1); q = [0, 2, 4, 6].map((i) => (i < h.length ? parseInt(h.slice(i, i + 2), 16) / 255 : 1)); }
    else if (t.startsWith('rgb')) { const m = t.match(/-?[\d.]+(e-?\d+)?/g).map(Number); q = [m[0] / 255, m[1] / 255, m[2] / 255, m.length > 3 ? m[3] : 1]; }
    else if (t === 'white') q = [1, 1, 1, 1]; else if (t === 'black') q = [0, 0, 0, 1]; else if (t === 'transparent' || t === 'none') q = [0, 0, 0, 0];
    if (!q || q.some(Number.isNaN)) { app.log('no such colour: ' + s); q = [0, 0, 0, 1]; }
    if (colours.size > 4000) colours.clear(); colours.set(s, q); return q;
  };
  const arc = (x, y, rx, ry, turn, a, b, back) => { let d = b - a; if (!back) { if (d >= TAU) d = TAU; else { d %= TAU; if (d < 0) d += TAU; } } else if (d <= -TAU) d = -TAU; else { d %= TAU; if (d > 0) d -= TAU; } return [x, y, rx, ry, turn || 0, a, d]; };
  class Gradient { constructor(round, at) { this.head = [round, ...at]; this.stops = []; } addColorStop(t, c) { this.stops.push([t, ...colour(c)]); } }
  const START = { fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', miterLimit: 10, globalAlpha: 1, globalCompositeOperation: 'source-over', shadowBlur: 0, shadowColor: 'transparent', shadowOffsetX: 0, shadowOffsetY: 0, font: '10px sans-serif', textAlign: 'start', textBaseline: 'alphabetic', imageSmoothingEnabled: true };
  class Pen {
    constructor(canvas) { this.canvas = canvas; this.id = canvas.id; this.fresh(); }
    fresh() { this.m = [1, 0, 0, 1, 0, 0]; this.kept = []; this.s = { ...START }; }
    save() { this.kept.push([this.m, { ...this.s }]); put(this.id, SAVE); }
    restore() { const q = this.kept.pop(); if (q) { [this.m, this.s] = q; put(this.id, RESTORE); } }
    transform(a, b, c, d, e, f) { const m = this.m; this.m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]]; put(this.id, TURN, ...this.m); }
    translate(x, y) { this.transform(1, 0, 0, 1, x, y); }
    scale(x, y) { this.transform(x, 0, 0, y, 0, 0); }
    rotate(a) { const c = Math.cos(a), s = Math.sin(a); this.transform(c, s, -s, c, 0, 0); }
    setTransform(a = 1, b = 0, c = 0, d = 1, e = 0, f = 0) { if (typeof a === 'object') ({ a, b, c, d, e, f } = a); this.m = [a, b, c, d, e, f]; put(this.id, TURN, ...this.m); }
    getTransform() { const [a, b, c, d, e, f] = this.m; return { a, b, c, d, e, f }; }
    beginPath() { put(this.id, BEGIN); } moveTo(x, y) { put(this.id, MOVE, x, y); } lineTo(x, y) { put(this.id, LINE, x, y); } closePath() { put(this.id, CLOSE); } rect(x, y, w, h) { put(this.id, RECT, x, y, w, h); }
    quadraticCurveTo(a, b, x, y) { put(this.id, QUAD, a, b, x, y); } bezierCurveTo(a, b, c, d, x, y) { put(this.id, CURVE, a, b, c, d, x, y); }
    arc(x, y, r, a, b, back) { put(this.id, ARC, ...arc(x, y, r, r, 0, a, b, back)); } ellipse(x, y, rx, ry, turn, a, b, back) { put(this.id, ARC, ...arc(x, y, rx, ry, turn, a, b, back)); }
    colour(s, op) { if (s instanceof Gradient) put(this.id, GRADIENT, ...s.head, s.stops.length, ...s.stops.flat()); else put(this.id, op, ...colour(s)); }
    way(p) { if (p instanceof Path2D) { put(this.id, BEGIN); for (const q of p.all) put(this.id, ...q); } }
    fill(p, r) { this.way(p); if (n > list.length - 99) flush(); this.colour(this.s.fillStyle, COLOUR); put(this.id, FILL, (r || p) === 'evenodd' ? 1 : 0); }
    stroke(p) { this.way(p); const s = this.s; put(this.id, PEN, s.lineWidth, CAPS[s.lineCap], JOINS[s.lineJoin], s.miterLimit); this.colour(s.strokeStyle, INK); put(this.id, STROKE, s.strokeStyle instanceof Gradient ? 1 : 0); }
    clip(p, r) { this.way(p); put(this.id, CLIP, (r || p) === 'evenodd' ? 1 : 0); }
    setLineDash(a) { put(this.id, DASH, a.length, ...a); }
    clearRect(x, y, w, h) { put(this.id, CLEAR, x, y, w, h); }
    fillRect(x, y, w, h) { this.colour(this.s.fillStyle, COLOUR); put(this.id, FILLRECT, x, y, w, h); }
    drawImage(c, ...a) { const q = a.length > 4 ? a : [0, 0, c.width, c.height, a[0], a[1], a.length > 2 ? a[2] : c.width, a.length > 2 ? a[3] : c.height]; put(this.id, IMAGE, c.id, ...q); }
    createLinearGradient(a, b, c, d) { return new Gradient(0, [a, b, 0, c, d, 0]); } createRadialGradient(...a) { return new Gradient(1, a); }
    createImageData(w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; }
    putImageData(d, x, y) { flush(); app.write(this.id, d.data, d.width, d.height, x, y); }
    getImageData(x, y, w, h) { flush(); const d = this.createImageData(w, h); app.read(this.id, d.data, w, h, x, y); return d; }
    get size() { return parseFloat(this.s.font.match(/([\d.]+)px/)[1]); }
    measureText(t) { return { width: app.measure(String(t), this.size) }; }
    fillText(t, x, y) { this.colour(this.s.fillStyle, COLOUR); flush(); app.text(this.id, String(t), x, y, this.size, this.s.textAlign, this.s.textBaseline); }
  }
  for (const k in START) Object.defineProperty(Pen.prototype, k, { get() { return this.s[k]; }, set(v) { // what the app keeps by itself goes with the next save and restore there too
    const s = this.s; if (s[k] === v) return; if (k === 'globalAlpha' && !(v >= 0 && v <= 1)) return; s[k] = v;
    if (k === 'globalAlpha') put(this.id, ALPHA, v); else if (k === 'globalCompositeOperation') put(this.id, MIX, MIXES[v] || 0); else if (k.startsWith('shadow')) put(this.id, SHADOW, s.shadowBlur, s.shadowOffsetX, s.shadowOffsetY, ...colour(s.shadowColor));
  } });
  // M, L, H, V, C, S, Q, T, A and Z as in an SVG, small letters count from the last point
  const spell = (p, text) => {
    const COUNT = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 }; let x = 0, y = 0, sx = 0, sy = 0, kx = 0, ky = 0, was = '';
    for (const [, letter, rest] of text.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
      const q = (rest.match(/[-+]?(\d+\.?\d*|\.\d+)/g) || []).map(Number), near = letter.toLowerCase(), size = COUNT[near]; let k = near;
      for (let i = 0; i === 0 || i < q.length; i += size) {
        const v = q.slice(i, i + size), ox = letter === near ? x : 0, oy = letter === near ? y : 0;
        if (k === 'z') { p.closePath(); x = sx; y = sy; was = k; break; }
        if (k === 'h') p.lineTo(x = ox + v[0], y); else if (k === 'v') p.lineTo(x, y = oy + v[0]);
        else if (k === 'a') {
          const ex = ox + v[5], ey = oy + v[6], t = v[2] * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), hx = (x - ex) / 2, hy = (y - ey) / 2, a = c * hx + s * hy, b = c * hy - s * hx; let rx = Math.abs(v[0]), ry = Math.abs(v[1]);
          if (rx && ry && (a || b)) {
            const over = Math.sqrt((a / rx) ** 2 + (b / ry) ** 2); if (over > 1) { rx *= over; ry *= over; }
            const w = (v[3] === v[4] ? -1 : 1) * Math.sqrt(Math.max(0, (rx * ry) ** 2 / ((rx * b) ** 2 + (ry * a) ** 2) - 1)), mx = w * rx * b / ry, my = -w * ry * a / rx;
            p.ellipse(c * mx - s * my + (x + ex) / 2, s * mx + c * my + (y + ey) / 2, rx, ry, t, Math.atan2((b - my) / ry, (a - mx) / rx), Math.atan2((-b - my) / ry, (-a - mx) / rx), !v[4]);
          } else p.lineTo(ex, ey);
          x = ex; y = ey;
        } else {
          const w = v.map((n, j) => n + (j % 2 ? oy : ox)), cubic = /[cs]/.test(was), square = /[qt]/.test(was);
          if (k === 'm') { p.moveTo(...w); [sx, sy] = w; } else if (k === 'l') p.lineTo(...w); else if (k === 'c') { p.bezierCurveTo(...w); [kx, ky] = w.slice(2); } else if (k === 'q') { p.quadraticCurveTo(...w); [kx, ky] = w; }
          else if (k === 's') { p.bezierCurveTo(cubic ? 2 * x - kx : x, cubic ? 2 * y - ky : y, ...w); [kx, ky] = w; } else if (k === 't') { kx = square ? 2 * x - kx : x; ky = square ? 2 * y - ky : y; p.quadraticCurveTo(kx, ky, ...w); }
          [x, y] = w.slice(-2);
        }
        was = k; if (k === 'm') k = 'l';
      }
    }
  };
  globalThis.Path2D = class Path2D { constructor(text) { this.all = []; if (typeof text === 'string') spell(this, text); else if (text) this.all.push(...text.all); } addPath(p) { this.all.push(...p.all); } moveTo(x, y) { this.all.push([MOVE, x, y]); } lineTo(x, y) { this.all.push([LINE, x, y]); } closePath() { this.all.push([CLOSE]); } rect(...a) { this.all.push([RECT, ...a]); } quadraticCurveTo(...a) { this.all.push([QUAD, ...a]); } bezierCurveTo(...a) { this.all.push([CURVE, ...a]); } arc(x, y, r, a, b, c) { this.all.push([ARC, ...arc(x, y, r, r, 0, a, b, c)]); } ellipse(...a) { this.all.push([ARC, ...arc(...a)]); } };
  class Canvas {
    constructor() { this.id = sheets++; this.w = 300; this.h = 150; this.style = {}; this.pen = null; this.resize(); }
    resize() { flush(); app.size(this.id, this.w, this.h); if (this.pen) this.pen.fresh(); }
    get width() { return this.w; } set width(v) { this.w = Math.max(1, Math.floor(v)); this.resize(); } get height() { return this.h; } set height(v) { this.h = Math.max(1, Math.floor(v)); this.resize(); }
    getContext() { return this.pen || (this.pen = new Pen(this)); }
    toDataURL() { flush(); return app.png(this.id); }
  }
  const main = new Canvas(); main.width = main.height = 960; // number 0: the one that is seen
  globalThis.document = { querySelector: () => main, createElement: () => new Canvas() };
}
