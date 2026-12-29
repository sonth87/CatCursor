'use strict';
/* The Titanic. Behind the pointer she is a ship like any other; left alone she does not sleep but tells her story: she drops back a little and
 * steams on slowly, an iceberg comes up ahead and she runs into it, rockets go up, the boats are lowered and row off, she goes down by the bow,
 * breaks in two and sinks, the boats row about among what floats, and in the end she comes sailing in again.
 *
 * When the pointer calls after she is lost, she comes up again in one piece: bow first out of the sea, up to her last funnel, then the bow
 * falls and slaps the water.
 *
 * pose.veh.rise: seconds into that, 0 when she is not rising; hitX, hitZ, hitH: from her to where the bow hit the water, and its heading then.
 * pose.veh.tale: seconds into the story, 0 when there is none; back: how far she has dropped back; gone 0..1: the story is being left.
 * Everything in it follows from the time alone, so the desktop, the studio and the tests all see the same. Drawn in the axes of vehicles.js, +z ahead.
 */
(function (g) {
  const Kit = g.CritterKit, Cars = g.CatVehicles; if (!Kit || !Cars) return;
  const { V, mix, clamp, ss, project, css, blendRgb, tone, rgb, put, over, part, num } = Kit.kit, { sin, cos, abs, min, max, PI, hypot, atan2, pow, floor } = Math, TAU = PI * 2, SIDES = [1, -1];
  const SE = sin(g.CatRig.ELEVATION), CE = cos(g.CatRig.ELEVATION), frac = (v) => v - floor(v), hash = (n) => frac(sin(n * 127.1 + 11.7) * 43758.5453), step = (t, a, b) => ss(t, a, b), hump = (t, a, b, c, d) => ss(t, a, b) * (1 - ss(t, c, d));
  const D = 64, CUT = -14, WIDE = 1.4, /* the real one is slimmer still, but at this size she looked like a plank */ WHITE = [255, 255, 255], INK = [38, 36, 42], TEAK = [208, 168, 118], KEEL = [158, 52, 44], BRONZE = [206, 156, 78], DARK = [52, 42, 46];

  // ================================================================ the story, second by second
  const T = { ice: 6, hit: 15, boats: 20, crack: 40, end: 74, again: 4 }, clock = (t) => (t < T.end ? t : T.again + (t - T.end) % (T.end - T.again));
  function story(time) {
    const t = clock(time), leaving = step(t, T.end - 5, T.end - 3.2), back = 34 * step(t, 0.2, 4) + 26 * (1 - step(t, T.end - 3.2, T.end)) * step(t, T.end - 5, T.end - 3.3);
    const sunk = t > 54.8 && t < T.end - 3.3, home = t >= T.end - 3.3, wreck = home ? 0 : 1, shake = wreck * hump(t, T.hit, T.hit + 0.08, T.hit + 0.3, T.hit + 1.6), late = t - T.crack;
    const down = wreck * (0.05 * step(t, 17, 22) + 0.12 * step(t, 21, 33) + 0.19 * step(t, 32, T.crack)), half = wreck * late > 0 ? late : 0;
    return {
      t, back, ship: home ? step(t, T.end - 3.3, T.end - 1) : sunk ? 0 : 1, speed: home ? 0.2 : 0.17 * (1 - step(t, T.hit, T.hit + 0.7)), smoke: home ? 0.6 : 0.6 * (1 - step(t, T.hit + 1, T.hit + 6)), steam: wreck * hump(t, T.hit + 0.6, T.hit + 2, 27, 32),
      lamp: home ? 1 : t < 36 ? 1 : t > T.crack ? 0 : sin(t * 31) * sin(t * 17) > -0.1 ? 1 - 0.5 * step(t, 36, T.crack) : 0.1,
      trim: -down, dy: -9 * down / 0.36 + shake * 1.6 * sin(t * 47), roll: shake * 0.09 * sin(t * 21) - wreck * 0.07 * step(t, 18, 30), kick: -4 * wreck * hump(t, T.hit, T.hit + 0.15, T.hit + 0.6, T.hit + 3), half,
      // from the crack on each half goes its own way: the bow dives, the stern falls back, fills, stands up and slides under
      bow: { pitch: -0.85 * step(half, 0.2, 5), dy: -4 * step(half, 0, 1) - 92 * pow(step(half, 0.6, 7), 1.3), dz: 5 * step(half, 0, 3) },
      stern: { pitch: half ? 0.38 * step(half, 0.1, 1.15) + 0.05 * hump(half, 1, 1.2, 1.3, 2.2) - 1.42 * step(half, 2.6, 7.6) : 0, dy: -3 * step(half, 0.6, 1.2) - 9 * step(half, 3, 7.6) - 88 * pow(step(half, 8.6, 15.4), 1.5) + (half > 7 ? 1.4 * sin(half * 3) : 0), dz: -5 * step(half, 0, 2) },
      ice: t > T.ice && !home ? { x: -4 - 5 * step(t, T.hit, 34), z: 78 + max(0, T.hit - t) * 9.5 + 9 * step(t, T.hit, 36), alpha: step(t, T.ice, T.ice + 2.6) * (1 - leaving), rock: 0.05 * sin(t * 0.9) + shake * 0.12 * sin(t * 13) } : null,
      sea: 1 - leaving, wreck,
    };
  }
  // broken or gone, and not yet sailing in again
  const lost = (time) => { const t = clock(time); return t > T.crack && t < T.end - 3.3; };
  // ================================================================ up from the deep. First what is left of the wreck slips under (dive)
  const RISE = { dive: 0.5, top: 1.5, hit: 2.05, end: 3.9 };
  function surfacing(r) {
    const whole = r >= RISE.dive, up = clamp((r - RISE.dive - 0.12) / (RISE.top - RISE.dive - 0.12), 0, 1), out = 1 - pow(1 - up, 2.1), fall = pow(clamp((r - RISE.top) / (RISE.hit - RISE.top), 0, 1), 2.2), s = max(0, r - RISE.hit), still = 1 - ss(s, 1.1, RISE.end - RISE.hit);
    const after = s > 0 ? 1 : 0, rock = still * Math.exp(-2.1 * s);
    return { whole, dive: ss(r, 0, RISE.dive), out, fall, since: r - RISE.hit, float: after * ss(s, 0, 0.7), pitch: after ? -0.12 * rock * cos(8 * s) : mix(1.12 - 0.08 * out, -0.12, fall), y: after ? -4.5 * rock * cos(6.5 * s) : mix(mix(-98, 14, out), -4.5, fall), roll: (after ? 0.07 * rock * sin(9 * s) : 0.05 * sin(r * 6) * (1 - fall)) };
  }
  // side, davit, when it is lowered, where it rows to
  const BOATS = [[1, 23, 20, 42, 34], [-1, 23, 21.5, -42, 38], [1, -24, 23, 47, -12], [-1, -24, 24.4, -45, -18], [1, 7, 27, 33, -48], [-1, 7, 28.4, -31, -54]], LOWER = 3;
  function boatAt(i, t) {
    const [s, z, t0, tx, tz] = BOATS[i], u = t - t0; if (u < 0) return null;
    const at = (v) => { const e = ss(v, 0, 11), r = 7 * ss(v, 7, 13), a = 0.24 * v * s + i; return [mix(s * (3.2 + 10.4 * WIDE), tx, e) + r * sin(a), mix(z, tz, e) + r * cos(a)]; }, w = u - LOWER, [x, zz] = at(w), [a, b] = at(w + 0.25), turn = ss(w, 0, 2.2);
    return { x, z: zz, y: 27 * (1 - ss(u, 0, LOWER)), h: Kit.wrap(atan2(a - x, b - zz)) * turn, down: w > 0, row: w > 0.3 ? 1 : 0, s, davit: z, i };
  }

  // ================================================================ the ship. Two halves, flush until she breaks
  const cutFace = (x, y, z, f) => f > 1 && abs(z - CUT) < 0.3;
  function inside(x, y) { // what the break lays open: decks, bulkheads, cabins
    put(DARK); const v = (y + 8) / 4.3, u = x / 4.6 + 20, r = hash(floor(v) * 7 + floor(u) * 3); over([[214, 168, 110], [150, 92, 74], [120, 112, 118]][floor(r * 3)], 0.55); over([232, 222, 204], 1 - ss(abs(frac(v) - 0.5) - 0.4, -0.06, 0.02) < 0.5 ? 0.9 : 0); over(INK, 0.6 * (1 - ss(abs(frac(u) - 0.5), 0.04, 0.09)));
  }
  const slim = (l, k) => l.map(([x, z]) => [x * k, z]), FUNNELS = [26, 10.5, -5, -21];
  const [UP, LOW, AFT, AFTLOW] = [[[-10.5, CUT], [-10.5, 24], [-7.6, 44], [0, 64], [7.6, 44], [10.5, 24], [10.5, CUT]], [[-9.4, CUT], [-9.4, 22], [-5.4, 42], [0, 61], [5.4, 42], [9.4, 22], [9.4, CUT]],
    [[10.5, CUT], [10.5, -44], [7, -57], [0, -62], [-7, -57], [-10.5, -44], [-10.5, CUT]], [[9.4, CUT], [9, -40], [4, -52], [0, -54], [-4, -52], [-9, -40], [-9.4, CUT]]].map((l) => slim(l, WIDE));
  function make(q, T2, K, paint, b) {
    const tale = q.story = b.tale > 0 ? story(b.tale) : null, up = q.up = b.rise > 0 ? surfacing(b.rise) : null, st = up && up.whole ? null : tale; q.k = tale ? 1 - ss(b.gone, 0, 1) : 0; const k = st ? (up ? 1 : q.k) : 0, solo = { join: 0.6, rim: [0.8, 3] }, lit = st ? mix(1, st.lamp, k) * 0.9 : (0.35 + 0.4 * b.lamp) * (up ? ss(b.rise, RISE.dive + 0.3, RISE.hit) : 1), sink = up && !up.whole ? -105 * up.dive : 0;
    const F = st ? q.F.sub(0, st.dy * k, st.kick * k, 0, -st.trim * k, st.roll * k) : up ? q.F.sub(0, up.y, 0, 0, -up.pitch, up.roll) : q.F, halfOf = (h) => (st && st.half ? F.sub(0, 6 + h.dy * k + sink, CUT + h.dz * k, 0, -h.pitch * k, 0).sub(0, -6, -CUT, 0, 0, 0) : F), Fb = halfOf(st && st.bow), Fs = halfOf(st && st.stern);
    q.Fb = Fb; q.Fs = Fs; q.shipAlpha = st ? mix(1, st.ship, k) : 1; if (q.shipAlpha < 0.01) { T2.rod(q.main, q.G0, [0, 1, 0], [0, 1, 0.1], 0.1, INK); q.sk.drowned = true; return; } // the grid wants something to measure
    if (st || up) { const [x, y, z] = q.B.roof, s = q.sk; s.head = Fb.at(x, y, z); s.crown = Fb.at(x, y + 14, z); s.headAxes = { x: Fb.X, y: Fb.Y, z: Fb.Z }; s.earL = { base: s.head, tip: s.head }; s.earR = s.earL; s.drowned = s.head.y < 4; } // what she wears stands on the bridge
    const glow = blendRgb(K.lampCol, [255, 206, 110], 0.35), pane = blendRgb(tone(K.glass, -0.45), glow, lit), white = K.alt, line = tone(white, -0.24);
    const hole = (d) => { over(tone(K.fur, 0.35), 0.5 * (1 - ss(d, 0.8, 1.2))); over(pane, 1 - ss(d, 0.45, 0.8)); };
    const hull = (x, y, z, f) => {
      if (f === 1) { put(TEAK); over(tone(TEAK, -0.3), 1 - ss(abs(frac(x / 2.4) - 0.5), 0.05, 0.12)); return; } if (cutFace(x, y, z, f)) return inside(x, y);
      paint(x, y, z); if (y < 2.4) over(KEEL, 1 - ss(y, 1.8, 2.4)); if (y > 14.4) { over([226, 184, 92], 1 - ss(abs(y - 14.8), 0.25, 0.5)); over(white, ss(y, 15.1, 15.5)); }
      if (f > 1) for (const r of [7.2, 11.2]) if (abs(y - r) < 1.4 && abs(z) < 54) hole(hypot((frac(z / 4.4 + (r > 8 ? 0.5 : 0)) - 0.5) * 4.4, y - r));
    };
    const keel = (x, y, z, f) => { if (cutFace(x, y, z, f)) return inside(x, y); put(KEEL); over(tone(KEEL, -0.3), 1 - ss(abs(frac(y / 4) - 0.5), 0.04, 0.1)); };
    const windows = (y0, h, gap) => (x, y, z, f) => {
      if (cutFace(x, y, z, f)) return inside(x, y); if (f === 2) { put(TEAK); over(tone(TEAK, -0.28), 1 - ss(abs(frac(x / 2.2) - 0.5), 0.05, 0.12)); return; }
      put(white); over(line, 1 - ss(abs(y - y0 - h + 0.4), 0.2, 0.5)); const u = f < 2 ? z : x, d = max(abs(frac(u / gap) - 0.5) * gap - gap * 0.27, abs(y - y0 - h * 0.46) - h * 0.2); over(pane, 1 - ss(d, -0.1, 0.35));
    };
    const bowPart = q.main, aftPart = part({ join: 0.8, rim: [0.8, 3], kin: 'body' }), tops = part({ join: 0.7, rim: [0.8, 3], kin: 'body' }), topsAft = part({ join: 0.7, rim: [0.8, 3], kin: 'body' }), rig = part({ join: 0.3, rim: null });
    T2.hullOf(bowPart, Fb, slim(LOW, 0.7), -8, LOW, 0, keel); T2.hullOf(bowPart, Fb, LOW, 0, UP, 17, hull, { rise: 3.4, long: 64 });
    T2.hullOf(aftPart, Fs, slim(AFTLOW, 0.7), -8, AFTLOW, 0, keel); T2.hullOf(aftPart, Fs, AFTLOW, 0, AFT, 17, hull);
    // each deck runs over the place where she will break
    const deck = (z0, z1, w, y, h, gap, trim) => { const c = windows(y, h, gap); if (z1 > CUT) T2.box(tops, Fb, -w, y, max(z0, CUT), w, y + h, z1, c, { top: [0, trim, 0] }); if (z0 < CUT) T2.box(topsAft, Fs, -w, y, z0, w, y + h, min(z1, CUT), c); };
    deck(-41, 36, 9.2 * WIDE, 17, 5.2, 3.2, 0.6); deck(-36, 33, 8 * WIDE, 22.2, 4.4, 4, 0.8);
    T2.box(tops, Fb, -9.6 * WIDE, 26.6, 27, 9.6 * WIDE, 30.6, 32, windows(26.6, 4, 2.6)); T2.box(topsAft, Fs, -6.4 * WIDE, 17, -57, 6.4 * WIDE, 20.4, -46, windows(17, 3.4, 3.4));
    FUNNELS.forEach((z, i) => { const A = z > CUT ? Fb : Fs; T2.drum(part(solo), A, [0, 26, z], [0, 26 + 22 * q.wheel, z - 3.6 * q.wheel], 5.6, 5.1, (x, y0, zz, f) => { const y = 26 + (y0 - 26) / q.wheel; if (f === 1) { put(INK); return; } put(K.inner); over(tone(K.inner, -0.25), 1 - ss(abs(y - 31), 0.2, 0.6)); over(INK, ss(y, 40.2, 40.8)); }, { n: 12 }); });
    // masts with their stays, davits, the boats that have not gone yet, rails at bow and stern
    const spar = (p, A, a, c, r, col) => T2.rod(p, A, a, c, r, col), wood = [168, 122, 78];
    spar(rig, Fb, [0, 18, 46], [0, 62, 43], 0.9, wood); spar(rig, Fs, [0, 18, -47], [0, 58, -50], 0.9, wood); T2.box(rig, Fb, -1.6, 38, 43.6, 1.6, 41, 46.4, white, { noShadow: true });
    spar(rig, Fs, [0, 20, -60], [0, 28, -63], 0.5, wood);
    T2.prism(rig, Fs, [[-63, 24], [-63, 28], [-69 , 27.4 + sin(b.t * 5)], [-69, 23.4 + sin(b.t * 5)]], 0.3, (x, y) => { put([206, 44, 48]); over(WHITE, 1 - ss(abs(y - 25.8), 0.3, 0.7)); }, { noShadow: true });
    BOATS.forEach(([s, z, t0]) => { const A = z > CUT ? Fb : Fs; for (const e of [-4, 4]) spar(rig, A, [s * 9 * WIDE, 26.6, z + e], [s * (1 + 10.4 * WIDE), 30.6, z + e], 0.35, white); if (!st || st.t < t0 || k < 0.4 || !st.wreck) { T2.ball(part({ join: 0.4, rim: [0.8, 3] }), A, [s * 10.4 * WIDE, 28, z], [2.4, 1.8, 5.6], (x, y) => { put(WHITE); over([224, 220, 210], ss(y, 0.25, 0.4)); }); } });
    for (const s of SIDES) { spar(rig, Fb, [s * 7.6 * WIDE, 21, 45], [0, 24, 63], 0.35, white); spar(rig, Fs, [s * 7 * WIDE, 20.4, -57], [0, 20.8, -62], 0.35, white); }
    // screws and rudder: only seen when she stands on her head
    if (st && st.trim * k < -0.1) { const p = part(solo); for (const x of [-6 * WIDE, 0, 6 * WIDE]) { const M = Fs.sub(x, -4.4, x ? -47 : -52, 0, 0, b.t * 5 * st.lamp); T2.rod(p, M, [0, 0, 0], [0, 0, 6], 1, BRONZE); for (let i = 0; i < 3; i++) T2.box(p, M.sub(0, 0, 0, 0, 0, i * TAU / 3), -1.1, 0, -0.5, 1.1, 4.4, 0.5, BRONZE, { noShadow: true }); } T2.box(p, Fs, -0.6, -8, -58, 0.6, 1, -54, KEEL, { noShadow: true }); }
  }

  // ================================================================ what is not the ship: small solids, flat sides, far ones first
  const LIGHT = [-0.42, 0.74, 0.52], EDGE = '#F6F6F3';
  function solid(ctx, faces, edge, ink, wide = 2.6) { // faces: [points in the world, colour]
    const c = { x: 0, y: 0, z: 0 }; let n = 0; for (const [P] of faces) for (const v of P) { c.x += v.x; c.y += v.y; c.z += v.z; n++; } c.x /= n; c.y /= n; c.z /= n;
    const seen = []; for (const [P, col] of faces) {
      const [a, b, d] = P, ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = d.x - a.x, vy = d.y - a.y, vz = d.z - a.z; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = hypot(nx, ny, nz) || 1, o = (a.x - c.x) * nx + (a.y - c.y) * ny + (a.z - c.z) * nz < 0 ? -1 / l : 1 / l; nx *= o; ny *= o; nz *= o;
      if (ny * SE + nz * CE < 0.01) continue; const li = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2], q = P.map(project); seen.push([q.reduce((s, v) => s + v.depth, 0) / q.length, q, tone(col, li > 0.4 ? (li - 0.4) * 0.5 : (li - 0.4) * 0.34)]);
    }
    seen.sort((a, b) => a[0] - b[0]); const path = (q) => { q.forEach((v, i) => (i ? ctx.lineTo(v.x, v.y) : ctx.moveTo(v.x, v.y))); ctx.closePath(); }; ctx.lineJoin = 'round';
    for (const [w, col] of [[wide * 2 * edge + 1.6, EDGE], [1.8, ink]]) { ctx.beginPath(); for (const s of seen) path(s[1]); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); }
    for (const [, q, col] of seen) { ctx.beginPath(); path(q); ctx.fillStyle = ctx.strokeStyle = css(col); ctx.lineWidth = 0.6; ctx.fill(); ctx.stroke(); }
  }
  const dot = (ctx, p, r, ry = r) => { ctx.beginPath(); ctx.ellipse(p.x, p.y, max(0.1, r), max(0.1, ry), 0, 0, TAU); ctx.fill(); };
  function ring(ctx, G, x, z, rx, rz, h = 0) { ctx.beginPath(); for (let i = 0; i < 28; i++) { const a = i / 28 * TAU, u = cos(a) * rx, v = sin(a) * rz, p = project(G.at(x + u * cos(h) + v * sin(h), 0, z - u * sin(h) + v * cos(h))); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); } ctx.closePath(); }
  function iceberg(ctx, q, ice, a) {
    const G = q.G0.sub(ice.x, 0, ice.z, 0.4, ice.rock, ice.rock * 0.7), N = 9, lay = (r, y, k, ox = 0, oz = 0) => Array.from({ length: N }, (_, i) => { const w = i / N * TAU + k * 0.2, e = r * (0.78 + 0.4 * hash(i * 1.7 + k * 5)); return G.at(ox + cos(w) * e, y * (0.86 + 0.28 * hash(i + k * 9)), oz + sin(w) * e); });
    ctx.globalAlpha = a * 0.32; ctx.fillStyle = '#6FC3E8'; ring(ctx, G, 0, 0, 27, 25); ctx.fill(); ctx.globalAlpha = a * 0.7; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.4; for (const u of [frac(q.b.t * 0.3), frac(q.b.t * 0.3 + 0.5)]) { ctx.globalAlpha = a * 0.7 * (1 - u) * ss(u, 0, 0.2); ring(ctx, G, 0, 0, 20 + 12 * u, 19 + 11 * u); ctx.stroke(); }
    ctx.globalAlpha = a; const ICE = [214, 238, 249], BLUE = [160, 212, 236], A = lay(20, 0, 1).map((v) => V(v.x, max(0, v.y), v.z)), B = lay(16.5, 13, 2), C = lay(9.5, 29, 3, -2, 1), top = G.at(-4, 45, 2), faces = [];
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; for (const [P, R, c] of [[A, B, BLUE], [B, C, ICE]]) { faces.push([[P[i], P[j], R[j]], i % 3 ? c : tone(c, 0.3)], [[P[i], R[j], R[i]], i % 2 ? c : tone(c, -0.05)]); } faces.push([[C[i], C[j], top], [240, 250, 255]]); }
    solid(ctx, faces, q.edge, '#6FA9C6');
  }
  const COATS = [[196, 72, 64], [70, 96, 150], [92, 132, 92], [226, 178, 84], [128, 84, 130], [88, 80, 84]];
  function lifeboat(ctx, q, o, a) {
    const lean = 0.05 * sin(q.b.t * 1.7 + o.i), G = q.G0.sub(o.x, o.y + (o.down ? 0.5 * sin(q.b.t * 2 + o.i) : 0), o.z, o.h, 0, lean), out = [[0, 8.4], [2.7, 4], [3, -2.6], [1.6, -7.4], [-1.6, -7.4], [-3, -2.6], [-2.7, 4]], n = out.length, hi = out.map(([x, z]) => G.at(x, z > 7 ? 5.2 : 4, z)), lo = out.map(([x, z]) => G.at(x * 0.7, 0, z * 0.84));
    ctx.globalAlpha = a; if (o.down) { ctx.globalAlpha = a * 0.3; ctx.fillStyle = '#6FC3E8'; ring(ctx, G, 0, 0, 7, 12); ctx.fill(); const u = frac(q.b.t * 0.5 + o.i * 0.3); ctx.globalAlpha = a * 0.8 * (1 - u); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.1; ring(ctx, G, 0, -2, 4 + 6 * u, 9 + 6 * u); ctx.stroke(); ctx.globalAlpha = a; }
    else { const A = o.davit > CUT ? q.Fb : q.Fs; ctx.strokeStyle = '#6B6570'; ctx.lineWidth = 0.8; for (const e of [-4, 4]) { const p = project(A.at(o.s * (1 + 10.4 * WIDE), 30.6, o.davit + e)), r = project(G.at(0, 4, e)); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(r.x, r.y); ctx.stroke(); } }
    // oars under the people: a stroke forward in the air, a stroke back in the water
    const w = q.b.t * 2.8 + o.i * 1.3, oars = (s) => { ctx.lineCap = 'round'; for (const z of [2.4, -3]) { const reach = 0.55 * cos(w), up = max(0, sin(w)) * 3, p = project(G.at(s * 1.6, 5, z)), e = project(G.at(s * 9.4, 0.3 + up, z + reach * 7)), m = { x: mix(p.x, e.x, 0.72), y: mix(p.y, e.y, 0.72) }; ctx.strokeStyle = '#8A6238'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(e.x, e.y); ctx.stroke(); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(e.x, e.y); ctx.stroke(); if (up < 0.4) { ctx.fillStyle = '#FFFFFF'; dot(ctx, e, 1.6, 0.9); } } };
    const near = G.X.z > 0 ? 1 : -1; if (o.row) oars(-near);
    solid(ctx, [...out.map((_, i) => { const j = (i + 1) % n; return [[lo[i], lo[j], hi[j], hi[i]], [250, 247, 240]]; }), [hi, [150, 104, 66]]], q.edge * 0.8, '#5A4A44', 1.9);
    ctx.strokeStyle = '#C9503F'; ctx.lineWidth = 0.9; ctx.beginPath(); hi.forEach((v, i) => { const p = project(v); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }); ctx.closePath(); ctx.stroke();
    const crew = [[0, 4.6], [1.1, 1.2], [-1.1, 0.4], [1, -2.6], [-1, -3.4], [0, -5.8]].map(([x, z], i) => ({ p: G.at(x, 4.4, z), i })).sort((u, v) => u.p.z - v.p.z);
    for (const { p, i } of crew) { const nod = o.row ? 0.5 * cos(w + (i % 2)) : 0, body = project(V(p.x, p.y + 0.8, p.z)), head = project(V(p.x + nod * G.Z.x, p.y + 3.6, p.z + nod * G.Z.z)); ctx.fillStyle = css(COATS[(i + o.i * 2) % 6]); dot(ctx, body, 1.7, 2); ctx.fillStyle = '#F1C9A5'; dot(ctx, head, 1.25); ctx.fillStyle = css(tone(COATS[(i * 5 + o.i) % 6], -0.4)); ctx.beginPath(); ctx.ellipse(head.x, head.y - 0.4, 1.35, 1.1, 0, PI, TAU); ctx.fill(); }
    if (o.row) oars(near);
  }
  function flotsam(ctx, q, i, a) { // planks, a lifebelt, a chest, a chair
    const t = q.story.t - 41.4 - hash(i * 3.1) * 7, G0 = q.G0; if (t < 0) return; const x = (hash(i * 7.7) - 0.5) * 46, z = -56 + 98 * hash(i * 2.3) + 3 * sin(t * 0.3 + i), G = G0.sub(x, 0.5 * sin(q.b.t * 1.9 + i), z, hash(i) * 6 + 0.12 * t, 0, 0.1 * sin(q.b.t * 1.3 + i)), k = ss(t, 0, 0.5), quad = (x0, z0, x1, z1, y0, y1, c) => { const C = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]].map((v) => G.at(...v.map((e) => e * k))); solid(ctx, [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]].map((f) => [f.map((e) => C[e]), c]), q.edge * 0.5, '#5A4632', 1.6); };
    ctx.globalAlpha = a * 0.55; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1; const u = frac(q.b.t * 0.45 + i * 0.37); ctx.globalAlpha = a * 0.6 * (1 - u); ring(ctx, G, 0, 0, 3 + 6 * u, 3 + 6 * u); ctx.stroke(); ctx.globalAlpha = a;
    const kind = i % 4; if (kind === 0) quad(-1.2, -5, 1.2, 5, -0.4, 0.8, TEAK); else if (kind === 1) { ctx.lineWidth = 2.4; for (let j = 0; j < 8; j++) { ctx.strokeStyle = j % 2 ? '#D8453A' : '#FFFFFF'; ctx.beginPath(); for (let m = 0; m <= 4; m++) { const w = (j + m / 4) / 8 * TAU, p = project(G.at(cos(w) * 3 * k, 0.8, sin(w) * 3 * k)); m ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); } ctx.stroke(); } } else if (kind === 2) quad(-2.4, -1.7, 2.4, 1.7, -0.6, 3, [142, 92, 58]); else { quad(-1.6, -3, 1.6, 3, 0, 0.8, [226, 206, 168]); quad(-1.6, -3.4, 1.6, -2.6, 0, 4.4, [226, 206, 168]); }
  }

  /* What is made of overlapping faces and outlines fades as one picture: drawn whole on a sheet of its own, then laid down see-through.
     c is its middle and r its reach, in the units it is drawn in. */
  let veil = null, veilCtx = null;
  function faded(ctx, a, c, r, draw) {
    if (a <= 0.004) return; const m = a < 0.995 && ctx.getTransform && typeof document !== 'undefined' && document.createElement ? ctx.getTransform() : null; if (!m) return draw(ctx, a);
    if (!veil) { veil = document.createElement('canvas'); veilCtx = veil.getContext('2d'); } const n = Math.ceil(2 * r * hypot(m.a, m.b)) + 2; if (!(n < 4096)) return draw(ctx, a);
    if (veil.width < n) veil.width = veil.height = n; const x = Math.round(m.a * c.x + m.c * c.y + m.e - n / 2), y = Math.round(m.b * c.x + m.d * c.y + m.f - n / 2);
    veilCtx.setTransform(1, 0, 0, 1, 0, 0); veilCtx.clearRect(0, 0, veil.width, veil.height); veilCtx.setTransform(m.a, m.b, m.c, m.d, m.e - x, m.f - y); veilCtx.save(); draw(veilCtx, 1); veilCtx.restore();
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.drawImage(veil, 0, 0, n, n, x, y, n, n); ctx.restore();
  }
  // the iceberg, the boats and what floats: what lies behind her is drawn before her, the rest after
  function around(ctx, q, front) {
    const st = q.story; if (!st) return; const { G0, k } = q, A = q.a0 * k * st.sea, list = [];
    const put2 = (x, z, f) => { const e = clamp(z, -60, 62), over2 = q.up && q.up.whole || q.shipAlpha > 0.02 && !st.half ? G0.at(x, 0, z).z > G0.at(0, 0, e).z : st.half && st.half < 15 ? G0.at(x, 0, z).z > G0.at(0, 0, e).z : true; if (over2 === front) list.push([G0.at(x, 0, z).z, f]); };
    if (st.ice) put2(0, st.ice.z, () => faded(ctx, q.a0 * k * st.ice.alpha, project(G0.at(st.ice.x, 18, st.ice.z)), 62 * q.size, (c, a) => iceberg(c, q, st.ice, a)));
    if (st.wreck) { for (let i = 0; i < 11; i++) if (st.t > 41.4) { const x = (hash(i * 7.7) - 0.5) * 46, z = -56 + 98 * hash(i * 2.3); put2(x, z, () => flotsam(ctx, q, i, A)); } BOATS.forEach((_, i) => { const o = boatAt(i, st.t); if (o) put2(o.x, o.z, () => faded(ctx, A, project(G0.at(o.x, o.y + 3, o.z)), 30 * q.size, (c, a) => lifeboat(c, q, o, a))); }); }
    list.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f());
  }
  function under(ctx, q) {
    const { b, G0, size } = q, st = q.story, a0 = q.a0 = ctx.globalAlpha, sea = a0 * q.shipAlpha * (q.up ? q.up.float : 1); q.edge = q.style.outlineWidth == null ? 1 : num(q.style.outlineWidth, 1, 0, 2.2);
    ctx.fillStyle = '#6FC3E8'; for (const [x, z] of [[23, 74], [19, 68]]) { ctx.globalAlpha = sea * 0.22; ring(ctx, G0, 0, 0, x, z); ctx.fill(); }
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.3; for (let i = 0; i < 2; i++) { const u = frac(b.t * 0.35 + i / 2); ctx.globalAlpha = sea * 0.6 * (1 - u) * ss(u, 0, 0.2) * (1 - 0.8 * min(1, b.speed * 3)); ring(ctx, G0, 0, 0, 12 * WIDE + 9 * u, 65 + 9 * u); ctx.stroke(); }
    // steaming on slowly she stands still on the desktop, so her wake has to run off by itself
    if (st && !(b.trail && b.trail.length)) { const way = [], yaw = q.p.root.yaw || 0, s = max(st.speed, b.speed), run = b.t * 26 / 7; if (s > 0.03) for (let i = 0; i < 17; i++) { const n = floor(run) - i, d = (run - n) * 7; way.push({ x: -sin(yaw) * d, z: -cos(yaw) * d, a: d / 118, h: yaw, s: min(0.42, s * 2.6), n, f: 1, k: 0 }); } b.trail = way; }
    ctx.globalAlpha = sea; Cars.under(ctx, q); surge(ctx, q, false); ctx.globalAlpha = a0; around(ctx, q, false); ctx.globalAlpha = a0 * q.shipAlpha;
  }

  const puff = (ctx, c, r, col, al) => { if (al < 0.01) return; ctx.globalAlpha = al; ctx.fillStyle = col; dot(ctx, c, r, r * 0.9); };
  function smoke(ctx, q) { // the fourth funnel only let air in: three of them smoke
    const { b, size, fluff } = q, st = q.story, k = q.k, yaw = q.p.root.yaw || 0, a0 = q.a0 * q.shipAlpha, coal = q.up && q.up.whole ? b.smoke * ss(b.rise, RISE.dive + 0.5, RISE.hit) : st ? mix(b.smoke, st.smoke, k) : b.smoke, steam = st ? st.steam * k : 0;
    const from = [2, 1, 0].map((i) => q.Fb.at(0, 27 + 22 * q.wheel, FUNNELS[i] - 3.8 * q.wheel)); if (from[2].y < 2) return;
    for (const o of from) for (let i = 0; i < 7; i++) {
      const u = frac(b.t * 0.62 + i / 7 + o.x * 0.01), n = floor(b.t * 0.62 + i / 7) * 7 + i, r = hash(n), d = 10 * u + (16 + 60 * b.speed) * u, c = project(V(o.x - sin(yaw) * d + (r - 0.5) * 7 * u, o.y + 30 * pow(u, 0.75), o.z - cos(yaw) * d)), R = mix(2.4, 9.5, pow(u, 0.8)) * size * (0.75 + 0.5 * r) * pow(fluff, 0.6), fade = pow(1 - u, 0.8) * ss(u, 0, 0.08);
      if (coal > 0.02) puff(ctx, c, R, r > 0.5 ? '#6C6970' : '#85828A', a0 * 0.62 * min(1, coal * 1.5) * fade); if (steam > 0.02) puff(ctx, c, R * 1.15, '#F4F6F8', a0 * 0.8 * steam * fade);
    }
  }
  function drops(ctx, q, x, z, t, n, wide, high, cols, seed, y0 = 2) { // thrown up once, falling back
    if (t < 0 || t > 2.2) return; for (let i = 0; i < n; i++) { const r = hash(i * 3.7 + seed), r2 = hash(i * 5.9 + seed), w = i / n * TAU + r, v = high * (0.5 + r2), y = y0 + v * t - 42 * t * t; if (y < 0) continue; const c = project(q.G0.at(x + cos(w) * wide * t * (0.4 + r), y, z + sin(w) * wide * t * (0.4 + r))); ctx.globalAlpha = q.a0 * q.k * (1 - ss(t, 1.4, 2.2)); ctx.fillStyle = cols[i % cols.length]; dot(ctx, c, (1 + 2 * r2) * q.size); }
  }
  // coming up: the sea boils over the place, water runs off her; then the bow comes down
  function surge(ctx, q, front) {
    const { b, G0, up, size } = q, a0 = q.a0, r = b.rise; if (!up || !up.whole) return; ctx.lineCap = 'round';
    const from = RISE.dive, boil = hump(r, from - 0.1, from + 0.25, RISE.top + 0.1, RISE.hit), z0 = clamp(-up.y / max(0.2, sin(max(0.2, up.pitch))), -60, 64) * cos(up.pitch), yaw = q.p.root.yaw || 0;
    if (!front) { // a pale patch of churned water, and rings running out
      ctx.fillStyle = '#A9E0F7'; ctx.globalAlpha = a0 * 0.55 * boil; ring(ctx, G0, 0, z0, 34 * ss(r, from - 0.1, from + 0.7), 38 * ss(r, from - 0.1, from + 0.7)); ctx.fill(); ctx.strokeStyle = '#FFFFFF'; for (let i = 0; i < 3; i++) { const u = frac(r * 1.1 + i / 3); ctx.globalAlpha = a0 * 0.8 * boil * (1 - u) * ss(u, 0, 0.15); ctx.lineWidth = 2.2 * (1 - 0.5 * u); ring(ctx, G0, 0, z0, 16 + 32 * u, 18 + 32 * u); ctx.stroke(); }
    } else if (boil > 0.01) {
      for (let i = 0; i < 30; i++) { const c = i / 30 + r * 1.5, u = frac(c), n = floor(c) * 30 + i, w = hash(n) * TAU, d = (10 + 13 * hash(n + 0.5) + 9 * u), p = project(G0.at(cos(w) * d, 11 * u * (1 - u) * 4 * hash(n + 0.7) * up.out, z0 + sin(w) * d)); puff(ctx, p, (1.6 + 3.4 * hash(n + 0.3)) * size, i % 3 ? '#FFFFFF' : '#BFE6F7', a0 * 0.95 * boil * (1 - u) * ss(u, 0, 0.12)); }
      // sheets of water off the deck and down her sides
      for (let i = 0; i < 44; i++) { const c = i / 44 + r * 1.7, u = frac(c), n = floor(c) * 44 + i, o = q.Fb.at((hash(n) < 0.5 ? -1 : 1) * 10 * WIDE * (0.7 + 0.35 * hash(n + 0.2)), 17 * hash(n + 0.4), mix(-20, 60, hash(n + 0.6))), y = o.y - 46 * u * u * size; if (o.y < 3 || y < 0) continue; const p = project(V(o.x, y, o.z)), e = project(V(o.x, y + (3 + 9 * u) * size, o.z)); ctx.globalAlpha = a0 * 0.9 * (1 - u) * (1 - ss(r, RISE.hit, RISE.hit + 0.2)); for (const [w, col] of [[2.6, '#8FD4F2'], [1.2, '#FFFFFF']]) { ctx.strokeStyle = col; ctx.lineWidth = w * size; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(e.x, e.y); ctx.stroke(); } }
    }
    const s = up.since; if (s < 0 || s > 1.75) return; // the slap: it stays where the bow fell, while she sails on
    const hx = b.hitX / size, hz = b.hitZ / size, H = G0.sub(hx * cos(yaw) - hz * sin(yaw), 0, hx * sin(yaw) + hz * cos(yaw), b.hitH ? Kit.wrap(b.hitH - yaw) : 0, 0, 0), out = 1 - pow(1 - min(1, s / 1.3), 2.2), dim = 1 - ss(s, 0.5, 1.6);
    if (!front) {
      ctx.fillStyle = '#D9F2FC'; ctx.globalAlpha = a0 * 0.75 * dim; ring(ctx, H, 0, 24, 20 + 34 * out, 46 + 26 * out); ctx.fill(); ctx.strokeStyle = '#FFFFFF';
      for (const lag of [0, 0.16, 0.34]) { const u = clamp((s - lag) / 1.25, 0, 1); if (u <= 0 || u >= 1) continue; const e = 1 - pow(1 - u, 2); ctx.globalAlpha = a0 * 0.95 * (1 - u); ctx.lineWidth = mix(5, 1.2, u) * size; ring(ctx, H, 0, 22, 16 + 56 * e, 44 + 48 * e); ctx.stroke(); }
    }
    const near = H.X.z >= 0 ? 1 : -1; // what flies up on her far side is behind her
    // two walls of water thrown out to the sides, highest at the bow, and a plume over the stem
    for (let i = 0; i < 150; i++) {
      const w = hash(i * 1.9 + 3), w2 = hash(i * 4.7 + 1), w3 = hash(i * 8.3 + 2), side = i % 2 ? 1 : -1, stem = i % 6 === 0, t = s - 0.07 * w3; if (t < 0 || side === near !== front) continue; const z = stem ? 58 + 8 * w : mix(-14, 60, pow(w, 0.7)), pow2 = stem ? 1.15 : mix(0.45, 1, ss(z, -14, 50)), v = pow2 * (62 + 54 * w2), y = 3 + v * t - 95 * t * t; if (y < 0) continue;
      const x = side * ((stem ? 3 : 10 * WIDE * (z > 40 ? 0.6 : 1)) + (stem ? 14 : 26 + 34 * w3) * t), p = project(H.at(x, y, z + (stem ? 34 : 9) * t * (0.5 + w))), R = (1.1 + 3 * w3 * w3) * size * (1 - 0.35 * t), a = a0 * (1 - ss(t, 0.75, 1.25)); puff(ctx, p, R + 0.9, '#8FD4F2', a * 0.9); puff(ctx, p, R, i % 5 ? '#FFFFFF' : '#CBEBF9', a);
    }
    for (let i = 0; i < 26; i++) { const w = hash(i * 3.1 + 6), side = i % 2 ? 1 : -1; if (side === near !== front) continue; const z = mix(-10, 64, w), p = project(H.at(side * (10 * WIDE * (z > 40 ? 0.6 : 1) + 30 * out * (0.5 + 0.7 * hash(i))), 1.5, z)); puff(ctx, p, (2.4 + 4.6 * hash(i + 0.4)) * size * (0.6 + 0.6 * out), '#FFFFFF', a0 * 0.85 * dim); }
  }
  function props(ctx, q) {
    const st = q.story, { b, G0, k, size, up } = q, whole = up && up.whole, a0 = q.a0, sea = a0 * q.shipAlpha; ctx.globalAlpha = sea; if (q.shipAlpha > 0.01) { if (!up || up.float > 0.5) Cars.props(ctx, q); ctx.strokeStyle = '#6B6872'; ctx.lineWidth = 0.6; ctx.globalAlpha = sea;
      for (const [F, a, c] of [[q.Fb, [0, 60, 43], [0, 22, 61]], [q.Fb, [0, 60, 43], [0, 31, 31]], [q.Fs, [0, 56, -50], [0, 27, -35]], [q.Fs, [0, 56, -50], [0, 21, -60]]]) { const u = F.at(...a), v = F.at(...c); if (u.y < 0 || v.y < 0) continue; const m = project(u), n = project(v); ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(n.x, n.y); ctx.stroke(); } smoke(ctx, q); }
    if (st && st.wreck && k > 0.01) {
      const t = st.t;
      // where a half goes under, the water boils
      if (!whole && q.shipAlpha > 0.5 && t > 24) for (const [F, z0, z1, on] of [[q.Fb, CUT, 62, 1 - step(st.half, 6, 8)], [q.Fs, -58, CUT, st.half ? step(st.half, 0.8, 1.6) * (1 - step(st.half, 14, 16)) : 0]]) {
        let at = null; for (let i = 0; i < 24; i++) { const u = F.at(0, 9, mix(z0, z1, i / 24)), v = F.at(0, 9, mix(z0, z1, (i + 1) / 24)); if (u.y > 0 !== v.y > 0) at = u; } if (!at || on < 0.02) continue;
        for (let i = 0; i < 16; i++) { const u = frac(b.t * 0.9 + i / 16), w = i * 2.4 + floor(b.t * 0.9 + i / 16), c = project(V(at.x + cos(w) * (7 * WIDE + 11 * u) * size, 1, at.z + sin(w) * (7 + 11 * u) * size)); puff(ctx, c, (1.4 + 2.6 * hash(w)) * size, i % 3 ? '#FFFFFF' : '#BFE6F7', a0 * k * on * 0.85 * (1 - u) * ss(u, 0, 0.15)); }
      }
      if (st.half > 12 && st.half < 22) for (let i = 0; i < 18; i++) { const u = frac(b.t * 0.8 + i / 18), w = i * 2.4 + floor(b.t * 0.8 + i / 18) * 3, c = project(G0.at(cos(w) * 15 * WIDE * hash(w), 5 * u, -18 + sin(w) * 15 * hash(w + 1))); puff(ctx, c, (1 + 3 * hash(w + 2)) * size, i % 2 ? '#FFFFFF' : '#CBEBF9', a0 * k * hump(st.half, 12, 13.5, 18, 22) * (1 - u)); }
    }
    surge(ctx, q, true); ctx.globalAlpha = a0; around(ctx, q, true);
    if (st && st.wreck && k > 0.01) {
      const t = st.t; drops(ctx, q, -2, 64, t - T.hit, 22, 22, 34, ['#E4F5FD', '#B9E0F2', '#FFFFFF'], 1, 14); drops(ctx, q, 0, CUT, st.half ? st.half : -1, 26, 26, 40, ['#FFD36B', '#FF9A3C', '#5A5058', '#FFFFFF'], 5, 16); drops(ctx, q, 0, -46, st.half ? st.half - 1.05 : -1, 30, 34, 38, ['#FFFFFF', '#BFE6F7', '#8FD4F2'], 9);
      for (const at of [19, 23.5, 28, 33]) { // distress rockets
        const u = t - at; if (u < 0 || u > 2.8) continue; const o = q.Fb.at(8 * WIDE, 31, 29), top = V(o.x + 5, o.y + 62 * size, o.z), rise = 1 - pow(1 - min(1, u / 0.9), 2), c = project(V(mix(o.x, top.x, rise), mix(o.y, top.y, rise), o.z));
        if (u < 0.9) { for (let i = 0; i < 6; i++) { const e = max(0, rise - i * 0.05), p = project(V(mix(o.x, top.x, e), mix(o.y, top.y, e), o.z)); puff(ctx, p, 1.9 - i * 0.24, i ? '#FFC766' : '#FFFFFF', a0 * k * (1 - i / 7)); } continue; }
        const e = (u - 0.9) / 1.9; ctx.lineCap = 'round'; for (let i = 0; i < 14; i++) { const w = i / 14 * TAU + at, r = (6 + 17 * pow(e, 0.5)) * size * (0.75 + 0.4 * hash(i + at)), x = c.x + cos(w) * r, y = c.y + sin(w) * r + 12 * e * e; ctx.globalAlpha = a0 * k * (1 - e); for (const [lw, col] of [[3.4, '#F0A93C'], [1.6, '#FFFFFF']]) { ctx.strokeStyle = col; ctx.lineWidth = lw * (1 - 0.5 * e); ctx.beginPath(); ctx.moveTo(mix(c.x, x, 0.72), mix(c.y, y, 0.72)); ctx.lineTo(x, y); ctx.stroke(); } }
      }
    }
    ctx.globalAlpha = a0;
  }

  Cars.add('titanic', { on: 'water', wet: true, long: true, spray: 0.98, D, half: 10 * WIDE, mid: 14, belt: 12, roof: [0, 31, 28], hook: [0, 78, 4], blink: [10 * WIDE, 29, 28], under, props, make });
  g.CatTitanic = { story, boatAt, lost, surfacing, RISE, T, CUT, BOATS };
  if (typeof module !== 'undefined') module.exports = g.CatTitanic;
})(typeof globalThis !== 'undefined' ? globalThis : window);
