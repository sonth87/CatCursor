'use strict';
/* CatPostures: how a cat sits, lies, sleeps, looks after itself and says what it thinks. Poses as in CatClips, in cat units and before the
 * yaw, but as functions of seconds: POSTURES[name](t, seed, flip). They have to look right from every side, as the animal keeps its heading.
 *   sitting    prim (upright, tail round its feet), splay (on its bottom, legs apart)
 *   lying      loaf (paws tucked in), crossed (one paw over the other), lounge (stretched out on its side, awake)
 *   sleeping   curl, dead (flat on its back), long (stretched out on its side), sploot (on its belly, legs front and back), tub (in the box)
 *   busy       limber (stretches, front and then each hind leg), hindlick, itch (hind paw behind the ear), belly (rolls about on its back)
 *   moods      arch (frightened: back up, fur on end), laid over any other pose by `mien`: tail up, ears flat, a slow blink */
(function (g) {
  const { sin, cos, abs, min, max, PI, atan2, asin, floor } = Math, TAU = PI * 2, CP = g.CatPose, Lib = g.CatClips, make = CP.make;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, frac = (x) => x - floor(x);
  const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const bump = (t, c, w) => { const d = abs(t - c) / w; return d >= 1 ? 0 : (1 + cos(d * PI)) / 2; };
  const legs = (p, FL, FR, BL, BR) => { [['legFL', FL], ['legFR', FR], ['legBL', BL], ['legBR', BR]].forEach(([n, [x, y, z, curl]]) => { p[n] = { x, y, z, curl: curl || 0 }; }); return p; };
  const blink = (t, every = 3.9) => { const u = frac(t / every); return u > 0.955 ? 1 - sin((u - 0.955) / 0.045 * PI) : 1; };
  const breath = (t, sec = 3.4) => 0.5 - 0.5 * cos(t * TAU / sec);
  // the head of a body that is rolled over by `phi`, turned so that it looks (yaw, pitch, roll) as if the body stood upright
  function headTo(phi, yaw, pitch, roll) {
    const c = cos(phi), s = sin(phi), turn = (x, y, z) => { // the wanted axes, seen from the rolled body
      const cr = cos(roll), sr = sin(roll), cp = cos(pitch), sp = sin(pitch), cy = cos(yaw), sy = sin(yaw), x1 = x * cr - y * sr, y1 = x * sr + y * cr, y2 = y1 * cp - z * sp, z2 = y1 * sp + z * cp, X = x1 * cy + z2 * sy;
      return [X * c + y2 * s, -X * s + y2 * c, -x1 * sy + z2 * cy];
    };
    const Z = turn(0, 0, 1); return { yaw: atan2(Z[0], Z[2]), pitch: asin(clamp(-Z[1], -1, 1)), roll: atan2(turn(1, 0, 0)[1], turn(0, 1, 0)[1]) };
  }
  const zzz = (p, t) => { p.eyes.open = 0; p.fx.zzz = ss(1, 2.4, t); p.fx.phase = frac(t / 3.6); return p; };
  const EARS = (p, pitch, splay) => { Object.assign(p.earL, { pitch, splay }); Object.assign(p.earR, { pitch, splay }); return p; };
  const flick = (p, t, seed, every = 5.3) => { const u = frac(t / every + seed * 0.37), f = bump(u, 0.6, 0.02) + 0.7 * bump(u, 0.65, 0.02), e = floor(seed) % 2 ? p.earL : p.earR; e.splay += 0.38 * f; e.pitch += 0.22 * f; return p; };

  // ================================================================ sitting
  function prim(t, seed = 0) {
    const b = breath(t), p = make({ pelvis: { y: 14, z: -5 }, chest: { y: 35 + 0.9 * b, z: 3.5 }, head: { y: 65.5 + 1.2 * b, z: 11, yaw: 0.05 * sin(t * 0.6), pitch: -0.03 }, tail: { lift: 0, side: 1.42, curlSide: 2.35 + 0.1 * sin(t * 1.1), curlUp: 0.24 * max(0, sin(t * 1.9)) ** 3 } });
    legs(p, [4.8, 0, 17], [-4.8, 0, 17], [14.5, 0, 7], [-14.5, 0, 7]); p.eyes.open = blink(t); return flick(p, t, seed);
  }
  function splay(t, seed = 0) {
    const b = breath(t, 3.8), p = make({ pelvis: { y: 13, z: 1 }, chest: { y: 35 + 0.8 * b, z: -5 }, head: { x: 1.5 * sin(t * 0.5), y: 62 + 1.1 * b, z: 3, yaw: 0.22 * sin(t * 0.43 + seed), pitch: 0.12, roll: 0.1 * sin(t * 0.7 + seed) }, tail: { lift: 0, side: 2.0, curlSide: -0.8 + 0.3 * sin(t * 1.3) } });
    legs(p, [7, 17 + 0.8 * b, 19, 0.6], [-7, 16 + 0.8 * b, 18, 0.6], [23, 3 + 0.8 * sin(t * 1.7), 20], [-23, 3 - 0.8 * sin(t * 1.7), 20]); p.eyes.open = min(0.82, blink(t, 3.1)); return flick(p, t, seed);
  }

  // ================================================================ lying, awake
  const down = (t, o) => { const b = breath(t, 3.6), p = make({ pelvis: { y: 13, z: -13 }, chest: { y: 13.5 + 1.1 * b, z: 6 }, head: { y: 38 + 1.1 * b, z: 16, pitch: 0.04 }, tail: { lift: 0, side: 1.42, curlSide: 2.0 + 0.12 * sin(t * 1.2), curlUp: 0.3 * max(0, sin(t * 1.4)) ** 4 } }); p.root.squash = 1 + 0.018 * b; return CP.merge(p, o); };
  function loaf(t, seed = 0) {
    const p = legs(down(t, { head: { y: 36.5 + breath(t, 3.6) } }), [5.5, 0, 14, 1], [-5.5, 0, 14, 1], [12, 0, -4, 0.7], [-12, 0, -4, 0.7]), doze = 0.5 + 0.5 * sin(t * 0.35 + seed);
    p.eyes.open = blink(t, 4.7) * mix(0.72, 0.05, ss(0.64, 0.67, doze)); p.head.y -= 2.2 * ss(0.55, 0.9, doze); p.head.pitch += 0.1 * ss(0.55, 0.9, doze); return flick(p, t, seed);
  }
  function crossed(t, seed = 0) {
    const p = legs(down(t, {}), [-3.5, 2.6, 28, 0.15], [5, 0, 25.5, 0.1], [13, 0, -5, 0.4], [-13, 0, -5, 0.4]);
    p.head.yaw = 0.3 * sin(t * 0.4 + seed) * ss(0.3, 0.6, abs(sin(t * 0.4 + seed))); p.eyes.open = blink(t, 3.4) * 0.86; return flick(p, t, seed);
  }
  const SIDE = 1.42; // rolled onto its right side; the left legs are on top
  function lounge(t, seed = 0) {
    const b = breath(t, 3.8), look = 0.35 * sin(t * 0.37 + seed), h = headTo(SIDE, 0.25 + look, 0.05, -0.16), tap = max(0, sin(t * 1.5)) ** 3;
    const p = make({ root: { roll: SIDE, pivotY: 20 }, pelvis: { x: 0, y: 25, z: -18 }, chest: { x: 4 + 0.8 * b, y: 25, z: 14 }, head: { x: 25 + 0.8 * b, y: 33, z: 23, ...h }, tail: { lift: 0.1, side: 0.35 * tap, curlUp: -0.25, curlSide: 0.12 + 0.75 * tap, ground: 1 } });
    legs(p, [7, 6, 29, 0.1], [-4, 4, 31, 0.1], [7, 5, -31], [-4, 3, -34]); p.eyes.open = blink(t, 3.3) * 0.8; return flick(p, t, seed);
  }

  // ================================================================ asleep
  function curl(t, seed = 0) {
    const b = breath(t, 3.6), p = make({ pelvis: { x: 7, y: 12 + 0.8 * b, z: -13 }, chest: { x: -4, y: 12 + 1.3 * b, z: 5 }, head: { x: 9, y: 13 + 0.6 * b, z: 18, yaw: 1.5, pitch: 0.2, roll: 0.3 }, tail: { lift: -0.17, side: 1.62, curlSide: 3.0 + 0.06 * b, curlUp: 0 } });
    legs(p, [12, 0, 9, 1], [2, 0, 15, 1], [17, 0, -1, 0.7], [-7, 0, -10, 0.6]); p.root.squash = 1 + 0.035 * b; EARS(p, 0.14, 0.1); p.shadow.scale = 1.05; return zzz(flick(p, t, seed, 9), t);
  }
  const BACK = PI - 0.12;
  function dead(t, seed = 0) {
    const b = breath(t, 4.2), jerk = bump(frac(t / 11 + seed * 0.21), 0.5, 0.018), h = { yaw: -0.32, pitch: 1.12, roll: 0.1 };
    const p = make({ root: { roll: BACK, pivotY: 24 }, pelvis: { y: 26, z: -15 }, chest: { y: 25 - 0.8 * b, z: 12 }, head: { x: -3, y: 33, z: 29, ...h }, tail: { lift: 0.06, side: 0.2, curlSide: 0.7, curlUp: 0.1, ground: 1 }, mouth: { open: 0.14 } });
    legs(p, [14, 7 - 0.8 * b - 3 * jerk, 23, 0.75], [-13, 5 - 0.8 * b, 21, 0.85], [20, 8 + 3 * jerk, -24, 0.2], [-19, 6, -21, 0.2]); EARS(p, 0.1, 0.32); return zzz(p, t);
  }
  function long(t, seed = 0) {
    const b = breath(t, 4), toes = bump(frac(t / 9 + seed * 0.3), 0.5, 0.03), h = headTo(SIDE + 0.1, 0.8, 0.1, -1.02);
    const p = make({ root: { roll: SIDE + 0.1, pivotY: 20 }, pelvis: { x: 0.8 * b, y: 25, z: -20 }, chest: { x: 1.4 * b, y: 25, z: 15 }, head: { x: 2, y: 28, z: 34, ...h }, tail: { lift: -0.05, side: 0.1, curlUp: -0.15, curlSide: -0.35, ground: 1 } });
    legs(p, [6, 2, 31 + 2 * toes, 0.15], [-4, 5, 36, 0.1], [6, 1, -32 - 2 * toes, 0.1], [-4, 4, -39, 0.1]); EARS(p, 0.12, 0.1); return zzz(flick(p, t, seed, 8), t);
  }
  function sploot(t, seed = 0) {
    const b = breath(t, 3.8), p = make({ pelvis: { y: 10 + 0.5 * b, z: -15 }, chest: { y: 10.5 + 1.2 * b, z: 9 }, head: { x: 2, y: 15 + 0.5 * b, z: 28, yaw: 0.22, pitch: 0.06, roll: 0.14 }, tail: { lift: -0.1, side: 0.3, curlSide: 0.5, curlUp: 0 } });
    legs(p, [15, 0, 27, 0.1], [-14, 0, 29, 0.1], [17, 0, -33, 0.1], [-16, 0, -35, 0.1]); p.root.squash = 1 + 0.03 * b; EARS(p, 0.16, 0.18); p.shadow.scale = 1.1; return zzz(flick(p, t, seed, 8), t);
  }
  // in the box. rim: how high its edge is; low: 1 = nothing above it but ears and eyes
  function tub(t, seed = 0, rim = 27, asleep = true, low = 0) {
    const b = breath(t, 3.8), p = make({ pelvis: { y: 14, z: -11 }, chest: { y: 19 - 5 * low + 0.9 * b, z: 3 }, head: { x: 2, y: rim + 14 - 13 * low + 0.5 * b, z: 18, yaw: 0.12, pitch: asleep ? 0.14 : 0, roll: asleep ? 0.18 : 0.04 }, tail: { lift: 0.3 * (1 - low), side: 0.9 + 0.5 * low, curlSide: 1.6 + 0.7 * low, curlUp: 0 } });
    legs(p, [10, rim - 2, 20, 0.5], [-9, 4, 16, 1], [12, 0, -4, 0.7], [-12, 0, -4, 0.7]); EARS(p, 0.12, 0.1); if (asleep) return zzz(flick(p, t, seed, 8), t); p.eyes.open = blink(t, 3); return flick(p, t, seed);
  }

  // ================================================================ busy with itself
  const LIMBER = 5.2;
  function limber(t) { // down in front with the tail up, then forward and one hind leg after the other out behind
    const bow = Lib.clips.stretch.pose(frac(t / 2.8)), up = ss(2.1, 2.7, t), side = t < 3.85 ? 1 : -1, out = up * bump(t, side > 0 ? 3.25 : 4.45, 0.62), q = out * sin(t * 46) * 0.5;
    const p = make({ pelvis: { y: 27 - 2 * out, z: -13 + 4 * out }, chest: { y: 31 - 1 * out, z: 16 + 5 * out }, head: { y: 55 + 2 * out, z: 26 + 6 * out, pitch: -0.05 - 0.22 * out }, tail: { lift: 1.1 - 0.5 * out, curlUp: 0.7, curlSide: 0.2 * sin(t * 2) } });
    legs(p, [9, 0, 19 + 6 * out], [-9, 0, 19 + 6 * out], [9, side > 0 ? 3 * out : 0, -15 - (side > 0 ? 19 * out + q : -3 * out)], [-9, side < 0 ? 3 * out : 0, -15 - (side < 0 ? 19 * out + q : -3 * out)]);
    p.eyes.open = 1 - 0.92 * out; EARS(p, 0.2 * out, 0.12 * out); return up <= 0 ? bow : up >= 1 ? p : CP.lerp(bow, p, up);
  }
  const mirrored = (p) => { const o = {}; for (const k in p) o[k] = Object.assign({}, p[k]); for (const n of ['ear', 'leg']) for (const k in p) if (k.startsWith(n) && k.endsWith('L')) { const r = k.slice(0, -1) + 'R'; o[k] = Object.assign({}, p[r]); o[r] = Object.assign({}, p[k]); } for (const k in o) for (const c of ['x', 'yaw', 'roll', 'side', 'curlSide', 'lookX']) if (c in o[k]) o[k][c] = -o[k][c] || 0; return o; };
  function hindlick(t) { // one leg in the air like a leg of ham
    const lick = sin(t * TAU * 2.3), rest = bump(frac(t / 4.6), 0.93, 0.07), p = make({ pelvis: { x: -2, y: 13, z: -4, roll: 0.18 }, chest: { x: -1, y: 28, z: 3 }, head: { x: 3, y: 41 + 8 * rest + 0.8 * lick, z: 14, yaw: 0.75, pitch: 0.42 - 0.3 * rest + 0.13 * lick, roll: -0.3 }, tail: { lift: 0, side: -1.0, curlSide: -0.9, curlUp: 0.2 } });
    legs(p, [1, 0, 19], [-9, 0, 15], [46, 36, 9, 0], [-15, 0, 7]); p.eyes.open = rest > 0.5 ? 0.9 : 0.05; return EARS(p, 0.1, 0.12);
  }
  function itch(t) { // it cannot be reached with anything else
    const on = 1 - bump(frac(t / 2.9), 0.94, 0.09), q = t * TAU * 6.5, p = make({ pelvis: { x: -4, y: 14, z: -6 }, chest: { x: -6, y: 28, z: 3 }, head: { x: 6 + 0.5 * on * sin(q), y: 46 + 5 * (1 - on) + 0.6 * on * cos(q), z: 12, yaw: 0.2, pitch: 0.12, roll: -0.68 + 0.3 * (1 - on) + 0.05 * on * sin(q) }, tail: { lift: 0, side: -1.3, curlSide: -1.2 + 0.3 * sin(t * 5) } });
    legs(p, [2, 0, 17], [-10, 0, 16], [40, 37 + 6 * on * sin(q), 9 + 5 * on * cos(q), 0.2], [-16, 0, 7]); p.eyes.open = on > 0.5 ? 0.05 : 0.9; p.earL.pitch = 0.45 + 0.2 * on * sin(q); p.earL.splay = 0.35; return p;
  }
  function belly(t, seed = 0) { // over on its back it goes, wriggling, paws in the air
    const w = sin(t * 2.3 + seed), phi = PI - 0.1 + 0.42 * w, h = { yaw: -0.25 - 0.35 * w, pitch: 1.05 + 0.1 * sin(t * 1.3), roll: 0.25 * w }, k = sin(t * 3.7), b = breath(t, 2.4);
    const p = make({ root: { roll: phi, pivotY: 24 }, pelvis: { x: -3 * w, y: 25, z: -14 }, chest: { x: 3 * w, y: 25 - 0.7 * b, z: 12 }, head: { x: 5 * w, y: 33, z: 28, ...h }, tail: { lift: 0.1, side: 0.45 * w, curlSide: 0.9 * sin(t * 2.3 - 0.9), curlUp: 0.15, ground: 1 } });
    legs(p, [10, 3 + 2.5 * k, 25, 0.8], [-10, 3 - 2.5 * k, 23, 0.8], [15, 3 - 2 * k, -20, 0.5], [-15, 3 + 2 * k, -22, 0.5]); p.eyes.open = blink(t, 2.6); p.eyes.happy = ss(0.3, 0.8, sin(t * 0.9 + seed)); return EARS(p, 0.1, 0.2);
  }

  // ================================================================ moods
  // Frightened: up on its toes, the back a hoop, side on. The fur on end is drawn by overlay.js (lens.puff)
  function arch(t) {
    const k = ss(0, 0.13, t), q = sin(t * 52) * 0.35 * k, p = make({ root: { y: 13 * bump(t, 0.13, 0.13), squash: 1 + 0.13 * k }, pelvis: { x: q, y: 32, z: -11 }, chest: { x: -q, y: 32.5, z: 5 }, head: { y: 31, z: 26, pitch: 0.02, yaw: 0.1 * sin(t * 3) }, tail: { lift: 1.5, curlUp: 0.12, side: 0.1 * sin(t * 9), curlSide: 0.3 * sin(t * 2.3), ground: 0 }, mouth: { open: 0.8 * ss(0.25, 0.45, t) * (1 - ss(1.2, 1.5, t)) } });
    legs(p, [5.5, 0, 9], [-5.5, 0, 9], [6, 0, -10], [-6, 0, -10]); EARS(p, 1.0 * k, 0.75 * k); p.eyes.open = 1.12; return p;
  }
  /* Laid over whatever it does. m: { tail: up as a greeting, ears: flat, cross, blink: 0 .. 1 of a slow blink (`slowly`) }, each 0 .. 1 */
  function mien(p, m, t) {
    const up = m.tail || 0, flat = m.ears || 0;
    if (up > 0.01) { const T = p.tail; T.lift = mix(T.lift, 1.42, up); T.curlUp = mix(T.curlUp, 0.18 + 0.75 * max(0, sin(t * 2.6)) ** 2, up); T.side = mix(T.side, 0.06 * sin(t * 1.7), up); T.curlSide = mix(T.curlSide, 0.22 * sin(t * 2.1), up); T.ground = mix(T.ground === undefined ? 1 : T.ground, 0, up); }
    if (flat > 0.01) { for (const e of [p.earL, p.earR]) { e.pitch = mix(e.pitch, 0.62, flat); e.splay = mix(e.splay, 1.05, flat); } p.eyes.open = min(p.eyes.open, mix(1, 0.62, flat)); p.head.y -= 2.5 * flat; p.head.pitch += 0.07 * flat; const T = p.tail; if (up < 0.5) { T.side += 0.4 * flat * sin(t * 5.2); T.curlSide += 0.55 * flat * sin(t * 5.2 - 0.8); } }
    if (m.blink > 0) p.eyes.open = min(p.eyes.open, 1 - m.blink); return p;
  }
  // a slow blink, 2.6 s: half shut, shut, a moment of trust, open again
  const slowly = (t) => { const a = ss(0, 0.5, t) * 0.55 + ss(0.6, 1.05, t) * 0.45, z = ss(1.65, 2.6, t); return a * (1 - z); };

  // flip: the other way round, left for right. As they are, they show themselves best to somebody on the cat's left (yaw below 0)
  const POSTURES = {}; for (const [n, f] of Object.entries({ prim, splay, loaf, crossed, lounge, curl, dead, long, sploot, limber, hindlick, itch, belly, arch })) POSTURES[n] = (t, seed, flip) => (flip ? mirrored(f(t, seed)) : f(t, seed));
  POSTURES.tub = tub;
  g.CatPostures = { POSTURES, SLEEPS: ['curl', 'dead', 'long', 'sploot'], LIMBER, mien, slowly, headTo };
})(typeof globalThis !== 'undefined' ? globalThis : window);
