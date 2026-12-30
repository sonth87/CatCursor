'use strict';
/* CompanionMind: how dogs and the crab move and behave. Same calls as CatController, so the overlay can swap one for the other:
 *   const m = CompanionMind.create({ species, x, y, scale, reducedMotion })
 *   m.pointerMove m.press m.scroll m.grab m.drop m.trigger m.setScale m.update(dt, ms) -> { pose, x, y, scale, state }
 *   CompanionMind.clips(species)[act] -> { duration, loop, next, pose(phase) } for the studio stage and pictures
 *
 * Dogs and the crab live here; habits.js adds the rest of the zodiac through CompanionMind.add(species, clips factory, own mind).
 *
 * The act names are shared with the cat, but every animal answers in its own way:
 *              dog                                       crab
 *   walk/run   trots and gallops, tongue out             scuttles SIDEWAYS, never turning its back to run
 *   sit        sits panting, tilts its head              folds its claws and squats
 *   lieDown    stretches out, chin on the floor          digs itself into the sand
 *   sleep      sploots, paws twitching in a dream        buried, eye stalks drawn in
 *   paw*       gives a paw / pounces                     snips with a claw / claps both
 *   roll       digs a hole while you scroll              side-steps on the spot
 *   purr360    belly up for a rub                        claw-waving dance
 *   spinFall   chases its tail until it topples          lands on its back, legs in the air
 *   stretch    carries the thing in its mouth            hangs on by one claw
 *   meow       barks (huskies howl)                      raises both claws and clacks
 */
(function (g) {
  const { sin, cos, abs, min, max, PI, hypot, atan2, sign, floor, exp, pow, tanh } = Math;
  const TAU = PI * 2, CP = g.CatPose, Lib = g.CatClips, Kit = g.CritterKit, SE = sin(g.CatRig.ELEVATION);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, wrap = CP.wrap, frac = (x) => x - floor(x);
  const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const hump = (t, a, b, c, d) => ss(a, b, t) * (1 - ss(c, d, t));      // up between a and b, down between c and d
  const blink = (t, every = 3.7) => { const u = (t % every) / every; return u > 0.955 ? 1 - sin((u - 0.955) / 0.045 * PI) : 1; };
  const setLeg = (p, n, x, y, z, curl) => { const l = p[n]; l.x = x; l.y = y; l.z = z; l.curl = curl || 0; };

  // ================================================================ DOG
  function dogClips(species) {
    const B = Kit.SPECIES[species], up = B.tailUp, curl = B.tailCurl || 0.35, k = mix(1, B.h, 0.75), low = B.h < 0.8, prance = species === 'poodle' ? 1.35 : 1;
    const N = B.snout.l, snoutZ = 21 + N * 0.62;
    // tail: amp of the wag, hz, how high it is carried (0 tucked .. 1 breed's own .. more = excited)
    const wag = (p, t, amp, hz, carry = 1) => { const w = sin(t * TAU * hz); Object.assign(p.tail, { lift: up * carry, curlUp: curl * min(1, carry), side: w * amp, curlSide: sin(t * TAU * hz - 0.8) * amp * 0.8, wave: 0, ground: 1 }); p.pelvis.x = -w * amp * 2.6; };
    const loose = (p) => { p.tail.curlUp = curl > 1 ? 0 : 0.12; if (curl > 1) { p.tail.lift = 0.06; p.tail.curlSide += 3.1; p.tail.side -= 0.75; } };   // a plumed tail never hangs like a stick
    const pant = (p, t, a = 1) => { p.dog.jaw = a * (0.52 + 0.13 * sin(t * TAU * 3.1)); p.dog.tongue = a * (0.85 + 0.15 * sin(t * TAU * 3.1 + 0.6)); p.chest.y += 0.5 * a * sin(t * TAU * 3.1); };
    const make = (o) => { const p = CP.make(o); p.dog = { jaw: 0, tongue: 0, tongueSide: 0, flop: 0, dig: 0, digPhase: 0 }; return p; };
    const stand = (t) => { const p = make({ pelvis: { y: 25.5, z: -15 }, chest: { y: 27.5 + 0.4 * sin(t * 2.4), z: 13 }, head: { y: 51, z: 23 } }); p.eyes.open = blink(t); return p; };
    const tilt = (t) => { const c = t % 6; return 0.42 * hump(c, 1.2, 1.45, 2.5, 2.8) - 0.42 * hump(c, 3.6, 3.85, 4.9, 5.2); };
    const seat = (t) => { // upright on its haunches
      const p = make({ pelvis: { y: 13.5, z: -9 }, chest: { y: 29, z: 5 }, head: { y: 54, z: 13 } });
      setLeg(p, 'legFL', 7.5, 0, 14.5); setLeg(p, 'legFR', -7.5, 0, 14.5); setLeg(p, 'legBL', 13.5, 0, 3); setLeg(p, 'legBR', -13.5, 0, 3); p.eyes.open = blink(t); return p;
    };
    const flatOut = (t) => { const p = make({ pelvis: { y: 11, z: -15 }, chest: { y: 13, z: 11 }, head: { y: 31, z: 23 } }); setLeg(p, 'legFL', 10, 0, 33); setLeg(p, 'legFR', -10, 0, 33); setLeg(p, 'legBL', 15, 0, -6); setLeg(p, 'legBR', -15, 0, -6); p.eyes.open = blink(t); return p; };
    const dreams = (t) => { // the sploot: hind legs straight out behind, chin on the floor
      const b = sin(t * TAU / 3.4), p = make({ pelvis: { y: 9.5, z: -13 }, chest: { y: 11 + 0.7 * b, z: 12 }, head: { y: 18.5 + 0.5 * b, z: 33, roll: 0.06 } }), tw = max(0, sin(t * 0.9)) ** 6 * sin(t * 34) * 1.7;
      setLeg(p, 'legFL', 17, 0, 30 + tw); setLeg(p, 'legFR', -17, 0, 31 - tw); setLeg(p, 'legBL', 12, 0, -36 - tw, 0.2); setLeg(p, 'legBR', -12, 0, -37 + tw, 0.2);
      wag(p, t, 0.1 * max(0, sin(t * 0.7)), 1.3, 0.12); loose(p); p.eyes.open = 0; p.fx.zzz = 1; p.fx.phase = frac(t / 3.4); p.dog.flop = 0.12; return p;
    };
    const mid = {}; // neutral point of every paw in the cat's two gaits, so strides shrink with the legs
    for (const n of ['walk', 'run']) { mid[n] = {}; for (const l of ['legFL', 'legFR', 'legBL', 'legBR']) { let a = 1e9, b = -1e9; for (let i = 0; i < 40; i++) { const z = Lib.clips[n].pose(i / 40)[l].z; a = min(a, z); b = max(b, z); } mid[n][l] = (a + b) / 2; } }
    const gait = (n, ph, t) => {
      const p = make(Lib.clips[n].pose(frac(ph))), run = n === 'run'; p.eyes.happy = 0; p.eyes.open = blink(t);
      for (const l in mid[n]) { p[l].z = mid[n][l] + (p[l].z - mid[n][l]) * k; p[l].y *= k * (run ? 1 : 1.15 * prance); }
      const b = sin(ph * TAU * 2);
      if (run) { p.head.y += 1 + 1.5 * b; p.head.z += 3; wag(p, t, 0.3, 2.4, low || up < 0.8 ? 1.05 : 0.82); p.dog.flop = 0.75 + 0.5 * sin(ph * TAU + 0.8); if (low) p.root.y += 1.5 * max(0, b); pant(p, t); p.dog.tongueSide = 0.9; p.dog.tongue = 1.15; p.earL.pitch = p.earR.pitch = B.ear.l > 25 && !low ? 0.2 : 0.42; }
      else { p.head.y += 1.3 * b * prance; p.head.yaw = 0.06 * sin(ph * TAU); wag(p, t, 0.42, 2.6); p.dog.flop = 0.16 + 0.18 * b; pant(p, t, 0.75); if (low) { p.pelvis.x += 1.6 * sin(ph * TAU); p.pelvis.roll += 0.09 * sin(ph * TAU); } }
      return p;
    };
    const bow = (t) => { // "play with me!"
      const h = abs(sin(t * 5.2)), p = make({ pelvis: { y: 28 + 1.5 * h, z: -14 }, chest: { y: 14.5, z: 11 }, head: { y: 33 + 1.5 * h, z: 25, roll: 0.16 * sin(t * 2.6) } });
      setLeg(p, 'legFL', 11, 0, 33); setLeg(p, 'legFR', -11, 0, 33); wag(p, t, 0.75, 3.4, 1.15); pant(p, t); p.dog.flop = 0.2 * h; p.eyes.open = blink(t); return p;
    };
    const digging = (t) => {
      const f = t * TAU * 4.2, p = make({ pelvis: { y: 27, z: -14 }, chest: { y: 18.5 + sin(f * 2), z: 11 }, head: { y: 31 + 1.4 * sin(f * 2), z: 29, pitch: 0.38, yaw: 0.1 * sin(t * 3) } });
      for (const [l, s, o] of [['legFL', 1, 0], ['legFR', -1, PI]]) { const a = f + o; setLeg(p, l, s * 6.5, max(0, sin(a)) * 10, 28 + 9 * cos(a), 0.35 * max(0, sin(a))); }
      wag(p, t, 0.6, 3.8, 1.1); p.dog.flop = 0.25 * abs(sin(f)); p.dog.dig = 1; p.dog.digPhase = frac(t * 2.1); return p;
    };
    const barkAt = (p, e) => { p.mouth.open = max(p.mouth.open, 0.95 * e); p.dog.jaw = max(p.dog.jaw * (1 - e), e); p.dog.tongue *= 1 - e; p.head.y += 4 * e; p.head.z += 2.5 * e; p.head.pitch -= 0.2 * e; p.chest.y += 1.5 * e; p.dog.flop += 0.35 * e; };
    const howl = (p, e, t) => { p.head.pitch = mix(p.head.pitch, -0.95, e); p.head.y += 4 * e; p.head.z -= 4 * e; p.mouth.open = 0.55 * e * (0.9 + 0.1 * sin(t * 22)); p.dog.jaw = max(p.dog.jaw * (1 - e), 0.55 * e); p.dog.tongue *= 1 - e; p.eyes.open = mix(p.eyes.open, 0, e); p.dog.flop += 0.3 * e; };
    // e.g. shaking off water; a wave that runs from the head to the tail
    const shudder = (p, t, e) => { const f = t * TAU * 6.5; p.head.roll += 0.5 * e * sin(f); p.chest.roll += 0.3 * e * sin(f - 0.8); p.pelvis.roll += 0.34 * e * sin(f - 1.7); p.head.x += 2 * e * sin(f); p.chest.x += 1.6 * e * sin(f - 0.8); p.pelvis.x += 2.2 * e * sin(f - 1.7); p.tail.side += 0.7 * e * sin(f - 2.6); p.dog.flop += e * (0.75 + 0.65 * sin(f * 1)); if (e > 0.5) p.eyes.open = 0; };
    const belly = (t) => { // upside down, paws paddling
      const p = make({ root: { roll: PI - 0.3 + 0.09 * sin(t * 6), pivotY: 19, y: -4 }, pelvis: { y: 21, z: -14 }, chest: { y: 21, z: 11 }, head: { y: 24, z: 31, pitch: -0.25, roll: 0.12 * sin(t * 5) } });
      const w = t * 9; setLeg(p, 'legFL', 11, -1 + 3 * sin(w), 17, 0.75); setLeg(p, 'legFR', -11, -1 - 3 * sin(w), 17, 0.75); setLeg(p, 'legBL', 14, -4 + 4.5 * sin(w * 1.4), -17, 0.3); setLeg(p, 'legBR', -14, -4 - 4.5 * sin(w * 1.4), -17, 0.3);
      wag(p, t, 0.7, 3.2, 0.4); loose(p); p.eyes.happy = 1; p.fx.hearts = 1; p.fx.phase = frac(t / 2.4); pant(p, t, 0.8); p.dog.tongueSide = 1; p.dog.flop = -0.2; return p;
    };
    const sniff = (t) => { const p = stand(t), s = t * 1.7; p.head.y = low ? 40 : 31; p.head.z = 31; p.head.pitch = 0.42 + 0.06 * sin(t * 15); p.head.yaw = 0.5 * sin(s); p.head.x = 4 * sin(s); p.chest.y -= 3.5; wag(p, t, 0.4, 2, 0.9); p.dog.flop = -0.15; return p; };
    const idle = (t) => { const p = stand(t); p.head.roll = tilt(t) * 0.7; p.head.yaw = 0.12 * sin(t * 0.9); wag(p, t, 0.55, 2.4); pant(p, t, 1 - hump(t % 6, 1, 1.4, 2.6, 3) * 0.95); if (species === 'corgi') { p.pelvis.x *= 1.7; p.pelvis.roll = 0.1 * sin(t * TAU * 2.4); } return p; };
    const sitting = (t) => { const p = seat(t); p.head.roll = tilt(t); wag(p, t, 0.6, 2.2, 0.2); loose(p); p.pelvis.x = 0; pant(p, t, 1 - 0.95 * min(1, abs(tilt(t)) * 3)); return p; };
    const beg = (t) => { const h = sin(t * 9), p = make({ pelvis: { y: 14, z: -4 }, chest: { y: 38, z: 1 }, head: { y: 63, z: 9, roll: 0.14 * sin(t * 2.2) } }); setLeg(p, 'legFL', 7, 29 + 2.6 * h, 19, 0.8); setLeg(p, 'legFR', -7, 29 - 2.6 * h, 19, 0.8); setLeg(p, 'legBL', 12, 0, 6); setLeg(p, 'legBR', -12, 0, 6); wag(p, t, 0.6, 3, 0.25); loose(p); p.eyes.open = blink(t); pant(p, t); return p; };
    const chase = (t) => { // 3.6 s: round and round after the tail, then it topples over, seeing stars
      const go = 1 - ss(1.75, 2.15, t), turn = TAU * 3 * (t < 1.9 ? pow(t / 1.9, 1.15) : 1), p = gait('run', t * 3.4, t);
      p.root.yaw = turn; for (const [n, x] of [['head', 13], ['pelvis', 5]]) p[n].x += x * go; p.head.yaw = 0.85 * go; p.head.z -= 7 * go; p.tail.side = 1.0 * go; p.tail.curlSide = 0.9 * go; p.tail.lift = 0.35; p.tail.curlUp = 0.2;
      if (t < 1.75) return p; const q = seat(t), e = 1 - ss(3.1, 3.55, t); q.root.yaw = turn; q.head.roll = 0.3 * e * sin(t * 6.5); q.head.x = 4 * e * sin(t * 6.5 + 0.4); q.chest.roll = 0.12 * e * sin(t * 6.5 - 0.5); q.eyes.dizzy = e > 0.15 ? 1 : 0; q.eyes.phase = t * 5; q.fx.stars = e; q.fx.phase = frac(t / 1.4); wag(q, t, 0.15, 1, 0.15); q.dog.jaw = 0.4; q.dog.tongue = 1; q.dog.tongueSide = 1; q.dog.flop = 0.2 * abs(sin(t * 6.5)); return blend(p, q, ss(1.75, 2.1, t));
    };
    const give = (p, side, e) => { const s = side === 'left' ? 1 : -1, l = p[s > 0 ? 'legFL' : 'legFR']; l.x = mix(l.x, s * 4, e); l.y = mix(l.y, 27 * mix(1, B.h, 0.6), e); l.z = mix(l.z, 31 + N * 0.2, e); l.curl = mix(l.curl, 0.15, e); p.chest.y += 2 * e; p.head.roll += -s * 0.12 * e; p.eyes.happy = max(p.eyes.happy, e > 0.6 ? 1 : 0); };
    const pounce = (p, e, land) => { p.root.y += 9 * e; p.chest.y += 9 * e; p.head.y += 7 * e; p.head.z += 3 * e; for (const l of ['legFL', 'legFR']) { p[l].y += 17 * e; p[l].z += 14 * e; } p.pelvis.y -= 3 * land; p.chest.y -= 6 * land; p.head.y -= 5 * land; p.dog.flop += 0.9 * e; p.shadow.scale *= 1 - 0.12 * e; };
    const carry = (p, t) => { p.dog.jaw = 0.2; p.dog.tongue = 0; p.mouth.open = 0; p.head.pitch = 0.1; p.head.roll = 0.1 * sin(t * 7); p.eyes.open = 1; };
    const tug = (t) => { const j = sin(t * 13), p = make({ pelvis: { y: 21, z: -20 }, chest: { y: 19, z: 6 }, head: { y: 37, z: 21, yaw: 0.14 * j, roll: 0.16 * j } }); setLeg(p, 'legFL', 11, 0, 25); setLeg(p, 'legFR', -11, 0, 25); setLeg(p, 'legBL', 12, 0, -14); setLeg(p, 'legBR', -12, 0, -14); wag(p, t, 0.6, 3, 1); carry(p, t); return p; };
    const haul = (t) => { const p = gait('walk', t / 0.5, t); carry(p, t); return p; };
    const lay = (t) => { const p = blend(stand(t), flatOut(t), ss(0, 0.7, t)), d = ss(1.1, 1.9, t); p.head.y = mix(p.head.y, 19, d); p.head.z = mix(p.head.z, 31, d); p.eyes.open = min(p.eyes.open, 1 - 0.75 * d); wag(p, t, 0.3 * (1 - d), 1.8, 1 - 0.85 * ss(0, 0.8, t)); return p; };
    const C = {
      idle: [6, true, idle], walk: [0.5, true, (t) => gait('walk', t / 0.5, t)], run: [0.4, true, (t) => gait('run', t / 0.4, t)], sit: [6, true, sitting],
      loading: [4, true, (t) => { const p = sitting(t + 1.2); p.dog.jaw = 0; p.dog.tongue = 0; p.spinner.alpha = 1; p.spinner.phase = frac(t * 1.1); return p; }],
      lieDown: [2.4, false, lay, 'sleep'], sleep: [6.8, true, dreams],
      wake: [1.9, false, (t) => { const p = blend(blend(dreams(t), flatOut(t), ss(0, 0.45, t)), stand(t), ss(0.4, 0.85, t)); p.fx.zzz = 0; wag(p, t, 0.4, 2.2, ss(0.3, 0.9, t)); shudder(p, t, hump(t, 0.85, 1, 1.55, 1.75)); return p; }, 'idle'],
      pawLeft: [0.62, false, (t) => { const p = idle(t); give(p, 'left', hump(t, 0, 0.16, 0.34, 0.6)); return p; }, 'idle'], pawRight: [0.62, false, (t) => { const p = idle(t); give(p, 'right', hump(t, 0, 0.16, 0.34, 0.6)); return p; }, 'idle'],
      pawBoth: [0.7, false, (t) => { const p = idle(t); pounce(p, hump(t, 0.02, 0.2, 0.24, 0.42), hump(t, 0.36, 0.44, 0.48, 0.68)); return p; }, 'idle'],
      spinFall: [3.6, false, chase, 'idle'], purr360: [3, false, (t) => { const p = blend(blend(flatOut(t), belly(t), ss(0.05, 0.45, t)), stand(t), ss(2.6, 3, t)); return p; }, 'idle'],
      stretch: [2.4, true, tug], haul: [0.5, true, haul],
      meow: [species === 'husky' ? 1.9 : 1.15, false, (t) => { const p = idle(t + 3); p.head.roll = 0; if (species === 'husky') { const e = hump(t, 0.05, 0.35, 1.45, 1.8); howl(p, e, t); p.fx.meow = e; } else { barkAt(p, max(hump(t, 0.02, 0.1, 0.18, 0.3), hump(t, 0.42, 0.5, 0.6, 0.76))); p.fx.meow = hump(t, 0.02, 0.12, 0.85, 1.08); } p.fx.loud = 1; return p; }, 'idle'],
      roll: [0.96, true, digging],
      bow: [2.6, false, bow], sniff: [3.4, false, sniff], shake: [1.1, false, (t) => { const p = stand(t); wag(p, t, 0.1, 2); shudder(p, t, hump(t, 0, 0.12, 0.85, 1.1)); return p; }], beg: [3, false, beg],
      splootAct: [3.2, false, (t) => { const p = dreams(t); p.fx.zzz = 0; p.eyes.open = blink(t); p.head.y = 24; p.head.pitch = -0.1; pant(p, t); wag(p, t, 0.6, 2.6, 0.2); loose(p); return p; }],
    };
    const out = {}; for (const n in C) { const [duration, loop, f, next] = C[n]; out[n] = { duration, loop, next, at: f, pose: (u) => f(u * duration) }; }
    return Object.assign(out, { _: { give, pounce, carry, gait, stand, howl, wag, loose, reach: 23 + snoutZ, stride: { walk: Lib.strideLength.walk * k, run: Lib.strideLength.run * k },
      antics: { corgi: ['splootAct', 'bow', 'sit', 'shake', 'sniff'], husky: ['meow', 'bow', 'shake', 'sit', 'roll'], dachshund: ['roll', 'sniff', 'bow', 'sit', 'shake'], poodle: ['beg', 'bow', 'sit', 'shake', 'purr360'] }[species] } });
  }

  // ================================================================ CRAB
  const crabMake = () => { const p = CP.make({}); p.crab = Object.assign(Kit.crabRest(), { foam: 0, foamPhase: 0 }); return p; };
  const crabClips = (() => {
    const claw = (p, i, x, y, z, open, lift) => { const h = p.crab.claw[i], s = i ? -1 : 1; h.x = x * s; h.y = y; h.z = z; h.open = open; if (lift != null) h.lift = lift; };
    const base = (t) => {
      const p = crabMake(), c = p.crab, b = sin(t * 2.2); c.y = 17 + 0.6 * b; p.eyes.open = 1; c.eyes.open = blink(t, 4.6);
      c.eyes.up = 1 + 0.05 * sin(t * 1.7); c.eyes.lookX = 0.8 * tanh(2.4 * sin(t * 0.75)); c.eyes.lookY = 0.3 * sin(t * 0.5);
      for (const i of [0, 1]) { const h = c.claw[i]; h.y += 0.9 * sin(t * 2.2 + i * 1.3); h.open = 0.42 + 0.3 * max(0, sin(t * 3.1 + i * 2.2)) ** 3; }
      return p;
    };
    // legs in two alternating sets; dir = way of travel in the crab's own axes, amount = 0..1 of a full step
    const scuttle = (p, ph, dx, dz, amount, stride = 25) => {
      p.crab.feet.forEach((f, i) => { const u = frac(ph + ((i % 4) % 2 ? 0.5 : 0) + (i < 4 ? 0 : 0.5) + (i % 4) * 0.04), duty = 0.56, st = u < duty, k = st ? 0.5 - u / duty : -0.5 + ss(0, 1, (u - duty) / (1 - duty)), y = st ? 0 : 6.5 * sin(PI * (u - duty) / (1 - duty)); f.x += dx * k * stride * duty * amount; f.z += dz * k * stride * duty * amount; f.y += y * amount; });
      p.crab.y += amount * (1.2 * sin(ph * TAU * 2) - 1); p.crab.roll += -dx * 0.07 * amount; for (const h of p.crab.claw) { h.y += 3 * amount + 1.2 * amount * sin(ph * TAU * 2 + 1); h.z -= 3 * amount; }
    };
    const bury = (p, k, t) => { const c = p.crab; c.sand = ss(0, 0.45, k); c.y = mix(c.y, 5.5, k); for (const f of c.feet) { f.x *= mix(1, 0.62, k); f.z *= mix(1, 0.7, k); f.y -= 3 * k; } c.legs = mix(1, 0.62, k); c.claw.forEach((h, i) => { h.x = mix(h.x, (i ? -1 : 1) * 20, k); h.y = mix(h.y, 5, k); h.z = mix(h.z, 25, k); h.open = mix(h.open, 0.05, k); }); c.roll += 0.1 * sin(t * 17) * hump(k, 0.02, 0.2, 0.8, 0.98); };
    const squat = (t) => { const p = base(t), c = p.crab; c.y = 12.5 + 0.4 * sin(t * 2); claw(p, 0, 17, 11, 30, 0.12, 0.2); claw(p, 1, 17, 11, 30, 0.12, 0.2); c.eyes.up = 0.8; c.foam = 1; c.foamPhase = frac(t / 2.6); return p; };
    const asleep = (t) => { const p = base(t); bury(p, 1, t); const c = p.crab, b = sin(t * TAU / 3.8); c.y = 5.5 + 0.7 * b; c.eyes = { up: 0.42 + 0.03 * b, lookX: 0, lookY: 0, open: 0 }; p.eyes.open = 0; p.fx.zzz = 1; p.fx.phase = frac(t / 3.8); return p; };
    const dance = (t) => { // fiddler-crab wave: one claw up, then the other, swaying from foot to foot
      const p = base(t), c = p.crab, w = sin(t * 7.4); scuttle(p, t * 2.2, w > 0 ? 1 : -1, 0, 0.3); c.roll = 0.15 * w; p.root.x = 6 * sin(t * 7.4 - 0.7); c.y += 2 * abs(w); claw(p, 0, 33 + 4 * w, mix(20, 48, ss(-0.5, 0.8, w)), 20, 0.4 + 0.5 * max(0, w), 1.6); claw(p, 1, 33 - 4 * w, mix(20, 48, ss(-0.5, 0.8, -w)), 20, 0.4 + 0.5 * max(0, -w), 1.6);
      p.eyes.happy = 1; p.fx.hearts = 1; p.fx.phase = frac(t / 2.4); return p;
    };
    const threat = (p, e, t) => { const c = p.crab; for (const i of [0, 1]) { const h = c.claw[i], s = i ? -1 : 1; h.x = mix(h.x, s * 37, e); h.y = mix(h.y, 46, e); h.z = mix(h.z, 16, e); h.lift = mix(h.lift, 2.4, e); h.turn = mix(h.turn, 0.3, e); h.open = mix(h.open, 0.5 + 0.55 * sin(t * 27), e); } c.pitch = -0.16 * e; c.y += 4 * e; c.eyes.up = mix(c.eyes.up, 1.2, e); c.eyes.lookX *= 1 - e; p.mouth.open = 0.85 * e; };
    const snip = (p, i, e, open) => { const h = p.crab.claw[i], s = i ? -1 : 1; h.x = mix(h.x, s * 33, e); h.y = mix(h.y, 30, e); h.z = mix(h.z, 42, e); h.lift = mix(h.lift, 0.9, e); h.open = mix(h.open, open, e); h.big = 1.14 - i * 0.14 + 0.12 * e; p.crab.roll -= s * 0.07 * e; p.crab.eyes.lookX = mix(p.crab.eyes.lookX, s, e); };
    const flipped = (t) => { // on its back
      const p = base(t), c = p.crab; c.roll = PI - 0.35 + 0.13 * sin(t * 8); c.y = 13.5; c.tuck = 1; c.feet.forEach((f, i) => { const s = i < 4 ? 1 : -1, k = i % 4; f.x = -s * -1 * [27, 33, 33, 27][k] + 3 * sin(t * 15 + i * 1.7); f.y = 33 + 5 * sin(t * 13 + i * 2.1); f.z = [13, 5, -4, -12][k]; });
      claw(p, 0, 34, 15 + 3 * sin(t * 9), 14, 0.8, 0.2); claw(p, 1, 34, 15 - 3 * sin(t * 9), 14, 0.8, 0.2); c.eyes.up = 0.5; p.eyes.dizzy = 1; p.eyes.phase = t * 5; p.fx.stars = 1; p.fx.phase = frac(t / 1.4); return p;
    };
    const tumble = (t) => { const a = base(t), f = flipped(t), k = ss(0.15, 0.55, t) * (1 - ss(2.75, 3.15, t)), p = blend(a, f, k); p.crab.tuck = k > 0.5 ? 1 : 0; p.crab.y += 15 * sin(PI * clamp((t - 0.1) / 0.5, 0, 1)) + 13 * sin(PI * clamp((t - 2.7) / 0.5, 0, 1)); p.eyes.dizzy = k > 0.6 ? 1 : 0; return p; };
    const hang = (t, i = 1) => { const p = base(t), c = p.crab, w = sin(t * 5.2); claw(p, i, 33, 47, 22, 0.05, 2.2); claw(p, 1 - i, 34, 24 + 4 * w, 22, 0.6 + 0.4 * w, 1); c.roll = (i ? 1 : -1) * -0.2 + 0.06 * w; c.y = 20; c.feet.forEach((f, k) => { f.x *= 0.88; f.y = 2.5 + 3 * max(0, sin(t * 9 + k * 1.9)); }); c.eyes.lookX = i ? -1 : 1; c.eyes.lookY = 0.6; return p; };
    const C = {
      idle: [9, true, (t) => { const p = base(t); const f = hump(t % 9, 5, 5.4, 7.4, 8); p.crab.foam = f; p.crab.foamPhase = frac(t / 2.6); return p; }],
      walk: [0.42, true, (t) => { const p = base(t), d = 1; scuttle(p, t / 0.42, d, 0, 1); p.crab.eyes.lookX = 0.9; return p; }], run: [0.24, true, (t) => { const p = base(t); scuttle(p, t / 0.24, 1, 0, 1.25); p.crab.eyes.lookX = 1; p.crab.eyes.up = 0.8; p.crab.roll -= 0.05; return p; }],
      sit: [6, true, squat], loading: [4, true, (t) => { const p = squat(t); p.crab.foam = 0; const k = t * 9; p.crab.claw[0].open = max(0, sin(k)); p.crab.claw[1].open = max(0, -sin(k)); p.spinner.alpha = 1; p.spinner.phase = frac(t * 1.1); return p; }],
      lieDown: [1.8, false, (t) => { const p = base(t); bury(p, ss(0, 1.6, t), t); p.crab.eyes.lookX *= 1 - ss(0.8, 1.6, t); return p; }, 'sleep'], sleep: [7.6, true, asleep],
      wake: [1.4, false, (t) => { const p = blend(asleep(t), base(t), ss(0.45, 0.85, t)); p.fx.zzz = 0; p.crab.eyes.open = ss(0.1, 0.25, t); p.crab.eyes.up = mix(0.42, 1.25, ss(0.1, 0.4, t)) - 0.25 * ss(0.8, 1.3, t); p.crab.y += 9 * hump(t, 0.5, 0.72, 0.76, 1); p.crab.sand = 1 - ss(0.75, 1.3, t); return p; }, 'idle'],
      pawLeft: [0.5, false, (t) => { const p = base(t); snip(p, 0, hump(t, 0, 0.1, 0.3, 0.48), t < 0.15 ? 1.15 : 0); return p; }, 'idle'], pawRight: [0.5, false, (t) => { const p = base(t); snip(p, 1, hump(t, 0, 0.1, 0.3, 0.48), t < 0.15 ? 1.15 : 0); return p; }, 'idle'],
      pawBoth: [0.7, false, (t) => { const p = base(t), e = hump(t, 0, 0.12, 0.46, 0.68); for (const i of [0, 1]) snip(p, i, e, sin(t * 38) > 0 ? 1.1 : 0); p.crab.roll = 0; return p; }, 'idle'],
      spinFall: [3.4, false, tumble, 'idle'], purr360: [3.4, false, (t) => blend(base(t), dance(t), hump(t, 0, 0.25, 3.1, 3.4)), 'idle'], stretch: [2.4, true, (t) => hang(t)],
      meow: [1.15, false, (t) => { const p = base(t), e = hump(t, 0.02, 0.16, 0.85, 1.1); threat(p, e, t); p.fx.meow = e; p.fx.loud = 1; return p; }, 'idle'],
      roll: [0.8, true, (t) => { const w = sin(t * TAU / 0.8), p = base(t); scuttle(p, t * 5, w > 0 ? 1 : -1, 0, 0.8); p.root.x = -9 * cos(t * TAU / 0.8); p.crab.eyes.lookX = w; return p; }],
      nibble: [3, false, (t) => { const p = base(t), c = p.crab; for (const i of [0, 1]) { const u = 0.5 + 0.5 * sin(t * 5 + i * PI); claw(p, i, mix(18, 7, u), mix(9, 16, u), mix(31, 27, u), 0.3 * (1 - u), mix(-0.35, 0.6, u)); } c.y = 15; c.eyes.lookY = -0.8; c.eyes.lookX = 0; p.mouth.open = 0.18 + 0.14 * sin(t * 10); return p; }],
      peek: [2.2, false, (t) => { const p = base(t), e = hump(t, 0.1, 0.3, 1.8, 2.1); p.crab.eyes.up = 1 + 0.32 * e; p.crab.eyes.lookX = e * tanh(3 * sin(t * 4.5)); p.crab.y += 3.5 * e; return p; }],
    };
    const out = {}; for (const n in C) { const [duration, loop, f, next] = C[n]; out[n] = { duration, loop, next, at: f, pose: (u) => f(u * duration) }; }
    return Object.assign(out, { _: { base, scuttle, snip, hang, threat, reach: 47, antics: ['nibble', 'peek', 'sit', 'purr360', 'nibble', 'roll'] } });
  })();

  // ---------------------------------------------------------------- blending two poses
  const num = (a, b, t) => (typeof a === 'number' && typeof b === 'number' ? a + (b - a) * t : b);
  function blendCrab(a, b, t) {
    const o = {}; for (const k in b) o[k] = num(a[k], b[k], t);
    o.yaw = a.yaw + wrap(b.yaw - a.yaw) * t; o.feet = b.feet.map((f, i) => ({ x: num(a.feet[i].x, f.x, t), y: num(a.feet[i].y, f.y, t), z: num(a.feet[i].z, f.z, t) }));
    o.claw = b.claw.map((h, i) => { const q = {}, w = a.claw[i]; for (const k in h) q[k] = num(w[k], h[k], t); return q; }); o.eyes = {}; for (const k in b.eyes) o.eyes[k] = num(a.eyes[k], b.eyes[k], t);
    return o;
  }
  function blendSerp(a, b, t) {
    const o = {}; for (const k in b) o[k] = num(a[k], b[k], t); o.n = b.n.map((v, i) => mix(a.n[i], v, t)); o.head = { x: mix(a.head.x, b.head.x, t), y: mix(a.head.y, b.head.y, t), z: mix(a.head.z, b.head.z, t) };
    o.yaw = a.yaw + wrap(b.yaw - a.yaw) * t; o.t = b.t; o.paddle = b.paddle; o.face = b.face; return o;
  }
  const CLOCKS = { t: 1, digPhase: 1, dripPhase: 1, wheelTurn: 1 };
  function blend(a, b, t) {
    if (t <= 0) return a; if (t >= 1) return b;
    const o = {}; for (const k in b) { if (k === 'serp') { o.serp = blendSerp(a.serp, b.serp, t); continue; } if (k === 'crab') { o.crab = blendCrab(a.crab, b.crab, t); continue; } const u = a[k] || b[k], v = b[k]; o[k] = {}; for (const c in v) o[k][c] = (k === 'root' && (c === 'yaw' || c === 'roll' || c === 'pitch')) ? (u[c] || 0) + wrap(v[c] - (u[c] || 0)) * t : num(u[c], v[c], t); }
    if (a.tail && b.tail && a.tail.phase !== b.tail.phase && isFinite(a.tail.phase) && isFinite(b.tail.phase)) { // two waves add up; a phase half way between two others would whip the tail round
      const x = (a.tail.wave || 0) * (1 - t) * cos(a.tail.phase) + (b.tail.wave || 0) * t * cos(b.tail.phase), y = (a.tail.wave || 0) * (1 - t) * sin(a.tail.phase) + (b.tail.wave || 0) * t * sin(b.tail.phase); o.tail.wave = hypot(x, y); o.tail.phase = o.tail.wave > 1e-6 ? atan2(y, x) : b.tail.phase;
    }
   
    o.eyes.dizzy = t > 0.5 ? b.eyes.dizzy : a.eyes.dizzy; o.eyes.phase = b.eyes.phase; o.fx.phase = b.fx.phase; o.spinner.phase = b.spinner.phase; for (const k of ['dog', 'bird']) if (o[k]) for (const c in CLOCKS) if (c in b[k]) o[k][c] = b[k][c];
    return o;
  }

  const cache = {}, book = {};
  const clips = (species) => cache[species] || (cache[species] = species === 'crab' ? crabClips : book[species] ? book[species].make(species) : dogClips(species));
  // make(species) -> its clips, with everything the controller needs under _; mind: a create() of its own
  const add = (species, make, mind) => { for (const s of [].concat(species)) { book[s] = { make, mind }; delete cache[s]; } };

  // ================================================================ the controller
  const REST = { sit: 1, lieDown: 1, sleep: 1 }, BUSY = { spinFall: 1, purr360: 1 };
  function create(opts) {
    const own = opts && book[opts.species]; if (own && own.mind) return own.mind(opts);
    const o = Object.assign({ species: 'corgi', x: 0, y: 0, scale: 1, reducedMotion: false }, opts), crab = o.species === 'crab', L = clips(o.species), K = L._, D = K.reach;
    const T = Object.assign(crab ? { w: 20, z: 1.02, cap: 900, run: 260, lazy: 8, pace: 7.5 } : { w: 18, z: 0.74, cap: 1500, run: 190, lazy: 10.5, pace: 4.4, antic: 5.2 }, K.tune); // back: how far it reaches behind its middle, so that the tail stays on the panel; w, z: how eagerly it follows; run: speed at which it breaks into a run
    let scale = o.scale, naps = true, awake = false, stay = false; const calm = !!o.reducedMotion;
    const fx = (px) => px / scale, fz = (py) => py / (scale * SE), ptr = { x: o.x, y: o.y }, shake = new g.CatController.Shake();
    let yaw = crab ? 0 : o.heading == null ? -PI / 4 : o.heading, yawV = 0, turnSign = 0, side = -1, R = null, V = { x: 0, z: 0 }, now = 0, t = Math.random() * 3;
    let gait = 'idle', ph = 0, still = 0, moved = 0, act = null, paw = null, grip = false, gripK = 0, lastShake = -1e9, armed = true, cool = -1e9, scrollUntil = -1e9, nextAntic = 3.2, dice = floor(Math.random() * 5), groggy = false, lap = null, dir = { x: 1, z: 0 }, walkK = 0, runK = 0, stroll = 0, slow = 0, proud = false, fan = 0, fanV = 0;
    let shown = null, from = null, fade = 1, fadeT = 0.2, state = 'idle';
    // where the body belongs for the way it faces: nose, or the leading claw, on the pointer
    // (a big one with a long tail stands closer when it is shown large, or its tail would leave the panel)
    const near = () => K.tune && K.tune.back ? clamp(204 / scale - K.tune.back, D * 0.5, D) : D;
    const spot = (H) => crab ? { x: H.x - side * D * cos(yaw) - 14 * sin(yaw), z: H.z + side * D * sin(yaw) - 14 * cos(yaw) } : { x: H.x - near() * sin(yaw), z: H.z - near() * cos(yaw) };
    { const s = spot({ x: fx(ptr.x), z: fz(ptr.y) }); R = { x: s.x, z: s.z }; }
    const ease = (dur) => { if (shown) { from = shown; fade = 0; fadeT = dur; } };
    const begin = (name, dur = 0.22, until) => { act = { name, t: 0, until }; ease(dur); };
    const stop = (dur = 0.2) => { if (act) { act = null; ease(dur); } };
    const stir = (dur) => { still = 0; nextAntic = 3.2; if (act && !BUSY[act.name]) { if (act.name === 'sleep') groggy = true; stop(dur || (act.name === 'sleep' || act.name === 'lieDown' ? 0.3 : 0.2)); } };

    function pointerMove(x, y, ms) {
      if (!isFinite(x) || !isFinite(y)) return; const d = hypot(x - ptr.x, y - ptr.y); ptr.x = x; ptr.y = y; if (!d) return;
      moved += d; if (moved > 5) { if (act && act.name !== 'meow') stir(); else { still = 0; nextAntic = 3.2; } moved = 0; } if (lap && d > 18) lap = null;
      if (shake.add(x, y, ms)) { const r = shake.read(ms); if (r.n >= 2) lastShake = ms; if (r.kind && armed && ms > cool && !grip && !(act && BUSY[act.name])) { armed = false; begin(r.kind === 'hard' ? 'spinFall' : 'purr360', 0.18); } }
    }
    function press(which, x, y, ms) { if (isFinite(x) && isFinite(y)) pointerMove(x, y, ms); if (act && act.name === 'spinFall' || grip) return; if (act) { act = null; ease(0.12); } still = 0; nextAntic = 3.2; paw = { side: which === 'right' || which === 'both' ? which : 'left', t: 0 }; }
    function scroll(dx, dy) { if (!dx && !dy) return; scrollUntil = now + 260; still = 0; if (!act || (act.name !== 'roll' && !BUSY[act.name])) begin('roll', 0.14); }
    function grab() { if (act && act.name === 'spinFall') return false; act = null; paw = null; lap = null; grip = true; ease(0.16); return true; }
    function drop() { if (grip) { grip = false; still = 0; ease(0.25); } }
    function trigger(name) {
      const side0 = { pawLeft: 'left', pawRight: 'right', pawBoth: 'both' }[name];
      if (side0) { press(side0); return; }
      if (name === 'idle') { if (act && !BUSY[act.name]) stir(); return; }
      if (name === 'walk' || name === 'run') { const run = name === 'run' && !calm, r = clamp((190 / scale - D) / 2, 18, run ? 85 : 42); act = null; ease(0.2); still = 0; lap = { t: 0, r, dur: TAU * r / (run ? 330 : 100) * (crab ? 1.3 : 1) }; return; }
      if (!L[name]) return; lap = null; paw = null; still = 0; begin(name, 0.22, name === 'roll' ? now + 1900 : name === 'loading' ? now + 4000 : name === 'stretch' ? now + 2400 : name === 'sit' ? now + 6000 : 0);
    }

    function travel(h) {
      const H = { x: fx(ptr.x), z: fz(ptr.y) };
      if (lap) { lap.t += h; const u = lap.t / lap.dur; if (u >= 1) lap = null; else { const a = TAU * ss(0, 1, u) * 0.35 + TAU * u * 0.65; H.x += lap.r * sin(a); H.z += lap.r * (1 - cos(a)); } }
      const dx = H.x - R.x, dz = H.z - R.z, dist = hypot(dx, dz), sp = hypot(V.x, V.z), busy = act && (BUSY[act.name] || REST[act.name] || act.name === 'roll');
      let want = yaw;
      if (crab) { // belly to the way it goes would be wrong: a crab keeps its flank to it and its face to you
        if (dx * side < -22) side = -side; const m = atan2(-V.z, V.x); let a = m; if (a > PI / 2) a -= PI; if (a < -PI / 2) a += PI; want = sp > 45 ? clamp(a, -1.35, 1.35) * 0.62 : still > 0.4 && !stay ? 0.12 * -side : yaw;
      } else if (!busy) {
        if (still > 0.55 && !lap && !stay) { const y0 = wrap(yaw); want = abs(y0) > 1.15 ? sign(y0 || -1) * 0.85 : abs(y0) < 0.35 ? -0.6 : y0; } // settle with its face to you
        else if (dist > 0.34 * D) want = atan2(dx, dz);
      }
      let e = wrap(want - yaw); if (!crab) { if (abs(e) > 2.5 && !turnSign) turnSign = sin(yaw) > 0 ? -1 : 1; if (abs(e) > 2.3 && turnSign && sign(e) !== turnSign) e += TAU * turnSign; else turnSign = abs(e) > 0.6 ? sign(e) : 0; }
      const wn = crab ? 9 : still > 0.55 ? 6.5 : 17; yawV = clamp(yawV + (wn * wn * e - 1.85 * wn * yawV) * h, -15, 15); yaw = wrap(yaw + yawV * h);
      const s = spot(H), gx = s.x - R.x, gz = s.z - R.z, gd = hypot(gx, gz);
      if (busy && gd < 26) { V.x *= exp(-h * 12); V.z *= exp(-h * 12); }
      else { // dogs are eager and slide a little past the mark; the crab darts and stops dead
        const w = crab || still <= 0.55 ? T.w : T.w / 2, z = T.z, cap = T.cap; V.x += (w * w * gx - 2 * z * w * V.x) * h; V.z += (w * w * gz - 2 * z * w * V.z) * h; const v = hypot(V.x, V.z); if (v > cap) { V.x *= cap / v; V.z *= cap / v; }
      }
      R.x += V.x * h; R.z += V.z * h; const qx = s.x - R.x, qz = s.z - R.z, q = hypot(qx, qz * 0.55), lim = min(52, 95 / scale, T.back ? max(6, 222 / scale - near() - T.back) : 99); if (q > lim) { const k = 1 - lim / q; R.x += qx * k; R.z += qz * k; V.x += qx * k * 6; V.z += qz * k * 6; }
    }

    function update(dt, ms) {
      now = ms; t += dt; still += dt; moved *= exp(-dt * 3);
      if (!armed && ms - lastShake > 350) { armed = true; cool = max(cool, ms + 900); }
      const ox = R.x, oz = R.z; for (let n = max(1, Math.ceil(dt / 0.008)), i = 0; i < n; i++) travel(dt / n);
      const vx = (R.x - ox) / dt, vz = (R.z - oz) / dt, v = hypot(vx, vz * 0.8) + abs(yawV) * 9; if (v > 30 && lap) still = 0;
      // act bookkeeping
      if (act) {
        act.t += dt; const C = L[act.name];
        if (act.name === 'roll' && !act.until && ms > scrollUntil || act.until && ms > act.until) stop(0.25);
        else if (!C.loop && act.t >= C.duration) { if (C.next === 'sleep') begin('sleep', 0.45); else stop(BUSY[act.name] ? 0.12 : 0.25); if (BUSY[state]) cool = ms + 1200; }
        else if (act && !BUSY[act.name] && gdFar()) stir();
      } else if (!grip && !paw && !lap && !awake && v < 30) {
        const lazy = T.lazy;
        if (groggy && still > 0.45) { groggy = false; if (L.shake) begin('shake', 0.15); }
        else if (naps && still > lazy) begin('lieDown', 0.3);
        else if (still > nextAntic) { const A = K.antics; dice = (dice + 1) % A.length; const n = calm ? 'sit' : A[dice]; begin(n, 0.28, n === 'sit' ? ms + 3400 : n === 'roll' ? ms + 1500 : 0); nextAntic = still + (T.antic || 5.2); }
      }
      // gait
      const run = T.run; gait = v > (gait === 'run' ? run * 0.7 : run) ? 'run' : v > (gait === 'idle' ? 24 : 12) ? 'walk' : 'idle'; walkK += ((gait === 'idle' ? 0 : 1) - walkK) * (1 - exp(-dt / 0.07)); { const d = dt / (T.shift || 0.2); runK = clamp(runK + clamp((gait === 'run' ? 1 : 0) - runK, -d, d), 0, 1); }
      const stride = crab ? 25 : K.stride[gait === 'run' ? 'run' : 'walk']; ph += min(v / stride, crab ? 7.5 : gait === 'run' ? T.pace : T.pace - 0.6) * dt;
      let p, s = gait;
      if (act) { p = L[act.name].at(act.t); s = L[act.name].next === undefined && !L[act.name].loop ? 'idle' : act.name; }
      else if (crab) {
        p = K.base(t); if (walkK > 0.02) { const c = cos(yaw), q = sin(yaw), sp = hypot(vx, vz) || 1; dir.x += ((vx * c - vz * q) / sp - dir.x) * min(1, dt * 14); dir.z += ((vx * q + vz * c) / sp - dir.z) * min(1, dt * 14); K.scuttle(p, ph, dir.x, dir.z, walkK * (gait === 'run' ? 1.2 : 1)); p.crab.eyes.lookX = mix(p.crab.eyes.lookX, clamp(dir.x, -1, 1), walkK); }
        else { p.crab.eyes.lookX = mix(p.crab.eyes.lookX, side, still < 1.2 ? 0.8 : 0); if (still > 4) { p.crab.foam = 1; p.crab.foamPhase = frac(t / 2.6); } }
      } else { p = (K.rest || L.idle.at)(t); if (walkK > 0.02) { const r = ss(0, 1, runK), q = r > 0 ? K.gait('run', ph, t) : null; p = blend(p, r <= 0 ? K.gait('walk', ph, t) : r >= 1 ? q : blend(K.gait('walk', ph, t), q, r), walkK); } }
      const k0 = ss(0, 1, runK) * walkK; if (!act && !crab) { p.root.y += calm ? 0 : 1.6 * k0; p.root.roll = clamp(-yawV * 0.012, -0.12, 0.12); }
      if (paw) {
        paw.t += dt; const T = paw.t, S = paw.side; s = { left: 'pawLeft', right: 'pawRight', both: 'pawBoth' }[S];
        if (crab) { const e = hump(T, 0, 0.09, 0.28, 0.46); for (const i of S === 'both' ? [0, 1] : [S === 'left' ? 0 : 1]) K.snip(p, i, e, T < 0.13 ? 1.15 : 0); p.fx.impactL = S !== 'right' ? hump(T, 0.12, 0.15, 0.2, 0.36) : 0; p.fx.impactR = S !== 'left' ? hump(T, 0.12, 0.15, 0.2, 0.36) : 0; if (T > 0.46) paw = null; }
        else if (S === 'both') { K.pounce(p, calm ? 0 : hump(T, 0.01, 0.16, 0.2, 0.36), hump(T, 0.3, 0.38, 0.42, 0.6)); if (T > 0.6) paw = null; } else { K.give(p, S, hump(T, 0, 0.13, 0.28, 0.5)); if (T > 0.5) paw = null; }
      }
      if (K.flair) { // opens once it stops or slows to a stroll, folds before it runs, is dragged or lies down; standing about it has had enough after a while
        const sp = hypot(vx, vz * 0.8); stroll += (sp - stroll) * (1 - exp(-dt * 6)); const calmly = !grip && stroll < (proud ? 150 : 110) && still < 7.4 && !(act && (REST[act.name] || BUSY[act.name] || act.name === 'roll' || act.name === 'loading'));
        slow = calmly ? slow + dt : 0; proud = slow > 0.35; const w = proud ? 5.2 : 9, h = min(dt, 1 / 30); fanV += (w * w * ((proud ? 1 : 0) - fan) - 1.7 * w * fanV) * h; fan = clamp(fan + fanV * h, 0, 1.04); if (fan <= 0) fanV = max(0, fanV); if (fan > 0.002) K.flair(p, fan, t);
      }
      gripK += ((grip ? 1 : 0) - gripK) * (1 - exp(-dt / 0.07));
      if (grip) { s = 'stretch'; if (crab) p = K.hang(t, side < 0 ? 1 : 0); else p = K.carry(p, t) || p; }
      if (from) { fade += dt / fadeT; if (fade >= 1) from = null; else p = blend(from, p, ss(0, 1, fade)); }
      shown = p;
      const out = clonePose(p); if (crab) out.crab.yaw = yaw + (p.crab.yaw || 0); else out.root.yaw += yaw;
      state = s; return { pose: out, x: R.x * scale, y: R.z * scale * SE, scale, state: s, yaw, grip: gripK };
    }
    const gdFar = () => { const s = spot({ x: fx(ptr.x), z: fz(ptr.y) }); return hypot(s.x - R.x, s.z - R.z) > 26; };
    return {
      critter: true, species: o.species, pointerMove, press, scroll, grab, drop, trigger, update, setNaps(v) { naps = !!v; }, setAwake(v) { awake = !!v; if (awake && act && REST[act.name]) stir(); }, setStay(v) { stay = !!v; }, // stay: it rests the way it faces
      setScale(v) { if (!(v > 0) || v === scale) return; const ax = fx(ptr.x), az = fz(ptr.y); scale = v; R.x += fx(ptr.x) - ax; R.z += fz(ptr.y) - az; }, get state() { return state; },
    };
  }
  const clonePose = (p) => { const o = {}; for (const k in p) o[k] = k === 'crab' ? Object.assign({}, p.crab) : Object.assign({}, p[k]); return o; };

  // ================================================================ playing with a toy
  /* play(species, yaw, toy, t) -> { pose, spot }: spot is where the toy is, in the animal's own axes */
  function play(species, yaw, toy, t) {
    const L = clips(species), K = L._; let p, spot;
    if (K.play) return K.play(species, yaw, toy, t);
    if (species === 'crab') { // tosses it from claw to claw
      const T = 1.05, u = (t / T) % 1, left = floor(t / T) % 2 === 0, s = left ? 1 : -1; p = K.base(t); const c = p.crab; K.scuttle(p, t * 1.8, -s, 0, 0.35); p.root.x = 5 * sin(t * PI / T);
      const fly = clamp((u - 0.24) / 0.62, 0, 1), x = mix(27, -27, fly) * s, y = 34 + 25 * 4 * fly * (1 - fly); spot = { x, y, z: 31, rot: t * 5 * s };
      for (const i of [0, 1]) { const q = i ? -1 : 1, mine = q === s, near = mine ? 1 - ss(0.24, 0.5, u) : ss(0.5, 0.86, u), h = c.claw[i]; h.x = q * mix(31, 27, near); h.y = mix(20, 26 + (mine ? 9 * hump(u, 0.1, 0.24, 0.26, 0.4) : 0), near); h.z = mix(26, 25, near); h.lift = mix(0.8, 2.3, near); h.open = mix(0.4, 0.95, near); }
      c.eyes.lookX = clamp(x / 24, -1, 1); c.eyes.lookY = fly * (1 - fly) * 3; p.eyes.happy = 0;
    } else { // watch it bounce in a play bow, pounce, then parade it round in the mouth with a good shake
      const T = 6.4, u = t % T; const bow = L.bow.at(t), z0 = K.reach + 1;
      if (u < 2.5) { p = bow; const b = (u / 0.62) % 1, hop = 4 * b * (1 - b); spot = { x: 13 * sin(u * 2.5), y: 6 + 17 * hop, z: z0 + 3, rot: u * 4 }; p.head.yaw = clamp(spot.x * 0.035, -0.5, 0.5); p.head.pitch = 0.16 - 0.012 * spot.y; p.dog.jaw *= 0.7; }
      else if (u < 3.1) { const q = (u - 2.5) / 0.6; p = blend(bow, L.sniff.at(0.0), ss(0.35, 0.8, q)); K.pounce(p, sin(PI * clamp(q / 0.6, 0, 1)), hump(q, 0.5, 0.65, 0.75, 1)); p.head.yaw = 0; spot = { x: 13 * sin(6.25) * (1 - q), y: 6, z: z0, rot: 10 }; p.dog.jaw = 0.6; }
      else { const e = hump(u, 3.1, 3.4, 6, 6.35), f = t * 23; p = L.idle.at(t); K.carry(p, t); const sh = hump((u - 3.1) % 1.5, 0.35, 0.5, 1.0, 1.2); p.head.yaw = 0.38 * sh * sin(f); p.head.roll = 0.2 * sh * sin(f + 0.6); p.dog.flop = 0.7 * sh * abs(sin(f)); p.dog.jaw = 0.34; if (e < 1) p = blend(L.sniff.at(0), p, e); const m = Kit.solve(Object.assign(p, { root: Object.assign({}, p.root, { yaw: 0 }) }), { species }), h = m._.hp(0, -9.5, 21 + Kit.SPECIES[species].snout.l * 0.72); spot = { x: h.x, y: max(6, h.y - 1.5), z: h.z, rot: p.head.yaw * 0.5, held: true }; }
    }
    if (species === 'crab') p.crab.yaw = yaw; else p.root.yaw = yaw; p.fx.zzz = 0; return { pose: p, spot };
  }

  g.CompanionMind = { create, clips, play, blend, add, tools: { clamp, mix, wrap, frac, ss, hump, blink, setLeg } };
  if (typeof module !== 'undefined') module.exports = g.CompanionMind;
})(typeof globalThis !== 'undefined' ? globalThis : window);
