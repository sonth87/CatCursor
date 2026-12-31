'use strict';
/* How the rest of the zodiac moves and behaves. Every species answers the same events as the cat (see companions.js) in its own way:
 *
 *            click             both buttons      scroll             gentle / hard shake            drag              asleep
 *   rat      sniffs, dabs      hops              wheel, digs, bath  washes / hot spring, tumbles   carries in mouth  a ball
 *   ox       tosses its horns  butts             paws the ground    nods for joy / bucks           carries           legs folded, chewing
 *   tiger    swipes a claw     pounces           sharpens claws     on its back / chases its tail  carries           stretched out
 *   dragon   swipes            beats its wings   hovers             loops / tumbles out of the air carries           curled up, smoking
 *   snake    strikes           strikes high      sidewinds          sways to a flute / in a knot   bites and trails  coiled
 *   horse    stamps            rears             paws the ground    prances / bucks                carries           standing up
 *   goat     butts             rears and butts   springs            springs / faints, legs stiff   carries           legs folded
 *   monkey   slaps             claps             somersaults        laughs on its back / tumbles   HANGS by a hand   sitting
 *   rooster  pecks             flaps up          scratches, pecks   shows off / runs in circles    flutters along    head under a wing
 *   pig      nudges            hops, charges     roots about        wallows in mud / chases tail   carries           on its side
 */
(function (g) {
  const { sin, cos, abs, min, max, PI, hypot, atan2, sign, floor, exp, pow, sqrt } = Math, TAU = PI * 2;
  const Mind = g.CompanionMind, { clamp, mix, wrap, frac, ss, hump, blink, setLeg } = Mind.tools, blend = Mind.blend, CP = g.CatPose, Lib = g.CatClips, Kit = g.CritterKit, SE = sin(g.CatRig.ELEVATION), LEGS = ['legFL', 'legFR', 'legBL', 'legBR'];
  const pack = (C, own) => { const out = {}; for (const n in C) { const [duration, loop, f, next] = C[n]; out[n] = { duration, loop, next, at: f, pose: (u) => f(u * duration) }; } return Object.assign(out, { _: own }); };

  // ================================================================ four legs
  function beastClips(species) {
    const B = Kit.SPECIES[species], k = mix(1, B.h, 0.75), up = B.tailUp || 0, curl = B.tailCurl == null ? 0.3 : B.tailCurl, low = B.h < 0.8;
    const is = (...l) => l.includes(species), fam = is('capybara', 'hamster', 'mouse') ? 'rat' : is('buffalo', 'cow', 'gaur', 'yak', 'dairycow') ? 'ox' : B.cat ? 'cat' : is('horse', 'unicorn') ? 'horse' : is('goat', 'sheep') ? 'goat' : B.ape ? 'ape' : is('pig', 'boar') ? 'pig' : 'dragon', big = species === 'gorilla', grazer = fam === 'ox' || fam === 'horse' || fam === 'goat';
    const make = (o, t) => { const p = CP.make(o); p.dog = { jaw: 0, tongue: 0, tongueSide: 0, flop: 0, dig: 0, digPhase: 0, t: t || 0, wag: 0, bell: 0, cheeks: 0, seed: 0, wheel: 0, wheelTurn: 0, bath: 0, yuzu: 0, mud: 0, magic: 0.4, bristle: 0, wing: 0.3, flap: 0, fire: 0, food: 0, hand: '' }; Object.assign(p.tail, { lift: up, curlUp: curl, side: 0, curlSide: 0, wave: 0, ground: 1 }); return p; };
    // the tail: a slow swish for hooves, a lazy S for cats, a twirl for the pig
    const swish = (p, t, amp, hz = 0.5, lift = 0) => { const w = sin(t * TAU * hz); p.tail.lift = up + lift; p.tail.side = w * amp; p.tail.curlSide = sin(t * TAU * hz - 0.9) * amp * 1.2; p.dog.wag = amp * 2; return p; };
    const flick = (p, t) => { const c = t % 5.3, e = hump(c, 2, 2.06, 2.1, 2.2) + hump(c, 2.24, 2.3, 2.34, 2.45), f = hump(c, 4.1, 4.16, 4.2, 4.32); p.earL.splay += 0.45 * e; p.earL.pitch += 0.4 * e; p.earR.splay += 0.45 * f; p.earR.pitch += 0.4 * f; };
    const stand = (t) => { const p = make({ pelvis: { y: 25.5, z: -15 }, chest: { y: 27.5 + 0.35 * sin(t * 2.1), z: 13 }, head: { y: 50.5 + 0.35 * sin(t * 2.1), z: 23 } }, t); p.eyes.open = blink(t); flick(p, t); p.dog.wing = 0.36 + 0.03 * sin(t * 2.1); return p; };
    const seat = (t) => { const p = make({ pelvis: { y: 13.5, z: -9 }, chest: { y: 29, z: 5 }, head: { y: 54, z: 13 } }, t); setLeg(p, 'legFL', 7.5, 0, 14.5); setLeg(p, 'legFR', -7.5, 0, 14.5); setLeg(p, 'legBL', 13.5, 0, 3); setLeg(p, 'legBR', -13.5, 0, 3); p.eyes.open = blink(t); flick(p, t); p.dog.wing = 0.32; if (up > 0) p.tail.lift = 0.05; if (big) p.head.z += 7; return p; };
    const erect = (t) => { const p = make({ pelvis: { y: 13.5, z: -5 }, chest: { y: 37, z: 0 }, head: { y: 62, z: 8 } }, t); setLeg(p, 'legFL', 9, 27, 14, 0.7); setLeg(p, 'legFR', -9, 27, 14, 0.7); setLeg(p, 'legBL', 12, 0, 8); setLeg(p, 'legBR', -12, 0, 8); p.eyes.open = blink(t); flick(p, t); if (up > 0) p.tail.lift = 0.05; if (big) p.head.z += 9; return p; };
    const folded = (t) => { const b = sin(t * 1.7), p = make({ pelvis: { y: 12, z: -14 }, chest: { y: 14 + 0.5 * b, z: 11 }, head: { y: 40 + 0.5 * b, z: 21 } }, t); setLeg(p, 'legFL', 10, 0, 17, 1); setLeg(p, 'legFR', -10, 0, 17, 1); setLeg(p, 'legBL', 14, 0, -4); setLeg(p, 'legBR', -14, 0, -4); p.eyes.open = blink(t); flick(p, t); return p; };
    const sphinx = (t) => { const p = folded(t); p.head.y = 35; p.head.z = 23; setLeg(p, 'legFL', 9, 0, 32); setLeg(p, 'legFR', -9, 0, 32); return p; };
    const side = (t) => { const b = sin(t * 1.7), p = make({ root: { roll: 1.25, pivotY: 14, y: -1 }, pelvis: { y: 17, z: -14 }, chest: { y: 17 + 0.6 * b, z: 12 }, head: { y: 23, z: 32, roll: 0.1 } }, t); setLeg(p, 'legFL', 9, 4, 25, 0.3); setLeg(p, 'legFR', -9, 6, 23, 0.3); setLeg(p, 'legBL', 9, 4, -26, 0.2); setLeg(p, 'legBR', -9, 6, -24, 0.2); return p; };
    const chew = (p, t, a = 1) => { p.dog.jaw = max(p.dog.jaw, 0.17 * a * max(0, sin(t * 6.4))); p.head.roll += 0.05 * a * sin(t * 6.4 + 1); p.head.x += 0.7 * a * sin(t * 6.4); };
    const mid = {}; for (const n of ['walk', 'run']) { mid[n] = {}; for (const l of LEGS) { let a = 1e9, b = -1e9; for (let i = 0; i < 40; i++) { const z = Lib.clips[n].pose(i / 40)[l].z; a = min(a, z); b = max(b, z); } mid[n][l] = (a + b) / 2; } }
    const gait = (n, ph, t) => {
      const p = make(Lib.clips[n].pose(frac(ph)), t), run = n === 'run', b = sin(ph * TAU * 2); p.eyes.happy = 0; p.eyes.open = blink(t); p.root.y = p.root.y || 0;
      for (const l of LEGS) { p[l].z = mid[n][l] + (p[l].z - mid[n][l]) * k; p[l].y *= k * (fam === 'horse' ? 1.5 : 1.1); }
      if (fam === 'ox' || fam === 'horse' || fam === 'goat' || fam === 'pig') { p.head.y += (run ? 2.4 : 1.8) * b; p.head.z += run ? 3 : 0; swish(p, t, 0.3, run ? 1.6 : 0.8, run ? 0.55 : 0.1); p.dog.flop = (run ? 0.8 : 0.2) * (0.6 + 0.4 * b); p.dog.bell = sin(ph * TAU * 2); if (run && fam !== 'pig') p.root.y += 3.4 * max(0, sin(ph * TAU)); }
      else if (fam === 'cat') { const slink = run ? 0 : 1; p.pelvis.y -= 1.5 * slink; p.chest.y -= 2.5 * slink; p.head.y -= 9 * slink; p.head.z += 5; p.chest.roll = 0.1 * slink * sin(ph * TAU); p.pelvis.roll = -0.1 * slink * sin(ph * TAU); swish(p, t, 0.32, run ? 1.4 : 0.6, run ? 0.1 : -0.15); if (run) { p.head.y -= 5; p.root.y += (species === 'cheetah' ? 5 : 3) * max(0, sin(ph * TAU)); } }
      else if (fam === 'rat') { p.head.y -= run ? 4 : 2; p.head.z += 2; swish(p, t, 0.3, run ? 3 : 1.4); p.pelvis.roll = 0.08 * sin(ph * TAU); if (run) { p.earL.pitch = p.earR.pitch = 0.5; p.root.y += 2 * max(0, b); } }
      else if (fam === 'ape') { p.head.y += 1.5 * b; p.chest.roll = 0.09 * sin(ph * TAU); p.pelvis.roll = -0.07 * sin(ph * TAU); swish(p, t, 0.3, 0.9); if (run) p.root.y += 4 * max(0, sin(ph * TAU)); }
      else if (run) return fly(t, 1); else { p.dog.wing = 0.42 + 0.06 * b; p.dog.flap = 0.12 * b; p.head.y += 1.6 * b; swish(p, t, 0.35, 0.8); }
      return p;
    };
    // the western dragon leaves the ground
    const beat = (p, t, hz, amp = 1) => { const w = sin(t * TAU * hz); p.dog.wing = 1; p.dog.flap = w * amp; return cos(t * TAU * hz); };
    const fly = (t, fast) => { const p = make({ pelvis: { y: 27, z: -16 }, chest: { y: 31, z: 12 }, head: { y: 50, z: 29, pitch: 0.04 } }, t), c = beat(p, t, fast ? 2.3 : 2); p.root.y = 25 - 3.4 * c; p.root.pitch = fast ? 0.1 : -0.12; p.root.pivotY = 27; setLeg(p, 'legFL', 9, 9, 6, 0.8); setLeg(p, 'legFR', -9, 9, 6, 0.8); setLeg(p, 'legBL', 9, 8, -29, 0.5); setLeg(p, 'legBR', -9, 8, -29, 0.5); p.tail.ground = 0; p.tail.lift = 0; p.tail.curlUp = 0.35; p.tail.wave = 0.35; p.tail.phase = t * 9; p.eyes.open = blink(t); return p; };
    // reactions --------------------------------------------------------------------------------
    const S = (n) => (n === 'left' ? 1 : -1);
    const reachOut = (p, s, e, y, z, x = 4) => { const l = p[s > 0 ? 'legFL' : 'legFR']; l.x = mix(l.x, s * x, e); l.y = mix(l.y, y * mix(1, B.h, 0.6), e); l.z = mix(l.z, z, e); l.curl = mix(l.curl, 0.1, e); p.chest.y += 2 * e; };
    const toss = (p, s, e) => { p.head.roll += -s * 0.42 * e; p.head.yaw += s * 0.34 * e; p.head.y += 3 * e; p.head.z += 5 * e; p.head.pitch -= 0.1 * e; p.dog.bell += s * e; };
    const give = (p, w, e) => {
      const s = S(w); p.earL.pitch += 0.2 * e; p.earR.pitch += 0.2 * e;
      if (fam === 'ox' || fam === 'goat') { toss(p, s, e); if (fam === 'goat') p.root.z += 5 * e; }
      else if (fam === 'pig') { toss(p, s, e * 0.8); p.head.y += 3 * e; p.dog.jaw = max(p.dog.jaw, 0.2 * e); }
      else if (fam === 'cat' || fam === 'dragon') { reachOut(p, s, e, 25, 40, 1 - 9 * e); p.head.roll += s * 0.12 * e; p.dog.jaw = max(p.dog.jaw, 0.3 * e); if (fam === 'dragon') p.dog.wing = mix(p.dog.wing, 0.7, e); }
      else if (fam === 'horse') { reachOut(p, s, e, 17, 28, 8); p.head.pitch += 0.1 * e; p.head.y -= 2 * e; }
      else if (fam === 'ape') { reachOut(p, s, e, 44, 34, 11); p.dog.jaw = max(p.dog.jaw, 0.3 * e); p.eyes.happy = e > 0.6 ? 1 : p.eyes.happy; }
      else if (species === 'capybara') { p.head.yaw += s * 0.3 * e; p.head.z += 4 * e; p.eyes.happy = e > 0.5 ? 1 : 0; }
      else { reachOut(p, s, e, 22, 28, 5); p.head.z += 2 * e; }
    };
    const pounce = (p, e, land) => {
      const f = ['legFL', 'legFR'];
      if (fam === 'horse' || fam === 'goat') { p.root.pivotY = 22; p.root.pitch -= 0.62 * e; p.root.y += 6 * e; for (const [i, l] of f.entries()) { p[l].y += 21 * e + 4 * e * i; p[l].z += 6 * e; p[l].curl = 0.7 * e; } p.head.pitch += (fam === 'goat' ? 0.95 : 0.35) * e + 0.4 * land * (fam === 'goat' ? 1 : 0); p.dog.magic = max(p.dog.magic, e); }
      else if (fam === 'ox' || species === 'boar') { p.head.y -= 13 * e - 4 * land; p.head.pitch += 0.55 * e; p.head.z += 6 * e; p.root.z += 15 * e; p.chest.y -= 5 * e; p.dog.bristle = e; }
      else if (fam === 'ape') { p.root.y += 12 * e; p.chest.y += 10 * e; p.head.y += 11 * e; for (const [i, l] of f.entries()) { const s = i ? -1 : 1; p[l].x = mix(p[l].x, s * 7, e); p[l].y = mix(p[l].y, 50, e); p[l].z = mix(p[l].z, 25, e); } p.dog.jaw = max(p.dog.jaw, 0.6 * e); p.pelvis.y -= 3 * land; }
      else if (fam === 'dragon') { p.dog.wing = mix(p.dog.wing, 1, max(e, land)); p.dog.flap = mix(1, -1, land) * max(e, land); p.root.y += 12 * e; p.chest.y += 5 * e; }
      else { const h = fam === 'cat' ? 1 : 1.2; p.root.y += 10 * e * h; p.chest.y += 8 * e; p.head.y += 6 * e; p.head.z += 3 * e; for (const l of f) { p[l].y += 15 * e; p[l].z += 14 * e; } p.pelvis.y -= 3 * land; p.chest.y -= 6 * land; p.head.y -= 5 * land; p.dog.jaw = max(p.dog.jaw, fam === 'cat' ? 0.4 * e : 0); }
      p.dog.flop += 0.8 * e;
    };
    const shudder = (p, t, e) => { const f = t * TAU * 6; p.head.roll += 0.42 * e * sin(f); p.chest.roll += 0.24 * e * sin(f - 0.8); p.pelvis.roll += 0.26 * e * sin(f - 1.7); p.head.x += 2 * e * sin(f); p.tail.side += 0.6 * e * sin(f - 2.6); p.dog.flop += e * (0.7 + 0.6 * sin(f)); p.dog.bell += e * sin(f); if (e > 0.5) p.eyes.open = 0; };
    const cry = (p, e, t) => { // roar, moo, neigh ...
      const J = { cat: 1, dragon: 1, ox: 0.6, horse: 0.62, goat: 0.6, ape: 0.75, pig: 0.55, rat: 0.45 }[fam] * (species === 'cheetah' ? 0.55 : 1); p.dog.jaw = max(p.dog.jaw * (1 - e), J * e); p.dog.tongue = fam === 'goat' ? 0.5 * e : 0; p.mouth.open = max(p.mouth.open, 0.9 * J * e);
      if (fam === 'cat') { p.head.y += 2 * e; p.head.z += 7 * e; p.head.pitch -= 0.16 * e; p.head.roll += 0.03 * e * sin(t * 60); p.chest.y -= 2 * e; p.earL.pitch += 0.6 * e; p.earR.pitch += 0.6 * e; p.eyes.open = mix(p.eyes.open, 0.62, e); p.dog.flop += e; }
      else if (fam === 'ox') { p.head.y += 5 * e; p.head.z += 5 * e; p.head.pitch -= 0.34 * e; p.earL.pitch += 0.4 * e; p.earR.pitch += 0.4 * e; }
      else if (fam === 'horse') { pounce(p, 0.55 * e, 0); p.head.pitch -= 0.36 * e; p.head.roll += 0.12 * e * sin(t * 24); p.dog.flop += 0.8 * e; }
      else if (fam === 'goat') { p.head.pitch -= 0.26 * e; p.head.y += 3 * e; p.head.z += 3 * e; p.head.roll += 0.05 * e * sin(t * 46); p.eyes.open = mix(p.eyes.open, 0.4, e); }
      else if (fam === 'pig') { p.head.pitch -= 0.3 * e; p.head.y += 4 * e; p.dog.bristle = e; p.chest.y += 1.4 * e * sin(t * 30); }
      else if (fam === 'rat') { p.head.y += 4 * e; p.head.pitch -= 0.3 * e; }
      else if (fam === 'dragon') { p.head.z += 6 * e; p.head.pitch += 0.02 * e; p.dog.fire = ss(0.35, 0.8, e); p.dog.wing = mix(p.dog.wing, 0.85, e); p.dog.flap = 0.4 * e; p.chest.y += 2 * e; }
    };
    const thump = (t) => { // the gorilla beats its chest, the chimp hoots with its arms up, the monkey bounces
      const p = erect(t), f = t * TAU * (species === 'gorilla' ? 5 : 3), a = sin(f); p.pelvis.y = 16; p.chest.y = 41; p.head.y = 64;
      if (species === 'gorilla') for (const s of [1, -1]) { const h = max(0, s * a); setLeg(p, s > 0 ? 'legFL' : 'legFR', s * mix(9, 25, h), 38, mix(17, 26, h), 0.85); }
      else { p.root.y = 7 * abs(sin(f / 2)); for (const s of [1, -1]) setLeg(p, s > 0 ? 'legFL' : 'legFR', s * (22 + 3 * a), 56 + 6 * s * a, 9, 0); }
      p.dog.jaw = 0.55 + 0.25 * abs(a); p.mouth.open = 0.6; p.head.pitch = -0.2; return p;
    };
    const belly = (t) => { const p = make({ root: { roll: PI - 0.3 + 0.1 * sin(t * 6), pivotY: 19, y: -4 }, pelvis: { y: 21, z: -14 }, chest: { y: 21, z: 11 }, head: { y: 24, z: 31, pitch: -0.25, roll: 0.12 * sin(t * 5) } }, t), w = t * 9; setLeg(p, 'legFL', 11, -1 + 3 * sin(w), 17, 0.75); setLeg(p, 'legFR', -11, -1 - 3 * sin(w), 17, 0.75); setLeg(p, 'legBL', 14, -4 + 4.5 * sin(w * 1.4), -17, 0.3); setLeg(p, 'legBR', -14, -4 - 4.5 * sin(w * 1.4), -17, 0.3); swish(p, t, 0.5, 1.6); if (up > 0) p.tail.lift = 0.06; p.eyes.happy = 1; p.dog.wing = 0.6; if (fam === 'ape') p.dog.jaw = 0.4 + 0.3 * abs(sin(t * 14)); if (fam === 'pig') p.dog.mud = 1; return p; };
    const love = (p, t) => { p.eyes.happy = 1; p.fx.hearts = 1; p.fx.phase = frac(t / 2.4); return p; };
    const hop = (t, hz = 1.5, high = 17) => { const u = frac(t * hz), a = sin(PI * clamp((u - 0.14) / 0.72, 0, 1)), g0 = 1 - ss(0, 0.12, u) + ss(0.88, 1, u), p = stand(t); p.root.y = high * a; p.pelvis.y -= 4 * g0; p.chest.y -= 4 * g0; p.head.y += 3 * a - 5 * g0; p.head.yaw = 0.3 * sin(t * 4); p.root.pitch = 0.2 * sin(t * hz * TAU); p.root.pivotY = 22; for (const l of LEGS) p[l].y += 3 * a; p.dog.flop = a; swish(p, t, 0.4, 2, 0.4); return p; };
    const prance = (t) => { const p = stand(t), f = t * TAU * 1.7; p.root.y = 3 * abs(sin(f)); p.head.y += 2 * sin(f * 2); p.head.pitch = 0.16 + 0.1 * sin(f * 2); for (const [l, o] of [['legFL', 0], ['legBR', 0], ['legFR', PI], ['legBL', PI]]) { const h = max(0, sin(f + o)); p[l].y += 13 * h; p[l].curl = 0.8 * h; if (l[3] === 'F') p[l].z += 4 * h; } p.dog.flop = 0.4 + 0.4 * sin(f * 2); swish(p, t, 0.4, 1.2, 0.5); p.dog.magic = 1; return p; };
    const buck = (t) => { const f = t * TAU * 1.5, a = sin(f), p = stand(t); p.root.pivotY = 24; p.root.pitch = 0.42 * a; p.root.y = 7 * abs(cos(f)); if (a > 0) { for (const [l, s] of [['legBL', 1], ['legBR', -1]]) { p[l].y += 26 * a; p[l].z -= 17 * a; p[l].x += s * 3 * a; } p.head.pitch += 0.3 * a; } else for (const l of ['legFL', 'legFR']) { p[l].y -= 17 * a; p[l].z -= 4 * a; p[l].curl = -0.6 * a; } p.dog.flop = 0.5 + 0.5 * a; p.head.roll = 0.14 * sin(f * 1.5); swish(p, t, 0.7, 1.6, 0.8); return p; };
    const dizzy = (p, t, e) => { p.head.roll += 0.3 * e * sin(t * 6.5); p.head.x += 4 * e * sin(t * 6.5 + 0.4); p.chest.roll += 0.1 * e * sin(t * 6.5 - 0.5); p.eyes.dizzy = e > 0.15 ? 1 : 0; p.eyes.phase = t * 5; p.fx.stars = e; p.fx.phase = frac(t / 1.4); return p; };
    const daze = () => (fam === 'ox' || fam === 'horse' || fam === 'goat' ? folded : seat);
    const wild = (t) => { // first the storm, then stars
      const e = 1 - ss(3, 3.45, t), after = dizzy(daze()(t), t, e); let p;
      if (fam === 'ox' || fam === 'horse') p = buck(t);
      else if (species === 'goat') { // scared stiff: over it goes, legs like sticks
        const a = ss(0.25, 0.6, t) * (1 - ss(2.7, 3.1, t)); p = stand(t); p.root.pivotY = 9; p.root.roll = 1.45 * a; p.root.y = 3 * a + 10 * hump(t, 0, 0.12, 0.14, 0.3); for (const [l, x, z] of [['legFL', 10, 27], ['legFR', -10, 27], ['legBL', 10, -27], ['legBR', -10, -27]]) { p[l].x = mix(p[l].x, x, a); p[l].z = mix(p[l].z, z, a); } p.head.y += 3 * a; p.eyes.dizzy = a > 0.5 ? 1 : 0; p.eyes.phase = t * 4; p.fx.stars = a; p.fx.phase = frac(t / 1.4); return p;
      }
      else if (fam === 'ape' || species === 'hamster') p = somersault(t, 0.62);
      else if (fam === 'dragon') { p = fly(t, 1); p.root.roll = TAU * 2 * ss(0.1, 1.8, t); p.root.y += 6; }
      else { p = gait('run', t * 3.2, t); p.root.yaw = TAU * 3 * (t < 1.9 ? pow(t / 1.9, 1.15) : 1); p.head.x += 12; p.head.yaw = 0.8; p.pelvis.x += 4; p.tail.side = 1; p.tail.curlSide = 0.9; }
      return blend(p, after, ss(1.75, 2.1, t));
    };
    const somersault = (t, T = 0.8) => { const u = frac(t / T), p = make({ pelvis: { y: 20, z: -9 }, chest: { y: 24, z: 7 }, head: { y: 38, z: 15, pitch: 0.7 } }, t); p.root.pivotY = 24; p.root.pitch = TAU * ss(0.05, 0.95, u); p.root.y = 5 + 14 * sin(PI * u); setLeg(p, 'legFL', 9, 10, 21, 0.8); setLeg(p, 'legFR', -9, 10, 21, 0.8); setLeg(p, 'legBL', 10, 8, 4, 0.6); setLeg(p, 'legBR', -10, 8, 4, 0.6); p.tail.ground = 0; p.tail.curlUp = 2.4; return p; };
    const pawing = (t) => { const f = t * TAU * 1.5, a = max(0, sin(f)), p = stand(t); p.head.y -= fam === 'horse' ? 9 : 13; p.head.z += 5; p.head.pitch = 0.4; p.chest.y -= 2; p.legFL.y = 10 * a; p.legFL.z = 21 + 11 * cos(f); p.legFL.curl = 0.5 * a; p.dog.dig = 0.75; p.dog.digPhase = frac(t * 1.5); p.dog.bristle = 1; swish(p, t, 0.6, 1.2, 0.35); return p; };
    const digging = (t) => { const f = t * TAU * 4.2, p = make({ pelvis: { y: 27, z: -14 }, chest: { y: 18.5 + sin(f * 2), z: 11 }, head: { y: 31 + 1.4 * sin(f * 2), z: 28, pitch: 0.38 } }, t); for (const [l, s, o] of [['legFL', 1, 0], ['legFR', -1, PI]]) { const a = f + o; setLeg(p, l, s * 6.5, max(0, sin(a)) * 9, 27 + 7 * cos(a), 0.35 * max(0, sin(a))); } swish(p, t, 0.4, 3); p.dog.dig = 0.8; p.dog.digPhase = frac(t * 2.1); return p; };
    const claws = (t) => { const f = t * TAU * 1.7, p = make({ pelvis: { y: 29, z: -15 }, chest: { y: 15, z: 8 }, head: { y: 33, z: 20, pitch: -0.1 } }, t); for (const [l, s, o] of [['legFL', 1, 0], ['legFR', -1, PI]]) setLeg(p, l, s * 9, 3 * max(0, sin(f + o)), 33 + 7 * cos(f + o), 0.1); p.chest.roll = 0.08 * cos(f); swish(p, t, 0.4, 0.9, 0.3); p.eyes.open = 0.5; p.dog.dig = 0.4; p.dog.digPhase = frac(t * 1.7); return p; };
    const rooting = (t) => { const p = stand(t), f = t * TAU * 1.4; p.head.y = 27 + 2.4 * sin(f); p.head.z = 31 + 2.6 * cos(f); p.head.pitch = 0.42 - 0.24 * sin(f); p.head.yaw = 0.22 * sin(t * 2.3); p.chest.y -= 6; p.dog.dig = 0.7; p.dog.digPhase = frac(t * 1.6); swish(p, t, 0.6, 2); return p; };
    const wheelRun = (t) => { const p = gait('run', t * 3.6, t); p.root.y = 2; p.dog.wheel = ss(0, 0.2, t); p.dog.wheelTurn = -t * 8; return p; };
    const soak = (t) => { const p = folded(t); p.root.y = -2; p.head.y = 38 + 0.8 * sin(t * 1.6); p.eyes.happy = 1; p.dog.bath = ss(0, 0.35, t); p.dog.yuzu = ss(0.2, 0.6, t); return p; };
    const hover = (t) => { const p = fly(t, 0); p.head.yaw = 0.3 * sin(t * 1.7); return p; };
    // hanging from the pointer by one hand
    const dangle = (t) => { const w = sin(t * 3.1), p = make({ pelvis: { y: 20, z: -3, x: 2 * w }, chest: { y: 40, z: 0 }, head: { y: 58, z: big ? 21 : 10, x: big ? -9 : -5, roll: 0.12 * w, yaw: 0.2 } }, t); p.root.y = 16; p.root.roll = 0.14 * w; p.root.pivotY = 80; setLeg(p, 'legFL', 11, 78, 4, 0.8); setLeg(p, 'legFR', -19, 26 + 5 * w, 9, 0.3); setLeg(p, 'legBL', 8, 0 + 3 * w, 5 + 5 * w, 0.4); setLeg(p, 'legBR', -8, 3 - 3 * w, 4 - 6 * w, 0.4); p.dog.hand = 'legFL'; p.dog.jaw = 0.25; p.tail.ground = 0; swish(p, t, 0.4, 0.6); p.eyes.open = blink(t); return p; };
    const carry = (p, t) => { if (fam === 'ape') return dangle(t); if (fam === 'dragon') { const q = fly(t, 0); q.dog.jaw = 0.2; return q; } p.dog.jaw = 0.18; p.dog.tongue = 0; p.dog.magic = 1; p.head.pitch = 0.08; p.head.roll = 0.08 * sin(t * 6); p.eyes.open = 1; };
    // idling ------------------------------------------------------------------------------------
    const look = (t) => 0.34 * hump(t % 7, 1, 1.4, 2.6, 3) - 0.34 * hump(t % 7, 4, 4.4, 5.6, 6);
    const idle = (t) => { const p = stand(t); p.head.yaw = look(t); swish(p, t, fam === 'cat' ? 0.34 : 0.26, fam === 'pig' ? 1.6 : fam === 'rat' ? 0.7 : 0.45, fam === 'cat' ? 0.3 : 0); if (grazer || species === 'capybara') chew(p, t, hump(t % 7, 0.2, 0.6, 3.6, 4)); if (species === 'mouse' || species === 'hamster') { p.head.y += 0.5 * sin(t * 24) * hump(t % 3, 0.6, 0.8, 1.7, 2); } if (fam === 'dragon') p.dog.flap = 0.08 * sin(t * 2); if (fam === 'ape') { p.chest.roll = 0.04 * sin(t * 1.3); p.head.roll = 0.08 * sin(t * 1.1); } return p; };
    const graze = (t) => { const p = stand(t), e = hump(t, 0, 0.5, 3.3, 3.9); p.head.y = mix(p.head.y, 24 + 1.2 * sin(t * 5), e); p.head.z += 9 * e; p.head.pitch = 0.6 * e; p.head.yaw = 0.24 * e * sin(t * 1.4); p.chest.y -= 4 * e; chew(p, t, e); swish(p, t, 0.34, 0.6, 0.1); return p; };
    const munch = (t) => { const p = erect(t), n = sin(t * 17), up1 = species === 'mouse' || species === 'hamster' ? 1 : 0; for (const [l, s] of [['legFL', 1], ['legFR', -1]]) setLeg(p, l, s * 3.4, up1 ? 34 + n * 0.8 : 30 + n, up1 ? 20 : big ? 33 : 25, 0.8); p.head.pitch = 0.16; p.head.y = 57 + 0.5 * n; p.dog.jaw = 0.12 + 0.1 * n; if (up1) { p.dog.seed = 1 - 0.55 * ss(0.4, 2.6, t); p.dog.cheeks = ss(0.6, 2.4, t); } else p.dog.food = 1; return p; };
    const wash = (t) => { const p = erect(t), f = t * TAU * 2.6; for (const [l, s] of [['legFL', 1], ['legFR', -1]]) setLeg(p, l, s * (9 + 2 * cos(f)), 45 + 8 * sin(f), 17, 0.6); p.head.pitch = 0.24 + 0.1 * sin(f); p.head.y = 57; p.eyes.open = 0; return p; };
    const scratch = (t) => { const p = seat(t), f = t * TAU * 3; if (fam === 'ape') { p.chest.y = 33; p.head.y = 57; setLeg(p, 'legFL', 23, 50 + 3 * sin(f), 8, 0.6); p.head.roll = -0.2; p.head.yaw = 0.2; p.eyes.open = 0.6; } return p; };
    const sitting = (t) => { if (species === 'capybara') { const p = seat(t); p.dog.yuzu = 1; p.eyes.happy = 1; return p; } if (fam === 'rat') return munch(t % 4); if (grazer) { const p = folded(t); chew(p, t); p.head.yaw = look(t) * 0.7; swish(p, t, 0.2, 0.4, 0.4); return p; } if (fam === 'ape') { const p = t % 6 < 3 ? munch(t) : blend(munch(t), scratch(t), ss(3, 3.4, t % 6)); return t % 6 > 5.6 ? blend(p, munch(t), ss(5.6, 6, t % 6)) : p; } const p = seat(t); p.head.yaw = look(t); swish(p, t, 0.5, 0.4, 0); if (fam === 'cat') { p.tail.curlSide = 1.6; p.tail.side = 0.7; p.tail.lift = 0; } return p; };
    const asleep = (t) => {
      const b = sin(t * TAU / 3.8); let p;
      if (fam === 'horse') { p = stand(t); p.head.y = 37 + 0.8 * b; p.head.z = 29; p.head.pitch = 0.34; p.legBR.y = 3.4; p.legBR.z += 5; p.legBR.curl = 0.5; p.pelvis.roll = 0.07; p.earL.splay = p.earR.splay = 0.5; }
      else if (species === 'pig' || species === 'boar') { p = side(t); p.dog.jaw = 0.1 + 0.08 * b; }
      else if (fam === 'cat') { p = sphinx(t); p.head.y = 19 + 0.4 * b; p.head.z = 34; p.head.roll = 0.1; p.pelvis.roll = 0.2; p.tail.side = 0.8; p.tail.curlSide = 1.2; p.tail.lift = 0; }
      else if (fam === 'ape') { p = seat(t); p.pelvis.y = 12; p.chest.y = 25 + 0.6 * b; p.chest.z = 3; p.head.y = 41 + 0.8 * b; p.head.z = big ? 25 : 17; p.head.pitch = big ? 0.3 : 0.5; p.head.roll = 0.14; setLeg(p, 'legFL', 8, 9, 20, 0.6); setLeg(p, 'legFR', -8, 7, 21, 0.6); }
      else if (fam === 'rat' && species !== 'capybara') { p = folded(t); p.pelvis.z = -8; p.chest.z = 5; p.chest.y = 13 + 0.7 * b; p.head.y = 22 + 0.7 * b; p.head.z = 15; p.head.pitch = 0.35; p.tail.side = 1.1; p.tail.curlSide = 1.6; setLeg(p, 'legFL', 6, 0, 13, 0.6); setLeg(p, 'legFR', -6, 0, 13, 0.6); }
      else { p = folded(t); p.head.y = 20 + 0.6 * b; p.head.z = 31; p.head.roll = 0.08; if (fam === 'dragon') { p.head.x = 9; p.head.yaw = 0.5; p.tail.side = 1.2; p.tail.curlSide = 1.6; p.dog.wing = 0.2; } }
      p.eyes.open = 0; p.eyes.happy = 0; p.earL.splay = p.earR.splay = 0; p.fx.zzz = 1; p.fx.phase = frac(t / 3.8); return p;
    };
    const lay = (t) => { const q = asleep(t); q.fx.zzz = 0; q.eyes.open = 1 - ss(0.9, 1.7, t); const half = fam === 'horse' ? stand(t) : fam === 'ape' ? seat(t) : folded(t); return blend(blend(stand(t), half, ss(0, 0.7, t)), q, ss(0.8, 1.7, t)); };
    const yawn = (t) => { const p = seat(t), e = hump(t, 0.2, 0.9, 1.7, 2.3); p.head.pitch = -0.5 * e; p.dog.jaw = e; p.dog.tongue = 0.7 * e; p.dog.tongueSide = 0.2; p.eyes.open = min(p.eyes.open, 1 - e); p.earL.pitch = p.earR.pitch = 0.5 * e; swish(p, t, 0.3, 0.4); return p; };
    const lick = (t) => { const p = seat(t), n = sin(t * TAU * 1.5), e = hump(t, 0.1, 0.4, 2.8, 3.1); reachOut(p, 1, e, 42, 27, 6); p.head.y -= 5 * e; p.head.x = 3 * e; p.head.pitch = (0.24 + 0.14 * n) * e; p.dog.jaw = 0.25 * e; p.dog.tongue = (0.6 + 0.4 * n) * e; p.eyes.open = 1 - e; return p; };
    const stalk = (t) => { const p = make({ pelvis: { y: 21 + 1.4 * sin(t * 17) * hump(t, 1.2, 1.5, 2.2, 2.4), z: -14, x: 1.8 * sin(t * 17) * hump(t, 1.2, 1.5, 2.2, 2.4) }, chest: { y: 13, z: 11 }, head: { y: 24, z: 28 } }, t); setLeg(p, 'legFL', 10, 0, 23); setLeg(p, 'legFR', -10, 0, 23); swish(p, t, 0.6, 1.4, -0.2); p.earL.pitch = p.earR.pitch = 0.2; const j = hump(t, 2.3, 2.5, 2.55, 2.8); p.root.y = 15 * j; p.chest.y += 10 * j; p.head.y += 9 * j; for (const l of ['legFL', 'legFR']) { p[l].y += 12 * j; p[l].z += 12 * j; } return blend(p, stand(t), ss(2.7, 3.1, t)); };
    const swat = (t) => { const p = stand(t); swish(p, t, 0.95, 1.5, 0.7); p.head.yaw = 0.9 * hump(t, 0.3, 0.7, 1.5, 1.9); p.head.roll = 0.14 * hump(t, 0.3, 0.7, 1.5, 1.9); return p; };
    const joy = (t) => {
      if (species === 'capybara') return love(soak(t), t); if (fam === 'rat') return love(wash(t), t); if (fam === 'horse') return love(prance(t), t); if (fam === 'goat') return love(hop(t), t);
      if (fam === 'ox') { const p = stand(t), f = t * TAU * 1.1; p.head.y += 3 * sin(f * 2); p.head.roll = 0.24 * sin(f); p.dog.tongue = 0.9; p.dog.jaw = 0.26; p.dog.tongueSide = sin(f); p.dog.bell = sin(f * 2); swish(p, t, 0.7, 1.1, 0.5); return love(p, t); }
      if (fam === 'dragon') { const p = fly(t, 0); p.root.yaw = TAU * ss(0.4, 2.6, t); return love(p, t); }
      return love(belly(t), t);
    };
    const joyful = (t, T) => { const a = species === 'capybara' || fam === 'rat' ? 0.4 : 0.3; return blend(blend(stand(t), joy(t), ss(0, a, t)), stand(t), ss(T - 0.4, T, t)); };
    const scrolling = species === 'hamster' ? wheelRun : species === 'capybara' ? (t) => { const p = soak(t); p.head.roll = 0.12 * sin(t * 6); return p; } : fam === 'rat' ? digging : fam === 'cat' ? claws : fam === 'goat' ? (t) => hop(t, 1.9, 19) : fam === 'ape' ? somersault : fam === 'pig' ? rooting : fam === 'dragon' ? hover : pawing;
    const say = (t, T) => { const e = hump(t, 0.04, 0.2, T - 0.4, T - 0.1); let p; if (fam === 'ape') p = blend(stand(t), thump(t), e); else { p = idle(t); p.dog.jaw = 0; p.head.yaw *= 1 - e; cry(p, e * (fam === 'goat' || fam === 'pig' || fam === 'rat' ? 0.62 + 0.38 * abs(sin(t * 9)) : 1), t); } p.fx.meow = e; p.fx.loud = 1; return p; };
    const sayT = fam === 'cat' || fam === 'ape' || fam === 'dragon' || fam === 'ox' ? 1.9 : 1.4;
    const oneTwo = (w) => (t) => { const p = idle(t); give(p, w, hump(t, 0, 0.16, 0.34, 0.6)); return p; };
    const reach = 23 + 21 + (B.snout ? B.snout.l : 0) * 0.62 + (B.headOut || 0) + (B.long || 0) * 0.45;
    // play: a ball comes hopping from side to side, and each time it is batted back
    const play = (sp, yaw, toy, t) => {
      const T = 0.92, u = frac(t / T), w = floor(t / T) % 2 ? 1 : -1, x = mix(-w, w, u) * 17, hopY = 6 + 30 * 4 * u * (1 - u), p = idle(t), e = 1 - ss(0, 0.26, u) + ss(0.8, 1, u), s = u < 0.5 ? -w : w; p.dog.jaw = 0; p.head.yaw = clamp(x * 0.026, -0.5, 0.5); p.head.pitch = 0.2 - 0.008 * hopY; p.head.roll = 0;
      if (fam === 'cat' || fam === 'rat' || fam === 'ape' || fam === 'dragon' || fam === 'horse') reachOut(p, s, e, fam === 'ape' ? 20 : 14, reach - 14, 13); else { p.head.y -= 9 * e; p.head.z += 3; p.head.yaw += s * 0.16 * e; } swish(p, t, 0.6, 1.4, 0.3); p.eyes.open = 1; p.root.yaw = yaw; return { pose: p, spot: { x, y: hopY, z: reach + 2, rot: t * 5 * w } };
    };
    const C = {
      idle: [7, true, idle], walk: [fam === 'horse' || fam === 'ox' ? 0.66 : 0.54, true, (t) => gait('walk', t / (fam === 'horse' || fam === 'ox' ? 0.66 : 0.54), t)], run: [species === 'cheetah' ? 0.32 : 0.42, true, (t) => gait('run', t / (species === 'cheetah' ? 0.32 : 0.42), t)], sit: [6, true, sitting],
      loading: [4, true, (t) => { const p = species === 'capybara' ? sitting(t) : grazer ? folded(t) : seat(t); if (grazer) chew(p, t); p.dog.yuzu = 0; p.spinner.alpha = 1; p.spinner.phase = frac(t * 1.1); return p; }],
      lieDown: [2.2, false, lay, 'sleep'], sleep: [7.6, true, asleep], wake: [1.9, false, (t) => { const p = blend(asleep(t), stand(t), ss(0.1, 0.8, t)); p.fx.zzz = 0; p.eyes.open = ss(0, 0.3, t); shudder(p, t, hump(t, 0.85, 1, 1.5, 1.75)); return p; }, 'idle'],
      pawLeft: [0.62, false, oneTwo('left'), 'idle'], pawRight: [0.62, false, oneTwo('right'), 'idle'], pawBoth: [0.7, false, (t) => { const p = idle(t); pounce(p, hump(t, 0.02, 0.2, 0.24, 0.42), hump(t, 0.36, 0.44, 0.48, 0.68)); return p; }, 'idle'],
      spinFall: [3.5, false, wild, 'idle'], purr360: [3.2, false, (t) => joyful(t, 3.2), 'idle'], stretch: [2.4, true, (t) => { const p = stand(t); return carry(p, t) || p; }], haul: [fam === 'ape' || fam === 'dragon' ? 2.4 : 0.54, true, (t) => { const p = fam === 'ape' || fam === 'dragon' ? stand(t) : gait('walk', t / 0.54, t); return carry(p, t) || p; }],
      meow: [sayT, false, (t) => say(t, sayT), 'idle'], roll: [species === 'hamster' ? 1 / 3.6 * 6 : fam === 'ape' ? 0.8 : fam === 'goat' ? 1 / 1.9 : 2, true, scrolling],
      shake: [1.1, false, (t) => { const p = stand(t); shudder(p, t, hump(t, 0, 0.12, 0.85, 1.1)); return p; }], graze: [3.9, false, graze], munch: [3.2, false, (t) => blend(blend(stand(t), munch(t), ss(0, 0.3, t)), stand(t), ss(2.9, 3.2, t))], wash: [2.8, false, (t) => blend(blend(stand(t), wash(t), ss(0, 0.3, t)), stand(t), ss(2.4, 2.8, t))], yawn: [2.6, false, yawn], lick: [3.2, false, lick], stalk: [3.1, false, stalk], swat: [2, false, swat],
      soak: [5, false, (t) => blend(blend(stand(t), soak(t), ss(0, 0.4, t)), stand(t), ss(4.6, 5, t))], hop: [1.8, false, (t) => hop(t, 1 / 0.6)], root: [3, false, (t) => blend(blend(stand(t), rooting(t), ss(0, 0.3, t)), stand(t), ss(2.7, 3, t))], thump: [2.2, false, (t) => blend(stand(t), thump(t), hump(t, 0, 0.25, 1.9, 2.2))], hover: [3.4, false, (t) => blend(blend(stand(t), hover(t), ss(0, 0.5, t)), stand(t), ss(2.9, 3.4, t))], paw: [2.2, false, (t) => blend(stand(t), pawing(t), hump(t, 0, 0.25, 1.9, 2.2))],
      sneeze: [1.5, false, (t) => { const p = stand(t), a = hump(t, 0.1, 0.6, 0.72, 0.8), b = hump(t, 0.74, 0.82, 0.92, 1.2); p.head.pitch = -0.4 * a + 0.3 * b; p.head.z -= 4 * a; p.eyes.open = 1 - max(a, b); p.dog.jaw = max(0.3 * a, 0.8 * b); p.dog.fire = 0.55 * b; return p; }],
    };
    const antics = { hamster: ['munch', 'wash', 'sit', 'roll', 'shake'], mouse: ['munch', 'wash', 'shake', 'roll'], capybara: ['soak', 'sit', 'graze', 'shake'], buffalo: ['graze', 'sit', 'swat', 'soak'], gaur: ['paw', 'graze', 'swat', 'sit'], yak: ['shake', 'graze', 'sit', 'swat'], cheetah: ['stalk', 'lick', 'yawn', 'sit'], lion: ['yawn', 'shake', 'lick', 'sit', 'meow'], goat: ['hop', 'graze', 'sit', 'shake'], sheep: ['graze', 'sit', 'hop', 'shake'], unicorn: ['purr360', 'graze', 'shake', 'swat'], horse: ['graze', 'shake', 'swat', 'paw'], monkey: ['sit', 'roll', 'munch', 'hop'], chimp: ['munch', 'thump', 'sit', 'roll'], gorilla: ['munch', 'thump', 'sit', 'yawn'], pig: ['root', 'sit', 'purr360', 'shake'], boar: ['root', 'paw', 'shake', 'sit'], eurodragon: ['hover', 'sneeze', 'sit', 'yawn', 'shake'] }[species] || (fam === 'ox' ? ['graze', 'sit', 'swat', 'shake'] : ['lick', 'yawn', 'stalk', 'sit', 'roll']);
    if (species === 'buffalo') antics[3] = 'shake';
    const back = 34 + (B.long || 0) * 0.5 + (B.noTail ? 0 : B.tail[0] * 0.8) + (fam === 'dragon' ? 40 : fam === 'ox' ? 24 : fam === 'horse' ? 18 : 0);
    const tune = fam === 'ox' ? { w: 14, z: 0.92, run: 215, pace: 3.4 } : fam === 'horse' ? { w: 19, z: 0.8, run: 210, pace: 4 } : fam === 'cat' ? { w: species === 'cheetah' ? 24 : 18, z: 0.86, run: species === 'cheetah' ? 170 : 195, pace: species === 'cheetah' ? 5.2 : 4.2 } : species === 'capybara' ? { w: 12, z: 1, run: 230, lazy: 8.6 } : fam === 'rat' ? { w: 22, z: 0.95, run: 170, pace: 6 } : fam === 'dragon' ? { w: 15, z: 0.8, run: 175, pace: 3 } : fam === 'pig' ? { w: 16, z: 0.84, run: 185, pace: 5 } : { w: 18, z: 0.8 };
    return pack(C, { give, pounce, carry, gait, stand, play, reach, tune: Object.assign(tune, { back }), antics, stride: { walk: Lib.strideLength.walk * k, run: Lib.strideLength.run * k } });
  }
  Mind.add(['mouse', 'hamster', 'capybara', 'buffalo', 'cow', 'dairycow', 'gaur', 'yak', 'tiger', 'panther', 'jaguar', 'leopard', 'cheetah', 'lion', 'eurodragon', 'horse', 'unicorn', 'goat', 'sheep', 'monkey', 'chimp', 'gorilla', 'pig', 'boar'], beastClips);

  // ================================================================ two legs and a beak
  function birdClips(species) {
    const B = Kit.SPECIES[species], L = B.leg, chick = species === 'chick', ostrich = species === 'ostrich', showy = species === 'peacock' || species === 'turkey', stride = { walk: L * 1.5 + 8, run: L * 2.6 + 12 }, low = B.head[1] + L + B.body[1] * 0.86; // height of the head at rest
    const make = (t) => { const p = CP.make({}); p.bird = Object.assign(Kit.kit.birdRest(), { t, egg: 0 }); if (species === 'turkey') p.bird.fan = 0; return p; };
    const stand = (t) => { const p = make(t), b = p.bird; b.y = 0.3 * sin(t * 2.4); p.eyes.open = blink(t, 3.1); return p; };
    const jerk = (t, seq, every) => { const u = t / every, i = floor(u), v = ss(0, 0.16, frac(u)), n = seq.length; return mix(seq[(i % n + n) % n], seq[((i + 1) % n + n) % n], v); }; // birds move their heads in quick jumps
    const idle = (t) => { const p = stand(t), b = p.bird; b.hyaw = jerk(t, [0.1, 0.6, 0.5, -0.5, -0.2, 0.3, -0.7], 0.95); b.hroll = jerk(t, [0, 0.2, -0.25, 0, 0.3, -0.1], 1.35); b.hpitch = jerk(t, [0, 0.12, -0.1, 0.1], 1.15); return p; };
    const step = (b, ph, len, high, amount) => { for (const [f, o] of [['fl', 0], ['fr', 0.5]]) { const u = frac(ph + o), st = u < 0.55, z = st ? 0.5 - u / 0.55 : -0.5 + ss(0, 1, (u - 0.55) / 0.45), y = st ? 0 : sin(PI * (u - 0.55) / 0.45); b[f + 'z'] += z * len * amount; b[f + 'y'] += y * high * amount; } };
    const gait = (n, ph, t) => {
      const p = stand(t), b = p.bird, run = n === 'run', w = sin(ph * TAU), u = frac(ph * 2);
      step(b, ph, stride[n] * 0.55, run ? L * 0.55 + 3 : L * 0.36 + 2, 1); b.y += (run ? 2.4 : 1) * abs(w) - (run ? 1 : 0); b.roll = (chick ? 0.16 : 0.07) * w; b.x = 1.4 * w;
      if (run) { b.pitch = ostrich ? 0.08 : 0.22; b.hz = 4; b.wl = b.wr = chick ? 0.75 : ostrich ? 0.42 : 0.34; b.flap = sin(t * TAU * (chick ? 9 : 4)); b.hy = ostrich ? -2 + 2 * w : -1.5; }
      else b.hz = 3.4 * (u < 0.3 ? mix(-1, 1, ss(0, 0.3, u)) : mix(1, -1, (u - 0.3) / 0.7)); // the head stays put while the body walks on under it
      return p;
    };
    const flapping = (b, t, e, hz = 6) => { b.wl = max(b.wl, e); b.wr = max(b.wr, e); b.flap = mix(b.flap, sin(t * TAU * hz), e); };
    const peckAt = (p, e, x = 0) => { const b = p.bird; b.pitch += (ostrich ? 0.35 : 0.72) * e; b.hy -= (low - 14) * (ostrich ? 0.9 : 0.8) * e; b.hz += (ostrich ? 14 : 9) * e; b.hx += x * e; b.hpitch += 0.95 * e; b.hyaw *= 1 - e; b.hroll *= 1 - e; };
    const give = (p, w, e) => { const s = w === 'left' ? 1 : -1, b = p.bird; b.pitch += 0.42 * e; b.hz += 15 * e; b.hy -= 9 * e; b.hx += s * 7 * e; b.hyaw = mix(b.hyaw, s * 0.3, e); b.hpitch += 0.42 * e; b.beak = max(b.beak, 0.5 * e * (1 - e) * 4); b[s > 0 ? 'wr' : 'wl'] = max(b[s > 0 ? 'wr' : 'wl'], 0.4 * e); };
    const pounce = (p, e, land) => { const b = p.bird, h = ostrich ? 9 : 22; p.root.y += h * e; b.pitch -= 0.3 * e; b.wl = b.wr = max(b.wl, e, 0.5 * land); b.flap = mix(1, -1, e); b.fly += 0; b.tuck = max(b.tuck, 0.35 * e); b.y -= 2.5 * land; b.beak = max(b.beak, 0.7 * e); if (ostrich) { b.fly += 20 * e; b.flz += 16 * e; } };
    const show = (t) => { // peacock and turkey open their wheel, the others dance with drooping wings
      const p = stand(t), b = p.bird, w = sin(t * 5); b.fan = showy ? 1 : 0; b.puff = 1; b.y += 0.6 * abs(w); step(b, t * 1.3, 6, 3, 1); b.hyaw = 0.22 * sin(t * 2.2);
      if (showy) { b.wl = b.wr = 0.18; b.flap = -1; b.hz = -3; b.hroll = 0.1 * sin(t * 3); p.root.yaw = 0.3 * sin(t * 1.5) + 0.02 * sin(t * 20); } else { b.wl = 0.55 + 0.4 * w; b.wr = 0.55 - 0.4 * w; b.flap = ostrich ? 0.4 * w : -0.6; b.roll = 0.14 * w; b.x = 3 * w; p.root.yaw = species === 'rooster' ? TAU * frac(t / 2.6) : 0.4 * sin(t * 2.5); if (ostrich) { b.y -= 5; b.hx = 7 * w; b.hroll = -0.3 * w; } }
      p.eyes.happy = 1; return p;
    };
    // the peacock carries its wheel open while it stands about or strolls. e: how far; now and then the feathers rattle
    const flair = (p, e, t) => { const b = p.bird, r = ss(0.75, 1, e) * hump(t % 3.1, 0.9, 1.05, 1.7, 1.9); b.fan = max(b.fan, e * (1 - 0.03 * r * (1 + sin(t * 21)))); b.puff = max(b.puff, 0.8 * e); b.wl = max(b.wl, 0.17 * e); b.wr = max(b.wr, 0.17 * e); b.flap = mix(b.flap, -1, e); b.hz -= 2.4 * e; b.hroll += 0.08 * e * sin(t * 2.6); p.root.yaw = (p.root.yaw || 0) + e * (0.1 * sin(t * 1.3) + 0.02 * r * sin(t * 19)); return p; };
    const peacock = species === 'peacock';
    const cry = (t, T) => { const p = idle(t), b = p.bird, e = hump(t, 0.05, 0.3, T - 0.4, T - 0.08); b.hyaw *= 1 - e; b.hroll *= 1 - e;
      if (species === 'rooster') { b.pitch -= 0.36 * e; b.hy += 7 * e; b.hz += 1 * e; b.hpitch = -0.5 * e; b.wl = b.wr = 0.6 * hump(t, 0, 0.16, 0.4, 0.62); b.flap = sin(t * 40); b.puff = e; b.beak = e * (0.75 + 0.25 * sin(t * 30)); p.eyes.happy = 0; p.eyes.open = 1 - 0.8 * e; }
      else if (showy) { b.fan = e; b.puff = e; b.hy += 3 * e; b.hz += 4 * e; b.hroll = 0.1 * e * sin(t * 45); b.beak = e * (0.5 + 0.5 * abs(sin(t * 20))); }
      else { const k = abs(sin(t * (chick ? 13 : 9))); b.beak = e * k; b.hy += 2 * e * k; b.hz += 2 * e * k; b.pitch -= 0.08 * e; if (chick) flapping(b, t, 0.7 * e, 8); if (ostrich) { b.puff = e; b.wl = b.wr = 0.4 * e; } }
      p.mouth.open = 0; p.fx.meow = e; p.fx.loud = 1; return p; };
    const brood = (t) => { const p = idle(t), b = p.bird; b.tuck = 1; b.puff = 0.8 + 0.2 * sin(t * 2); b.hy -= ostrich ? 6 : 2; return p; };
    const asleep = (t) => { const s = sin(t * TAU / 3.6), p = stand(t), b = p.bird; b.tuck = 1; b.puff = 1 + 0.3 * s; b.y = 0.5 * s; if (ostrich) { b.hy = -(B.head[1] - 9); b.hz = 9; b.hpitch = 0.1; } else { b.hyaw = 2.3; b.hy = -B.head[1] * (chick ? 0.22 : 0.42); b.hz = -B.head[2] * 0.62; b.hx = 3; b.hpitch = 0.25; } p.eyes.open = 0; p.fx.zzz = 1; p.fx.phase = frac(t / 3.6); return p; };
    const scratchy = (t) => { const c = t % 2, p = stand(t), b = p.bird, a = sin(t * TAU * 2.6); if (c < 0.9) { const e = hump(c, 0, 0.12, 0.74, 0.9); b.pitch = 0.18 * e; b.flz = (2 + 11 * a) * e; b.fly = 5 * max(0, cos(t * TAU * 2.6)) * e; p.dog = { dig: 0.6 * e, digPhase: frac(t * 1.8) }; } else { p.dog = { dig: 0, digPhase: 0 }; peckAt(p, max(0, sin((c - 0.9) / 1.1 * TAU * 1.5)) ** 0.7); } return p; };
    const flutter = (t) => { const p = stand(t), b = p.bird; p.root.y = ostrich ? 3 : 10 + 3 * sin(t * TAU * 3); b.pitch = ostrich ? 0.1 : -0.32; b.hz += 5; b.hy -= 2; b.beak = 0.16; flapping(b, t, 1, ostrich ? 3 : 5); if (ostrich) step(b, t * 2.6, 22, 14, 1); else { b.fly = 5 + 3 * sin(t * 13); b.fry = 5 - 3 * sin(t * 13); b.flz = -4; b.frz = -4; } return p; };
    const panic = (t) => { const p = gait('run', t * 3.6, t), b = p.bird, e = 1 - ss(3, 3.4, t), q = brood(t); flapping(b, t, 0.9, 6); b.beak = abs(sin(t * 16)); p.root.yaw = TAU * 3 * (t < 1.9 ? pow(t / 1.9, 1.15) : 1); p.root.x = 9 * sin(t * 7) * (1 - ss(1.6, 2, t)); q.bird.hroll = 0.35 * e * sin(t * 6.5); q.bird.hyaw = 0; q.bird.hx = 4 * e * sin(t * 6.5); q.bird.tuck = ss(1.8, 2.2, t) * (1 - ss(3, 3.4, t)); q.eyes.dizzy = e > 0.15 ? 1 : 0; q.eyes.phase = t * 5; q.fx.stars = e; q.fx.phase = frac(t / 1.4); return blend(p, q, ss(1.75, 2.15, t)); };
    const preen = (t) => { const p = stand(t), b = p.bird, e = hump(t, 0, 0.35, 2.3, 2.7), n = sin(t * TAU * 3); b.wr = 0.45 * e; b.hyaw = -1.9 * e; b.hy = -B.head[1] * 0.3 * e + n * e; b.hz = -6 * e; b.hx = -5 * e; b.hpitch = 0.5 * e; b.beak = 0.2 * e * abs(n); p.eyes.open = 1 - 0.8 * e; return p; };
    const shake = (t) => { const p = stand(t), b = p.bird, e = hump(t, 0, 0.12, 0.8, 1.1), f = t * TAU * 7; b.puff = 2.2 * e; b.roll = 0.16 * e * sin(f); b.hroll = 0.5 * e * sin(f + 1); b.wl = b.wr = 0.25 * e; if (e > 0.5) p.eyes.open = 0; return p; };
    const bury = (t) => { const p = stand(t), b = p.bird, e = hump(t, 0.1, 0.8, 3.2, 3.8); b.pitch = 0.62 * e; b.hy = -(low - 1) * 0.985 * e; b.hz = 19 * e; b.hpitch = 1.35 * e; b.bury = ss(0.8, 1, e); b.fan = 0.6 * e * abs(sin(t * 6)); b.roll = 0.05 * e * sin(t * 9); return p; };
    const lay = (t) => { const p = brood(t), b = p.bird, push = hump(t, 0.9, 1.2, 1.7, 1.9), up = ss(2, 2.4, t); b.tuck = 1 - up; b.y += 1.6 * push * sin(t * 40); p.eyes.happy = push > 0.5 || t > 2.6 ? 1 : 0; b.hyaw = up * 0.5 * hump(t, 2.3, 2.6, 3.4, 3.8); b.hpitch = 0.3 * hump(t, 2.3, 2.6, 3.4, 3.8); b.egg = ss(1.9, 2.1, t) * (1 - ss(3.9, 4.2, t)); return p; };
    const settle = (f, T, a = 0.35) => (t) => blend(blend(stand(t), f(t), ss(0, a, t)), stand(t), ss(T - 0.4, T, t));
    const reach = B.head[2] + 0.8 * (B.skull[2] + B.beak.l) + 3;
    const carry = (p, t) => flutter(t);
    const play = (sp, yaw, toy, t) => { // pecks a ball about
      const T = 1.05, u = frac(t / T), w = floor(t / T) % 2 ? 1 : -1, x = mix(-w, w, u) * 14, y = 6 + 17 * 4 * u * (1 - u), p = stand(t), e = 1 - ss(0, 0.24, u) + ss(0.82, 1, u); peckAt(p, e * 0.8, x * 0.8); p.bird.hyaw = clamp(x * 0.03, -0.5, 0.5) * (1 - e); p.bird.wl = 0.3 * e; p.bird.wr = 0.3 * e; p.root.yaw = yaw; return { pose: p, spot: { x, y, z: reach + 8, rot: t * 5 * w } }; };
    const sayT = species === 'rooster' ? 2.2 : showy ? 2 : 1.4, wk = ostrich ? 0.6 : chick ? 0.36 : 0.5, rn = ostrich ? 0.42 : chick ? 0.22 : 0.3, C = {
      idle: [6.6, true, peacock ? (t) => flair(idle(t), hump(t % 13, 1.2, 2.2, 9, 9.8), t) : idle], walk: [wk, true, (t) => peacock ? flair(gait('walk', t / wk, t), ss(0.3, 1.3, t), t) : gait('walk', t / wk, t)], run: [rn, true, (t) => gait('run', t / rn, t)], sit: [6, true, brood], loading: [4, true, (t) => { const p = brood(t); p.spinner.alpha = 1; p.spinner.phase = frac(t * 1.1); return p; }],
      lieDown: [1.8, false, (t) => { const q = asleep(t); q.fx.zzz = 0; q.eyes.open = 1 - ss(0.9, 1.5, t); return blend(blend(stand(t), brood(t), ss(0, 0.5, t)), q, ss(0.7, 1.5, t)); }, 'sleep'], sleep: [7.2, true, asleep], wake: [1.7, false, (t) => { const p = blend(blend(asleep(t), stand(t), ss(0.1, 0.6, t)), shake(t - 0.6), ss(0.55, 0.7, t)); p.fx.zzz = 0; return p; }, 'idle'],
      pawLeft: [0.6, false, (t) => { const p = stand(t); give(p, 'left', hump(t, 0, 0.13, 0.28, 0.5)); return p; }, 'idle'], pawRight: [0.6, false, (t) => { const p = stand(t); give(p, 'right', hump(t, 0, 0.13, 0.28, 0.5)); return p; }, 'idle'], pawBoth: [0.7, false, (t) => { const p = stand(t); pounce(p, hump(t, 0.02, 0.2, 0.24, 0.44), hump(t, 0.38, 0.46, 0.5, 0.68)); return p; }, 'idle'],
      spinFall: [3.5, false, panic, 'idle'], purr360: [showy ? 4 : 3.2, false, settle((t) => { const p = show(t); p.fx.hearts = 1; p.fx.phase = frac(t / 2.4); return p; }, showy ? 4 : 3.2), 'idle'], stretch: [2, true, flutter], haul: [2, true, flutter], meow: [sayT, false, (t) => cry(t, sayT), 'idle'], roll: [2, true, scratchy],
      shake: [1.1, false, shake], peck: [2.4, false, (t) => { const p = stand(t); peckAt(p, max(0, sin(t / 2.4 * TAU * 3)) ** 0.8 * hump(t, 0, 0.1, 2.2, 2.4)); return p; }], preen: [2.7, false, preen], bury: [3.9, false, bury], lay: [4.3, false, lay], show: [3.6, false, settle(show, 3.6)],
    };
    const antics = { chick: ['peck', 'shake', 'sit', 'preen'], rooster: ['peck', 'meow', 'preen', 'shake', 'roll'], hen: ['peck', 'lay', 'preen', 'sit', 'roll'], turkey: ['show', 'peck', 'shake', 'meow'], peacock: ['show', 'preen', 'peck', 'show', 'shake'], ostrich: ['bury', 'peck', 'show', 'sit', 'preen'] }[species];
    for (const n in C) { const f = C[n][2]; C[n][2] = (t) => { const p = f(t); if (!p.dog) p.dog = { dig: 0, digPhase: 0 }; return p; }; } // clods fly when they scratch
    const wrapDog = (f) => (...a) => { const p = f(...a); if (p && !p.dog) p.dog = { dig: 0, digPhase: 0 }; return p; };
    return pack(C, { give, pounce, carry: wrapDog(carry), gait: wrapDog(gait), stand: wrapDog(stand), rest: wrapDog(idle), flair: peacock ? flair : null, play: (...a) => { const r = play(...a); r.pose.dog = { dig: 0, digPhase: 0 }; return r; }, reach, stride, antics, tune: species === 'peacock' ? { w: 17, z: 0.95, run: 165, pace: 5.4, back: 78 } : ostrich ? { w: 21, z: 0.84, run: 200, pace: 4 } : chick ? { w: 17, z: 0.95, run: 130, pace: 7, lazy: 8.6 } : { w: 17, z: 0.95, run: 165, pace: 5.4 } });
  }
  Mind.add(['chick', 'rooster', 'hen', 'turkey', 'peacock', 'ostrich'], birdClips);

  // ================================================================ the long ones
  const N = Kit.kit.NODES;
  function serpClips(species) {
    const B = Kit.SPECIES[species], dragon = Boolean(B.dragon), len = B.len, seg = len / N, R = B.thick, ground = dragon ? 36 : R * 0.95, reach = dragon ? 34 : 27;
    const make = (t) => { const p = CP.make({}); p.serp = { n: new Array((N + 1) * 3).fill(0), head: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, roll: 0, tongue: 0, jaw: 0, fire: 0, cloud: 0, cloudY: 6, paddle: 0, t, face: 0 }; return p; };
    // lay the spine along the curve f(i) -> [x, y, z], one length of backbone after the other; the head sits in front of the first node.
    // Measured along the curve itself: pulling each node towards the next point makes them jump wherever the curve is shorter than the body.
    const lay = (p, f, up, yaw = 0, pitch = 0) => {
      const c = p.serp, put3 = (i, v) => { c.n[i * 3] = v[0]; c.n[i * 3 + 1] = v[1]; c.n[i * 3 + 2] = v[2]; }; let a = f(0), left = seg, i = 1; put3(0, a);
      for (let u = 0.25; i <= N; u += 0.25) {
        const b = f(min(u, 3 * N)), d = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (d < 1e-6) { if (u > 3 * N) { put3(i++, a); } continue; }
        let k = left / d; while (k <= 1 && i <= N) { put3(i++, [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]); k += seg / d; } left = (k - 1) * d; a = b;
      }
      headOn(c, up, yaw, pitch); return p;
    };
    const headOn = (c, up, yaw, pitch) => { const f = dragon ? 7 : 6; c.yaw = yaw; c.pitch = pitch; c.head = { x: c.n[0] + sin(yaw) * f * cos(pitch), y: c.n[1] + up - sin(pitch) * f, z: c.n[2] + cos(yaw) * f * cos(pitch) }; };
    const flick = (p, t) => { p.serp.tongue = dragon ? 0 : max(0, sin((t % 2.3) * 9)) * hump(t % 2.3, 0.7, 0.8, 1.7, 1.75); };
    /* The wave that runs from the nose to the tip of the tail, s = 0..1. The head rides on it: it swings less than the body and looks along its own path.
       swing(ph, amp, held): held = 1 while the mouth holds something; then the head turns about the mouth, which stays where it is. */
    const kx = dragon ? 11 : 15, ky = 7.5, HEAD = dragon ? 0.62 : 0.55, grow = (s) => mix(HEAD, 1, ss(0, 0.32, s));
    const lift = (s, ph, k = 1) => dragon ? ground + k * 8 * sin(s * ky - ph + 1) * mix(0.6, 1, ss(0, 0.3, s)) + 8 * (1 - ss(0, 0.2, s)) : ground + (13 + k * 1.6 * sin(ph * 2)) * (1 - ss(0, 0.2, s));
    const swing = (ph, amp, held = 0, k = 1) => {
      const w = amp * HEAD * sin(-ph), yaw = mix(0.62 * atan2(-amp * HEAD * kx / len * cos(ph), 1), Math.asin(clamp(-w / reach, -0.5, 0.5)), held);
      return { yaw, pitch: k * (1 - 0.7 * held) * (dragon ? 0.24 * cos(1 - ph) : 0.05 * sin(ph * 2 + 1)), roll: k * (1 - held) * (dragon ? 0.13 : 0.07) * sin(-ph) };
    };
    const wavy = (t, ph, amp, held = 0) => { const p = make(t), q = swing(ph, amp, held); lay(p, (i) => { const s = i / N; return [amp * grow(s) * sin(s * kx - ph), lift(s, ph), -s * len]; }, 3, q.yaw, q.pitch); p.serp.roll = q.roll; p.serp.paddle = ph / TAU; p.eyes.open = blink(t, 5); flick(p, t); return p; };
    const slither = (t, hz, amp, held) => wavy(t, t * TAU * hz, amp, held);
    // a coil on the floor with the head raised in the middle
    const coil = (t, up = 1, sway = 0) => {
      const p = make(t), r0 = dragon ? 15 : 9, r1 = dragon ? 27 : 23, b = sin(t * 2.1), H = mix(R * 1.5, dragon ? 40 : 38, up); lay(p, (i) => { const n0 = 7; if (i <= n0) { const u = i / n0; return [sway * (1 - u) * (1 - u) + 3 * sin(PI * u), mix(H + 0.5 * b, R * 1.7, ss(0, 1, u)), mix(9, -r0, ss(0, 1, u)) + 2 * sin(PI * u)]; } const u = (i - n0) / (N - n0), a = PI + u * TAU * (dragon ? 0.86 : 0.98) * 1.1, r = mix(r0, r1, ss(0, 0.5, u)); return [r * sin(a), mix(R * 1.7, R * 0.9, ss(0, 0.5, u)) + (dragon ? 9 : 0), r * cos(a)]; }, 4 * up); const c = p.serp; c.head.z += 1; if (dragon) { c.cloud = 1; } p.eyes.open = blink(t, 5); flick(p, t); return p;
    };
    const look = (t) => 0.4 * hump(t % 8, 1, 1.6, 3, 3.6) - 0.4 * hump(t % 8, 4.6, 5.2, 6.6, 7.2);
    const turnHead = (p, a) => { const c = p.serp; c.yaw += a; c.head.x += 4 * sin(a); };
    const hoverS = (t) => { const p = make(t), w = t * 1.8; lay(p, (i) => { const s = i / N; return [30 * sin(s * 7.2 + 0.2 * sin(w)) * ss(0, 0.3, s) * (1 - 0.25 * s) + 2.4 * sin(w * 0.5) * (1 - ss(0, 0.3, s)), ground + 14 - 6 * s + 5 * sin(s * 6 - w), 14 - s * 62 - 10 * sin(s * 7.2 + 1.4)]; }, 4); p.serp.paddle = t * 0.7; p.eyes.open = blink(t, 5); return p; };
    const idle = (t) => { const p = dragon ? hoverS(t) : coil(t, 1, 3 * sin(t * 1.1)); turnHead(p, look(t)); return p; };
    const strike = (p, s, e, f = 0) => { // the neck shoots forward and springs back. f: the way the body faces
      const c = p.serp, d = [26 * sin(f) + s * 9 * cos(f), -5, 26 * cos(f) - s * 9 * sin(f)]; for (let i = 0; i <= 8; i++) { const k = e * (1 - ss(0, 1, i / 8)); c.n[i * 3] += d[0] * k; c.n[i * 3 + 1] += d[1] * k; c.n[i * 3 + 2] += d[2] * k; } c.head.x += d[0] * e; c.head.y += d[1] * e; c.head.z += d[2] * e; c.yaw += s * 0.2 * e; c.jaw = max(c.jaw, sin(PI * clamp(e, 0, 1)) * 0.6 + 0.4 * e); if (dragon) c.fire = max(c.fire, s === 0 ? 0.55 * e : 0); };
    const asleep = (t) => { const b = sin(t * TAU / 4.2), p = coil(t, 0), c = p.serp; c.head.y = (dragon ? 26 : 17) + 0.6 * b; c.head.z += dragon ? 4 : 2; c.head.x += 3; c.yaw = 0.5; c.roll = 0.08; c.tongue = 0; p.eyes.open = 0; p.fx.zzz = 1; p.fx.phase = frac(t / 4.2); return p; };
    const charm = (t) => { const w = sin(t * 3.4), p = coil(t, dragon ? 1 : 1.25, 15 * w), c = p.serp; c.roll = -0.24 * w; c.yaw = 0.22 * w; p.eyes.happy = 1; return p; };
    const ring = (t, hz) => { // the dragon chases the tip of its tail through the air
      const p = make(t), r = 27, a0 = t * TAU * hz; lay(p, (i) => { const a = a0 - i / N * TAU * 0.93; return [r * sin(a), 46 + r * 0.72 * cos(a), 9 * sin(a * 2)]; }, 3); const c = p.serp, i = [c.n[0] - c.n[3], c.n[1] - c.n[4], c.n[2] - c.n[5]]; c.yaw = atan2(i[0], i[2] + 6); c.pitch = clamp(-i[1] * 0.12, -0.7, 0.7); c.head = { x: c.n[0] + i[0], y: c.n[1] + i[1] + 3, z: c.n[2] + i[2] + 3 }; c.paddle = t * 2; return p; };
    const knot = (t) => { const p = make(t), w = 0.6 * sin(t * 6); lay(p, (i) => { const s = i / N * TAU * 1.12; return [27 * sin(s + 0.6), R * 1.1 + 6 * (1 + cos(s * 2 + 0.7)) * (dragon ? 1.4 : 0.8) + (dragon ? 12 : 0), 19 * sin(2 * s + 1.2) + w]; }, 6); const c = p.serp; c.yaw = 0.3 * sin(t * 5); c.roll = 0.35 * sin(t * 6.5); c.head.y += 5; p.eyes.dizzy = 1; p.eyes.phase = t * 5; p.fx.stars = 1; p.fx.phase = frac(t / 1.4); c.tongue = 0; c.jaw = 0.2; return p; };
    const wind = (t) => { const p = make(t), ph = t * TAU * 1.5; lay(p, (i) => { const s = i / N; return [44 - s * 90, ground + (dragon ? 9 : 5) * max(0, sin(s * 13 - ph)) + 10 * (1 - ss(0, 0.14, s)), 13 * sin(s * 13 - ph)]; }, 4); p.serp.yaw = 0.2; p.root.x = 8 * sin(t * 3); p.serp.paddle = t * 2; flick(p, t); return p; };
    const hiss = (t, T) => { const p = idle(t), c = p.serp, e = hump(t, 0.05, 0.3, T - 0.4, T - 0.1); c.head.z += 7 * e; c.head.y += 3 * e; c.jaw = e * (dragon ? 1 : 0.85); c.tongue = dragon ? 0 : e; c.pitch += 0.05 * e; if (dragon) c.fire = ss(0.35, 0.8, e); p.eyes.open = 1; p.fx.meow = e; p.fx.loud = 1; return p; };
    const settle = (f, T, a = 0.5) => (t) => blend(blend(idle(t), f(t), ss(0, a, t)), idle(t), ss(T - 0.55, T, t));
    const C = {
      idle: [8, true, idle], walk: [1, true, (t) => slither(t, dragon ? 1 : 1.2, dragon ? 13 : 9)], run: [dragon ? 0.625 : 0.5, true, (t) => slither(t, dragon ? 1.6 : 2, dragon ? 11 : 7.5)], sit: [6, true, (t) => { const p = coil(t, 0.8); turnHead(p, look(t)); return p; }], loading: [4, true, (t) => { const p = coil(t, 0.8); p.spinner.alpha = 1; p.spinner.phase = frac(t * 1.1); return p; }],
      lieDown: [2, false, (t) => { const q = asleep(t); q.fx.zzz = 0; q.eyes.open = 1 - ss(1, 1.7, t); return blend(idle(t), q, ss(0, 1.5, t)); }, 'sleep'], sleep: [8.4, true, asleep], wake: [1.7, false, (t) => { const p = blend(asleep(t), idle(t), ss(0.1, 1.1, t)); p.fx.zzz = 0; p.eyes.open = ss(0, 0.3, t); p.serp.jaw = hump(t, 0.4, 0.8, 1.1, 1.5); return p; }, 'idle'],
      pawLeft: [0.6, false, (t) => { const p = idle(t); strike(p, 1, hump(t, 0, 0.12, 0.24, 0.52)); return p; }, 'idle'], pawRight: [0.6, false, (t) => { const p = idle(t); strike(p, -1, hump(t, 0, 0.12, 0.24, 0.52)); return p; }, 'idle'], pawBoth: [0.7, false, (t) => { const p = idle(t); strike(p, 0, hump(t, 0, 0.12, 0.34, 0.64) * 1.15); return p; }, 'idle'],
      spinFall: [3.5, false, settle(knot, 3.5, 0.4), 'idle'], purr360: [3.4, false, settle((t) => { const p = dragon ? ring(t, 0.7) : charm(t); p.eyes.happy = 1; p.fx.hearts = 1; p.fx.phase = frac(t / 2.4); return p; }, 3.4), 'idle'], stretch: [2, true, (t) => { const p = slither(t, 1, dragon ? 13 : 9, 1); p.serp.jaw = 0.14; p.serp.tongue = 0; return p; }], haul: [2, true, (t) => { const p = slither(t, 1, dragon ? 13 : 9, 1); p.serp.jaw = 0.14; p.serp.tongue = 0; return p; }],
      meow: [1.9, false, (t) => hiss(t, 1.9), 'idle'], roll: [2, true, dragon ? (t) => ring(t, 0.5) : wind], charm: [3.6, false, settle(charm, 3.6)], yawn: [2.2, false, (t) => { const p = idle(t), e = hump(t, 0.2, 0.8, 1.4, 2); p.serp.jaw = e; p.serp.pitch -= 0.3 * e; p.eyes.open = 1 - e; p.serp.tongue = 0; return p; }], ring: [3, false, settle((t) => ring(t, 0.66), 3)],
    };
    const play = (sp, yaw, toy, t) => { const T = 1.15, u = frac(t / T), w = floor(t / T) % 2 ? 1 : -1, x = mix(-w, w, u) * 18, y = 8 + 30 * 4 * u * (1 - u), p = coil(t, dragon ? 1 : 0.8, x * 0.5), e = 1 - ss(0, 0.24, u) + ss(0.84, 1, u), c = p.serp; strike(p, 0, 0.7 * e); c.jaw = 0; c.fire = 0; c.head.x += x * 0.5 * e; c.yaw = clamp(x * 0.03, -0.6, 0.6); c.tongue = 0; if (dragon) y > 0; bake(p, yaw); return { pose: p, spot: { x, y: y + (dragon ? 10 : 0), z: reach + 24, rot: t * 4 * w } }; };
    return pack(C, { idle, wavy, grow, lift, swing, kx, strike, reach, seg, ground, dragon, len, headOn, make, flick, play, antics: dragon ? ['ring', 'sit', 'yawn', 'purr360'] : ['charm', 'sit', 'yawn', 'charm'] });
  }
  // from the animal's own axes to the world: the controller mixes poses that face different ways
  function bake(p, yaw) { const c = p.serp, a = cos(yaw), b = sin(yaw); for (let i = 0; i < c.n.length; i += 3) { const x = c.n[i], z = c.n[i + 2]; c.n[i] = x * a + z * b; c.n[i + 2] = -x * b + z * a; } const h = c.head; c.head = { x: h.x * a + h.z * b, y: h.y, z: -h.x * b + h.z * a }; const r = p.root, x = r.x; r.x = x * a + r.z * b; r.z = -x * b + r.z * a; c.yaw += yaw + (r.yaw || 0); r.yaw = 0; c.face = yaw; return p; }

  function serpMind(opts) {
    const o = Object.assign({ x: 0, y: 0, scale: 1, reducedMotion: false }, opts), L = Mind.clips(o.species), K = L._, D = K.reach, calm = !!o.reducedMotion, BUSY = { spinFall: 1, purr360: 1 }, REST = { sit: 1, lieDown: 1, sleep: 1 };
    let scale = o.scale, naps = true, awake = false, stay = false, yaw = o.heading == null ? -PI / 4 : o.heading, yawV = 0, now = 0, t = Math.random() * 3, still = 0, moved = 0, act = null, paw = null, grip = false, lap = null, gait = 'idle', walkK = 0, walkV = 0, ph = 0, armed = true, cool = -1e9, lastShake = -1e9, scrollUntil = -1e9, nextAntic = 3.4, dice = floor(Math.random() * 4), shown = null, from = null, fade = 1, fadeT = 0.3, state = 'idle', road = null, high = [], f = 0.9, swell = 0, held = 0, pace = 0;
    const fx = (v) => v / scale, fz = (v) => v / (scale * SE), ptr = { x: o.x, y: o.y }, shake = new g.CatController.Shake(), spot = (H) => ({ x: H.x - D * sin(yaw), z: H.z - D * cos(yaw) }), R = spot({ x: fx(ptr.x), z: fz(ptr.y) }), V = { x: 0, z: 0 };
    const ease = (d) => { if (shown) { from = shown; fade = 0; fadeT = d; } }, begin = (name, d = 0.4, until) => { act = { name, t: 0, until }; ease(d); }, stop = (d = 0.4) => { if (act) { act = null; ease(d); } }, stir = () => { still = 0; nextAntic = 3.4; if (act && !BUSY[act.name]) stop(0.35); };
    function pointerMove(x, y, ms) { if (!isFinite(x) || !isFinite(y)) return; const d = hypot(x - ptr.x, y - ptr.y); ptr.x = x; ptr.y = y; if (!d) return; moved += d; if (moved > 5) { if (act && act.name !== 'meow') stir(); else { still = 0; nextAntic = 3.4; } moved = 0; } if (lap && d > 18) lap = null; if (shake.add(x, y, ms)) { const r = shake.read(ms); if (r.n >= 2) lastShake = ms; if (r.kind && armed && ms > cool && !grip && !(act && BUSY[act.name])) { armed = false; begin(r.kind === 'hard' ? 'spinFall' : 'purr360', 0.3); } } }
    function press(which, x, y, ms) { if (isFinite(x) && isFinite(y)) pointerMove(x, y, ms); if (act && act.name === 'spinFall' || grip) return; if (act) { act = null; ease(0.2); } still = 0; nextAntic = 3.4; paw = { side: which === 'right' || which === 'both' ? which : 'left', t: 0 }; }
    function scroll(dx, dy) { if (!dx && !dy) return; scrollUntil = now + 320; still = 0; if (!act || (act.name !== 'roll' && !BUSY[act.name])) begin('roll', 0.4); }
    function trigger(name) {
      const side = { pawLeft: 'left', pawRight: 'right', pawBoth: 'both' }[name]; if (side) return press(side); if (name === 'idle') { if (act && !BUSY[act.name]) stir(); return; }
      if (name === 'walk' || name === 'run') { const run = name === 'run' && !calm, r = clamp((190 / scale - D) / 2, 18, run ? 80 : 44); act = null; ease(0.2); still = 0; lap = { t: 0, r, dur: TAU * r / (run ? 300 : 100) }; return; }
      if (!L[name]) return; lap = null; paw = null; still = 0; begin(name, 0.4, name === 'roll' ? now + 2200 : name === 'loading' ? now + 4000 : name === 'stretch' ? now + 2400 : name === 'sit' ? now + 6000 : 0);
    }
    const far = () => { const s = spot({ x: fx(ptr.x), z: fz(ptr.y) }); return hypot(s.x - R.x, s.z - R.z) > 26; };
    function travel(h) {
      const H = { x: fx(ptr.x), z: fz(ptr.y) }; if (lap) { lap.t += h; const u = lap.t / lap.dur; if (u >= 1) lap = null; else { const a = TAU * u; H.x += lap.r * sin(a); H.z += lap.r * (1 - cos(a)); } }
      const dx = H.x - R.x, dz = H.z - R.z, busy = act && (BUSY[act.name] || REST[act.name] || act.name === 'roll'); let want = yaw;
      if (!busy) { if (still > 0.7 && !lap && !stay) { const y0 = wrap(yaw); want = abs(y0) > 1.1 ? sign(y0 || -1) * 0.8 : y0; } else if (hypot(dx, dz) > 0.4 * D) want = atan2(dx, dz); }
      const wn = still > 0.7 ? 5 : 13; yawV = clamp(yawV + (wn * wn * wrap(want - yaw) - 1.9 * wn * yawV) * h, -11, 11); yaw = wrap(yaw + yawV * h);
      const s = spot(H), gx = s.x - R.x, gz = s.z - R.z; if (busy && hypot(gx, gz) < 26) { V.x *= exp(-h * 12); V.z *= exp(-h * 12); } else { const w = still > 0.7 ? 8 : 16; V.x += (w * w * gx - 1.9 * w * V.x) * h; V.z += (w * w * gz - 1.9 * w * V.z) * h; }
      R.x += V.x * h; R.z += V.z * h; const qx = s.x - R.x, qz = s.z - R.z, q = hypot(qx, qz * 0.55), lim = min(50, 90 / scale, max(6, 100 / scale - D)); if (q > lim) { const k = 1 - lim / q; R.x += qx * k; R.z += qz * k; V.x += qx * k * 6; V.z += qz * k * 6; }
    }
    /* The body goes where the neck has gone before it. road: the way the neck came, newest first, with the side it had there: the wave swings
       about that road, so that nothing flips over when the animal turns back on itself. */
    const lay0 = () => { const c = bake(L.idle.at(t), yaw).serp; road = []; high = []; for (let i = 0; i <= N; i++) { road.push({ x: R.x + c.n[i * 3], z: R.z + c.n[i * 3 + 2], a: cos(yaw), b: -sin(yaw) }); high.push(c.n[i * 3 + 1]); } swell = 0; };
    function drag(dt) {
      // where the panel gets short for all of it, it bends more and reaches less far
      const px = fx(ptr.x), pz = fz(ptr.y), edge = (K.dragon ? 182 : 198) / scale, room = clamp((edge + 12 - hypot(R.x - px, (R.z - pz) * 0.5)) / K.len, 0.42, K.dragon ? 0.88 : 0.84); if (!road) { lay0(); f = room; } f += (room - f) * (1 - exp(-dt * 5)); swell += (1 - swell) * (1 - exp(-dt * 4));
      const seg = K.seg * f, amp = swell * min(K.dragon ? 20 : 15, K.len / K.kx * Math.sqrt(2 * (1 - f * f)) * (K.dragon ? 1.2 : 1.35)), n = { x: R.x, z: R.z, a: cos(yaw), b: -sin(yaw) };
      if (road.length < 2 || hypot(R.x - road[0].x, R.z - road[0].z) > 1.5) road.unshift(n); const P = [n]; let q = n, left = seg, k = 0;
      for (; k < road.length && P.length <= N; k++) { const v = road[k], d = hypot(v.x - q.x, v.z - q.z); if (d < 1e-6) continue; let u = left / d; while (u <= 1 && P.length <= N) { P.push({ x: mix(q.x, v.x, u), z: mix(q.z, v.z, u), a: mix(q.a, v.a, u), b: mix(q.b, v.b, u) }); u += seg / d; } left = (u - 1) * d; q = v; }
      if (P.length > N) road.length = min(road.length, k + 2); while (P.length <= N) { P.push({ x: q.x - q.b * -left, z: q.z - q.a * left, a: q.a, b: q.b }); left += seg; }
      for (let m = 0; m < 5; m++) { let a = P[0]; for (let i = 1; i < N; i++) { const b = P[i], c = P[i + 1]; P[i] = { x: (a.x + 2 * b.x + c.x) / 4, z: (a.z + 2 * b.z + c.z) / 4, a: (a.a + 2 * b.a + c.a) / 4, b: (a.b + 2 * b.b + c.b) / 4 }; a = b; } } // no hairpins
      const p = K.make(t), c = p.serp, w = K.swing(ph, amp, held, swell), up = 1 - exp(-dt * 6);
      for (let i = 0; i <= N; i++) {
        const s = i / N, b = i * 3, v = P[i], e = amp * K.grow(s) * sin(s * K.kx - ph); high[i] += (K.lift(s, ph, swell) - high[i]) * (i ? up : 1 - exp(-dt * 14)); let x = v.x + v.a * e - px, z = v.z + v.b * e - pz;
        const r = hypot(x, z * 0.6), r0 = edge * 0.72, r1 = edge - r0; if (r > r0) { const k = (r0 + r1 * (1 - exp(-(r - r0) / r1))) / r; x *= k; z *= k; } // the last of the tail folds up before the end of the panel
        c.n[b] = x + px - R.x; c.n[b + 1] = high[i]; c.n[b + 2] = z + pz - R.z;
      }
      K.headOn(c, 3, yaw + w.yaw, w.pitch); c.roll = w.roll; c.face = yaw; c.paddle = ph / TAU; p.eyes.open = blink(t, 5); K.flick(p, t); return p;
    }
    function update(dt, ms) {
      now = ms; t += dt; still += dt; moved *= exp(-dt * 3); if (!armed && ms - lastShake > 350) { armed = true; cool = max(cool, ms + 900); }
      const ox = R.x, oz = R.z; for (let n = max(1, Math.ceil(dt / 0.008)), i = 0; i < n; i++) travel(dt / n); let v = hypot((R.x - ox) / dt, (R.z - oz) / dt * 0.8); if (v > 30 && lap) still = 0;
      if (act) { act.t += dt; const C = L[act.name]; if (act.name === 'roll' && !act.until && ms > scrollUntil || act.until && ms > act.until) stop(0.5); else if (!C.loop && act.t >= C.duration) { const b = BUSY[act.name]; if (C.next === 'sleep') begin('sleep', 0.5); else stop(0.3); if (b) cool = ms + 1200; } else if (!BUSY[act.name] && far()) stir(); }
      else if (!grip && !paw && !lap && !awake && v < 30) { if (naps && still > 11) begin('lieDown', 0.5); else if (still > nextAntic) { const A = K.antics; dice = (dice + 1) % A.length; const n = calm ? 'sit' : A[dice]; begin(n, 0.5, n === 'sit' ? ms + 3400 : 0); nextAntic = still + 5.4; } }
      if (still > 0.5 && !lap && !grip) v = max(0, v - D * abs(yawV) * 1.3); // turning on the spot is not travelling
      gait = v > (gait === 'run' ? 140 : 200) ? 'run' : v > (gait === 'idle' ? 24 : 12) ? 'walk' : 'idle'; const go = gait !== 'idle' || grip || still < 0.5; { const w = go ? 13 : 6.5; for (let n = max(1, Math.ceil(dt / 0.008)), h = dt / n, i = 0; i < n; i++) { walkV += (w * w * ((go ? 1 : 0) - walkK) - 2 * w * walkV) * h; walkK += walkV * h; } walkK = clamp(walkK, 0, 1); if (!go && walkK < 0.004) walkK = walkV = 0; } // starts and stops softly: the whole body changes shape here
       pace += (v - pace) * (1 - exp(-dt * 6)); held += ((grip ? 1 : 0) - held) * (1 - exp(-dt * 9)); ph += dt * (2.4 + (K.dragon ? 7 : 10) * (1 - exp(-pace / 260))); // unhurried however fast the pointer flies: a quicker wave only flickers
      let p, s = gait; if (act) { p = bake(L[act.name].at(act.t), yaw); s = L[act.name].next === undefined && !L[act.name].loop ? 'idle' : act.name; road = null; }
      else { p = walkK < 1 ? bake(L.idle.at(t), yaw) : null; if (walkK > 0) { const q = drag(dt); p = p ? blend(p, q, walkK) : q; } else road = null; }
      if (paw) { paw.t += dt; const T = paw.t; s = { left: 'pawLeft', right: 'pawRight', both: 'pawBoth' }[paw.side]; K.strike(p, paw.side === 'left' ? 1 : paw.side === 'right' ? -1 : 0, hump(T, 0, 0.11, 0.24, 0.5), yaw); if (T > 0.5) paw = null; }
      if (grip) { s = 'stretch'; p.serp.jaw = 0.14; p.serp.tongue = 0; p.eyes.open = 1; }
      if (from) { fade += dt / fadeT; if (fade >= 1) from = null; else p = blend(from, p, ss(0, 1, fade)); } shown = p;
      const out = {}; for (const k in p) out[k] = Object.assign({}, p[k]); state = s; return { pose: out, x: R.x * scale, y: R.z * scale * SE, scale, state: s, yaw, grip: grip ? 1 : 0 };
    }
    return { critter: true, species: o.species, pointerMove, press, scroll, trigger, update, grab() { if (act && act.name === 'spinFall') return false; act = null; paw = null; lap = null; grip = true; ease(0.16); return true; }, drop() { if (grip) { grip = false; still = 0; ease(0.25); } }, setNaps(v) { naps = !!v; }, setAwake(v) { awake = !!v; if (awake && act && REST[act.name]) stir(); }, setStay(v) { stay = !!v; },
      setScale(v) { if (!(v > 0) || v === scale) return; const ax = fx(ptr.x), az = fz(ptr.y); scale = v; R.x += fx(ptr.x) - ax; R.z += fz(ptr.y) - az; road = null; }, get state() { return state; } };
  }
  Mind.add(['snake', 'asiandragon'], serpClips, serpMind);
  Mind.bake = bake;
  if (typeof module !== 'undefined') module.exports = Mind;
})(typeof globalThis !== 'undefined' ? globalThis : window);
