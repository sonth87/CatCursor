'use strict';
/* The rest of the zodiac, drawn with the tools of critters.js.
 *
 *   Four legs  rat: capybara hamster mouse     ox: buffalo cow gaur yak dairycow     tiger: tiger panther cheetah jaguar leopard lion
 *              horse: horse unicorn            goat: goat sheep                      monkey: monkey chimp gorilla
 *              pig: pig boar                   dragon: eurodragon
 *   Two legs   rooster: chick rooster hen turkey peacock ostrich
 *   No legs to speak of: snake asiandragon
 *
 * A four-legged animal is a row of numbers for the shared skeleton plus coat(K, two), its markings, and grow(q), whatever else is
 * on it (horns, manes, wings). Lengths of the head are in skull units: x out to a side, y up, z forward. fur and fur2 are the user's.
 */
(function (g) {
  const Kit = g.CritterKit, { KINDS, V, add, sub, mul, dot, cross, unit, lerp, bez, spin, mix, clamp, ss, project, rgb, css, blendRgb, lum, tone, px, put, over, begin, part, cone, sphere, ball, blade, puff, depthAt, rng, makeCoat, num, decal, poly, openLine, minLine, face } = Kit.kit;
  const { sin, cos, sqrt, abs, min, max, PI, hypot, atan2, floor, pow } = Math, TAU = PI * 2, S = Kit.SPECIES, Rig = g.CatRig;
  const frac = (x) => x - floor(x), WHITE = rgb('FFF9EE'), INK = rgb('1B1716'), SIDES = [1, -1];

  // ---------------------------------------------------------------- things that grow on an animal
  // a curve through points a, b, c (skull units, x towards `side`) as a tapering tube
  function horn(q, side, pts, r0, r1, colour, o) {
    const { hp, H, hk } = q, n = (o && o.n) || 7, P = part(Object.assign({ join: 0.8, rim: [0.7, 2.6] }, o && o.part)), at = (t) => { const v = pts.length === 3 ? bez(pts[0], pts[1], pts[2], t) : lerp(pts[0], pts[1], t); return hp(v.x * side * H, v.y * H, v.z * H); };
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; cone(P, at(a), mix(r0, r1, pow(a, 0.9)) * hk, at(b), mix(r0, r1, pow(b, 0.9)) * hk, colour, a, b); }
    return P;
  }
  const bone = (base, tip, from = 0.45, to = 0.8, ring = 0) => (t, x, y, z) => { put(base); if (ring) over(tone(base, -0.22), 0.8 * (1 - ss(abs(frac(t * ring) - 0.5), 0.1, 0.2)) * (1 - ss(t, 0.6, 0.75))); over(tip, ss(t, from, to)); };
  // locks of hair standing in a row along the spine. where(t) -> [root point, direction, length, radius]
  function crest(q, n, where, colour, o) { const P = part(Object.assign({ join: 1.6, melt: 1, rim: [0.8, 3] }, o)); for (let i = 0; i < n; i++) { const [c, d, l, r] = where((i + 0.5) / n, i); cone(P, c, r, add(c, d, l), r * 0.32, colour, 0, 1); } return P; }
  // points on the ridge of the back, 0 rump .. 1 shoulders, and of the neck up to the skull
  const ridge = (q, t) => { const c = q.ringAt(clamp(t, 0.02, 0.98), 0); return [c, unit(sub(c, q.ringAt(clamp(t, 0.02, 0.98), PI)))]; };
  const nape = (q, t) => { const c = q.neckAt(clamp(t, 0.02, 0.98), PI); return [c, unit(sub(c, q.neckAt(clamp(t, 0.02, 0.98), 0)))]; };
  // a wing: arm out of the shoulder, fingers fanned from the wrist, skin between them. open 0..1, flap -1..1
  function batWing(q, side, open, flap, col, skin, size) {
    const { I, ringAt } = q, F = I.F, sh = ringAt(0.74, side * 0.62), dir = (x, y, z) => F.dir(V(x * side, y, z)), k = size, up = flap * 0.85;
    const el = add(sh, unit(dir(mix(0.25, 0.75, open), mix(0.75, 0.75 + up * 0.7, open), mix(-0.6, -0.15, open))), 15 * k), wr = add(el, unit(dir(mix(-0.05, 0.9, open), mix(0.25, 0.42 + up, open), mix(0.5, 0.25, open))), mix(10, 19, open) * k);
    const bones = part({ join: 1, rim: [0.8, 3] }), web = part({ join: 0.8, rim: [1, 3.4] }), c = () => put(col), m = (s, t) => { put(skin); over(tone(skin, -0.14), 0.7 * ss(t, 0.1, 0.9)); };
    cone(bones, sh, 3.6 * k, el, 2.8 * k, c); cone(bones, el, 2.8 * k, wr, 2.2 * k, c); cone(bones, wr, 1.8 * k, add(wr, dir(0.1, 1, 0.3), 5 * k), 0.4, c);
    const tips = [[0.95, 0.12, -0.35, 31], [0.72, -0.28, -0.62, 31], [0.3, -0.5, -0.8, 27]].map(([x, y, z, l]) => add(wr, unit(dir(mix(0.05, x, open), mix(-0.62, y + up * 0.75, open), mix(-0.75, z, open))), l * k * mix(0.86, 1, open))).concat([add(ringAt(0.4, side * 0.95), dir(1, 0, 0), 1)]);
    for (let i = 0; i < 3; i++) { cone(bones, wr, 1.7 * k, tips[i], 0.6, c); const a = tips[i], b = tips[i + 1], M = lerp(a, b, 0.5), W = sub(a, b), h = hypot(W.x, W.y, W.z) / 2, o = add(M, sub(wr, M), 0.13); blade(web, wr, o, unit(W), 0.4, h * 0.94, 0.5, m, 0, 1); }
    { const a = wr, b = tips[3], M = lerp(a, b, 0.5), W = sub(a, b); blade(web, el, M, unit(W), 0.4, hypot(W.x, W.y, W.z) / 2, 0.5, m, 0, 0.6); blade(web, sh, lerp(el, b, 0.5), unit(sub(el, b)), 0.4, hypot(el.x - b.x, el.y - b.y, el.z - b.z) / 2, 0.5, m, 0, 0.4); }
  }

  // ---------------------------------------------------------------- markings
  const hash = (i, j, k) => { const v = sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - floor(v); };
  // nearest of a loose honeycomb of points: [distance in cells, angle, random number of that point]
  function near(u, v, seed) {
    let best = 9, an = 0, id = 0; const j0 = floor(v);
    for (let j = j0 - 1; j <= j0 + 1; j++) { const off = (j & 1) * 0.5, i0 = floor(u - off); for (let i = i0 - 1; i <= i0 + 1; i++) { const du = u - (i + off + 0.5 + (hash(i, j, seed) - 0.5) * 0.42), dv = v - (j + 0.5 + (hash(i, j, seed + 9) - 0.5) * 0.42), d = du * du + dv * dv; if (d < best) { best = d; an = atan2(dv, du); id = hash(i, j, seed + 5); } } }
    return [sqrt(best), an, id];
  }
  /* Spots that never stretch: points spread evenly over the animal standing in its rest pose (the same space the random coats use).
     cell = distance between two spots on the body, small = on the head, neck and legs. Returns near(x, y, z) as above. */
  const fields = new Map();
  function spread(cell, small) {
    const key = cell + '|' + small; if (fields.has(key)) return fields.get(key);
    const R = rng(cell * 91 + small * 7), P = [], try1 = (x, y, z, r) => { for (const p of P) if ((p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2 < ((p[3] + r) * 0.46) ** 2) return; P.push([x, y, z, r, R()]); };
    for (let i = 0; i < 3200; i++) { const a = R() * TAU, w = R(); // a capsule for the body, a ball for the head, posts for the legs, a slope for the neck
      if (w < 0.45) { const q = R() * 56 - 28, z = clamp(q, -14, 14), e = q - z, c = sqrt(max(0, 1 - (e / 14) ** 2)); try1(sin(a) * 14.5 * c, 26 + cos(a) * 14.5 * c, z + e, cell); }
      else if (w < 0.75) { const y = R() * 2 - 1, c = sqrt(1 - y * y); try1(sin(a) * c * 20, 54 + y * 16, 22 + cos(a) * c * 17, small); }
      else if (w < 0.9) { const s = R() < 0.5 ? 1 : -1, f = R() < 0.5 ? 15 : -16; try1(s * (8 + 6.5 * R()), 1 + 23 * R(), f + (R() - 0.5) * 9, small); }
      else { const t = R(); try1(sin(a) * 13, mix(27, 48, t) - cos(a) * 3, mix(13, 21, t) + cos(a) * 12, small); } }
    const G = 7, N = 14, B = Array.from({ length: N * N * N }, () => []), O = [-42, -8, -42], reach = max(cell, small) * 0.62 + G * 0.87; // buckets: which spots can matter here
    P.forEach((p) => { const lo = [0, 1, 2].map((k) => max(0, floor((p[k] - reach - O[k]) / G))), hi = [0, 1, 2].map((k) => min(N - 1, floor((p[k] + reach - O[k]) / G))); for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) B[(i * N + j) * N + k].push(p); });
    const NONE = [9, 0, 0], out = [9, 0, 0], find = (x, y, z) => {
      const i = floor((x - O[0]) / G), j = floor((y - O[1]) / G), k = floor((z - O[2]) / G); if (i < 0 || j < 0 || k < 0 || i >= N || j >= N || k >= N) return NONE;
      let best = 9, hit = null; for (const p of B[(i * N + j) * N + k]) { const d = ((p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2) / (p[3] * p[3]); if (d < best) { best = d; hit = p; } } if (!hit) return NONE;
      out[0] = sqrt(best); out[1] = atan2(y - hit[1] + (x - hit[0]) * 0.6, z - hit[2]); out[2] = hit[4]; return out;
    };
    if (fields.size > 12) fields.clear(); fields.set(key, find); return find;
  }
  const REST = {
    body: (f) => (t, th, U, L, F) => f(L * 14.5, 26 + U * 14.5, mix(-15, 13, t) + F * 14), neck: (f) => (t, F, L) => f(L * 13, mix(27, 48, t) + sqrt(max(0, 1 - F * F - L * L)) * 5 - F * 3, mix(13, 21, t) + F * 12),
    leg: (f) => (t, o, s, fr, ax) => f(s * (8 + o * 6.5), mix(25, 1, t) - (ax || 0) * 4, (fr ? 15 : -16) + (1 - abs(o)) * 3), skull: (f) => (x, y, z) => f(x * 20, 54 + y * 16, 22 + z * 17),
  };
  const dot1 = (size) => (n) => 1 - ss(n[0], size * (0.8 + 0.4 * n[2]) - 0.05, size * (0.8 + 0.4 * n[2]) + 0.05);
  const rosette = (n) => { const r = 0.31 + 0.05 * n[2], gap = 0.5 + 0.5 * cos(n[1] * 3 + n[2] * 9); return (1 - ss(abs(n[0] - r), 0.07, 0.12)) * ss(gap, 0.02, 0.16); };
  // spots(K, distance between spots, mark on the body, distance of the small dots, a dot inside each rosette, colour of the belly)
  function spotted(K, two, cell, mark, small, heart, pale) {
    const { fur, alt } = K, dots = dot1(0.27), mid = blendRgb(fur, alt, 0.28), f = spread(cell, small), body = REST.body(f), neck = REST.neck(f), leg = REST.leg(f), skull = REST.skull(f), coat = (n, big) => { if (big && mark === rosette) { over(mid, 0.8 * (1 - ss(n[0], 0.3, 0.36))); if (heart) over(alt, 1 - ss(n[0], 0.05, 0.1)); over(alt, mark(n)); } else over(alt, (big ? mark : dots)(n)); };
    K.body = (t, th, U, L, F) => { put(fur); coat(body(t, th, U, L, F), true); over(pale, ss(-U, 0.5, 0.68)); };
    K.neck = (t, F, L) => { put(fur); coat(neck(t, F, L)); over(pale, ss(F, 0.5, 0.72)); };
    K.leg = (n, t, o, s, fr, _, ax) => { put(fur); if (t < 0.9) coat(leg(t, o, s, fr, ax)); };
    K.tail = (t, U) => { put(fur); const n = near(t * 50 / small, U * 3 / small, 8); over(alt, t > 0.62 ? 1 - ss(abs(frac(t * 9) - 0.5), 0.22, 0.3) : dots(n)); over(alt, ss(t, 0.94, 0.96)); };
    K.skull = (x, y, z) => { put(fur); if (z < 0.72 || y > 0.42) coat(skull(x, y, z)); over(pale, ss(z, 0.2, 0.4) * ss(-y, 0.12, 0.28)); };
    K.snout = (t, U) => two(pale, fur, ss(U, 0.35, 0.6)); K.jaw = () => put(pale); K.ear = (s, t) => two(alt, fur, ss(t, 0.45, 0.6));
  }

  // ================================================================ RAT
  const add_ = (name, spec) => { S[name] = spec; };
  const pink = (K) => [238, 146, 150], dark = () => [44, 32, 30];
  add_('mouse', { kind: 'beast', skull: [20.5, 17, 20], h: 0.56, long: 0, body: 0.82, neck: 0.86, leg: 0.6, rump: 1.14, tail: [70, 2, 0.8], tailUp: 0.25, headUp: -2, whiskers: [15, 5, -4, 27], hoofR: 1,
    ear: { kind: 'round', at: [13.5, 11.5, -3], w: 13.5, l: 25, lean: 0.42, shape: 1 }, snout: { l: 13, r0: 9, r1: 3.6, y: -4, nose: 0.86, noseCol: pink }, eye: { az: 0.56, el: 0.2, r: 4.2, w: 0.7 },
    coat(K, two) { const { fur, alt } = K; K.body = (t, th, U) => two(fur, alt, ss(-U, 0.3, 0.5)); K.neck = (t, F) => two(fur, alt, ss(F, 0.25, 0.5)); K.leg = (n, t) => two(fur, K.inner, ss(t, 0.62, 0.74)); K.tail = (t) => two(fur, K.inner, ss(t, 0.02, 0.08)); K.skull = (x, y, z) => two(fur, alt, ss(-y, 0.2, 0.36) * ss(z, 0.1, 0.3)); K.snout = (t, U) => two(alt, fur, ss(U, 0.0, 0.25)); K.jaw = () => put(alt); } });
  add_('hamster', { kind: 'beast', skull: [24.5, 20.5, 20.5], h: 0.46, long: -3, body: 1.14, neck: 1.35, leg: 0.6, tail: [5, 2.4, 1.6], tailUp: 0.4, headUp: -5, whiskers: [12, 5, -4, 24],
    ear: { kind: 'round', at: [14, 14, -2], w: 8.4, l: 13.5, lean: 0.4, shape: 1 }, snout: { l: 6, r0: 9.4, r1: 5.4, y: -5.5, nose: 0.72, noseCol: pink, split: 1.6 }, eye: { az: 0.5, el: 0.13, r: 4.8, w: 0.6 },
    coat(K, two) { const { fur, alt } = K; K.body = (t, th, U, L, F) => { two(fur, alt, max(ss(-U, 0.05, 0.25), ss(t, 0.85, 0.97) * ss(F, 0.1, 0.4))); over(tone(fur, -0.32), (1 - ss(abs(th), 0.1, 0.2)) * (1 - ss(t, 0.75, 0.9))); }; K.neck = (t, F) => two(fur, alt, ss(F, 0, 0.3)); K.leg = (n, t) => two(alt, K.inner, ss(t, 0.7, 0.82)); K.tail = () => put(K.inner);
      K.skull = (x, y, z) => two(fur, alt, max(ss(-y, 0.0, 0.16) * ss(z, -0.1, 0.12), ss(z, 0.55, 0.7) * (1 - ss(abs(x), 0.1, 0.2)) * (1 - ss(y, 0.45, 0.65)))); K.snout = () => put(alt); K.jaw = () => put(alt); },
    grow(q) { // cheek pouches, stuffed while it is eating
      const { hp, H, hk, K, p } = q, full = clamp((p.dog && p.dog.cheeks) || 0, 0, 1), P = part({ join: 4, kin: 'head' }); for (const s of SIDES) sphere(P, hp(s * (13 + 3 * full) * H, (-7.5 - full) * H, 11 * H), (8.6 + 3.8 * full) * hk, () => K.skull(s * 0.7, -0.4, 0.6), true);
    },
    under(ctx, q) { wheel(ctx, q, -1); }, props(ctx, q) { wheel(ctx, q, 1); seed(ctx, q); } });
  add_('capybara', { kind: 'beast', skull: [19, 17.5, 21], h: 0.62, long: 9, body: 1.14, neck: 1.28, leg: 0.8, rump: 1.05, noTail: true, tail: [4, 3, 2], tailUp: 0.2, headUp: -1, hoof: rgb('4A3528'), hoofR: 0.98,
    ear: { kind: 'round', at: [12.5, 14, -8], w: 6, l: 9.5, lean: 0.35, shape: 1 }, snout: { l: 16, r0: 14.4, r1: 12.6, y: -3.4, nose: 0, pad: [11.6, 8, 4.6, 2.4, 8.2], padTop: false, padCol: (K) => tone(K.alt, -0.25), holeX: 0.36, hole: 0.18 }, eye: { az: 0.74, el: 0.38, r: 3.4, w: 0.7 },
    coat(K, two) { const { fur, alt } = K; K.body = (t, th, U) => two(fur, tone(fur, 0.16), ss(-U, 0.4, 0.8)); K.neck = (t, F) => two(fur, tone(fur, 0.16), ss(F, 0.4, 0.8)); K.leg = (n, t) => two(fur, alt, ss(t, 0.45, 0.8)); K.snout = (t) => two(fur, alt, 0.75 * ss(t, 0.3, 1)); K.jaw = () => put(tone(fur, 0.16)); K.ear = () => put(alt); },
    grow(q) { const { hp, H, hk, p } = q, k = (p.dog && p.dog.yuzu) || 0; if (k < 0.05) return; const P = part({ join: 0.5, rim: [0.3, 1.5] }), c = hp(0, (17 + 6.5) * H, -1 * H); sphere(P, c, 7.6 * hk * k, () => put([250, 178, 44]), true); const L = part({ join: 0.3 }); cone(L, add(c, q.Y, 6 * hk * k), 1.1, add(add(c, q.Y, 9.5 * hk * k), q.X, 6 * hk * k), 2.2, () => put([92, 158, 70]), 0, 1, true); },
    props(ctx, q) { bath(ctx, q); } });

  // ================================================================ OX
  const HOOF = rgb('3A322E'), HORN = rgb('EADFC4'), TIP = rgb('2C2623');
  const ox = (o) => Object.assign({ kind: 'beast', h: 1.06, long: 9, body: 1.2, neck: 1.12, leg: 0.98, wide: 1.12, hoof: HOOF, hoofR: 1.02, cloven: true, tail: [42, 2.5, 1.7], tailUp: -1.05, tuft: 4.6, tuftCol: (K) => tone(K.fur, -0.35), headUp: 0, headOut: 3, skull: [18.5, 17.5, 18.5], shank: 0.94,
    ear: { kind: 'leaf', at: [16, 6.5, -2], w: 7.6, l: 20, lean: 1.5, twist: 0.5, shape: 1 }, snout: { l: 16, r0: 12.6, r1: 9.6, y: -6, nose: 0, pad: [11.4, 7.8, 6, -0.6, 4], holeX: 0.5, hole: 0.2 }, eye: { az: 0.7, el: 0.22, r: 4.5, w: 0.8 } }, o);
  add_('buffalo', ox({ body: 1.24, tuftCol: (K) => tone(K.fur, -0.3), snout: { l: 17, r0: 12.6, r1: 9.8, y: -6, nose: 0, pad: [11.6, 7.8, 6, -0.6, 4], padCol: (K) => tone(K.fur, -0.35), holeX: 0.5, hole: 0.2 }, ear: { kind: 'leaf', at: [15.5, 3.5, -3], w: 7.4, l: 22, lean: 1.66, twist: 0.5, shape: 1 },
    coat(K, two) { const { fur, alt } = K; K.body = (t, th, U) => two(fur, tone(fur, 0.12), 0.7 * ss(-U, 0.4, 0.8)); K.neck = (t, F, L) => { put(fur); over(alt, (1 - ss(abs(t - 0.34 - 0.1 * abs(L)), 0.05, 0.1)) * ss(F, 0.1, 0.3)); }; K.leg = (n, t) => two(fur, alt, 0.75 * ss(t, 0.62, 0.8)); K.snout = (t, U) => two(fur, alt, 0.55 * ss(t, 0.55, 0.9) * (1 - ss(U, 0.5, 0.8))); },
    grow(q) { for (const s of SIDES) horn(q, s, [V(8, 13, -3), V(36, 13, -14), V(27, 33, -26)], 6, 1.1, bone(rgb('6B625B'), TIP, 0.55, 0.95, 7), { n: 9 }); tuftOn(q, (K) => tone(K.fur, -0.3), 4); } }));
  add_('cow', ox({ body: 1.12, h: 1.1, coat(K, two) { const { fur, alt } = K; K.body = (t, th, U) => two(fur, alt, 0.9 * ss(-U, 0.35, 0.7)); K.neck = (t, F) => two(fur, alt, 0.6 * ss(F, 0.5, 0.9)); K.leg = (n, t, o) => two(fur, alt, 0.8 * max(ss(-o, 0.2, 0.6), ss(t, 0.6, 0.8))); K.snout = (t, U) => two(fur, alt, ss(t, 0.45, 0.75)); K.jaw = () => put(alt); K.skull = (x, y, z) => two(fur, alt, 0.8 * (1 - ss(hypot(abs(x) - 0.62, y - 0.28, z - 0.68), 0.2, 0.3))); },
    grow(q) { for (const s of SIDES) horn(q, s, [V(8.5, 14.5, -2), V(19, 17, 0), V(18, 29, 2)], 3.9, 0.9, bone(rgb('CDBFA6'), TIP, 0.5, 0.95)); hump(q, 0.95, 6.5); dewlap(q, 5); } }));
  add_('dairycow', ox({ snout: { l: 16, r0: 12.6, r1: 9.8, y: -6, nose: 0, pad: [11.6, 7.8, 6, -0.6, 4], padCol: () => [244, 184, 176], holeX: 0.5, hole: 0.18 }, tuftCol: () => WHITE,
    coat(K, two) {
      const { fur, alt } = K, el = (a, b, c, d) => 1 - ss(hypot(a / b, c / d), 0.86, 1);
      K.body = (t, th, U, L, F) => { const w = 0.12 * sin(th * 3 + t * 5); two(alt, fur, max(el(t - 0.62, 0.3 + w * 0.3, wrapA(th - 0.9), 1.15), el(t - 0.58, 0.36, wrapA(th + 0.8), 1.2), el(t - 0.02, 0.24 + w * 0.2, wrapA(th - 0.5), 1.35), el(t + 0.02, 0.2, wrapA(th + 1.3), 0.9))); over(alt, ss(-U, 0.55, 0.7)); };
      K.neck = (t, F, L) => two(fur, alt, ss(F, 0.55, 0.75) * (1 - ss(t, 0.3, 0.5))); K.leg = (n, t) => two(fur, alt, ss(t, 0.28, 0.4)); K.tail = (t) => two(fur, alt, ss(t, 0.4, 0.5));
      K.skull = (x, y, z) => two(fur, alt, max((1 - ss(abs(x), 0.34, 0.46)) * ss(z, -0.2, 0.05), ss(z, 0.45, 0.6) * ss(-y, -0.05, 0.12))); K.snout = () => put(alt); K.jaw = () => put(alt);
    },
    grow(q) { for (const s of SIDES) horn(q, s, [V(8, 14.5, -1), V(18, 18, 2), V(13, 24, 8)], 3.6, 1.1, bone(HORN, rgb('8A7B66'), 0.6, 1)); tuftOn(q, (K) => K.alt, 4.4); const P = part({ join: 2.4 }), at = (x, y, z) => add(q.ringAt(0.24, PI), q.F.dir(V(x, y, z))); const c = [246, 178, 172]; sphere(P, at(0, 1.5, 0), 7.4, () => put(c)); for (const s of SIDES) for (const z of [-2.8, 2.8]) cone(P, at(s * 3.2, -4, z), 1.9, at(s * 3.6, -8.6, z), 1.3, () => put(tone(c, -0.12))); if (!q.style.accessory || q.style.accessory === 'none') cowbell(q); } }));
  add_('gaur', ox({ body: 1.28, breast: 1.16, rump: 0.9, neck: 1.42, leg: 0.96, shoulder: 1.28, thigh: 1.16, shank: 0.86, h: 1.1, headUp: -7, headOut: 7, skull: [18.5, 18, 18.5], tuftCol: (K) => tone(K.fur, -0.5), snout: { l: 16, r0: 12.4, r1: 9.4, y: -6, nose: 0, pad: [10.8, 7.4, 5.8, -0.6, 4], padCol: () => [70, 58, 56], holeX: 0.5, hole: 0.2 },
    coat(K, two) { const { fur, alt } = K, lit = tone(fur, 0.13); K.body = (t, th, U) => { put(fur); over(lit, ss(U, 0.55, 0.9)); over(tone(fur, -0.3), ss(-U, 0.3, 0.7)); }; K.neck = (t, F) => two(fur, tone(fur, -0.25), ss(F, 0, 0.6)); K.leg = (n, t) => two(tone(fur, -0.25 * ss(t, 0, 0.4)), alt, ss(t, 0.5, 0.56)); K.skull = (x, y, z) => { put(tone(fur, -0.2)); over(blendRgb(fur, alt, 0.66), ss(y, 0.42, 0.62) * ss(z, -0.35, -0.05)); }; K.snout = (t) => two(tone(fur, -0.2), alt, 0.55 * ss(t, 0.75, 1)); K.ear = () => put(tone(fur, -0.2)); },
    grow(q) { const c = blendRgb(q.K.fur, q.K.alt, 0.6), P = part({ join: 3, kin: 'head' }); cone(P, q.hp(-6 * q.H, 15.5 * q.H, -1), 5.4 * q.hk, q.hp(6 * q.H, 15.5 * q.H, -1), 5.4 * q.hk, () => put(c), 0, 1, true); for (const s of SIDES) horn(q, s, [V(9, 15, -2), V(31, 14, 0), V(23, 36, 5)], 6, 1, bone(rgb('E9C987'), TIP, 0.58, 0.86), { n: 9 }); hump(q, 1, 9.5, 0.36); dewlap(q, 6.5); } }));
  add_('yak', ox({ body: 1.18, neck: 1.35, headUp: -3, headOut: 6, h: 1.0, shank: 0.86, tail: [40, 5.4, 7.4], tuft: 0, bushy: 0.5, tuftCol: (K) => K.alt, snout: { l: 16, r0: 12.2, r1: 9.6, y: -6, nose: 0, pad: [11, 7.6, 5.8, -0.6, 4], padCol: () => [86, 66, 62], holeX: 0.5, hole: 0.2 },
    coat(K, two) { const { fur, alt } = K; K.body = (t, th, U) => { put(fur); over(alt, 0.75 * (1 - ss(t, 0.02, 0.32)) * ss(abs(th), 0.3, 0.9)); over(tone(fur, 0.35), 0.5 * ss(U, 0.6, 0.95)); }; K.neck = (t, F) => two(fur, alt, 0.4 * ss(F, 0.2, 0.8)); K.leg = (n, t) => two(blendRgb(fur, alt, 0.4), alt, 0.5 * ss(t, 0.6, 1)); K.tail = (t) => two(blendRgb(fur, alt, 0.5), alt, ss(t, 0.05, 0.4)); K.skull = (x, y, z) => { put(tone(fur, 0.12)); over(alt, 0.35 * (1 - ss(hypot(abs(x) - 0.7, y - 0.2, z - 0.6), 0.2, 0.36))); }; K.snout = (t) => two(tone(fur, 0.12), alt, 0.5 * ss(t, 0.5, 1)); K.ear = () => put(tone(alt, -0.35)); },
    grow(q) { // the coat hangs to its knees
      const { ringAt, neckAt, K, fl, hp, H, hk, kx } = q, drop = 15 * fl ** 0.35, low = q.floor0 + 6, wind = 0.6 * sin((q.p.dog && q.p.dog.t || 0) * 3);
      for (const s of SIDES) { const P = part({ join: 1.4, melt: 1.2, rim: [1, 3.6], kin: 'skirt' }); for (let i = 0; i < 9; i++) { const t = 0.02 + i / 8 * 0.95, a = ringAt(t, s * 1.62), b = add(a, q.F.dir(V(s * (1.4 + wind * 0.4), -drop * (0.86 + 0.2 * hash(i, s, 1)), -1.4 + wind))); b.y = max(b.y, low); cone(P, a, 5.4 * kx, b, 1.5, (u) => { put(K.fur); over(K.alt, 0.85 * ss(u, 0.15, 0.95)); }); } }
      const B = part({ join: 1.6, melt: 1, rim: [1, 3.4] }); for (let i = -2; i <= 2; i++) { const a = neckAt(0.2, i * 0.45), b = add(a, q.F.dir(V(i * 0.8, -15 * fl ** 0.35, 2 - abs(i)))); b.y = max(b.y, low); cone(B, a, 5 * kx, b, 1.4, (u) => { put(K.fur); over(K.alt, 0.6 * ss(u, 0.3, 1)); }); }
      for (const s of SIDES) horn(q, s, [V(8.5, 14, -2), V(33, 13, -1), V(27, 38, 3)], 4.4, 0.8, bone(rgb('4A403B'), TIP, 0.2, 0.7), { n: 9 });
      const T = part({ join: 1.2, melt: 0.6, rim: [0.8, 3], kin: 'head' }), c = tone(K.fur, 0.2); for (const [x, y, z, r] of [[0, 17, 2, 7.4], [-7, 15.5, 4, 6], [7, 15.5, 4, 6], [-3.4, 12.4, 12.4, 5.2], [4, 12.4, 12.4, 5.2], [0, 8.6, 15.2, 4.4]]) sphere(T, hp(x * H, y * H, z * H), r * hk * fl ** 0.2, q.curl(c), true);
    } }));
  const wrapA = (a) => atan2(sin(a), cos(a));
  function hump(q, at, h, spread = 0.2) { const P = part({ join: 6, kin: 'body' }), K = q.K; for (let i = -2; i <= 2; i++) { const t = clamp(at + i * spread * 0.5 - spread, 0.05, 0.97), [c, d] = ridge(q, t), k = 1 - (i / 2.8) ** 2; sphere(P, add(c, d, h * k * 0.72 - 6), 6.6 + h * 0.18, (a, x, y, z) => K.body(t, atan2(x, max(0.05, y)) * 0.4, 0.95, 0, 0, 30)); } }
  function dewlap(q, r) { const P = part({ join: 4 }), K = q.K; for (const t of [0.06, 0.26, 0.46]) { const a = q.neckAt(t, 0); cone(P, add(a, q.tf, -r), r * 0.9, add(a, V(0, -r * 0.85, 0)), r * 0.52, () => K.neck(t, 0.8, 0)); } }
  function tuftOn(q, colour, r) { const { hp, H, hk, K } = q, c = colour(K), P = part({ join: 1.4, melt: 0.8, rim: [0.8, 3], kin: 'head' }); for (const [x, y, z] of [[0, 17, 3], [-3.6, 16.4, 5.5], [3.6, 16.4, 5.5], [0, 14, 9.6]]) sphere(P, hp(x * H, y * H, z * H), r * hk, () => put(c), true); }
  function cowbell(q) { // a leather strap and a big black bell, as worn in the Alps
    const P = part({ join: 0.5, rim: [0.5, 2] }), n = 14, c = [48, 38, 34], pts = []; for (let i = 0; i <= n; i++) pts.push(q.neckAt(0.36, i / n * TAU)); for (let i = 0; i < n; i++) cone(P, pts[i], 2, pts[i + 1], 2, () => put(c), 0, 1, true);
    const a = add(q.neckAt(0.36, 0), q.tf, 2), sw = (q.p.dog && q.p.dog.bell) || 0, b = add(a, q.F.dir(V(sw * 4, -8.6, 1.2))); cone(P, a, 3.6, b, 5.6, () => put([36, 32, 34]), 0, 1, true); sphere(part({ join: 0.3 }), add(a, q.F.dir(V(sw * 1.4, -2.4, 4))), 2.1, () => put([233, 130, 52]), true);
  }

  // ================================================================ TIGER and the other big cats
  const big = (o) => Object.assign({ kind: 'beast', cat: true, skull: [24, 19.5, 20], h: 1, long: 6, body: 1.06, neck: 1.08, leg: 1.12, paw: 1.16, tail: [58, 3.9, 3.4], tailUp: 0.35, tailCurl: 1.5, headUp: 0,
    ear: { kind: 'round', at: [15, 13, -2], w: 9.4, l: 14.5, lean: 0.46, shape: 1 }, snout: { l: 8, r0: 9.4, r1: 7.2, y: -6.6, split: 2.6, nose: 1.05, noseCol: pink }, eye: { az: 0.46, el: 0.17, r: 4.7, w: 1.25 } }, o);
  add_('tiger', big({ coat(K, two) {
    const { fur, alt } = K, bar = (v, w) => 1 - ss(abs(frac(v) - 0.5), w - 0.05, w + 0.05);
    K.body = (t, th, U, L, F) => { put(fur); over(WHITE, ss(-U, 0.45, 0.65)); const a = abs(th), v = t * 4.4 + F * 1.9 + 0.2 * sin(a * 2.6 + 0.6) + 0.3, k = floor(v), long = 1.55 + 0.95 * hash(k, th > 0 ? 1 : 2, 3); over(alt, bar(v, 0.2 * (1 - ss(a, long * 0.35, long * 1.05))) * (1 - ss(a, long * 0.9, long))); };
    K.neck = (t, F, L) => { put(fur); over(WHITE, ss(F, 0.4, 0.62)); over(alt, bar(t * 3.6 + 0.2, 0.17 * ss(-F, -0.5, 0.1)) * ss(-F, -0.45, -0.2)); };
    K.leg = (n, t, o, s, f, _, ax) => { put(fur); over(WHITE, ss(-o, 0.25, 0.5)); const v = t + (ax || 0) * 0.24; over(alt, bar(v * 4.2 + (n === 'legFL' || n === 'legBR' ? 0.3 : 0), 0.15 * ss(o, -0.5, 0.5)) * ss(o, -0.3, 0.1) * (1 - ss(t, 0.78, 0.84)) * ss(v, 0.1, 0.2)); }; K.foot = () => put(blendRgb(fur, WHITE, 0.25));
    K.tail = (t) => { put(fur); over(alt, max(bar(t * 6.4, 0.2), ss(t, 0.9, 0.92))); };
    K.skull = (x, y, z) => { put(fur); const a = abs(x); over(WHITE, max(ss(z, 0.1, 0.35) * ss(-y, 0.08, 0.24), 1 - ss(hypot(a - 0.42, (y - 0.5) * 1.3, z - 0.75), 0.17, 0.26))); if (z > -0.1 && a < 0.44) { const e = atan2(y, max(0.05, z)), bow = (h, i) => (1 - ss(abs(e - h - 0.55 * a * (i ? 1 : 0.4)), 0.045, 0.085)) * (1 - ss(a, 0.24 + i * 0.05, 0.34 + i * 0.05)); over(alt, max(bow(0.62, 0), bow(0.8, 1), bow(0.96, 2), (1 - ss(a, 0.03, 0.07)) * ss(y, 0.5, 0.6)) * ss(z, -0.1, 0.1)); } if (a > 0.68) { const v = y - (a - 0.8) * 0.5, gap = min(abs(v + 0.36), abs(v + 0.04), abs(v - 0.28)); over(alt, ss(a, 0.68, 0.76) * (1 - ss(gap, 0.045, 0.085)) * (1 - ss(z, 0.55, 0.7)) * ss(z, -0.5, -0.3)); } };
    K.snout = (t, U) => two(WHITE, fur, ss(U, 0.5, 0.75)); K.jaw = () => put(WHITE); K.ear = (s, t) => put(alt);
  } }));
  add_('panther', big({ leg: 1.08, coat(K, two) { spotted(K, two, 10, rosette, 5.4, false, K.fur); const { fur, alt } = K; K.snout = () => put(tone(fur, 0.05)); K.jaw = () => put(fur); K.skull = () => put(fur); K.ear = () => put(fur); K.leg = () => put(fur); K.neck = () => put(fur); K.tail = () => put(fur); }, snout: { l: 8, r0: 9.4, r1: 7.2, y: -6.6, split: 2.6, nose: 1.05, noseCol: () => [62, 54, 62] } }));
  add_('jaguar', big({ body: 1.16, neck: 1.2, leg: 1.2, h: 0.92, skull: [25, 20, 20.5], tail: [48, 4.2, 3.4], coat(K, two) { spotted(K, two, 11.5, rosette, 5.6, true, WHITE); } }));
  add_('leopard', big({ body: 1.0, tail: [66, 4.2, 3.6], coat(K, two) { spotted(K, two, 8, rosette, 4.6, false, WHITE); } }));
  add_('cheetah', big({ skull: [21, 17.5, 18.5], body: 0.86, breast: 1.12, belly: 0.86, rump: 0.92, neck: 0.92, leg: 0.88, paw: 1, h: 1.18, long: 8, headUp: 3, tail: [62, 3.6, 3.2], ear: { kind: 'round', at: [13, 11.5, -2], w: 7.6, l: 11.5, lean: 0.62, shape: 1 }, snout: { l: 7.4, r0: 8.6, r1: 6.6, y: -6, split: 2.3, nose: 1.05, noseCol: dark }, eye: { az: 0.46, el: 0.16, r: 4.3, w: 1.1 },
    coat(K, two) { spotted(K, two, 5.2, dot1(0.3), 4.6, false, WHITE); const face = K.skull; K.skull = (x, y, z) => { if (z > 0.35 && y < 0.55) { put(K.fur); over(WHITE, ss(z, 0.2, 0.4) * ss(-y, 0.0, 0.2)); } else face(x, y, z); }; },
    mark(ctx, q, scale) { // the tear lines
      const D = decal(q.sk, 0, 0.0, q.H, 3); ctx.strokeStyle = '#1C1614'; ctx.lineWidth = max(1.25, minLine(scale)); for (const s of SIDES) openLine(ctx, [[7.2, 1.8], [6.4, -0.6], [6.2, -3], [6.9, -5.6]].map(([x, y]) => D(s * x, y)));
    } }));
  add_('lion', big({ body: 1.1, tail: [54, 2.8, 2.2], tuft: 5, tuftCol: (K) => K.alt, tailCurl: 1.2, skull: [23, 19, 20], ear: { kind: 'round', at: [16.5, 14, 2], w: 8.6, l: 13, lean: 0.55, shape: 1 }, snout: { l: 9, r0: 9.6, r1: 7.6, y: -6.4, split: 2.6, nose: 1.15, noseCol: () => [120, 72, 62] },
    coat(K, two) { const { fur, alt } = K, pale = tone(fur, 0.6); K.body = (t, th, U) => two(fur, pale, 0.8 * ss(-U, 0.4, 0.65)); K.neck = () => put(alt); K.skull = (x, y, z) => two(fur, pale, ss(z, 0.25, 0.45) * ss(-y, 0.14, 0.3)); K.snout = (t, U) => two(pale, fur, ss(U, 0.4, 0.65)); K.jaw = () => put(pale); },
    grow(q) { // two wreaths of locks round the face, and a bib down the chest
      const { hp, H, hk, K, fl, neckAt, X, Y, Z, sk, F } = q, f = fl ** 0.5, c = (k) => (t) => { put(tone(K.alt, k)); over(tone(K.alt, k - 0.2), 0.8 * ss(t, 0.35, 1)); };
      for (const [z, r, len, n, w, k] of [[-9, 13, 24, 15, 9, -0.12], [0, 15, 17.5, 15, 7.6, 0.06]]) { const P = part({ join: 1.5, melt: 1.4, rim: [0.8, 3.2], kin: 'mane' }); for (let i = 0; i < n; i++) { const a = (i + (z ? 0.5 : 0)) / n * TAU, x = sin(a), y = cos(a), l = len * f * (y < -0.3 ? 1.12 : 1) * (0.92 + 0.16 * hash(i, z, 2)); cone(P, hp(x * r * H, (y * r * 0.9 - 1) * H, z * H), w * hk, hp(x * (r + l) * H, (y * (r + l) * 0.88 - 1) * H, (z - 5) * H), w * 0.24 * hk, c(k)); } }
      const P = part({ join: 2, melt: 1.4, rim: [0.8, 3.2], kin: 'mane' }); for (let i = -2; i <= 2; i++) { const a = neckAt(0.28, i * 0.6); cone(P, a, 6.4, add(a, F.dir(V(i * 1.4, -12 * f, 1.5))), 1.8, c(-0.04)); }
    } }));

  // ================================================================ HORSE
  const RAINBOW = ['F7A8CF', 'C9A4F0', '9CC6FA', 'A6EBD6', 'FCE39A'].map((c) => rgb(c));
  const horse = (o) => Object.assign({ kind: 'beast', skull: [16, 16.5, 17.5], h: 1.24, long: 7, body: 1.06, belly: 1.0, breast: 1.05, neck: 0.98, leg: 0.9, shank: 0.9, thigh: 1.12, hoof: rgb('4A3B34'), hoofR: 1.14, headUp: 9, headOut: 3, tail: [46, 4, 5.6], bushy: 0.75, tailUp: -0.55, tailCurl: -0.5,
    ear: { kind: 'leaf', at: [8.5, 13.5, -4], w: 5.6, l: 17, lean: 0.16, twist: 0.2, shape: 1 }, snout: { l: 24, r0: 11.8, r1: 8, y: -7.5, nose: 0, pad: [8.8, 7.6, 6.4, -0.4, 2.6], padJoin: 3, padCol: (K) => tone(K.fur, lum(K.fur) > 0.75 ? -0.14 : -0.42), holeX: 0.5, holeY: 0.2, hole: 0.18 }, eye: { az: 0.74, el: 0.24, r: 4.5, w: 0.8 },
    grow(q) { mane(q, (t) => q.K.alt); } }, o);
  function mane(q, colour) {
    const { hp, H, hk, K, fl, F } = q, f = fl ** 0.4, sway = (q.p.dog && q.p.dog.flop) || 0, P = part({ join: 1.6, melt: 1.4, rim: [0.9, 3.2], kin: 'mane' });
    for (let i = 0; i < 9; i++) { const t = i / 8, [c, d] = nape(q, 0.02 + 0.98 * t), root = add(c, d, 0.4); for (const side of [1, -1]) { const col = tone(colour(t), (i + (side > 0 ? 0 : 1)) % 2 ? -0.09 : 0.03), m = add(add(root, d, 3.4 + 2 * sway), F.dir(V(side * 7.6, 1, -1.5 - 3 * sway))); cone(P, root, 4.8 * f, m, 4.7 * f, () => put(col)); cone(P, m, 4.7 * f, add(m, F.dir(V(side * 3.4, -12 - 2 * sin(t * 3), -2.4 - 5 * sway)), f), 1.5, () => put(col)); } }
    const T = part({ join: 1.4, melt: 1, rim: [0.8, 3], kin: 'mane' }), top = colour(1); cone(T, hp(0, 15.5 * H, -6 * H), 6 * hk * f, hp(1 * H, 14.6 * H, 9 * H), 4 * hk * f, () => put(top), 0, 1, true); cone(T, hp(1 * H, 14.6 * H, 9 * H), 4.4 * hk * f, hp(3.8 * H, 4 * H, 17 * H), 1.4, () => put(tone(top, -0.08)), 0, 1, true);
  }
  add_('horse', horse({ coat(K, two) { const { fur, alt } = K; K.body = (t, th, U) => two(fur, tone(fur, 0.12), ss(-U, 0.4, 0.8)); K.tail = (t) => put(alt); K.leg = (n, t) => { put(fur); if (n === 'legFL' || n === 'legBR' || n === 'legBL') over(WHITE, ss(t, 0.68, 0.72)); else over(alt, 0.8 * ss(t, 0.5, 0.75)); }; K.skull = (x, y, z) => two(fur, WHITE, (1 - ss(abs(x), 0.1, 0.17)) * ss(z, 0.3, 0.5) * (1 - ss(y, 0.55, 0.66))); K.snout = (t, U, L) => two(fur, WHITE, (1 - ss(abs(L), 0.16 + 0.1 * t, 0.26 + 0.1 * t)) * ss(U, 0.1, 0.4)); K.ear = () => put(fur); } }));
  add_('unicorn', horse({ hoof: rgb('E9B84A'), snout: { l: 21, r0: 11.6, r1: 8, y: -7.2, nose: 0, pad: [8.6, 7.4, 6.2, -0.4, 2.4], padJoin: 3, padCol: () => [250, 206, 220], holeX: 0.5, holeY: 0.2, hole: 0.15 }, eye: { az: 0.7, el: 0.24, r: 5, w: 1 },
    coat(K, two) { const { fur } = K, hair = (t) => { const v = clamp(t, 0, 0.999) * (RAINBOW.length - 1), i = floor(v); return blendRgb(RAINBOW[i], RAINBOW[i + 1], v - i); }; K.hair = (t) => blendRgb(hair(t), K.alt, 0.18); K.tail = (t) => put(K.hair(t)); K.snout = () => put(fur); },
    grow(q) {
      const { K, hp, H, hk, p } = q, hair = K.hair || (() => K.alt); mane(q, (t) => hair(1 - t)); const gold = [246, 200, 84], P = part({ join: 0.5, rim: [0.4, 1.6] }), a = hp(0, 13.5 * H, 9.5 * H), b = hp(0, 40 * H, 22 * H);
      for (let i = 0; i < 8; i++) { const t0 = i / 8, t1 = (i + 1) / 8; cone(P, lerp(a, b, t0), mix(4.6, 0.6, t0) * hk, lerp(a, b, t1), mix(4.6, 0.6, t1) * hk, (t, x, y, z) => { put(gold); const w = frac(t * 5 + atan2(x, z) / TAU); over([255, 240, 186], 1 - ss(abs(w - 0.5), 0.12, 0.22)); }, t0, t1, true); } q.sk.hornTip = b;
    },
    props(ctx, q) { sparkle(ctx, q); } }));

  // ================================================================ GOAT
  add_('goat', { kind: 'beast', skull: [17, 15.5, 17.5], h: 1.04, long: 3, body: 0.96, neck: 0.86, leg: 0.8, shank: 0.86, hoof: rgb('4B423C'), hoofR: 1.16, cloven: true, headUp: 4, headOut: 1, tail: [10, 3.4, 1.8], tailUp: 0.7,
    ear: { kind: 'leaf', at: [14.5, 6, -3], w: 6.4, l: 20, lean: 1.72, twist: 0.45, shape: 1 }, snout: { l: 16, r0: 10.6, r1: 7.2, y: -6, nose: 0.9, noseCol: () => [122, 84, 80] }, eye: { az: 0.68, el: 0.22, r: 4.5, w: 1.3, bar: true },
    coat(K, two) { const { fur, alt } = K; K.body = (t, th, U) => { put(fur); over(alt, (1 - ss(abs(th), 0.14, 0.26)) * (1 - ss(t, 0.9, 1))); }; K.leg = (n, t) => two(fur, alt, ss(t, 0.56, 0.64)); K.tail = () => put(fur); K.skull = (x, y, z) => two(fur, alt, ss(z, 0.2, 0.4) * (1 - ss(abs(abs(x) - 0.42), 0.12, 0.22)) * (1 - ss(y, 0.6, 0.75))); K.snout = (t, U) => two(fur, alt, 0.8 * ss(t, 0.62, 0.8)); K.ear = () => put(alt); },
    grow(q) { for (const s of SIDES) horn(q, s, [V(5.4, 14, -1), V(9, 33, -4), V(15, 29, -27)], 4.6, 1, bone(rgb('B9A78C'), rgb('5B4D41'), 0.5, 1, 9), { n: 10 }); const P = part({ join: 1.6, melt: 0.8, rim: [0.6, 2.4] }), { hp, H, hk, K, fl } = q, sw = ((q.p.dog && q.p.dog.flop) || 0) * 2; cone(P, hp(0, -13 * H, 21 * H), 4 * hk, hp(sw, (-15 - 11 * fl ** 0.5) * H, 20 * H), 0.8, () => put(K.fur), 0, 1, true); tuftOn(q, () => tone(K.fur, 0.1), 3.6); } });
  add_('sheep', { kind: 'beast', wool: true, skull: [16.5, 15.5, 17], h: 0.9, long: 1, body: 0.94, neck: 0.9, leg: 0.74, hoof: rgb('3A3330'), hoofR: 1.16, cloven: true, headUp: 1, headOut: 4, soft: 0.8, tail: [9, 5, 5], tailUp: 0.1,
    ear: { kind: 'leaf', at: [14, 4, -1], w: 6.4, l: 19, lean: 1.86, twist: 0.45, shape: 1 }, snout: { l: 14, r0: 10.6, r1: 7.6, y: -6, nose: 0.85, noseCol: (K) => tone(K.alt, lum(K.alt) > 0.4 ? -0.6 : 0.3) }, eye: { az: 0.66, el: 0.16, r: 4.5, w: 1.1 },
    coat(K, two) { const { fur, alt } = K; K.leg = () => put(alt); K.skull = () => put(alt); K.snout = () => put(alt); K.ear = () => put(alt); },
    grow(q) { // a cloud with a face
      const { ringAt, sk, K, fl, kx, hp, H, hk } = q, f = fl ** 0.3, breed = (q.style.pattern || 'solid') === 'breed', c = q.curl(K.fur), P = part({ join: 1.6, melt: 0.6, kin: 'wool' }), dyed = (t, a) => { if (breed) return c; K.body(t, a, cos(a), sin(a), 0, 30); return q.curl([px[0], px[1], px[2]]); }; // each curl takes the colour of the skin under it
      for (let i = 0; i < 5; i++) { const t = 0.04 + i * 0.23, m = 9; for (let j = 0; j < m; j++) { const a = (j + (i % 2) * 0.5) / m * TAU - PI; if (abs(a) > 2.75) continue; sphere(P, ringAt(t, a), (7.4 + 0.9 * hash(i, j, 1)) * f * kx, dyed(t, a)); } }
      for (let j = 0; j < 5; j++) sphere(P, add(ringAt(0.0, (j - 2) * 0.8), q.tf, -5 * f), 7.4 * f * kx, dyed(0, (j - 2) * 0.8)); for (let j = -2; j <= 2; j++) sphere(P, q.neckAt(0.12, j * 0.72), 7.2 * f * kx, c); for (let j = -1; j <= 1; j++) sphere(P, q.neckAt(0.35, PI + j * 0.7), 7 * f * kx, c);
      const T = part({ join: 1.2, melt: 0.5, rim: [1, 3.4], kin: 'head' }); for (const [x, y, z, r] of [[0, 16, -1, 9], [-8.5, 14, 0, 7], [8.5, 14, 0, 7], [-4.6, 13.6, 7.5, 6.2], [4.6, 13.6, 7.5, 6.2], [0, 17.5, 5, 6.4], [0, 13, -10, 8]]) sphere(T, hp(x * H, y * H, z * H), r * hk * f, c, true);
    } });

  // ================================================================ MONKEY
  const flat = (o) => Object.assign({ kind: 'beast', ape: true, hold: 'hand', skull: [22, 19, 18.5], h: 0.98, long: 0, body: 0.88, neck: 0.86, leg: 0.8, arm: 1.12, paw: 0.98, front: 2, headUp: 0, tail: [66, 2.7, 2.2], tailUp: 0.7, tailCurl: 2.4,
    ear: { kind: 'round', at: [19.5, 2, -2], w: 10.5, l: 13, lean: 1.3, shape: 1 }, snout: { l: 4.6, r0: 9.6, r1: 8, y: -6.6, nose: 0, split: 0 }, eye: { az: 0.36, el: 0.1, r: 4.4, w: 0.8 },
    coat(K, two) { const { fur, alt } = K; K.body = (t, th, U, L, F) => two(fur, blendRgb(fur, alt, 0.6), lum(fur) > 0.25 ? ss(-U, 0.5, 0.75) : 0); K.neck = (t, F) => two(fur, blendRgb(fur, alt, 0.6), ss(F, 0.5, 0.75)); K.leg = (n, t) => two(fur, alt, ss(t, 0.86, 0.92)); K.foot = () => put(alt); K.skull = mask(K, two, alt); K.snout = () => put(alt); K.jaw = () => put(alt); K.ear = () => put(alt); },
    mark(ctx, q, scale) { // nostrils and a brow line
      const { hp, H, K } = q, s0 = q.B.snout, dk = css(tone(K.alt, -0.55)); ctx.fillStyle = dk; for (const s of SIDES) { const w = project(hp(s * 1.9 * H, (s0.y + 5.6) * H, (11 + s0.l + s0.r1 * 0.62) * H)); if (depthAt(w.x, w.y) > w.depth + 2.4) continue; ctx.beginPath(); ctx.ellipse(w.x, w.y, 0.95, 0.75, 0, 0, TAU); ctx.fill(); }
      const o = clamp((q.p.mouth && q.p.mouth.open) || 0, 0, 1); if (o > 0.05 || ((q.p.dog && q.p.dog.jaw) || 0) > 0.05) return; const P = [-5, -3, 0, 3, 5].map((x) => { const w = project(hp(x * H, (s0.y - 1.6 - 1.4 * (1 - (x / 5) ** 2)) * H, (11 + s0.l + s0.r1 * 0.97 - abs(x) * 0.5) * H)); return { x: w.x, y: w.y, ok: depthAt(w.x, w.y) < w.depth + 2.4 }; }); ctx.strokeStyle = dk; ctx.lineWidth = max(1, minLine(scale)); openLine(ctx, P);
    }, props(ctx, q) { // a banana, half peeled
      const k = clamp((q.p.dog && q.p.dog.food) || 0, 0, 1); if (k < 0.1) return; const o = project(lerp(q.sk.legFL.foot, q.sk.legFR.foot, 0.5)), a = ctx.globalAlpha; ctx.save(); ctx.globalAlpha = a * k; ctx.translate(o.x, o.y - 3); ctx.lineJoin = 'round'; const P = (d, c) => { const q2 = new Path2D(d); ctx.strokeStyle = Rig.COLORS.sticker; ctx.lineWidth = 2.4; ctx.stroke(q2); ctx.fillStyle = c; ctx.fill(q2); };
      P('M-3 -2C-3 -10 0 -14 3 -15C5 -10 4 -5 3 -1Z', '#FFF3C9'); P('M-4 -3C-6 4 -3 10 2 13C5 11 5 4 4 -2C7 0 9 3 10 6C10 0 7 -5 3 -5C0 -6 -3 -5 -4 -3C-8 -2 -10 1 -10 5C-8 1 -6 0 -4 0Z', '#F8CF3C'); ctx.restore();
    } }, o);
  // a bare heart-shaped face
  const mask = (K, two, skin) => (x, y, z) => two(K.fur, skin, ss(z, 0.1, 0.25) * max(1 - ss(hypot((abs(x) - 0.33) / 0.46, (y - 0.22) / 0.42), 0.86, 1), 1 - ss(hypot(x / 0.62, (y + 0.36) / 0.5), 0.88, 1)));
  add_('monkey', flat({ grow(q) { const { hp, H, hk, K, fl } = q; crest(q, 3, (t) => [hp((t - 0.5) * 9 * H, 16 * H, 2 * H), unit(add(q.Y, q.X, (t - 0.5) * 1.2)), 8 * hk * fl ** 0.5, 3.6 * hk], () => put(K.fur), { join: 2, kin: 'head' }); } }));
  add_('chimp', flat({ noTail: true, tail: [4, 2, 2], body: 1.02, breast: 1.12, neck: 0.98, leg: 0.98, arm: 1.3, front: 6, skull: [21.5, 19, 18.5], ear: { kind: 'round', at: [19, 3, -1], w: 13, l: 17, lean: 1.25, shape: 1 }, snout: { l: 7.6, r0: 11, r1: 9.4, y: -7, nose: 0 }, eye: { az: 0.35, el: 0.14, r: 4, w: 0.9 } }));
  add_('gorilla', flat({ noTail: true, tail: [4, 2, 2], body: 1.2, breast: 1.2, rump: 0.92, neck: 1.02, leg: 1.2, shoulder: 1.2, arm: 1.34, front: 8, headUp: -4, headOut: 2, wide: 1.15, skull: [20.5, 19, 19], ear: { kind: 'round', at: [18.5, 2, -3], w: 6.6, l: 8.5, lean: 1.3, shape: 1 }, snout: { l: 7, r0: 11.4, r1: 9.8, y: -7, nose: 0 }, eye: { az: 0.33, el: 0.13, r: 3.6, w: 0.9 },
    coat(K, two) { const { fur, alt } = K, skin = tone(blendRgb(fur, [136, 124, 130], 0.5), 0); K.skin = skin; K.body = (t, th, U) => two(fur, alt, ss(U, 0.05, 0.4) * (1 - ss(t, 0.62, 0.86)) * ss(t, -0.05, 0.1)); K.leg = (n, t) => put(fur); K.foot = () => put(skin); K.skull = mask(K, two, skin); K.snout = () => put(skin); K.jaw = () => put(skin); K.ear = () => put(skin); K.neck = () => put(fur); },
    grow(q) { const { hp, H, hk, K } = q; ball(part({ join: 4, kin: 'head' }), hp(0, 12 * H, -4 * H), q.X, q.Y, q.Z, 12 * hk, 14 * hk, 14 * hk, () => put(K.fur)); cone(part({ join: 1.6, rim: [0.4, 1.8], kin: 'head' }), hp(-7 * H, 7.6 * H, 14.6 * H), 4.2 * hk, hp(7 * H, 7.6 * H, 14.6 * H), 4.2 * hk, () => put(K.skin || K.alt), 0, 1, true); } }));

  // ================================================================ PIG
  add_('pig', { kind: 'beast', skull: [20.5, 18.5, 18.5], h: 0.66, long: 5, body: 1.2, neck: 1.2, leg: 0.82, hoof: rgb('8C5A55'), hoofR: 1.06, cloven: true, headUp: 0, headOut: 2, noTail: true, tail: [6, 2, 1.2], tailUp: 0.9, tailCurl: 1, wide: 1.06,
    ear: { kind: 'flap', at: [11.5, 14, 0], w: 9.6, l: 20, lean: 0.34, shape: 1 }, snout: { l: 9.5, r0: 10.2, r1: 8.6, y: -5, nose: 0, pad: [9.6, 7.8, 3, 0, 5], padJoin: 0.8, padCol: (K) => tone(K.fur, -0.12), holeX: 0.36, holeY: 0.05, hole: 0.2, holeTall: 0.7 }, eye: { az: 0.56, el: 0.16, r: 3.9, w: 0.7 },
    coat(K, two) { const { fur, alt } = K; K.body = (t, th, U) => two(fur, alt, 0.8 * ss(-U, 0.35, 0.7)); K.snout = () => put(fur); K.ear = (s, t) => put(tone(fur, -0.07)); },
    grow(q) { // a corkscrew
      const { sk, tf, rad, kx, K } = q, w = 0.35 * sin(((q.p.dog && q.p.dog.t) || 0) * 9) * ((q.p.dog && q.p.dog.wag) || 0), l = num(q.style.tail, 1, 0.35, 1.45), side = unit(cross(V(0, 1, 0), tf)), o = add(add(sk.pelvis, tf, -rad(0) * 0.9), q.back, rad(0) * 0.42), P = part({ join: 1, rim: [0.5, 2] }), n = 16, at = (t) => { const a = t * TAU * 1.75, r = 4.4 * ss(t, 0, 0.35); return add(add(add(o, tf, -(2 + 11 * t) * l), side, (sin(a) * r + w * 12 * t) * l), V(0, 1, 0), (4 * t + (1 - cos(a)) * r) * l); };
      for (let i = 0; i < n; i++) cone(P, at(i / n), mix(2.6, 1.7, i / n) * kx, at((i + 1) / n), mix(2.6, 1.7, (i + 1) / n) * kx, () => put(tone(K.fur, -0.05)));
    }, props(ctx, q) { mud(ctx, q); } });
  add_('boar', { kind: 'beast', skull: [18.5, 17.5, 19.5], h: 0.8, long: 6, body: 1.16, breast: 1.2, rump: 0.92, neck: 1.34, leg: 0.8, shank: 0.86, hoof: rgb('2A2320'), hoofR: 1.12, cloven: true, headUp: -5, headOut: 5, tail: [24, 1.9, 1.2], tailUp: -0.5, tailCurl: 0.4, tuft: 2.6, tuftCol: (K) => tone(K.fur, -0.4),
    ear: { kind: 'leaf', at: [10, 14.5, -4], w: 8, l: 17, lean: 0.36, twist: 0.3, shape: 1 }, snout: { l: 20, r0: 11, r1: 7.4, y: -6, nose: 0, pad: [8, 6.6, 2.8, 0, 4], padJoin: 0.8, padCol: () => [128, 92, 86], holeX: 0.36, holeY: 0.05, hole: 0.2, holeTall: 0.7 }, eye: { az: 0.6, el: 0.24, r: 3.5, w: 0.9 },
    coat(K, two) { const { fur, alt } = K; K.body = (t, th, U) => { put(fur); over(alt, 0.4 * ss(-U, 0.3, 0.8)); over(tone(fur, -0.3), 0.7 * ss(t, 0.6, 1) * ss(U, 0, 0.6)); }; K.neck = () => put(tone(fur, -0.16)); K.leg = (n, t) => two(fur, tone(fur, -0.5), ss(t, 0.45, 0.7)); K.skull = (x, y, z) => two(fur, alt, 0.55 * ss(abs(x), 0.5, 0.75) * ss(-y, -0.1, 0.3)); K.snout = (t) => two(fur, tone(fur, -0.3), ss(t, 0.3, 1)); K.ear = () => put(tone(fur, -0.25)); },
    grow(q) { const { K, fl, hp, H, hk } = q, c = tone(K.fur, -0.5), f = fl ** 0.5, up = 1 + 0.5 * ((q.p.dog && q.p.dog.bristle) || 0); crest(q, 12, (t) => { const [a, d] = t < 0.62 ? ridge(q, 0.3 + t * 1.1) : nape(q, (t - 0.62) * 2.5); return [add(a, d, -1.5), unit(add(d, q.tf, -0.45)), (5 + 7.5 * sin(PI * clamp(t * 1.05, 0, 1))) * f * up, 3.6]; }, () => put(c));
      for (const s of SIDES) horn(q, s, [V(7, -10.5, 24), V(13.5, -10, 27), V(12.4, -0.5, 25.5)], 2.3, 0.5, () => put([250, 243, 226]), { n: 5, part: { join: 0.3, rim: [0.2, 1.1] } }); }, props(ctx, q) { mud(ctx, q); } });

  // ================================================================ DRAGON of the west
  add_('eurodragon', { kind: 'beast', skull: [21, 18, 19.5], h: 0.98, long: 5, body: 1.12, neck: 0.94, leg: 1.06, paw: 1.06, thigh: 1.12, headUp: 5, headOut: 1, tail: [66, 7.6, 1.8], tailUp: 0.12, tailCurl: 1.1,
    ear: null, snout: { l: 15, r0: 11, r1: 8, y: -5, nose: 0, pad: [8.4, 5.8, 4.6, 1.2, 2.6], padJoin: 2.4, padCol: (K) => K.fur, holeX: 0.42, holeY: 0.45, hole: 0.17 }, eye: { az: 0.52, el: 0.2, r: 4.9, w: 1.5 },
    coat(K, two) { const { fur, alt } = K, plate = (v) => 1 - ss(abs(frac(v) - 0.5), 0.4, 0.46); K.body = (t, th, U, L, F) => { put(fur); if (U > 0.1) { const n = near(t * 5, th * 2.2, 2); over(tone(fur, -0.16), 0.7 * dot1(0.16)(n)); } over(blendRgb(tone(alt, -0.2), alt, plate(t * 7)), ss(-U, 0.38, 0.46)); }; K.neck = (t, F) => { put(fur); over(blendRgb(tone(alt, -0.2), alt, plate(t * 4)), ss(F, 0.38, 0.48)); }; K.tail = (t, U) => { put(fur); over(alt, ss(-U, 0.35, 0.5)); }; K.foot = () => put(tone(fur, -0.12)); K.jaw = () => put(alt); K.snout = (t, U) => put(fur); },
    grow(q) {
      const { K, hp, H, hk, size, kx, sk, I } = q, d = q.p.dog || {}, spike = tone(blendRgb(K.fur, K.alt, 0.25), -0.25), tl = sk.tail, n = tl.length - 1, sp = (t) => put(spike);
      crest(q, 5, (t) => { const [a, u] = ridge(q, 0.06 + 0.84 * t); return [add(a, u, -1), unit(add(u, q.tf, -0.35)), 8.4, 3.7]; }, sp, { join: 0.6, melt: 0 }); crest(q, 3, (t) => { const [a, u] = nape(q, 0.12 + 0.72 * t); return [add(a, u, -1), unit(add(u, V(0, 0.3, 0))), 7, 3.2]; }, sp, { join: 0.6, melt: 0 });
      crest(q, 5, (t) => { const i = 1 + floor(t * (n - 3)), dv = unit(sub(tl[i + 1], tl[i])), u = unit(add(V(0, 1, 0), dv, -dv.y)); return [add(tl[i], u, q.tr(i) - 1.4), unit(add(u, dv, 0.4)), mix(6.4, 3.2, t), mix(3, 1.8, t)]; }, sp, { join: 0.6, melt: 0 });
      { const a = tl[n], dv = unit(sub(a, tl[n - 1])), u = unit(add(V(0, 1, 0), dv, -dv.y)), P = part({ join: 0.8, rim: [0.4, 2] }); blade(P, add(a, dv, -3), add(a, dv, 4), u, 0.6, 6.6, 1, sp, 0, 1); blade(P, add(a, dv, 4), add(a, dv, 13), u, 6.6, 0.3, 1, sp, 0, 1); }
      for (const s of SIDES) { horn(q, s, [V(8, 13, -3), V(15, 25, -9), V(13, 27, -25)], 4.4, 0.8, bone(HORN, rgb('A08B66'), 0.6, 1, 6)); horn(q, s, [V(17.5, -1, -6), V(26, 0, -14)], 4 * size, 0.7, sp, { n: 2 }); horn(q, s, [V(16.5, 7, -7), V(25, 12, -16)], 4.2 * size, 0.7, sp, { n: 2 });
        batWing(q, s, clamp(d.wing == null ? 0.42 : d.wing, 0, 1), clamp(d.flap || 0, -1, 1), tone(K.fur, -0.12), blendRgb(K.inner, K.fur, 0.1), 1.02); }
    }, props(ctx, q) { fire(ctx, q, (q.p.dog && q.p.dog.fire) || 0, (q.p.dog && q.p.dog.t) || 0); } });

  // ================================================================ ROOSTER and other two-legged animals
  /* pose.bird, flat numbers so that two poses can be mixed: y height of the body, z, x, pitch (+ = breast down), roll; hx hy hz the skull
     relative to its place at rest, hyaw hpitch hroll; wl wr wings 0 folded .. 1 out; flap; fan 0..1 tail feathers; beak 0..1; puff 0..1
     fluffed up; fl* fr* the feet (x y z); tuck 0..1 legs drawn up under the body; bury 0..1 head in the sand. */
  const birdRest = () => ({ x: 0, y: 0, z: 0, pitch: 0, roll: 0, hx: 0, hy: 0, hz: 0, hyaw: 0, hpitch: 0, hroll: 0, wl: 0, wr: 0, flap: 0, fan: 0, beak: 0, puff: 0, flx: 6, fly: 0, flz: 0, frx: -6, fry: 0, frz: 0, tuck: 0, bury: 0, t: 0 });
  const YOLK = [244, 170, 60];
  const bird = (o) => Object.assign({ kind: 'bird', bird: true, body: [15.5, 15, 18.5], leg: 15, legR: 2, foot: 7.5, skull: [15, 14, 14.5], head: [0, 30, 13], neck: [10.5, 8.4], beak: { l: 8, r: 4.4, h: 0.9 }, eye: { az: 0.72, el: 0.16, r: 3.7, w: 0.7 }, tail: [0, 0, 0], legCol: () => YOLK, wing: 13, ear: null, snout: null, noTail: true }, o);
  function birdFrame(pose, style, B) {
    const b = Object.assign(birdRest(), pose.bird), r = pose.root, H = num(style.head, 1, 0.75, 1.35), fat = pow(num(style.chub, 1, 0.78, 1.4), 0.6), cy = cos(r.yaw), sy = sin(r.yaw), cr = cos(r.roll || 0), sr = sin(r.roll || 0), pv = r.pivotY || 0;
    const turn = (v, p, rl) => { const x1 = v.x * cos(rl) - v.y * sin(rl), y1 = v.x * sin(rl) + v.y * cos(rl), y2 = y1 * cos(p) - v.z * sin(p), z2 = y1 * sin(p) + v.z * cos(p); return V(x1, y2, z2); };
    const out = (v) => { const x = v.x * cr - v.y * sr, y = v.x * sr + v.y * cr; return V(x * cy + v.z * sy, y, -x * sy + v.z * cy); }, dir = (v) => out(v), at = (v) => { const d = out(V(v.x, v.y - pv, v.z)); return V(r.x + d.x, r.y + pv + d.y, r.z + d.z); };
    const legs = B.leg * (1 - 0.86 * b.tuck), C0 = V(b.x, legs + B.body[1] * 0.86 * fat + b.y, b.z), bod = (x, y, z) => at(add(C0, turn(V(x, y, z), b.pitch, b.roll))), bdir = (x, y, z) => dir(turn(V(x, y, z), b.pitch, b.roll));
    // the head keeps its own balance: tilting the body moves it only half as much
    const h0 = V(B.head[0], B.head[1], B.head[2]), hv = lerp(h0, turn(h0, b.pitch, b.roll), 0.55), hc = add(add(C0, hv), V(b.hx, b.hy, b.hz)), hturn = (v) => { const a = turn(v, b.hpitch, b.hroll); return V(a.x * cos(b.hyaw) + a.z * sin(b.hyaw), a.y, -a.x * sin(b.hyaw) + a.z * cos(b.hyaw)); };
    const k = 0.8, hx = dir(hturn(V(k, 0, 0))), hy = dir(hturn(V(0, k, 0))), hz = dir(hturn(V(0, 0, k))), head = at(hc), hp = (x, y, z) => add(add(add(head, hx, x), hy, y), hz, z);
    const foot = (s) => s > 0 ? at(V(b.flx, b.fly, b.flz)) : at(V(b.frx, b.fry, b.frz)), ft = [foot(1), foot(-1)], fw = dir(V(0, 0, 1)), lat = dir(V(1, 0, 0));
    if (b.tuck > 0.5) for (const f of ft) f.y = max(f.y, r.y);
    const chest = bod(0, B.body[1] * 0.3, B.body[2] * 0.5), pelvis = bod(0, 0, -B.body[2] * 0.5), up = dir(V(0, 1, 0)), mk = (f, s) => ({ hip: bod(s * 6, -B.body[1] * 0.5, 0), knee: lerp(f, bod(s * 6, -B.body[1] * 0.5, 0), 0.5), paw: f, foot: add(f, V(0, 1.5, 0)), toe: add(f, fw, 6), dir: fw, _side: s, _front: true, floor: f });
    const sk = { root: V(r.x, r.y, r.z), pelvis, chest, spine: bod(0, 0, 0), neck: lerp(chest, head, 0.5), head, crown: hp(0, B.skull[1] * H + (B.crown || 12), 0), headAxes: { x: hx, y: hy, z: hz }, legFL: mk(ft[0], 1), legFR: mk(ft[1], -1), legBL: mk(ft[0], 1), legBR: mk(ft[1], -1), tail: [bod(0, 4, -B.body[2])], earL: { base: head, tip: head }, earR: { base: head, tip: head } };
    sk.mouthAt = hp(0, -1.5 * H, (B.skull[2] * 0.92 + B.beak.l * 0.9) * H);
    Object.defineProperty(sk, '_', { value: { F: { dir, kx: 1 }, mid: bod(0, 2, 0), neckCtl: bod(0, B.body[1] * 0.75, B.body[2] * 0.72), back: up, up: 0.5, sl: B.body[2], hp }, enumerable: false });
    return { sk, b, H, fat, at, dir, bod, bdir, hp, fw, lat, ft };
  }
  function birdBuild(pose, style, B) {
    const f = birdFrame(pose, style, B), { sk, b, H, fat, dir, bod, bdir, hp, fw, lat, ft } = f, K = makeCoat(style, B), hk = 0.8 * H, fl = num(style.fluff, 1, 0.65, 2.6), pf = 1 + 0.12 * b.puff + (fl - 1) * 0.06, [rx, ry, rz] = B.body.map((v) => v * fat * pf), tailS = num(style.tail, 1, 0.35, 1.45), size = num(style.ears, 1, 0.5, 1.55);
    begin(); const X = bdir(1, 0, 0), Y = bdir(0, 1, 0), Z = bdir(0, 0, 1), body = part({ join: 4 }), q = { sk, p: pose, b, K, B, H, hk, hp, bod, bdir, dir, fw, lat, X: unit(sk.headAxes.x), Y: unit(sk.headAxes.y), Z: unit(sk.headAxes.z), S: B.skull, isDog: true, style, fl, size, tailS, body: [rx, ry, rz], bX: X, bY: Y, bZ: Z, fat };
    const skin = (x, y, z) => K.body(z * 0.5 + 0.5, atan2(x, y), y, x, z * 0.5, 30);
    ball(body, sk.spine, X, Y, Z, rx, ry, rz, skin); ball(body, bod(0, ry * 0.12, rz * 0.34), X, Y, Z, rx * 0.86, ry * 0.92, rz * 0.72, (x, y, z) => skin(x * 0.9, y, 0.34 + z * 0.66)); if (B.rumpUp) cone(body, bod(0, ry * 0.2, -rz * 0.45), rx * 0.66, bod(0, ry * B.rumpUp, -rz * 1.12), rx * 0.3, () => K.body(0.05, 0.6, 0.4, 0, -0.5, 30));
    // neck
    const n0 = bod(0, ry * 0.32, rz * 0.5), n1 = sk._.neckCtl, hd = hp(0, -B.skull[1] * 0.3 * H, -1), N = B.neckN || 5, nr = (t) => mix(B.neck[0] * fat * pf, B.neck[1], pow(t, B.neckP || 0.7)), np = part({ join: B.neckJoin || 4, kin: 'body' }); let last = n0;
    for (let i = 0; i < N; i++) { const t1 = (i + 1) / N, c = bez(n0, n1, hd, t1), u = unit(sub(c, last)); cone(np, last, nr(i / N), c, nr(t1), (t, x, y, z) => K.neck(t, x * fw.x + y * fw.y + z * fw.z, x * lat.x + y * lat.y + z * lat.z), i / N, t1); last = c; }
    // legs
    const lc = B.legCol(K), legc = () => put(lc), claw = () => put(tone(lc, -0.12)), thigh = B.thighCol ? B.thighCol(K) : null;
    SIDES.forEach((s, i) => {
      if (b.tuck > 0.75) return; const P = part({ join: 0.8, melt: 0.4, rim: [0.6, 2.4] }), hip = bod(s * rx * 0.42, -ry * 0.55, 1), F0 = add(ft[i], V(0, 1.6, 0)), back = add(lerp(hip, F0, 0.52), fw, B.knee == null ? -2.4 : B.knee), lift = clamp((ft[i].y - sk.root.y) / 8, 0, 1), k = B.legR;
      cone(P, hip, k * (B.thigh || 1.9), back, k * 1.15, thigh ? () => put(thigh) : legc); cone(P, back, k * 1.1, F0, k * 0.95, legc);
      for (const a of B.toes || [-0.55, 0, 0.55]) { const d = add(mul(fw, cos(a)), lat, sin(a)); cone(P, F0, k * 0.95, add(add(F0, d, B.foot * (a ? 0.88 : 1)), V(0, -lift * 4.5, 0)), k * 0.62, claw); } if (!B.toes) cone(P, F0, k * 0.9, add(F0, fw, -B.foot * 0.55), k * 0.55, claw);
    });
    // wings: a rounded fan of three feather groups that opens out sideways
    SIDES.forEach((s) => {
      const o = clamp(s > 0 ? b.wl : b.wr, 0, 1.1), fp = b.flap * o, W = B.wing * (0.6 + 0.4 * size), P = part({ join: 1, melt: 1, rim: [0.7, 2.6] }), root = bod(s * rx * 0.84, ry * 0.36, rz * 0.34), fold = [[-0.95, -0.25], [-0.98, -0.52], [-0.84, -0.86]], open = [[-0.05, 0.55], [-0.34, 0.3], [-0.68, 0.05]];
      fold.forEach(([fz, fy], i) => { const [oz, oy] = open[i], a = unit(V(s * 0.16, fy, fz)), e = unit(V(s, oy + fp * 0.95, oz)), d = unit(lerp(a, e, o)), v = bdir(d.x, d.y, d.z), l = W * [1.24, 1.12, 0.86][i] * mix(1, 1.34, o), r0 = W * 0.36, r1 = W * 0.27, st = add(root, bdir(s * 0.8 * (1 - o), -i * 1.6 * (1 - o), 0), 1); cone(P, st, r0, add(st, v, l * 0.62), r1 * 1.12, (t) => K.wing(t * 0.6, i), 0, 1); cone(P, add(st, v, l * 0.62), r1 * 1.12, add(st, v, l), r1 * 0.5, (t) => K.wing(0.6 + t * 0.4, i), 0, 1); });
    });
    // head
    const head = part({ join: B.headJoin || 3, rim: B.headRim || null, kin: 'head' }), S0 = B.skull, sh = (x, y, z) => K.skull(x, y, z); ball(head, sk.head, q.X, q.Y, q.Z, S0[0] * hk, S0[1] * hk, S0[2] * hk, sh);
    const bk = B.beak, op = clamp(max(b.beak, (pose.mouth && pose.mouth.open) || 0), 0, 1), bc = bk.col ? bk.col(K) : YOLK, z0 = (S0[2] * 0.72) * H, z1 = (S0[2] * 0.92 + bk.l) * H, by = (bk.y == null ? -1.5 : bk.y) * H, P = part({ join: 0.6, rim: [0.5, 2] });
    if (op > 0.05) { cone(part({ join: 0.5 }), hp(0, by - 1.4 * H, z0), bk.r * 0.72 * hk, hp(0, by - 1.6 - op * 3 * H, z1 - 3 * H), bk.r * 0.4 * hk, () => put([150, 40, 48]), 0, 1, true); cone(P, hp(0, by - 2.2 * H, z0), bk.r * 0.7 * hk, hp(0, by - (2 + op * 6.4) * H, z1 - 2.4 * H - op * 2), bk.r * 0.24 * hk, () => put(tone(bc, -0.14))); }
    else cone(P, hp(0, by - 1.7 * H, z0), bk.r * 0.74 * hk, hp(0, by - 1.5 * H, z1 - 1.6 * H), bk.r * 0.26 * hk, () => put(tone(bc, -0.16)));
    const w = bk.wide || 1; for (const s of w > 1 ? SIDES : [0]) cone(P, hp(s * bk.r * (w - 1) * H, by, z0), bk.r * hk, hp(s * bk.r * (w - 1) * 0.6 * H, by - bk.h * H + op * 1.4 * H, z1), bk.r * (bk.tip || 0.24) * hk, () => put(bc));
    if (B.grow) B.grow(q); return q;
  }
  const plain = (K) => { K.wing = (t) => put(tone(K.fur, -0.1 - 0.06 * t)); };
  // flat red skin: comb and wattles. pts = [y, z, radius] in skull units
  const comb = (q, pts, col, w = 2.1) => { const P = part({ join: 1.2, melt: 1.2, rim: [0.4, 1.8] }), { hp, H, hk } = q, k = 0.7 + 0.3 * q.size; for (const [y, z, l, a] of pts) cone(P, hp(0, y * H, z * H), w * hk, hp(0, (y + l * k * cos(a)) * H, (z - l * k * sin(a)) * H), w * 0.82 * hk, () => put(col), 0, 1, true); };
  const wattle = (q, col, l, r, y = -7) => { const { hp, H, hk, b } = q; for (const s of SIDES) { const P = part({ join: 1, rim: [0.4, 1.6] }), a = hp(s * 2.6 * H, y * H, 12.5 * H); cone(P, a, r * 0.7 * hk, add(a, add(V(0, -l * hk, 0), q.dir(V(-b.hroll * 6 * s, 0, 0)))), r * hk, () => put(col), 0, 1, true); } };
  // long feathers from the rump: [side lean, rise, length, width], arching over
  function plumes(q, list, colour, o) {
    const { bod, bdir, body: [rx, ry, rz], tailS } = q, k = tailS, wag = (o && o.wag) || 0;
    list.forEach(([side, rise, l, w, droop], i) => { const P = part(Object.assign({ join: 1, melt: 0.8, rim: [0.5, 2.2], kin: 'tail' }, o && o.part)), a = bod(side * 3, ry * 0.42, -rz * 0.86), d = unit(V(side + wag, rise, -1)), c = add(a, bdir(d.x, d.y, d.z), l * 0.62 * k), e = add(c, bdir(side * 0.5, rise * 0.25 - (droop == null ? 0.9 : droop), -0.9), l * 0.55 * k), n = 6; for (let j = 0; j < n; j++) { const t0 = j / n, t1 = (j + 1) / n, wd = (t) => w * (0.62 + 0.5 * sin(PI * min(1, t * 1.05))) * (t > 0.86 ? 0.75 : 1); cone(P, bez(a, c, e, t0), wd(t0), bez(a, c, e, t1), wd(t1), (t) => colour(i, t), t0, t1); } });
  }
  // a wheel of feathers standing up behind the bird. open 0..1 spreads and raises it; feather(t, i, s) paints
  function wheelTail(q, n, len, width, open, feather, o) {
    const { bod, bdir, body: [rx, ry, rz], tailS } = q, P = part(Object.assign({ join: 0.8, rim: [0.4, 2], kin: 'tail' }, o)), base = bod(0, ry * 0.3, -rz * 0.72), span = 1.62 * open + 0.1, l = len * tailS;
    for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0, a = u * span, back = mix(-1, -0.34, open), rise = mix(0.02, 1, open), d = unit(bdir(sin(a) * mix(0.35, 1, open), cos(a) * rise + (1 - open) * 0.02 - ((o && o.droop) || 0) * max(0, 1 - open * 2.4) ** 2, back)), W = unit(bdir(cos(a) * 1, -sin(a) * rise, 0)), L = l * (1 - 0.12 * u * u), M = 2; for (let j = 0; j < M; j++) { const t0 = j / M, t1 = (j + 1) / M, hw = (t) => width * (0.34 + 0.66 * ss(t, 0, 0.75)); blade(P, add(base, d, L * t0), add(base, d, L * t1), W, hw(t0), hw(t1), 0.7, (s, t) => feather(t, i, s), t0, t1); } if (o && o.tip) sphere(P, add(base, d, L), width * 0.98, () => feather(1.1, i, 0)); }
  }
  function birdMark(ctx, q, scale) { if (q.B.bark) q.B.bark(ctx, q, scale); }

  add_('chick', bird({ body: [14, 13, 14.5], leg: 7, legR: 1.7, foot: 6, skull: [19, 17.5, 18], head: [0, 20, 5], neck: [12, 11], beak: { l: 7.5, r: 4.4, h: 0.8 }, eye: { az: 0.56, el: 0.08, r: 3.9, w: 0.5 }, wing: 9.5, rumpUp: 0.5, headJoin: 5,
    coat(K, two) { plain(K); K.body = (t, th, U) => two(K.fur, K.alt, ss(-U, 0.3, 0.7)); K.skull = (x, y, z) => two(K.fur, blendRgb(K.fur, K.inner, 0.42), 1 - ss(hypot(abs(x) - 0.62, y + 0.26, (z - 0.68) * 0.7), 0.1, 0.2)); K.wing = (t) => put(tone(K.fur, -0.1)); },
    grow(q) { crest(q, 3, (t) => [q.hp((t - 0.5) * 5 * q.H, 15.5 * q.H, 0), unit(add(add(q.Y, q.X, (t - 0.5) * 1.6), q.Z, -0.25)), 7.4 * q.hk * q.fl ** 0.5, 2.2 * q.hk], () => put(q.K.fur), { join: 1.2, kin: 'head' }); } }));
  add_('rooster', bird({ body: [15, 15, 18], leg: 16, legR: 2.1, head: [0, 34, 13.5], skull: [13.6, 13.4, 13.4], neck: [13.5, 8], neckP: 0.9, beak: { l: 8, r: 4.2, h: 1.1 }, thighCol: (K) => tone(K.fur, -0.2), wing: 15, crown: 20,
    coat(K, two) { const { fur, alt } = K, gold = blendRgb(fur, [255, 186, 60], 0.72); K.gold = gold; K.body = (t, th, U, L, F) => two(fur, alt, max(ss(-U, 0.1, 0.45), ss(F, 0.28, 0.42) * ss(-U, -0.3, 0.2))); K.neck = (t, F, L) => { put(gold); over(tone(fur, 0.05), 0.75 * (1 - ss(abs(frac(atan2(L, F) * 2.6 + 0.5) - 0.5), 0.1, 0.24)) * (1 - ss(t, 0.35, 0.8))); }; K.skull = () => put(gold); K.wing = (t, i) => { put(i === 1 ? blendRgb(fur, alt, 0.0) : i ? tone(fur, -0.16) : alt); if (i === 0) over(tone(alt, -0.3), ss(t, 0.6, 0.9)); }; },
    grow(q) { const { K } = q, red = K.inner, g2 = tone(K.alt, 0.2); plumes(q, [[-0.16, 1.5, 30, 3.9], [0.18, 1.35, 31, 4], [-0.42, 0.95, 28, 3.8], [0.44, 0.8, 27, 3.8], [0, 0.45, 23, 4.4], [0, 1.9, 24, 3.7]], (i, t) => { put(i % 2 ? K.alt : tone(K.alt, -0.22)); over(g2, 0.5 * (1 - ss(abs(t - 0.45), 0.08, 0.3))); }); comb(q, [[11, 8, 6, -0.55], [12.5, 4, 8.4, -0.25], [13, -0.4, 8.8, 0.1], [12, -4.6, 7.6, 0.45], [9.6, -8.4, 5.8, 0.85]], red, 2.7); wattle(q, red, 7, 3.4); } }));
  add_('hen', bird({ body: [17, 15.5, 18.5], leg: 11, legR: 2, head: [0, 28, 12], skull: [14, 13.4, 13.6], neck: [12.5, 9], beak: { l: 6.6, r: 4, h: 0.9 }, thighCol: (K) => K.fur, wing: 15, rumpUp: 0.75, crown: 16,
    coat(K, two) { const { fur, alt } = K, f = near; K.body = (t, th, U) => { put(fur); const n = f(t * 5.4, th * 2.5, 7); over(alt, 0.5 * dot1(0.2)(n) * ss(U, -0.4, 0)); over(tone(fur, 0.42), 0.8 * ss(-U, 0.3, 0.75)); }; K.neck = (t, F, L) => { put(tone(fur, 0.1)); over(alt, 0.45 * (1 - ss(abs(frac(atan2(L, F) * 2.4) - 0.5), 0.08, 0.2)) * (1 - ss(t, 0.3, 0.7))); }; K.skull = () => put(tone(fur, 0.1)); K.wing = (t, i) => { put(tone(fur, -0.08 - i * 0.03)); over(alt, 0.8 * ss(t, 0.62, 0.8)); }; },
    props(ctx, q) { const k = clamp(q.b.egg || 0, 0, 1); if (k < 0.05) return; const f = q.dir(V(8, 0, 15)), o = project(V(q.sk.root.x + f.x, 5, q.sk.root.z + f.z)), a = ctx.globalAlpha; ctx.globalAlpha = a * k; ctx.beginPath(); ctx.ellipse(o.x, o.y, 5.4, 6.8, 0.1, 0, TAU); ctx.strokeStyle = Rig.COLORS.sticker; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = '#F6DEC4'; ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.ellipse(o.x - 1.8, o.y - 2.4, 1.3, 2, 0.4, 0, TAU); ctx.fill(); ctx.globalAlpha = a; },
    grow(q) { const { K } = q; plumes(q, [[-0.3, 1.25, 15, 4.4, 0.1], [0.3, 1.25, 15, 4.4, 0.1], [0, 1.5, 16, 4.6, 0.1]], (i, t) => { put(K.fur); over(K.alt, ss(t, 0.35, 0.8)); }); comb(q, [[11.6, 5, 4, -0.4], [12.3, 1.4, 5, 0], [11.6, -2.4, 4.2, 0.4]], K.inner, 2.2); wattle(q, K.inner, 3.8, 2.6); } }));
  add_('turkey', bird({ body: [18.5, 17, 19.5], leg: 12, legR: 2.2, head: [0, 34, 15], skull: [11.6, 11.8, 12], neck: [11, 6], neckP: 0.55, neckN: 6, beak: { l: 7, r: 3.7, h: 1.3, col: () => [226, 188, 128] }, legCol: () => [206, 134, 104], thighCol: (K) => tone(K.fur, -0.15), eye: { az: 0.74, el: 0.18, r: 3.5, w: 0.8 }, wing: 16, crown: 14,
    coat(K, two) { const { fur, alt, inner } = K, blue = [120, 176, 206]; K.body = (t, th, U, L, F) => { put(fur); const v = t * 5 + F * 1.5; over(blendRgb(fur, alt, 0.55), 0.9 * (1 - ss(abs(frac(v) - 0.5), 0.1, 0.18)) * ss(abs(th), 0, 0.3)); }; K.neck = (t) => { put(fur); over(inner, ss(t, 0.36, 0.5)); over(blue, ss(t, 0.74, 0.9)); }; K.skull = (x, y, z) => two(blue, tone(blue, 0.4), ss(y, 0.3, 0.6)); K.wing = (t, i) => { put(tone(fur, -0.12)); over([240, 230, 212], (1 - ss(abs(frac(t * 4.5 + i * 0.3) - 0.5), 0.12, 0.2)) * 0.9); }; },
    grow(q) { const { K, b, hp, H, hk } = q, o = clamp(0.42 + 0.58 * b.fan, 0, 1); wheelTail(q, 13, mix(26, 38, o), 5.6, o, (t, i, s) => { put(tone(K.fur, -0.05)); over(K.alt, 1 - ss(abs(t - 0.62), 0.05, 0.08)); over(tone(K.fur, -0.45), 1 - ss(abs(t - 0.8), 0.06, 0.09)); over([246, 236, 216], ss(t, 0.89, 0.92)); over(tone(K.fur, -0.3), 0.6 * (1 - ss(abs(s), 0.04, 0.12)) * (1 - ss(t, 0.86, 0.9))); }, { tip: true });
      const P = part({ join: 0.8, rim: [0.3, 1.4] }), a = hp(0, 4 * H, 11.4 * H), sw = b.hroll * 6; cone(P, a, 2.2 * hk, hp(2.4 * H + sw, 0, 16 * H), 2.2 * hk, () => put(K.inner), 0, 1, true); cone(P, hp(2.4 * H + sw, 0, 16 * H), 2.2 * hk, hp(4 * H + sw, -9 * H, 16.6 * H), 2 * hk, () => put(K.inner), 0, 1, true); wattle(q, K.inner, 5.5, 2.8, -7); } }));
  add_('peacock', bird({ body: [14, 13.5, 18.5], leg: 14, legR: 1.9, head: [0, 38, 15], skull: [11.4, 11.6, 12], neck: [11.5, 6], neckP: 0.6, neckN: 6, beak: { l: 7, r: 3.2, h: 0.7, col: () => [226, 214, 190] }, legCol: () => [176, 156, 138], thighCol: (K) => blendRgb(K.fur, [176, 156, 138], 0.6), eye: { az: 0.72, el: 0.1, r: 3.3, w: 0.8 }, wing: 14.5, crown: 22,
    coat(K, two) { const { fur, alt } = K; K.body = (t, th, U, L, F) => { two(blendRgb(fur, alt, 0.5), fur, ss(t + F * 0.4, 0.5, 0.85)); }; K.neck = (t, F) => two(fur, tone(fur, 0.18), 0.6 * ss(F, 0.2, 0.8)); K.skull = (x, y, z) => { put(fur); over(WHITE, max(1 - ss(hypot(abs(x) - 0.72, (y - 0.42) * 2.6, z - 0.5), 0.2, 0.3), 1 - ss(hypot(abs(x) - 0.76, (y + 0.3) * 2, z - 0.46), 0.2, 0.3))); }; K.wing = (t, i) => { put(i ? [214, 184, 140] : tone(alt, -0.1)); over([110, 84, 62], (1 - ss(abs(frac(t * 5 + i * 0.4) - 0.5), 0.14, 0.24)) * (i ? 0.8 : 0)); }; },
    grow(q) { const { K, b, hp, H, hk, bod, bdir, body: [rx, ry, rz], tailS } = q, green = K.alt, eye = (t, i, s, at, w) => { const e = hypot(s * w, (t - at) * 3.4); put(tone(green, i % 2 ? -0.14 : 0)); over(tone(green, 0.3), 0.55 * (1 - ss(abs(frac(t * 9 + abs(s) * 0.8) - 0.5), 0.1, 0.24)) * (1 - ss(t, 0.72, 0.78))); over([226, 178, 72], 1 - ss(e, 0.72, 0.8)); over([70, 190, 178], 1 - ss(e, 0.5, 0.57)); over(tone(K.fur, -0.35), 1 - ss(e, 0.26, 0.33)); };
      if (b.fan > 0.04) { wheelTail(q, 15, 58, 7.2, b.fan, (t, i, s) => eye(t, i, s, 0.88, 0.75), { tip: false, droop: 0.5 }); wheelTail(q, 12, 40, 6, b.fan, (t, i, s) => eye(t, i + 1, s, 0.86, 0.75), { join: 0.6, droop: 0.5 }); }
      else { // the train, dragged along folded
        const P = part({ join: 1.2, melt: 0.8, rim: [0.6, 2.4], kin: 'tail' }), a = bod(0, ry * 0.4, -rz * 0.7), y0 = q.sk.root.y; for (let i = 0; i < 5; i++) { const u = (i - 2) / 2, l = (58 - 7 * abs(u)) * tailS, c = add(a, bdir(u * 0.3, 0.1, -1), l * 0.4), e = add(a, bdir(u * 0.36 + 0.12 * sin(b.t * 2), 0, -1), l); e.y = max(y0 + 3.4, e.y - 26); const n = 6; for (let j = 0; j < n; j++) { const t0 = j / n, t1 = (j + 1) / n, w = (t) => mix(4.6, 6, t) * (t > 0.9 ? 0.72 : 1); cone(P, bez(a, c, e, t0), w(t0), bez(a, c, e, t1), w(t1), (t, x, y, z) => { const s = (x * q.lat.x + z * q.lat.z); if (t > 0.62) eye(t, i, s, 0.86, 0.8); else { put(tone(green, i % 2 ? -0.14 : 0)); over([226, 178, 72], 1 - ss(hypot(s, (t - 0.4) * 3.6), 0.3, 0.4)); } }, t0, t1); } } }
      const C = part({ join: 0.5, rim: [0.2, 1] }); for (let i = -2; i <= 2; i++) { const a = hp(0, 9.5 * H, 0), e = hp(i * 0.9 * H, (22 - abs(i)) * H, (-1 - i * 3.6) * H); cone(C, a, 0.8, e, 0.7, () => put(tone(K.fur, -0.2)), 0, 1, true); sphere(C, e, 2.2 * hk, () => put(blendRgb(K.fur, [70, 190, 178], 0.4)), true); } } }));
  add_('ostrich', bird({ body: [18, 15.5, 20.5], leg: 29, legR: 2.7, thigh: 2.2, knee: 3, foot: 9, toes: [-0.18, 0.4], head: [0, 45, 16.5], skull: [12, 11.4, 12.4], neck: [6.4, 4.2], neckP: 0.4, neckN: 8, neckJoin: 2.5, beak: { l: 8, r: 4.4, h: 0.4, y: -2.4, wide: 1.5, tip: 0.6, col: () => [232, 168, 134] }, legCol: (K) => K.inner, eye: { az: 0.66, el: 0.26, r: 4.6, w: 0.9 }, wing: 19, crown: 12, soft: 0.8,
    coat(K, two) { const { fur, alt, inner } = K; K.body = () => put(fur); K.neck = (t) => two(alt, inner, ss(t, 0.14, 0.26)); K.skull = (x, y, z) => two(inner, blendRgb(inner, fur, 0.45), ss(y, 0.5, 0.75) * (1 - ss(z, 0.2, 0.5))); K.wing = (t, i) => two(fur, alt, ss(t, 0.42, 0.58)); },
    grow(q) { const { K, bod, body: [rx, ry, rz], fl, b, hp, H, hk } = q, c = (t, nx, ny, nz) => { const f = ny * 0.37 + nz * 0.93; put(K.fur); over(tone(K.fur, 0.16), 0.8 * ss(f, 0.45, 0.9)); }, P = part({ join: 1.6, melt: 0.8, kin: 'body' }), R = 6.2 * fl ** 0.3; for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) { const z = mix(-0.8, 0.6, i / 3), a = (j - 3) * 0.72 + (i % 2) * 0.3, k = sqrt(1 - z * z); sphere(P, bod(sin(a) * rx * k * 0.92, cos(a) * ry * k * 0.92, z * rz), R, c); }
      const T = part({ join: 1.4, melt: 0.8, rim: [0.6, 2.4] }); for (const [x, y] of [[0, 5], [-5, 2], [5, 2], [0, -2], [-3, 7], [3, 7]]) cone(T, bod(x * 0.6, y, -rz * 0.86), 4.6, bod(x * 1.2, y + 3.5 * (1 + b.fan), -rz * 1.28), 4, () => put(K.alt));
      crest(q, 4, (t) => [hp((t - 0.5) * 6 * H, 10 * H, -1 * H), unit(add(add(q.Y, q.X, (t - 0.5) * 1.8), q.Z, -0.3)), 5.4 * hk, 1.3 * hk], () => put(blendRgb(K.inner, K.fur, 0.5)), { join: 0.4, melt: 0, kin: 'head' }); },
    props(ctx, q) { if (q.b.bury < 0.05) return; const p = project(V(q.sk.head.x, 0, q.sk.head.z)), a = ctx.globalAlpha; ctx.globalAlpha = a * ss(q.b.bury, 0.1, 0.6); ctx.beginPath(); ctx.ellipse(p.x, p.y + 1, 19, 10, 0, PI, 0); ctx.ellipse(p.x, p.y + 1, 19, 5, 0, 0, PI); ctx.closePath(); ctx.strokeStyle = Rig.COLORS.sticker; ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = '#E3C081'; ctx.fill(); ctx.fillStyle = '#CFA765'; for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(p.x + (hash(i, 1, 1) - 0.5) * 28, p.y + 1 - hash(i, 2, 2) * 5, 0.9, 0, TAU); ctx.fill(); } ctx.globalAlpha = a; } }));
  const birdDims = (style, B, fn) => { const D = Rig.DIM, old = D.skull, H = num(style.head, 1, 0.75, 1.35); D.skull = B.skull.map((v) => v * H); try { return fn(H); } finally { D.skull = old; } };
  KINDS.bird = { dims: birdDims, solve: (pose, style, B) => birdDims(style, B, () => birdFrame(pose, style, B).sk), build: birdBuild, face(ctx, q, style, scale) { if (q.b.bury < 0.5) face(ctx, q, style, scale); birdMark(ctx, q, scale); } };

  // ================================================================ SNAKE and the DRAGON of the east
  /* pose.serp = { n: [x, y, z, ...] spine from the neck to the tip of the tail, in the animal's own axes; head: x y z of the skull;
     yaw pitch roll of the skull; tongue, jaw, fire 0..1; t; paddle: phase of the little legs; lift: how far above its shadow it floats } */
  const NODES = 26;
  const serpent = (o) => Object.assign({ kind: 'serpent', serpent: true, ear: null, noTail: true, tail: [0, 0, 0], snout: { l: 0 } }, o);
  add_('snake', serpent({ skull: [15.5, 11, 17], thick: 7.2, len: 132, eye: { az: 0.66, el: 0.42, r: 3.9, w: 1.3, slit: true }, tag: [0.72, 0.94, 0.5],
    coat(K) { const { fur, alt, inner } = K; K.body = (t, th, U) => { put(fur); const v = t * 9, d = abs(frac(v) - 0.5) * 2; over(alt, 1 - ss(d + abs(th) * 0.95, 0.72, 0.86)); over(tone(fur, 0.34), 0.75 * (1 - ss(hypot((abs(frac(v + 0.5) - 0.5)) * 2, (abs(th) - 1.15) * 1.6), 0.24, 0.36))); over(inner, ss(-U, 0.3, 0.48)); }; K.skull = (x, y, z) => { put(fur); over(alt, 1 - ss(hypot(x * 1.5, (z + 0.35) * 0.9, y - 0.95), 0.52, 0.62)); over(inner, ss(-y, 0.12, 0.28)); }; } }));
  add_('asiandragon', serpent({ dragon: true, skull: [16, 13.5, 16], thick: 9.4, len: 158, eye: { az: 0.52, el: 0.3, r: 4.4, w: 1.4 },
    coat(K) { const { fur, alt } = K; K.body = (t, th, U) => { put(fur); const v = t * 17, row = floor(v), n = near(v * 0.62, th * 1.7, 4); over(tone(fur, -0.2), 0.75 * dot1(0.17)(n) * ss(U, -0.2, 0.1)); over(blendRgb(tone(alt, -0.22), alt, 1 - ss(abs(frac(v) - 0.5), 0.36, 0.44)), ss(-U, 0.24, 0.36)); }; K.skull = (x, y, z) => put(K.fur); } }));
  function serpFrame(pose, style, B) {
    const c = pose.serp, r = pose.root, H = num(style.head, 1, 0.75, 1.35), cy = cos(r.yaw), sy = sin(r.yaw), dir = (v) => V(v.x * cy + v.z * sy, v.y, -v.x * sy + v.z * cy), at = (v) => add(dir(v), V(r.x, r.y, r.z)), n = [];
    for (let i = 0; i + 2 < c.n.length; i += 3) n.push(at(V(c.n[i], c.n[i + 1], c.n[i + 2])));
    const a = c.yaw, cp = cos(c.pitch), sp = sin(c.pitch), cr = cos(c.roll), sr = sin(c.roll), ht = (v) => { const x1 = v.x * cr - v.y * sr, y1 = v.x * sr + v.y * cr, y2 = y1 * cp - v.z * sp, z2 = y1 * sp + v.z * cp; return dir(V(x1 * cos(a) + z2 * sin(a), y2, -x1 * sin(a) + z2 * cos(a))); };
    const hx = ht(V(0.8, 0, 0)), hy = ht(V(0, 0.8, 0)), hz = ht(V(0, 0, 0.8)), head = at(c.head), hp = (x, y, z) => add(add(add(head, hx, x), hy, y), hz, z), mid = n[floor(n.length * 0.55)], tail = n[n.length - 1];
    const leg = (p, s) => ({ hip: p, knee: p, paw: p, foot: p, toe: p, dir: dir(V(0, 0, 1)), _side: s, _front: s > 0, floor: p }), sk = { root: V(r.x, r.y, r.z), pelvis: mid, chest: n[2], spine: n[5], neck: n[1], head, crown: hp(0, 30, 0), headAxes: { x: hx, y: hy, z: hz }, legFL: leg(n[4], 1), legFR: leg(n[4], -1), legBL: leg(tail, 1), legBR: leg(tail, -1), tail: n.slice(-6), earL: { base: head, tip: head }, earR: { base: head, tip: head }, nodes: n };
    sk.mouthAt = hp(0, (B.dragon ? -7 : -3) * H, (B.dragon ? 31 : 19) * H);
    Object.defineProperty(sk, '_', { value: { F: { dir, kx: 1 }, mid: n[4], neckCtl: n[1], back: V(0, 1, 0), up: 0, sl: 20, hp }, enumerable: false }); return { sk, c, H, n, hp, dir };
  }
  function serpBuild(pose, style, B) {
    const { sk, c, H, n, hp, dir } = serpFrame(pose, style, B), K = makeCoat(style, B), hk = 0.8 * H, fat = pow(num(style.chub, 1, 0.78, 1.4), 0.8), fl = num(style.fluff, 1, 0.65, 2.6), size = num(style.ears, 1, 0.5, 1.55), R = B.thick * fat, N = n.length - 1, A = sk.headAxes, q = { sk, p: pose, c, K, B, H, hk, hp, dir, X: unit(A.x), Y: unit(A.y), Z: unit(A.z), S: B.skull, isDog: true, style, fl, size };
    const rad = B.dragon ? (t) => R * (0.8 + 0.2 * sin(PI * min(1, t * 1.5 + 0.1))) * pow(1 - t * 0.94, 0.55) : (t) => R * (0.74 + 0.34 * sin(PI * pow(t, 0.8))) * pow(max(0, 1 - pow(t, 2.4)), 0.72) + 0.7;
    begin(); const back = [], ups = [], dirs = []; let up = V(0, 1, 0);
    for (let i = 0; i <= N; i++) { const d = unit(sub(n[min(N, i + 1)], n[max(0, i - 1)]), V(0, 0, -1)); up = unit(add(add(up, V(0, 1, 0), 0.8), d, -dot(add(up, V(0, 1, 0), 0.8), d))); ups.push(up); dirs.push(d); }
    const seg = 5; let P = -1; for (let i = 0; i < N; i++) { if (i % seg === 0) { P = part({ chain: true, join: 1.6, rim: [2.4, 7], kin: null }); back.push(P); } const u = ups[i], l = cross(u, dirs[i]), sh = (t, x, y, z) => { const U = x * u.x + y * u.y + z * u.z, L = x * l.x + y * l.y + z * l.z; K.body(t, atan2(L, U), U, L, 0, 130); }; cone(P, n[i], rad(i / N), n[i + 1], rad((i + 1) / N), sh, i / N, (i + 1) / N); if (i % seg === seg - 1 && i + 1 < N) sphere(P, n[i + 1], rad((i + 1) / N), (t, x, y, z) => sh((i + 1) / N, x, y, z)); }
    const head = part({ join: 3, rim: [1, 4], kin: 'head' }), S0 = B.skull; ball(head, sk.head, q.X, q.Y, q.Z, S0[0] * hk, S0[1] * hk, S0[2] * hk, (x, y, z) => K.skull(x, y, z));
    const o = clamp(max(c.jaw || 0, (pose.mouth && pose.mouth.open) || 0), 0, 1);
    if (!B.dragon) {
      const sn = part({ join: 4, kin: 'head' }); for (const s of SIDES) cone(sn, hp(s * 5.4 * H, -1 * H, 8 * H), 8 * hk, hp(s * 3.4 * H, (-1 + o * 2) * H, 17 * H), 6.2 * hk, (t, x, y, z) => { const U = x * q.Y.x + y * q.Y.y + z * q.Y.z; put(K.fur); over(K.inner, ss(-U, 0.2, 0.4)); });
      if (o > 0.04) { cone(part({ join: 0.5 }), hp(0, -4 * H, 5 * H), 7 * hk, hp(0, (-3 - 4 * o) * H, 17 * H), 5.4 * hk, () => put([196, 62, 84]), 0, 1, true); cone(part({ join: 1.4, rim: [0.5, 2] }), hp(0, -6 * H, 4 * H), 7.4 * hk, hp(0, (-6 - 11 * o) * H, 16 * H), 5.4 * hk, () => put(K.inner)); if (o > 0.4) for (const s of SIDES) cone(part({ join: 0.2 }), hp(s * 4.4 * H, -3 * H, 20 * H), 1.3 * hk, hp(s * 4.2 * H, -9 * H, 20.6 * H), 0.3, () => put([255, 255, 250]), 0, 1, true); }
      const tg = clamp(c.tongue || 0, 0, 1); if (tg > 0.05) { const T = part({ join: 0.3 }), red = () => put([222, 52, 74]), w = sin(c.t * 34) * 2 * tg, a = hp(0, -5 * H, 20 * H), m = hp(0, (-5.5 + w) * H, (22 + 9 * tg) * H); cone(T, a, 1.1, m, 0.95, red, 0, 1, true); for (const s of SIDES) cone(T, m, 0.95, hp(s * 3.6 * H, (-5 + w * 1.7) * H, (24 + 14 * tg) * H), 0.5, red, 0, 1, true); }
    } else dragonHead(q, o, rad, ups, dirs, n, N);
    if (B.dragon) q.floorY = 0; return q;
  }
  function dragonHead(q, o, rad, ups, dirs, n, N) {
    const { K, hp, H, hk, c, fl, size, sk } = q, f = fl ** 0.45, gold = K.alt, hair = K.alt, wave = (i) => sin(c.t * 5 + i * 1.3), sn = part({ join: 3, kin: 'head' }), sz = 1;
    for (const s of SIDES) cone(sn, hp(s * 3 * H, -2 * H, 9 * H), 9.4 * hk, hp(s * 3.4 * H, (-3 + o * 2) * H, 25 * H), 6.4 * hk, () => put(K.fur));
    ball(part({ join: 1.4, rim: [0.4, 1.8] }), hp(0, (0.6 + o * 2) * H, 30 * H), q.X, q.Y, q.Z, 8.6 * hk, 5.6 * hk, 5 * hk, (x, y, z) => { put(tone(K.fur, 0.12)); over(tone(K.fur, -0.62), (1 - ss(hypot(abs(x) - 0.46, y - 0.1), 0.15, 0.22)) * ss(z, 0.1, 0.3)); });
    if (o > 0.04) { cone(part({ join: 0.5 }), hp(0, -7 * H, 9 * H), 7 * hk, hp(0, (-6 - 4 * o) * H, 25 * H), 5 * hk, () => put([128, 26, 34]), 0, 1, true); for (const s of SIDES) cone(part({ join: 0.2 }), hp(s * 6.4 * H, -5 * H, 28 * H), 1.5 * hk, hp(s * 6 * H, -11 * H, 28.6 * H), 0.3, () => put([255, 255, 250]), 0, 1, true); }
    cone(part({ join: 1.4, rim: [0.5, 2] }), hp(0, -8 * H, 6 * H), 8.2 * hk, hp(0, (-8.4 - 10 * o) * H, 23 * H), 5.6 * hk, () => put(K.inner));
    { const B = part({ join: 1, melt: 0.6, rim: [0.5, 2] }); for (const s of [-1, 0, 1]) cone(B, hp(s * 3.4 * H, (-11 - 10 * o) * H, 20 * H), 3 * hk, hp((s * 6 + wave(s) * 1.4) * H, (-23 - 10 * o) * H, 19 * H), 0.6, () => put(hair), 0, 1, true); }
    const M = part({ join: 1.3, melt: 1.2, rim: [0.8, 3], kin: 'mane' }); for (let i = 0; i < 11; i++) { const a = (i / 10 - 0.5) * 4.5, x = sin(a), y = cos(a); cone(M, hp(x * 10 * H, y * 8.5 * H, -5 * H), 5.4 * hk, hp((x * 25 + wave(i) * 1.6) * f * H, (y * 19 + 1) * f * H, (-19 - 3 * wave(i + 2)) * H), 0.8, (t) => { put(hair); over(tone(hair, -0.24), 0.8 * ss(t, 0.3, 1)); }); }
    for (const s of SIDES) { // antlers, brows and whiskers
      const horn1 = bone([238, 222, 186], [172, 136, 92], 0.6, 1); horn(q, s, [V(6, 10, 0), V(9, 25, -6), V(15, 32, -19)].map((v) => V(v.x, mix(10, v.y, size), v.z)), 3, 1.1, horn1); horn(q, s, [V(9, 20, -5), V(17, 25, -6)].map((v) => V(v.x, mix(10, v.y, size), v.z)), 2, 0.8, horn1, { n: 2 });
      cone(part({ join: 1, rim: [0.3, 1.4] }), hp(s * 4 * H, 8.4 * H, 12.6 * H), 2.6 * hk, hp(s * 13 * H, 12.5 * H, 8 * H), 1 * hk, () => put(gold), 0, 1, true);
      const W = part({ join: 0.4, rim: [0.2, 1] }), a = hp(s * 6.5 * H, -1 * H, 29 * H), b = hp(s * (22 + 2 * wave(1)) * H, (8 + 2 * wave(0)) * H, 27 * H), e = hp(s * (30 + 3 * wave(2)) * H, (-12 + 5 * wave(3)) * H, 13 * H); for (let i = 0; i < 8; i++) cone(W, bez(a, b, e, i / 8), mix(1.5, 0.5, i / 8), bez(a, b, e, (i + 1) / 8), mix(1.5, 0.5, (i + 1) / 8), () => put(hair), 0, 1, true);
    }
    // the ridge, four short legs and the plume of the tail
    const R = part({ join: 0.8, melt: 0.5, rim: [0.6, 2.4], kin: 'ridge' }); for (let i = 1; i < N - 1; i++) { const r = rad(i / N), u = ups[i], a = add(n[i], u, r - 1.6); cone(R, a, 2.5 * pow(1 - i / N * 0.6, 1), add(add(a, u, 6.6 * (1 - 0.4 * i / N) * f), dirs[i], 4.4), 0.5, () => put(gold), 0, 1, true); }
    [[0.2, 1], [0.58, -1]].forEach(([t, k], j) => { const i = round(t * N), d = dirs[i], u = ups[i], l = cross(u, d), r = rad(t); for (const s of SIDES) { const P = part({ join: 1, melt: 0.6, rim: [0.6, 2.4] }), ph = (c.paddle || 0) * TAU + (s > 0 ? 0 : PI) + j * 2, a = add(add(n[i], l, -s * r * 0.7), u, -r * 0.3), kn = add(add(add(a, l, -s * 6.4), V(0, -1, 0), 4.5), d, 4 + 2.4 * sin(ph)), ft = add(add(kn, V(0, -1, 0), 7.5), d, -4.5 - 4 * sin(ph)); cone(P, a, 4.6, kn, 3.6, () => put(K.fur)); cone(P, kn, 3.6, ft, 2.6, () => put(K.fur)); for (const w of [-0.7, 0, 0.7]) cone(P, ft, 1.9, add(ft, unit(add(add(mul(d, -1), l, w), V(0, -0.5, 0))), 5.4), 0.4, () => put(gold), 0, 1, true); } });
    const T = part({ join: 1.2, melt: 1, rim: [0.6, 2.6] }), e = n[N], d = dirs[N], u = ups[N], l = cross(u, d); for (const [a, b, L] of [[0, 0, 19], [0.6, 0.15, 14], [-0.6, 0.15, 14], [0.1, 0.6, 13], [-0.1, -0.5, 13]]) cone(T, add(e, d, -3), 3.8 * f, add(e, unit(add(add(d, l, a + 0.12 * wave(4)), u, b)), L * f), 0.6, (t) => { put(hair); over(tone(hair, -0.24), 0.8 * ss(t, 0.3, 1)); });
  }
  const round = Math.round;
  function cloud(ctx, q) { // what a dragon sleeps on
    const k = clamp(q.c.cloud || 0, 0, 1); if (k < 0.03) return; const r = q.sk.root, o = project(V(r.x, q.c.cloudY || 6, r.z)), a = ctx.globalAlpha; ctx.globalAlpha = a * k; const L = [[-40, 3, 13], [-22, 7, 17], [0, 9, 19], [23, 7, 17], [41, 3, 12], [-31, -4, 12], [31, -4, 12], [-10, 0, 16], [11, 0, 16]]; for (const [g0, c] of [[2.6, '#FFFFFF'], [0, '#DCEBF7']]) { ctx.fillStyle = c; ctx.beginPath(); for (const [x, y, rr] of L) { ctx.moveTo(o.x + x * k + rr + g0, o.y + y); ctx.arc(o.x + x * k, o.y + y + 1.2 * sin(q.c.t * 1.4 + x), rr * mix(0.5, 1, k) + g0, 0, TAU); } ctx.fill(); }
    ctx.strokeStyle = '#A9C9E4'; ctx.lineWidth = 2; ctx.lineCap = 'round'; for (const [x, y] of [[-24, 8], [4, 11], [27, 8]]) { ctx.beginPath(); ctx.arc(o.x + x, o.y + y, 6, PI * 0.9, PI * 2.1); ctx.stroke(); } ctx.globalAlpha = a;
  }
  S.asiandragon.under = (ctx, q) => cloud(ctx, q); S.asiandragon.props = (ctx, q) => fire(ctx, q, q.c.fire || 0, q.c.t || 0);
  KINDS.serpent = { dims: birdDims, solve: (pose, style, B) => birdDims(style, B, () => serpFrame(pose, style, B).sk), build: serpBuild, face };
  Object.assign(Kit.kit, { birdRest, NODES });

  // ================================================================ props drawn around them
  const local = (q, x, y, z) => { const r = q.p.root, c = cos(r.yaw), s = sin(r.yaw); return project(V(r.x + x * c + z * s, q.floorY == null ? y : q.floorY + y, r.z - x * s + z * c)); };
  function wheel(ctx, q, side) { // the hamster's wheel: the far half goes behind it, the near rim in front
    const d = q.p.dog || {}, k = clamp(d.wheel || 0, 0, 1); if (k < 0.03) return; const R = 47, a0 = ctx.globalAlpha, n = 40, x = 21, near1 = local(q, x, 0, 0).depth > local(q, -x, 0, 0).depth ? x : -x, X = side > 0 ? near1 : -near1, at = (a, r = R) => local(q, X, R - 3 + r * cos(a), r * sin(a));
    ctx.globalAlpha = a0 * k * (side > 0 ? 0.92 : 1); ctx.lineCap = 'round'; const ring = (r) => { ctx.beginPath(); for (let i = 0; i <= n; i++) { const p = at(i / n * TAU, r); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); } };
    if (side < 0) { ring(R); ctx.fillStyle = 'rgba(126,190,214,.28)'; ctx.fill(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + (d.wheelTurn || 0), p = at(a), c = at(0, 0); ctx.strokeStyle = 'rgba(86,150,178,.75)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(p.x, p.y); ctx.stroke(); }
      for (let i = 0; i < 18; i++) { const a = i / 18 * TAU + (d.wheelTurn || 0), p = local(q, -X, R - 3 + R * cos(a), R * sin(a)), w = at(a); ctx.strokeStyle = 'rgba(120,184,208,.55)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(w.x, w.y); ctx.stroke(); } }
    for (const [w, c] of [[6.4, Rig.COLORS.sticker], [3.6, '#5FA9C6']]) { ring(R); ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(); } ctx.globalAlpha = a0;
  }
  function seed(ctx, q) { const k = (q.p.dog && q.p.dog.seed) || 0; if (k < 0.05) return; const a = project(lerp(q.sk.legFL.foot, q.sk.legFR.foot, 0.5)), g0 = ctx.globalAlpha; ctx.globalAlpha = g0 * min(1, k); ctx.fillStyle = '#4C423C'; ctx.strokeStyle = Rig.COLORS.sticker; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(a.x, a.y - 7 * k); ctx.quadraticCurveTo(a.x + 5 * k, a.y, a.x, a.y + 4 * k); ctx.quadraticCurveTo(a.x - 5 * k, a.y, a.x, a.y - 7 * k); ctx.stroke(); ctx.fill(); ctx.strokeStyle = '#EDE6DA'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(a.x - 1, a.y - 4 * k); ctx.lineTo(a.x - 1.4, a.y + 2 * k); ctx.moveTo(a.x + 1, a.y - 4 * k); ctx.lineTo(a.x + 1.4, a.y + 2 * k); ctx.stroke(); ctx.globalAlpha = g0; }
  function bath(ctx, q) { // a hot spring up to its chin
    const d = q.p.dog || {}, k = clamp(d.bath || 0, 0, 1); if (k < 0.03) return; const r = q.p.root, o = project(V(r.x, 0, r.z)), a = ctx.globalAlpha, t = d.t || 0, w = 52 * mix(0.6, 1, k), h = 20 * mix(0.6, 1, k), y = o.y - 6 * k;
    ctx.globalAlpha = a * k; ctx.beginPath(); ctx.ellipse(o.x, y, w, h, 0, 0, PI); ctx.ellipse(o.x, y - 7, w * 0.97, h * 0.42, 0, PI, 0, true); ctx.closePath(); ctx.fillStyle = 'rgba(126,200,214,.78)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.4; for (const [s, f] of [[0.62, 0], [0.86, 0.5]]) { ctx.beginPath(); ctx.ellipse(o.x, y - 3 + 2 * sin(t * 2 + f * 6), w * s, h * s * 0.72, 0, 0.3 + f * 0.3, PI - 0.3); ctx.stroke(); }
    const R = rng(3); for (let i = 0; i < 11; i++) { const u = i / 10, an = PI * (1.02 - u * 1.04), x = o.x + cos(an) * w * 1.04, yy = y + sin(an) * h * 0.98 + 1, s = 6 + R() * 3.4; ctx.beginPath(); ctx.ellipse(x, yy, s, s * 0.72, 0, 0, TAU); ctx.lineWidth = 3; ctx.strokeStyle = Rig.COLORS.sticker; ctx.stroke(); ctx.fillStyle = ['#8D939B', '#A6ABB1', '#7A8189'][i % 3]; ctx.fill(); }
    ctx.lineCap = 'round'; for (let i = 0; i < 4; i++) { const u = frac(t * 0.32 + i / 4), x = o.x + (i - 1.5) * 21 + 3 * sin(t * 2 + i * 2), yy = y - 16 - u * 44; ctx.globalAlpha = a * k * 0.6 * sin(PI * u); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(x, yy); ctx.quadraticCurveTo(x + 5, yy - 5, x, yy - 10); ctx.quadraticCurveTo(x - 5, yy - 15, x, yy - 20); ctx.stroke(); } ctx.globalAlpha = a;
  }
  function mud(ctx, q) { // a wallow, and splashes
    const d = q.p.dog || {}, k = clamp(d.mud || 0, 0, 1); if (k < 0.03) return; const r = q.p.root, o = project(V(r.x, 0, r.z)), a = ctx.globalAlpha, t = d.t || 0; ctx.globalAlpha = a * k; ctx.fillStyle = 'rgba(112,78,52,.9)'; ctx.beginPath(); ctx.ellipse(o.x, o.y + 6, 50 * k, 13 * k, 0, 0, TAU); ctx.ellipse(o.x, o.y - 2, 42 * k, 9 * k, 0, 0, TAU); ctx.save(); ctx.clip('evenodd'); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#7D583B'; for (let i = 0; i < 9; i++) { const u = frac(t * 1.7 + i / 9), an = i * 2.4, x = o.x + cos(an) * (26 + 30 * u), y = o.y + 3 + sin(an) * 9 - 90 * u * (1 - u) * (0.5 + 0.5 * hash(i, 2, 2)); ctx.globalAlpha = a * k * (1 - ss(u, 0.75, 1)); ctx.beginPath(); ctx.arc(x, y, 2.4 + 1.6 * hash(i, 1, 1), 0, TAU); ctx.fill(); } ctx.globalAlpha = a;
  }
  function sparkle(ctx, q) { const d = q.p.dog || {}, k = clamp(d.magic == null ? 0.5 : d.magic, 0, 1), h = q.sk.hornTip && project(q.sk.hornTip); if (!h || k < 0.03) return; const a = ctx.globalAlpha, t = d.t || 0; for (let i = 0; i < 6; i++) { const u = frac(t * 0.55 + i / 6), an = i * 2.4 + t, r = (4 + 24 * u) * (0.6 + 0.6 * k), x = h.x + cos(an) * r, y = h.y + sin(an) * r * 0.7 - 6 * u, s = (1.6 + 2.6 * k) * sin(PI * u); if (s < 0.3) continue; ctx.globalAlpha = a * min(1, k * 1.5); ctx.fillStyle = css(RAINBOW[i % 5]); star4(ctx, x, y, s + 1.1, '#FFFFFF'); star4(ctx, x, y, s, css(i % 2 ? [255, 214, 92] : RAINBOW[i % 5])); } ctx.globalAlpha = a; }
  function star4(ctx, x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * PI / 4, l = i & 1 ? r * 0.36 : r * 1.25; i ? ctx.lineTo(x + sin(a) * l, y - cos(a) * l) : ctx.moveTo(x + sin(a) * l, y - cos(a) * l); } ctx.closePath(); ctx.fill(); }
  function fire(ctx, q, k, t, col) { // breath: from the mouth along the way the head points
    k = clamp(k, 0, 1); if (k < 0.03) return; const o = q.sk.mouthAt, z = unit(q.sk.headAxes.z), a = ctx.globalAlpha, L = [];
    for (let i = 0; i < 18; i++) { const u = frac(t * 2.3 + i / 18), sp = (hash(i, 1, 4) - 0.5) * 2, w = add(add(o, z, 6 + 56 * u * k), V(sp * 13 * u * abs(z.z) + 0, sp * 7 * u + 13 * u * u, -sp * 13 * u * z.x)), p = project(w); L.push([p, u]); }
    for (const [grow, cs] of [[2.2, ['#FFF6DE']], [0, col || ['#F4511E', '#FB8C00', '#FFD54F']]]) for (const [p, u] of L) { const r = (2.6 + 10 * sin(PI * min(1, u * 0.95 + 0.06))) * k * 0.85 + grow; ctx.globalAlpha = a * (1 - ss(u, 0.72, 1)); ctx.fillStyle = cs[min(cs.length - 1, floor((1 - u) * cs.length))]; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill(); } ctx.globalAlpha = a;
  }
  Kit.kit.more = { horn, bone, crest, near, dot1, hash, frac, fire, star4, wrapA, sparkle, WHITE, SIDES };
  if (typeof module !== 'undefined') module.exports = Kit;
})(typeof globalThis !== 'undefined' ? globalThis : window);
