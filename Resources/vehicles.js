'use strict';
/* Things on wheels, in the water and in the air: how they are built. drive.js makes them move.
 *
 * pose.veh: t seconds; y, pitch, roll of the body on its springs (pitch: nose up); lean of a whole motorbike; steer; spin of the wheels; speed 0..1;
 *   fly 0..1 off the ground; rotor turns; arm, hood what can be moved; lamp 0..1, left, right the blinkers; l0..l5 how high each thing in
 *   the back has jumped; smoke 0..1; hang 0..1 on the hook; trail: where it has been (see drive.js), or nothing.
 * The sliders: chub size, head wheels, ears springs, tail load, fluff dust, smoke and spray.
 */
(function (g) {
  const Kit = g.CritterKit, { KINDS, V, add, mix, clamp, ss, project, css, blendRgb, tone: shadeOf, lum, rgb, put, over, begin, part, makeCoat, num } = Kit.kit;
  const { sin, cos, abs, min, max, PI, hypot, atan2, pow, floor, round } = Math, TAU = PI * 2, S = Kit.SPECIES, Rig = g.CatRig, place = g.CatWardrobe.place, SE = sin(Rig.ELEVATION), SIDES = [1, -1];
  // the same few shades are asked for at every point of a side: each is worked out once
  const tone = (c, k) => { const l = c.shades || (c.shades = []); for (let i = 0; i < l.length; i += 2) if (l[i] === k) return l[i + 1]; const v = shadeOf(c, k); if (l.length > 80) l.length = 0; l.push(k, v); return v; };
  const frac = (v) => v - floor(v), hash = (n) => frac(sin(n * 127.1 + 11.7) * 43758.5453), WHITE = [255, 255, 255], INK = [38, 36, 42], STEEL = [150, 156, 164], RUBBER = [52, 50, 56], WOOD = [201, 150, 92];
  const rest = () => ({ t: 0, y: 0, pitch: 0, roll: 0, lean: 0, steer: 0, spin: 0, speed: 0, fly: 0, rotor: 0, arm: 0, hood: 0, lamp: 0, left: 0, right: 0, smoke: 0, hang: 0, l0: 0, l1: 0, l2: 0, l3: 0, l4: 0, l5: 0, tale: 0, back: 0, gone: 0, rise: 0, hitX: 0, hitZ: 0, hitH: 0 });

  // ================================================================ solids, and the surface of the sea: of a ship that can sink only what is above it is drawn
  let wet = false;
  const cross0 = (a, b) => { const t = a.y / (a.y - b.y); return V(mix(a.x, b.x, t), 0, mix(a.z, b.z, t)); };
  function cone(p, A, ra, B, rb, shade) { if (wet && (A.y <= 0 || B.y <= 0)) { if (A.y <= 0 && B.y <= 0) return; if (A.y <= 0) A = cross0(A, B); else B = cross0(A, B); } Kit.kit.cone(p, A, ra, B, rb, shade); }
  const ball = (p, C, ...o) => { if (!wet || C.y > 0) Kit.kit.ball(p, C, ...o); };
  function mesh(p, C, faces, local, shade, foot, glow) {
    if (!wet || C.every((v) => v.y >= 0)) return Kit.kit.mesh(p, C, faces, local, shade, foot, glow); if (C.every((v) => v.y <= 0)) return;
    const pts = [], left = [], was = []; faces.forEach((f, i) => { const out = []; f.forEach((c, j) => { const a = C[c], b = C[f[(j + 1) % f.length]]; if (a.y >= 0) out.push(a); if (a.y > 0 !== b.y > 0 && a.y !== 0 && b.y !== 0) out.push(cross0(a, b)); }); if (out.length > 2) { left.push(out.map((v) => pts.push(v) - 1)); was.push(i); } });
    if (left.length) Kit.kit.mesh(p, pts, left, local, (x, y, z, f) => shade(x, y, z, was[f]), null, glow);
  }

  // ================================================================ the frame everything is bolted to
  function frame(pose, style, B) {
    const b = Object.assign(rest(), pose.veh), r0 = pose.root, size = pow(num(style.chub, 1, 0.7, 1.4), 0.75), wheel = num(style.head, 1, 0.75, 1.35), soft = num(style.ears, 1, 0.5, 1.55), lift = B.wheel ? B.wheel * (wheel - 1) : 0;
    const yaw = r0.yaw || 0, r = b.back ? Object.assign({}, r0, { x: r0.x - sin(yaw) * b.back * size, z: r0.z - cos(yaw) * b.back * size }) : r0, G0 = place(V(r.x, r.y + b.fly * (B.fly || 0) * size + (B.whole ? 23 * size * abs(sin(b.pitch)) : 0), r.z), V(cos(yaw), 0, -sin(yaw)), V(0, 1, 0), V(sin(yaw), 0, cos(yaw)), size), tilt = B.whole ? 1 : 0;
    const G = G0.sub(0, 0, 0, 0, (r.pitch || 0) - (tilt ? b.pitch : 0), (r.roll || 0) + b.lean), F = G.sub(0, lift + b.y * soft, 0, 0, tilt ? 0 : -b.pitch * mix(1, soft, 0.5), tilt ? 0 : b.roll * mix(1, soft, 0.6));
    const [hx, hy, hz] = B.roof, head = F.at(hx, hy, hz), C = F.at(0, B.mid || 22, 0), mk = (s, z) => { const f = G0.at(s * B.half, 0, z); return { hip: C, knee: C, paw: f, foot: f, toe: f, dir: G0.Z, _side: s, _front: z > 0, floor: f }; };
    const sk = { root: V(r.x, r.y, r.z), pelvis: F.at(0, B.mid || 22, -B.D * 0.5), chest: F.at(0, B.mid || 22, B.D * 0.5), spine: C, neck: head, head, crown: F.at(hx, hy + 14, hz), headAxes: { x: F.X, y: F.Y, z: F.Z }, legFL: mk(1, B.D * 0.6), legFR: mk(-1, B.D * 0.6), legBL: mk(1, -B.D * 0.75), legBR: mk(-1, -B.D * 0.75), tail: [F.at(0, B.mid || 22, -B.D)], earL: { base: head, tip: head }, earR: { base: head, tip: head }, mouthAt: F.at(0, B.mid || 18, B.D), holdAt: F.at(...(B.hook || [hx, hy + 24, hz])) };
    Object.defineProperty(sk, '_', { value: { F: { dir: (v) => F.dir(v.x, v.y, v.z), kx: 1 }, mid: C, neckCtl: C, back: F.Y, up: 0.5, sl: 20 }, enumerable: false });
    return { sk, b, G, G0, F, size, wheel, lift, load: num(style.tail, 1, 0.35, 1.45), fluff: num(style.fluff, 1, 0.65, 2.6) };
  }

  // ================================================================ paint
  function paintOf(K, style, B) {
    const { fur, alt, third } = K, pat = style.pattern || 'solid', belt = B.belt || 22;
    if (pat === 'breed') return B.livery ? (x, y, z) => { put(fur); B.livery(K, x, y, z); } : () => put(fur);
    if (pat === 'tabby') return (x, y, z) => { put(fur); over(alt, 1 - ss(abs(abs(x) - 4.4), 1.7, 2.3)); if (abs(x) > 9) over(alt, 1 - ss(abs(y - belt), 1.2, 1.8)); };           // racing stripes
    if (pat === 'tuxedo' || pat === 'points') return (x, y, z) => { put(fur); over(alt, 1 - ss(y - (pat === 'points' ? belt + 0.22 * z : belt), -0.4, 0.4)); };                 // two colours
    if (pat === 'spots') return (x, y, z) => { put(fur); const w = (x + y) / 9, u = z / 11 + (floor(w) % 2 ? 0.5 : 0); over(alt, 1 - ss(hypot((frac(u) - 0.5) * 11, (frac(w) - 0.5) * 9), 2.6, 3.2)); };
    if (pat === 'patches') return (x, y, z) => { const n = sin(x * 0.23 + 1) * cos(z * 0.19) + sin(y * 0.26 + z * 0.13 + 0.7); put(fur); over(alt, ss(n, 0.3, 0.42)); over(blendRgb(fur, third, 0.4), 1 - ss(n, -0.72, -0.6)); }; // camouflage
    if (pat === 'random') return (x, y, z) => K.at(x, y + 12, z * 0.8);
    return () => put(fur);
  }

  // ================================================================ solids. Every one is given in the axes of a place F
  function tools(q) {
    const { K } = q, glass = K.glass;
    const inside = (F) => { const { O, X, Y, Z, s } = F, k = 1 / s; return (a, b, c) => { const x = a - O.x, y = b - O.y, z = c - O.z; return [(x * X.x + y * X.y + z * X.z) * k, (x * Y.x + y * Y.y + z * Y.z) * k, (x * Z.x + y * Z.y + z * Z.z) * k]; }; };
    const flat = (c) => (typeof c === 'function' ? c : () => put(c));
    const T = {
      // faces: 0 left, 1 right, 2 top, 3 bottom, 4 front, 5 back. o.top [x, front, back]: how much smaller it is above
      box(p, F, x0, y0, z0, x1, y1, z1, col, o = {}) {
        const [a, f, b] = o.top || [0, 0, 0], C = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0 + a, y1, z0 + b], [x1 - a, y1, z0 + b], [x1 - a, y1, z1 - f], [x0 + a, y1, z1 - f]].map((v) => F.at(...v));
        const w = (x1 - x0) / 2, l = (z1 - z0) / 2, m = (x0 + x1) / 2, n = (z0 + z1) / 2, r = min(w, l) * 0.9;
        mesh(p, C, [[1, 2, 6, 5], [0, 3, 7, 4], [4, 5, 6, 7], [0, 1, 2, 3], [2, 3, 7, 6], [0, 1, 5, 4]], inside(F), flat(col), o.noShadow ? null : l > w ? [F.at(m, y0, z0 + r), F.at(m, y0, z1 - r), r * F.s] : [F.at(x0 + r, y0, n), F.at(x1 - r, y0, n), r * F.s], o.glow);
      },
      // a side view [z, y, half width] pulled out to both sides. faces: 0 left, 1 right, 2 + i from corner i to the next
      prism(p, F, side, hw, col, o = {}) {
        const n = side.length, x = o.x || 0, C = [...side.map(([z, y, w]) => F.at(x + (w == null ? hw : w), y, z)), ...side.map(([z, y, w]) => F.at(x - (w == null ? hw : w), y, z))], faces = [side.map((_, i) => i), side.map((_, i) => n + i)];
        for (let i = 0; i < n; i++) { const j = (i + 1) % n; faces.push([i, j, n + j, n + i]); }
        const z0 = min(...side.map((v) => v[0])), z1 = max(...side.map((v) => v[0])), y0 = min(...side.map((v) => v[1])), r = min(hw, (z1 - z0) / 2) * 0.9;
        mesh(p, C, faces, inside(F), flat(col), o.noShadow ? null : [F.at(x, y0, z0 + r), F.at(x, y0, z1 - r), r * F.s], o.glow);
      },
      // round, from a to b. faces: 0 the end at a, 1 the end at b, then the side
      drum(p, F, a, b, ra, rb, col, o = {}) {
        const A = V(...a), B = V(...b), d = V(B.x - A.x, B.y - A.y, B.z - A.z), l = hypot(d.x, d.y, d.z) || 1, n = V(d.x / l, d.y / l, d.z / l), h = abs(n.x) > 0.9 ? V(0, 1, 0) : V(1, 0, 0), c = (u, v) => V(u.y * v.z - u.z * v.y, u.z * v.x - u.x * v.z, u.x * v.y - u.y * v.x), uu = c(n, h), k = hypot(uu.x, uu.y, uu.z), u = V(uu.x / k, uu.y / k, uu.z / k), v = c(n, u), N = o.n || 14, C = [];
        for (const [m, r] of [[A, ra], [B, rb]]) for (let i = 0; i < N; i++) { const t = i / N * TAU, x = cos(t) * r, y = sin(t) * r; C.push(F.at(m.x + u.x * x + v.x * y, m.y + u.y * x + v.y * y, m.z + u.z * x + v.z * y)); }
        const faces = [C.slice(0, N).map((_, i) => i), C.slice(0, N).map((_, i) => N + i)]; for (let i = 0; i < N; i++) faces.push([i, (i + 1) % N, N + (i + 1) % N, N + i]);
        mesh(p, C, faces, inside(F), flat(col), o.noShadow ? null : [F.at(...a), F.at(...b), min(ra, rb) * F.s * (abs(n.y) > 0.8 ? 1 : 0.8)], o.glow);
      },
      // from the outline below to the outline above, both [x, z]. faces: 0 below, 1 above, then the sides
      hullOf(p, F, low, y0, high, y1, col, o = {}) {
        const n = low.length, lift = (y, z) => (o.rise ? y + o.rise * max(0, z / o.long) ** 2 : y), C = [...low.map(([x, z]) => F.at(x, y0, z)), ...high.map(([x, z]) => F.at(x, lift(y1, z), z))], faces = [low.map((_, i) => i), high.map((_, i) => n + i)];
        for (let i = 0; i < n; i++) { const j = (i + 1) % n; faces.push([i, j, n + j, n + i]); } mesh(p, C, faces, inside(F), flat(col), null);
      },
      rod: (p, F, a, b, r, col, r2) => cone(p, F.at(...a), r * F.s, F.at(...b), (r2 == null ? r : r2) * F.s, flat(col)),
      ball: (p, F, c, r, col, noShadow) => { const [x, y, z] = Array.isArray(r) ? r : [r, r, r]; ball(p, F.at(...c), F.X, F.Y, F.Z, x * F.s, y * F.s, z * F.s, flat(col)); },
      // a window: sky in the glass and a slanted gleam
      glass(x, y, z) { put(glass); over(WHITE, 0.16 + 0.34 * (1 - ss(abs(((x + z) * 0.8 + y + 200) % 17 - 6), 1.6, 2.4))); },
      // a wheel of radius r and width w round (x, y, z)
      wheel(x, z, r, w, o = {}) {
        const { b, G } = q, F = (o.F || G).sub(x, o.y == null ? r : o.y, z, o.steer ? b.steer : 0, 0, 0), p = part({ join: 0.5, rim: [0.8, 3], kin: o.kin }), blur = ss(b.speed, 0.35, 0.8), hub = o.hub || K.hub, n = o.spokes || 5, far = o.rim || 0.62, lugs = o.lugs || 11, s = x < 0 ? -1 : 1;
        T.drum(p, F, [-w / 2, 0, 0], [w / 2, 0, 0], r, r, (lx, ly, lz, f) => {
          const d = hypot(ly, lz) / r, a = atan2(ly, lz) + b.spin * (o.y == null ? 1 : 1);
          if (f > 1) { put(RUBBER); const lug = frac((a + (o.arrow ? abs(lx) / w * 0.5 : 0)) / TAU * lugs); over(tone(RUBBER, o.arrow ? 0.2 : 0.13), (1 - blur) * ss(abs(lug - 0.5), 0.2, 0.28)); over(tone(RUBBER, 0.1), blur * 0.5); return; }
          if (d > far) { put(tone(RUBBER, 0.06)); over(tone(RUBBER, 0.22), 1 - ss(abs(d - far - (1 - far) * 0.5), 0.02, 0.06)); return; }
          put(hub); const spoke = abs(frac(a / TAU * n) - 0.5) * 2; over(tone(hub, -0.62), mix(ss(spoke, 0.42, 0.56), 0.5, blur) * ss(d, far * 0.3, far * 0.38) * (1 - ss(d, far * 0.82, far * 0.9))); over(tone(hub, 0.3), 1 - ss(abs(d - far * 0.93), 0.012, 0.035)); if (o.disc) { over([176, 180, 188], (1 - ss(abs(d - far * 0.52), 0.05, 0.08)) * 0.95); over([96, 98, 106], 1 - ss(abs(d - far * 0.52), 0.005, 0.02)); } over(tone(hub, 0.12), 1 - ss(d, far * 0.2, far * 0.26)); if (d < far * 0.25) for (let i = 0; i < 5; i++) { const e = i / 5 * TAU - b.spin; over(tone(hub, -0.55), 1 - ss(hypot(ly / r - cos(e) * far * 0.14, lz / r - sin(e) * far * 0.14), 0.012, 0.035)); }
        }, { n: 18 });
        return F;
      },
      // a line where two sheets meet; d: how far from it
      seam(d, w = 0.2, col) { if (d > w + 0.45 || d < -w - 0.45) return; over(col || tone(K.fur, -0.45), 0.85 * (1 - ss(abs(d) - w, 0, 0.45))); },
      // a window d inside its frame: rubber first, then glass
      window(x, y, z, d) { if (d < -0.3) return; if (d < 0.7) { over([34, 33, 40], ss(d, -0.3, 0.1)); return; } T.glass(x, y, z); over([34, 33, 40], 0.5 * (1 - ss(d, 0.7, 1.9))); },
      arch(z, x, r, y0, col = DARK) { const side = []; for (let i = 0; i <= 8; i++) { const a = PI * i / 8; side.push([z + cos(a) * r, y0 + 3 + sin(a) * (r - 1.4)]); } side.push([z - r, y0 + 1]); side.unshift([z + r, y0 + 1]); for (const s of SIDES) T.prism(part({ join: 0.8, rim: [0.8, 3], kin: 'body' }), q.F, side, 2.2, (a, b, c, f) => { put(col); if (f > 1) over(WHITE, 0.12); else over(INK, 0.55 * (1 - ss(hypot(c - z, b - y0 - 3), r - 3, r - 2.2))); }, { x: s * x, noShadow: true }); },
      mirror(p, F, s, x, y, z) { T.rod(p, F, [s * (x - 2), y - 1, z], [s * (x + 1), y, z], 0.8, INK); T.box(p, F, s * (x + 2) - 2, y - 1.6, z - 1, s * (x + 2) + 2, y + 2.8, z + 0.8, (a, b, c, f) => { put(INK); if (f === 5) T.glass(a, b, c); }, { noShadow: true }); },
      spare(F, x, y, z, r) { T.drum(part({ join: 0.5, rim: [0.8, 3] }), F, [x, y, z], [x, y, z - 5], r, r, (a, b, c, f) => { const d = hypot(a - x, b - y) / r; put(RUBBER); if (f > 1) over(tone(RUBBER, 0.14), 1 - ss(abs(frac(atan2(a - x, b - y) / TAU * 13) - 0.5), 0.2, 0.28)); else if (d < 0.6) { put(K.hub); over(tone(K.hub, -0.6), 1 - ss(abs(frac(atan2(a - x, b - y) / TAU * 6) - 0.5), 0.12, 0.2) - (1 - ss(d, 0.2, 0.26))); } }, { n: 18 }); },
      jerry(p, F, x, y, z, col) { T.box(p, F, x - 4.6, y, z - 3, x + 4.6, y + 12, z + 3, (a, b, c, f) => { put(col); const u = f < 2 ? c - z : a - x, v = b - y - 5.4; T.seam(abs(u) - abs(v) * 0.7, 0.2, tone(col, -0.35)); }, { top: [0.6, 0.4, 0.4] }); T.rod(p, F, [x - 2.4, y + 13, z], [x + 2, y + 13, z], 0.8, tone(col, -0.3)); },
      // a lamp in a face seen from ahead or behind
      lamp(x, y, z, cx, cy, r, col, on) { if (col === K.lampCol) r *= clamp(num(q.style.eyeSize, 1, 0.6, 1.4), 0.6, 1.4); const d = hypot(x - cx, y - cy); if (d > r + 1.1) return; over(tone(col, -0.35), 1 - ss(d, r + 0.5, r + 1.1)); over(col, 1 - ss(d, r - 0.3, r + 0.3)); over(WHITE, (0.35 + 0.65 * on) * (1 - ss(d, r * 0.35, r * 0.75))); },
      crate(p, F, x, y, z, w, h, l, col) { T.box(p, F, x - w / 2, y, z - l / 2, x + w / 2, y + h, z + l / 2, (a, b, c, f) => { const u = f < 2 ? (c - z) / l : (a - x) / w, v = f === 2 ? (c - z) / l : (b - y) / h - 0.5; put(col); over(tone(col, -0.3), max(ss(max(abs(u), abs(v)), 0.36, 0.4) * 0.55, 1 - ss(abs(abs(u) - abs(v)), 0.05, 0.09)) * 0.8); }); },
      barrel(p, F, x, y, z, r, h, col) { T.drum(p, F, [x, y, z], [x, y + h, z], r, r, (a, b, c, f) => { put(col); if (f > 1) over(tone(col, -0.3), 1 - ss(abs(abs((b - y) / h - 0.5) - 0.18), 0.03, 0.06)); else over(tone(col, -0.22), ss(hypot(a - x, c - z), r * 0.66, r * 0.8)); }, { n: 14 }); },
      sack(p, F, x, y, z, r, col, l = 1.7) { ball(p, F.at(x, y + r * 0.8, z), F.X, F.Y, F.Z, r * l * F.s, r * 0.85 * F.s, r * F.s, (a, b, c) => { put(col); over(tone(col, -0.28), 1 - ss(abs(abs(a) - 0.42), 0.05, 0.1)); }); },
      // thing i of the load, riding on the bed: it jumps by itself and there may be more or fewer of them
      cargo(i, F, x, y, z, draw) { if (q.load < 0.5 + i * 0.13) return; const p = part({ join: 0.4, rim: [0.8, 3] }), h = max(0, q.b['l' + i]); draw(p, F.sub(x, y + h, z, 0.06 * sin(i * 2.1), 0.03 * h * sin(i * 1.7 + 1), 0.035 * h * cos(i * 2.9))); },
    };
    return T;
  }

  const hurry = ({ b }) => (b.trail ? ss(b.speed, 0.08, 0.4) : 0); // on the desktop only: in the studio it is looked at closely
  function build(pose, style, B) {
    const f = frame(pose, style, B), K = makeCoat(style, B); K.glass = rgb(style.pupil, '7FB4CC'); K.lampCol = rgb(style.eye, 'FFE9A8'); K.hub = lum(K.inner) > 0.25 ? K.inner : [196, 198, 204];
    const q = Object.assign({ p: pose, K, B, style }, f); const base = paintOf(K, style, B), low = B.belt - 11; q.paint = (x, y, z) => { base(x, y, z); if (y < 55) { over(INK, 0.17 * (1 - ss(y, low, B.belt + 2))); over(WHITE, 0.16 * (1 - ss(abs(y - B.belt - 5), 0.4, 3.2))); } }; begin(); q.main = part({ join: 0.8, rim: [0.8, 3], kin: 'body' }); q.blur = hurry(q); q.T = tools(q); wet = !!B.wet; try { B.make(q, q.T, K, q.paint, q.b); } finally { wet = false; } return q;
  }
  const dims = (style, B, fn) => { const D = Rig.DIM, old = D.skull; D.skull = [20, 14, 18]; try { return fn(1); } finally { D.skull = old; } };
  KINDS.vehicle = { dims, solve: (pose, style, B) => dims(style, B, () => frame(pose, style, B).sk), build, face() {} };

  // ================================================================ what they stir up
  /* A trail is a list of places it has passed, newest first: { x, z from its middle, a age 0..1, h heading, s speed 0..1, n number, f fade, k skid }.
     Without one (in the studio) the road runs straight back from where it stands. */
  function trailOf(q) {
    const { b, p } = q; if (b.trail) return b.trail; if (b.speed < 0.05) return [];
    const out = [], yaw = p.root.yaw || 0, v = b.speed * 210, step = 0.05; for (let n = floor(b.t / step), i = 0; i < 15; i++) { const age = b.t - (n - i) * step; out.push({ x: -sin(yaw) * v * age, z: -cos(yaw) * v * age, a: age / 0.75, h: yaw, s: b.speed, n: n - i, f: 1, k: 0 }); } return out;
  }
  const blob = (ctx, p, r, ry = r) => { ctx.beginPath(); ctx.ellipse(p.x, p.y, max(0.1, r), max(0.1, ry), 0, 0, TAU); ctx.fill(); };
  const at = (q, e, side, back, up = 0) => project(V(q.sk.root.x + e.x + (side * cos(e.h) - back * sin(e.h)) * q.size, up * q.size, q.sk.root.z + e.z + (-side * sin(e.h) - back * cos(e.h)) * q.size));
  function under(ctx, q) {
    const { b, B, size, fluff } = q, way = trailOf(q), a0 = ctx.globalAlpha; ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
    if (B.on === 'land') {
      ctx.lineWidth = 4 * size; // black rubber where it slid
      for (const s of SIDES) for (let i = 1; i < way.length; i++) { const u = way[i - 1], v = way[i], k = min(u.k, v.k); if (k < 0.08) continue; const A = at(q, u, s * B.half * 0.8, B.D * 0.55), C = at(q, v, s * B.half * 0.8, B.D * 0.55); ctx.globalAlpha = a0 * 0.3 * k * (1 - v.a) * v.f; ctx.strokeStyle = '#2A2628'; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(C.x, C.y); ctx.stroke(); }
      // dust: every puff is a heap of three or four, thrown up behind the wheels, swelling as it settles
      for (let i = way.length - 1; i >= 0; i--) {
        const e = way[i], u = e.a; if (u > 1) continue;
        for (let j = 0; j < 2; j++) {
          const r = hash(e.n * 3.7 + j * 11), r2 = hash(e.n * 5.1 + j * 7), r3 = hash(e.n * 9.7 + j * 3); if (r > e.s * 0.7 + e.k * 0.7 + 0.12) continue;
          const c = at(q, e, (j ? 1 : -1) * B.half * (0.35 + 0.8 * r2) + (r3 - 0.5) * 26 * u, B.D * 0.66 + 16 * r3, 3 + 16 * pow(u, 0.7) * (0.3 + r2)), R = (2.4 + 9 * pow(u, 0.55)) * (0.5 + 0.8 * r3) * size * pow(fluff, 0.7);
          ctx.globalAlpha = a0 * 0.75 * pow(1 - u, 0.9) * min(1, e.s * 2 + e.k) * e.f; ctx.fillStyle = e.k > 0.4 ? '#D2CECC' : r2 > 0.5 ? '#D3B48A' : '#E3CBA6'; ctx.beginPath();
          for (let m = 0; m < 4; m++) { const a = r * 9 + m * 1.7, d = m ? R * 0.62 : 0, w = m ? R * (0.42 + 0.3 * hash(e.n + m * 2.3)) : R * 0.8, X = c.x + cos(a) * d, Y = c.y + sin(a) * d * 0.55 - (m === 1 ? R * 0.3 : 0); ctx.moveTo(X + w, Y); ctx.ellipse(X, Y, w, w * 0.86, 0, 0, TAU); } ctx.fill();
        }
      }
    } else if (B.on === 'water') {
      const o = project(q.sk.root); if (!B.long) { ctx.fillStyle = '#6FC3E8'; for (const k of [1.18, 1]) { ctx.globalAlpha = a0 * 0.22; blob(ctx, o, B.D * 1.02 * k * size, B.D * 0.6 * k * size); }
      for (let i = 0; i < 3; i++) { const u = frac(b.t * 0.45 + i / 3); ctx.globalAlpha = a0 * 0.7 * (1 - u) * ss(u, 0, 0.2) * (1 - 0.7 * b.speed); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(o.x, o.y, B.D * mix(0.62, 1.25, u) * size, B.D * mix(0.34, 0.72, u) * size, 0, 0, TAU); ctx.stroke(); } }
      if (way.length > 2) { // the water parts: two arms that open behind it, white water between them
        // where it spun round its two sides change places: the arms stop there rather than cross
        const spun = (u, v) => 1 - ss(abs(atan2(sin(u.h - v.h), cos(u.h - v.h))), 0.3, 0.6);
        const arm = (s, k, w, col, al) => { for (let i = 1; i < way.length; i++) { const u = way[i - 1], v = way[i], g2 = (e) => at(q, e, s * ((B.long ? 3 : 9) + (6 + 34 * k * pow(e.a, 0.8)) * min(1.2, e.s + 0.25)), mix(-B.D * 0.45, B.D * 0.5, min(1, e.a * 6))), A = g2(u), C = g2(v); ctx.globalAlpha = a0 * al * spun(u, v) * ss(v.a, 0, 0.14) * pow(1 - min(1, v.a), 0.9) * v.f * min(1, v.s * 2.4); ctx.strokeStyle = col; ctx.lineWidth = w * size * mix(1.5, 0.5, v.a) * pow(fluff, 0.5); ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(C.x, C.y); ctx.stroke(); } };
        for (const s of SIDES) { arm(s, 1, 7, '#8FD4F2', 0.55); arm(s, 0.98, 3.4, '#FFFFFF', 0.95); arm(s, 0.5, 2, '#D6F1FC', 0.8); }
        ctx.fillStyle = '#FFFFFF'; for (const e of way) for (let j = 0; j < 3; j++) { const r = hash(e.n * 2.3 + j * 4.1), c = at(q, e, (r - 0.5) * (12 + 20 * e.a), B.D * 0.8 + 5 * j), R = (1.4 + 4.2 * hash(e.n + j)) * (1 - e.a * 0.4) * size * pow(fluff, 0.6); ctx.globalAlpha = a0 * 0.85 * (1 - min(1, e.a)) * e.f * min(1, e.s * 2.4); blob(ctx, c, R, R * 0.6); }
      }
    } else if (B.on === 'air') {
      const h = b.fly * B.fly;
      if (B.wash && b.fly > 0.2) { const o = project(V(q.sk.root.x, 0, q.sk.root.z)); ctx.strokeStyle = '#D8C6A8'; for (let i = 0; i < 4; i++) { const u = frac(b.t * 1.1 + i / 4); ctx.globalAlpha = a0 * 0.6 * (1 - u) * ss(u, 0, 0.2) * b.fly; ctx.lineWidth = 3 * (1 - u) + 0.6; ctx.beginPath(); ctx.ellipse(o.x, o.y, mix(16, 62, u) * size, mix(9, 33, u) * size, 0, 0, TAU); ctx.stroke(); } }
      for (const s of B.wash ? [] : SIDES) for (let i = 1; i < way.length; i++) { const u = way[i - 1], v = way[i], A = at(q, u, s * B.half, 6, B.mid + h), C = at(q, v, s * B.half, 6, B.mid + h); ctx.globalAlpha = a0 * 0.75 * pow(1 - min(1, v.a), 1.3) * v.f * min(1, v.s * 1.6); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = mix(1.5, 5, v.a) * size * fluff; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(C.x, C.y); ctx.stroke(); }
    } else if (B.on === 'deep') for (let i = way.length - 1; i >= -5; i--) { // bubbles, some of them even when it rests
      const e = i >= 0 ? way[i] : { x: 0, z: 0, h: q.p.root.yaw || 0, a: frac(b.t * 0.4 - i / 5), n: -i * 3 + floor(b.t * 0.4 - i / 5) * 7, f: 1, s: 0.4 }; for (let j = 0; j < 2; j++) { const r = hash(e.n * 4.3 + j * 2.9), c = at(q, e, (r - 0.5) * 18, B.D * 0.85 + r * 6, 20 + 46 * e.a * (0.6 + r)), R = (1.4 + 3.4 * hash(e.n * 1.7 + j)) * size * pow(fluff, 0.5) * ss(e.a, 0, 0.12); c.x += 3 * sin(b.t * 5 + e.n + j); if (R < 0.4) continue; ctx.globalAlpha = a0 * (1 - ss(e.a, 0.6, 1)) * e.f; ctx.fillStyle = 'rgba(190,232,252,.6)'; ctx.strokeStyle = 'rgba(92,160,205,.95)'; ctx.lineWidth = 1; blob(ctx, c, R); ctx.stroke(); ctx.fillStyle = '#FFFFFF'; blob(ctx, { x: c.x - R * 0.32, y: c.y - R * 0.34 }, R * 0.28); } }
    ctx.globalAlpha = a0;
  }
  // over it: smoke of the engine, light of the lamps, turning blades, water at the bow, the hook it hangs on
  function props(ctx, q) {
    const { b, B, F, size, fluff, K } = q, a0 = ctx.globalAlpha, yaw = q.p.root.yaw || 0; ctx.lineCap = 'round';
    if (B.pipe && b.smoke > 0.02) { const o = F.at(...B.pipe), up = B.pipeUp ? 1 : 0.35; for (let i = 0; i < 6; i++) { const u = frac(b.t * 1.5 + i / 6), r = hash(floor(b.t * 1.5 + i / 6) * 6 + i), back = (B.pipeUp ? 4 : 15) * u + 40 * u * b.speed, c = project(V(o.x - sin(yaw) * back + (r - 0.5) * 8 * u, max(2, o.y + 26 * u * up), o.z - cos(yaw) * back)), R = mix(1.6, 7, u) * size * (0.7 + 0.5 * r) * pow(fluff, 0.6); ctx.globalAlpha = a0 * 0.85 * b.smoke * pow(1 - u, 0.9) * ss(u, 0, 0.1); ctx.fillStyle = b.smoke > 0.8 ? '#7E7B82' : '#A9A6AD'; blob(ctx, c, R, R * 0.92); } }
    if (B.lamps && b.lamp > 0.05 && F.Z.z > -0.4) for (const [x, y, z] of B.lamps) { const c = project(F.at(x, y, z + 1)), k = b.lamp * ss(F.Z.z, -0.35, 0.2); if (!ctx.createRadialGradient) break; const R = 15 * size, gr = ctx.createRadialGradient(c.x, c.y, 0.5, c.x, c.y, R); gr.addColorStop(0, css(blendRgb(K.lampCol, WHITE, 0.5), 0.85)); gr.addColorStop(0.35, css(K.lampCol, 0.4)); gr.addColorStop(1, css(K.lampCol, 0)); ctx.globalAlpha = a0 * k; ctx.fillStyle = gr; blob(ctx, c, R); }
    for (const [s, on] of [[1, b.left], [-1, b.right]]) if (on > 0.05 && B.blink) { const c = project(F.at(s * B.blink[0], B.blink[1], B.blink[2])); ctx.globalAlpha = a0 * on * 0.35; ctx.fillStyle = '#FF9A1F'; blob(ctx, c, 8 * size); ctx.globalAlpha = a0 * on; blob(ctx, c, 2.8 * size); }
    if (B.on === 'water' && b.speed > 0.12) for (let i = 0; i < 12; i++) { // spray thrown off the bow
      const u = frac(b.t * 2.4 + i / 12), s = i % 2 ? 1 : -1, r = hash(i * 3.3 + floor(b.t * 2.4 + i / 12)), c = project(q.G0.at(s * (5 + 24 * u * (0.5 + r)), 4 + 20 * 4 * u * (1 - u) * (0.35 + 0.6 * r) * b.speed, B.D * ((B.spray || 0.62) - 0.75 * u))), R = (1.2 + 2 * r) * (1 - u * 0.5) * size * pow(fluff, 0.6); ctx.globalAlpha = a0 * min(1, b.speed * 1.6) * (1 - u); ctx.fillStyle = '#FFFFFF'; blob(ctx, c, R + 0.7); ctx.fillStyle = '#A9E0F7'; blob(ctx, c, R * 0.62); }
    if (B.disc && b.rotorV > 0.05) for (const [x, y, z, r, axis] of B.disc) { ctx.globalAlpha = a0 * 0.4 * b.rotorV; const P = []; for (let i = 0; i < 26; i++) { const t = i / 26 * TAU; P.push(project(axis === 'z' ? F.at(x + cos(t) * r, y + sin(t) * r, z) : axis === 'x' ? F.at(x, y + sin(t) * r, z + cos(t) * r) : F.at(x + cos(t) * r, y, z + sin(t) * r))); } ctx.beginPath(); P.forEach((v, i) => (i ? ctx.lineTo(v.x, v.y) : ctx.moveTo(v.x, v.y))); ctx.closePath(); ctx.fillStyle = '#E8EDF2'; ctx.fill(); ctx.strokeStyle = '#8C949E'; ctx.lineWidth = 0.9; ctx.stroke(); }
    if (b.hang > 0.02) { const h = project(q.sk.holdAt), o = project(F.at(B.roof[0], B.roof[1], B.roof[2])); ctx.globalAlpha = a0 * min(1, b.hang * 2); for (const [w, c] of [[3.6, '#F6F6F3'], [1.7, '#5B5960']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); for (const s of SIDES) { const e = project(F.at(s * B.half * 0.7, B.roof[1] - 1, B.on === 'water' ? -4 : B.roof[2])); ctx.moveTo(e.x, e.y); ctx.lineTo(h.x, h.y); } ctx.moveTo(h.x + 3.4, h.y - 3); ctx.arc(h.x, h.y - 3, 3.4, 0, TAU); ctx.stroke(); } }
    ctx.globalAlpha = a0;
  }

  // ================================================================ the fleet. +z is ahead
  const add2 = (name, o) => { S[name] = Object.assign({ kind: 'vehicle', fine: true, soft: 0.6, skull: [22, 14, 18], ear: null, snout: null, noTail: true, tail: [0, 0, 0], eye: { az: 0.5, el: 0, r: 5, w: 1 }, under, props }, o); };
  const DARK = [66, 64, 72];

  const RED = [222, 58, 48], AMBER = [255, 160, 50], CHROME = [206, 211, 218];
  add2('pickup', { on: 'land', D: 46, half: 17, mid: 22, wheel: 10.5, belt: 23, roof: [0, 47, -2], pipe: [-9, 11, -47], lamps: [[11.5, 24.5, 45], [-11.5, 24.5, 45]], blink: [15.5, 24.5, 44],
    make(q, T, K, paint, b) {
      const { F, main } = q, bed = part({ join: 0.8, rim: [0.8, 3], kin: 'body' }), trim = part({ join: 0.6, rim: [0.8, 3] }), wr = q.wheel;
      T.box(main, F, -13, 10, -44, 13, 16, 44, DARK);
      for (const z of [28, -27]) for (const s of SIDES) T.wheel(s * 15.5, z, 10.5 * wr, 8, { steer: z > 0, spokes: 6 });
      // bonnet with its scoop, grille and lamps
      T.prism(main, F, [[14, 15], [44, 15], [45, 27], [41.5, 30.4], [14, 32.4]], 15.2, (x, y, z, f) => {
        paint(x, y, z);
        if (z > 43.2 && y < 29) { if (abs(x) < 14.6 && y > 18.6) { put(INK); if (abs(x) < 7.4) over(CHROME, 1 - ss(abs(frac(x / 2.5) - 0.5), 0.14, 0.22)); T.seam(max(abs(x) - 14, abs(y - 23.6) - 4.4), 0.2, CHROME); } for (const s of SIDES) { T.lamp(x, y, z, s * 11, 24, 3, K.lampCol, b.lamp); T.lamp(x, y, z, s * 14, 19.6, 1, AMBER, 0); } }
        else if (f < 2) { T.seam(z - 15.4, 0.15); T.seam(y - 26.4, 0.12); if (abs(z - 21) < 3 && abs(y - 23) < 0.9) put(CHROME); } else { T.seam(abs(x) - 11.4, 0.15); if (abs(x) < 5 && z > 25 && z < 33) { put(tone(K.fur, -0.12)); if (z > 31.4) put(INK); } }
      });
      // doors, then the cab: black rubber round every window
      T.prism(main, F, [[-12, 15], [15, 15], [15, 32.4], [-12, 32.4]], 15.6, (x, y, z, f) => { paint(x, y, z); if (f < 2) { T.seam(max(abs(z - 1.5) - 10.6, abs(y - 25) - 8), 0.2); if (abs(z + 5.6) < 2 && abs(y - 28.6) < 0.8) put(CHROME); over(tone(K.fur, -0.2), 1 - ss(abs(y - 22.5), 0.2, 0.6)); } });
      T.prism(main, F, [[-12, 32, 15.2], [15, 32, 15.2], [8, 46, 13], [-10, 46, 13]], 15, (x, y, z, f) => {
        if (f === 4) { paint(x, y, z); T.seam(abs(x) - 8, 0.15); return; } paint(x, y, z);
        if (f < 2) T.window(x, y, z, min(y - 33, 44.6 - y, z + 10.4 - (y - 32) * 0.05, 12.6 - (y - 32) * 0.5 - z, abs(z - 0.3) + 0.35)); else T.window(x, y, z, min(y - 32.8, 45 - y, 13.4 - abs(x) - (y - 33) * 0.1));
      });
      // load bed: ribbed floor, walls with a rail
      T.box(bed, F, -15, 15, -44, 15, 18, -12, (x, y, z) => { put(tone(DARK, 0.1)); over(tone(DARK, 0.3), 1 - ss(abs(frac(x / 3.4) - 0.5), 0.12, 0.24)); });
      const wall = (x, y, z, f) => { paint(x, y, z); if (f === 2) put(DARK); else if (f < 2) { T.seam(z + 13.4, 0.15); T.seam(y - 25.4, 0.12); if (hypot(z + 17.5, y - 23) < 1.7) put(tone(K.fur, -0.2)); T.seam(hypot(z + 17.5, y - 23) - 1.8, 0.1); } };
      T.box(bed, F, 13, 15, -44, 15.7, 28.4, -12, wall); T.box(bed, F, -15.7, 15, -44, -13, 28.4, -12, wall);
      T.arch(28, 15.7, 13.6 * mix(1, wr, 0.5), 10.5); T.arch(-27, 15.7, 13.6 * mix(1, wr, 0.5), 10.5);
      for (const s of SIDES) { T.box(trim, F, s * 17 - 1.6, 10.4, -11, s * 17 + 1.6, 12.4, 13, (x, y, z, f) => { put(DARK); if (f === 2) over(STEEL, 1 - ss(abs(frac(z / 3) - 0.5), 0.14, 0.26)); }); T.mirror(trim, F, s, 16.4, 34, 12); T.rod(trim, F, [s * 11, 47.4, -9], [s * 11, 47.4, 5], 0.8, INK); }
      for (const z of [-7, 0]) T.rod(trim, F, [-11, 47.4, z], [11, 47.4, z], 0.7, INK);
      T.rod(trim, F, [15.4, 26, 18], [15.4, 32, 15], 1.3, INK); T.rod(trim, F, [15.4, 32, 15], [13.6, 47, 8.4], 1.3, INK); T.rod(trim, F, [13.6, 47, 8.4], [13.6, 48.6, 10.4], 1.9, INK);
      // light bar, bumper with a winch and a bull bar
      T.box(part({ join: 0.6, rim: [0.8, 3] }), F, -9.6, 46, 4.4, 9.6, 49.2, 7, (x, y, z, f) => { put(INK); if (f === 4) for (const s of [-7.2, -2.4, 2.4, 7.2]) T.lamp(x, y, z, s, 47.6, 1.5, K.lampCol, b.lamp); });
      const bump = part({ join: 0.8, rim: [0.8, 3] }); T.box(bump, F, -16, 11, 43, 16, 17, 48, (x, y, z, f) => { put(tone(DARK, 0.1)); if (f === 4) { if (abs(x) < 4.4 && y > 12.4 && y < 15.8) { put([246, 244, 236]); over(INK, 1 - ss(max(abs(y - 14.1) - 0.5, abs(abs(x) - 1.7) - 1.1), 0, 0.3)); } for (const s of SIDES) T.lamp(x, y, z, s * 11.5, 14, 1.5, WHITE, b.lamp); } });
      const bull = part({ join: 0.6, rim: [0.8, 3] }); for (const s of SIDES) T.rod(bull, F, [s * 7.4, 16, 48], [s * 7, 26.4, 47.4], 1, CHROME); T.rod(bull, F, [-7, 26.4, 47.4], [7, 26.4, 47.4], 1, CHROME);
      // what it carries
      T.cargo(0, F, -6, 18, -20.4, (p, f) => T.crate(p, f, 0, 0, 0, 12, 12, 13, WOOD)); T.cargo(1, F, 7.4, 18, -20.4, (p, f) => T.barrel(p, f, 0, 0, 0, 5.2, 15, [92, 128, 160])); T.cargo(2, F, 5.4, 18, -34, (p, f) => T.crate(p, f, 0, 0, 0, 13, 9, 10, tone(WOOD, -0.16))); T.cargo(3, F, -6.6, 18, -34.5, (p, f) => T.jerry(p, f, 0, 0, 0, RED)); T.cargo(4, F, -5.6, 30, -20.8, (p, f) => T.sack(p, f, 0, 0, 0, 4, [116, 140, 90]));
      // tailgate, bumper, spare wheel
      T.box(part({ join: 0.8, rim: [0.8, 3], kin: 'body' }), F, -15.7, 15, -46, 15.7, 28, -43.6, (x, y, z, f) => { paint(x, y, z); if (f === 2) put(DARK); if (f === 5) { T.seam(abs(x) - 12, 0.2); for (const s of SIDES) { T.lamp(x, y, z, s * 13.8, 24.6, 1.4, RED, b.lamp * 0.5); T.lamp(x, y, z, s * 13.8, 21, 1.2, AMBER, 0); } } });
      T.box(trim, F, -15.6, 11, -49, 15.6, 14.6, -45, tone(DARK, 0.1)); T.spare(F, 4, 21.4, -46, 7.6);
    } });

  // a small square electric car: black arches, a black mask, no pipe behind
  add2('vf3', { on: 'land', D: 37, half: 16, mid: 21, wheel: 9.2, belt: 23, roof: [0, 44, -8], lamps: [[11, 22.6, 36], [-11, 22.6, 36]], blink: [14.6, 22.6, 35],
    make(q, T, K, paint, b) {
      const { F, main } = q, wr = q.wheel, trim = part({ join: 0.6, rim: [0.8, 3] }), ends = part({ join: 1, rim: [0.8, 3] }), plate = (x, y, cy) => { if (abs(x) < 4.6 && abs(y - cy) < 1.9) { put([246, 244, 236]); over(INK, 1 - ss(max(abs(y - cy) - 0.6, abs(abs(x) - 1.7) - 1.1), 0, 0.3)); } };
      T.box(main, F, -13, 7, -34, 13, 13, 34, INK);
      for (const z of [24.6, -24.6]) for (const s of SIDES) T.wheel(s * 14.8, z, 9.2 * wr, 6.6, { steer: z > 0, spokes: 7, rim: 0.66 });
      // bonnet and the mask with its two long lamps
      T.prism(main, F, [[14, 10], [35, 10], [35.8, 19], [35.4, 26.4], [31.6, 28.6], [14, 30]], 15.2, (x, y, z, f) => {
        paint(x, y, z);
        if (z > 34.6 && f > 1) {
          if (abs(x) < 14.3 && y > 18.8 && y < 26) { put(INK); over([70, 70, 80], 0.5 * (1 - ss(abs(frac((x + y) / 2.2) - 0.5), 0.1, 0.2))); const X = abs(x);
            if (X > 7.6 && X < 13.7 && y > 19.7 && y < 25.2) { put([92, 98, 110]); over(K.lampCol, 0.45 + 0.5 * b.lamp); over(WHITE, 1 - ss(hypot((X - 11) * 0.8, y - 21.2), 1.1, 1.7)); T.seam(abs(X - 9), 0.2, INK); } over(WHITE, (0.75 + 0.25 * b.lamp) * (1 - ss(abs(y - 23.2), 0.35, 0.75)) * ss(X, 3, 3.6)); }
        } else if (f < 2) T.seam(z - 14.6, 0.15); else T.seam(abs(x) - 12.6, 0.15);
      });
      T.prism(main, F, [[-21, 9], [14.4, 9], [14.4, 30], [-21, 30]], 15.5, (x, y, z, f) => { paint(x, y, z); if (f < 2) { T.seam(max(abs(z + 2.6) - 16.2, abs(y - 24) - 13.4), 0.2); if (abs(z + 13.6) < 2.8 && abs(y - 26) < 0.8) put(INK); } });
      T.prism(main, F, [[-35, 11], [-20, 9], [-20, 30], [-32.6, 30], [-35.4, 25]], 15.2, (x, y, z, f) => {
        paint(x, y, z); if (z < -33 && f > 1 && y > 18.8 && y < 25) { if (abs(x) > 6.4 && abs(x) < 14.4) { put(INK); over(RED, 1 - ss(max(abs(abs(x) - 10.6) - 2.8, abs(y - 21.8) - 1.6), 0, 0.5)); over(WHITE, 0.8 * (1 - ss(abs(y - 21.8), 0.2, 0.5)) * ss(abs(x), 7.4, 8)); } T.seam(max(abs(x) - 12.6, 19 - y), 0.15); }
      });
      // glass all round behind black pillars; behind the last window the paint climbs up to the roof
      T.prism(main, F, [[-33, 29.8, 15], [18.4, 29.8, 15], [11, 41, 13.6], [-32, 41, 13.6]], 15, (x, y, z, f) => {
        put(INK); const h = y - 30;
        if (f < 2) { if (y < 36 && z < -24 - (y - 31) * 0.8) { paint(x, y, z); return; } const door = min(y - 30.8, 39.8 - y, z + 12.2, 13.6 - h * 0.62 - z), back = min(y - 31.6, 39.4 - y, -16 - z, z + 25.6 - abs(y - 36.4) * 0.5); if (max(door, back) > 0) T.glass(x, y, z); }
        else if (min(y - 30.9, 40.2 - y, 13.6 - abs(x) - h * 0.1) > 0) { T.glass(x, y, z); if (f === 3 && y < 32.6) T.seam(abs(y - 31.6 - 0.1 * abs(x - 4)), 0.2, INK); }
      });
      T.prism(part({ join: 0.8, rim: [0.8, 3], kin: 'body' }), F, [[-32.8, 39.6, 13.8], [12, 40.6, 14], [8.4, 43.2, 12.8], [-3, 44.2, 12.6], [-24, 43.8, 12.6], [-35, 42, 13]], 14, paint, { noShadow: true });
      T.prism(trim, F, [[-29, 43], [-24.6, 43.4], [-28.6, 46.4], [-29.4, 46.4]], 0.7, INK, { noShadow: true });
      T.arch(24.6, 15.4, 12.8 * mix(1, wr, 0.5), 9.2, [58, 57, 64]); T.arch(-24.6, 15.4, 12.8 * mix(1, wr, 0.5), 9.2, [58, 57, 64]);
      for (const s of SIDES) { T.box(trim, F, s * 15 - 1.4, 6.6, -14, s * 15 + 1.4, 10.4, 14, [58, 57, 64]); T.mirror(trim, F, s, 15.4, 32.4, 13.4); }
      T.box(ends, F, -15.4, 7, 33, 15.4, 18.8, 38, (x, y, z, f) => { put([62, 61, 68]); if (f === 4) { if (abs(x) < 9 && y < 10.6) { put(INK); over([84, 84, 92], 1 - ss(abs(y - 9), 0.2, 0.5)); } plate(x, y, 14.4); } }, { top: [0.8, 1.2, 0] });
      T.box(ends, F, -15.4, 7, -38, 15.4, 18.4, -33, (x, y, z, f) => { put([62, 61, 68]); if (f === 5) { plate(x, y, 14); if (abs(abs(x) - 12) < 1.6 && abs(y - 10) < 0.7) put(RED); } }, { top: [0.8, 0, 1.2] });
      T.cargo(4, F, -4, 44.4, -8, (p, f) => T.crate(p, f, 0, 0, 0, 13, 7, 17, [176, 108, 66])); T.cargo(5, F, 6, 44.4, -12, (p, f) => T.sack(p, f, 0, 0, 0, 4, [92, 142, 150]));
    } });

  // a long, low, still limousine: a grille set flush in a white face, a dark bonnet between the shoulders, doors that open from the middle
  add2('phantom', { on: 'land', D: 58, half: 15, mid: 18, wheel: 9.8, belt: 18, roof: [0, 39, -7], pipe: [-9, 8, -60], lamps: [[10.8, 20.8, 57], [-10.8, 20.8, 57]], blink: [14, 19.4, 52],
    livery(K, x, y, z) { if (z > 23 && y > 23.4) over(K.alt, 1 - ss(abs(x) - 6.8 - (52 - z) * 0.18, -0.3, 0.3)); if (y < 24.6) over([196, 156, 84], 0.8 * (1 - ss(abs(y - 23.7 - 0.012 * min(0, 20 - z)), 0.1, 0.4)) * ss(abs(x), 12.6, 13.4)); },
    make(q, T, K, paint, b) {
      const { F, main } = q, CHROME = [168, 174, 186], wr = q.wheel, trim = part({ join: 0.6, rim: [0.8, 3] }), line = tone(K.fur, -0.45), R = 9.8 * wr, front = 44.6, rear = -35;
      // drawn in the lengths of a shorter car and pulled out
      const long = 1.1, slab = (p, side, hw, col, o) => T.prism(p, F, side.map(([z, y, w]) => [z * long, y, w]), hw, (x, y, z, f) => col(x, y, z / long, f), o);
      // the wheels stand flush in dark, round openings
      const well = (y, z) => { const d = min(hypot(z * long - front, y - 9.8), hypot(z * long - rear, y - 9.8)) - R - 1.5; if (d < 0.6) { over(tone(K.fur, -0.3), 1 - ss(d, 0.2, 0.7)); over([30, 29, 34], 1 - ss(d, -0.3, 0.1)); } };
      const sill = (y) => over(CHROME, 1 - ss(abs(y - 8.6), 0.25, 0.6));
      T.box(main, F, -12, 6, -55, 12, 11, 55, INK);
      for (const z of [front, rear]) for (const s of SIDES) T.wheel(s * 12.9, z, 9.8 * wr, 5.8, { steer: z > 0, spokes: 11, rim: 0.74 });
      slab(main, [[23, 7, 15.3], [50.6, 6.4, 13.6], [52.4, 9, 13.5], [52.4, 20, 13.5], [50.8, 23.6, 13.6], [44, 25.6, 14], [23, 27.4, 15.3]], 15, (x, y, z, f) => {
        paint(x, y, z); const X = abs(x);
        if (f > 1 && z > 50 && y < 23.8) {
          if (X > 7.4 && X < 13.2 && y > 18.8 && y < 22.6) { const d = min(X - 7.4, 13.2 - X, y - 18.8, 22.6 - y); put([214, 219, 228]); over(line, 1 - ss(d, 0, 0.35)); if (d > 0.8) { put([58, 74, 104]); over(K.lampCol, 0.25 + 0.6 * b.lamp); over(WHITE, 1 - ss(hypot(X - 9.6, y - 20.7), 0.6, 1.2)); over(WHITE, 0.85 * (1 - ss(hypot(X - 11.7, y - 20.7), 0.4, 0.9))); } }
          if (X > 7.4 && X < 12.6 && abs(y - 14.4) < 0.6) put(INK);
          if (X > 6.4) T.seam(y - 13.2, 0.1, line);
          if (y > 7 && y < 10.6 && X < 12.8) { put(INK); over([92, 92, 102], 0.6 * (1 - ss(abs(frac((x + y) / 1.7) - 0.5), 0.1, 0.2))); if (X > 6.8) T.seam(y - 9, 0.15, CHROME); } T.seam(y - 6.8, 0.25, CHROME);
        } else if (f < 2) { T.seam(z - 23.6, 0.15, line); if (abs(z - 27.2) < 0.8 && abs(y - 16.4) < 2.2) { put(CHROME); if (abs(y - 15) < 0.5) put(INK); } if (abs(z - 47.6) < 1.6 && abs(y - 19.6) < 0.7) put([244, 118, 44]); well(y, z); }
      });
      slab(main, [[-24, 7], [23.4, 7], [23.4, 27.4], [-24, 26.6]], 15.3, (x, y, z, f) => { paint(x, y, z); if (f < 2) { sill(y); T.seam(z - 0.8, 0.2, line); T.seam(z + 22.6, 0.15, line); if (abs(y - 21.2) < 0.7 && abs(z - 0.8) < 5) put(abs(z - 0.8) < 0.5 ? line : [128, 134, 146]); well(y, z); } });
      slab(main, [[-51.6, 7, 13.4], [-23.6, 7, 15.3], [-23.6, 26.6, 15.3], [-45, 25.2, 13.85], [-51.4, 22.4, 13.4], [-53.6, 15, 13.3]], 15, (x, y, z, f) => {
        paint(x, y, z); const X = abs(x);
        if (f < 2) { well(y, z); if (z < -49.9 && y > 15.4 && y < 21.4) put(RED); if (abs(z + 47.4) < 1.6 && abs(y - 12) < 0.5) put(CHROME); return; }
        if (z < -50 && y < 22.4) { if (X > 9.8 && y > 15.2 && y < 21.4) { put(RED); over(tone(RED, 0.45), 0.6 * b.lamp + 0.2); T.seam(max(abs(X - 11.4) - 1.6, abs(y - 18.3) - 2.9), 0.25, CHROME); } if (X < 4.6 && abs(y - 16.4) < 1.6) { put([246, 244, 236]); over(INK, 1 - ss(max(abs(y - 16.4) - 0.5, abs(X - 1.7) - 1.1), 0, 0.3)); } T.seam(max(X - 9, 13.6 - y), 0.15, line); if (X < 5.4) T.seam(y - 19.2, 0.3, CHROME); T.seam(y - 11.6, 0.3, CHROME); if (abs(X - 8.6) < 2.6 && abs(y - 8.6) < 0.8) put([128, 134, 146]); }
      });
      // a low cabin: a raked screen, dark glass in bright frames, a broad post running down into the tail
      slab(main, [[-43, 25, 12], [25, 27, 14], [12, 37.2, 11.8], [4, 39, 11.4], [-13, 39, 11.4], [-23, 37.4, 11.4]], 14, (x, y, z, f) => {
        paint(x, max(y, 30), min(z, 20)); if (f > 3 && f < 7) return; const h = y - 27.6;
        if (f < 2) { const d = min(y - 28, 36 - y, 20 - h * 1.24 - z, z + 25.6 - h * 0.5); if (d > -0.5) put(CHROME); if (min(d, abs(z - 0.6) - 0.8, abs(z + 19.6 - h * 0.2) - 0.55) > 0.1) { T.glass(x, y, z); over([28, 30, 40], 0.72); } }
        else { const d = f === 3 ? min(y - 27.8, 36.8 - y, 12.9 - abs(x) - h * 0.2) : min(y - 29, 36.6 - y, 9.4 - abs(x) - h * 0.1); T.window(x, y, z, d); if (d > 0.7) over([28, 30, 40], 0.55); }
      });
      // upright bars under a deep polished lintel that runs on into the bonnet
      slab(part({ join: 0.8, rim: null, kin: 'body' }), [[44, 10.6, 6.6], [53, 10.6, 6.6], [53.2, 22.4, 6.6], [52.2, 24.4, 6.5], [44, 26.3, 6.9]], 6.6, (x, y, z, f) => {
        put(CHROME); if (f < 2) { put(tone(CHROME, -0.35)); return; } if (z > 52.2 && y < 22.6) { const X = abs(x); put([206, 210, 218]); if (X < 5.8 && y > 13.8 && y < 21.8) { put([40, 41, 48]); over([226, 229, 236], 1 - ss(abs(frac(x / 1.45) - 0.5), 0.13, 0.23)); } if (X < 5 && abs(y - 12.2) < 1.2) { put([250, 249, 244]); over(INK, 1 - ss(max(abs(y - 12.2) - 0.45, abs(X - 1.7) - 1.1), 0, 0.3)); } T.seam(X - 6.3, 0.2, [70, 70, 80]); }
        else { put([88, 88, 98]); over([226, 229, 236], 0.9 * (1 - ss(abs(z - 51), 0.5, 1.6))); T.seam(x, 0.3, [226, 229, 236]); over(K.alt, 1 - ss(z, 46.4, 47)); }
      }, { noShadow: true });
      for (const s of SIDES) { T.rod(trim, F, [s * 13.6, 27.6, 20.4], [s * 15.4, 29, 20.6], 0.9, K.fur); T.box(trim, F, s * 16.6 - 1.9, 28, 19, s * 16.6 + 1.9, 31.8, 21.6, (x, y, z, f) => { put(K.fur); if (f === 5) T.glass(x, y, z); }, { noShadow: true, top: [0.6, 0.6, 0] }); }
      T.cargo(4, F, 0, 39.2, -6, (p, f) => T.crate(p, f, 0, 0, 0, 16, 6, 15, [146, 88, 58])); T.cargo(5, F, 0, 45.2, -6, (p, f) => T.drum(p, f, [-6, 3, 0], [6, 3, 0], 3.2, 3.2, [120, 66, 74]));
    } });

  add2('motorbike', { on: 'land', whole: true, D: 38, half: 5, mid: 24, wheel: 12.5, belt: 27, roof: [0, 35.5, -9], hook: [0, 62, -4], pipe: [-7, 16, -36], lamps: [[0, 38, 25]], blink: [7.4, 33, 22],
    livery(K, x, y, z) { over(WHITE, 1 - ss(abs(y - 27.4 - 0.32 * (z - 6)), 0.7, 1.1)); over(K.alt, 1 - ss(y - 25.6 - 0.32 * (z - 6), -0.3, 0.3)); },
    make(q, T, K, paint, b) {
      const { F, G, main } = q, R = 12.5 * q.wheel, fork = F.sub(0, 36, 17, b.steer, 0, 0), axle = R - 36 - q.lift, steel = tone(STEEL, 0.25);
      T.wheel(0, -23, R, 6, { spokes: 5, lugs: 14, rim: 0.68, disc: true });
      const w = fork.sub(0, axle, 11); T.wheel(0, 0, R, 5.4, { F: w, y: 0, spokes: 5, lugs: 14, rim: 0.68, disc: true });
      const f1 = part({ join: 0.6, rim: [0.8, 3] }); for (const s of SIDES) { T.rod(f1, fork, [s * 4.6, axle, 11], [s * 4.6, axle + 12, 5.6], 1.9, DARK, 1.7); T.rod(f1, fork, [s * 4.6, axle + 12, 5.6], [s * 4.6, 2, 0], 1.3, [214, 170, 84]); T.rod(f1, fork, [s * 3.4, axle + 3, 8], [s * 3.4, axle - 1, 7.4], 1.7, RED); }
      T.prism(part({ join: 0.6, rim: [0.8, 3] }), w, [[-9, R * 0.86], [-4, R + 2.4], [6, R + 2.4], [13, R * 0.62], [11, R * 0.6], [5, R + 0.8], [-3, R + 0.8]], 3.6, paint, { noShadow: true });
      // frame, swing arm with its spring, chain
      const fr = part({ join: 0.6, rim: [0.8, 3] }); for (const s of SIDES) { T.rod(fr, F, [s * 4.6, R, -23], [s * 4.4, 15, -6], 1.6, steel); T.rod(fr, F, [s * 5, 30, -4], [s * 5.4, 14, -6], 1.3, K.fur); T.rod(fr, F, [s * 5, 32, 13], [s * 5.4, 13, 9], 1.2, K.fur); } T.rod(fr, F, [0, 15, -16], [0, 29, -11], 2.2, RED);
      // engine: ribbed cylinders over a round clutch cover
      T.prism(main, F, [[-10, 9.4], [9, 9.4], [12, 16], [-11, 17]], 6.8, (x, y, z) => { put([128, 131, 140]); const d = hypot(z + 3, y - 13.2); over([92, 94, 102], 1 - ss(abs(d - 3), 0.3, 0.7)); over(CHROME, 1 - ss(d, 1.2, 1.6)); }); T.prism(main, F, [[-6, 16], [8, 16], [12, 26], [-3, 26]], 5.6, (x, y, z) => { put([116, 118, 126]); over([62, 62, 70], 1 - ss(abs(frac(y / 2.1) - 0.5), 0.14, 0.24)); });
      const bars = part({ join: 0.6, rim: [0.8, 3] }); for (const s of SIDES) { T.rod(bars, F, [s * 5.4, 25, 13], [s * 10, 20, 12], 0.8, steel); T.rod(bars, F, [s * 10, 20, 12], [s * 9, 11, 7], 0.8, steel); T.rod(bars, F, [s * 5, 11, -7], [s * 10, 11, -7], 1, INK); }
      const body = part({ join: 1.4, rim: [0.8, 3], kin: 'body' }); T.prism(body, F, [[-7, 26, 4.4], [15, 25, 5], [17, 32, 5], [10, 38.8, 4.8], [-2, 36, 4.4]], 6, (x, y, z, f) => { paint(x, y, z); if (f === 5 && hypot(x, z - 5) < 1.9) put(CHROME); }); T.prism(body, F, [[7, 20, 5], [18, 21, 5.4], [22, 32, 6.4], [11, 34, 7]], 6, (x, y, z, f) => { paint(x, y, z); if (f < 2 && y > 22.4 && y < 26 && z > 11 && z < 17) { put(INK); over(STEEL, 1 - ss(abs(frac(y / 1.5) - 0.5), 0.1, 0.2)); } });
      const seat = part({ join: 1, rim: [0.8, 3] }); T.prism(seat, F, [[-29, 32], [-3, 30], [-1, 35], [-13, 34], [-28, 37.4]], 5, (x, y, z, f) => { put([54, 49, 55]); if (f > 1) T.seam(frac(z / 4.6) * 4.6 - 2.3, 0.1, [92, 84, 92]); else T.seam(y - 33.6 + 0.05 * z, 0.1, K.fur); }); T.prism(body, F, [[-34, 33, 3], [-6, 24, 5], [-4, 30, 5], [-30, 33, 4]], 4.6, paint);
      // tail: guard, plate, lamps
      const tail = part({ join: 0.6, rim: [0.8, 3] }); T.prism(tail, F, [[-34, 33, 2.6], [-31, 33, 2.6], [-36, 22, 2.6], [-38, 22, 2.6]], 2.6, DARK, { noShadow: true }); T.box(tail, F, -3.4, 33, -37, 3.4, 36, -34, (x, y, z, f) => { put(RED); if (b.lamp > 0.1) over(tone(RED, 0.4), 0.6); }); T.box(tail, F, -3.6, 23, -39.6, 3.6, 28.4, -38.6, [246, 244, 236], { noShadow: true }); for (const s of SIDES) T.ball(tail, F, [s * 6, 31.6, -34], [1.8, 1.3, 1.2], AMBER);
      // cases of metal on both sides, a rolled tent across the back
      const c = [192, 196, 204], box = (p, f) => T.box(p, f, -4.4, 0, -8.4, 4.4, 14.6, 8.4, (x, y, z, k) => { put(c); if (k < 2) { over(tone(c, -0.18), 1 - ss(abs(frac(z / 4.2) - 0.5) * 4.2 - 0.3, 0, 0.5)); } T.seam(y - 10.8, 0.25, tone(c, -0.45)); if (max(abs(z) - (k < 2 ? 8.4 : 99), abs(x) - (k < 2 ? 99 : 4.4)) > -1.3 && (y < 1.6 || y > 13)) put(INK); if (k < 2 && abs(abs(z) - 4.6) < 0.9 && abs(y - 10.6) < 1.7) put(INK); });
      T.cargo(0, F, 10, 17, -21, box); T.cargo(1, F, -10, 17, -21, box); T.cargo(2, F, 0, 36.8, -24.5, (p, f) => { T.drum(p, f, [-10.6, 4.4, 0], [10.6, 4.4, 0], 4.5, 4.5, (x, y, z, k) => { put([108, 132, 88]); if (k < 2) { const a = hypot(y - 4.4, z); over([74, 94, 60], 1 - ss(abs(frac(a / 1.6) - 0.5), 0.12, 0.26)); } else over([196, 152, 92], 1 - ss(abs(abs(x) - 5.6), 0.7, 1)); }); });
      const pipe = part({ join: 0.6, rim: [0.8, 3] }); T.rod(pipe, F, [-4, 20, 11], [-6.4, 11, 12], 1.5, [196, 148, 96]); T.rod(pipe, F, [-6.4, 11, 12], [-7, 10, -10], 1.5, [176, 142, 110]); T.drum(pipe, F, [-7, 11, -11], [-8.4, 18, -35], 2.3, 3, (x, y, z, f) => { put(f === 1 ? INK : tone(STEEL, 0.15)); if (f > 1 && (abs(z + 32) < 1 || abs(z + 14) < 0.8)) put(DARK); });
      // the front: two eyes, a beak, a screen, everything that turns with the bar
      const head = part({ join: 1, rim: [0.8, 3], kin: 'body' }); T.prism(head, fork, [[0, -4, 4], [8, -5, 5], [10, 2, 6.4], [4, 8, 5], [-1, 4, 4]], 5, (x, y, z, f) => { paint(x, y + 30, z); if (z > 7) { put(INK); for (const s of SIDES) T.lamp(x, y, z, s * 2.8, -0.6, 2.3, K.lampCol, b.lamp); } }); T.prism(head, fork, [[7, -6, 3], [9, -3.6, 4], [19, -6.4, 1.6], [18, -7.6, 1.4]], 3, paint, { noShadow: true });
      T.prism(part({ join: 0.5, rim: [0.8, 3] }), fork, [[8.6, 5, 5.4], [2.4, 17, 4.2], [1.4, 17, 4.2], [5.6, 5, 5.4]], 5, (x, y, z) => { T.glass(x, y, z); T.seam(max(abs(x) - 4.9 + (y - 5) * 0.1, y - 16.6), 0.2, INK); }, { noShadow: true });
      const bar = part({ join: 0.6, rim: [0.8, 3] }); for (const s of SIDES) { T.rod(bar, fork, [0, 3, -1], [s * 10, 6, -4], 1.1, DARK); T.rod(bar, fork, [s * 10, 6, -4], [s * 14.4, 5.6, -6], 1.6, INK); T.prism(bar, fork, [[-4, 3], [-1, 3.4], [-0.6, 8], [-2.4, 9]], 3, paint, { x: s * 12, noShadow: true }); T.rod(bar, fork, [s * 8, 6, -3], [s * 11, 13, -2], 0.6, DARK); T.ball(bar, fork, [s * 11.6, 14, -2], [2.8, 2, 0.9], DARK); T.ball(bar, fork, [s * 7.4, -3, 5], [1.7, 1.2, 1.2], AMBER); }
      if (b.stand > 0.05) T.rod(pipe, G, [5, 11, -4], [5 + 6 * b.stand, 1, -7], 1, STEEL);
    } });

  add2('truck', { on: 'land', D: 50, half: 17, mid: 26, wheel: 10.5, belt: 26, roof: [0, 53, 30], pipe: [15, 56, 17], pipeUp: true, lamps: [[12, 21, 47], [-12, 21, 47]], blink: [16, 21, 46],
    livery(K, x, y, z) { over(K.alt, 1 - ss(abs(y - 30.6), 0.9, 1.4)); over(K.alt, 1 - ss(abs(y - 27.8), 0.2, 0.6)); },
    make(q, T, K, paint, b) {
      const { F, main } = q, trim = part({ join: 0.6, rim: [0.8, 3] }), wr = q.wheel; T.box(main, F, -11, 12, -48, 11, 18, 44, DARK);
      for (const z of [32, -16, -37]) for (const s of SIDES) T.wheel(s * 15, z, 10.5 * wr, 8, { steer: z > 0, spokes: 6, rim: 0.6 });
      const cab = F.sub(0, 14, 46, 0, 0.62 * b.hood, 0).sub(0, -14, -46); // it tips forward over the front wheels when the engine is looked at
      const cp = part({ join: 0.8, rim: [0.8, 3], kin: 'body' });
      T.prism(cp, cab, [[20, 16], [46, 16], [46.8, 33], [44, 50], [41, 52.4], [20, 52.4]], 16, (x, y, z, f) => {
        paint(x, y, z);
        if (f < 2) { T.window(x, y, z, min(y - 34, 48 - y, z - 25, 43 - (y - 34) * 0.08 - z)); T.seam(max(abs(z - 33.4) - 10.4, abs(y - 34) - 15.6), 0.25); if (abs(z - 26.4) < 1.8 && abs(y - 31.8) < 0.8) put(CHROME); for (const k of [18.4, 21.4]) if (z < 24.6 && z > 21 && abs(y - k - 20) < 0.7) put(INK); }
        else if (z > 43) { if (y > 33.6) { T.window(x, y, z, min(y - 34.2, 49 - y, 14.4 - abs(x), abs(x) + 0.35)); T.seam(max(abs(y - 36 - 0.2 * abs(x + 5)) - 0.1, abs(x + 5) - 6), 0.1, INK); }
          else if (y > 18 && y < 30.4 && abs(x) < 14.4) { put(INK); over(CHROME, 1 - ss(abs(frac(y / 2.4) - 0.5), 0.12, 0.2)); if (abs(x) < 2.6 && abs(y - 27) < 1.7) put(K.alt); T.seam(max(abs(x) - 14, abs(y - 24.2) - 5.8), 0.25, CHROME); }
          for (const s of SIDES) { T.lamp(x, y, z, s * 12, 21.4, 2.7, K.lampCol, b.lamp); T.lamp(x, y, z, s * 14.8, 26, 0.9, AMBER, 0); } }
        else if (y > 51) T.seam(max(abs(x) - 7, abs(z - 30) - 5), 0.25);
      });
      // sun visor, lamps on the roof, mirrors on long arms
      T.prism(cp, cab, [[43, 49.6], [49, 48], [49, 49], [43, 52.6]], 15.4, tone(K.fur, -0.3), { noShadow: true }); for (const x of [-9, 0, 9]) T.ball(cp, cab, [x, 53, 41], [1.7, 1.4, 1.4], AMBER);
      const mir = part({ join: 0.5, rim: [0.8, 3] }); for (const s of SIDES) { T.rod(mir, cab, [s * 15.6, 47, 43], [s * 19.4, 46, 45], 0.7, INK); T.box(mir, cab, s * 19.4 - 1.6, 37, 43.6, s * 19.4 + 1.6, 46, 45.4, (x, y, z, f) => { put(INK); if (f === 5) T.glass(x, y, z); }, { noShadow: true }); }
      T.box(part({ join: 0.8, rim: [0.8, 3] }), F, -16.4, 10.6, 45, 16.4, 17, 50, (x, y, z, f) => { put(tone(DARK, 0.12)); if (f === 2) put(tone(DARK, 0.3)); if (f === 4) { if (abs(x) < 4.6 && y > 12 && y < 15.8) { put([246, 244, 236]); over(INK, 1 - ss(max(abs(y - 13.9) - 0.5, abs(abs(x) - 1.8) - 1.1), 0, 0.3)); } for (const s of SIDES) T.lamp(x, y, z, s * 11.6, 13.8, 1.7, WHITE, b.lamp); } });
      T.arch(32, 15.4, 13 * mix(1, wr, 0.5), 10.5, tone(K.fur, -0.3));
      // tanks and steps between the wheels, mud flaps behind
      for (const s of SIDES) { T.drum(trim, F, [s * 13, 13.4, -4], [s * 13, 13.4, 14], 4.6, 4.6, (x, y, z, f) => { put(CHROME); if (f > 1) over(DARK, 1 - ss(abs(abs(z - 5) - 5.4), 0.7, 1.1)); }); T.box(trim, F, s * 14 - 4, 3.6, -49.6, s * 14 + 4, 15, -48.8, INK, { noShadow: true }); }
      T.drum(part({ join: 0.5, rim: [0.8, 3] }), F, [14.6, 18, 17], [14.6, 56, 17], 2, 2, (x, y, z, f) => { put(f === 1 ? INK : CHROME); if (y > 26 && y < 42) over(tone(STEEL, -0.4), 1 - ss(abs(frac(y / 2.4) - 0.5), 0.12, 0.2)); });
      const bed = part({ join: 0.8, rim: [0.8, 3], kin: 'bed' }), slat = (x, y, z, f) => { put(tone(WOOD, -0.04)); over(tone(WOOD, -0.18), 0.5 * ss(sin(z * 1.1 + floor((y - 22) / 3.7) * 9) * sin(x + z * 0.37), 0.4, 0.9)); over(tone(WOOD, -0.5), 1 - ss(abs(frac((y - 22) / 3.7) - 0.5), 0.05, 0.1)); const e = f < 2 ? abs(frac(z / 15) - 0.5) * 15 : abs(frac(x / 13) - 0.5) * 13; if (e < 0.8) { put(DARK); if (abs(frac((y - 22) / 3.7)) < 0.3 && e < 0.35) put(CHROME); } };
      T.box(bed, F, -16.4, 18, -49, 16.4, 22, 14, (x, y, z, f) => { put(tone(K.fur, -0.25)); if (f < 2 && abs(y - 20) < 0.9 && frac(z / 9) < 0.28) put(z < -20 ? RED : AMBER); }); T.box(bed, F, -16.4, 22, 11.6, 16.4, 38, 14, slat); T.rod(bed, F, [-16, 38.6, 12.8], [16, 38.6, 12.8], 1.2, DARK); T.rod(bed, F, [-13, 41.4, 12.8], [13, 41.4, 12.8], 2.4, [116, 134, 92]);
      if (b.hood > 0.1) T.box(part({ join: 0.6, rim: [0.8, 3] }), F, -9, 18, 22, 9, 30, 38, (x, y, z, f) => { put([120, 122, 130]); over([74, 76, 84], 1 - ss(abs(frac(x / 3.4) - 0.5), 0.14, 0.24)); if (f === 2 && hypot(x, z - 30) < 3.4) put(RED); });
      const far = F.X.z > 0 ? -1 : 1, wall = (s) => T.box(part({ join: 0.8, rim: [0.8, 3], kin: 'bed' }), F, s > 0 ? 14.4 : -16.4, 22, -49, s > 0 ? 16.4 : -14.4, 33, 12, slat); wall(far);
      T.cargo(0, F, -7, 22, 2, (p, f) => T.crate(p, f, 0, 0, 0, 14, 17, 15, WOOD)); T.cargo(1, F, 7.8, 22, 2.6, (p, f) => T.barrel(p, f, 0, 0, 0, 5.8, 18, K.inner)); T.cargo(2, F, 0, 22, -16, (p, f) => T.crate(p, f, 0, 0, 0, 25, 13, 16, tone(WOOD, 0.14))); T.cargo(3, F, -7.6, 22, -36, (p, f) => T.barrel(p, f, 0, 0, 0, 6, 17, [84, 132, 96])); T.cargo(4, F, 6.6, 22, -36, (p, f) => T.crate(p, f, 0, 0, 0, 14, 12, 14, WOOD)); T.cargo(5, F, -1, 35, -16, (p, f) => T.sack(p, f, 0, 0, 0, 6, [206, 184, 142]));
      wall(-far); T.box(part({ join: 0.8, rim: [0.8, 3], kin: 'bed' }), F, -16.4, 22, -51, 16.4, 33, -48.8, slat); T.box(trim, F, -15, 14.6, -51, 15, 18.4, -48.6, (x, y, z, f) => { put(DARK); if (f === 5) for (const s of SIDES) { T.lamp(x, y, z, s * 12, 16.5, 1.4, RED, b.lamp * 0.5); T.lamp(x, y, z, s * 8.4, 16.5, 1.2, AMBER, 0); } if (f === 5 && abs(x) < 4 && abs(y - 16.5) < 1.3) put([246, 244, 236]); });
    } });

  add2('plane', { on: 'air', fly: 26, D: 44, half: 46, mid: 20, belt: 21, roof: [0, 35, -4], wheel: 5, lamps: [[0, 13, 40]], disc: [[0, 20, 46, 17, 'z']], blink: [48, 24, 4],
    livery(K, x, y, z) { over(K.alt, 1 - ss(abs(y - 21 - 0.0016 * z * z), 1.5, 2.1)); over(tone(K.alt, -0.35), 1 - ss(abs(y - 17.9 - 0.0016 * z * z), 0.3, 0.7)); if (abs(x) > 26) { over(K.alt, 1 - ss(abs(abs(x) - 39), 2.8, 3.4)); over(K.alt, 1 - ss(abs(abs(x) - 33.6), 0.5, 1)); } if (y > 30 && z < -30) { over(K.alt, 1 - ss(abs(y - 38), 2.4, 3)); over(tone(K.alt, -0.35), 1 - ss(abs(y - 33.4), 0.4, 0.8)); } },
    make(q, T, K, paint, b) {
      const { F, main } = q, wr = 5 * q.wheel, body = (z0, r0, z1, r1, y0, y1) => cone(main, F.at(0, y0, z0), r0 * F.s, F.at(0, y1, z1), r1 * F.s, (t, x, y, z) => {
        const u = mix(y0, y1, t), r = mix(r0, r1, t), lx = (x * F.X.x + z * F.X.z) * r, Y = u + y * r, Z = mix(z0, z1, t); paint(lx, Y, Z);
        for (const k of [-30, -18, 22.4]) T.seam(Z - k, 0.1, tone(K.fur, -0.28)); if (abs(lx) > 3) T.seam(max(abs(Z - 2) - 5.4, abs(Y - 21) - 6.4), 0.12, tone(K.fur, -0.45)); if (abs(Z + 1.4) < 1 && abs(Y - 23.6) < 0.5) put(INK); if (Z > 26 && Z < 32 && abs(lx) > 4 && abs(Y - 20.6) < 2.6) { put(INK); over(STEEL, 1 - ss(abs(frac(Z / 1.6) - 0.5), 0.14, 0.24)); }
      });
      body(-45, 2.6, -14, 9, 24, 20.5); body(-14, 9, 22, 9.6, 20.5, 20); body(22, 9.6, 37, 7.6, 20, 20);
      // wheels under streamlined covers
      const spat = part({ join: 0.8, rim: [0.8, 3], kin: 'body' }), leg = (x, z, k) => { T.wheel(x, z, wr * k, 3.4, { F, y: wr * k, spokes: 3 }); T.rod(spat, F, [x * 0.5, 14, z - 1], [x, wr * k + 3, z], 1.3, K.fur); T.ball(spat, F, [x, wr * k + 2.4, z - 1.4], [2.9, 3.6, 7.4 * k], paint); };
      for (const s of SIDES) leg(s * 12, 10, 1); leg(0, 32, 0.82);
      T.prism(part({ join: 1, rim: [0.8, 3], kin: 'body' }), F, [[-19, 26.6, 3], [15, 27, 6.8], [9, 35.8, 4.6], [-8, 36.4, 4.6]], 6, (x, y, z, f) => { paint(0, 60, 0); if (f === 4) return; if (f < 2) T.window(x, y, z, min(y - 27.6, 35 - y, abs(z - 3) - 0.1, abs(z + 7) - 0.1, 14.6 - z - (y - 27) * 0.65, z + 17 - (y - 27) * 1.15) + 0.35); else T.window(x, y, z, min(y - 27.4, 35.2 - y, 5.8 - abs(x) + (35 - y) * 0.12, abs(x) + 0.45)); });
      const wing = part({ join: 0.8, rim: [0.8, 3], kin: 'wing' }), w = (s) => T.hullOf(wing, F, [[0, -8], [0, 13], [s * 46, 9], [s * 50, 5], [s * 50, 0], [s * 46, -4]], 15.4, [[0, -7], [0, 11], [s * 46, 7], [s * 49, 4], [s * 49, 1], [s * 46, -3]], 18.6, (x, y, z) => { paint(x, y, z); const d = tone(K.fur, -0.32), X = abs(x); if (X > 12) { T.seam(z + 2.6 - X * 0.03, 0.15, d); if (z < -2.4 + X * 0.03) { T.seam(X - 28, 0.15, d); T.seam(X - 45, 0.15, d); } T.seam(frac(X / 8) * 8 - 4, 0.02, tone(K.fur, -0.14)); } if (X > 11 && X < 15.4) put(INK); }); w(1); w(-1);
      const tail = part({ join: 0.8, rim: [0.8, 3], kin: 'wing' }), rud = (d) => T.seam(d, 0.15, tone(K.fur, -0.32)); for (const s of SIDES) T.hullOf(tail, F, [[0, -46], [0, -33], [s * 17, -38], [s * 17, -45]], 25, [[0, -45], [0, -34], [s * 16.6, -39], [s * 16.6, -45]], 27, (x, y, z) => { paint(x, y, z); rud(z + 41.6); }); T.prism(tail, F, [[-47, 26, 1.2], [-31, 26, 1.4], [-40, 45, 1], [-48, 45, 1]], 1.3, (x, y, z) => { paint(x, y, z); rud(z + 43.4); }, { noShadow: true });
      // lamps at the tips, a red one on the fin, aerials
      const bits = part({ join: 0.5, rim: [0.8, 3] }), beat = frac(b.t * 0.9) < 0.16; T.ball(bits, F, [50, 17.4, 2.6], [1.3, 1.3, 2.4], RED); T.ball(bits, F, [-50, 17.4, 2.6], [1.3, 1.3, 2.4], [58, 190, 104]); T.ball(bits, F, [0, 46.4, -44], 1.5, beat ? [255, 190, 180] : RED); T.rod(bits, F, [0, 36, -9], [0, 42, -12], 0.6, INK); for (const s of SIDES) T.rod(bits, F, [s * 5, 13, 31], [s * 6, 11, 26], 1.2, [120, 116, 120]);
      const nose = part({ join: 0.8, rim: [0.8, 3] }); T.drum(nose, F, [0, 20, 36], [0, 20, 38.4], 7.7, 7, (x, y, z, f) => { paint(0, 60, 0); if (f === 1) for (const s of SIDES) over(INK, 1 - ss(hypot((x - s * 4.6) * 0.8, y - 20), 1.9, 2.3)); }); T.drum(nose, F, [0, 20, 38], [0, 20, 45.6], 4.4, 0.8, (x, y, z) => { put(K.alt); over(WHITE, 1 - ss(abs(z - 41), 0.7, 1.1)); }); const bl = (a) => T.prism(part({ join: 0.4, rim: [0.8, 3] }), F.sub(0, 20, 43, 0, 0, a), [[-0.7, 1], [0.7, 1], [0.7, 16.8], [-0.7, 16.8]], 1.9, (x, y) => put(y > 13.6 ? [250, 204, 70] : DARK), { noShadow: true }); bl(b.rotor); bl(b.rotor + PI);
    } });

  add2('helicopter', { on: 'air', wash: true, fly: 26, D: 34, half: 14, mid: 24, belt: 23, roof: [0, 41, 10], hook: [0, 72, 0], lamps: [[0, 13, 24]], disc: [[0, 51, 0, 47, 'y'], [-4, 38, -50, 10.6, 'x']], blink: [14, 26, 4],
    livery(K, x, y, z) { over(K.alt, 1 - ss(y - 22 - 0.22 * z, -0.4, 0.4)); over([44, 62, 110], 1 - ss(abs(y - 22.4 - 0.22 * z), 0.5, 0.9)); },
    make(q, T, K, paint, b) {
      const { F, main } = q, R = [14.5, 14.6, 24], C = [0, 25, 2], trim = part({ join: 0.6, rim: [0.8, 3] });
      cone(main, F.at(0, 29, -14), 7.4 * F.s, F.at(0, 36, -50), 2.6 * F.s, (t, x, y, z) => { const Z = mix(-14, -50, t); paint(0, mix(29, 36, t) + y * 6, Z); over(K.alt, 1 - ss(abs(Z + 38), 2, 2.5)); T.seam(Z + 24, 0.12); });
      T.ball(main, F, C, R, (x, y, z) => {
        const X = x * R[0], Y = C[1] + y * R[1], Z = C[2] + z * R[2]; paint(X, Y, Z);
        if (z > 0.14 && y > -0.42 + 0.2 * abs(x)) T.window(X, Y, Z, 14 * min(z - 0.16, y + 0.36 - 0.2 * abs(x), 0.87 - y, max(abs(x) - 0.02, 0.02), abs(z - 0.42 + 0.2 * y) + (abs(x) > 0.3 ? -0.01 : 9)));
        else if (abs(x) > 0.5) { T.window(X, Y, Z, 14 * min(0.06 - z, z + 0.46, y + 0.14, 0.5 - y)); T.seam(14 * max(abs(z + 0.2) - 0.31, abs(y + 0.05) - 0.62), 0.2); if (abs(z + 0.4) < 0.05 && abs(y + 0.26) < 0.03) put(INK); }
      });
      // engine housing: intakes, vents, two hot pipes
      T.box(main, F, -7, 37, -16, 7, 44.6, 8, (x, y, z, f) => { paint(x, 60, z); if (z > 5) { put(INK); T.seam(abs(x), 0.5, K.fur); } else if (f < 2 && abs(y - 41) < 2 && z < 1 && z > -9) { put(INK); over(K.fur, 1 - ss(abs(frac(z / 2.2) - 0.5), 0.12, 0.2)); } }, { top: [2, 3, 3] }); for (const s of SIDES) T.drum(trim, F, [s * 4.6, 40.6, -13], [s * 6.6, 42.6, -21], 2.3, 2.6, (x, y, z, f) => put(f === 1 ? INK : [142, 128, 118]));
      const fin = part({ join: 0.8, rim: [0.8, 3], kin: 'body' }); T.prism(fin, F, [[-54, 32], [-44, 33], [-50, 51], [-57, 51]], 1.3, (x, y, z) => { paint(0, 60, z); over(K.alt, 1 - ss(abs(y - 45), 1.6, 2.1)); }, { noShadow: true }); T.box(fin, F, -12, 34, -45, 12, 35.6, -39, (x, y, z) => { paint(0, 60, z); if (abs(x) > 9.4) put(K.alt); }, { noShadow: true }); T.rod(fin, F, [0, 33, -52], [0, 27, -55], 0.9, STEEL);
      T.ball(fin, F, [0, 52, -53.6], 1.6, frac(b.t * 0.9) < 0.16 ? [255, 190, 180] : RED); for (const s of SIDES) T.ball(fin, F, [s * 12.4, 34.8, -42], 1.2, s > 0 ? RED : [58, 190, 104]);
      const leg = part({ join: 0.5, rim: [0.8, 3] }); for (const s of SIDES) { T.rod(leg, F, [s * 13, 2, -17], [s * 13, 2, 18], 1.5, DARK); T.rod(leg, F, [s * 13, 2, 18], [s * 13, 5.4, 23.4], 1.5, DARK); for (const z of [-9, 11]) T.rod(leg, F, [s * 7, 15, z], [s * 13, 2.4, z], 1.2, STEEL); T.box(leg, F, s * 13 - 1.8, 7.4, -3, s * 13 + 1.8, 8.6, 6, INK, { noShadow: true }); T.rod(leg, F, [s * 12, 8, 1], [s * 9, 14, 1], 0.8, STEEL); }
      // search light under the nose, wires on the roof
      T.drum(trim, F, [0, 11.4, 17], [0, 10.6, 21.6], 2.6, 3.2, (x, y, z, f) => { put(DARK); if (f === 1) { put(K.lampCol); over(WHITE, 0.3 + 0.6 * b.lamp); } }); T.rod(trim, F, [0, 9.4, -8], [0, 5.4, -10], 0.7, INK);
      const top = part({ join: 0.5, rim: [0.8, 3] }); T.drum(top, F, [0, 43, 0], [0, 46.4, 0], 3.4, 2.6, STEEL); T.drum(top, F, [0, 46, 0], [0, 51, 0], 1.5, 1.5, DARK); T.ball(top, F, [0, 51.6, 0], [3.4, 1.8, 3.4], STEEL);
      for (let i = 0; i < 2; i++) { const W = F.sub(0, 50.8, 0, b.rotor * 0.37 + i * PI / 2); for (const s of SIDES) { T.rod(top, W, [0, 0.4, 0], [0, 0.4, s * 8], 1.2, STEEL); T.hullOf(part({ join: 0.3, rim: [0.8, 3] }), W, [[-1.4, s * 6], [1.4, s * 6], [2.2, s * 46], [-1.4, s * 46]], 0, [[-1.4, s * 6], [1.4, s * 6], [2.2, s * 46], [-1.4, s * 46]], 1, (x, y, z) => { put(DARK); if (abs(z) > 41) put([238, 196, 60]); else if (abs(z) > 38.6) put(WHITE); }); } }
      const tr = part({ join: 0.3, rim: [0.8, 3] }); T.drum(tr, F, [-1, 38, -50], [-4.2, 38, -50], 1.6, 1.6, STEEL); for (const a of [0, PI]) { const W = F.sub(-3.6, 38, -50, 0, b.rotor * 0.7 + a, 0); T.box(tr, W, -0.5, 0, -1.1, 0.5, 10, 1.1, (x, y) => put(y > 8 ? RED : DARK), { noShadow: true }); }
    } });

  add2('boat', { on: 'water', D: 46, half: 15, mid: 18, belt: 12, roof: [0, 20, 22], hook: [0, 60, 0], lamps: [[0, 20, 44]], blink: [15, 19, 14],
    livery(K, x, y, z) { over(K.alt, 1 - ss(y - 8.6, -0.4, 0.4)); over(RED, 1 - ss(abs(y - 10.2), 0.4, 0.8)); over(K.alt, 1 - ss(abs(y - 14.6), 0.6, 1.1)); },
    make(q, T, K, paint, b) {
      const { F, main } = q, low = [[-11, -38], [-11, 10], [-6, 27], [0, 34], [6, 27], [11, 10], [11, -38]], high = [[-17, -42], [-17, 8], [-10.6, 32], [0, 47], [10.6, 32], [17, 8], [17, -42]], teak = [214, 172, 116], metal = part({ join: 0.4, rim: [0.8, 3] });
      const depth = (x, z) => { let d = 99; for (let i = 0; i < high.length; i++) { const [ax, az] = high[i], [bx, bz] = high[(i + 1) % high.length], l = hypot(bx - ax, bz - az), e = ((x - ax) * (bz - az) - (z - az) * (bx - ax)) / l; d = min(d, abs(e)); } return d; };
      T.hullOf(main, F, low, 0, high, 20, (x, y, z, f) => {
        if (f !== 1) { paint(x, y, z); if (y > 18.4) put(tone(DARK, 0.1)); if (f > 1 && z > 14 && z < 24 && y > 16 && y < 17.6 && frac(z / 2) < 0.6) over(INK, 0.7); return; }
        const d = depth(x, z); put(tone(K.fur, 0.12)); if (z < 12) { over(INK, ss(d, 2.6, 3) * 0.5); over(teak, ss(d, 3.4, 3.8)); if (d > 3.6) { over(tone(teak, -0.34), 1 - ss(abs(frac(x / 3) - 0.5), 0.05, 0.1)); over(INK, 0.3 * (1 - ss(d, 3.8, 6))); } } else { over(teak, ss(d, 3.6, 4) * 0.9); if (d > 3.8) over(tone(teak, -0.3), 1 - ss(abs(frac(x / 2.6) - 0.5), 0.05, 0.1)); if (abs(x) < 4.4 && z > 14.6 && z < 20) { put(WHITE); T.seam(max(abs(x) - 4, abs(z - 17.3) - 2.4), 0.2, STEEL); } }
      });
      // console with its dials, screen in a metal frame
      const cab = part({ join: 0.8, rim: [0.8, 3], kin: 'body' }); T.prism(cab, F, [[-3, 19, 9.6], [12, 19, 10.6], [8, 27, 9], [-1, 27, 9]], 9, (x, y, z, f) => { put(tone(K.fur, 0.06)); if (f > 1 && z < 2) { over(INK, 1 - ss(max(abs(x) - 7, abs(y - 24.6) - 1.6), 0, 0.5)); for (const k of [-5, 0, 5]) over(WHITE, 1 - ss(hypot(x - k, y - 24.6), 0.8, 1.2)); } over(K.alt, 1 - ss(abs(y - 21), 0.6, 1)); });
      T.prism(part({ join: 0.5, rim: [0.8, 3] }), F, [[14, 20, 13], [6.6, 34, 10], [5, 34, 10], [11, 20, 13]], 12, (x, y, z, f) => { T.glass(x, y, z); if (min(33 - y, y - 20.8, 12.2 - (y - 20) * 0.2 - abs(x), abs(abs(x) - 4) + 0.2) < 0.7) put(CHROME); }, { noShadow: true });
      T.drum(part({ join: 0.4, rim: [0.8, 3] }), F, [4, 26.4, -2], [4, 27.8, -3.6], 3.8, 3.8, (x, y, z, f) => { put(f < 2 && hypot(x - 4, y - 27) < 2.2 ? CHROME : INK); });
      for (const s of SIDES) { const p = part({ join: 1, rim: [0.8, 3] }), c = (x, y, z, f) => { put(K.inner); T.seam(abs(x - s * 6.6) - 2.4, 0.2, tone(K.inner, -0.3)); if (y > 30) put(K.alt); }; T.box(p, F, s * 6.6 - 4.6, 18, -19, s * 6.6 + 4.6, 24, -9.6, c); T.box(p, F, s * 6.6 - 4.6, 23, -20.6, s * 6.6 + 4.6, 33, -17, c); }
      T.cargo(0, F, -7.4, 18.6, -30, (p, f) => T.box(p, f, -6, 0, -4.6, 6, 9, 4.6, (x, y, z, k) => { put([74, 158, 206]); if (y > 6.4) put(WHITE); T.seam(y - 6.3, 0.15, [40, 90, 130]); if (k === 4 && abs(x) < 1.4 && abs(y - 6) < 1) put(CHROME); })); T.cargo(1, F, 7, 18.6, -30, (p, f) => T.drum(p, f, [0, 0, 0], [0, 4, 0], 6.4, 6.4, (x, y, z, k) => { const a = atan2(x, z); put(frac(a / TAU * 4) < 0.5 ? [235, 82, 60] : WHITE); if (k < 2) over(INK, 1 - ss(hypot(x, z), 2.8, 3.2)); })); T.cargo(2, F, -7.4, 28, -30, (p, f) => T.sack(p, f, 0, 0, 0, 3.6, [238, 180, 66], 1.4));
      // rails at the bow and along the sides, cleats, buoys, the lamps of a ship
      const rail = high.slice(1, 6).map(([x, z]) => [x * 0.86, z * (z > 40 ? 0.93 : 0.96)]); for (let i = 0; i < rail.length; i++) { const [x, z] = rail[i], y = i === 0 || i === 4 ? 24 : 27.4; T.rod(metal, F, [x, 20, z], [x, y, z], 0.7, CHROME); if (i) { const [u, v] = rail[i - 1]; T.rod(metal, F, [u, i === 1 ? 24 : 27.4, v], [x, y, z], 0.8, CHROME); } }
      for (const s of SIDES) { T.ball(metal, F, [s * 9.4, 21, 33], [1.2, 1, 1.8], s > 0 ? RED : [58, 190, 104]); T.rod(metal, F, [s * 15.4, 20.8, -30], [s * 15.4, 20.8, -26], 0.8, CHROME); const f = part({ join: 0.4, rim: [0.8, 3] }); for (const z of [-22, -2]) { T.rod(f, F, [s * 17, 19.6, z], [s * 17.4, 15, z], 0.5, INK); T.ball(f, F, [s * 17.6, 11, z], [2.2, 4.4, 2.2], (x, y) => { put(WHITE); if (abs(y) > 0.7) put(K.alt); }); } }
      T.rod(metal, F, [12, 20, -36], [11, 41, -40], 0.7, WHITE); T.ball(metal, F, [11, 41.6, -40], 1.3, WHITE);
      for (const s of SIDES) { const M = F.sub(s * 7.4, 0, -43, -b.steer * 0.9), p = part({ join: 0.8, rim: [0.8, 3] }); T.box(p, M, -4.2, 17, -10.4, 4.2, 31, 1, (x, y, z, f) => { put(DARK); over(K.alt, 1 - ss(abs(y - 21), 1, 1.5)); over(WHITE, 1 - ss(abs(y - 23), 0.2, 0.6)); if (f < 2 && abs(y - 26.6) < 1 && abs(z + 5) < 3) put(CHROME); T.seam(y - 18.6, 0.2, INK); }, { top: [1.2, 1.4, 2.4] }); T.box(p, M, -2, 0, -7, 2, 17, -2, tone(DARK, -0.2)); T.box(p, M, -3.4, 5, -9, 3.4, 6.2, -1, DARK, { noShadow: true }); }
    } });

  add2('submarine', { on: 'deep', fly: 15, D: 38, half: 13, mid: 24, belt: 21, roof: [0, 50, -5], lamps: [[10, 34, 25], [-10, 34, 25]], disc: [[0, 23, -46, 10, 'z']],
    livery(K, x, y, z) { over(K.alt, 1 - ss(abs(z + 16), 2, 2.6)); over(WHITE, 1 - ss(abs(z + 13.1), 0.2, 0.6)); over(WHITE, 1 - ss(abs(z + 18.9), 0.2, 0.6)); },
    make(q, T, K, paint, b) {
      const { F, main } = q, rivet = (d, k) => over(tone(K.fur, -0.38), 1 - ss(hypot(d, (frac(k) - 0.5) * 5), 0.4, 0.8)), tube = (z0, r0, z1, r1) => cone(main, F.at(0, 23, z0), r0 * F.s, F.at(0, 23, z1), r1 * F.s, (t, x, y, z) => {
        const lx = x * F.X.x + z * F.X.z, w = mix(z0, z1, t), a = atan2(lx, y) * 17 / 5; paint(lx * 17, 23 + y * 17, w);
        for (const k of [-25, 12.6]) { T.seam(w - k, 0.15, tone(K.fur, -0.3)); rivet(w - k - 1.6, a); rivet(w - k + 1.6, a); }
        for (const p of [-7, 5]) if (abs(lx) > 0.5) { const d = hypot(w - p, (y - 0.22) * 17); if (d > 6) continue; over(STEEL, 1 - ss(d, 4.8, 5.2)); T.seam(d - 5, 0.15, tone(STEEL, -0.45)); for (let i = 0; i < 6; i++) { const e = i / 6 * TAU; over(tone(STEEL, -0.5), 1 - ss(hypot(w - p - cos(e) * 4.2, (y - 0.22) * 17 - sin(e) * 4.2), 0.35, 0.7)); } if (d < 3.5) T.glass(lx * 17, y * 17, w); }
      });
      tube(-38, 6, -20, 15.4); tube(-20, 15.4, 12, 17);
      T.ball(main, F, [0, 23, 15], [17, 17, 18], (x, y, z) => { paint(x * 17, 23 + y * 17, 15 + z * 18); const d = hypot(x, y - 0.12); if (z > 0) { over(STEEL, 1 - ss(d, 0.71, 0.75)); over(tone(STEEL, 0.3), 1 - ss(abs(d - 0.7), 0.015, 0.04)); if (d < 0.6) { T.glass(x * 17, y * 17, z * 18); over(tone(K.glass, -0.5), 0.55 * ss(d, 0.4, 0.6)); over(WHITE, 0.75 * (1 - ss(hypot((x + 0.22) * 1.3, (y - 0.38) * 2), 0.1, 0.16))); } if (d > 0.6 && d < 0.72) for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; over(tone(STEEL, -0.45), 1 - ss(hypot(x - cos(a) * 0.655, y - 0.12 - sin(a) * 0.655), 0.022, 0.04)); } } });
      // tower: ladder, hatch with a wheel, periscope that looks about
      const tw = part({ join: 1, rim: [0.8, 3], kin: 'body' }); T.drum(tw, F, [0, 36, -5], [0, 46.4, -5], 8.6, 7.6, (x, y, z, f) => { paint(x, 60, 40); if (f !== 1) { over(K.alt, 1 - ss(abs(y - 41), 1, 1.5)); rivet(y - 44.6, atan2(x, z + 5) * 8 / 5); } }, { n: 18 }); T.drum(tw, F, [0, 46.2, -5], [0, 48.6, -5], 6, 5.4, (x, y, z, f) => { put(STEEL); if (f === 1) T.seam(hypot(x, z + 5) - 4, 0.2, tone(STEEL, -0.4)); }, { n: 18 });
      const hw = part({ join: 0.4, rim: [0.8, 3] }); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, c = (i + 1) / 10 * TAU; T.rod(hw, F, [cos(a) * 3, 50.4, -5 + sin(a) * 3], [cos(c) * 3, 50.4, -5 + sin(c) * 3], 0.7, RED); } T.rod(hw, F, [0, 48, -5], [0, 50.4, -5], 0.9, STEEL); T.rod(hw, F, [-3, 50.4, -5], [3, 50.4, -5], 0.6, RED);
      const ps = part({ join: 0.5, rim: [0.8, 3] }), look = 0.9 * sin(b.t * 0.6), P = F.sub(-5, 0, -10.6, look); T.rod(ps, P, [0, 45, 0], [0, 59, 0], 1.3, CHROME); T.rod(ps, P, [0, 59, 0], [0, 59, 4], 1.8, CHROME); T.ball(ps, P, [0, 59, 5.4], [1.5, 1.5, 0.8], K.glass);
      const lp = part({ join: 0.6, rim: [0.8, 3] }); for (const s of SIDES) { T.rod(lp, F, [s * 9, 36, 16], [s * 10, 38, 20], 1.4, STEEL); T.drum(lp, F, [s * 10, 38, 19], [s * 10, 37, 25], 3, 3.9, (x, y, z, f) => { put(tone(DARK, 0.1)); if (f > 1 && z > 23.6) put(CHROME); if (f === 1) { put(K.lampCol); over(WHITE, 0.3 + 0.6 * b.lamp); } }); }
      // tanks along the belly, fins, the screw inside its ring
      const tk = part({ join: 0.8, rim: [0.8, 3] }); for (const s of SIDES) { T.drum(tk, F, [s * 14, 9.6, -20], [s * 14, 9.6, 12], 4.4, 4.4, (x, y, z, f) => { put(tone(K.fur, -0.12)); if (f > 1) over(DARK, 1 - ss(abs(abs(z + 4) - 9), 0.8, 1.2)); }); T.ball(tk, F, [s * 14, 9.6, 12], [4.4, 4.4, 4], K.alt); T.ball(tk, F, [s * 14, 9.6, -20], [4.4, 4.4, 4], K.alt); }
      const fin = part({ join: 0.8, rim: [0.8, 3], kin: 'body' }); for (const s of SIDES) T.hullOf(fin, F, [[s * 6, -40], [s * 6, -26], [s * 21, -36], [s * 21, -43]], 22, [[s * 6, -40], [s * 6, -26], [s * 20.6, -36], [s * 20.6, -43]], 24, (x, y, z) => { put(K.alt); T.seam(z + 38.6, 0.15, tone(K.alt, -0.4)); }); T.prism(fin, F, [[-42, 26], [-26, 30], [-36, 45], [-43, 45]], 1.2, (x, y, z) => { put(K.alt); T.seam(z + 38.4, 0.15, tone(K.alt, -0.4)); if (y > 42) put(WHITE); }, { noShadow: true });
      T.drum(part({ join: 0.5, rim: [0.8, 3] }), F, [0, 23, -48], [0, 23, -37], 2.2, 3.4, DARK); for (let i = 0; i < 3; i++) T.prism(part({ join: 0.4, rim: [0.8, 3] }), F.sub(0, 23, -46, 0, 0, b.rotor + i * TAU / 3), [[-1.1, 1.6], [0.7, 1.6], [1.3, 10], [-0.5, 10]], 2.3, [214, 160, 74], { noShadow: true }); const gd = part({ join: 0.4, rim: [0.8, 3] }); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, c = (i + 1) / 14 * TAU, r = 11.6; T.rod(gd, F, [cos(a) * r, 23 + sin(a) * r, -46], [cos(c) * r, 23 + sin(c) * r, -46], 1.2, K.alt); }
      // two arms that can grab
      for (const s of SIDES) { const p = part({ join: 0.7, rim: [0.8, 3] }), w = b.arm, e = [s * 17, 13 + 6 * w, 28], h = [s * (11 + 3 * w), 11 + 15 * w + sin(b.t * 2 + s) * 0.8, 40 + 2 * w], c = 2.8 - 1.5 * abs(sin(b.t * 2.2)) * w; T.ball(p, F, [s * 13, 13, 17], 3.2, DARK); T.rod(p, F, [s * 13, 13, 17], e, 2, STEEL); T.rod(p, F, [s * 13.6, 16, 18], [e[0], e[1] + 2.6, e[2] - 1], 0.8, CHROME); T.ball(p, F, e, 2.8, K.alt); T.rod(p, F, e, h, 1.8, STEEL); T.ball(p, F, h, 2, DARK); for (const k of SIDES) { T.rod(p, F, h, [h[0] + k * (c + 1), h[1], h[2] + 3.6], 1.2, DARK); T.rod(p, F, [h[0] + k * (c + 1), h[1], h[2] + 3.6], [h[0] + k * c * 0.5, h[1], h[2] + 7], 1.1, DARK, 0.7); } }
    } });

  const names = Object.keys(S).filter((k) => S[k].kind === 'vehicle');
  g.CatVehicles = { rest, names, under, props, add(name, o) { add2(name, o); names.push(name); } }; // titanic.js adds one of its own
  if (typeof module !== 'undefined') module.exports = g.CatVehicles;
})(typeof globalThis !== 'undefined' ? globalThis : window);
