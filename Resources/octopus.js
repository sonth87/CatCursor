'use strict';
/* The octopus: one soft round body with a face on it and eight arms. Drawing first (KINDS.soft), then how it moves (CompanionMind.add).
 *
 * It shares the pose of the birds (pose.bird), plus: sq squash (+ flat, - tall), spread 0..1 how far they lie out,
 * jet 0..1 swimming with the arms streaming behind, flare 0..1 the bell they open before each stroke, curl of the tips, dz and ly where
 * arm 0..7 steps to and how high it is lifted, tint 0..1 towards the second colour (it blushes). wl and wr raise the two front arms.
 */
(function (g) {
  const Kit = g.CritterKit, { KINDS, V, add, unit, lerp, bez, mix, clamp, ss, css, blendRgb, tone, put, over, begin, part, cone, sphere, ball, makeCoat, num, decal, poly, openLine, face } = Kit.kit;
  const { sin, cos, abs, min, max, PI, hypot, atan2, pow, floor } = Math, TAU = PI * 2, S = Kit.SPECIES, Rig = g.CatRig, SIDES = [1, -1];
  const rest = () => Object.assign(Kit.kit.birdRest(), { sq: 0, step: 0, spread: 1, tint: 0, jet: 0, flare: 0, curl: 0, dz0: 0, dz1: 0, dz2: 0, dz3: 0, dz4: 0, dz5: 0, dz6: 0, dz7: 0, ly0: 0, ly1: 0, ly2: 0, ly3: 0, ly4: 0, ly5: 0, ly6: 0, ly7: 0 });

  // ================================================================ drawing
  function frame(pose, style, B) {
    const b = Object.assign(rest(), pose.bird), r = pose.root, H = num(style.head, 1, 0.75, 1.35), fat = pow(num(style.chub, 1, 0.78, 1.4), 0.6), cy = cos(r.yaw), sy = sin(r.yaw);
    const rl = (r.roll || 0) + b.roll + b.hroll, p = b.pitch + b.hpitch, yw = b.hyaw, wide = fat * (1 + 0.5 * b.sq), tall = (1 - 0.8 * b.sq);
    const world = (v) => V(v.x * cy + v.z * sy, v.y, -v.x * sy + v.z * cy);
    const dir = (x, y, z) => { const a = x * cos(rl) - y * sin(rl), c = x * sin(rl) + y * cos(rl), d = c * cos(p) - z * sin(p), e = c * sin(p) + z * cos(p); return world(V(a * cos(yw) + e * sin(yw), d, -a * sin(yw) + e * cos(yw))); };
    const ry = B.skull[1] * 0.8 * H, C = add(V(r.x, r.y, r.z), world(V(b.x + b.hx, (B.sit + ry * 0.95) * (1 - 0.8 * b.sq) + b.y + b.hy, b.z + b.hz))), k = 0.8;
    const X = dir(1, 0, 0), Y = dir(0, 1, 0), Z = dir(0, 0, 1), scale = (v, s) => V(v.x * s, v.y * s, v.z * s), hx = scale(X, k * wide), hy = scale(Y, k * tall), hz = scale(Z, k * wide), hp = (x, y, z) => add(add(add(C, hx, x), hy, y), hz, z);
    const lat = world(V(1, 0, 0)), fw = world(V(0, 0, 1)), floorAt = (x, y, z) => add(V(r.x, r.y, r.z), world(V(x + b.x, y, z + b.z)));
    const w = B.stance || B.skull[0] * 0.5, mk = (s, z) => { const f = floorAt(s * w, 0, z); return { hip: C, knee: lerp(C, f, 0.5), paw: f, foot: add(f, V(0, 1.5, 0)), toe: add(f, fw, 4), dir: fw, _side: s, _front: z > 0, floor: f }; };
    const sk = { root: V(r.x, r.y, r.z), pelvis: hp(0, -4, -B.skull[2] * 0.5), chest: hp(0, -B.skull[1] * 0.8 * H, 3), spine: C, neck: C, head: C, crown: hp(0, (B.skull[1] + (B.crown || 10)) * H, 0), headAxes: { x: hx, y: hy, z: hz }, legFL: mk(1, w * 0.7), legFR: mk(-1, w * 0.7), legBL: mk(1, -w * 0.7), legBR: mk(-1, -w * 0.7), tail: [hp(0, 0, -B.skull[2] * H)], earL: { base: C, tip: C }, earR: { base: C, tip: C } };
    sk.mouthAt = hp(0, B.mouth.y * H, B.skull[2] * H);
    Object.defineProperty(sk, '_', { value: { F: { dir: (v) => dir(v.x, v.y, v.z), kx: 1 }, mid: C, neckCtl: hp(0, -B.skull[1] * 0.5, 4), back: Y, up: 0.5, sl: 20, hp }, enumerable: false });
    return { sk, b, H, hp, X, Y, Z, lat, fw, floorAt, wide, tall, world, hk: 0.8 * H };
  }
  function build(pose, style, B) {
    const f = frame(pose, style, B), { sk, b, H, X, Y, Z, wide, tall, hk } = f, K0 = makeCoat(style, B);
    if (b.tint > 0.01) K0.fur = blendRgb(K0.fur, K0.alt, 0.6 * clamp(b.tint, 0, 1));
    const K = K0, q = Object.assign({ p: pose, K, B, style, isDog: true, S: B.skull, size: num(style.ears, 1, 0.5, 1.55), tailS: num(style.tail, 1, 0.35, 1.45), fl: num(style.fluff, 1, 0.65, 2.6) }, f);
    begin(); q.main = part({ join: 4, rim: [0.9, 5], kin: 'head' });
    ball(q.main, sk.head, X, Y, Z, B.skull[0] * hk * wide, B.skull[1] * hk * tall, B.skull[2] * hk * wide, (x, y, z) => { K.skull(x, y, z); if (B.gloss) over([255, 255, 255], B.gloss * (1 - ss(hypot((x - 0.42) * 1.5, y - 0.66, (z - 0.5) * 1.1), 0.12, 0.26))); });
    B.grow(q); return q;
  }
  function smile(ctx, q, scale) { // a small mouth of its own, which opens when it calls
    const { sk, H, B, K, p, b } = q, D = decal(sk, 0, B.mouth.el, H, 2.4), o = clamp(max((p.mouth && p.mouth.open) || 0, b.beak), 0, 1), f = D(0, 0).f, a = ctx.globalAlpha; if (f < 0.08) return;
    ctx.globalAlpha = a * ss(f, 0.08, 0.3); ctx.lineCap = ctx.lineJoin = 'round'; const w = B.mouth.w;
    if (o > 0.08) { const pts = []; for (let i = 0; i < 22; i++) { const t = i / 22 * TAU, v = D(cos(t) * w * (0.6 + 0.35 * o), sin(t) * w * 0.95 * o - 0.6); if (v.ok) pts.push(v); } if (pts.length > 6) { poly(ctx, pts); ctx.closePath(); ctx.fillStyle = '#7E2436'; ctx.fill(); ctx.strokeStyle = css(tone(K.fur, -0.45)); ctx.lineWidth = max(0.9, 0.9 / scale); ctx.stroke(); } }
    else { const pts = []; for (let i = 0; i <= 10; i++) { const u = i / 5 - 1; pts.push(D(u * w * 0.75, u * u * w * 0.34 - w * 0.17)); } ctx.strokeStyle = css(tone(K.fur, -0.55)); ctx.lineWidth = max(1.3, 0.95 / scale); openLine(ctx, pts); }
    if (B.blush) for (const s of SIDES) { const E = decal(sk, s * B.blush[0], B.blush[1], H, 2.4), pts = []; for (let i = 0; i < 16; i++) { const t = i / 16 * TAU, v = E(cos(t) * 3.4, sin(t) * 2); if (v.ok) pts.push(v); } if (pts.length > 9) { poly(ctx, pts); ctx.closePath(); ctx.fillStyle = css(K.inner, 0.62); ctx.fill(); } }
    ctx.globalAlpha = a;
  }
  const dims = (style, B, fn) => { const D = Rig.DIM, old = D.skull, H = num(style.head, 1, 0.75, 1.35); D.skull = B.skull.map((v) => v * H); try { return fn(H); } finally { D.skull = old; } };
  const hold = (f, B) => { if (B.armed) f.sk.holdAt = hand(f); return f.sk; };
  KINDS.soft = { dims, solve: (pose, style, B) => dims(style, B, () => hold(frame(pose, style, B), B)), build(pose, style, B) { const q = build(pose, style, B); hold(q, B); return q; }, face(ctx, q, style, scale) { face(ctx, q, style, scale); smile(ctx, q, scale); } };

  // ---------------------------------------------------------------- the eight arms
  /* An arm is a string of points. Crawling: down from the body, along the floor, the tip rolled up. Jetting: a streaming bundle behind the body.
     Raised (only the front two): out, up and over. The three shapes are mixed point by point, so the animal can pass from one to the next. */
  const N = 14, AZ = [0.36, 1.08, 1.85, 2.66];
  // walk along a curve whose slope is e(u): [out, up] pairs, one per point
  const trace = (len, e) => { const l = [[0, 0]], d = len / N; for (let k = 0; k < N; k++) { const a = e((k + 0.5) / N), [x, y] = l[k]; l.push([x + cos(a) * d, y + sin(a) * d]); } return l; };
  function arm(q, i) {
    const { b, H, hp, floorAt } = q, s = i % 2 ? -1 : 1, k = floor(i / 2), a = s * AZ[k], tail = q.tailS || 1, jet = clamp(b.jet, 0, 1), up = k ? 0 : clamp(s > 0 ? b.wl : b.wr, 0, 1.15), t = b.t, long = [50, 53, 54, 50][k] * mix(0.62, 1, tail) * H;
    const root = hp(sin(a) * 12 * H, -16 * H, cos(a) * 11 * H), out = [], roll = 1 + 0.22 * sin(t * 1.25 + i * 1.9) + b.curl;
    const lie = trace(long * mix(0.6, 1, b.spread), (u) => mix(-0.85, 0, ss(u, 0, 0.34)) + 4.6 * roll * pow(max(0, (u - 0.6) / 0.4), 1.5)), low = min(...lie.map((v) => v[1])), top = root.y - q.sk.root.y;
    const wave = trace(long * 0.98, (u) => mix(-0.1, 1.35, ss(u, 0.12, 0.55)) + 0.35 * sin(t * 7 - u * 5) * u - 4.4 * pow(max(0, (u - 0.55) / 0.45), 1.4));
    for (let n = 0; n <= N; n++) {
      const u = n / N, r = 5.4 * pow(1 - u, 0.8) + 1.7, [o, y] = lie[n], az = a + 0.2 * sin(u * 4.2 - t * 1.5 - i * 2.3) * u, stepping = ss(u, 0.05, 0.6);
      let v = floorAt(sin(az) * (12 * H + o), max(r * 0.8, mix(top, y - low + r * 0.8, ss(u, 0, 0.36))) + b['ly' + i] * sin(PI * min(1, u * 1.15)), cos(az) * (11 * H + o) + b['dz' + i] * stepping);
      if (jet > 0.001) { const f = 7 + (6 + 20 * b.flare) * sin(PI * min(1, u * 0.85 + 0.06)), w = 4.4 * u * sin(u * 5.5 - t * 9 + i * 0.8), x = sin(a) * f + 0.5 * w, yy = -10 - cos(a) * f * 0.55 + w - 9 * sin(PI * min(1, u * 1.3)); v = lerp(v, hp(x * H, yy * H, (-4 - 72 * u * tail * (1 - 0.28 * b.flare)) * H), jet); }
      if (up > 0.001) { const [x, h] = wave[n]; v = lerp(v, hp(s * (15 * H + x * 1.15 + 4 * b.flap * u), -15 * H + h * 1.25, 4 * H), min(1, up)); }
      out.push(v);
    }
    return out;
  }
  S.octopus = { kind: 'soft', armed: true, skull: [25, 21.5, 23.5], sit: 12, stance: 17, crown: 22, soft: 0.8, ear: null, snout: null, noTail: true, tail: [0, 0, 0], eye: { az: 0.47, el: 0.02, r: 5.9, w: 0.8 }, mouth: { y: -7, el: -0.3, w: 4.6 }, blush: [0.82, -0.24],
    coat(K) { const { fur, alt, inner } = K; K.skull = (x, y, z) => { put(tone(fur, 0.1 * ss(y, 0, 1))); over(alt, 0.5 * ss(-y, 0.1, 0.95)); for (const [a, c, d, r] of [[-0.5, 0.62, 0.42, 0.13], [-0.24, 0.84, 0.34, 0.08], [0.66, 0.5, -0.3, 0.14], [0.12, 0.7, -0.6, 0.16], [-0.7, 0.4, -0.45, 0.13], [0.45, 0.86, -0.02, 0.09]]) over(blendRgb(fur, inner, 0.75), 0.7 * (1 - ss(hypot(x - a, y - c, z - d), r, r + 0.06))); }; },
    grow(q) {
      const { K, H, hk, main, hp, X, Y, Z, wide, tall, b } = q, shine = [255, 255, 255];
      ball(main, hp(0, 11 * H, -4 * H), X, Y, Z, 27 * hk * wide, 22.5 * hk * tall, 25.5 * hk * wide, (x, y, z) => { K.skull(x, 0.28 + y * 0.72, z); over(shine, 0.75 * (1 - ss(hypot((x - 0.46) * 1.25, y - 0.6, (z - 0.5) * 0.8), 0.11, 0.2))); over(shine, 0.6 * (1 - ss(hypot(x - 0.66, y - 0.32, (z - 0.55) * 0.8), 0.04, 0.09))); });
      const curl = 1.05;
      for (let i = 0; i < 8; i++) {
        const P = part({ join: 1.6, melt: 0.8, rim: [0.8, 3.2], kin: 'arm' + i }), v = arm(q, i), r = (u) => (5.4 * pow(1 - u, 0.8) + 1.7) * hk * curl;
        for (let n = 0; n < N; n++) {
          const d = unit(V(v[n + 1].x - v[n].x, v[n + 1].y - v[n].y, v[n + 1].z - v[n].z)), o = unit(V(v[n].x - q.sk.root.x, 0, v[n].z - q.sk.root.z)), k = o.x * d.x + o.z * d.z, under = unit(V(d.y * o.x, -k, d.y * o.z)), pale = K.alt;
          cone(P, v[n], r(n / N), v[n + 1], r((n + 1) / N), (t, x, y, z) => { K.leg('legFL', t, 0, 1, true); over(tone(K.fur, -0.08), 0.6 * ss(t, 0.1, 0.5)); const g0 = x * under.x + y * under.y + z * under.z; over(pale, 0.85 * ss(g0, 0.05, 0.85)); }, n / N, (n + 1) / N);
        }
      }
      // the web between the arms
      for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; cone(main, hp(sin(a) * 9 * H, -13 * H, cos(a) * 8 * H), 9 * hk, hp(sin(a) * 13 * H, -19 * H, cos(a) * 12 * H), 6 * hk, () => K.skull(sin(a) * 0.6, -0.72, cos(a) * 0.6)); }
    } };
  const hand = (q) => arm(q, 0)[8];

  // ================================================================ movement
  const Mind = g.CompanionMind; if (!Mind) return;
  const { frac, hump: bump, blink } = Mind.tools, ease = Mind.tools.ss, blend = Mind.blend, CP = g.CatPose;
  const make = (t) => { const p = CP.make({}); p.bird = Object.assign(rest(), { t }); p.dog = { dig: 0, digPhase: 0 }; return p; };
  const stand = (t) => { const p = make(t), b = p.bird; p.eyes.open = blink(t, 3.7); b.sq = 0.03 * sin(t * 1.9); return p; };
  const look = (t) => 0.4 * bump(t % 7, 1, 1.4, 2.6, 3) - 0.4 * bump(t % 7, 4, 4.4, 5.6, 6);
  const idle = (t) => { const p = stand(t); p.bird.hyaw = look(t); return p; };
  const PHASE = [0, 0.5, 0.62, 0.12, 0.25, 0.75, 0.87, 0.37];
  // each arm plants its tip, lets the body pass over it, lets go and reaches ahead again
  const crawl = (b, ph, len, high) => { for (let i = 0; i < 8; i++) { const u = frac(ph + PHASE[i]), st = u < 0.62; b['dz' + i] = len * (st ? 0.5 - u / 0.62 : -0.5 + ease(0, 1, (u - 0.62) / 0.38)); b['ly' + i] = st ? 0 : high * sin(PI * (u - 0.62) / 0.38); } };
  // one stroke: the bell opens slowly, snaps shut and throws the animal forward
  const jet = (b, ph, k = 1) => { const u = frac(ph), open = u < 0.62 ? ease(0, 0.62, u) : 1 - ease(0.62, 0.84, u); b.jet = 1; b.flare = open; b.sq += k * (0.13 * open - 0.09 * (1 - open)); b.hz += k * (5 - 11 * open); b.y += 15 + 3 * sin(ph * TAU); };
  const gait = (n, ph, t) => { const p = stand(t), b = p.bird, w = sin(ph * TAU); if (n === 'run') { jet(b, ph); b.hpitch = 0.06; b.hroll = 0.05 * w; } else { crawl(b, ph, 24, 9); b.y = 1.6 + 1.3 * sin(ph * TAU * 2); b.hroll = 0.07 * w; b.hx = 1.6 * w; b.hpitch = 0.08; } return p; };
  const give = (p, side, e) => { const s = side === 'left' ? 1 : -1, b = p.bird, w = s > 0 ? 'wl' : 'wr'; b.hz += 7 * e; b.hx += s * 4 * e; b.hroll -= s * 0.2 * e; b.hyaw += s * 0.2 * e; b[w] = max(b[w], e); };
  const pounce = (p, e, land) => { const b = p.bird; p.root.y += 17 * e; b.sq += 0.24 * land - 0.1 * e; b.wl = max(b.wl, e); b.wr = max(b.wr, e); b.jet = max(b.jet, 0.85 * e); b.flare = max(b.flare, e); b.hpitch -= 0.5 * e; b.beak = max(b.beak, 0.6 * e); };
  const carry = (p, t) => { const b = p.bird; b.hroll = 0.1 * sin(t * 4); b.hyaw = 0; b.wl = 1; b.flap = 0.2 * sin(t * 4); b.jet = 0.55; b.flare = 0.4 + 0.3 * sin(t * 4); b.hpitch = -0.3; p.root.y += 12; return p; };
  const dance = (t) => { const p = stand(t), b = p.bird, w = sin(t * 6.4); b.hroll = 0.2 * w; b.hx = 3 * w; b.wl = 0.6 + 0.4 * w; b.wr = 0.6 - 0.4 * w; b.flap = sin(t * 12); crawl(b, t * 1.3, 8, 10); b.y = 2 + 2 * abs(w); b.tint = 0.5 + 0.5 * sin(t * 3); p.eyes.happy = 1; p.fx.hearts = 1; p.fx.phase = frac(t / 2.4); return p; };
  const asleep = (t) => { const p = stand(t), b = p.bird; b.sq = 0.2 + 0.03 * sin(t * TAU / 3.8); b.hroll = 0.05; b.spread = 0.72; b.curl = 0.35; p.eyes.open = 0; p.fx.zzz = 1; p.fx.phase = frac(t / 3.8); return p; };
  const settle = (t) => { const p = stand(t), b = p.bird; b.sq += 0.07; b.spread = 0.85; b.hyaw = look(t); return p; };
  const spin = (t) => { // round and round, then stars
    const p = stand(t), b = p.bird, after = stand(t), a = after.bird, e = 1 - ease(3, 3.4, t); p.root.yaw = TAU * 3 * (t < 1.9 ? pow(t / 1.9, 1.15) : 1); b.wl = b.wr = 0; b.jet = 0.35; b.flare = 1; b.y = 6; b.sq = 0.06;
    a.hroll = 0.28 * e * sin(t * 6.5); a.hx = 5 * e * sin(t * 6.5 + 0.4); a.sq = 0.12 * e; after.eyes.dizzy = e > 0.15 ? 1 : 0; after.eyes.phase = t * 5; after.fx.stars = e; after.fx.phase = frac(t / 1.4); return blend(p, after, ease(1.75, 2.1, t)); };
  const whirl = (t) => { const p = stand(t), b = p.bird; p.root.yaw = t * 5.4; b.jet = 0.4; b.flare = 0.75 + 0.25 * sin(t * 9); b.y = 9 + 3 * sin(t * 5.4); b.hpitch = -0.12; return p; };
  const call = (t, T) => { const p = idle(t), b = p.bird, e = bump(t, 0.05, 0.25, T - 0.4, T - 0.1); b.hyaw *= 1 - e; b.beak = e * (0.7 + 0.3 * abs(sin(t * 9))); b.sq += 0.05 * e * sin(t * 18); b.hy += 2 * e; b.wl = b.wr = 0.6 * e; b.tint = e; p.fx.meow = e; p.fx.loud = 1; return p; };
  const shake = (t) => { const p = stand(t), e = bump(t, 0, 0.12, 0.8, 1.1), f = t * TAU * 6; p.bird.hroll = 0.2 * e * sin(f); p.bird.sq += 0.08 * e * sin(f * 0.5); if (e > 0.5) p.eyes.open = 0; return p; };
  const wave = (t) => { const p = stand(t), b = p.bird, e = bump(t, 0.1, 0.6, 2.4, 3); b.wl = b.wr = e; b.flap = sin(t * 9) * e; b.tint = e; p.eyes.happy = e > 0.7 ? 1 : 0; return p; };
  const paw = (side) => (t) => { const p = stand(t); give(p, side, bump(t, 0, 0.13, 0.28, 0.5)); return p; }, reach = S.octopus.skull[2] * 0.8 + 5;
  const play = (sp, yaw, toy, t) => { const T = 1, u = frac(t / T), w = floor(t / T) % 2 ? 1 : -1, x = mix(-w, w, u) * 15, y = 7 + 24 * 4 * u * (1 - u), p = stand(t), e = 1 - ease(0, 0.24, u) + ease(0.8, 1, u); give(p, (u < 0.5 ? -w : w) > 0 ? 'left' : 'right', e * 0.8); p.bird.hyaw = clamp(x * 0.026, -0.5, 0.5); p.root.yaw = yaw; return { pose: p, spot: { x, y, z: reach + 16, rot: t * 5 * w } }; };
  Mind.add('octopus', () => {
    const C = {
      idle: [7, true, idle], walk: [1.1, true, (t) => gait('walk', t / 1.1, t)], run: [0.8, true, (t) => gait('run', t / 0.8, t)], sit: [6, true, settle], loading: [4, true, (t) => { const p = settle(t); p.spinner.alpha = 1; p.spinner.phase = frac(t * 1.1); return p; }],
      lieDown: [1.9, false, (t) => { const q = asleep(t); q.fx.zzz = 0; q.eyes.open = 1 - ease(0.9, 1.6, t); return blend(stand(t), q, ease(0.1, 1.5, t)); }, 'sleep'], sleep: [7.6, true, asleep], wake: [1.6, false, (t) => { const p = blend(asleep(t), stand(t), ease(0.1, 0.8, t)); p.fx.zzz = 0; p.eyes.open = ease(0, 0.3, t); return p; }, 'idle'],
      pawLeft: [0.6, false, paw('left'), 'idle'], pawRight: [0.6, false, paw('right'), 'idle'], pawBoth: [0.7, false, (t) => { const p = stand(t); pounce(p, bump(t, 0.02, 0.2, 0.24, 0.44), bump(t, 0.38, 0.46, 0.5, 0.68)); return p; }, 'idle'],
      spinFall: [3.5, false, spin, 'idle'], purr360: [3.2, false, (t) => blend(blend(stand(t), dance(t), ease(0, 0.35, t)), stand(t), ease(2.8, 3.2, t)), 'idle'], stretch: [2, true, (t) => carry(stand(t), t)], haul: [2, true, (t) => carry(stand(t), t)], meow: [1.5, false, (t) => call(t, 1.5), 'idle'], roll: [TAU / 5.4, true, whirl], shake: [1.1, false, shake], wave: [3.1, false, wave],
    };
    const out = {}; for (const n in C) { const [duration, loop, f, next] = C[n]; out[n] = { duration, loop, next, at: f, pose: (u) => f(u * duration) }; }
    return Object.assign(out, { _: { give, pounce, carry, gait, stand, rest: idle, play, reach, antics: ['wave', 'shake', 'sit'], stride: { walk: 39, run: 190 }, tune: { w: 15, z: 0.9, run: 150, pace: 2.6, back: 66 } } });
  });
})(typeof globalThis !== 'undefined' ? globalThis : window);
