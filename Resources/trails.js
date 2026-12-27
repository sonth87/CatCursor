/* What the paws leave behind: fire, lightning, ice, quake, shadow, stars and a ribbon of light.
 *
 * Every power has a silhouette of its own and stands in the world where it was left:
 *   fire       flame tongues that lick upwards, embers and a little smoke
 *   lightning  a forked bolt that jumps to a new shape many times a second, flying ⚡ chips
 *   ice        frost on the ground, crystals that shoot up out of it, snowflakes
 *   quake      the ground cracks open, rocks are thrown up and dust rolls away
 *   shadow     a dark pool with curling tendrils and smoke, and eyes that blink in it
 *   stars      tumbling five-point stars, twinkles and star dust
 *   light      a soft ribbon that tapers off behind, fine threads weaving around it and a few glints
 *
 * One engine for both places it is seen: `step` moves everything and writes a flat list of drawing
 * orders into `buf` (see OP), which the studio plays on its canvas with `paint` and the desktop plays
 * with Core Graphics (PowerTrailOverlayController). x grows to the right, y down.
 */
(function (g) {
  'use strict';
  const { sin, cos, min, max, PI, hypot, floor, atan2, abs } = Math, TAU = PI * 2, SE = 0.52, CAP = 131072, MOST = 260;
  // each order and how many numbers follow it. FILL r g b a · STROKE r g b a w · INK line r g b w, then fill r g b, then a
  const OP = { M: 1, L: 2, C: 3, Z: 4, FILL: 5, STROKE: 6, INK: 7 }, ARGS = [0, 2, 2, 6, 0, 4, 5, 8];
  const clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), hash = (n) => { const s = sin(n * 127.1 + 11.7) * 43758.5453; return s - floor(s); };
  const rgb = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), WHITE = [1, 1, 1], BLACK = [0, 0, 0], blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
  const pop = (t) => { const u = clamp(t, 0, 1) - 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; }; // overshoots a little

  // line, body, middle, light, core, and what glows around it
  const NATURAL = {
    fire: ['9E1B0C', 'F2451A', 'FF8F1F', 'FFD03A', 'FFF8D2', 'FF7A1A'], lightning: ['B85C00', 'FFC21A', 'FFDD3C', 'FFF08A', 'FFFFFF', '58BEFF'],
    ice: ['2F7FC4', '7CC4F2', 'A9DEFB', 'DDF4FF', 'FFFFFF', '9AD8FF'], quake: ['3A2417', '8B6748', 'B08A66', 'D9BC96', 'F1DFC6', 'C7A67E'],
    shadow: ['8A5BFF', '1C1330', '3B2766', '6A48B8', 'F4E4FF', '4A2F8F'], stars: ['B26A00', 'FFCB3D', 'FF8CC6', '7ADCFF', 'FFFFFF', 'FFE08A'],
    light: ['D98A00', 'FFC22E', 'FFE79A', 'FFF6D6', 'FFFFFF', 'FFC933'],
  };
  function palette(power, hex) {
    if (!/^#?[0-9a-f]{6}$/i.test(hex || '')) return NATURAL[power].map(rgb);
    const c = rgb(hex.replace('#', '')), d = (t) => blend(c, BLACK, t), l = (t) => blend(c, WHITE, t);
    if (power === 'shadow') return [l(0.15), d(0.86), d(0.62), d(0.3), l(0.8), d(0.4)];
    if (power === 'quake') return [d(0.75), d(0.35), c, l(0.4), l(0.7), l(0.3)];
    if (power === 'ice') return [d(0.35), l(0.15), l(0.45), l(0.75), WHITE, l(0.4)];
    if (power === 'stars') return [d(0.45), c, l(0.4), d(0.15), WHITE, l(0.4)];
    return [d(0.5), c, l(0.3), l(0.62), l(0.9), c];
  }

  function create() {
    const buf = new Float32Array(CAP), box = [0, 0, 0, 0];
    let n = 0, items = [], nodes = [], last = null, left = 0, t = 0, power = '', S = 1, count = 0, P = null, ink = '', D = 1;

    // ------------------------------------------------------------ orders
    const room = (k) => n + k < CAP - 16, see = (x, y) => { if (x < box[0]) box[0] = x; if (y < box[1]) box[1] = y; if (x > box[2]) box[2] = x; if (y > box[3]) box[3] = y; };
    const put = (...v) => { if (room(v.length)) for (let i = 0; i < v.length; i++) buf[n++] = v[i]; };
    const M = (x, y) => { see(x, y); put(OP.M, x, y); }, L = (x, y) => { see(x, y); put(OP.L, x, y); }, Z = () => put(OP.Z);
    const C = (a, b, c, d, x, y) => { see(a, b); see(c, d); see(x, y); put(OP.C, a, b, c, d, x, y); };
    const E = (x, y, a, b) => { if (a < 0.05 || b < 0.05) return; const p = a * 0.5523, q = b * 0.5523; M(x + a, y); C(x + a, y + q, x + p, y + b, x, y + b); C(x - p, y + b, x - a, y + q, x - a, y); C(x - a, y - q, x - p, y - b, x, y - b); C(x + p, y - b, x + a, y - q, x + a, y); Z(); };
    let op = 1; const fill = (c, a = 1) => put(OP.FILL, c[0], c[1], c[2], a * op), stroke = (c, w, a = 1) => put(OP.STROKE, c[0], c[1], c[2], a * op, w);
    // a line around the outside of the whole shape, however many pieces it is made of
    const inked = (c, line, w, a = 1) => put(OP.INK, line[0], line[1], line[2], w * 2, c[0], c[1], c[2], a * op);
    // every piece runs clockwise, so that pieces of one shape add up and never cut holes in each other
    const poly = (p) => { const m = p.length; let area = 0; for (let i = 0; i < m; i += 2) { const j = (i + 2) % m; area += p[i] * p[j + 1] - p[j] * p[i + 1]; } M(p[0], p[1]); if (area >= 0) for (let i = 2; i < m; i += 2) L(p[i], p[i + 1]); else for (let i = m - 2; i > 0; i -= 2) L(p[i], p[i + 1]); Z(); };
    const of = (k) => items.filter((i) => i.k === k), life = (i) => clamp(1 - i.age / i.life, 0, 1);

    // ------------------------------------------------------------ shapes
    // the tongue of a flame: round at the foot, an S up to the tip
    function flame(x, y, w, h, sway) {
      const X = x + sway, Y = y - h;
      M(X, Y); C(x + w * 0.06 + sway * 0.7, y - h * 0.66, x + w * 0.62, y - h * 0.5, x + w * 0.5, y - h * 0.16);
      C(x + w * 0.42, y + w * 0.2, x - w * 0.42, y + w * 0.2, x - w * 0.5, y - h * 0.16); C(x - w * 0.6, y - h * 0.44, x - w * 0.2 + sway * 0.2, y - h * 0.6, X, Y); Z();
    }
    // a band through points [x, y, half width]
    function band(p) {
      const m = p.length; if (m < 2) return; const A = [], B = [];
      for (let i = 0; i < m; i++) { const a = p[max(0, i - 1)], b = p[min(m - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1, w = p[i][2]; A.push(p[i][0] - dy / l * w, p[i][1] + dx / l * w); B.unshift(p[i][0] + dy / l * w, p[i][1] - dx / l * w); }
      const out = []; for (let i = 0; i < B.length; i += 2) out.push(B[i], B[i + 1]); poly(A.concat(out));
    }
    const ZAP = [0.25, -1, -0.6, 0.14, -0.06, 0.14, -0.28, 1, 0.6, -0.24, 0.08, -0.24, 0.5, -1];
    const turned = (pts, x, y, s, r) => { const c = cos(r) * s, d = sin(r) * s, out = []; for (let i = 0; i < pts.length; i += 2) out.push(x + pts[i] * c - pts[i + 1] * d, y + pts[i] * d + pts[i + 1] * c); return out; };
    const starry = (m, inner) => { const p = []; for (let i = 0; i < m * 2; i++) { const a = -PI / 2 + i * PI / m, r = i % 2 ? inner : 1; p.push(cos(a) * r, sin(a) * r); } return p; }, STAR = starry(5, 0.5), GLINT = starry(4, 0.2);
    const blob = (i, rx, ry, m = 8, rough = 0.28) => { const p = []; for (let k = 0; k < m; k++) { const a = k / m * TAU, r = 1 - rough * hash(i.seed + k * 3.1); p.push(i.x + cos(a) * rx * r, i.y + sin(a) * ry * r); } poly(p); };
    const jag = (x0, y0, x1, y1, w0, w1, wild, seed) => { const d = hypot(x1 - x0, y1 - y0), m = max(3, Math.round(d / (11 * S))), nx = -(y1 - y0) / (d || 1), ny = (x1 - x0) / (d || 1), p = []; for (let i = 0; i <= m; i++) { const u = i / m, end = i === 0 || i === m, o = end ? 0 : (hash(seed * 1.3 + i * 2.9) < 0.75 ? (i % 2 ? 1 : -1) : 0.2) * wild * mix(0.15, 1.15, hash(seed + i * 1.7)), v = end ? u : u + (hash(seed + i * 4.1) - 0.5) * 0.7 / m; p.push([mix(x0, x1, v) + nx * o, mix(y0, y1, v) + ny * o, mix(w0, w1, u)]); } return p; };

    // ------------------------------------------------------------ what each power leaves
    const add = (k, x, y, life, o) => { if (items.length >= MOST * max(1, D)) items.shift(); const i = Object.assign({ k, x, y, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life, s: 1, r: 0, w: 0, seed: rnd(0, 999) }, o); items.push(i); return i; };
    const throwUp = (k, x, y, life, out, up, o) => { const a = rnd(0, TAU), v = rnd(0.35, 1) * out * S; return add(k, x, y, life, Object.assign({ vx: cos(a) * v, vy: sin(a) * v * SE, vz: rnd(0.55, 1) * up * S, z: 4 * S }, o)); };
    // a chance, or a number of things, at the density the user wants
    const often = (p, f) => { for (let q = p * D; q > 0; q--) if (Math.random() < q) f(); }, lots = (k) => max(2, Math.round(k * D));
    // what is left step by step comes closer together or further apart; a line that has to stay whole keeps its nodes and changes what flies around it
    const LINE = { lightning: 1, quake: 1, light: 1 };
    const LEAVE = {
      fire: [8, (x, y, K) => {
        const big = count % 3 === 0; add('flame', x + rnd(-6, 6) * S, y + rnd(-3, 3) * S, K * rnd(0.55, 0.85) * (big ? 1.1 : 0.85), { s: big ? rnd(1, 1.25) : rnd(0.55, 0.85) });
        if (Math.random() < 0.4) throwUp('ember', x, y, rnd(0.45, 0.8), 26, 74); if (count % 6 === 0) add('smoke', x, y, K * rnd(0.8, 1.1), { z: 26 * S, vz: rnd(24, 38) * S, s: rnd(0.7, 1.1) });
      }],
      lightning: [9, (x, y, K) => { nodes.push({ x, y, age: 0, life: 0.42 * K }); often(1 / 3, () => throwUp('zap', x, y, rnd(0.32, 0.55), 62, 120, { s: rnd(0.7, 1.15), r: rnd(-0.5, 0.5), w: rnd(-3, 3) })); }],
      ice: [12, (x, y, K) => {
        add('frost', x, y, K * 1.05, { s: rnd(0.8, 1.15) }); const side = count % 2 ? 1 : -1, px = x + side * rnd(2, 9) * S, py = y + rnd(-4, 4) * S, big = count % 3 === 0;
        add('spike', px, py, K * rnd(0.75, 1), { s: big ? rnd(1, 1.3) : rnd(0.5, 0.8), r: side * rnd(0.05, 0.42) }); if (Math.random() < 0.5) add('spike', px - side * 6 * S, py + 2 * S, K * rnd(0.6, 0.85), { s: rnd(0.35, 0.55), r: -side * rnd(0.2, 0.6) });
        if (Math.random() < 0.36) add('flake', x + rnd(-14, 14) * S, y, rnd(0.8, 1.2), { z: rnd(24, 44) * S, vz: -rnd(14, 26) * S, s: rnd(0.6, 1.1), r: rnd(0, 1), w: rnd(-1.6, 1.6) });
      }],
      quake: [12, (x, y, K) => {
        nodes.push({ x, y, age: 0, life: 0.95 * K, off: (count % 2 ? 1 : -1) * rnd(2.5, 6.5), seed: rnd(0, 999), arm: Math.random() < 0.5 * D ? rnd(12, 25) : 0, side: count % 4 ? 1 : -1 });
        often(0.62, () => throwUp('rock', x, y, K * rnd(0.75, 1), 46, 150, { s: rnd(0.55, 1.25), r: rnd(0, 6), w: rnd(-9, 9) })); often(0.6, () => add('puff', x + rnd(-10, 10) * S, y + rnd(-3, 3) * S, K * rnd(0.5, 0.8), { vx: rnd(-26, 26) * S, vz: rnd(4, 16) * S, s: rnd(0.7, 1.15) }));
      }],
      shadow: [10, (x, y, K) => {
        add('pool', x, y, K * 1.05, { s: rnd(0.85, 1.2) }); if (count % 2 === 0) add('puff', x + rnd(-8, 8) * S, y, K * rnd(0.6, 0.95), { z: 3 * S, vz: rnd(26, 58) * S, s: rnd(0.65, 1.2) });
        if (count % 3 === 0) add('arm', x + rnd(-7, 7) * S, y, K * rnd(0.75, 1), { s: rnd(0.75, 1.25), side: rnd() < 0.5 ? 1 : -1 }); if (count % 9 === 4) add('eyes', x + rnd(-6, 6) * S, y, K * 0.95, { z: rnd(13, 21) * S, s: rnd(0.8, 1.15) });
      }],
      stars: [8, (x, y, K) => {
        for (let i = 0; i < 2; i++) add('dust', x + rnd(-13, 13) * S, y + rnd(-6, 6) * S, K * rnd(0.6, 1.1), { z: rnd(0, 12) * S, vz: rnd(-3, 9) * S, s: rnd(0.5, 1.2), c: floor(rnd(0, 3)) });
        if (Math.random() < 0.6) throwUp('star', x, y, K * rnd(0.6, 0.95), 34, 84, { s: rnd(0.5, 1.2), r: rnd(0, 6), w: rnd(-5, 5), c: floor(rnd(0, 3)) }); if (Math.random() < 0.4) add('glint', x + rnd(-16, 16) * S, y + rnd(-5, 5) * S, rnd(0.35, 0.6), { z: rnd(2, 26) * S, s: rnd(0.7, 1.3) });
      }],
      light: [6, (x, y, K) => {
        nodes.push({ x, y, age: 0, life: 0.8 * K, far: count });
        often(0.16, () => add('glint', x + rnd(-12, 12) * S, y + rnd(-10, 6) * S, K * rnd(0.4, 0.7), { vz: rnd(4, 16) * S, s: rnd(0.35, 0.85) }));
      }],
    };
    // a paw comes down
    const HIT = {
      fire(x, y) { const m = lots(11); for (let i = 0; i < m; i++) { const a = i / m * TAU; add('flame', x + cos(a) * 13 * S, y + sin(a) * 7 * S, rnd(0.34, 0.55), { vx: cos(a) * 46 * S, vy: sin(a) * 24 * S, s: rnd(0.6, 0.95) }); } add('flame', x, y, 0.5, { s: 1.6 }); for (let i = lots(9); i--;) throwUp('ember', x, y, rnd(0.4, 0.7), 80, 130); },
      lightning(x, y) { add('strike', x, y, 0.3, { r: rnd(-26, 26) }); for (let i = 0; i < 5; i++) add('arc', x, y, rnd(0.2, 0.32), { r: i / 5 * TAU + rnd(0, 0.7), s: rnd(24, 40) }); for (let i = lots(6); i--;) throwUp('zap', x, y, rnd(0.35, 0.55), 110, 130, { s: rnd(0.7, 1.1), w: rnd(-4, 4) }); },
      ice(x, y) { add('frost', x, y, 0.8, { s: 2 }); const m = lots(9); for (let i = 0; i < m; i++) { const a = i / m * TAU; add('spike', x + cos(a) * 14 * S, y + sin(a) * 8 * S, rnd(0.5, 0.7), { s: rnd(0.6, 1.05), r: cos(a) * 0.95 }); } for (let i = lots(6); i--;) throwUp('flake', x, y, rnd(0.6, 0.9), 80, 70, { s: rnd(0.6, 1), w: rnd(-3, 3) }); },
      quake(x, y) { add('ring', x, y, 0.42, { s: 1 }); add('ring', x, y, 0.6, { s: 0.7 }); for (let i = 0; i < 6; i++) add('arc', x, y, 0.8, { r: i / 6 * TAU + rnd(0, 0.6), s: rnd(26, 42) }); const m = lots(8); for (let i = 0; i < m; i++) { throwUp('rock', x, y, rnd(0.6, 0.85), 85, 175, { s: rnd(0.5, 1.1), w: rnd(-9, 9) }); const a = i / m * TAU; add('puff', x + cos(a) * 10 * S, y + sin(a) * 5 * S, rnd(0.4, 0.6), { vx: cos(a) * 70 * S, vy: sin(a) * 34 * S, vz: 8 * S, s: rnd(0.7, 1) }); } },
      shadow(x, y) { add('pool', x, y, 0.75, { s: 2 }); const m = lots(7); for (let i = 0; i < m; i++) { const a = i / m * TAU; add('arm', x + cos(a) * 14 * S, y + sin(a) * 7 * S, rnd(0.5, 0.75), { s: rnd(0.7, 1.1), side: cos(a) < 0 ? -1 : 1 }); add('puff', x, y, rnd(0.4, 0.6), { vx: cos(a) * 55 * S, vy: sin(a) * 28 * S, vz: 20 * S, s: rnd(0.7, 1) }); } add('eyes', x, y, 0.7, { z: 17 * S, s: 1.2 }); },
      stars(x, y) { const m = lots(12); for (let i = 0; i < m; i++) { const a = i / m * TAU; add('star', x, y, rnd(0.5, 0.75), { vx: cos(a) * 92 * S, vy: sin(a) * 40 * S, vz: rnd(40, 110) * S, s: rnd(0.5, 1.05), r: rnd(0, 6), w: rnd(-6, 6), c: i % 3 }); } for (let i = lots(7); i--;) add('glint', x + rnd(-24, 24) * S, y + rnd(-8, 8) * S, rnd(0.3, 0.55), { z: rnd(0, 34) * S, s: rnd(0.8, 1.5) }); },
      light(x, y) { add('ring', x, y, 0.4, { s: 1 }); const m = lots(8); for (let i = 0; i < m; i++) { const a = i / m * TAU; add('glint', x, y, rnd(0.35, 0.6), { vx: cos(a) * 80 * S, vy: sin(a) * 40 * S, vz: rnd(10, 50) * S, s: rnd(0.5, 1) }); } },
    };
    const FALL = { ember: 70, zap: 330, rock: 520, star: 170 };

    // ------------------------------------------------------------ drawing, from the ground up
    const DRAW = {
      fire() {
        const F = of('flame').map((i) => { const u = life(i), k = min(1, i.age / 0.07) * Math.pow(u, 0.65), f = 1 + 0.2 * sin(t * 19 + i.seed) + 0.1 * sin(t * 31 + i.seed * 2); return { x: i.x, y: i.y, w: 21 * S * mix(0.62, 1, i.s) * mix(0.35, 1, k) * min(1, k * 2.5), h: 38 * S * i.s * k * f, a: sin(t * 13 + i.seed) * 6 * S * k }; });
        for (const i of of('smoke')) { const u = life(i); E(i.x + sin(t * 3 + i.seed) * 3 * S, i.y - i.z, 6.5 * S * i.s * (1.25 - 0.5 * u) * min(1, u * 3), 5.5 * S * i.s * (1.25 - 0.5 * u) * min(1, u * 3)); } fill([0.3, 0.27, 0.27], 0.26);
        for (const f of F) E(f.x, f.y, f.w * 1.25, f.w * 0.55); fill(P[5], 0.24);
        const layer = (w, h, up) => { for (const f of F) flame(f.x, f.y - f.w * up, f.w * w, f.h * h, f.a * h); };
        layer(1, 1, 0); inked(P[1], P[0], 1.1 * S); layer(0.74, 0.74, 0.02); fill(P[2]); layer(0.5, 0.5, 0.03); fill(P[3]); layer(0.26, 0.27, 0.04); fill(P[4]);
        for (const i of of('ember')) { const r = 2.5 * S * mix(0.4, 1, life(i)), x = i.x + sin(t * 9 + i.seed) * 3 * S; flame(x, i.y - i.z + r, r * 1.7, r * 3, 0); } inked(P[3], P[1], 0.9 * S);
      },
      lightning() {
        const beat = floor(t * 24), m = nodes.length, pts = [], glow = (w, a) => { if (pts.length < 2) return; M(pts[0][0], pts[0][1]); for (const p of pts) L(p[0], p[1]); stroke(P[5], w * S, a); };
        for (let i = 0; i < m; i++) { const q = nodes[i], a = nodes[max(0, i - 1)], b = nodes[min(m - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, l = hypot(dx, dy) || 1, u = life(q), o = (i === m - 1 ? 0 : (hash(beat * 1.7 + i * 4.3) < 0.76 ? (i % 2 ? 1 : -1) : i % 2 ? -0.5 : 0.5) * mix(1.5, 13, hash(beat * 7.3 + i * 1.9))) * S; pts.push([q.x - dy / l * o, q.y + dx / l * o - 4 * S, 3.5 * S * Math.pow(u, 0.7) * mix(0.75, 1.15, hash(beat + i)), dx / l, dy / l, u]); }
        glow(17, 0.16); glow(9, 0.26);
        const forks = []; for (let i = 1; i < m - 1; i++) if (hash(beat * 3.1 + i * 5.7) < min(0.9, 0.5 * Math.sqrt(D))) { const p = pts[i], a = atan2(p[4], p[3]) + (i % 2 ? 1 : -1) * mix(0.7, 1.5, hash(beat + i * 2.2)), d = mix(18, 44, hash(beat * 1.3 + i)) * S * Math.sqrt(p[5]); if (d > 5 * S) forks.push(jag(p[0], p[1], p[0] + cos(a) * d, p[1] + sin(a) * d * 0.8, p[2] * 0.62, 0.2, 4 * S, beat + i)); }
        for (const i of of('strike')) { const u = life(i), top = jag(i.x + i.r * S, i.y - 150 * S, i.x, i.y, 2.4 * S, 6 * S * u, 13 * S, beat * 2.7 + i.seed); forks.push(top); const q = top[floor(top.length * 0.5)]; forks.push(jag(q[0], q[1], q[0] - i.r * 1.6 * S, q[1] + 46 * S, 2.6 * S * u, 0.2, 8 * S, beat + i.seed)); }
        for (const i of of('arc')) { const u = life(i); forks.push(jag(i.x, i.y, i.x + cos(i.r) * i.s * S, i.y + sin(i.r) * i.s * S * SE, 2.6 * S * u, 0.2, 5 * S, beat + i.seed)); }
        for (const i of of('strike')) { const u = life(i); E(i.x, i.y, 30 * S * (1.3 - u), 15 * S * (1.3 - u)); fill(P[5], 0.4 * u); poly(turned(GLINT, i.x, i.y, 21 * S * u, t * 3)); inked(P[4], P[2], 1.4 * S); }
        const all = (k) => { band(pts.map((p) => [p[0], p[1], p[2] * k])); for (const f of forks) band(f.map((p) => [p[0], p[1], p[2] * k])); }; all(1); inked(P[2], P[0], 1.1 * S); all(0.42); fill(P[4]);
        for (const i of of('zap')) poly(turned(ZAP, i.x, i.y - i.z, 8 * S * i.s * pop(i.age / 0.1) * min(1, life(i) * 3), i.r)); inked(P[2], P[0], 1 * S);
      },
      ice() {
        const F = of('frost'), ease = (i) => pop(i.age / 0.16) * min(1, life(i) * 2.6); for (const i of F) blob(i, 17 * S * i.s * ease(i), 8 * S * i.s * ease(i)); inked(P[3], P[1], 1 * S, 0.8); for (const i of F) blob(i, 10 * S * i.s * ease(i), 4.2 * S * i.s * ease(i), 6); fill(P[4], 0.75);
        for (const i of of('spike').sort((a, b) => a.y - b.y)) {
          const k = pop(i.age / 0.15) * ss(0, 0.28, life(i)), h = 33 * S * i.s * k, w = 5.6 * S * mix(0.6, 1, i.s) * min(1, k), c = cos(i.r), s = sin(i.r), at = (a, b) => [i.x + a * c + b * s, i.y + a * s * 0.4 - b * c]; if (h < 1) continue;
          const A = at(-w * 0.7, 0), B = at(-w, h * 0.5), T = at(-w * 0.1, h), D = at(w, h * 0.42), F = at(w * 0.7, 0), G = at(w * 0.2, h * 0.36), H = at(w * 0.1, -1);
          poly([...A, ...B, ...T, ...D, ...F]); inked(P[2], P[0], 1 * S); poly([...G, ...T, ...D, ...F, ...H]); fill(P[1]); poly([...at(-w * 0.62, h * 0.12), ...at(-w * 0.72, h * 0.5), ...at(-w * 0.22, h * 0.84), ...at(-w * 0.3, h * 0.42)]); fill(P[4], 0.9);
        }
        for (const [c, w] of [[P[0], 3], [P[4], 1.35]]) { for (const i of of('flake')) { const r = 6.4 * S * i.s * min(1, life(i) * 3) * min(1, i.age / 0.12), x = i.x + sin(t * 2.4 + i.seed) * 5 * S, y = i.y - i.z; for (let k = 0; k < 6; k++) { const a = i.r + k * TAU / 6, X = x + cos(a) * r, Y = y + sin(a) * r, mx = x + cos(a) * r * 0.55, my = y + sin(a) * r * 0.55; if (k < 3) { M(2 * x - X, 2 * y - Y); L(X, Y); } M(mx + cos(a - 0.7) * r * 0.4, my + sin(a - 0.7) * r * 0.4); L(mx, my); L(mx + cos(a + 0.7) * r * 0.4, my + sin(a + 0.7) * r * 0.4); } stroke(c, w * S); } }
      },
      quake() {
        const m = nodes.length, cracks = [], pts = []; for (let i = 0; i < m; i++) { const q = nodes[i], a = nodes[max(0, i - 1)], b = nodes[min(m - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, l = hypot(dx, dy) || 1, k = ss(0, 0.1, q.age + 0.04) * ss(0, 0.4, life(q)), x = q.x - dy / l * q.off * S, y = q.y + dx / l * q.off * S * 0.8; pts.push([x, y, 4.4 * S * k * mix(0.7, 1.3, hash(q.seed))]); if (q.arm && i < m - 1 && i) { const r = atan2(dy, dx) + q.side * mix(0.7, 1.3, hash(q.seed + 1)), d = q.arm * S * min(1, k * 1.2); cracks.push(jag(x, y, x + cos(r) * d, y + sin(r) * d * 0.62, 2.7 * S * k, 0.2, 3.4 * S, q.seed)); } }
        if (m > 1) cracks.push(pts); for (const i of of('arc')) { const k = min(1, i.age / 0.1) * ss(0, 0.4, life(i)), d = i.s * S * min(1, i.age / 0.12); if (d > 2) cracks.push(jag(i.x, i.y, i.x + cos(i.r) * d, i.y + sin(i.r) * d * 0.6, 4 * S * k, 0.2, 4.5 * S, i.seed)); }
        for (const i of of('ring')) { const u = life(i), r = 62 * S * i.s * (1 - u * u); E(i.x, i.y, r, r * SE); stroke(P[2], 5.5 * S * u, 0.8 * u); }
        const all = (k, dy) => { for (const f of cracks) band(f.map((p) => [p[0], p[1] + dy, p[2] * k])); }; all(1.25, 0.9 * S); inked(P[3], P[1], 0.9 * S); all(0.86, -0.3 * S); fill(P[0]);
        for (const i of of('puff')) { const u = life(i), r = 9.5 * S * i.s * mix(1.15, 0.5, u) * min(1, u * 2.2); E(i.x, i.y - i.z - r * 0.4, r, r * 0.8); E(i.x + r * 0.8, i.y - i.z, r * 0.62, r * 0.52); E(i.x - r * 0.8, i.y - i.z, r * 0.55, r * 0.48); } fill(P[3], 0.62);
        for (const i of of('rock')) if (i.z > 1) { E(i.x, i.y, 4 * S * i.s, 2 * S * i.s); } fill(BLACK, 0.16);
        for (const i of of('rock').sort((a, b) => a.y - b.y)) { const r = 6.2 * S * i.s * min(1, life(i) * 4), p = []; if (r < 0.4) continue; for (let k = 0; k < 6; k++) { const a = i.r + k * TAU / 6, d = r * mix(0.72, 1.08, hash(i.seed + k)); p.push(i.x + cos(a) * d, i.y - i.z - r * 0.5 + sin(a) * d * 0.9); } poly(p); inked(P[1], P[0], 0.95 * S); poly(p.map((v, k) => (k % 2 ? mix(i.y - i.z - r * 0.78, v, 0.55) : mix(i.x - r * 0.16, v, 0.55)))); fill(P[3]); }
      },
      shadow() {
        for (const i of of('pool')) { const k = pop(i.age / 0.2) * min(1, life(i) * 2.2); E(i.x + sin(t * 4 + i.seed) * 2 * S, i.y, (15 + 2.4 * sin(t * 6 + i.seed)) * S * i.s * k, 5.8 * S * i.s * k); }
        for (const i of of('arm')) { const k = ss(0, 0.22, i.age) * ss(0, 0.35, life(i)), d = 58 * S * i.s * k / 15, p = []; if (k < 0.05) continue; let X = i.x, Y = i.y + 2 * S; for (let v = 0; v <= 15; v++) { const u = v / 15, a = -PI / 2 + i.side * (0.35 * sin(u * 4 - t * 5 + i.seed) + (0.6 + 3.9 * k) * Math.pow(u, 2.2)); p.push([X, Y, (5.6 * Math.pow(1 - u, 0.85) + 0.7) * S * mix(0.6, 1, k) * mix(0.8, 1, i.s)]); X += cos(a) * d; Y += sin(a) * d; } band(p); }
        for (const i of of('puff')) { const u = life(i), r = 9 * S * i.s * mix(0.95, 0.8, u) * min(1, u * 1.9) * min(1, i.age / 0.1), x = i.x + sin(t * 3 + i.seed) * 4 * S; E(x, i.y - i.z, r, r * 0.92); E(x + r * 0.75, i.y - i.z + r * 0.35, r * 0.6, r * 0.55); } inked(P[1], P[0], 1.05 * S);
        for (const i of of('puff')) { const u = life(i), r = 9 * S * i.s * min(1, u * 1.9) * min(1, i.age / 0.1), x = i.x + sin(t * 3 + i.seed) * 4 * S; E(x - r * 0.18, i.y - i.z - r * 0.2, r * 0.56, r * 0.5); } for (const i of of('pool')) { const k = min(1, life(i) * 2.2); E(i.x, i.y - 1 * S, 8 * S * i.s * k, 1.9 * S * i.s * k); } fill(P[2], 0.85);
        for (const i of of('eyes')) { const k = ss(0.05, 0.22, i.age) * ss(0, 0.2, life(i)), shut = (t * 1.3 + i.seed) % 1.1 < 0.1 ? 0.12 : 1, x = i.x, y = i.y - i.z; for (const s of [-1, 1]) { const X = x + s * 5 * S * i.s, w = 3.5 * S * i.s * k, h = 3 * S * i.s * k * shut; M(X - w, y - s * h * 0.45); C(X - w * 0.3, y - h * 1.2, X + w * 0.5, y - h * 1.1, X + w, y + s * h * 0.45); C(X + w * 0.4, y + h, X - w * 0.5, y + h, X - w, y - s * h * 0.45); Z(); } } inked(P[4], P[3], 1.3 * S);
      },
      stars() {
        const hue = [P[1], P[2], P[3]], line = ink ? hue.map(() => P[0]) : [P[0], rgb('B8407F'), rgb('2B7FB8')];
        for (const i of of('dust')) E(i.x, i.y - i.z, 11 * S * life(i), 5.5 * S * life(i)); fill(P[5], 0.17);
        for (let c = 0; c < 3; c++) { for (const i of of('dust')) if (i.c === c) { const r = 1.7 * S * i.s * min(1, life(i) * 2) * (1 + 0.35 * sin(t * 14 + i.seed)); E(i.x, i.y - i.z, r, r); } inked(hue[c], line[c], 0.55 * S); }
        for (const i of of('star').sort((a, b) => a.y - b.y)) { const s = 8.2 * S * i.s * pop(i.age / 0.14) * min(1, life(i) * 2.6), y = i.y - i.z; if (s < 0.5) continue; poly(turned(STAR, i.x, y, s, i.r)); inked(hue[i.c], line[i.c], 1 * S); poly(turned(STAR, i.x - s * 0.08, y - s * 0.1, s * 0.5, i.r)); fill(P[4], 0.6); }
        for (const i of of('glint')) { const s = 9 * S * i.s * sin(PI * clamp(i.age / i.life, 0, 1)); poly(turned(GLINT, i.x, i.y - i.z, s, 0)); } inked(P[4], P[1], 0.9 * S);
      },
      light() {
        let pts = nodes.map((q) => [q.x, q.y, life(q), q.far]); if (last && pts.length) pts.push([last[0], last[1], pts[pts.length - 1][2], count + 1]);
        // a quick turn is seen in few frames: its corners are cut twice, so that light never bends like wire
        for (let r = 0; r < 2 && pts.length > 2; r++) { const q = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; if (hypot(b[0] - a[0], b[1] - a[1]) < 7 * S) q.push(a.map((v, k) => (v + b[k]) / 2)); else q.push(a.map((v, k) => mix(v, b[k], 0.25)), a.map((v, k) => mix(v, b[k], 0.75))); } q.push(pts[pts.length - 1]); pts = q; }
        const m = pts.length;
        if (m > 2) {
          // `rounds` thin coats, each beginning a little nearer to the paws: the ribbon fades out behind without a seam
          const coat = (half, c, a, rounds) => { for (let r = 0; r < rounds; r++) {
            const from = floor(r / rounds * (m - 2) * 0.8), p = []; for (let i = from; i < m; i++) p.push([pts[i][0], pts[i][1], half * S * Math.pow(i / (m - 1), 0.76) * pts[i][2] * ss(0, 0.3, (i - from) / (m - 1 - from))]);
            band(p); const h = p[p.length - 1]; E(h[0], h[1], h[2], h[2]); fill(c, 1 - Math.pow(1 - a, 1 / rounds));
          } };
          coat(15.5, P[5], 0.5, 6); coat(8.6, P[2], 0.75, 5); coat(3.4, P[4], 0.9, 4);
          const threads = Math.round(1.6 * D); for (let k = 0; k < threads; k++) {
            const p = pts.map((q, i) => { const a = pts[max(0, i - 1)], b = pts[min(m - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1, u = i / (m - 1), o = sin(q[3] * (0.3 + 0.05 * k) + k * 2.4) * (15 + 3 * k) * S * Math.pow(u, 0.5) * ss(0, 0.2, 1 - u + 0.04) * q[2]; return [q[0] - dy / l * o, q[1] + dx / l * o, 1.15 * S * u * q[2] + 0.05]; });
            band(p); fill(k % 2 ? P[1] : P[3], 0.8);
          }
        }
        for (const i of of('ring')) { const u = life(i), r = 40 * S * (1 - u * u); E(i.x, i.y, r, r * SE); stroke(P[5], 9 * S * u, 0.35 * u); E(i.x, i.y, r, r * SE); stroke(P[3], 2.6 * S * u, 0.95 * u); }
        for (const i of of('glint')) { const s = 7.5 * S * i.s * sin(PI * clamp(i.age / i.life, 0, 1)); poly(turned(GLINT, i.x, i.y - i.z, s, 0)); } inked(P[4], P[1], 0.8 * S);
      },
    };

    /* x, y the hind paws; dt seconds; o: power, color ('' = its own colours), size, width, length, opacity,
       density (1 as drawn, below fewer pieces, above more);
       hit: [x, y] a paw that comes down; vx, vy: how fast the ground runs away under it (the studio's treadmill) */
    function step(x, y, dt, o, hit, vx = 0, vy = 0) {
      n = 0; box[0] = box[1] = 1e9; box[2] = box[3] = -1e9; if (!LEAVE[o.power]) { clear(); return 0; }
      if (power !== o.power) { clear(); power = o.power; ink = null; } if (ink !== (o.color || '')) { ink = o.color || ''; P = palette(power, ink); }
      dt = clamp(dt, 0.001, 0.05); t += dt; const scale = o.size, K = o.length; S = scale * o.width; op = o.opacity; D = clamp(o.density || 1, 0.2, 3);
      const mx = vx * dt, my = vy * dt; for (const q of nodes) { q.x += mx; q.y += my; q.age += dt; } nodes = nodes.filter((q) => q.age < q.life);
      for (const i of items) {
        i.age += dt; i.x += i.vx * dt + mx; i.y += i.vy * dt + my; i.z += i.vz * dt; i.r += i.w * dt; if (FALL[i.k]) i.vz -= FALL[i.k] * S * dt; else if (i.k === 'puff' || i.k === 'flame') { const d = Math.exp(-dt * 4); i.vx *= d; i.vy *= d; }
        if (i.z < 0 && i.k !== 'flame') { i.z = 0; if (i.k === 'rock' || i.k === 'star') { i.vz = i.vz < -60 * S ? -i.vz * 0.34 : 0; i.vx *= 0.45; i.vy *= 0.45; i.w *= 0.3; } else i.vz = 0; }
      }
      items = items.filter((i) => i.age < i.life);
      if (last) {
        const X = last[0] + mx, Y = last[1] + my, dx = x - X, dy = y - Y, d = hypot(dx, dy);
        if (d > 260) { nodes = []; left = 0; } else if (d / dt > 55 * scale) { // walking, not only breathing
          const [every, leave] = LEAVE[power], thick = LINE[power] ? 1 : D, gap = max(every * scale / thick, d / (3 * max(1, thick))); let at = gap - left; for (; at <= d; at += gap) { count++; leave(X + dx * at / d, Y + dy * at / d, K); } left = clamp(gap - (at - d), 0, gap);
        }
      }
      last = [x, y]; if (hit) HIT[power](hit[0], hit[1]);
      if (nodes.length + items.length) DRAW[power](); return n;
    }
    function clear() { items = []; nodes = []; last = null; left = 0; n = 0; }
    return { step, clear, buf, box, paint(c) { play(c, buf, n); }, get size() { return n; } };
  }

  // plays the orders on a canvas
  function play(c, b, n) {
    const css = (i, a) => 'rgba(' + Math.round(b[i] * 255) + ',' + Math.round(b[i + 1] * 255) + ',' + Math.round(b[i + 2] * 255) + ',' + a + ')';
    c.save(); c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath();
    for (let i = 0; i < n;) {
      const o = b[i++];
      if (o === 1) c.moveTo(b[i], b[i + 1]); else if (o === 2) c.lineTo(b[i], b[i + 1]); else if (o === 3) c.bezierCurveTo(b[i], b[i + 1], b[i + 2], b[i + 3], b[i + 4], b[i + 5]);
      else if (o === 4) c.closePath();
      else if (o === 5) { c.fillStyle = css(i, b[i + 3]); c.fill(); c.beginPath(); } else if (o === 6) { c.strokeStyle = css(i, b[i + 3]); c.lineWidth = b[i + 4]; c.stroke(); c.beginPath(); }
      else if (o === 7) { c.strokeStyle = css(i, b[i + 7]); c.lineWidth = b[i + 3]; c.stroke(); c.fillStyle = css(i + 4, b[i + 7]); c.fill(); c.beginPath(); }
      i += ARGS[o];
    }
    c.restore();
  }

  g.CatTrails = { create, OP, ARGS, powers: Object.keys(NATURAL) };
  if (typeof module !== 'undefined') module.exports = g.CatTrails;
})(typeof globalThis !== 'undefined' ? globalThis : window);
