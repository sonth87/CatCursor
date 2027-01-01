'use strict';
/* CatPostures: how a cat sits, lies, sleeps, looks after itself and says what it thinks. Poses as in CatClips, in cat units and before the
 * yaw, but as functions of seconds: POSTURES[name](t, seed, flip). They have to look right from every side, as the animal keeps its heading.
 *   sitting    prim (upright, tail round its feet), splay (on its bottom, legs apart)
 *   lying      loaf (paws tucked in), crossed (one paw over the other), lounge (stretched out on its side, awake)
 *   sleeping   curl, dead (flat on its back), long (stretched out on its side), sploot (on its belly, legs front and back), tub (in the box)
 *   busy       limber (stretches, front and then each hind leg), hindlick, itch (hind paw behind the ear), belly (rolls about on its back),
 *              rake (sharpens its claws on the floor), eat, drink, press (rubs its side along something; laid over a walk),
 *              knead (treads the floor with its forepaws, as they do before they lie down), sniff (at something on the floor)
 *   at play    rear (up on its hind legs, both paws in the air), snatch (jumps for something above it), leap (a long jump, 0 .. 1 of the way),
 *              under and over (two of them wrestling: the one on its back, the one on top), creep (belly to the floor; laid over a walk),
 *              skid (all four against the floor, too late)
 *   moods      arch (frightened: back up, fur on end), hiss (low, ears flat, mouth wide open), tilt (head on one side: what is that?),
 *              and laid over any other pose by `mien`: tail up, ears flat, a slow blink */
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
  // chest on the floor, rump in the air, both forelegs as far out as they go. k: how deep, yawn 0 .. 1
  function bow(t, k, yawn) {
    const q = sin(t * 44) * 0.35 * yawn, p = make({ pelvis: { y: mix(25, 35, k), z: mix(-15, -14, k) }, chest: { y: mix(27, 13, k), z: mix(13, 17, k) }, head: { y: mix(50, 33 + 3 * yawn, k), z: mix(22, 30, k), pitch: mix(0, 0.1, k) - 0.32 * yawn }, tail: { lift: mix(0.6, 1.3, k), curlUp: 0.65, curlSide: 0.25 * sin(t * 2.2) }, mouth: { open: 0.8 * yawn } });
    legs(p, [10, 0, mix(17, 51, k) + q], [-10, 0, mix(17, 50, k) - q], [9.5, 0, -18], [-9.5, 0, -18]); p.eyes.open = mix(blink(t), 0.05, yawn > 0.35 ? 1 : 0); return EARS(p, 0.15 * k + 0.3 * yawn, 0.12 * k + 0.2 * yawn);
  }
  const LIMBER = 6.2;
  function limber(t) { // down in front with the tail up and a yawn, then forward and one hind leg after the other out behind
    const front = bow(t, ss(0, 0.55, t), bump(t, 1.55, 0.75)), up = ss(2.6, 3.3, t), side = t < 4.75 ? 1 : -1, out = up * bump(t, side > 0 ? 4.1 : 5.4, 0.66), q = out * sin(t * 46) * 0.5;
    const p = make({ pelvis: { y: 27 - 2 * out, z: -13 + 4 * out }, chest: { y: 31 - 1 * out, z: 16 + 5 * out }, head: { y: 55 + 2 * out, z: 26 + 6 * out, pitch: -0.05 - 0.22 * out }, tail: { lift: 1.1 - 0.5 * out, curlUp: 0.7, curlSide: 0.2 * sin(t * 2) } });
    legs(p, [9, 0, 19 + 6 * out], [-9, 0, 19 + 6 * out], [9, side > 0 ? 3 * out : 0, -15 - (side > 0 ? 19 * out + q : -3 * out)], [-9, side < 0 ? 3 * out : 0, -15 - (side < 0 ? 19 * out + q : -3 * out)]);
    p.eyes.open = 1 - 0.95 * ss(0.3, 0.45, out); EARS(p, 0.2 * out, 0.12 * out); return up <= 0 ? front : up >= 1 ? p : CP.lerp(front, p, up);
  }
  // claws into the floor and pull, one paw and the other
  function rake(t) {
    const q = t * 1.9, w = sin(q * TAU), p = bow(t, 0.86, 0); p.pelvis.x = 2 * w; p.pelvis.roll = 0.06 * w; p.chest.x = -w; p.chest.y += 1.5 * abs(w); p.head.y += 2; p.head.pitch = 0.16 + 0.05 * w; p.head.yaw = 0.07 * w; p.tail.side = 0.3 * w; p.tail.curlSide = 0.5 * sin(q * TAU - 0.9);
    for (const [n, x, off] of [['legFL', 10, 0], ['legFR', -10, 0.5]]) { const u = frac(q + off), pull = ss(0, 0.6, u) * (1 - ss(0.66, 0.98, u)), lift = sin(PI * clamp((u - 0.62) / 0.36, 0, 1)); p[n] = { x, y: 7 * lift, z: mix(50, 29, pull), curl: 0.45 * lift }; }
    p.eyes.open = 0.68; return EARS(p, 0.3, 0.15);
  }
  // over a bowl. The head goes down to it, and comes up now and then
  function meal(t, seed, up, dip, o) {
    const b = breath(t, 3), p = make({ pelvis: { y: 24, z: -14 }, chest: { y: mix(15.5, 24, up) + 0.6 * b, z: 11 }, head: { y: mix(24 + dip, 46, up), z: mix(33, 26, up), pitch: mix(0.72, 0.02, up), yaw: 0.3 * up * sin(t * 1.1 + seed), roll: o.roll || 0 }, tail: { lift: 0.05, side: 0.5, curlSide: 1.1 + 0.2 * sin(t * 1.3), curlUp: 0.1 + 0.25 * max(0, sin(t * 1.7)) ** 4 }, mouth: { open: o.mouth } });
    legs(p, [10.5, 0, 17], [-10.5, 0, 15], [11, 0, -13], [-11, 0, -15]); p.eyes.open = o.eyes; EARS(p, 0.12, 0.06); return flick(p, t, seed, 4.1);
  }
  function eat(t, seed = 0) { // bites, and chews with its head up
    const u = frac(t / 5.4 + 0.1), up = ss(0.66, 0.73, u) * (1 - ss(0.93, 1, u)), chew = abs(sin(t * 11)); return meal(t, seed, up, 2.4 * sin(t * 7.5) * (1 - up), { roll: 0.13 * sin(t * 3.7) * (1 - up), mouth: mix(0.3, 0.16, up) * chew, eyes: up > 0.5 ? blink(t, 1.7) : 0.7 });
  }
  function drink(t, seed = 0) { // laps, four times a second
    const u = frac(t / 7), up = ss(0.84, 0.88, u) * (1 - ss(0.96, 1, u)), lap = 0.5 + 0.5 * sin(t * TAU * 3.6); return meal(t, seed, up, -0.8 + 1.5 * lap, { mouth: up > 0.3 ? 0 : 0.32 * lap, eyes: up > 0.5 ? 1 : 0.7 });
  }
  // laid over a walk: its side, its cheek and its tail along something on that side (1: on its left), eyes shut
  function press(p, side, k, t) {
    p.root.roll = (p.root.roll || 0) - 0.13 * side * k; p.chest.x += 3.5 * side * k; p.pelvis.x += 2 * side * k * sin(t * 2.2); p.head.x += 7 * side * k; p.head.y -= 3 * k; p.head.z += 2 * k; p.head.roll -= 0.32 * side * k; p.head.yaw += 0.22 * side * k; p.head.pitch -= 0.06 * k;
    Object.assign(p.tail, { lift: mix(p.tail.lift, 1.4, k), side: mix(p.tail.side, 0.3 * side, k), curlUp: mix(p.tail.curlUp, 0.3, k), curlSide: mix(p.tail.curlSide, 0.6 * side + 0.25 * sin(t * 2.6), k), ground: 0 }); if (k > 0.5) p.eyes.open = 0.05; const e = side > 0 ? p.earL : p.earR; e.pitch += 0.35 * k; return p;
  }

  function knead(t, seed = 0) { // one paw and the other, all of its weight on it, toes spread as it comes up
    const q = t * TAU * 0.82, w = sin(q), b = breath(t, 3.8), look = ss(0.93, 0.95, frac(t / 6.1 + seed * 0.13)) * (1 - ss(0.98, 1, frac(t / 6.1 + seed * 0.13)));
    const p = make({ pelvis: { x: -0.7 * w, y: 15 + 0.4 * b, z: -14 }, chest: { x: 2.1 * w, y: 24.5 - 1.6 * abs(w), z: 8, roll: 0.07 * w }, head: { x: 1.5 * w, y: 48.5 - 1.9 * abs(w), z: 19, pitch: 0.2 + 0.05 * abs(w), roll: 0.08 * w, yaw: 0.06 * sin(t * 0.7 + seed) }, tail: { lift: 0, side: 1.3, curlSide: 1.7 + 0.25 * sin(t * 1.5), curlUp: 0.35 * max(0, sin(t * 1.5)) ** 3 } });
    const paw = (s) => { const up = max(0, -s * w), on = max(0, s * w); return [s * (8.5 + 1.2 * up), 9.5 * up, 24.5 + 3.5 * on - 2 * up, 0.75 * up]; }; legs(p, paw(1), paw(-1), [14, 0, -1, 0.5], [-14, 0, -1, 0.5]); p.eyes.open = look > 0.5 ? 0.75 : 0.05; EARS(p, 0.12, 0.12); return flick(p, t, seed, 7);
  }
  function sniff(t, seed = 0) { // the nose goes along it, up and down again
    const k = ss(0, 0.3, t), q = sin(t * 31) * 0.35, a = sin(t * 2.3 + seed), p = make({ pelvis: { y: 25, z: -15 }, chest: { y: mix(27, 17.5, k), z: 13 }, head: { x: 3 * a * k, y: mix(50, 23, k) + 1.5 * sin(t * 3.7) * k + q, z: mix(22, 37, k), pitch: 0.5 * k, yaw: 0.1 * a * k }, tail: { lift: 0.55, curlUp: 0.4, curlSide: 0.4 * sin(t * 1.9) } });
    legs(p, [10.5, 0, 20], [-10.5, 0, 17], [9.5, 0, -16], [-9.5, 0, -18]); p.eyes.open = 0.78; return EARS(p, -0.06, 0);
  }
  // laid over a walk: as flat as it goes, and the eyes on what it is after
  function creep(p, k, t) {
    const b = p.pelvis, c = p.chest, h = p.head; b.y = mix(b.y, 19.5 + 0.35 * (b.y - 25), k); c.y = mix(c.y, 15 + 0.35 * (c.y - 27), k); h.y = mix(h.y, 33, k); h.z = mix(h.z, 29, k); h.pitch = mix(h.pitch, -0.03, k); h.roll *= 1 - k; h.yaw *= 1 - k;
    for (const n of ['legFL', 'legFR', 'legBL', 'legBR']) { const L = p[n]; L.x += (n[4] === 'L' ? 2.4 : -2.4) * k; L.y *= 1 - 0.25 * k; if (n[3] === 'F') L.z += 3.5 * k; }
    Object.assign(p.tail, { lift: mix(p.tail.lift, 0.12, k), curlUp: mix(p.tail.curlUp, 0.12, k), side: mix(p.tail.side, 0.12 * sin(t * 1.9), k), curlSide: mix(p.tail.curlSide, 0.75 * sin(t * 6.3) * max(0, sin(t * 1.3)), k) }); p.eyes.open = mix(p.eyes.open, 1.1, k); return EARS(p, -0.1 * k, -0.05 * k);
  }

  // ================================================================ at play
  // up on its hind legs, paws in the air after something that flutters above it
  function rear(t, seed = 0) {
    const k = ss(0, 0.4, t), on = 0.5 + 0.5 * sin(t * 1.9 + seed), q = t * 9.5, w = sin(t * 2.7), a = sin(q), b = sin(q + 2.2);
    const p = make({ pelvis: { x: 1.8 * w, y: mix(22, 25, k), z: -9, roll: 0.05 * w }, chest: { x: 2.6 * w, y: mix(30, 57, k), z: mix(8, -2, k) }, head: { x: 3.4 * w, y: mix(52, 82, k), z: mix(18, 5, k), pitch: -0.42 * k, yaw: 0.22 * sin(t * 1.9 + seed), roll: 0.1 * w }, tail: { lift: 0.12, side: 0.55 * w, curlSide: 0.5 * sin(t * 2.7 - 0.8), curlUp: 0.25 }, mouth: { open: 0.35 * max(0, sin(t * 1.3 + seed)) ** 2 } });
    legs(p, [mix(10, 17 + 3 * b, k), mix(0, 77 + (6 + 6 * on) * a, k), mix(17, 29 + 5 * b, k), 0.2], [mix(-10, -16 + 3 * a, k), mix(0, 69 + (12 - 5 * on) * b, k), mix(17, 31 - 5 * a, k), 0.25], [12, 0, -7 + w], [-12, 0, -11 - w]); p.eyes.open = 1.08; return EARS(p, -0.06, 0.02);
  }
  const SNATCH = 1.3;
  function snatch(t) { // down, up into the air with both paws together over its head, and down again
    const f = clamp((t - 0.24) / 0.58, 0, 1), low = ss(0, 0.17, t) * (1 - ss(0.2, 0.3, t)), land = ss(0.8, 0.88, t) * (1 - ss(0.95, SNATCH, t)), air = ss(0.02, 0.2, f) * (1 - ss(0.72, 0.98, f)), clap = ss(0.24, 0.48, f), h = 34 * 4 * f * (1 - f), c = low + land;
    const p = make({ root: { y: h }, pelvis: { y: 25 - 9 * c + 3 * air, z: -15 + 6 * air }, chest: { y: 27 - 10 * c + 36 * air, z: 13 - 11 * air }, head: { y: 50 - 13 * c + 40 * air, z: 22 + 4 * c - 14 * air, pitch: 0.05 * c - 0.3 * low - 0.4 * air }, tail: { lift: 0.6 - 0.75 * air, side: 0.3 * sin(t * 9), curlUp: 0.5, curlSide: 0.4 * sin(t * 9 - 1), ground: 0 }, mouth: { open: 0.4 * air }, shadow: { alpha: 1 - 0.4 * h / 34, scale: 1 - 0.22 * h / 34 } });
    const arm = (s) => [s * mix(12, mix(20, 7, clap), air), mix(0, 80 + 8 * clap, air), mix(17 + 4 * c, 34, air), 0.25 * air]; legs(p, arm(1), arm(-1), [10 + 3 * c, 1 * air, -17 - 3 * air], [-10 - 3 * c, 4 * air, -17 - 6 * air]); p.eyes.open = 1.08 - 0.3 * land; return EARS(p, 0.1 + 0.3 * c, 0.08);
  }
  function leap(f) { // all of it one long line, up and over
    const go = ss(0, 0.22, f), down = ss(0.6, 1, f), rise = 1 - 2 * f, y = 28 + 19 * rise * go;
    const p = make({ pelvis: { y: 27 - 6 * rise * go, z: -15 - 4 * go * (1 - down) }, chest: { y, z: 14 + 5 * go }, head: { y: y + 21, z: 27 + 6 * go, pitch: -0.12 * rise + 0.12 * down }, tail: { lift: 0.75 + 0.3 * down, side: 0.1, curlUp: 0.35, curlSide: 0.2 * sin(f * 9), ground: 0 }, shadow: { alpha: 0.7, scale: 0.85 } });
    legs(p, [8, mix(mix(0, y + 5, go), 2, down), mix(mix(17, 50, go), 40, down), 0.1], [-8, mix(mix(0, y - 3, go), 1, down), mix(mix(17, 47, go), 36, down), 0.2], [9, mix(mix(0, 9, go), 14, down), mix(mix(-17, -47, go), -12, down)], [-9, mix(mix(0, 3, go), 11, down), mix(mix(-17, -50, go), -16, down)]); p.eyes.open = 1.08; return EARS(p, 0.35, 0.1);
  }
  function skid(t) {
    const k = ss(0, 0.07, t), up = ss(0.4, 0.62, t), a = k * (1 - up), q = sin(t * 47) * 0.5 * a, p = make({ pelvis: { x: q, y: mix(25, 14.5, a), z: -14 }, chest: { y: mix(27, 29, a), z: mix(13, 6, a) }, head: { y: mix(50, 53, a), z: mix(22, 11, a), pitch: -0.12 * a }, tail: { lift: 0.6 + 0.65 * a, curlUp: 0.35, side: 0.5 * sin(t * 15) * a, curlSide: 0.6 * sin(t * 15 - 0.9) * a, ground: 1 - a } });
    legs(p, [mix(10, 13, a), 0, mix(17, 37, a) + q, 0.1], [mix(-10, -13, a), 0, mix(17, 35, a) - q, 0.1], [mix(10, 14, a), 0, mix(-17, 4, a)], [mix(-10, -14, a), 0, mix(-17, 2, a)]); p.eyes.open = 1 + 0.14 * a; return EARS(p, 0.55 * a, 0.3 * a);
  }
  // Wrestling. The lower one hugs the other with its forelegs and kicks with both hind legs; the upper one has its teeth in the scruff
  function under(t, seed = 0) {
    const w = sin(t * 3.1 + seed), phi = PI - 0.25 + 0.3 * w, on = ss(-0.2, 0.3, sin(t * 1.7 + seed)), k = sin(t * 26) * on, h = { yaw: -0.2 - 0.2 * w, pitch: 0.75 + 0.12 * sin(t * 5), roll: 0.2 * w };
    const p = make({ root: { roll: phi, pivotY: 24 }, pelvis: { x: -2 * w, y: 24, z: -13 }, chest: { x: 2 * w, y: 25, z: 13 }, head: { x: 3 * w, y: 37, z: 28, ...h }, tail: { lift: 0.1, side: 0.6 * w, curlSide: 1.1 * sin(t * 4.2), curlUp: 0.1, ground: 1 }, mouth: { open: 0.55 * max(0, sin(t * 4.3)) } });
    legs(p, [11, -3 + 2 * w, 30, 0.45], [-11, -4 - 2 * w, 29, 0.45], [9, 0 - 5 * k, 0 - 6 * k, 0.2], [-9, 0 + 5 * k, 0 + 6 * k, 0.2]); p.eyes.open = 0.72; return EARS(p, 0.45, 0.6);
  }
  function over(t, seed = 0) {
    const w = sin(t * 3.1 + seed + 0.6), bite = max(0, sin(t * 4.3 + 1.2)), p = make({ pelvis: { x: 2 * w, y: 24, z: -13, roll: 0.05 * w }, chest: { x: 1.5 * w, y: 39 + 1.5 * w, z: 7 }, head: { x: 2.5 * w, y: 52 - 4 * bite, z: 24 + 2 * bite, pitch: 0.42 + 0.16 * bite, yaw: 0.16 * w, roll: 0.22 * w }, tail: { lift: 0.5, side: 0.5 * sin(t * 6), curlSide: 0.7 * sin(t * 6 - 0.8), curlUp: 0.3, ground: 0 }, mouth: { open: 0.6 * bite } });
    legs(p, [11, 22 + 4 * sin(t * 7), 33, 0.45], [-11, 24 - 4 * sin(t * 7), 31, 0.45], [12, 0, -13], [-12, 0, -18]); p.eyes.open = 0.72; return EARS(p, 0.42, 0.55);
  }
  const mirrored = (p) => { const o = {}; for (const k in p) o[k] = Object.assign({}, p[k]); for (const n of ['ear', 'leg']) for (const k in p) if (k.startsWith(n) && k.endsWith('L')) { const r = k.slice(0, -1) + 'R'; o[k] = Object.assign({}, p[r]); o[r] = Object.assign({}, p[k]); } for (const k in o) for (const c of ['x', 'yaw', 'roll', 'side', 'curlSide', 'lookX']) if (c in o[k]) o[k][c] = -o[k][c] || 0; return o; };
  function hindlick(t) { // one leg in the air like a leg of ham
    const lick = sin(t * TAU * 2.3), rest = bump(frac(t / 4.6), 0.93, 0.07), p = make({ pelvis: { x: -2, y: 13, z: -4, roll: 0.18 }, chest: { x: -1, y: 28, z: 3 }, head: { x: 3, y: 41 + 8 * rest + 0.8 * lick, z: 14, yaw: 0.75, pitch: 0.42 - 0.3 * rest + 0.13 * lick, roll: -0.3 }, tail: { lift: 0, side: -1.0, curlSide: -0.9, curlUp: 0.2 } });
    legs(p, [1, 0, 19], [-9, 0, 15], [46, 36, 9, 0], [-15, 0, 7]); p.eyes.open = rest > 0.5 ? 0.9 : 0.05; p.mouth.lick = (0.55 + 0.4 * lick) * (1 - rest); return EARS(p, 0.1, 0.12);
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
  function hiss(t) { // as low as it goes and drawn back, all teeth
    const k = ss(0, 0.18, t), q = sin(t * 38) * 0.3 * k, spit = 0.86 + 0.14 * sin(t * 5.2), p = make({ root: { z: -4 * k }, pelvis: { x: q, y: mix(25, 21, k), z: -13 }, chest: { x: -q, y: mix(27, 15, k), z: 7 }, head: { y: mix(50, 35, k), z: 18, pitch: -0.06 * k, yaw: 0.05 * sin(t * 2.1) }, tail: { lift: 0.25, side: 0.9 * sin(t * 6.5), curlSide: 0.9 * sin(t * 6.5 - 0.8), curlUp: 0.1 }, mouth: { open: 0.95 * k * spit } });
    legs(p, [11, 0, 21], [-11, 0, 19], [13, 0, -10, 0.3], [-13, 0, -11, 0.3]); p.eyes.open = 0.95; return EARS(p, 0.62 * k, 1.12 * k);
  }
  function tilt(t, seed = 0) { // now with this ear, now with that one
    const p = prim(t, seed), s = floor(seed) % 2 ? -1 : 1, u = t % 7.3, a = s * (ss(0.15, 0.4, u) - 2 * ss(2, 2.3, u) + ss(4.1, 4.5, u)); p.head.roll += 0.46 * a; p.head.x -= 3.4 * a; p.head.yaw += 0.12 * a; p.head.pitch -= 0.2 * ss(0.1, 0.4, t); p.head.z += 2; p.eyes.open = max(p.eyes.open, 0) * 1.05; return EARS(p, -0.1, -0.04);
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
  const POSTURES = {}; for (const [n, f] of Object.entries({ prim, splay, loaf, crossed, lounge, curl, dead, long, sploot, limber, hindlick, itch, belly, arch, rake, eat, drink, rear, snatch, under, over, hiss, tilt, knead, sniff, skid })) POSTURES[n] = (t, seed, flip) => (flip ? mirrored(f(t, seed)) : f(t, seed));
  POSTURES.tub = tub;
  g.CatPostures = { POSTURES, SLEEPS: ['curl', 'dead', 'long', 'sploot'], LIMBER, SNATCH, leap, press, creep, mien, slowly, headTo };
})(typeof globalThis !== 'undefined' ? globalThis : window);
