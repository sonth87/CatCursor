'use strict';
/* CatMoves: more of what a cat does when nobody tells it to, and the table of all of it. Poses as in postures.js: functions of seconds, in cat
 * units, (t, seed, flip). They have to look right from every side.
 *
 * CatMoves.cat     name -> one thing it does, see `M` below. The table is all instincts.js knows of a body: from which position something can be
 *                  done, how long it goes on, and what it is good for. The order is made up on the way
 * CatMoves.of(sp)  the same for every other animal, see critter-moves.js */
(function (g) {
  const { sin, cos, abs, min, max, PI, floor, sqrt } = Math, TAU = PI * 2, CP = g.CatPose, Lib = g.CatClips, Shape = g.CatPostures, make = CP.make, POSE = Shape.POSTURES, { headTo } = Shape;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, frac = (x) => x - floor(x);
  const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, hump = (t, a, b, c, d) => ss(a, b, t) * (1 - ss(c, d, t));
  const legs = (p, FL, FR, BL, BR) => { [['legFL', FL], ['legFR', FR], ['legBL', BL], ['legBR', BR]].forEach(([n, [x, y, z, curl]]) => { p[n] = { x, y, z, curl: curl || 0 }; }); return p; };
  const breath = (t, sec = 3.5) => 0.5 - 0.5 * cos(t * TAU / sec), blink = (t, every = 3.9) => { const u = frac(t / every); return u > 0.955 ? 1 - sin((u - 0.955) / 0.045 * PI) : 1; };
  const ears = (p, pitch, splay) => { Object.assign(p.earL, { pitch, splay }); Object.assign(p.earR, { pitch, splay }); return p; };
  const swap = (p) => { const o = {}; for (const k in p) o[k] = Object.assign({}, p[k]); for (const n of ['ear', 'leg']) for (const k in p) if (k.startsWith(n) && k.endsWith('L')) { const r = k.slice(0, -1) + 'R'; o[k] = Object.assign({}, p[r]); o[r] = Object.assign({}, p[k]); } for (const k in o) for (const c of ['x', 'yaw', 'roll', 'side', 'curlSide', 'lookX']) if (c in o[k]) o[k][c] = -o[k][c] || 0; return o; };
  const both = (f) => (t, seed = 0, flip) => (flip ? swap(f(t, seed)) : f(t, seed));
  const doze = (p, t) => { p.eyes.open = 0; p.fx.zzz = ss(1, 2.4, t); p.fx.phase = frac(t / 3.6); return p; };
  const stand = (t) => { const p = Lib.clips.idle.pose(0.02), b = breath(t); p.chest.y += 0.5 * b; p.head.y += 0.6 * b; p.eyes.open = blink(t); p.tail.side = (p.tail.side || 0) + 0.16 * sin(t * 1.1); p.tail.curlSide = (p.tail.curlSide || 0) + 0.3 * sin(t * 1.1 - 0.8); return p; };
  const sitting = (t, seed) => POSE.prim(t, seed);

  // ================================================================ postures it stays in
  function hipsit(t, seed) { // on one hip, both hind legs out to the other side, propped on its forelegs
    const b = breath(t, 3.7), p = make({ pelvis: { x: 4, y: 12.5, z: -7, roll: -0.3 }, chest: { x: 0, y: 31 + 0.8 * b, z: 5 }, head: { x: -1, y: 59 + b, z: 14, yaw: 0.06 * sin(t * 0.5), roll: 0.05 }, tail: { lift: 0, side: -1.0, curlSide: -1.1 + 0.2 * sin(t * 1.2), curlUp: 0.15 } });
    legs(p, [6.5, 0, 21], [-7, 0, 19], [-13, 0, 6], [-22, 1, -4, 0.2]); p.eyes.open = blink(t, 3.6) * 0.92; return p;
  }
  function hunker(t, seed) { // down on all four, ready to be up again: nothing tucked in, nothing stretched out
    const b = breath(t, 3.1), p = make({ pelvis: { y: 15, z: -12 }, chest: { y: 16.5 + b, z: 8 }, head: { y: 39 + b, z: 19, pitch: 0.03 }, tail: { lift: 0, side: 0.9, curlSide: 1.9 + 0.2 * sin(t * 1.3), curlUp: 0.12 } });
    legs(p, [8.5, 0, 17], [-8.5, 0, 16], [13, 0, -7, 0.5], [-13, 0, -8, 0.5]); p.root.squash = 1 + 0.015 * b; p.eyes.open = blink(t, 3.2); return p;
  }
  function sphinx(t, seed) { // the lions in front of old houses
    const b = breath(t, 3.8), p = make({ pelvis: { y: 13, z: -14 }, chest: { y: 16.5 + 0.9 * b, z: 7 }, head: { y: 44 + b, z: 15, pitch: -0.02 }, tail: { lift: 0, side: 0.7, curlSide: 1.4 + 0.25 * sin(t * 0.9), curlUp: 0.3 * max(0, sin(t * 0.9)) ** 4 } });
    legs(p, [6.5, 0, 31, 0.05], [-6.5, 0, 31, 0.05], [13, 0, -5, 0.4], [-13, 0, -5, 0.4]); p.eyes.open = blink(t, 4.2) * 0.9; return p;
  }
  function rug(t, seed) { // flat as a rug, wide awake: the floor is nice and cool
    const b = breath(t, 3.4), p = make({ pelvis: { y: 10 + 0.4 * b, z: -15 }, chest: { y: 11.5 + b, z: 9 }, head: { y: 31 + 0.6 * b, z: 24, pitch: 0.02, roll: 0.06 * sin(t * 0.5 + seed) }, tail: { lift: -0.05, side: 0.35 * sin(t * 1.2), curlSide: 0.7 * sin(t * 1.2 - 0.9), curlUp: 0.06 } });
    legs(p, [14, 0, 26, 0.1], [-14, 0, 24, 0.1], [17, 0, -31 - 2 * max(0, sin(t * 0.8)) ** 5, 0.1], [-17, 0, -33, 0.1]); p.shadow.scale = 1.1; p.eyes.open = blink(t, 3); return p;
  }
  function chinrest(t, seed) { // its chin on its own paws, and the eyes go on by themselves
    const b = breath(t, 3.9), p = make({ pelvis: { y: 12.5, z: -13 }, chest: { y: 12.5 + b, z: 7 }, head: { y: 19.5 + 0.5 * b, z: 26, pitch: 0.02, roll: 0.05 * sin(t * 0.3 + seed) }, tail: { lift: 0, side: 1.3, curlSide: 1.9 + 0.12 * sin(t * 1.1), curlUp: 0.35 * max(0, sin(t * 0.9)) ** 6 } });
    legs(p, [6.5, 0, 30, 0.1], [-6.5, 0, 29, 0.1], [13, 0, -5, 0.5], [-13, 0, -5, 0.5]); const w = 0.5 + 0.5 * sin(t * 0.43 + seed); p.eyes.open = blink(t, 5.1) * mix(0.85, 0.3, ss(0.5, 0.8, w)); return p;
  }
  function draped(t, seed) { // on its side, up on one elbow, one hind leg wherever it likes
    const b = breath(t, 3.8), p = make({ root: { roll: 0.5, pivotY: 12 }, pelvis: { x: 3, y: 15, z: -15, roll: 0.42 }, chest: { x: -1, y: 19 + 0.8 * b, z: 8 }, head: { x: -6, y: 42 + b, z: 18, roll: -0.42, yaw: 0.1 * sin(t * 0.5 + seed) }, tail: { lift: 0.05, side: 0.4, curlSide: 0.5 + 0.4 * sin(t * 1.4), curlUp: 0.3 * max(0, sin(t * 1.4)) ** 3 } });
    legs(p, [4, 6, 29, 0.15], [-12, 5, 24, 0.2], [9, 4, -30, 0.1], [-9, 6, -19, 0.3]); p.eyes.open = blink(t, 3.4) * 0.82; return p;
  }
  function periscope(t, seed) { // up on its hind legs like a meerkat: what is going on over there?
    const k = ss(0, 0.45, t), s = 1.1 * sin(t * 1.3 + seed) * k, p = make({ pelvis: { y: mix(22, 16, k), z: -7 }, chest: { x: 0.8 * s, y: mix(28, 47, k), z: mix(9, -3, k) }, head: { x: s, y: mix(51, 77 + sin(t * 2.1), k), z: mix(20, 5, k), pitch: -0.05 * k, yaw: 0.5 * sin(t * 0.9 + seed) * k }, tail: { lift: 0.02, side: 0.3, curlSide: 0.9 + 0.2 * sin(t * 2), curlUp: 0 } });
    legs(p, [mix(10, 6.5, k), mix(0, 42 + sin(t * 2), k), mix(17, 14, k), 0.85 * k], [mix(-10, -6.5, k), mix(0, 40 - sin(t * 2), k), mix(17, 14, k), 0.85 * k], [13, 0, 3], [-13, 0, 2]); p.eyes.open = max(0.1, blink(t, 4.3)) * 1.05; return ears(p, -0.12 * k, -0.05 * k);
  }

  // ================================================================ asleep, or as good as
  function pillow(t, seed) { // on its face. Nobody knows how it gets any air
    const b = breath(t, 3.9), p = make({ pelvis: { y: 13, z: -13 }, chest: { y: 13 + 1.2 * b, z: 7 }, head: { y: 13.5 + 0.3 * b, z: 21, pitch: 0.95 }, tail: { lift: 0, side: 1.35, curlSide: 2.1, curlUp: 0.05 } });
    legs(p, [10, 0, 20, 0.6], [-10, 0, 20, 0.6], [12, 0, -5, 0.6], [-12, 0, -5, 0.6]); p.root.squash = 1 + 0.03 * b; return doze(ears(p, 0.05, 0.1), t);
  }
  function mask(t, seed) { // curled up, with a paw over its eyes: too bright
    const p = POSE.curl(t, seed); p.legFR = { x: 11, y: 17 + 0.5 * breath(t, 3.6), z: 23, curl: 0.75 }; p.head.roll += 0.12; return p;
  }
  function nod(t, seed) { // it has dropped off sitting up: down goes the head, and up again with a start
    const u = frac(t / 5.4 + seed * 0.13), sink = ss(0.05, 0.72, u) * (1 - ss(0.76, 0.8, u)), p = sitting(t, seed); p.head.y -= 13 * sink; p.head.z += 5 * sink; p.head.pitch += 0.6 * sink; p.head.roll += 0.2 * sink * (floor(seed) % 2 ? 1 : -1); p.chest.y -= 2.5 * sink; p.eyes.open = mix(0.42, 0, ss(0.1, 0.4, sink)) + 0.4 * hump(u, 0.77, 0.8, 0.9, 1); return p;
  }
  function comma(t, seed) { // on its side and curled a little, all four legs together
    const b = breath(t, 3.9), S = 1.3, h = headTo(S, 0.55, 0.3, -0.85), p = make({ root: { roll: S, pivotY: 19 }, pelvis: { x: 3, y: 24, z: -14 }, chest: { x: 0.8 * b, y: 24, z: 12 }, head: { x: 3, y: 31, z: 26, ...h }, tail: { lift: 0.05, side: 0.2, curlUp: -0.2, curlSide: 0.55, ground: 1 } });
    legs(p, [7, 2, 18, 0.7], [-4, 4, 20, 0.7], [7, 0, 0, 0.6], [-4, 2, -2, 0.6]); return doze(ears(p, 0.12, 0.1), t);
  }

  // ================================================================ washing, the parts there are
  function chestlick(t, seed) { // its own bib: the chin goes down on it, and up with the tongue
    const u = t * 2.3, l = 0.5 + 0.5 * sin(u * TAU), on = 1 - hump(frac(t / 4.3), 0.84, 0.88, 0.95, 0.99), p = sitting(t, seed); p.head.pitch = mix(0, 0.78 + 0.14 * l, on); p.head.y -= (12 - 3.4 * l) * on; p.head.z += (2 - 1.5 * l) * on; p.chest.y += 2 * on; p.chest.z += 1.5 * on; p.head.roll = 0.1 * sin(t * 0.8 + seed) * on; p.eyes.open = on > 0.5 ? 0.06 : 0.9; p.mouth.lick = (0.4 + 0.6 * l) * on; return p;
  }
  function flanklick(t, seed) { // round to its side, along the fur
    const l = sin(t * TAU * 2), on = 1 - 0.85 * hump(frac(t / 4.9), 0.86, 0.9, 0.95, 0.99), p = make({ pelvis: { y: 13.5, z: -6 }, chest: { x: -1.5, y: 31, z: 3, roll: -0.1 }, head: { x: 11 * on, y: 45 + 2.5 * l * on, z: mix(13, 3, on), yaw: 1.55 * on, pitch: (0.42 + 0.12 * l) * on, roll: -0.12 * on }, tail: { lift: 0, side: -1.3, curlSide: -1.9, curlUp: 0.15 } });
    legs(p, [3.5, 0, 17], [-7, 0, 16], [14.5, 0, 6], [-14.5, 0, 6]); p.eyes.open = on > 0.6 ? 0.06 : 0.8; p.mouth.lick = on * (0.55 + 0.4 * l); return p;
  }
  function taillick(t, seed) { // it has caught the end of its tail, and holds it down with a paw
    const l = sin(t * TAU * 2.2), p = make({ pelvis: { y: 13, z: -6 }, chest: { x: 1, y: 25, z: 5 }, head: { x: 9, y: 31 + 1.8 * l, z: 18, yaw: 0.75, pitch: 0.62 + 0.1 * l, roll: 0.1 }, tail: { lift: 0, side: 1.5, curlSide: 2.5 + 0.1 * sin(t * 1.7), curlUp: 0.35 } });
    legs(p, [14, 3 + abs(l), 21, 0.3], [-5, 0, 17], [15, 0, 5], [-14, 0, 6]); p.eyes.open = 0.12; p.mouth.lick = 0.55 + 0.4 * l; return p;
  }
  function clawclean(t, seed) { // toes spread, a tug at one claw after the other
    const tug = hump(frac(t / 0.9), 0.3, 0.55, 0.62, 0.8), p = sitting(t, seed); p.legFL = { x: 5 + 1.5 * tug, y: 41 - 2 * tug, z: 29 + 2.5 * tug, curl: 0.62 }; p.head.y -= 7 - 1.5 * tug; p.head.z += 5 - 2 * tug; p.head.pitch = 0.34; p.head.yaw = 0.16; p.head.roll = 0.22 + 0.12 * tug; p.eyes.open = 0.25; p.mouth.open = 0.32 - 0.2 * tug; return p;
  }
  function backlick(t, seed) { // over its shoulder, lying down
    const l = sin(t * TAU * 2.1), p = POSE.loaf(t, seed); p.eyes.open = 0.08; p.head.x = 9; p.head.y = 31 + 1.6 * l; p.head.z = 7; p.head.yaw = 1.7; p.head.pitch = 0.4 + 0.1 * l; p.head.roll = -0.1; p.mouth.lick = 0.55 + 0.4 * l; return p;
  }
  // how a tongue goes along the fur: l, up and down; on: it is at it, and not just looking up for a moment
  const licks = (t, rate, every) => ({ l: sin(t * TAU * rate), on: 1 - hump(frac(t / every), 0.86, 0.89, 0.95, 0.99) });
  const tongue = (p, l, on) => { p.eyes.open = on > 0.5 ? 0.06 : 0.9; p.mouth.lick = (0.55 + 0.45 * l) * on; return ears(p, 0.1 * on, 0.1 * on); };
  function pawlick(t, seed) { // one forepaw up before its mouth, and lick after lick along it, now the back of it and now between the toes
    const { l, on } = licks(t, 2.4, 4.7), turned = sin(t * 0.9 + seed), p = sitting(t, seed);
    p.legFR = { x: -13 + 2 * turned, y: mix(38, 43 + 1.5 * l, on), z: 34, curl: 0.1 + 0.2 * turned }; p.head.x = 2 * on; p.head.y -= (4 - 2 * l) * on; p.head.yaw = (0.12 + 0.08 * turned) * on; p.head.pitch = (0.14 + 0.13 * l) * on; p.head.roll = (0.16 + 0.1 * turned) * on; return tongue(p, l, on);
  }
  function footlick(t, seed) { // lying like a sphinx, one foreleg held up a little, its nose down on it, all along to the toes
    const { l, on } = licks(t, 2.3, 5.3), far = 0.5 + 0.5 * sin(t * 0.8 + seed), p = sphinx(t, seed); p.head.x = 3 * on; p.head.y = mix(p.head.y, 33 + 1.8 * l, on); p.head.z = mix(p.head.z, 20 + 3 * far, on); p.head.pitch = (0.3 + 0.13 * l) * on; p.head.yaw = 0.25 * on; p.head.roll = -0.1 * on; p.legFL = { x: 12, y: 9 * on, z: 42, curl: 0.05 }; return tongue(p, l, on);
  }
  function legout(t, seed) { // on its behind, one hind leg stretched out straight before it, and down along it goes the tongue
    const { l, on } = licks(t, 2.2, 5.1), far = 0.5 + 0.5 * sin(t * 0.7 + seed), k = ss(0, 0.4, t), p = make({ pelvis: { x: 3, y: 13, z: -11, roll: -0.08 }, chest: { x: 3, y: 30, z: -4 }, head: { x: mix(0, 2 - 4 * far, on), y: mix(54, 40 + 1.8 * l, on), z: mix(10, 4 + 4 * far, on), yaw: -0.05 * on, pitch: (0.3 + 0.13 * l) * on, roll: 0.14 * on }, tail: { lift: 0, side: 1.2, curlSide: 1.3 + 0.15 * sin(t * 1.3), curlUp: 0.15 } });
    legs(p, [12, 0, 13], [1, 0, 16], [16, 0, 2], [mix(-14, -33, k), 5 * k, mix(6, 36, k), 0]); return tongue(p, l, on);
  }
  function legup(t, seed) { // leaning back on its tail, one hind leg up in the air like a cellist, its face behind it
    const { l, on } = licks(t, 2.2, 5.6), k = ss(0, 0.45, t), sway = sin(t * 1.3 + seed), p = make({ pelvis: { x: 3, y: 13, z: -3, roll: -0.25 * k }, chest: { x: 8, y: 30, z: -6 }, head: { x: mix(5, 9, on), y: mix(54, 41 + 1.8 * l, on), z: mix(4, 2, on), yaw: -0.1 * on, pitch: (0.24 + 0.13 * l) * on, roll: 0.2 * on }, tail: { lift: 0, side: 0.9, curlSide: 1.2, curlUp: 0.2 + 0.1 * sway } });
    legs(p, [17, 0, 11], [3, 0, 17], [20, 1, 12, 0.2], [mix(-15, -44 + sway, k), 52 * k, mix(6, 17, k), 0]); return tongue(p, l, on);
  }
  function bellylick(t, seed) { // sat down like a bear, leaning back, all four legs out of the way, and its nose in its belly
    const { l, on } = licks(t, 2.1, 5.9), k = ss(0, 0.45, t), low = 0.5 + 0.5 * sin(t * 0.6 + seed), q = 1.2 * sin(t * 1.9), p = make({ pelvis: { y: 13, z: -2 }, chest: { y: 33, z: -9 }, head: { x: 2 * sin(t * 0.9), y: mix(60, 46 - 3 * low + 2 * l, on), z: mix(2, 7 + 2 * low, on), pitch: (0.42 + 0.14 * l) * on, roll: 0.09 * sin(t * 0.9) }, tail: { lift: 0, side: 0.5, curlSide: 1.3 + 0.2 * sin(t * 1.1), curlUp: 0.1 } });
    legs(p, [mix(8, 31, k), 24 * k + q, mix(17, 11, k), 0.3], [mix(-8, -31, k), 23 * k - q, mix(17, 11, k), 0.3], [mix(14, 32, k), 17 * k + q, mix(7, 40, k), 0], [mix(-14, -32, k), 16 * k - q, mix(7, 40, k), 0]); return tongue(p, l, on);
  }
  function toelick(t, seed) { // sitting, a hind leg lifted straight out before its mouth, and the toes of it one after the other
    const { l, on } = licks(t, 2.3, 5.4), k = ss(0, 0.45, t), q = sin(t * 1.1 + seed), p = make({ pelvis: { x: 4, y: 13, z: -9, roll: -0.16 * k }, chest: { x: 4, y: 31, z: -2 }, head: { x: mix(0, -3, on), y: mix(54, 46 + 1.8 * l, on), z: mix(11, 13, on), yaw: -0.1 * on, pitch: (0.16 + 0.13 * l) * on, roll: 0.12 * on }, tail: { lift: 0, side: 1.1, curlSide: 1.2, curlUp: 0.15 + 0.1 * q } });
    legs(p, [13, 0, 13], [4, 0, 16], [17, 0, 2], [mix(-14, -30 + q, k), 31 * k, mix(6, 40, k), 0]); return tongue(p, l, on);
  }
  function shoulderlick(t, seed) { // on its side, up on one elbow, and round to its own shoulder
    const { l, on } = licks(t, 2.2, 5.2), p = draped(t, seed); p.head.x = mix(p.head.x, 2, on); p.head.y = mix(p.head.y, 35 + 1.8 * l, on); p.head.z = mix(p.head.z, 14, on); p.head.yaw = 0.55 * on; p.head.pitch = (0.38 + 0.14 * l) * on; p.head.roll = mix(p.head.roll, -0.1, on); p.legFR = { x: -14, y: 3, z: 36, curl: 0.05 }; return tongue(p, l, on);
  }
  function shakehead(t) { // something in its ear
    const e = hump(t, 0.05, 0.16, 0.62, 0.86), f = t * TAU * 6.4, p = stand(t); p.head.roll += 0.52 * e * sin(f); p.head.x += 1.6 * e * sin(f); p.head.y -= 2 * e; p.chest.roll = 0.09 * e * sin(f - 0.7); for (const [n, s] of [['earL', 1], ['earR', -1]]) { p[n].splay = (p[n].splay || 0) + e * (0.35 + 0.4 * sin(f + s)); } if (e > 0.4) p.eyes.open = 0.05; return p;
  }
  function shiver(t) { // all of it, from the nose to the tip of the tail
    const e = hump(t, 0, 0.14, 0.8, 1.15), f = t * TAU * 6, p = stand(t); p.head.roll += 0.36 * e * sin(f); p.chest.roll = 0.22 * e * sin(f - 0.9); p.pelvis.roll = 0.24 * e * sin(f - 1.9); p.pelvis.x = 1.8 * e * sin(f - 1.9); p.tail.side += 0.5 * e * sin(f - 2.8); if (e > 0.4) p.eyes.open = 0.05; return p;
  }

  // ================================================================ stretching
  function hoop(t) { // up on its toes, the back as round as it goes, eyes shut: ahh
    const k = hump(t, 0.1, 0.9, 1.9, 2.6), p = stand(t); p.pelvis.y += 7 * k; p.pelvis.z += 3.5 * k; p.chest.y += 6.5 * k; p.chest.z -= 5 * k; p.head.y -= 13 * k; p.head.z -= 2 * k; p.head.pitch += 0.5 * k; for (const [l, z] of [['legFL', -8], ['legFR', -8], ['legBL', 7], ['legBR', 7]]) p[l].z += z * k; p.root.squash = 1 + 0.07 * k; p.tail.lift = mix(p.tail.lift, 1.35, k); p.tail.curlUp = mix(p.tail.curlUp || 0, 0.7, k); if (k > 0.4) p.eyes.open = 0.05; return ears(p, 0.2 * k, 0.12 * k);
  }
  function reachout(t, seed) { // lying down: both forepaws out as far as they go, toes apart, and it trembles
    const k = hump(t, 0.1, 0.8, 1.7, 2.4), q = 0.5 * k * sin(t * 45), p = sphinx(t, seed); for (const [n, s] of [['legFL', 1], ['legFR', -1]]) { p[n].z = 31 + 15 * k + q * s; p[n].x += 1.5 * s * k; } p.chest.y -= 3 * k; p.chest.z += 6 * k; p.head.y -= 7 * k; p.head.z += 10 * k; p.head.pitch = -0.2 * k; p.mouth.open = 0.55 * k * k; if (k > 0.45) p.eyes.open = 0.04; return ears(p, 0.3 * k, 0.2 * k);
  }
  function sidestretch(t, seed) { // on its side: as long as two cats
    const k = hump(t, 0.1, 0.9, 1.9, 2.7), q = 0.6 * k * sin(t * 44), p = POSE.lounge(t, seed); p.legFL.z += 12 * k + q; p.legFR.z += 11 * k - q; p.legFL.y += 5 * k; p.legBL.z -= 11 * k + q; p.legBR.z -= 9 * k - q; p.chest.z += 3 * k; p.pelvis.z -= 3 * k; p.head.z += 4 * k; if (k > 0.4) { p.eyes.open = 0.04; } p.mouth.open = 0.35 * k * k; return p;
  }

  // ================================================================ nose, ears and whiskers
  function airsniff(t, seed) { // chin up: what is the wind bringing?
    const k = hump(t, 0, 0.35, 2.6, 3.1), q = sin(t * 27) * 0.4 * k * (sin(t * 3.1) > -0.4 ? 1 : 0), p = stand(t); p.head.pitch -= 0.36 * k; p.head.y += 4 * k + q; p.head.z += 3 * k; p.head.yaw += 0.35 * k * sin(t * 1.4 + seed); p.eyes.open = mix(p.eyes.open, 0.5, k); return p;
  }
  function flehmen(t) { // what a smell: mouth open, and it stares at nothing
    const k = hump(t, 0.1, 0.45, 2.3, 2.8), p = stand(t); p.head.pitch -= 0.14 * k; p.head.y += 2 * k; p.head.z += 4 * k; p.mouth.open = 0.42 * k; p.eyes.open = mix(p.eyes.open, 0.45, k); return ears(p, 0.12 * k, 0.24 * k);
  }
  function listen(t, seed) { // it stops dead, one ear this way, the other one that way
    const p = stand(1), a = sin(floor(t / 0.9) * 2.4 + seed), b = sin(floor(t / 1.3) * 1.7 + seed + 2), u = ss(0, 0.12, frac(t / 0.9)), v = ss(0, 0.12, frac(t / 1.3)); p.head.y += 4; p.chest.y += 1.5; Object.assign(p.earL, { pitch: -0.12 + 0.35 * a * u, splay: 0.32 * a * u }); Object.assign(p.earR, { pitch: -0.12 + 0.35 * b * v, splay: 0.32 * b * v }); p.eyes.open = 1.06; p.tail.lift += 0.2; return p;
  }
  function stare(t, seed) { // there is nothing there. It is quite sure that there is
    const p = sitting(t, seed); p.head.pitch = -0.2; p.head.yaw = 0.35 * (floor(seed) % 2 ? 1 : -1); p.head.y += 2; p.eyes.open = frac(t / 7) > 0.98 ? 0.1 : 1.12; return ears(p, -0.14, -0.05);
  }
  function chatter(t, seed) { // teeth going like a sewing machine: it can see one, and cannot get at it
    const k = ss(0, 0.2, t), on = sin(t * 2.3 + seed) > -0.45 ? 1 : 0, j = abs(sin(t * 37)) * on, p = sitting(t, seed); p.head.y += 3 * k; p.head.z += 4 * k; p.head.pitch = -0.18 * k; p.mouth.open = 0.34 * j * k; p.head.y += 0.35 * j; p.eyes.open = 1.12; p.tail.curlSide += 0.6 * sin(t * 8) * k; return ears(p, -0.12, -0.05);
  }
  function yawn(t, seed) {
    const k = hump(t, 0.05, 0.75, 1.15, 1.75), p = sitting(t, seed); p.head.pitch -= 0.4 * k; p.head.y += 2.5 * k; p.mouth.open = 0.95 * k; p.eyes.open = mix(p.eyes.open, 0, ss(0.2, 0.5, k)); return ears(p, 0.42 * k, 0.3 * k);
  }
  const over = (f, o) => (t, seed) => { const p = f(t, seed), k = hump(t, 0.05, 0.75, 1.15, 1.75); return o(p, k, t); };
  const yawnlow = over((t, s) => sphinx(t, s), (p, k) => { p.head.pitch -= 0.36 * k; p.head.y += 2 * k; p.mouth.open = 0.95 * k; p.eyes.open = mix(p.eyes.open, 0, ss(0.2, 0.5, k)); return ears(p, 0.42 * k, 0.3 * k); });
  function sneeze(t) { // it comes, it comes ...
    const up = hump(t, 0.1, 0.6, 0.72, 0.8), go = hump(t, 0.72, 0.8, 0.86, 1.15), p = stand(t); p.head.pitch += -0.34 * up + 0.62 * go; p.head.y += 3 * up - 9 * go; p.head.z += -2 * up + 6 * go; p.chest.y -= 3 * go; p.mouth.open = 0.3 * up + 0.5 * go; p.eyes.open = up > 0.4 || go > 0.1 ? 0.05 : p.eyes.open; return ears(p, 0.3 * go, 0.2 * go);
  }

  // ================================================================ paws
  function dab(t, seed) { // pats at something on the floor, and looks what it does
    const u = frac(t / 1.15), hit = hump(u, 0.1, 0.3, 0.34, 0.5) + 0.7 * hump(u, 0.5, 0.6, 0.63, 0.74), p = make({ pelvis: { y: 14, z: -8 }, chest: { y: 27, z: 7 }, head: { x: 2, y: 47, z: 21, pitch: 0.42, yaw: 0.1, roll: 0.12 * sin(t * 1.1 + seed) }, tail: { lift: 0, side: 0.9, curlSide: 1.3 + 0.5 * sin(t * 4.1), curlUp: 0.2 } });
    legs(p, [7 + 2 * hit, 17 * (1 - hit) + 1, 27 + 10 * hit, 0.35 * (1 - hit)], [-7.5, 0, 17], [14, 0, 4], [-14, 0, 4]); p.eyes.open = 1.05; return ears(p, -0.1, -0.02);
  }
  function beckon(t, seed) { // one paw up like the lucky cats in shop windows
    const w = sin(t * 5.4) * hump(frac(t / 3.6), 0.12, 0.2, 0.7, 0.8), p = sitting(t, seed); p.legFL = { x: 17, y: 50 + 4 * w, z: 17 + 3 * w, curl: 0.62 + 0.3 * w }; p.head.roll += 0.12; p.head.y += 1; p.eyes.open = max(p.eyes.open, 0.05) * 1.02; return p;
  }
  function bury(t, seed) { // scrapes over it with one paw, though there is nothing to scrape: that is dealt with
    const u = frac(t * 1.35), pull = ss(0, 0.5, u), lift = sin(PI * clamp((u - 0.5) / 0.5, 0, 1)), s = floor(t * 1.35 / 3) % 2 ? -1 : 1, p = make({ pelvis: { y: 26, z: -14 }, chest: { x: -s, y: 22, z: 12 }, head: { x: 2 * s, y: 37, z: 27, pitch: 0.55, yaw: 0.16 * s }, tail: { lift: 0.4, side: 0.2, curlSide: 0.5 * sin(t * 2), curlUp: 0.3 } }), A = [s * mix(17, 3, pull), 9 * lift, mix(35, 24, pull) + 2 * lift, 0.25 + 0.3 * lift], B = [-s * 10, 0, 17];
    legs(p, s > 0 ? A : B, s > 0 ? B : A, [10, 0, -16], [-10, 0, -16]); p.eyes.open = 0.8; return ears(p, 0.1, 0.05);
  }
  function cheekrub(t, seed) { // its cheek along the floor, all the way to the shoulder
    const w = sin(t * 2.4 + seed), p = make({ pelvis: { y: 27, z: -13 }, chest: { x: 3 * w, y: 15.5, z: 12, roll: -0.22 * w }, head: { x: 7 * w, y: 18, z: 29, roll: -0.95 * w, yaw: 0.25 * w, pitch: 0.12 }, tail: { lift: 1.2, curlUp: 0.5, side: 0.2 * w, curlSide: 0.4 * sin(t * 2.4 - 0.8), ground: 0 } });
    legs(p, [13, 0, 22, 0.3], [-13, 0, 22, 0.3], [10, 0, -16], [-10, 0, -16]); p.eyes.open = 0.05; p.eyes.happy = ss(0.5, 0.9, abs(w)); return ears(p, 0.15, 0.1);
  }
  function scuff(t, seed) { // up on its toes, treading with its hind legs, tail quivering: this is mine
    const q = sin(t * 47) * 0.11, s = sin(t * 9), p = stand(t); p.tail.lift = 1.5; p.tail.curlUp = 0.12; p.tail.side = q; p.tail.curlSide = q * 2.4; p.tail.ground = 0; p.legBL.y = max(0, s) * 4; p.legBR.y = max(0, -s) * 4; p.pelvis.y += 1.5; p.pelvis.roll = 0.05 * s; p.eyes.open = 0.55; return p;
  }

  // ================================================================ fun
  function tailchase(t, seed) { // round and round after it. root.yaw: whole turns, so that it ends the way it faced
    const n = 2 + floor(seed) % 2, T = 0.78 * n, go = hump(t, 0, 0.15, T - 0.1, T + 0.1), u = clamp(t / T, 0, 1), p = CP.lerp(stand(t), Lib.clips.run.pose(frac(t * 2.7)), 0.75 * go); p.root.yaw = (p.root.yaw || 0) + TAU * n * (u - 0.09 * sin(u * TAU)); p.head.yaw = 1.0 * go; p.head.x += 10 * go; p.head.z -= 7 * go; p.pelvis.x += 6 * go; p.chest.roll = -0.12 * go; p.tail.side = 1.15 * go; p.tail.curlSide = 1.1 * go; p.tail.lift = mix(p.tail.lift, 0.2, go); p.eyes.open = 1.08; if (go > 0.3) p.mouth.open = 0.25 * max(0, sin(t * 7)); return p;
  }
  function sidle(t, seed) { // sideways like a crab, on stiff legs, the back a hoop: at whom? Nobody
    const n = 5, T = 0.36, i = min(n, t / T), f = frac(i), on = t < n * T ? 1 : 0, s = floor(seed) % 2 ? 1 : -1, p = POSE.arch(0.6 + 0.02 * sin(t)); p.mouth.open = 0; p.root.x = 13 * s * sin(PI * clamp(i / n, 0, 1)) * 1.6; p.root.y = on * 13 * 4 * f * (1 - f); p.root.roll = -0.08 * s * sin(TAU * f) * on; p.shadow = Object.assign({}, p.shadow, { scale: 0.95 }); return p;
  }
  function boing(t, seed) { // straight up off all four, for no reason at all
    const f = clamp((t - 0.16) / 0.46, 0, 1), h = 31 * 4 * f * (1 - f), c = hump(t, 0, 0.12, 0.15, 0.2) + hump(t, 0.6, 0.66, 0.7, 1), p = stand(t); p.root.y = h; const a = f > 0 && f < 1 ? sin(PI * f) : 0; p.pelvis.y += 3 * a - 8 * c; p.chest.y += 4 * a - 9 * c; p.head.y += 3 * a - 9 * c; for (const [l, x, z] of [['legFL', 6, 5], ['legFR', -6, 5], ['legBL', 6, -5], ['legBR', -6, -5]]) { p[l].x += x * a; p[l].z += z * a; p[l].y += 7 * a; } p.tail.lift = mix(p.tail.lift, 1.45, max(a, c * 0.7)); p.root.yaw = (p.root.yaw || 0) + 0.35 * sin(PI * clamp(t / 1, 0, 1)) * (floor(seed) % 2 ? 1 : -1); p.shadow = Object.assign({}, p.shadow, { alpha: 1 - 0.4 * h / 31, scale: 1 - 0.2 * h / 31 }); p.eyes.open = 1.14; return ears(p, 0.25 * a, 0.1);
  }
  function bunnykick(t, seed) { // on its side, hugging nothing at all, and kicking it to pieces
    const on = ss(-0.3, 0.1, sin(t * 2.1 + seed)), k = sin(t * 27) * on, S = 1.35, h = headTo(S, 0.3, 0.5, -0.3), p = make({ root: { roll: S + 0.08 * sin(t * 3), pivotY: 20 }, pelvis: { x: 0, y: 25, z: -12 }, chest: { x: 2, y: 25, z: 12 }, head: { x: 10, y: 27, z: 24, ...h }, tail: { lift: 0.1, side: 0.5 * sin(t * 5), curlSide: 0.8 * sin(t * 5 - 0.8), curlUp: 0, ground: 1 }, mouth: { open: 0.4 * max(0, sin(t * 3.7)) } });
    legs(p, [6, -4, 28, 0.6], [-5, -2, 29, 0.6], [6, -5 - 4 * k, 8 + 8 * k, 0.3], [-5, -4 + 4 * k, 8 - 8 * k, 0.3]); p.eyes.open = 0.9; return ears(p, 0.4, 0.3);
  }
  function topsy(t, seed) { // on its back, looking at the world the wrong way up
    const b = breath(t, 3.6), w = 0.16 * sin(t * 0.9 + seed), p = make({ root: { roll: PI - 0.1 + w, pivotY: 24 }, pelvis: { y: 26, z: -14 }, chest: { y: 25 - 0.7 * b, z: 12 }, head: { x: 2 * sin(t * 0.7), y: 31, z: 30, yaw: 0.35 * sin(t * 0.6 + seed), pitch: 0.72, roll: 0.1 * sin(t * 0.5) }, tail: { lift: 0.06, side: 0.4 * sin(t * 1.3), curlSide: 0.8 * sin(t * 1.3 - 0.9), curlUp: 0.1, ground: 1 } }), dabs = 5 * max(0, sin(t * 2.7)) ** 3;
    legs(p, [10, 1 - dabs, 24, 0.75], [-10, 3, 22, 0.8], [15, 6, -20, 0.35], [-15, 5, -22, 0.35]); p.eyes.open = blink(t, 3) * 1.04; return ears(p, 0.05, 0.15);
  }
  function wriggle(t, seed) { // scratches its back on the floor
    const w = sin(t * 6.2), p = POSE.belly(t * 0.4, seed); p.root.roll = PI + 0.12 * sin(t * 1.3); p.pelvis.x = -5 * w; p.chest.x = 5 * w; p.head.x = 6 * w; p.eyes.open = 0.1; p.eyes.happy = 1; return p;
  }
  function flop(t, seed) { // falls over on its side as if somebody had pulled the plug
    const k = ss(0.18, 0.5, t), sq = hump(t, 0.44, 0.52, 0.54, 0.8), a = CP.lerp(stand(t), hunker(t, seed), ss(0, 0.22, t)), p = CP.lerp(a, POSE.lounge(t, seed), k); p.root.squash = (p.root.squash || 1) * (1 - 0.1 * sq); return p;
  }

  const POSES = {}; for (const [n, f] of Object.entries({ hipsit, hunker, sphinx, rug, chinrest, draped, periscope, pillow, mask, nod, comma, chestlick, flanklick, taillick, clawclean, backlick, pawlick, footlick, legout, legup, bellylick, toelick, shoulderlick, shakehead, shiver, hoop, reachout, sidestretch, airsniff, flehmen, listen, stare, chatter, yawn, yawnlow, sneeze, dab, beckon, bury, cheekrub, scuff, tailchase, sidle, boing, bunnykick, topsy, wriggle, flop })) POSES[n] = both(f);
  POSES.stand = (t) => stand(t); Object.assign(POSES, { prim: POSE.prim, splay: POSE.splay, loaf: POSE.loaf, crossed: POSE.crossed, lounge: POSE.lounge, curl: POSE.curl, dead: POSE.dead, long: POSE.long, sploot: POSE.sploot, limber: POSE.limber, hindlick: POSE.hindlick, itch: POSE.itch, belly: POSE.belly, rake: POSE.rake, knead: POSE.knead, sniff: POSE.sniff, tilt: POSE.tilt });

  /* M: one thing to do.
   *   at     the position it is done from: stand, sit, low (on its belly), side, back. to: where it ends, if somewhere else
   *   sec    how long, from .. to. A posture it stays in (`stay`) can last a good deal longer now and then
   *   kin    what it belongs to: sit, wash, loll, stretch, feel (nose, ears, eyes), paw, fun, claw. The tempers weigh these, see TEMPERS in roam.js
   *   w      how often, compared to the others. need: what it is good for, see NEEDS in instincts.js
   *   mood   lively: rather when it is wide awake, drowsy: rather when it is not
   *   sleep  only asleep. still: its head is busy, it does not look round meanwhile */
  const M = (at, sec, kin, w, o) => Object.assign({ at, sec, kin, w }, o), stay = 1, still = 1, lively = 'lively', drowsy = 'drowsy';
  const cat = {
    // where it stays for a while
    prim: M('sit', [4, 13], 'sit', 2, { stay }), splay: M('sit', [4, 14], 'sit', 1.1, { stay }), hipsit: M('sit', [4, 13], 'sit', 1.2, { stay }), loaf: M('low', [6, 22], 'sit', 2.2, { stay, mood: drowsy }), crossed: M('low', [5, 18], 'sit', 1.2, { stay }),
    hunker: M('low', [2.5, 9], 'sit', 0.9, { stay }), sphinx: M('low', [5, 18], 'sit', 1.3, { stay }), chinrest: M('low', [5, 18], 'sit', 1, { stay, mood: drowsy, still }), rug: M('low', [4, 14], 'loll', 0.7, { stay }), lounge: M('side', [5, 18], 'loll', 1.2, { stay, still }), draped: M('side', [5, 16], 'loll', 1, { stay }), topsy: M('back', [3, 9], 'loll', 0.8, { stay, still }),
    periscope: M('sit', [1.6, 4], 'feel', 0.45, { still, mood: lively }), nod: M('sit', [6, 15], 'sit', 0.35, { mood: drowsy, still }),
    // asleep
    curl: M('low', [14, 44], 'sleep', 3, { sleep: 1, stay }), mask: M('low', [12, 36], 'sleep', 0.8, { sleep: 1, stay }), pillow: M('low', [10, 26], 'sleep', 0.7, { sleep: 1, stay }), sploot: M('low', [10, 30], 'sleep', 0.9, { sleep: 1, stay }), comma: M('side', [12, 40], 'sleep', 1.2, { sleep: 1, stay }), long: M('side', [12, 36], 'sleep', 1, { sleep: 1, stay }), dead: M('back', [10, 30], 'sleep', 0.8, { sleep: 1, stay }),
    // washing: never the whole programme, and never in the same order
    wash: M('sit', [3, 9], 'wash', 2.4, { f: 'wash', need: 'wash', still }), hindlick: M('sit', [3.5, 8], 'wash', 1.4, { need: 'wash', still }), chestlick: M('sit', [2.4, 6], 'wash', 1.6, { need: 'wash', still }), flanklick: M('sit', [2.6, 7], 'wash', 1.5, { need: 'wash', still }), taillick: M('sit', [3, 6.5], 'wash', 0.9, { need: 'wash', still }), clawclean: M('sit', [2.7, 6], 'wash', 0.9, { need: 'wash', still }), backlick: M('low', [2.4, 6], 'wash', 1.1, { need: 'wash', still }),
    pawlick: M('sit', [2.6, 7], 'wash', 2.2, { need: 'wash', still }), footlick: M('low', [2.8, 8], 'wash', 1.7, { need: 'wash', still }), legout: M('sit', [3.5, 9], 'wash', 1.5, { need: 'wash', still }), legup: M('sit', [3.5, 9], 'wash', 1.5, { need: 'wash', still }), bellylick: M('sit', [3.5, 9], 'wash', 1.4, { need: 'wash', still }), toelick: M('sit', [3, 7], 'wash', 1.4, { need: 'wash', still }), shoulderlick: M('side', [3, 8], 'wash', 1.6, { need: 'wash', still }),
    itch: M('sit', [1.8, 4.6], 'wash', 0.7, { need: 'wash', still }), shakehead: M('stand', [0.95], 'wash', 0.5, { still }), shiver: M('stand', [1.25], 'wash', 0.4, { still }),
    // stretching
    limber: M('stand', [6.1], 'stretch', 1.2, { need: 'stretch', still }), hoop: M('stand', [2.7], 'stretch', 1.1, { need: 'stretch', still }), reachout: M('low', [2.5], 'stretch', 1, { need: 'stretch', still }), sidestretch: M('side', [2.8], 'stretch', 1, { need: 'stretch', still }), rake: M('stand', [2.4, 5], 'claw', 0.7, { need: 'claw', still }),
    // nose, ears, eyes
    airsniff: M('stand', [3.1], 'feel', 0.9, { still }), sniff: M('stand', [1.6, 4], 'feel', 1.1, { still }), flehmen: M('stand', [2.8], 'feel', 0.25, { still }), listen: M('stand', [1.4, 3.6], 'feel', 0.9, { still }), stare: M('sit', [3, 9], 'feel', 0.6, { still }), chatter: M('sit', [2.4, 5], 'feel', 0.25, { still, mood: lively, sees: 'fly' }), tilt: M('sit', [4.4, 7], 'feel', 0.6, { still }),
    yawn: M('sit', [1.9], 'feel', 0.7, { still, mood: drowsy }), yawnlow: M('low', [1.9], 'feel', 0.7, { still, mood: drowsy }), sneeze: M('stand', [1.25], 'feel', 0.16, { still }),
    // paws
    dab: M('sit', [2.3, 4.6], 'paw', 0.6, { still, mood: lively }), beckon: M('sit', [2, 4.4], 'paw', 0.3), bury: M('stand', [2.2, 4.4], 'paw', 0.25, { still }), cheekrub: M('stand', [2.4, 4.6], 'paw', 0.5, { still }), scuff: M('stand', [1.6, 3], 'paw', 0.35, { still }), knead: M('low', [4, 10], 'knead', 0.8, { still, purr: 0.6 }),
    // for the fun of it
    tailchase: M('stand', [1.75, 2.5], 'fun', 0.45, { still, mood: lively, len: (n) => 0.78 * (2 + n % 2) + 0.15 }), sidle: M('stand', [1.95], 'fun', 0.35, { still, mood: lively, puff: 1 }), boing: M('stand', [1.05], 'fun', 0.4, { still, mood: lively }), bunnykick: M('side', [2.2, 5], 'fun', 0.7, { still, mood: lively }), belly: M('back', [3.5, 8], 'loll', 1, { still }), wriggle: M('back', [2.2, 5], 'loll', 0.8, { still }),
    flop: M('stand', [1], 'loll', 0.6, { to: 'side', still }),
  };
  for (const n in cat) cat[n].name = n;

  g.CatMoves = { cat, POSES, stand, tools: { clamp, mix, frac, ss, hump, legs, breath, blink, ears, swap, both, doze } };
})(typeof globalThis !== 'undefined' ? globalThis : window);
