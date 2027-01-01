'use strict';
/* CatRoam: the animal goes its own way instead of after the pointer. It strolls, runs about, sits, washes, naps; it can be picked
 * up by the scruff, swung about and thrown, and lands on its feet. If it minds the pointer (near), it goes after it as long as it can
 * keep it in sight. It chases a ball of yarn, sleeps in its house, hides in a box, eats and drinks from its bowls and sharpens its claws on the board: see home.js.
 * It lies in wait for whatever moves, runs after the butterfly and jumps into a heap of leaves. The dogs and the cars have things of their own: yard.js, and
 * pastimes.js for what they do with them.
 * Every animal has a temper, see TEMPERS: what it would rather do, how it sits and sleeps, how much energy it has and what it puts up with.
 * How a cat sits, lies and shows its mood: postures.js. All of that is for cats: the others have the habits of their own kind, see companions.js and
 * habits.js, and their own way of letting off steam, see WILD.
 *
 * The desktop is one big floor seen at a slant, as everywhere in this app: up the screen is further away. What is in the air has a
 * spot on the floor, where its shadow lies, and a height above it.
 *
 * There may be several, each in a page of its own. They hear of each other by way of the app, see `card`: they keep out of each other's
 * way, greet, play and nap together.
 *
 *   on foot    An invisible pointer, the lure, walks ahead and the usual engine follows it: see paint() in overlay.js. For the few
 *              steps that have to be exact, through the door or up to the post, it is led by hand: tasks with `led`.
 *   in hand    Its own pose, hung from the hand like a pendulum.   in the air   a throw, with gravity.   landing   back to the engine.
 */
(function (g) {
  const { sin, cos, abs, min, max, PI, hypot, atan2, sign, floor, exp, sqrt, random } = Math, TAU = PI * 2;
  const CP = g.CatPose, Rig = g.CatRig, Lib = g.CatClips, SE = sin(Rig.ELEVATION), CE = cos(Rig.ELEVATION), wrap = CP.wrap, TUNE = g.CatController.TUNE, Home = g.CatHome, Shape = g.CatPostures, Shelf = g.CatShelf, THINGS = ['house', 'carton', 'bowls', 'post', 'board', 'kennel', 'ramp', 'garage', 'heap', ...Object.keys(Home.KINDS).filter((n) => Home.KINDS[n].land)];
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, frac = (x) => x - floor(x);
  const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const ease = (dt, s) => 1 - exp(-dt / s);
  const blink = (t, every = 3.9) => { const u = frac(t / every); return u > 0.955 ? 1 - sin((u - 0.955) / 0.045 * PI) : 1; };
  const leg = (p, n, x, y, z, curl) => { p[n] = { x, y, z, curl: curl || 0 }; };
  const LIFT = 40; // units the feet hang above the floor

  // ================================================================ poses, in cat units, before the yaw
  /* Held by the scruff: the back hunched up into the hand, everything else hanging from it.
     s.lag: the hind end trails behind a swing; s.pull: jerked up (+) it gets long, dropped (-) short; s.kick: it has had enough */
  function dangle(t, s) {
    const b = sin(t * 1.9), k = s.kick, q = t * 15, long = clamp(s.pull, -1, 1) * 9;
    const p = CP.make({
      root: { y: LIFT }, pelvis: { x: s.lag * 7, y: 42 - long, z: -5 }, chest: { y: 80, z: -3 },
      head: { x: s.lag * 1.5, y: 65 + 0.6 * b, z: 28, pitch: 0.2 + 0.03 * b, yaw: 0.12 * sin(t * 0.7), roll: 0.05 * sin(t * 1.1) },
      earL: { pitch: 0.24, splay: 0.16 }, earR: { pitch: 0.24, splay: 0.16 },
      tail: { lift: -1.28 + 0.5 * k, side: s.lag * 0.5, curlUp: 0.42 + 0.12 * b, curlSide: s.lag * 0.9 + 0.35 * sin(t * 1.3), ground: 0, wave: 0.1, phase: t * 2.2 },
      shadow: { alpha: 0.72, scale: 0.86 },
    });
    leg(p, 'legFL', 10, 36 + 7 * k * sin(q), 24 + 6 * k * cos(q), 0.35); leg(p, 'legFR', -10, 34 - 7 * k * sin(q), 21 - 6 * k * cos(q), 0.35);
    leg(p, 'legBL', 9.5 + s.lag * 12, 7 - long * 1.5 + 8 * k * cos(q), 4 + 8 * k * sin(q), 0.1); leg(p, 'legBR', -9.5 + s.lag * 12, 4 - long * 1.5 - 8 * k * cos(q), -1 - 8 * k * sin(q), 0.1);
    p.eyes.open = blink(t) * (1 - 0.12 * (1 - k)); return p;
  }
  // Falling: belly down, all four out to catch the floor. u 0 .. 1 from the hand to the ground
  function plunge(t, u) {
    const reach = ss(0.45, 1, u), p = CP.make({
      pelvis: { y: 29, z: -16 }, chest: { y: 30, z: 14 }, head: { y: 54, z: 25, pitch: 0.1 + 0.14 * reach }, earL: { pitch: 0.5, splay: 0.3 }, earR: { pitch: 0.5, splay: 0.3 },
      tail: { lift: 1.15, curlUp: 0.35, side: 0.35 * sin(t * 13), curlSide: 0.4 * sin(t * 13 - 1), ground: 0 }, shadow: { alpha: 0.8, scale: 0.9 },
    });
    const y = mix(13, 4, reach), out = mix(17, 13, reach);
    leg(p, 'legFL', out, y, 33); leg(p, 'legFR', -out, y, 33); leg(p, 'legBL', out + 1, y, -30); leg(p, 'legBR', -out - 1, y, -30); return p;
  }
  // Touching down: k 1 = the legs have taken all of it, 0 = standing
  function crouch(t, k) {
    const p = Lib.clips.idle.pose(0.02); p.pelvis.y -= 10 * k; p.chest.y -= 12 * k; p.head.y -= 17 * k; p.head.z += 5 * k; p.head.pitch += 0.12 * k;
    for (const [n, x, z] of [['legFL', 5, 7], ['legFR', -5, 7], ['legBL', 4, -4], ['legBR', -4, -4]]) { p[n].x += x * k; p[n].z += z * k; }
    p.earL.pitch += 0.5 * k; p.earR.pitch += 0.5 * k; p.tail.lift += 0.5 * k; p.eyes.open = 1 - 0.75 * k; return p;
  }
  // Washing: sits, licks a paw, draws it over an ear, now and then the other one
  function wash(t) {
    const p = Lib.clips.sit.pose(frac(t / 4)), side = floor(t / 5.2) % 2 ? -1 : 1, u = (t % 5.2) / 5.2, on = ss(0, 0.1, u) * (1 - ss(0.9, 1, u)), wipe = ss(0.5, 0.58, u) * (1 - ss(0.82, 0.9, u));
    const lick = sin(t * TAU * 2.6), rub = sin(t * TAU * 1.5), n = side > 0 ? 'legFL' : 'legFR';
    const at = { x: side * mix(7, 15, wipe), y: mix(37 + 1.8 * lick, 56 + 7 * rub, wipe), z: mix(33, 30, wipe), curl: mix(0.5, 0.35, wipe) };
    for (const c in at) p[n][c] = mix(p[n][c], at[c], on);
    p.head.pitch = mix(p.head.pitch, mix(0.3 + 0.1 * lick, 0.34 + 0.07 * rub, wipe), on); p.head.yaw = mix(p.head.yaw, side * mix(0.1, -0.2, wipe), on); p.head.roll = mix(p.head.roll, side * mix(0, -0.2, wipe), on);
    p.head.y -= 3.5 * on; p.mouth.lick = (0.5 + 0.45 * lick) * on * (1 - wipe); p.eyes.open = 1 - 0.95 * on; p.eyes.happy = 0; return p;
  }
  // Sitting and taking in the view: the head goes from one thing to the next, quickly and then not at all for a while
  function gaze(t, seed) {
    const p = Lib.clips.sit.pose(frac(t / 4)), at = (i) => { const h = frac(sin((i + seed) * 127.1) * 43758.5); return [(h - 0.5) * 1.1, frac(h * 7.3) * 0.26 - 0.17]; };
    const long = 3.1, n = floor(t / long), k = ss(0, 0.05 + 0.1 * frac(sin(n + seed) * 91.7), frac(t / long) - 0.3 * frac(sin(n * 3.1 + seed) * 57.3)), a = n ? at(n - 1) : [0, 0], b = at(n); // not like clockwork
    p.head.yaw += mix(a[0], b[0], k); p.head.pitch += mix(a[1], b[1], k);
    p.tail.curlSide += 0.35 * sin(t * 1.7); p.eyes.open = min(p.eyes.open, blink(t, 2.7)); return p;
  }
  // Low to the ground, hindquarters shivering: something is about to be jumped at
  function stalk(t) {
    const w = sin(t * 21) * ss(0.5, 0.8, t), p = CP.make({ pelvis: { x: 2.4 * w, y: 21, z: -16, roll: 0.05 * w }, chest: { y: 14, z: 13 }, head: { y: 33, z: 27, pitch: -0.02 }, earL: { pitch: -0.05 }, earR: { pitch: -0.05 },
      tail: { lift: 0.35, curlUp: 0.15, side: 0.3 * sin(t * 7), curlSide: 0.55 * sin(t * 7 - 0.7) } });
    leg(p, 'legFL', 9.5, 0, 25); leg(p, 'legFR', -9.5, 0, 22); leg(p, 'legBL', 12, 0, -13 + 1.3 * w); leg(p, 'legBR', -12, 0, -14 - 1.3 * w); return p;
  }
  // Up against the post, one paw after the other drawn down it, the hind end swaying along
  function scratch(t) {
    const q = t * 1.75, on = ss(0, 0.35, t), w = sin(q * TAU), p = CP.make({ pelvis: { x: 1.6 * w, y: 25, z: -9, roll: 0.05 * w }, chest: { x: -0.8 * w, y: 57, z: 7 }, head: { y: 73 - 1.5 * abs(w), z: 0, pitch: -0.1 + 0.05 * w, yaw: 0.06 * w },
      earL: { pitch: 0.3, splay: 0.12 }, earR: { pitch: 0.3, splay: 0.12 }, tail: { lift: 0.95, curlUp: 0.5, side: 0.25 * w, curlSide: 0.35 * sin(q * TAU - 0.8), ground: 0 } });
    for (const [n, x, off] of [['legFL', 5.5, 0], ['legFR', -5.5, 0.5]]) { const u = frac(q + off), down = ss(0, 0.62, u) * (1 - ss(0.7, 1, u)), lift = sin(PI * clamp((u - 0.68) / 0.32, 0, 1)); leg(p, n, x, mix(95, 72, down) * mix(0.8, 1, on), 31 - 6 * lift, 0.2 + 0.4 * lift); }
    leg(p, 'legBL', 10.5, 0, -7); leg(p, 'legBR', -10.5, 0, -12); p.eyes.open = 0.45 + 0.2 * sin(t * 1.3); return p;
  }
  // Before the board, front low, one paw after the other drawn down the slope and the hind end up in the air, swaying along
  function tear(t) {
    const q = t * 1.9, on = ss(0, 0.35, t), w = sin(q * TAU), p = CP.make({ pelvis: { x: 1.8 * w, y: 30, z: -13, roll: 0.06 * w }, chest: { x: -1.2 * w, y: 24, z: 12 }, head: { y: 43 - 1.4 * abs(w), z: 21, pitch: 0.06 + 0.05 * w, yaw: 0.08 * w },
      earL: { pitch: 0.24, splay: 0.12 }, earR: { pitch: 0.24, splay: 0.12 }, tail: { lift: 1.05, curlUp: 0.55, side: 0.3 * w, curlSide: 0.4 * sin(q * TAU - 0.8), ground: 0 } });
    for (const [n, x, off] of [['legFL', 6.5, 0], ['legFR', -6.5, 0.5]]) { const u = frac(q + off), down = ss(0, 0.62, u) * (1 - ss(0.7, 1, u)), lift = sin(PI * clamp((u - 0.68) / 0.32, 0, 1)); leg(p, n, x, mix(24, 9, down) * on + 5 * lift, mix(18, mix(44, 27, down), on), 0.15 + 0.35 * lift); }
    leg(p, 'legBL', 9.5, 0, -10); leg(p, 'legBR', -9.5, 0, -14); p.eyes.open = 0.5 + 0.2 * sin(t * 1.3); return p;
  }
  // Something over there: up goes the head, forward the ears
  function perk(t, to) {
    const p = Lib.clips.idle.pose(0.02), k = ss(0, 0.14, t); p.head.y += 6 * k; p.head.z += 3 * k; p.head.yaw += to * k; p.head.pitch -= 0.06 * k; p.chest.y += 2 * k;
    for (const n of ['earL', 'earR']) { p[n].pitch -= 0.12 * k; p[n].splay = (p[n].splay || 0) - 0.06 * k; } p.tail.lift += 0.35 * k; return p;
  }
  // Where has it gone? One way, the other way, and once more
  function seek(t) {
    const p = perk(1, 0), a = mix(0, 0.95, ss(0.1, 0.35, t)) - 1.9 * ss(0.85, 1.15, t) + 1.5 * ss(1.7, 1.95, t) - 0.55 * ss(2.4, 2.7, t); p.head.yaw += a; p.head.roll += 0.08 * a; p.eyes.open = blink(t + 0.6, 1.9); return p;
  }
  // Nose to nose with a friend, eyes shut, a rub to one side and to the other
  function nuzzle(t) {
    const p = Lib.clips.idle.pose(0.02), k = ss(0, 0.35, t), w = sin(t * 3.4); p.head.z += 6.5 * k; p.head.y -= 4.5 * k; p.head.pitch += 0.12 * k; p.head.roll += 0.24 * w * k; p.head.yaw += 0.16 * sin(t * 3.4 + 0.7) * k; p.chest.z += 2 * k; p.eyes.open = mix(1, 0.08, k); p.tail.lift += 0.4 * k; p.tail.curlSide = 0.4 * sin(t * 2.3); return p;
  }
  const POSES = { dangle, plunge, crouch, wash, gaze, stalk, scratch, tear, perk, seek, nuzzle };

  // ================================================================ tempers
  /* pace: how fast it goes. top: the most energy it ever has. burn: how fast that is spent. nap: how much sleep it takes to have it back. w: how much rather than others
   * it does a thing, see MENU. sits, sleeps: which postures it likes (cats). bed: where it sleeps, open: just where it is. yes: how readily it
   * joins in, to greet and to play. cuddle: sleeps beside somebody. nerve: how near something has to drop to frighten it, and how likely it is
   * to put its back up. kick: seconds in the hand until it struggles, and until it does so again. sight, bore: how well it notices the pointer and how
   * long it cares for it. blink: slow blinks at whoever is near. room: it does not like anybody nearer than that.
   * fond: how likely it is to rub against the pointer once it has it; hiss: to spit at what frightens it, rather than to put its back up */
  const EVEN = { pace: 1, top: 1, burn: 0.8, nap: 1, w: {}, sits: { gaze: 3, prim: 1.5, splay: 1, loaf: 2, crossed: 1, lounge: 1 }, sleeps: { curl: 3, dead: 1, long: 1, sploot: 1 }, bed: { house: 3, carton: 3, open: 2.5 }, yes: [0.95, 0.8], cuddle: 0.65, nerve: [62, 0.6], kick: [3, 6, 4, 9], sight: 1, bore: 1, blink: 0.3, room: 0, fond: 0.3, hiss: 0.3 };
  const TEMPERS = {
    // sleeps a lot, walks slowly
    lazy: { pace: 0.7, top: 0.58, burn: 1.7, nap: 2.6, w: { stroll: 0.45, trot: 0.06, sit: 2.4, wash: 1.1, stretch: 1.6, hunt: 0.12, zoom: 0.03, play: 0.3, ball: 0.25, fetch: 0.3, frolic: 0.35, slalom: 0.4, ramp: 0.3, park: 2.5, tag: 0.1, spar: 0.18, greet: 0.6, trail: 0.2, hide: 0.6, nap: 3, flutter: 0.2, rake: 0.7, wrestle: 0.12, eat: 1.6, petal: 0.3, knead: 1.6 },
      sits: { splay: 3, loaf: 2, lounge: 4, crossed: 1, gaze: 0.4, draped: 3.4, chinrest: 3.4, rug: 2.6 }, sleeps: { dead: 3, long: 3, sploot: 2, curl: 0.4, comma: 2.4, pillow: 2 }, bed: { house: 2, carton: 2, open: 6 }, yes: [0.8, 0.3], nerve: [46, 0.25], kick: [8, 15, 9, 16], sight: 0.6, bore: 0.5 },
    // forever lying in wait, jumping at things and teasing the others
    playful: { pace: 1.12, burn: 0.42, nap: 0.65, w: { stroll: 1, trot: 2, sit: 0.35, wash: 0.35, hunt: 2.6, zoom: 2.4, play: 2, ball: 1.6, fetch: 1.8, frolic: 1.8, slalom: 1.5, ramp: 1.8, park: 0.5, tag: 3.2, spar: 2.4, belly: 2.2, trail: 1.3, nap: 0.5, flutter: 2.4, wrestle: 2.8, rake: 1.4, rub: 0.5, petal: 2.4, knead: 0.4 },
      sits: { splay: 2, gaze: 2.5, lounge: 1.6, prim: 0.4, hunker: 2.4, chinrest: 0.7 }, sleeps: { dead: 2, sploot: 3, long: 1, curl: 0.6 }, yes: [0.95, 1], nerve: [56, 0.5], kick: [2, 4, 3, 6], sight: 1.25, bore: 1.4, fond: 0.15 },
    // goes to see what everything is
    curious: { pace: 1.08, burn: 0.55, nap: 0.75, w: { stroll: 1.6, trot: 1.9, sit: 0.5, wash: 0.45, frolic: 1.4, inspect: 6, greet: 1.5, trail: 2, hide: 1.3, nap: 0.7, flutter: 1.8, rub: 0.8, petal: 1.8, knead: 0.6 },
      sits: { prim: 3, gaze: 4, crossed: 0.8, sphinx: 2.4, chinrest: 0.7 }, sleeps: { sploot: 2, curl: 1.5, long: 1 }, bed: { house: 2, carton: 6, open: 3 }, yes: [1, 0.9], nerve: [58, 0.4], sight: 1.6, bore: 1.3, blink: 0.4 },
    // jumps at every noise and is gone
    shy: { top: 0.85, burn: 1, nap: 1.2, w: { stroll: 0.7, frolic: 0.6, trot: 0.6, sit: 1.1, wash: 1.4, hunt: 0.5, zoom: 0.4, tag: 0.35, spar: 0.1, greet: 0.5, belly: 0.1, hide: 7, inspect: 0.4, flutter: 0.5, wrestle: 0.05, rub: 0.7, petal: 0.8, knead: 0.9 },
      sits: { loaf: 4, prim: 1, gaze: 2, hunker: 3.2, rug: 0.4, draped: 0.5 }, sleeps: { curl: 5, sploot: 0.2, mask: 3, dead: 0.2 }, bed: { house: 5, carton: 9, open: 0.6 }, yes: [0.55, 0.25], cuddle: 0.5, nerve: [125, 1], kick: [1.2, 2.4, 2.5, 5], sight: 0.8, bore: 0.5, blink: 0.25, fond: 0.1 },
    // wants to be with somebody
    sweet: { top: 0.95, w: { stroll: 0.8, sit: 1.1, greet: 3.4, trail: 3, belly: 2, tag: 0.8, spar: 0.4, hide: 0.3, court: 5, inspect: 0.6, rub: 5, wrestle: 0.6, hunt: 0.7, petal: 0.8, knead: 4 },
      sits: { crossed: 2.4, loaf: 1.4, prim: 1.4, lounge: 2, splay: 0.8, hipsit: 2.4 }, sleeps: { curl: 2, long: 2, dead: 1.2, pillow: 2.6, mask: 2 }, bed: { house: 2, carton: 2, open: 3 }, yes: [1, 0.85], cuddle: 1, nerve: [62, 0.7], kick: [12, 20, 12, 20], sight: 1.3, bore: 3, blink: 1, fond: 1, hiss: 0.1 },
    // likes to be alone, and nobody carries it about for long
    grumpy: { pace: 0.92, top: 0.85, burn: 1, nap: 1.4, w: { stroll: 1, trot: 0.6, sit: 1.6, wash: 1.3, zoom: 0.4, play: 0.6, tag: 0.05, spar: 0.1, greet: 0.05, fetch: 0.45, frolic: 0.7, trail: 0, belly: 0.1, hide: 1.2, nap: 1.4, inspect: 0.5, flutter: 0.4, wrestle: 0.02, rake: 1.5, rub: 0.5, hunt: 0.8, petal: 0.35, knead: 0.6 },
      sits: { prim: 3, loaf: 4, crossed: 0.6, hunker: 2.8, sphinx: 2, chinrest: 2.4, splay: 0.5 }, sleeps: { curl: 4, long: 0.5 }, bed: { house: 5, carton: 5, open: 3 }, yes: [0.15, 0.06], cuddle: 0, nerve: [70, 0.95], kick: [0.8, 1.5, 1.2, 2.6], sight: 0.7, bore: 0.45, blink: 0, room: 92, fond: 0, hiss: 0.75 },
  };
  for (const n in TEMPERS) TEMPERS[n] = Object.assign({}, EVEN, TEMPERS[n]);

  // ================================================================ who it is
  const Mind = g.CompanionMind || null, Kit = g.CritterKit || null;
  const kind = () => critterOf(activeStyle);                    // null: a cat
  const FOUR = { dog: 1, beast: 1, round: 1 };                  // bodies that hang from the scruff as a cat does
  const limp = (sp) => !sp || Boolean(Kit && FOUR[(Kit.SPECIES[sp] || {}).kind]);
  const blendOf = (sp) => (sp ? Mind.blend : CP.lerp);
  const standing = (sp, t) => { const c = clipFor(activeStyle, 'idle'); return c.pose(frac(t / c.duration)); };
  // the usual body of an animal, moved into one of the poses above: what only it has (jaws, wings, wheels) stays as it is
  function worn(sp, t, pose) {
    if (!sp) return pose;
    const p = standing(sp, t); if (!limp(sp)) { p.root.y += pose.root.y; Object.assign(p.shadow, pose.shadow); return p; }
    for (const k in pose) if (p[k]) p[k] = Object.assign({}, p[k], pose[k]); return p;
  }
  const HOOK = 80; // the height of the scruff in the held pose

  // ================================================================ state
  const GRAVITY = 1900, SLANT = 0.5; // px/s²; how much slower it goes up the screen than across it
  const S = {
    on: false, mode: 'foot', last: 0, t: 0, clock: 0, say: '',
    H: { x: 0, y: 0 }, way: 0, pace: 0,                          // the lure, where it is heading and how fast
    G: { x: 0, y: 0 }, h: 0, v: { x: 0, y: 0, z: 0 }, yaw: -0.8, // off its feet: spot on the floor, height, speed
    A: { x: 0, y: 0 }, o: { x: 0, y: 0 },                        // the middle of the window and how far it is from where it belongs
    e: { x: 0, y: 0 }, bob: null, swing: 0, slow: 0, pull: 0, vy: 0, kick: 0, kickAt: 4, giddy: 0, trace: [],
    from: null, fade: 1, fadeT: 1, act: null, actT: 0,
    energy: 0.8, plan: [], task: null, past: [], air: 0, long: 1, flips: 0, hit: 0, hard: 0,
    ph: 0, legs: 0, astray: false, reach: 42, cry: null, love: 0, mark: null, // led by hand: stride, how much it walks; reach: from the lure to the animal
    mouse: { x: 0, y: 0, v: 0, eyed: 0, far: 0 }, dull: null, tired: false,  // the pointer: how fast, how long in sight, how far since it lay down; dull: where it was when it became boring
    keen: 1, had: false, mine: false, push: null, news: [], places: {}, me: 0, pal: null, heard: {}, seen: {}, asked: 0, shy: {}, wary: 0, side: 1, toll: 0,
    carry: null, carryT: 0, chew: false, toyAt: {}, toyWas: {}, digAt: 0, coneAt: 0, rampAt: 0, heapAt: 0, // carry: the toy in its mouth, and since when; the others: from when on it may care for them again
    haunted: {}, ears: {}, louds: 0, loud: '', loudTill: 0, jaws: null, preyAt: 0, flauntAt: 0, guardAt: 0, // see haunts.js. haunted: from when on it may care for a place again; loud: what everybody can hear of it, ears: what it has heard already
    need: {}, habit: {}, leans: [], caught: {}, mullAt: 0, hour: undefined, // see instincts.js. need: how much it wants to wash, to play ..; habit: what it has done lately, and how often; leans: what it is more inclined to for a while; hour: of the day, if it is not to be the real one
    temper: '', M: { tail: 0, ears: 0, blink: 0 }, wink: null, winkAt: 5, cross: 0, puff: 0, hunger: 0.5, thirst: 0.5, fly: null, swat: null, up: 0, gaze: 0, sprung: {}, wild: {}, wildAt: 0, flyAt: 0, leafAt: 0, // how it looks: tail up, ears flat, a slow blink since; cross, puff: for how much longer it is put out, and its fur on end. fly: the butterfly that is with it, in px
    // swat: what it does to a leaf or the butterfly, see step(). up, gaze: how far it looks up, and wants to. sprung, wild: who has jumped at it, whose running about it has noticed. wildAt, flyAt, leafAt: when it may run wild, or care for them, again
    //                                                                 keen: on the ball. mine: it is me who made it roll. news: the things and friends that are new here.
    // pal: whom it plays with, what and which round; heard: whose invitations it has answered; seen: how the others move; asked: how often it has invited; shy: whom it leaves alone until when
  };
  let dice = random;
  const nature = () => TEMPERS[S.temper] || EVEN;
  const pick = (W) => { const all = Object.entries(W); let r = dice() * all.reduce((a, [, v]) => a + v, 0); for (const [n, v] of all) { r -= v; if (r < 0) return n; } return all[0][0]; };
  const between = (a, b) => a + (b - a) * dice();
  const fadeFrom = (dur) => { S.from = shown ? shown.pose : null; S.fade = dur; S.fadeT = 0; };
  const act = (f) => { if (S.act === f) return; fadeFrom(S.act && shown && abs(wrap(shown.pose.root.roll || 0)) > 0.5 ? 0.42 : 0.2); S.act = f; S.actT = 0; }; // up from its back takes a moment
  const rootAt = () => ({ x: S.A.x + (shown ? shown.dx : 0), y: S.A.y + (shown ? shown.dy : 0) }); // where it was last drawn

  // ================================================================ what it feels like doing
  const later = (...tasks) => { S.plan.push(...tasks.flat()); };
  const inside = (p, b, m = 0) => p.x >= b.l - m && p.x <= b.r + m && p.y >= b.t - m - (b.up || 0) && p.y <= b.b + m + (b.down || 0);
  // ---- things that stand about: nobody walks through them
  const blocks = (w) => THINGS.filter((n) => w[n] && Home.KINDS[n].flat !== 'dry').map((n) => { const [side, back, front] = Home.KINDS[n].floor, u = w.scale, p = w[n]; return { of: n, l: p.x - (side + 32) * u, r: p.x + (side + 32) * u, t: p.y - (back * SE + 8) * u, b: p.y + (front * SE + 12) * u }; }).concat((w.cones || []).map((p) => { const u = w.scale; return { of: 'cones', l: p.x - 40 * u, r: p.x + 40 * u, t: p.y - 13 * u, b: p.y + 13 * u }; }));
  const cuts = (a, b, R) => { // does the way from a to b lead through it?
    let t0 = 0, t1 = 1; for (const [p, d, lo, hi] of [[a.x, b.x - a.x, R.l, R.r], [a.y, b.y - a.y, R.t, R.b]]) { if (abs(d) < 1e-6) { if (p <= lo || p >= hi) return false; continue; } let u = (lo - p) / d, v = (hi - p) / d; if (u > v) [u, v] = [v, u]; t0 = max(t0, u); t1 = min(t1, v); } return t0 < t1;
  };
  function round(from, to, w) { // the next corner on the way to `to`, or `to` itself
    const u = w.scale, close = w.blocks.find((q) => inside(from, q) && !inside(to, q) && cuts(from, to, { l: q.l + 32 * u, r: q.r - 32 * u, t: q.t + 8 * u, b: q.b - 12 * u })); // right beside a thing, and it is in the way: away from it first
    if (close) { const q = close, m = 9 * u, ways = [{ x: from.x, y: q.b + m }, { x: q.l - m, y: from.y }, { x: q.r + m, y: from.y }, { x: from.x, y: q.t - m }].filter((c) => inside(c, w.lane || w.box)), far = (c) => hypot(c.x - from.x, (c.y - from.y) / SE); if (ways.length) return ways.sort((a, b) => far(a) - far(b))[0]; }
    const all = [...w.blocks, ...w.folk].filter((q) => !inside(from, q) && !(S.pal && q.of === S.pal.id)); let R = all.find((q) => cuts(from, to, q)); if (!R || inside(to, R)) return to;
    for (let i = 0; i < all.length; i++) { // things that touch are gone round as one
      const q = all[i], U = { l: min(R.l, q.l), r: max(R.r, q.r), t: min(R.t, q.t), b: max(R.b, q.b) }; if (q.l < R.r && q.r > R.l && q.t < R.b && q.b > R.t && (U.l < R.l || U.r > R.r || U.t < R.t || U.b > R.b) && !inside(from, U) && !inside(to, U)) { R = U; i = -1; }
    }
    let best = null, bd = 1e9; const m = 7 * w.scale;
    for (const c of [{ x: R.l - m, y: R.t - m }, { x: R.r + m, y: R.t - m }, { x: R.l - m, y: R.b + m }, { x: R.r + m, y: R.b + m }]) { const d = hypot(c.x - from.x, c.y - from.y), e = d + hypot(to.x - c.x, to.y - c.y) + (cuts(c, to, R) ? 160 : 0); if (d > 3 && inside(c, w.lane || w.box) && !cuts(from, c, R) && e < bd) { bd = e; best = c; } }
    return best || to;
  }
  const spot = (w, near, far) => { // somewhere on the floor, not under the pointer: there is work going on
    let best = null;
    for (let i = 0; i < 24; i++) {
      const q = { x: between(w.box.l, w.box.r), y: between(w.box.t, w.box.b) }, d = hypot(q.x - S.H.x, (q.y - S.H.y) / SLANT), busy = hypot(q.x - w.x, q.y - w.y) < 170 || w.blocks.some((b) => inside(q, b)) || w.others.some((f) => hypot(q.x - f.x, (q.y - f.y) / SLANT) < 95 * w.scale);
      if (d >= near && d <= far && !busy) return q;
      if (!busy) best = q;
    }
    return best || { x: S.H.x, y: S.H.y };
  };

  /* Something behind it: round first, on the spot, and only then off after it. The engine would draw it along by its nose and it would
     run backwards for a while. A task that says where it wants to go is held up meanwhile. -> true while it turns */
  const DEXTROUS = () => swivels(kind()) && kind() !== 'crab'; // a car has to drive round, a snake winds, and sideways is how a crab goes
  function veer(p, top, w) {
    const car = w.shelf && isVehicle(kind());
    const gx = p.x - S.G.x, gz = (p.y - S.G.y) / SE; if (S.astray || S.clock < S.round || !DEXTROUS() && !car || hypot(gx, gz) < 0.4 * S.reach * w.scale || abs(wrap(atan2(gx, gz) - S.yaw)) < 1.15) return false;
    S.pivot = { a: atan2(gx, gz), rate: car ? 3.4 : top > 200 ? 9.5 : 5.5, t: 0, car }; act(null); return true;
  }
  function pivoting(dt, w) {
    const Q = S.pivot, sp = kind(), e = wrap(Q.a - S.yaw); if (abs(e) < 0.12 || Q.t > (Q.car ? 2.4 : 1.2)) return null; Q.t += dt; const want = clamp(e * 9, -Q.rate, Q.rate); Q.v = (Q.v || 0) + clamp(want - (Q.v || 0), -70 * dt, 70 * dt); S.yaw = wrap(S.yaw + clamp(Q.v * dt, -abs(e), abs(e)));
    if (Q.car) return standing(sp, S.clock); const quick = Q.rate > 7, stride = sp ? Mind.clips(sp)._.stride.walk : Lib.strideLength.walk; S.ph += abs(Q.v) * (quick ? 9 : 11) / stride * dt; S.legs += (1 - S.legs) * ease(dt, 0.05); return gait();
  }

  /* A task: begin() once, then step(dt, w, t) until it says true. Speeds in cat units a second.
     rest: how lazily it may be drawn (1 every frame, 3 every third). firm: it does not look up from it */
  const go = (to, speed) => ({ name: speed > 200 ? 'run' : 'walk', cost: speed > 200 ? 0.03 : 0.005,
    begin(w) { act(null); this.to = typeof to === 'function' ? to(w) : to; this.best = 1e9; this.stuck = 0; this.v = speed * nature().pace; },
    step(dt, w) {
      const T = round(S.H, this.to, w); if (veer(T, speed, w)) return false; const rest = hypot(this.to.x - T.x, (this.to.y - T.y) / SLANT), dx = T.x - S.H.x, dy = (T.y - S.H.y) / SLANT, d = hypot(dx, dy), near = 12 * w.scale + S.pace * 0.02;
      this.stuck = d + rest < this.best - 1 ? 0 : this.stuck + dt; this.best = min(this.best, d + rest);
      if (!rest && d < near || this.stuck > 1.5) { S.pace = 0; return true; }
      // it curves into its way rather than turning on the spot, and slows down for sharp bends and at the end
      if (S.pace < 8) S.way = atan2(dy, dx);
      const e = wrap(atan2(dy, dx) - S.way), rate = rest ? 7 : speed > 200 ? 4.2 : 2.4; S.way += clamp(e, -rate * dt, rate * dt) + (d > 90 && !rest ? 0.25 * sin(S.clock * 0.9) * dt : 0);
      const want = min(this.v, 30 + (d + rest) * (speed > 200 ? 3.4 : 2.2) / w.scale) * max(0.25, cos(clamp(e, -1.4, 1.4)));
      S.pace += clamp(want - S.pace, -900 * dt, (speed > 200 ? 700 : 170) * dt);
      const step = min(S.pace * w.scale * dt, d); S.H.x += cos(S.way) * step; S.H.y += sin(S.way) * SLANT * step; return false;
    } });
  const pause = (sec) => ({ name: 'pause', begin() {}, step: (dt, w, t) => t > sec });
  const hold = (name, make, sec) => ({ name, rest: 2, begin() { act(make); }, step: (dt, w, t) => t > sec, end() { act(null); } });
  const once = (name, sec) => ({ name, begin() { act(null); S.does = name; }, step: (dt, w, t) => t > sec }); // one of the engine's own
  /* A posture: into it by way of others, a while in it, and out of it again the same way. The way it faces stays the way it faces; left or
     right is up to it, so it takes the side that is not hidden behind its back */
  const STAND = () => Lib.clips.idle.pose(0.02), SIT = (t) => Lib.clips.sit.pose(frac(t / 4)), DOWN = (t, seed, flip) => Shape.POSTURES.loaf(0.2, 0, flip);
  const BY = { loaf: [SIT], crossed: [SIT], lounge: [DOWN], curl: [SIT, DOWN], long: [DOWN, Shape.POSTURES.lounge], dead: [DOWN, Shape.POSTURES.lounge], belly: [DOWN, Shape.POSTURES.lounge], sploot: [DOWN] };
  const settle = (what, sec, o) => Object.assign({ name: 'sit', rest: 1, begin() {
      const seed = floor(dice() * 99), flip = sin(S.yaw) > 0.05, chain = [STAND, ...(BY[what] || []), what === 'gaze' ? (t) => gaze(t, seed) : Shape.POSTURES[what]], n = chain.length - 1, long = 0.4 * n + 0.1; this.long = long; this.f = what;
      act((t) => { const s = n * ss(0, long, t) * (1 - ss(sec, sec + long, t)), i = min(n - 1, floor(s)), k = s - i; return k >= 1 ? chain[n](t, seed, flip) : CP.lerp(chain[i](t, seed, flip), chain[i + 1](t, seed, flip), k); });
    }, step(dt, w, t) { this.rest = t > this.long + 0.3 && t < sec - 0.1 ? (this.asleep ? 4 : 2) : 1; return t > sec + this.long || this.asleep && t < sec - 0.2 && S.energy >= nature().top && this.up(t); },
    up(t) { sec = t; return false; }, end() { act(null); } }, o);
  // it sits, washes and stretches the way it happens to face
  // it stays where it is and does there what comes to its mind, see instincts.js; what has wheels only parks
  const sit = (sec) => (Wits.table() ? Wits.flow({ sec }) : Object.assign(once('sit', min(sec, 6)), { name: 'sit' }));
  const clean = (sec) => (Wits.table() ? Wits.flow({ first: 'wash', sec, lean: { wash: 3 } }) : pause(1));
  const fuss = (name, what, sec) => settle(what, sec, { name });
  const doze = (sec) => (Wits.table() ? [Wits.flow({ sleep: true, sec })] : [nap(sec), wake()]);
  const nap = (sec) => ({ name: 'nap', cost: -0.02, begin() { act(null); lens.nap = true; lens.awake = false; }, rest: 1,
    step(dt, w, t) { this.rest = t > 6 ? 3 : 1; return t > sec || S.energy >= nature().top; },
    end() { lens.nap = false; } });
  const wake = () => ({ name: 'wake', firm: true, begin(w) { act(null); lens.nap = false; lens.awake = false; this.way = inside(forward(12 * w.scale), w.box) ? 1 : -1; }, // a stir of the lure, and the engine yawns and gets up by itself
    // (it counts in pixels, and up and down the slanted floor they are few: on until it has noticed)
    step(dt, w, t) { const deaf = S.is === 'sleep' || S.is === 'lieDown'; if (deaf) this.up = t; if (t < 0.3 || deaf && t < 2) { S.H.x += this.way * 60 * dt * sin(S.yaw); S.H.y += this.way * 60 * dt * SE * cos(S.yaw); } return t > (this.up || 0) + 3; } });
  const play = (sec) => ({ name: 'play', cost: 0.012, begin() { act(null); lens.toy = activeConfig.idleToy; idleTimer = PLAY_START_SEC; lastKeepAwakeAt = -10; },
    step(dt, w, t) { if (t > sec && !this.over) { this.over = t; idleTimer = PLAY_END_SEC; } return this.over && t > this.over + 0.6; }, end() { lens.toy = 'none'; } });
  const forward = (d) => ({ x: S.H.x + sin(S.yaw) * d, y: S.H.y + cos(S.yaw) * d * SE });
  const ahead = (d) => (w) => { const q = forward(d * w.scale); return { x: clamp(q.x, w.box.l, w.box.r), y: clamp(q.y, w.box.t, w.box.b) }; };
  const strike = () => ({ name: 'pounce', begin() { act(null); S.hit = 3; }, step: (dt, w, t) => t > 0.75 });

  // ---------------------------------------------------------------- after the pointer, after the ball
  const SIGHT = (w) => (190 + 110 * w.scale) * nature().sight, LOST = (w) => SIGHT(w) * 1.4;  // px: it notices what moves within, and loses what gets farther away
  const turnTo = (p) => clamp(wrap(atan2(p.x - S.G.x, (p.y - S.G.y) / SE) - S.yaw), -1.1, 1.1);
  const onFloor = (p, w) => ({ x: clamp(p.x, w.box.l, w.box.r), y: clamp(p.y, w.box.t, w.box.b) });
  const signal = (s, sec) => { S.mark = { s, t: 0, sec }; };
  // it has seen something: a look at it first
  const notice = (what) => (kind() ? pause(0.22) : { name: 'notice', firm: true, begin(w) { const to = turnTo(what(w) || w); act((t) => perk(t, to)); }, step: (dt, w, t) => t > 0.3, end() { act(null); } });
  // two after the same thing keep a cat's length between them: whoever is closer pushes the spot it runs for to its own side. Not in a game of two
  function apart(w, p) {
    let { x, y } = p; const far = 64 * w.scale;
    for (const o of w.others) {
      if (o.m !== 'foot' || o.z || S.pal && (o.i === S.pal.id || S.pal.game !== 'tag')) continue; const dx = S.G.x - o.x, dy = (S.G.y - o.y) / SE, d = hypot(dx, dy); if (d >= far) continue;
      const k = 1.8 * (far - d); if (d > 8 * w.scale) { x += dx / d * k; y += dy / d * k * SE; } else x += (S.me < o.i ? -1 : 1) * k;
    } return x === p.x && y === p.y ? p : onFloor({ x, y }, w);
  }
  // the lure goes after a thing that moves, no faster than its legs
  function hunt(dt, w, at, top) {
    const p = apart(w, at);
    if (veer(p, top, w)) return hypot(p.x - S.H.x, p.y - S.H.y); const dx = p.x - S.H.x, dy = p.y - S.H.y, d = hypot(dx, dy), far = hypot(dx, dy / 0.7) || 1, want = min(top, far / w.scale / 0.07); S.pace += clamp(want - S.pace, -5000 * dt, 1500 * dt);
    const q = min(1, S.pace * w.scale * dt / far); S.H.x += dx * q; S.H.y += dy * q; if (d > 4) S.way = atan2(dy / SLANT, dx); return d * (1 - q);
  }
  const legs = () => (380 + 170 * S.energy) * nature().pace; // how fast it can run, tired or fresh
  // several after the same thing: side by side, each with a place of its own in the row, not all of them on one spot
  function abreast(w, P, T) {
    const all = w.others.filter((o) => o.m === 'foot' && o.d === T.name), k = all.filter((o) => o.i < S.me).length, n = all.length + 1; if (n < 2) return P;
    const dx = P.x - (S.G.x + all.reduce((a, o) => a + o.x, 0)) / n, dy = (P.y - (S.G.y + all.reduce((a, o) => a + o.y, 0)) / n) / SE, d = hypot(dx, dy); if (d > 34 * w.scale || !T.row) T.row = { x: -dy / (d || 1), y: dx / (d || 1) };
    if (w.shelf) return onFloor(Shelf.row(k, P, w.scale), w); const far = [0, 1, -1, 2, -2, 3][k] * 50 * w.scale; return onFloor({ x: P.x + T.row.x * far, y: P.y + T.row.y * far * SE }, w);
  }
  const chase = () => ({ name: 'chase', firm: true,
    begin(w) { act(null); this.quiet = 0; this.next = between(0.9, 1.6); this.bore = between(4, 7) * nature().bore; this.rub = 0; this.fond = !kind() && dice() < nature().fond; S.pace = max(S.pace, 60); },
    step(dt, w) {
      const P = onFloor(w, w), d = hypot(P.x - S.H.x, P.y - S.H.y); this.cost = S.pace > 200 ? 0.012 : 0.002;
      if (d > LOST(w)) { // out of sight: to where it was last seen, and a look round there
        const k = min(1, SIGHT(w) * 0.75 / d); signal('?', 1.7); later(go({ x: S.H.x + (P.x - S.H.x) * k, y: S.H.y + (P.y - S.H.y) * k }, 250), kind() ? pause(1.3) : hold('seek', seek, 2.9)); return true;
      }
      if (S.energy < 0.1) { S.tired = true; later(sit(between(6, 9))); return true; }
      const off = hunt(dt, w, abreast(w, P, this), legs()); this.quiet = off < 14 * w.scale && S.mouse.v < 30 ? this.quiet + dt : 0;
      const fond = this.fond; if (S.act && (this.quiet < 0.02 || this.quiet > this.rub)) act(null);
      if (w.hit && off < 60 * w.scale) { S.hit = w.hit; S.say = 'tap'; }
      else if (fond && this.quiet > this.next && !this.rub && brushes(w, POINTER, 'pointer')) { const more = dice() < 0.5; if (!more) S.dull = { x: w.x, y: w.y }; later(brush(POINTER, 'pointer', 2 + floor(dice() * 3)), more ? chase() : sit(between(4, 8))); return true; } // to and fro along it, as they do with legs
      else if (fond && this.quiet > this.next) { act(nuzzle); this.rub = this.quiet + between(1.6, 2.6); this.next = this.rub + between(2.5, 5); S.love = 2.2; S.winkAt = S.clock + 3; if (dice() < 0.5) S.say = 'purr'; } // rubs against it instead of clawing at it
      else if (!fond && this.quiet > this.next) { S.hit = 1 + floor(dice() * 2.6); this.next = this.quiet + between(1.1, 2.4); } // is it alive?
      if (!this.quiet) this.next = between(0.9, 1.6);
      if (this.quiet > this.bore) { S.dull = { x: w.x, y: w.y }; later(pause(0.3), fond && dice() < 0.45 ? Wits.flow({ first: 'knead', sec: between(6, 20) }) : dice() < 0.5 ? sit(between(3, 7)) : kind() ? pause(1) : clean(between(4, 7))); return true; }
      return false;
    } });
  const ballAt = (w) => w.ball && { x: w.ball.x, y: w.ball.y + 12 }; // its foot
  const game = () => ({ name: 'ball', firm: true, cost: 0.008,
    begin() { act(null); this.blow = 0; this.cool = 0; this.idle = 0; this.n = 0; S.pace = max(S.pace, 60); },
    step(dt, w, t) {
      const B = w.ball; if (!B) return true;
      // somebody else is at it: lie in wait beside it until it comes rolling
      const foot = { x: B.x, y: B.y + 12 }, mine = span(S.G, foot, w), first = w.others.find((f) => f.m === 'foot' && f.d === 'ball' && span(f, foot, w) < min(mine - 12, 75)), aside = first ? { x: S.G.x - foot.x, y: S.G.y - foot.y } : null, ring = aside && 92 * w.scale / (hypot(aside.x, aside.y / SE) || 1);
      this.wait = first ? (this.wait || 0) + dt : 0; if (this.wait > 5) { later(pause(0.4), sit(between(4, 8))); return true; }
      const P = onFloor(first ? { x: foot.x + aside.x * ring, y: foot.y + aside.y * ring } : { x: B.x + B.vx * 0.1, y: B.y + 12 + B.vy * 0.1 }, w), off = hunt(dt, w, P, legs()), high = B.y + 12 < w.box.t ? 100 * w.scale : 30 * w.scale; this.cool -= dt;
      const there = !first && abs(B.x - S.H.x) < 30 * w.scale && abs(B.y + 12 - S.H.y) < high && S.reached; this.idle = there || first ? 0 : this.idle + dt;
      if (this.blow > 0) { this.blow -= dt; if (this.blow <= 0 && there && !B.held) this.bat(w); }
      else if (there && off < 12 * w.scale && this.cool <= 0 && !(S.keen <= 0)) { const side = high > 50 * w.scale ? 3 : 1 + floor(dice() * 2.35); S.hit = side; this.blow = side === 3 ? 0.21 : 0.17; this.cool = between(0.5, 0.95); }
      if (S.energy < 0.08) S.keen = min(S.keen, 0);
      if (S.keen <= 0 && this.blow <= 0 && this.cool < 0.35 || this.idle > 7 || t > 70) { S.keen = 0.05; S.tired = S.energy < 0.12; later(pause(0.4), dice() < 0.6 ? sit(between(4, 9)) : kind() ? pause(1) : clean(between(4, 8))); return true; }
      return false;
    },
    bat(w) { // away it goes, more or less the way the animal faces, and rather into the open than into a corner
      const B = w.ball, a = S.yaw + between(-0.6, 0.6), mx = (w.box.l + w.box.r) / 2, my = (w.box.t + w.box.b) / 2, k = 0.45 * ss(0.55, 1, max(abs(B.x - mx) / (mx - w.box.l), abs(B.y - my) / (my - w.box.t))), c = hypot(mx - B.x, my - B.y) || 1;
      const x = sin(a) * (1 - k) + (mx - B.x) / c * 2 * k, y = cos(a) * 0.6 * (1 - k) + (my - B.y) / c * 2 * k, l = hypot(x, y) || 1, v = between(240, 640) * (0.6 + 0.4 * w.scale);
      S.push = { x: x / l * v, y: y / l * v }; S.mine = true; S.keen -= between(0.07, 0.16); this.n++;
    } });
  // what goes on around it: is there anything worth getting up for?
  function attend(dt, w) {
    const M = S.mouse, step = hypot(w.x - M.x, w.y - M.y), T = S.task, B = w.ball; M.x = w.x; M.y = w.y; M.v += (step / dt - M.v) * ease(dt, 0.09);
    if (S.tired && S.energy > 0.32) S.tired = false;
    if (S.dull && hypot(w.x - S.dull.x, w.y - S.dull.y) > 70) S.dull = null;
    const asleep = T && (T.name === 'nap' || T.asleep), up = (...tasks) => { if (T && T.led) { T.leave(true); S.plan = tasks; return; } forget(); act(null); later(...tasks); }; // out of the house first, then after it
    if (!B) { S.had = false; S.mine = false; S.keen = 1; }
    else {
      const v = hypot(B.vx, B.vy); if (!S.had || B.held) { S.had = true; S.mine = false; S.keen = max(S.keen, 1); } else if (S.mine && v < 30) S.mine = false;
      if (!(T && T.name === 'ball')) S.keen = min(1, S.keen + 0.008 * dt);
      const lively = B.held || v > 80 && !S.mine, d = hypot(B.x - S.G.x, B.y - S.G.y);
      if (lively && S.keen > 0.5 && !S.tired && playful() && !(T && T.firm && T.name !== 'chase') && S.plan.every((q) => q.name !== 'ball') && (!asleep || d < 130 * w.scale)) { up(notice(ballAt), game()); return; }
    }
    if (!w.near || S.clock < S.stay && T && T.led) return; // it has only just been put down there
    if (S.temper === 'shy' && !kind() && M.v > 1500 && !asleep && !(T && (T.led || T.firm)) && S.clock > S.wary && hypot(w.x - S.G.x, w.y - S.G.y) < 210 * w.scale + 40) { fright({ x: w.x, y: w.y }, w); return; }
    // the pointer: seen for a moment, and moving
    const d = hypot(w.x - S.G.x, w.y - S.G.y), stirs = M.v > 45 && d < (asleep ? 100 * w.scale : SIGHT(w)); M.eyed = T && T.firm ? 0 : clamp(M.eyed + (stirs ? dt : -dt * 0.7), 0, 0.5);
    if (stirs && M.eyed > (asleep ? 0.3 : 0.12) && !S.tired && !S.dull && !(T && T.firm) && S.plan.every((q) => q.name !== 'chase')) { M.eyed = 0; if (!T || !T.led) signal('!', 0.7); const wait = !kind() && M.v < 700 && span(onFloor(w, w), S.G, w) > 135 && dice() < min(0.75, 0.42 * (nature().w.hunt === undefined ? 1 : nature().w.hunt)); up(notice((q) => q), wait ? prowl((q) => (q.near ? onFloor(q, q) : null), 'pointer') : chase()); return; }
  }
  // the butterfly, and what comes down from above: worth a look, if nothing better is going on
  function drift(dt, w) {
    const T = S.task; if (kind() || S.tired || S.pal || !T || !['sit', 'pause', 'wash', 'walk', 'watch'].includes(T.name) || S.act && T.name === 'watch' || S.plan.some((q) => q.led || q.firm)) return;
    const like = (n) => (nature().w[n] === undefined ? 1 : nature().w[n]), up = (...tasks) => { forget(); act(null); later(...tasks); };
    if (w.fly && S.clock > S.flyAt && S.energy > 0.2 && span(w.fly, S.G, w) < 300 * nature().sight && dice() < dt * 0.16 * like('flutter')) { S.flyAt = S.clock + between(14, 34); if (dice() < 0.4) up(watch((q) => q.fly, between(2.5, 6)), ...(dice() < 0.5 ? [] : [pause(0.2)])); else { forget(); act(null); MENU.flutter(w); } return; }
    const L = loneLeaves(w).find((l) => l.h > 45 * w.scale && l.h < 330 * w.scale && span(l, S.G, w) < 280 * nature().sight); if (L && S.clock > S.leafAt && dice() < dt * 0.9 * like('petal')) { S.leafAt = S.clock + between(6, 16); up(mine(L.id, watch(leafOf(L.id), between(1.2, 2.6))), ...(S.energy > 0.2 ? [romp(L.id)] : [])); }
  }
  const playful = () => !isVehicle(kind());

  // ---------------------------------------------------------------- home
  // walking exactly there: the engine only ever comes near
  function amble(dt, w, to, yaw, speed) {
    const sp = kind(), dx = (to.x - S.G.x) / w.scale, dz = (to.y - S.G.y) / (w.scale * SE), d = hypot(dx, dz), e = wrap((d > 7 ? atan2(dx, dz) : yaw) - S.yaw), r = clamp(e, -4.6 * dt, 4.6 * dt), q = min(d, speed * max(0.12, cos(clamp(e, -1.5, 1.5))) * dt);
    if (d > 1e-3) { S.G.x += dx / d * q * w.scale; S.G.y += dz / d * q * w.scale * SE; } S.yaw = wrap(S.yaw + r);
    const v = q / dt + abs(r / dt) * 11; S.ph += v / (sp ? Mind.clips(sp)._.stride.walk : Lib.strideLength.walk) * dt; S.legs += (min(1, v / 28) - S.legs) * ease(dt, 0.07); return d < 0.4 && abs(e) < 0.03;
  }
  const gait = () => { const sp = kind(), stand = standing(sp, S.clock); return S.legs < 0.02 ? stand : blendOf(sp)(stand, sp ? Mind.clips(sp)._.gait('walk', S.ph, S.clock) : Lib.clips.walk.pose(frac(S.ph)), S.legs); };
  const clip = (name, t) => { const c = clipFor(activeStyle, name); return c.at ? c.at(t) : c.pose(c.loop ? frac(t / c.duration) : min(1, t / c.duration), S.yaw); };
  const uses = () => { const q = [S.task, ...S.plan].find((o) => o && o.name !== 'walk' && o.name !== 'run'); return q && q.use || ''; }; // now, or where it is walking to
  const taken = (w, what) => w.others.filter((o) => o.u === what);
  // the house is for cats, the kennel for dogs: which of them could it go into now?
  const lair = () => (!kind() ? 'house' : (Kit.SPECIES[kind()] || {}).kind === 'dog' ? 'kennel' : '');
  const roomy = (w) => { const n = lair(); return n && w[n] && !taken(w, n).length && inside(w[n], w.box, 40 * w.scale); };
  // in at the door, round once, down on the cushion; out again when it has slept enough. All of it goes along if the house is moved
  // a dog lies down with its nose out of the door and its paws over the doorstep
  // here: somebody has just put it in there
  const den = (sec, look = 3.5, n = lair(), here = false) => ({ name: 'den', use: n, led: true, cost: 0,
    begin() { this.k = here ? 'turn' : 'in'; this.t = 0; this.shut = here ? 1 : 0; this.seed = floor(dice() * 99); }, end() { lens.clip = null; lens.over = null; },
    to(k, dur) { this.k = k; this.t = 0; if (dur) fadeFrom(dur); },
    leave(quick) { this.quick = quick; if (this.k === 'in' && !this.shut) this.gone = true; else if (this.k !== 'out' && this.k !== 'up') this.asleep || this.k === 'down' ? this.to('up', 0.25) : this.k === 'knead' ? this.to('out', 0.25) : this.to('out'); },
    pose(dt, w) {
      const P = w[n], u = w.scale, K = Home.KINDS[n], dog = n === 'kennel'; if (!P || this.gone || this.k === 'in' && !this.shut && full(w, n)) return null; this.t += dt; this.asleep = this.k === 'sleep'; this.cost = this.asleep ? -0.022 : 0;
      if (this.at) { S.G.x += P.x - this.at.x; S.G.y += P.y - this.at.y; } this.at = { x: P.x, y: P.y };
      const bed = { x: P.x, y: P.y + K.bed.z * SE * u }, gate = { x: P.x, y: P.y + 42 * SE * u }; let p = null, y = 0;
      if (this.k === 'in') { if (!this.gate) this.gate = amble(dt, w, gate, PI, 78); else if (amble(dt, w, bed, PI, 62)) this.to('turn'); p = gait(); }
      else if (this.k === 'turn') { if (amble(dt, w, bed, dog ? 0 : -0.62, 40)) this.to(dog ? 'peep' : !sec ? 'look' : dice() < 0.5 ? 'knead' : 'down', 0.2); p = gait(); }
      else if (this.k === 'peep') { if (amble(dt, w, { x: P.x, y: P.y + K.sill * SE * u }, 0, 40)) this.to(sec ? 'down' : 'look', 0.2); p = gait(); }
      else if (this.k === 'knead') { if (!this.tread) { this.tread = between(3.5, 7); S.legs = 0; if (dice() < 0.6) S.say = 'purr'; } p = Shape.POSTURES.knead(this.t, 0); if (this.t > this.tread) this.to('down', 0.3); }
      else if (this.k === 'look') { p = dog ? clip('splootAct', this.t) : here ? CP.lerp(standing(null, S.clock), Shape.POSTURES.loaf(this.t, this.seed, false), ss(0, 0.5, this.t) * (1 - ss(look - 0.4, look, this.t))) : standing(null, S.clock); if (this.t > look) this.to('out', 0.3); }
      else if (this.k === 'down') { const C = clipFor(activeStyle, 'lieDown'); p = clip('lieDown', this.t); if (this.t >= C.duration) this.to('sleep', kind() ? 0.4 : 0.05); }
      else if (this.k === 'sleep') { p = clip('sleep', this.t); if (this.t > sec || S.energy >= nature().top && !(here && this.t < 6)) this.to('up', 0.25); }
      else if (this.k === 'up') { const fast = this.quick ? 1.8 : 1, long = kind() ? 0.5 : 2.8 / fast; p = kind() ? standing(kind(), S.clock) : clip('wake', this.t * fast); if (this.t >= long) { S.legs = 0; this.to('out', 0.1); } }
      else { if (amble(dt, w, { x: P.x, y: P.y + 74 * SE * u }, 0, 74)) return null; p = gait(); }
      this.rest = this.asleep && this.t > 4 ? 3 : 1;
      // once it is past the doorstep only what the doorway leaves open is seen of it
      const deep = (P.y - S.G.y) / (SE * u); this.shut = clamp(this.shut + (deep > (this.k === 'out' ? 4 : 16) ? dt : -dt) / 0.22, 0, 1); y = K.bed.y * ss(0, dog ? 14 : 30, deep); p.root.y += y;
      lens.clip = doorway(P, u, this.shut, dog); S.front = this.shut > 0 || deep > 0 ? P.y + 1 : null;
      if (this.shut > 0.5 && p.fx && p.fx.zzz) { lens.over = { zzz: p.fx.zzz, phase: p.fx.phase }; p.fx = Object.assign({}, p.fx, { zzz: 0 }); } else lens.over = null;
      return p;
    } });
  // what the doorway leaves open; k: 0 the wall is not in the way yet .. 1 it is all inside. A dog's paws may lie over the doorstep
  const doorway = (P, u, k, dog) => (k > 0 ? (c) => { const x = 240 + P.x - S.A.x, y = 240 + P.y - S.A.y; Home.door(c, x, y, u * mix(2.6, 1, ss(0, 1, k))); if (dog) { c.rect(x - 60 * u, y - 1, 120 * u, 90 * u); c.rect(x - 26 * u, y - 12 * u, 52 * u, 12 * u); } } : null);
  // somebody lies in there already, or comes first
  const full = (w, n) => taken(w, n).some((o) => o.z || o.i < S.me || o.d === 'den' && o.y < w[n].y);
  const visit = (sec, look, n = lair()) => [go((w) => (w[n] ? { x: w[n].x, y: min(w.box.b, w[n].y + 62 * SE * w.scale) } : S.H), 72), den(sec, look, n)];
  // into the box with a hop over its front, round until it lies right, and out again the same way. mood: sleep, sit (looks out), hide (only just)
  const boxed = (w) => !kind() && w.carton && !taken(w, 'carton').length && inside(w.carton, w.box, 40 * w.scale);
  const crate = (sec, mood, here = false) => ({ name: 'den', use: 'carton', led: true, cost: 0,
    begin() { this.k = here ? 'turn' : 'in'; this.t = 0; this.seed = floor(dice() * 99); this.face = here ? S.yaw : between(-0.75, 0.75); this.curl = mood === 'sleep' && dice() < 0.35; }, end() { lens.clip = null; lens.over = null; },
    to(k, dur) { this.k = k; this.t = 0; if (dur) fadeFrom(dur); },
    leave() { if (this.k === 'in') this.gone = true; else if (this.k === 'hop') this.soon = true; else if (this.k !== 'up' && this.k !== 'off') this.to('up', 0.3); },
    pose(dt, w) {
      const P = w.carton, u = w.scale, K = Home.KINDS.carton; if (!P || this.gone || this.k === 'in' && full(w, 'carton')) return null; this.t += dt; this.asleep = mood === 'sleep' && this.k === 'stay'; this.cost = this.asleep ? -0.022 : 0;
      if (this.at) { S.G.x += P.x - this.at.x; S.G.y += P.y - this.at.y; } this.at = { x: P.x, y: P.y };
      const bed = { x: P.x, y: P.y + K.bed.z * SE * u }, gate = { x: P.x, y: P.y + 32 * SE * u }, leap = (a, b) => { const f = ss(0, 1, (this.t - 0.2) / 0.44); S.G.x = mix(a.x, b.x, f); S.G.y = mix(a.y, b.y, f); up = 33 * 4 * f * (1 - f); return f > 0 ? plunge(S.clock, f) : crouch(S.clock, 0.9 * ss(0, 0.17, this.t)); };
      let p = null, up = 0, within = true;
      if (this.k === 'in') { within = false; if (amble(dt, w, gate, PI, 78)) this.to('hop', 0.12); p = gait(); }
      else if (this.k === 'hop') { p = leap(gate, bed); within = this.t > 0.43; if (this.t > 0.64) { S.legs = 0; this.to(this.soon ? 'up' : 'turn', 0.16); S.say = 'thud'; } }
      else if (this.k === 'turn') { if (amble(dt, w, bed, this.face, 40)) this.to('stay', 0.45); p = gait(); }
      else if (this.k === 'stay') { p = this.curl ? Shape.POSTURES.curl(this.t, this.seed, this.face > 0) : Shape.POSTURES.tub(this.t, this.seed, K.rim, mood === 'sleep', mood === 'hide' ? 1 - 0.8 * ss(0.45, 0.8, this.t / sec) + 0.1 * sin(S.clock * 0.9) : 0); if (mood === 'hide') p.head.yaw += 0.35 * sin(S.clock * 0.8); if (this.t > sec || this.asleep && S.energy >= nature().top && !(here && this.t < 6)) this.to('up', 0.3); }
      else if (this.k === 'up') { p = gait(); if (amble(dt, w, bed, 0, 40) && this.t > 0.35) this.to('off', 0.12); }
      else { p = leap(bed, gate); within = this.t < 0.42; if (this.t > 0.68) { S.legs = 0; S.say = 'thud'; return null; } }
      this.rest = this.k === 'stay' && this.t > 1 ? (this.asleep ? 4 : 2) : 1;
      p.root.y = (p.root.y || 0) + up + (within ? K.bed.y : 0); p.shadow = Object.assign({}, p.shadow, { alpha: 1 - ss(2, 16, up) });
      lens.clip = within ? (c) => Home.mouth(c, 240 + P.x - S.A.x, 240 + P.y - S.A.y, u) : null; S.front = S.G.y <= P.y + 1 ? P.y + 1 : null;
      if (within && p.fx && p.fx.zzz) { lens.over = { zzz: p.fx.zzz, phase: p.fx.phase }; p.fx = Object.assign({}, p.fx, { zzz: 0 }); } else lens.over = null;
      return p;
    } });
  const intoBox = (sec, mood, speed = 72) => [go((w) => (w.carton ? { x: w.carton.x, y: min(w.box.b, w.carton.y + 60 * SE * w.scale) } : S.H), speed), crate(sec, mood)];
  // out of sight, if there is anything to creep into
  const hide = (w, sec, speed) => (!boxed(w) && dice() < 0.6 && Play.bolt(w, sec)) || (boxed(w) ? intoBox(sec, 'hide', speed) : roomy(w) ? visit(0, sec) : null);
  // up to the board, or the old post, claws out; two of them, one on each side
  const claws = (w, n) => taken(w, n).filter((o) => o.s === 1 || o.s === -1), rough = (w) => ['board', 'post', 'tower'].filter((n) => w[n] && (n === 'tower' ? !claws(w, n).some((o) => o.s < 0) : claws(w, n).length < 2) && inside(w[n], w.box, 40 * w.scale)).sort((a, b) => span(w[a], S.G, w) - span(w[b], S.G, w))[0];
  const sideOf = (w, n, from) => { if (n === 'tower') return -1; const o = claws(w, n)[0]; return o && o.s ? -o.s : from.x < w[n].x ? -1 : 1; };
  const claw = (n, sec, here = false) => ({ name: 'scratch', use: n, led: true, cost: 0.004, begin(w) { this.t = 0; this.side = S.side; this.gone = !w[n] || !here && (S.H.x - w[n].x) * S.side < 0 || taken(w, n).some((o) => o.s === S.side && (o.d === 'scratch' || o.i < S.me)); }, leave() { this.gone = true; },
    pose(dt, w) {
      const P = w[n], u = w.scale, low = n === 'board'; if (!P || this.gone || this.t > sec) return null; if (this.at) { S.G.x += P.x - this.at.x; S.G.y += P.y - this.at.y; } this.at = { x: P.x, y: P.y };
      const x = P.x + this.side * Home.KINDS[n].reach * u, y = P.y + (low ? -19 * SE : 3) * u; if (low) S.front = P.y + 1; if (!this.there) { if (amble(dt, w, { x, y }, -this.side * (low ? 1.42 : 1.3), 66)) { this.there = true; fadeFrom(0.24); } return gait(); }
      this.t += dt; if (low && !this.scraped && this.t > 0.5) { this.scraped = true; S.say = 'tap'; } return (low ? tear : scratch)(this.t);
    } });
  const sharpen = (sec, w0) => { const n = rough(w0) || 'board'; return [go((w) => (w[n] ? { x: w[n].x + (S.side = sideOf(w, n, S.H)) * (n === 'board' ? 78 : 62) * w.scale, y: min(w.box.b, w[n].y + (n === 'board' ? -6 : 6) * w.scale) } : S.H), 78), claw(n, sec), pause(0.3)]; };
  const clawed = (w) => !kind() && Boolean(rough(w));

  // ---------------------------------------------------------------- at the bowls: food on the left, water on the right, and one of them at each
  const dish = (w, s) => ({ x: w.bowls.x + s * (kind() ? More.reach() : Home.KINDS.bowls.reach) * w.scale, y: w.bowls.y + (kind() ? -1 : 1) * w.scale });
  const fed = (w, s) => (!kind() || More.dog()) && w.bowls && inside(dish(w, s), w.box, 22 * w.scale) && !w.others.some((o) => o.u === 'bowls' && o.s === s);
  const meal = (what, sec) => { const s = what === 'eat' ? -1 : 1; return [go((w) => { S.side = s; if (!w.bowls) return S.H; const q = dish(w, s); return onFloor({ x: q.x + s * 12 * w.scale, y: q.y + 3 * w.scale }, w); }, 84),
    { name: what, use: 'bowls', led: true, cost: -0.002, begin(w) { this.t = 0; this.seed = floor(dice() * 99); this.gone = !fed(w, s); }, leave() { this.gone = true; }, end() { lens.clip = null; },
      pose(dt, w) {
        const P = w.bowls, u = w.scale; if (!P || this.gone || this.t > sec) return null; if (this.at) { S.G.x += P.x - this.at.x; S.G.y += P.y - this.at.y; } this.at = { x: P.x, y: P.y }; S.side = s;
        if (!this.here) { if (amble(dt, w, dish(w, s), -s * 1.45, 66)) { this.here = true; S.legs = 0; fadeFrom(0.32); } return gait(); }
        this.t += dt; const need = s < 0 ? 'hunger' : 'thirst'; S[need] = max(0, S[need] - dt / 9); this.rest = this.t > 1 ? 2 : 1; S.front = P.y + 1;
        lens.clip = (c) => Home.rims(c, 240 + P.x - S.A.x, 240 + P.y - S.A.y, u); return kind() ? More.meal(what, this.t, this.seed, sec) : Shape.POSTURES[what](this.t, this.seed);
      } }, go((w) => onFloor(w.bowls ? { x: dish(w, s).x + s * 9 * w.scale, y: w.bowls.y + 60 * SE * w.scale } : S.H, w), 78)]; };

  // ---------------------------------------------------------------- rubs its side along something, to and fro
  // what stands behind it: how far it goes to either side, and how far in front of the foot of the thing it walks; in units on the screen
  const ALONG = { house: [44, 5], carton: [32, 5], post: [22, 5], board: [50, 5], tower: [60, 22], catbed: [56, 26], friend: [34, 7], pointer: [26, 26] }, POINTER = (w) => ({ x: w.x, y: w.y });
  const line = (w, P, what, side) => ({ x: P.x + side * ALONG[what][0] * w.scale, y: P.y + ALONG[what][1] * w.scale });
  const brushes = (w, get, what) => { const P = get(w); return P && !kind() && [-1, 1].every((s) => inside(line(w, P, what, s), w.box, 12 * w.scale)) && !(THINGS.includes(what) && taken(w, what).length); };
  const brush = (get, what, laps, id) => ({ name: 'rub', use: THINGS.includes(what) ? what : '', led: true, firm: what === 'pointer', cost: 0.003,
    begin(w) { const P = this.at = get(w); this.gone = !brushes(w, get, what); this.dir = P && S.G.x < P.x ? 1 : -1; this.on = 0; this.n = 0; this.k = 'come'; if (id !== undefined) S.pal = { id, game: 'rub', host: true, n: 0 }; }, end() { S.pal = null; }, leave() { this.gone = true; },
    pose(dt, w) {
      const P = get(w); if (!P || this.gone || hypot(P.x - this.at.x, P.y - this.at.y) > 24 * w.scale || THINGS.includes(what) && taken(w, what).some((o) => o.z || o.i < S.me)) return null; const face = this.dir * PI / 2, u = this.k === 'along' ? 1 : 0.15;
      if (this.k === 'come') { if (amble(dt, w, line(w, this.at, what, -this.dir), face, 72)) this.k = 'along'; }
      else if (amble(dt, w, line(w, this.at, what, this.dir), face, 40)) { if (++this.n >= laps) return null; this.dir = -this.dir; this.k = 'come'; if (this.n === 1 && !THINGS.includes(what)) { S.love = 3; S.say = 'purr'; } }
      this.on += (u - this.on) * ease(dt, 0.17); return Shape.press(gait(), this.dir, this.on, S.clock);
    } });
  const toBrush = (get, what, id) => [go((w) => { const P = get(w); return P ? onFloor(line(w, P, what, S.H.x < P.x ? -1.5 : 1.5), w) : S.H; }, 80), brush(get, what, 2 + floor(dice() * 3), id), pause(0.3)];
  // against what? A friend, if it is that way inclined, or whatever there is
  function rubbed(w) {
    const all = ['house', 'carton', 'post', 'board', 'tower', 'catbed'].filter((n) => w[n]).map((n) => [(q) => q[n], n]); if (S.temper !== 'grumpy') for (const o of w.others) if (free(o) && !o.z && supple(o.k === 'cat' ? null : o.k) && hypot(o.vx, o.vy) < 14 && ['sit', 'pause', 'wash', 'nap'].includes(o.d)) for (let i = 0; i < (S.temper === 'sweet' ? 3 : 1); i++) all.push([(q) => q.others.find((f) => f.i === o.i && f.m === 'foot' && !f.z), 'friend', o.i]);
    return all.filter(([get, what]) => brushes(w, get, what));
  }

  // ---------------------------------------------------------------- jumps
  const clear = (w, a, b) => inside(b, w.box) && !w.blocks.some((q) => inside(b, q) || cuts(a, b, q)) && !w.folk.some((q) => inside(b, q));
  // a long jump the way it faces. t: since it has made itself small, a, b: from where to where
  const JUMP = 0.82;
  function jump(t, a, b) {
    const f = clamp((t - 0.17) / 0.46, 0, 1), k = ss(0, 1, f) * 0.35 + f * 0.65; S.G.x = mix(a.x, b.x, k); S.G.y = mix(a.y, b.y, k); const up = 27 * 4 * f * (1 - f);
    const p = f > 0 && f < 1 ? Shape.leap(f) : crouch(S.clock, f ? 1 - ss(0.63, JUMP, t) : 0.9 * ss(0, 0.15, t)); p.eyes.open = max(p.eyes.open, f < 1 ? 1 : 0.62); p.root.y = up; if (f > 0 && f < 1) p.shadow = { alpha: 1 - 0.35 * up / 27, scale: 0.95 - 0.12 * up / 27 }; return p;
  }
  const bound = (far) => ({ name: 'leap', led: true, cost: 0.02, begin(w) { this.t = 0; this.a = { x: S.G.x, y: S.G.y }; const d = far * w.scale; this.b = { x: this.a.x + sin(S.yaw) * d, y: this.a.y + cos(S.yaw) * d * SE }; this.gone = !clear(w, this.a, this.b); }, leave() {},
    pose(dt) { const was = this.t; this.t += dt; if (this.gone || this.t > JUMP) return null; if (was < 0.17 && this.t >= 0.17 || was < 0.63 && this.t >= 0.63) { fadeFrom(0.1); if (was > 0.5) S.say = 'thud'; } return jump(this.t, this.a, this.b); } });
  /* A butterfly comes along. What comes of it is open at every step: the cat follows it with its eyes, chatters at it, pats at it with one paw,
     gets up on its hind legs and beats the air, jumps straight up or far ahead, or has it sitting on its nose; it never gets it. In the end it
     looks after the butterfly as that flies away, or makes as if it had not wanted it at all.
     rounds: how often it tries for it; what: the stage it begins with. In ACTS: how much it likes each of them, and what can come right after it */
  const ACTS = { eyes: 2, chat: 1, paw: 2, rear: 2, snatch: 1.6, hop: 1.1, floor: 1.1, nose: 0.6, low: 1.5 }, AFTER = { eyes: { eyes: 0 }, chat: { chat: 0, eyes: 0.5 }, rear: { snatch: 3, rear: 0, low: 0.3 }, snatch: { snatch: 0.4, rear: 1 }, low: { low: 0 }, nose: { nose: 0, eyes: 2 }, hop: { hop: 0.6 }, paw: { paw: 0, rear: 1.5 }, floor: { floor: 0, paw: 2 } }, TRY = { paw: 1, snatch: 1, hop: 1, floor: 1, leap: 1, rear: 0.5 };
  const LAST = { nose: 2.9, hop: 1.05 };
  const flutter = (rounds, free) => ({ name: 'flutter', led: true, cost: 0.006,
    begin(w) { this.k = 'see'; this.t = 0; this.n = 0; this.seed = dice() * 6; this.long = between(0.6, 1.7); if (free) return; const u = w.scale, s = sin(S.yaw) < 0 ? -1 : 1; S.fly = { x: S.G.x + s * 170 * u, y: S.G.y - 120 * u, alpha: 0, hue: floor(dice() * 3), flap: 1, turn: 0 }; },
    end() { S.o.y -= S.h; S.h = 0; }, leave() { this.gone = true; },
    to(k, dur) { this.k = k; this.t = 0; this.seed = dice() * 6; this.long = k === 'snatch' ? Shape.SNATCH : LAST[k] || (k === 'leap' ? JUMP : k === 'low' ? between(0.6, 1.7) : k === 'gaze' ? 2.1 : between(1.1, 3)); fadeFrom(dur || 0.24); },
    next(w) {
      this.n += TRY[this.k] || 0.34; const a = { x: S.G.x, y: S.G.y }, b = forwardOf(a, between(85, 135) * w.scale);
      if (this.k === 'low' && clear(w, a, b)) { this.a = a; this.b = b; return this.to('leap', 0.12); }
      if (this.k === 'gaze') return true; if (this.n >= rounds || this.k === 'leap' && dice() < 0.5) return this.to('gaze', 0.25);
      const W = Object.assign({}, ACTS), L = AFTER[this.k] || {}; for (const k in W) W[k] *= L[k] === undefined ? 1 : L[k]; if (S.energy < 0.3) { W.hop = W.snatch = 0; W.eyes *= 2; } this.to(pick(W), 0.24);
    },
    pose(dt, w) {
      if (this.gone || free && !w.fly) return null; this.t += dt; const u = w.scale, F = S.fly || {}, dx = sin(S.yaw), dz = cos(S.yaw) * SE; S.h += (clamp(180 * u - 262, 0, 120) - S.h) * ease(dt, 0.25); // room for it in the window
      if (this.t > this.long && this.next(w)) return null; const t = this.t, k = this.k, M = g.CatMoves.POSES;
      let p, high = 138, out = 36, wide = 9, quick = 0.2, side = 0; // where the butterfly is: over the floor, ahead, how far it strays, how fast it gets there, beside
      if (k === 'see') { p = perk(t, 0); p.head.pitch -= 0.34 * ss(0.15, 0.6, t); high = 116; out = 42; quick = 0.34; }
      else if (k === 'eyes') { const q = sin(t * 1.9 + this.seed); p = perk(1, 0.62 * q); p.head.pitch -= 0.26 + 0.1 * sin(t * 2.7); high = 122 + 14 * sin(t * 2.7); out = 46; side = 46 * q; quick = 0.26; }
      else if (k === 'chat') { p = M.chatter(t, this.seed, false); high = 150; out = 52; wide = 16; if (t >= 0.25 && t - dt < 0.25) S.say = 'chatter'; }
      else if (k === 'paw') { p = M.beckon(t * 1.5, this.seed, false); p.head.pitch -= 0.16; high = 96 + 7 * sin(t * 5); out = 46; side = 14; wide = 6; }
      else if (k === 'rear') { p = Shape.POSTURES.rear(t, this.seed); wide = 15; }
      else if (k === 'snatch') { p = Shape.POSTURES.snatch(t); high = t > 0.34 ? 172 : 140; out = t > 0.34 ? 56 : 32; quick = 0.1; if (t > 0.82 && t - dt <= 0.82) S.say = 'thud'; }
      else if (k === 'hop') { p = M.boing(t, this.seed, false); p.head.pitch -= 0.25; high = t > 0.3 ? 158 : 120; out = 20; quick = 0.12; if (t > 0.64 && t - dt <= 0.64) S.say = 'thud'; }
      else if (k === 'floor') { const up = t > this.long - 0.45; p = M.dab(t, this.seed, false); high = up ? 120 : 15; out = 50; wide = up ? 9 : 3; quick = up ? 0.2 : 0.3; } // it has sat down before its paws
      else if (k === 'nose') { // it has sat down on its nose. Do not move ... a-tishoo
        const s = ss(0, 0.5, t), z = t - 1.75; if (z < 0) { p = perk(0.2, 0); p.head.pitch += 0.1 * s; p.head.roll += 0.1 * s * sin(t * 1.6); p.eyes.open = 1.1; } else { p = M.sneeze(z, 0, false); if (z - dt < 0.72 && z >= 0.72) S.say = 'sneeze'; }
        const on = z < 0.74; high = on ? 62 : 165; out = on ? 42 : 70; wide = on ? 0.4 : 12; quick = on ? 0.16 : 0.12; }
      else if (k === 'low') { p = stalk(t); high = 84; out = 104; wide = 14; quick = 0.26; }
      else if (k === 'leap') { p = jump(t, this.a, this.b); high = 92; out = 105; quick = 0.16; }
      else { // it has had enough, or the butterfly has: away it flies, for everybody to see
        if (this.proud === undefined) this.proud = dice() < 0.35; const a = ss(0.1, 1.2, t); p = this.proud && t > 0.8 ? M.chestlick(t - 0.8, this.seed, false) : perk(1, 0.3 * sin(this.seed) * a); if (!(this.proud && t > 0.8)) p.head.pitch -= 0.3; if (this.proud && !this.turned && t > 0.8) { this.turned = true; fadeFrom(0.3); }
        out = min(50 + 130 * t, 222 / u); high = 120 + 42 * t; wide = 12; quick = 0.3; F.alpha = min(F.alpha, 1 - ss(1.25, 2, t)); }
      const q = S.clock, px = cos(S.yaw) * side, pz = -sin(S.yaw) * SE * side;
      if (free) { // it is asked to stay just there, and off it goes in the end
        if (k === 'gaze') { if (!this.off) { this.off = true; S.swat = [-1, dx * 300, dz * 300, 0]; S.flyAt = S.clock + between(12, 30); } }
        else S.swat = [-2, S.G.x + (dx * out + px + wide * sin(q * 3.1 + this.seed) + 0.4 * min(wide, 10) * sin(q * 7.3)) * u, S.G.y + (dz * out + pz) * u, ((high + 14 * max(0, dz)) * CE - 0.6 * min(wide, 10) * sin(q * 4.3) - 0.3 * min(wide, 10) * sin(q * 9.7 + 1)) * u]; return p;
      }
      if (k !== 'gaze') F.alpha = min(1, F.alpha + dt * 3.5); const j = min(wide, 10) / 10;
      const X = S.G.x + (dx * out + px + wide * sin(q * 3.1 + this.seed) + 4 * j * sin(q * 7.3)) * u, Y = S.G.y + (dz * out + pz - (high + 14 * max(0, dz)) * CE + 6 * j * sin(q * 4.3) + 3 * j * sin(q * 9.7 + 1)) * u, was = F.x; F.x += (X - F.x) * ease(dt, quick); F.y += (Y - F.y) * ease(dt, quick);
      F.flap = k === 'nose' && t > 0.5 && t < 2.45 ? 0.55 + 0.45 * sin(q * 5) : 0.5 + 0.5 * sin(q * 33); F.turn += (clamp((F.x - was) / dt / u * 0.004, -0.5, 0.5) - F.turn) * ease(dt, 0.12); flying(w); return p;
    } });
  // and then: as if nothing had happened, or in thought, or off to somewhere else
  const since = () => { const r = dice(); return r < 0.35 ? [pause(0.3), sit(between(3, 6))] : r < 0.6 ? [pause(0.2), clean(between(3, 7))] : r < 0.8 ? [pause(0.4), go((w) => spot(w, 140, 420), between(70, 110))] : [pause(between(0.3, 1))]; };
  const forwardOf = (a, d) => ({ x: a.x + sin(S.yaw) * d, y: a.y + cos(S.yaw) * d * SE });
  const flying = (w) => { const F = S.fly; lens.fly = F && F.alpha > 0 ? { x: (F.x - S.G.x) / w.scale, y: (F.y - S.G.y) / w.scale, flap: F.flap, turn: F.turn, alpha: F.alpha, hue: F.hue } : null; };
  // after the butterfly, with its nose in the air, until it is right below it; if it has sat down somewhere it creeps up to it
  const hawk = () => ({ name: 'hawk', cost: 0.008, begin() { act(null); this.bore = between(6, 12) * nature().bore; S.pace = max(S.pace, 40); },
    step(dt, w, t) {
      const F = w.fly, done = (...q) => { S.flyAt = S.clock + between(12, 30); later(...q); return true; }; if (!F) return done(pause(0.5)); if (S.energy < 0.1) { S.tired = true; return done(sit(between(6, 9))); }
      if (t > this.bore) return done(watch((q) => q.fly, between(1.5, 3)), dice() < 0.5 ? sit(between(3, 7)) : pause(0.4)); if (F.low) { S.pace = 0; later(prowl((q) => q.fly, 'fly')); return true; }
      const off = hunt(dt, w, onFloor(F, w), min(legs(), 330)); S.gaze = 0.34; if (off < 46 * w.scale && S.reached && t > 0.6 && !w.others.some((o) => o.d === 'flutter')) { const r = dice(); if (r < 0.16) later(bound(between(90, 130)), watch((q) => q.fly, between(1, 2.5)), ...since()); else if (r < 0.28) later(watch((q) => q.fly, between(1.5, 4)), flutter(1, true), ...since()); else later(flutter(1 + floor(dice() * 4), true), ...since()); return true; } return false;
    } });
  const leafOf = (id) => (w) => w.leaves.find((l) => l.id === id), mine = (id, task) => Object.assign(task, { use: 'leaf-' + id });
  // a leaf is for one of them: who comes second looks on
  const loneLeaves = (w) => w.leaves.filter((l) => !taken(w, 'leaf-' + l.id).length), second = (w, id) => taken(w, 'leaf-' + id).some((o) => o.i < S.me);
  const enough = () => { S.leafAt = S.clock + between(35, 90) / clamp(nature().w.petal === undefined ? 1 : nature().w.petal, 0.5, 2); };
  // a leaf: hit it, and see what it does
  const romp = (id) => ({ name: 'romp', use: 'leaf-' + id, firm: false, cost: 0.007, begin() { act(null); enough(); this.n = 0; this.cool = 0.15; this.blow = 0; this.idle = 0; this.last = 2 + floor(dice() * 4 * min(1.5, nature().bore)); S.pace = max(S.pace, 40); },
    step(dt, w, t) {
      if (second(w, id)) { S.pace = 0; later(watch(leafOf(id), between(1.5, 3)), dice() < 0.5 ? sit(between(3, 7)) : go((q) => spot(q, 160, 480), between(70, 95))); return true; }
      const L = leafOf(id)(w), u = w.scale; if (!L || t > 12 || this.idle > 5 || S.energy < 0.08) { later(pause(0.4), dice() < 0.6 ? sit(between(3, 8)) : clean(between(4, 7))); return true; }
      const off = hunt(dt, w, onFloor(L, w), legs() * 0.72), there = hypot(L.x - S.H.x, (L.y - S.H.y) / SE) < 30 * u && S.reached, up = L.h / u; S.gaze = clamp(up / 260, 0, 0.42); this.cool -= dt; this.idle = there && up < 80 ? 0 : this.idle + dt;
      if (this.blow > 0) { if ((this.blow -= dt) <= 0 && there && up < 95) { const a = S.yaw + between(-0.7, 0.7), v = between(90, 260) * (0.6 + 0.4 * u); S.swat = [id, sin(a) * v, cos(a) * v * SE, between(190, 430) * (0.6 + 0.4 * u)]; this.n++; if (dice() < 0.4) S.say = 'tap'; } return false; }
      if (this.n >= this.last && up < 5) { later(...(dice() < 0.45 ? [fuss('sniff', 'sniff', between(1.6, 2.8))] : []), pause(0.3), dice() < 0.6 ? sit(between(3, 8)) : clean(between(4, 7))); return true; }
      if (there && off < 14 * u && up < 80 && this.cool <= 0) { const both = up > 24; S.hit = both ? 3 : 1 + floor(dice() * 2); this.blow = both ? 0.21 : 0.17; this.cool = between(0.45, 0.9); } return false;
    } });

  // ---------------------------------------------------------------- lying in wait
  /* Flat to the floor, step by step, and none at all while it might be seen; then the shiver of its hindquarters, and the jump.
     get: where it is. what: pointer, fly, leaf, ball, friend, or '': there is nothing there, but one has to keep in practice. id: of the leaf or the friend */
  const GAP = { friend: 56, pointer: 36, fly: 26, leaf: 32, ball: 44, mousie: 34 }, SPRING = 128;
  // by hand it would go through a wall: is it about to?
  const bumps = (w, a, b) => w.blocks.some((r) => inside(b, r) && !inside(a, r));
  const prowl = (get, what, id) => ({ name: 'prowl', use: what === 'leaf' ? 'leaf-' + id : what === 'mousie' ? 'toy-mousie' : '', led: true, firm: what === 'pointer', cost: 0.004,
    begin(w) { this.t = this.all = this.low = this.paw = this.stop = 0; this.best = 1e9; this.k = 'creep'; this.go = between(0.9, 2); this.shake = between(1, 1.9); this.gone = !get(w) || what === 'leaf' && second(w, id); if (what === 'friend') S.pal = { id, game: 'ambush', host: true, n: 0 }; }, end() { S.pal = null; }, leave() { this.gone = true; },
    to(k, dur) { this.k = k; this.t = 0; if (dur) fadeFrom(dur); },
    pose(dt, w) {
      const P = get(w), u = w.scale; this.t += dt; this.all += dt; if (this.gone) return null;
      if (this.k === 'jump') { const was = this.t - dt; if (this.t > JUMP) { this.after(w); return null; } if (was < 0.17 && this.t >= 0.17 || was < 0.63 && this.t >= 0.63) { fadeFrom(0.1); if (was > 0.5) { S.say = 'thud'; this.land(w, P); } } return jump(this.t, this.a, this.b); }
      if (!P) { later(pause(0.2), what === 'fly' && w.fly ? hawk() : hold('seek', seek, 2.9)); return null; }
      const d = span(P, S.G, w), face = atan2(P.x - S.G.x, (P.y - S.G.y) / SE), e = wrap(face - S.yaw), gap = GAP[what] || 0;
      // it has noticed something, or is off and away: no use in creeping any longer
      this.best = min(this.best, d); if (what === 'pointer' && (S.mouse.v > 850 || d > this.best + 45 || hypot(P.x - S.G.x, P.y - S.G.y) > LOST(w))) { later(chase()); return null; } if (what === 'fly' && !w.fly.low) { later(hawk()); return null; }
      if (what === 'friend') { const o = mate(w); if (!o || o.m !== 'foot' || o.z || hypot(o.vx, o.vy / SE) > 130 * u || d > min(420, this.best + 110)) { later(pause(0.5)); return null; } } if (this.all > 17) { later(pause(0.4)); return null; }
      this.low += ((this.k === 'creep' ? 1 : 0.9) - this.low) * ease(dt, 0.25);
      if (this.k === 'creep') {
        const o = what === 'friend' && mate(w), seen = o && abs(wrap(atan2(S.G.x - o.x, (S.G.y - o.y) / SE) - o.a)) < 0.5 && this.all < 9; if (d < SPRING + gap * 0.4) { this.to('shiver', 0.22); return this.crept(dt); }
        if (this.stop > 0) { this.stop -= dt; amble(dt, w, S.G, face, 0); } else { const was = { x: S.G.x, y: S.G.y }; amble(dt, w, P, face, mix(33, 82, ss(210, 330, d)) * nature().pace); if ((this.go -= dt * (seen ? 2.5 : 1)) < 0) { this.stop = between(0.5, 1.3); this.go = between(0.9, 2.2); } if (bumps(w, was, S.G)) { S.G.x = was.x; S.G.y = was.y; later(pause(0.4)); return null; } }
        return this.crept(dt);
      }
      S.yaw = wrap(S.yaw + clamp(e, -1.6 * dt, 1.6 * dt)); const p = stalk(this.t); p.head.yaw += clamp(e, -0.5, 0.5);
      if (this.t > this.shake) { // from here to there
        const far = clamp(d - gap, 24, 165), q = d || 1, a = { x: S.G.x, y: S.G.y }, b = onFloor({ x: a.x + (P.x - a.x) / q * far, y: a.y + (P.y - a.y) / q * far }, w); if (w.blocks.some((r) => inside(b, r) || cuts(a, b, r))) { later(pause(0.4)); return null; }
        this.a = a; this.b = b; S.yaw = face; this.to('jump', 0.12); return jump(0, a, b);
      }
      return p;
    },
    crept(dt) { this.paw += ((this.stop > 0.12 ? 1 : 0) - this.paw) * ease(dt, 0.1); const p = Shape.creep(gait(), this.low, S.clock), L = p.legFL; L.y += 8 * this.paw; L.z += 3 * this.paw; L.curl = mix(L.curl || 0, 0.6, this.paw); return p; }, // caught in the middle of a step
    land(w, P) {
      if (what === 'friend') S.pal.n = 1; else if (what === 'fly') S.swat = [-1, sin(S.yaw) * 200, cos(S.yaw) * 200 * SE, 0]; else if (what === 'leaf' && P && span(P, S.G, w) < 62) S.swat = [id, sin(S.yaw) * 120, cos(S.yaw) * 120 * SE, 230 * (0.6 + 0.4 * w.scale)];
    },
    after(w) { // and what comes of it
      if (what === 'pointer') later(strike(), chase()); else if (what === 'mousie') { S.plan.length || later(Play.mousing()); } else if (what === 'ball') later(game()); else if (what === 'leaf') later(romp(id)); else if (what === 'friend') later(pause(1.6), dice() < 0.5 ? sit(between(3, 6)) : clean(between(3, 6)));
      else if (what === 'fly') { later(watch((q) => q.fly, between(1.2, 2.4))); if (dice() < 0.55 && S.energy > 0.25) later(hawk()); else later(sit(between(3, 7))); } else later(strike(), sit(between(2, 5)));
    } });
  // is there anything here worth lying in wait for? As [get, what, id, how much]
  function prey(w) {
    const near = (q, a, b) => { const d = span(q, S.G, w); return d > a && d < b && inside(q, w.box) && !w.blocks.some((r) => inside(q, r) || cuts(S.G, q, r)); }, all = [];
    if (w.ball && S.keen > 0.4 && !w.ball.held && hypot(w.ball.vx, w.ball.vy) < 30 && near(ballAt(w), 90, 420)) all.push([ballAt, 'ball', 0, 2]);
    for (const l of S.clock > S.leafAt ? loneLeaves(w) : []) if (l.h < 3 && near(l, 90, 380)) all.push([leafOf(l.id), 'leaf', l.id, 1]);
    const M = w.toys.mousie; if (M && M.st === 0 && M.h < 4 && S.clock > (S.toyAt.mousie || 0) && hypot(M.vx, M.vy) < 30 && near(M, 90, 460)) all.push([(q) => q.toys.mousie, 'mousie', 0, 3]);
    if (w.fly && w.fly.low && near(w.fly, 90, 420)) all.push([(q) => q.fly, 'fly', 0, 3]);
    if (S.temper !== 'shy') for (const o of w.others) { const K = o.k === 'cat' ? null : Kit.SPECIES[o.k], like = !K || o.k === 'sphynx' ? (S.temper === 'playful' ? 2.4 : 1.2) : PREY[o.k] || 0; if (like && free(o) && ['sit', 'wash', 'pause', 'itch', 'rake', 'walk', 'eat'].includes(o.d) | (like > 2 && !OFF[o.d]) && near(o, 100, 400)) all.push([(q) => q.others.find((f) => f.i === o.i), 'friend', o.i, like]); }
    return all;
  }
  const PREY = { mouse: 3.5, hamster: 3, chick: 3, hen: 1.6, rooster: 1, crab: 1, snake: 0.6, corgi: 0.6, dachshund: 0.6, poodle: 0.5 };
  const SMALL = { mouse: 1, hamster: 1, chick: 1, hen: 1, rooster: 1, turkey: 1, peacock: 1, sheep: 1 };
  // somebody has jumped at it out of nowhere
  function startled(o, w) {
    const sp = kind(), dog = sp && Kit.SPECIES[sp].kind === 'dog', back = (n) => later(meet(n, o.i, true)); forget(); act(null);
    if (sp) { // the small ones run, birds with a flap of their wings; a dog takes it for a game; what has claws or teeth shows them, and the big ones hardly look round
      if (SMALL[sp]) { if (Kit.SPECIES[sp].kind === 'bird') later({ name: 'fright', begin() { S.hit = 3; }, step: (dt, q, t) => t > 0.3 }); S.wary = S.clock + 2; later(away(o, 260, 380), pause(0.8)); }
      else if (dog) { later(once('bow', 2.3)); if (S.energy > 0.3) back('tag'); } else later({ name: 'fright', begin() { S.hit = 3; }, step: (dt, q, t) => t > 0.7 }, dice() < 0.5 ? once('meow', 1.6) : pause(0.8));
      return;
    }
    const T = S.temper; if (T === 'shy' || !T && dice() < 0.5) fright(o, w, o.i); else if (T === 'grumpy') { S.cross = 7; later(hissing(1.3), pause(0.2), settle('prim', between(4, 8))); }
    else if (T === 'lazy') later(watch((q) => q.others.find((f) => f.i === o.i), 1.4), sit(between(5, 10))); else if (T === 'sweet') back('greet'); else if (S.energy > 0.3) { later(watch((q) => q.others.find((f) => f.i === o.i), 0.45)); back(dice() < 0.55 && feline(o) ? 'wrestle' : 'tag'); } else fright(o, w, o.i);
  }

  // ---------------------------------------------------------------- letting off steam
  /* A cat goes mad for a while: ears back, eyes wide, off across the room, brakes too late, hops sideways with its back up, off again, and
     then it sits down as if nothing had happened */
  const frenzy = () => ({ name: 'frenzy', led: true, cost: 0.022,
    begin() { this.k = 'set'; this.t = 0; this.v = { x: 0, z: 0 }; this.legs = 4 + floor(dice() * 4); this.wait = between(0.5, 0.9); this.to = null; this.run = 0; this.bend = 0; this.hops = 0; }, end() { S.pace = 0; }, leave() { if (this.k === 'run') { this.k = 'skid'; this.t = 0; this.last = true; fadeFrom(0.07); } else if (!this.last) this.gone = true; }, // it has to brake first
    next(w) { // a clear way to somewhere else, rather back where it came from than on
      let best = null, bv = -1e9; for (let i = 0; i < 26; i++) { const q = { x: between(w.box.l, w.box.r), y: between(w.box.t, w.box.b) }, d = span(q, S.G, w); if (d < 200 || w.blocks.some((r) => inside(q, r) || cuts(S.G, q, r)) || w.folk.some((r) => !inside(S.G, r) && cuts(S.G, q, r))) continue; const v = min(d, 640) + between(0, 260); if (v > bv) { bv = v; best = q; } } return best;
    },
    pose(dt, w) {
      const u = w.scale; this.t += dt; if (this.gone) return null; const V = this.v, go = (x, z) => { const q = onFloor({ x: S.G.x + x * dt * u, y: S.G.y + z * dt * u * SE }, w); if (bumps(w, S.G, q)) { V.x = V.z = 0; return; } S.G.x = q.x; S.G.y = q.y; }, off = () => { this.to = --this.legs >= 0 ? this.next(w) : null; if (!this.to) return false; this.k = 'run'; this.t = 0; fadeFrom(0.12); return true; };
      S.puff = max(S.puff, 0.34);
      if (this.k === 'set') { const p = stalk(this.t + 0.5); p.eyes.open = 1.14; for (const n of ['earL', 'earR']) { p[n].pitch = 0.5; p[n].splay = 0.35; } if (this.t > this.wait && !off()) return null; return p; }
      if (this.k === 'run') {
        const dx = (this.to.x - S.G.x) / u, dz = (this.to.y - S.G.y) / (u * SE), d = hypot(dx, dz), v = hypot(V.x, V.z), top = 590 * (0.75 + 0.25 * nature().pace), a = atan2(dx, dz), e = wrap(a - S.yaw), turn = clamp(e, -11 * dt, 11 * dt); S.yaw = wrap(S.yaw + turn); this.bend += (turn / dt - this.bend) * ease(dt, 0.08);
        const n = min(top, v + 1500 * dt) * (abs(e) > 1 ? 0.6 : 1); V.x = sin(S.yaw) * n; V.z = cos(S.yaw) * n; go(V.x, V.z); S.pace = n; S.legs = 1; this.run += (ss(110, 260, n) - this.run) * ease(dt, 0.08); S.ph += min(5, n / mix(Lib.strideLength.walk, Lib.strideLength.run, this.run)) * dt;
        const L = w.leaves.find((l) => l.h < 30 * u && span(l, S.G, w) < 32); if (L) S.swat = [L.id, V.x * 0.5 * u + between(-60, 60), V.z * 0.5 * u * SE, between(160, 330) * u]; // whatever lies about flies up
        if (d < 40 + n * 0.13 || this.t > 3) { const r = dice(); this.k = r < 0.62 || n < 300 ? 'skid' : 'hop'; this.t = 0; if (this.k === 'hop') { this.side = dice() < 0.5 ? -1 : 1; this.hops = 2 + floor(dice() * 3); } fadeFrom(0.07); if (this.k === 'skid' && dice() < 0.5) S.say = 'roll'; }
        const p = CP.lerp(Lib.clips.walk.pose(frac(S.ph)), Lib.clips.run.pose(frac(S.ph)), this.run); p.root.roll = (p.root.roll || 0) + clamp(-this.bend * 0.03, -0.2, 0.2); p.eyes.open = 1.12; for (const m of ['earL', 'earR']) { p[m].pitch += 0.4; p[m].splay = (p[m].splay || 0) + 0.2; } return p;
      }
      if (this.k === 'skid') { const k = exp(-dt * 6.4); V.x *= k; V.z *= k; go(V.x, V.z); S.pace = hypot(V.x, V.z); S.legs = 0; if (this.last && this.t > 0.42) return null; if (this.t > 0.5 && !this.aim) { this.aim = this.legs > 0 && this.next(w); if (!this.aim) return null; } if (this.aim) { const e = wrap(atan2(this.aim.x - S.G.x, (this.aim.y - S.G.y) / SE) - S.yaw); S.yaw = wrap(S.yaw + clamp(e, -11 * dt, 11 * dt)); if (abs(e) < 0.4 || this.t > 1) { this.to = this.aim; this.aim = null; this.legs--; this.k = 'run'; this.t = 0; V.x = V.z = 0; fadeFrom(0.12); } } return Shape.POSTURES.skid(min(this.t, 0.45)); }
      // sideways, stiff-legged, back up: is it brave or afraid? It does not know either
      const beat = 0.34, i = floor(this.t / beat), f = frac(this.t / beat); if (i >= this.hops) { V.x = V.z = 0; return off() ? this.pose(0.001, w) : null; } const s = 150 * this.side * sin(PI * f); go(cos(S.yaw) * s, -sin(S.yaw) * s); S.pace = 180; S.legs = 0;
      const p = Shape.POSTURES.arch(0.6); p.root.y = 17 * 4 * f * (1 - f) * 0.9; p.mouth.open = 0; p.shadow = Object.assign({}, p.shadow, { scale: 0.92 - 0.1 * sin(PI * f) }); p.root.roll = (p.root.roll || 0) - 0.09 * this.side * sin(PI * f); if (f < dt / beat && i) S.say = 'thud'; return p;
    } });
  // a dog runs rings, one way round and the other, as fast as it can
  const laps = (n, side) => ({ name: 'laps', cost: 0.02, begin(w) { act(null); this.C = ring(w); this.a = null; this.done = 0; S.pace = max(S.pace, 60); },
    step(dt, w, t) {
      const C = this.C; if (!C || t > 14) return true; const at = (a) => ({ x: C.x + cos(a) * C.r, y: C.y + sin(a) * C.r * SE }); if (this.a === null) this.a = atan2((S.H.y - C.y) / SE, S.H.x - C.x);
      if (span(at(this.a), S.H, w) < 46) { const q = 6 * dt; this.a += q * side; this.done += q; } hunt(dt, w, at(this.a), min(470, legs() * 1.05)); return this.done > n * TAU;
    } });
  function ring(w) { // somewhere to run round without hitting anything
    for (const r of [200, 165, 130, 100]) for (let i = 0; i < 14; i++) { const R = r * w.scale, q = { x: between(w.box.l + R, w.box.r - R), y: between(w.box.t + R * SE, w.box.b - R * SE) }, B = { l: q.x - R, r: q.x + R, t: q.y - R * SE, b: q.y + R * SE }; if (B.l < w.box.l || B.r > w.box.r || B.t < w.box.t || B.b > w.box.b || span(q, S.G, w) > 620) continue; if (![...w.blocks, ...w.folk].some((o) => o.l < B.r && o.r > B.l && o.t < B.b && o.b > B.t)) return { x: q.x, y: q.y, r: R }; } return null;
  }
  const dash = (near, far, a, b) => go((w) => spot(w, near * w.scale, far * w.scale), between(a, b));
  const flap = () => ({ name: 'flap', begin() { act(null); S.hit = 3; }, step: (dt, w, t) => t > 0.45 });
  /* How the others let off steam, each in the way of its kind. Whoever is not in here never does: cattle, a capybara, a gorilla, a snake, a turkey, a peacock */
  const some = (n, make) => { const all = []; for (let i = 0; i < n; i++) all.push(...[].concat(make(i))); return all; }, few = (a, b) => a + floor(dice() * (b - a + 1));
  const scurry = () => [...some(few(4, 7), () => [dash(90, 280, 300, 380), pause(between(0.12, 0.6))]), once(dice() < 0.5 ? 'munch' : 'wash', 3)], gallop = (end, t) => [...some(few(2, 3), () => dash(480, 1500, 420, 520)), pause(0.4), once(end, t)], leaps = () => [...some(few(2, 3), () => [dash(200, 600, 230, 300), once('hop', 1.8)]), pause(0.3)];
  const flit = () => [...some(few(3, 5), () => [dash(90, 300, 210, 290), flap()]), once('shake', 1.2)], pounces = (end, t) => [once('stalk', 3), dash(260, 700, 380, 460), strike(), once(end, t)];
  const WILD = {
    dog: () => { const s = dice() < 0.5 ? -1 : 1; return [once('bow', 1.5), laps(between(1.4, 2.4), s), once('bow', 0.9), laps(between(1, 2), -s), pause(0.2), once(dice() < 0.5 ? 'splootAct' : 'shake', 2.6)]; },
    mouse: scurry, hamster: scurry, horse: () => gallop('shake', 1.2), unicorn: () => gallop('purr360', 3.2), goat: leaps, sheep: leaps, chick: flit, hen: flit, rooster: flit, ostrich: () => gallop('peck', 2.4),
    monkey: () => [dash(200, 700, 300, 380), once('roll', 2), dash(200, 700, 300, 380), once('hop', 1.8), pause(0.3)], chimp: () => [dash(200, 700, 260, 340), once('roll', 2), once('thump', 2.2), pause(0.3)],
    pig: () => [...some(few(2, 3), () => [dash(120, 420, 230, 300), pause(0.2)]), once('purr360', 3.2), once('root', 3)], boar: () => [once('paw', 2.2), dash(420, 1200, 360, 430), once('shake', 1.2)],
    tiger: () => pounces('lick', 3.2), panther: () => pounces('lick', 3.2), jaguar: () => pounces('yawn', 2.6), leopard: () => pounces('lick', 3.2), lion: () => pounces('meow', 1.9), cheetah: () => [once('stalk', 3), dash(700, 1700, 560, 620), pause(0.6), once('lick', 3.2)],
    crab: () => [...some(few(3, 5), () => [dash(90, 260, 230, 300), pause(between(0.3, 0.9))]), once('peek', 2.2)], octopus: () => [...some(2, () => [dash(200, 520, 330, 400), pause(0.5)]), once('wave', 3)],
    eurodragon: () => [dash(400, 1100, 360, 430), once('hover', 3.4), pause(0.3)], asiandragon: () => [dash(400, 1100, 330, 400), once('ring', 3), pause(0.3)], vehicle: () => some(few(2, 4), () => dash(380, 1400, 330, 470)),
  };
  const wild = (sp) => WILD[sp] || WILD[(Kit.SPECIES[sp] || {}).kind];
  // what only its kind does: graze, peck, preen, root about, bow, sway to a flute, honk
  const habits = (sp) => { const L = Mind.clips(sp); return [...new Set(L._.antics || [])].filter((n) => !['sit', 'stalk', 'roll', 'meow'].includes(n) && L[n]).map((n) => [n, L[n].loop ? 2.6 : L[n].duration]); };

  // ears flat, all teeth: it means it
  const hissing = (sec) => ({ name: 'hiss', firm: true, begin() { act(Shape.POSTURES.hiss); S.puff = max(S.puff, sec + 0.4); S.cross = max(S.cross, 4); }, step: (dt, w, t) => t > sec, end() { act(null); } });

  // ---------------------------------------------------------------- company
  // how far it is from p to q on the floor, in cat units
  const span = (p, q, w) => hypot(p.x - q.x, (p.y - q.y) / SE) / w.scale;
  const mate = (w) => (S.pal ? w.others.find((o) => o.i === S.pal.id) : null);
  const OFF = { nap: 1, wake: 1, den: 1, scratch: 1, ball: 1, chase: 1, notice: 1, fright: 1, hiss: 1, rub: 1, flutter: 1, leap: 1, eat: 1, drink: 1, prowl: 1, frenzy: 1, laps: 1, hawk: 1, romp: 1, fetch: 1, snap: 1, gnaw: 1, bury: 1, unearth: 1, slalom: 1, ramp: 1, park: 1, heap: 1, haunt: 1, perch: 1, bat: 1, couch: 1, burrow: 1, nip: 1, hydrant: 1, mousie: 1, shaking: 1, call: 1 };           // it has other things to do
  const free = (o) => o.m === 'foot' && o.p < 0 && !OFF[o.d] && !o.u && !((S.shy[o.i] || 0) > S.clock);
  const feline = (o) => o.k === 'cat' || o.k === 'sphynx';
  const wheeled = (o) => isVehicle(o.k === 'cat' ? null : o.k), supple = (sp) => !sp || limp(sp), swivels = (sp) => !sp || !{ vehicle: 1, serpent: 1 }[(Kit.SPECIES[sp] || {}).kind];
  // whom would it like best? Somebody near, and old habits die hard
  function choose(w, game) {
    const sp = kind(), dog = sp && (Kit.SPECIES[sp] || {}).kind === 'dog';
    const all = w.others.filter((o) => free(o) && !(game === 'spar' && !(supple(o.k === 'cat' ? null : o.k))) && !(game === 'wrestle' && !feline(o)) && Pairs.fits(game, o) && (!w.shelf || Shelf.allows(game))), like = (o) => { const kin = o.k === 'cat' || o.k === 'sphynx' ? 'cat' : (Kit.SPECIES[o.k] || {}).kind, prey = !sp && (o.k === 'mouse' || kin === 'bird') || dog && (kin === 'cat' || kin === 'vehicle'); return (game === 'tag' && prey ? 3 : 1) / (0.4 + span(o, S.G, w) / 500); };
    let r = dice() * all.reduce((a, o) => a + like(o), 0); for (const o of all) { r -= like(o); if (r <= 0) return o; } return all[0] || null;
  }
  // it turns to p where it stands: the lure goes round it in a circle
  function turn(dt, w, p, it) {
    if (veer(p, 100, w)) { it.at = null; return false; }
    const slid = it.at && span(S.G, it.at, w) > 0.35 * S.reach; if (!it.at || slid) it.at = { x: S.G.x, y: S.G.y }; const c = it.at, // it was still under way: measured anew, or the lure would lie at its feet, where it turns nobody
      a = atan2(S.H.x - c.x, (S.H.y - c.y) / SE), e = wrap(atan2(p.x - c.x, (p.y - c.y) / SE) - a), b = a + clamp(e, -3.6 * dt, 3.6 * dt); S.pace = 0;
    if (swivels(kind()) && (abs(e) > 0.12 || slid)) { S.H.x = c.x + sin(b) * S.reach * w.scale; S.H.y = c.y + cos(b) * S.reach * w.scale * SE; } return abs(e) < 0.2;
  }
  // it looks at something, and only the head turns
  const watch = (get, sec) => ({ name: 'watch', rest: 1, begin() { this.a = 0; if (!kind()) act((t) => { const p = perk(t, this.a); p.head.pitch -= this.up || 0; return p; }); },
    step(dt, w, t) { const o = get(w); if (!o) return true; this.a += (turnTo(o) - this.a) * ease(dt, 0.12); this.up = o.m === 'hand' ? 0.16 : o.h ? clamp(o.h / w.scale / 340, 0, 0.42) : 0; return t > sec; }, end() { act(null); } });
  // away from p, as far as the floor goes
  const away = (p, far, speed) => go((w) => { const dx = S.G.x - p.x, dy = (S.G.y - p.y) / SE, d = hypot(dx, dy) || 1, at = (k, x, y) => onFloor({ x: S.G.x + x * k * far * w.scale, y: S.G.y + y * k * far * w.scale * SE }, w), a = at(1, dx / d, dy / d); return span(a, S.G, w) > far * 0.5 ? a : at(1, -dy / d, dx / d); }, speed);

  /* Two of them at one thing. The host has invited, the guest has come along; each sees of the other only its card. Both count the rounds, and
     the higher number holds. When one has had enough the other sees that it is no longer meant, and ends as well. */
  const meet = (game, id, host) => ({ name: game, cost: 0.003,
    begin() { act(null); S.pal = { id, game, host, n: 0 }; if (host) S.asked++; S.tight = false; this.k = 'come'; this.s = 0; this.yes = !host; this.last = between(4, 8); this.rounds = 2 + floor(dice() * 4); this.stun = 0; },
    end() { S.pal = null; act(null); if (game === 'tug') { S.tight = false; lens.prop = null; } },
    to(k) { this.k = k; this.s = 0; this.at = null; },
    part(w, o) { // and what comes after
      if (!this.yes) S.shy[id] = S.clock + between(12, 25); if (Pairs.GAMES[game]) return Pairs.close(this, game, w, this.yes && this.k === 'do' ? o : null, host);
      if (game === 'tag') later(pause(0.4), S.energy < 0.3 || dice() < 0.6 ? sit(between(3, 7)) : clean2(between(3, 6)));
      else if (this.yes && host && this.k === 'do' && o && free({ ...o, p: -1 }) && !wheeled(o) && S.energy > 0.4 && dice() < (game === 'greet' ? 0.45 : 0.5)) later(pause(0.2), meet('tag', id, true));
      else later(pause(0.4)); return true;
    },
    step(dt, w, t) {
      const o = mate(w), P = S.pal; this.s += dt; if (!o || o.m !== 'foot') return this.part(w, null);
      const mine = o.p === S.me && o.g === game; if (mine) this.yes = this.sure = true; else if (this.sure || !host) { if (this.sure || t > 0.5) return this.part(w, o); }
      if (!this.yes && t > 1.2) return this.part(w, o); // it has other things on its mind
      if (mine && o.n > P.n) { P.n = o.n; if (game === 'tag') { this.stun = 0.55; act(null); } }
      const d = span(o, S.G, w);
      if (game === 'tag') return this.tag(dt, w, t, o, d);
      // side by side as one sees them, or the one would hide the other
      const near = (Pairs.GAMES[game] ? Pairs.GAMES[game].near : game === 'wrestle' ? 52 : game === 'spar' ? 60 : 66) + (wheeled(o) || isVehicle(kind()) ? 30 : 0), side = this.side || (this.side = S.G.x < o.x ? -1 : 1), off = S.reach * w.scale, beside = abs(S.G.y - o.y) < 9 * w.scale && abs(S.G.x - o.x) > 0.7 * near * w.scale;
      const face = () => { const l = hypot(S.G.x - o.x, (S.G.y - o.y) / SE) || 1, k = near * w.scale + (this.out ? off : -off); return onFloor({ x: o.x + (S.G.x - o.x) / l * k, y: o.y + (S.G.y - o.y) / l * k }, w); };
      // first round to the other, then to the right distance: led straight across its own feet it would back off instead
      // too close, it gets out first: the body stays behind the lure, so that has to go as much further
      const look = (v) => { this.out = d < (this.out ? 0.85 : 0.5) * near; if (this.out) { this.at = null; hunt(dt, w, face(), v); return; } const e = abs(turnTo(o)); if (e > (this.at ? 0.25 : 0.7)) { if (turn(dt, w, o, this)) this.at = null; /* it has shifted meanwhile: measure anew */ } else { this.at = null; hunt(dt, w, face(), v); } };
      if (this.k === 'come') { // the host walks up to the guest, who turns to it
        if (host) {
          if (!this.lane && beside) this.lane = true; const to = this.lane ? { x: o.x + side * (near * w.scale - off), y: o.y + 2 } : { x: o.x + side * (near + 34) * w.scale, y: o.y + 2 }, q = onFloor(to, w); if (abs(q.x - to.x) > 20 * w.scale && !this.flip) { this.flip = true; this.side = -side; this.lane = false; }
          const left = hunt(dt, w, q, game === 'greet' ? 96 : 170); if (!this.lane && left < 8 * w.scale) this.lane = true; if (this.lane && this.yes && left < 9 * w.scale && S.reached && d < near + 26) this.to('do');
        } else { if (d < 230) turn(dt, w, o, this); this.calm = d < near + 26 && hypot(o.vx, o.vy / SE) < 16 ? (this.calm || 0) + dt : 0; if (d < near + 14 && beside || this.calm > 0.3 || o.b && mine && d < near + 60) this.to('do'); }
        if (t > 14) return this.part(w, o); return false;
      }
      if (Pairs.GAMES[game]) return Pairs.run(this, game, dt, w, o, d, host, near, look) ? this.part(w, o) : false;
      if (game === 'greet') {
        if (swivels(kind())) look(110); if (this.s > 0.5 && !S.act && !this.met) { this.met = this.s; if (!kind()) act(nuzzle); S.love = 2.2; if (host && dice() < 0.35) S.say = 'purr'; }
        return this.s > (host ? 2.7 : 3.4) ? this.part(w, o) : false;
      }
      if (game === 'wrestle' && this.s > 1.1) { // one on its back, the other over it, and then the other way round
        const top = (P.n % 2 === 0) === host, seed = this.seed || (this.seed = 1 + dice() * 5), flip = sin(S.yaw) > 0.05; S.pace = 0; this.cost = 0.01; if (!this.hi) { this.hi = (q) => Shape.POSTURES.over(q, seed, flip); this.lo = (q) => Shape.POSTURES.under(q, seed, flip); }
        const f = top ? this.hi : this.lo; if (S.act !== f) { act(f); S.fade = 0.46; if (!top && dice() < 0.5) S.say = 'meow'; } S.front = S.G.y + (top ? -14 : 14) * w.scale;
        if (host && !this.swap && this.s > 1.1 + this.last * 0.55) { this.swap = true; P.n++; } return host && this.s > 1.1 + this.last || this.s > 14 || d > near + 45 ? this.part(w, o) : false;
      }
      // boxing: a slap, a slap back, now and then with both paws
      look(130); this.next = this.next === undefined ? between(0.1, 0.7) : this.next - dt; if (this.next < 0) { const r = dice(); S.hit = r < 0.42 ? 1 : r < 0.84 ? 2 : 3; this.next = between(0.45, 1.15); }
      if (d > near + 45) { this.to('come'); return false; } return host && this.s > this.last ? this.part(w, o) : this.s > 11 ? this.part(w, o) : false;
    },
    tag(dt, w, t, o, d) {
      const P = S.pal, it = (P.n % 2 === 0) === host, wheels = wheeled(o) || isVehicle(kind()); this.cost = S.pace > 150 ? 0.014 : 0.004;
      if (this.k === 'come') { // get ready
        if (!host && this.s > 0.35 && !kind() && !S.act) act((q) => perk(q, turnTo(o)));
        if (host && turn(dt, w, o, this) && !kind() && !S.act) act(stalk); if (this.s > (host ? 1.5 : 0.7)) { act(null); S.pace = 60; this.to('do'); } return false;
      }
      if (this.stun > 0) { this.stun -= dt; S.pace = 0; return false; }
      if (S.energy < 0.12 || P.n >= this.rounds && host || this.s > 11) return this.part(w, o);
      if (it) {
        const l = hypot(o.x - S.G.x, (o.y - S.G.y) / SE) || 1, k = min(1, 22 * w.scale / l); // up to it, not into it
        hunt(dt, w, onFloor({ x: o.x + o.vx * 0.12 - (o.x - S.G.x) * k, y: o.y + o.vy * 0.12 - (o.y - S.G.y) * k }, w), d < 80 * w.scale ? min(legs(), 300) : legs()); this.run = null;
        if (span(o, S.H, w) < 27 && S.reached) { S.hit = 1 + floor(dice() * 2); P.n++; this.s = 0; if (wheels) return this.part(w, o); }
        return false;
      }
      // off, away from the one behind
      if (this.run && (this.run.step(dt, w) || (this.more -= dt) < 0)) this.run = null;
      if (!this.run) {
        let best = null, bv = -1e9; const bx = o.x - S.H.x, by = (o.y - S.H.y) / SLANT, bl = hypot(bx, by) || 1;
        for (let i = 0; i < 16; i++) { const q = { x: between(w.box.l, w.box.r), y: between(w.box.t, w.box.b) }, dx = q.x - S.H.x, dy = (q.y - S.H.y) / SLANT, l = hypot(dx, dy) || 1, v = min(l, 520) + min(500, hypot(q.x - o.x, (q.y - o.y) / SLANT)) - 420 * max(0, (dx * bx + dy * by) / l / bl) + 160 * cos(wrap(atan2(dy, dx) - S.way)); if (v > bv && !w.blocks.some((b) => inside(q, b))) { bv = v; best = q; } }
        const v = S.pace; this.run = go(best || { x: S.H.x, y: S.H.y }, legs() * between(0.78, 0.9)); this.run.begin(w); S.pace = v; this.more = between(0.9, 1.7);
      }
      return false;
    } });
  const clean2 = (sec) => (kind() ? pause(1) : clean(sec));
  // behind somebody, wherever it goes
  const trail = (id, sec) => ({ name: 'trail', cost: 0.005, begin() { act(null); S.pal = { id, game: 'trail', host: true, n: 0 }; this.idle = 0; }, end() { S.pal = null; },
    step(dt, w, t) {
      const o = mate(w); if (!o || o.m !== 'foot' || OFF[o.d] || o.p === S.me) return true; const v = hypot(o.vx, o.vy / SE), long = isVehicle(kind()) || wheeled(o) ? 74 : 34; this.idle = v < 12 ? this.idle + dt : 0;
      const p = { x: o.x - sin(o.a) * long * w.scale, y: o.y - cos(o.a) * long * w.scale * SE }; if (span(o, S.G, w) > S.reach + long + 14 || v > 30) hunt(dt, w, onFloor(p, w), clamp(v / w.scale * 1.35, 90, 420)); else S.pace = 0; return t > sec || this.idle > 3.5;
    } });
  // to sleep beside somebody who sleeps already
  const besides = (w) => w.others.filter((o) => o.m === 'foot' && o.d === 'nap' && !o.f).map((o) => { const s = S.G.x < o.x ? -1 : 1; return [s, -s].map((side) => ({ o, side, x: o.x + side * 68 * w.scale, y: o.y + 3 })).find((q) => inside({ x: q.x + q.side * 45 * w.scale, y: q.y }, w.box) && !w.others.some((f) => f !== o && span(f, q, w) < 50) && !w.blocks.some((b) => inside(q, b))); }).filter(Boolean)[0];
  const snuggle = (q, sec) => [go((w) => onFloor({ x: q.x + q.side * 40 * w.scale, y: q.y }, w), 84), go((w) => ({ x: q.x - q.side * S.reach * w.scale, y: q.y }), 60), ...doze(sec)];

  // what the others know of it
  const card = () => JSON.stringify({ i: S.me, x: round1(S.G.x), y: round1(S.G.y), a: round1(S.yaw, 100), k: kind() || 'cat', m: S.mode, d: S.task ? S.task.name : '', f: S.task && S.task.f !== 'curl' && S.task.f || '', u: S.mode === 'foot' ? uses() : '', s: S.side, z: lens.clip ? 1 : 0, p: S.pal ? S.pal.id : -1, g: S.pal ? S.pal.game : '', n: S.pal ? S.pal.n : 0, b: S.pal && S.task && S.task.k === 'do' ? 1 : 0, j: S.pal && S.pal.game === 'tug' && S.bite ? S.bite.map((v) => round1(v)) : 0, q: S.asked, e: S.clock < S.loudTill ? S.loud : '' });
  const round1 = (v, k = 10) => Math.round(v * k) / k;
  function hear(cards, dt, w) { // the cards of the others, and how fast each of them moves
    const box = { l: w.box.l - 90, r: w.box.r + 90, t: w.box.t - 160, b: w.box.b + 60 };
    w.others = (cards || []).filter((o) => o && inside(o, box)); const now = {};
    for (const o of w.others) { const q = S.seen[o.i] || { x: o.x, y: o.y, vx: 0, vy: 0, since: S.clock }, k = ease(dt, 0.12), far = hypot(o.x - q.x, o.y - q.y) > 200; o.vx = far ? 0 : q.vx + ((o.x - q.x) / dt - q.vx) * k; o.vy = far ? 0 : q.vy + ((o.y - q.y) / dt - q.vy) * k; o.new = q.new; now[o.i] = { x: o.x, y: o.y, vx: o.vx, vy: o.vy, since: q.since, new: q.new === undefined ? S.clock - S.since > 2.5 : q.new }; }
    S.seen = now; const u = w.scale; // who stands or lies is walked round
    w.folk = w.others.filter((o) => o.m === 'foot' && !o.z && hypot(o.vx, o.vy) < 14).map((o) => ({ of: o.i, l: o.x - 54 * u, r: o.x + 54 * u, t: o.y - 54 * SE * u, b: o.y + 54 * SE * u }));
  }
  /* Frightened by something at p: up goes the back, the fur stands on end, and it is off; a shy one into its box. Whoever has stronger nerves
     only makes room, and what is no cat has no such fur */
  function fright(p, w, who) {
    const N = nature(), cat = !kind(), up = cat && dice() < N.nerve[1], look = who === undefined ? pause(0.8) : watch((q) => q.others.find((f) => f.i === who), 1.2); S.wary = S.clock + (up ? 3 : 1.4); forget(); act(null);
    if (up && dice() < N.hiss) later(hissing(1.15)); else if (up) later({ name: 'fright', firm: true, begin() { act(Shape.POSTURES.arch); S.puff = 1.5; }, step: (dt, q, t) => t > 0.95, end() { act(null); } });
    later(away(p, 105 * (S.temper === 'shy' ? 1.6 : 1), 340)); const hole = S.temper === 'shy' && cat && hide(w, between(9, 20), 320) || !cat && Haunts.homely() && (S.temper === 'shy' || dice() < 0.5) && Haunts.refuge(w); if (hole) later(...[hole].flat()); else later(pause(0.3), look, ...(S.temper === 'grumpy' ? [cat ? settle('prim', between(4, 7)) : sit(between(3, 5))] : []));
    if (S.temper === 'grumpy') S.cross = 6;
  }
  // what the others do to it
  function mingle(dt, w) {
    const T = S.task, led = T && T.led, asleep = T && (T.name === 'nap' || T.name === 'wake' || T.asleep), busy = T && (T.firm || led) || S.plan.some((q) => q.led || q.firm); if (!w.others.some((o) => span(o, S.G, w) < max(47, nature().room))) S.close = 0;
    for (const o of w.others) {
      const d = span(o, S.G, w), v = hypot(o.vx, o.vy / SE); if (o.new && o.m === 'foot') { S.seen[o.i].new = false; S.news.push('friend' + o.i); }
      // out of nowhere somebody jumps at it
      if (o.g !== 'ambush') delete S.sprung[o.i]; else if (o.p === S.me) { if (o.n > 0 && !S.sprung[o.i] && d < 110) { S.sprung[o.i] = true; if (!busy && !asleep && !S.pal) { startled(o, w); return; } } continue; }
      // somebody runs about like mad, and that is catching
      if (o.d !== 'frenzy' && o.d !== 'laps') delete S.wild[o.i]; else if (!S.wild[o.i] && d < 330) { S.wild[o.i] = true; const sp = kind(), dog = sp && Kit.SPECIES[sp].kind === 'dog'; if ((!sp || dog) && !busy && !asleep && !S.pal && !S.tired && S.energy > 0.45 && S.clock > S.wildAt && dice() < 0.4 * nature().yes[1] * (nature().w.zoom === undefined ? 1 : nature().w.zoom)) { forget(); act(null); later(pause(0.3)); MENU.zoom(w); return; } }
      // an invitation: answered once
      if (o.p === S.me && o.g !== 'trail' && o.g !== 'rub' && o.g !== 'ambush' && o.g !== 'evict' && o.g !== 'herd' && S.heard[o.i] !== o.q && !S.pal && o.m === 'foot') { S.heard[o.i] = o.q; if (!busy && !asleep && !S.tired && S.energy > (Pairs.gentle(o.g) ? 0.12 : 0.28) && dice() < nature().yes[Pairs.gentle(o.g) ? 0 : 1]) { forget(); later(meet(o.g, o.i, false)); return; } else if (S.temper === 'grumpy' && !busy && !asleep) { S.cross = 5; if (d < 110 && !kind()) { if (dice() < 0.6) { forget(); act(null); later(hissing(1.2), pause(0.3), settle('prim', between(4, 8))); return; } S.hit = 1; } } }
      if (o.g === 'rub' && o.p === S.me && !busy && !asleep && !nature().room) { if (d < 70 && S.wink === null && S.clock > S.winkAt - 4) { S.wink = 0; S.winkAt = S.clock + 7; } continue; } // it likes that
      if (led && T.name === 'den' || asleep || S.clock < S.wary) continue;
      // somebody drops out of the sky beside it, or a car comes along
      const drop = (o.m === 'land' || o.m === 'tumble') && d < nature().nerve[0], dx = S.G.x - o.x, dy = (S.G.y - o.y) / SE, tt = v > 60 * w.scale ? (dx * o.vx + dy * o.vy / SE) / (v * v) : -1, car = wheeled(o) && !isVehicle(kind()) && !(S.pal && S.pal.id === o.i) && tt > 0 && tt < 0.75 && hypot(dx - o.vx * tt, dy - o.vy / SE * tt) < 58 * w.scale;
      if (drop || car) { const from = car ? { x: o.x + o.vx * tt, y: o.y + o.vy * tt } : o; if (drop) fright(from, w, o.i); else { S.wary = S.clock + 1.4; forget(); act(null); later(away(from, 105, 340), pause(0.3), watch((q) => q.others.find((f) => f.i === o.i), 1.2)); } return; }
      if (led) continue;
      if (o.m === 'hand' && !busy && !S.pal && d < 420 && !kind() && T && ['sit', 'pause', 'wash', 'walk'].includes(T.name) && dice() < dt * 1.6) { S.wary = S.clock + 3; forget(); act(null); later(watch((q) => q.others.find((f) => f.i === o.i && f.m !== 'foot'), 6)); return; }
      if (d < nature().room && o.m === 'foot' && !o.z && !S.pal) { // it wants to be left alone: a look, and then it goes
        S.cross = max(S.cross, 1.5); S.close = (S.close || 0) + dt * 0.5; if (S.close > 1.6 && !busy) { S.close = 0; forget(); act(null); later(away(o, 170, 92), sit(between(4, 9))); return; }
      }
      // too close: whoever is on its feet gives way, and of two that sit the one that came later gets up
      const close = 47 - d; if (close <= 0 || o.m !== 'foot' || o.z) { continue; }
      if (S.act || T && T.name === 'sit') { if (v < 14 && S.me > o.i && (S.close = (S.close || 0) + dt) > 0.9 && !S.pal) { S.close = 0; forget(); act(null); later(away(o, 100, 90)); return; } }
      else { const l = hypot(dx, dy) || 1, k = close * w.scale * 5 * dt; const p = onFloor({ x: S.H.x + (l > 1 ? dx / l : 1) * k, y: S.H.y + (l > 1 ? dy / l : 0) * k * SE }, w); S.H.x = p.x; S.H.y = p.y; }
    }
  }

  const tools = { S, SE, CE, clamp, mix, frac, ss, ease, wrap, Lib, CP, Shape, Home, Mind, Kit, dice: () => dice(), between, pick, later, go, pause, once, sit, clean, act, fadeFrom, hunt, legs, amble, gait, standing, blendOf, notice, turn, turnTo, watch, onFloor, inside, cuts, span, spot, taken, kind, nature, forget, jump, bound, crouch, clear, stalk, bumps,
    shakeOff: () => fuss('itch', 'itch', between(2, 3.2)) }, More = g.CatPastimes(tools);
  const Haunts = g.CatHaunts({ S, SE, CE, clamp, mix, frac, ss, ease, wrap, Home, Mind, Kit, dice: () => dice(), between, pick, later, go, pause, once, sit, act, fadeFrom, hunt, amble, gait, onFloor, inside, cuts, span, spot, taken, kind, nature, forget, trail, away, signal, watch, wake: () => (Wits.table() ? Wits.quip('stretch') : wake()), course: More.course });

  const Wits = g.CatInstincts({ S, SE, clamp, mix, frac, ss, ease, wrap, Kit, dice: () => dice(), between, pick, later, go, pause, act, kind, nature, forget, blendOf, span, spot, inside, cry: () => { S.say = 'meow'; Haunts.voice(); } });
  const Play = g.CatPlayground(Object.assign(tools, { prowl, More, Wits, free, meet, choose, away, shout: Haunts.shout, matches: (n, o) => Pairs.fits(n, o), mousing: () => Play.mousing(), occupy: (n) => { S.news.unshift(n); return true; } })), Pairs = g.CatPairs(tools);
  Object.assign(g.CatMoves.POSES, { wash, gaze }); g.CatMoves.cat.gaze = { name: 'gaze', at: 'sit', sec: [3, 11], kin: 'sit', w: 1.8, stay: 1, f: (t, seed) => gaze(t, seed) };

  const wheel = () => { const all = habits(kind()), q = all[floor(dice() * all.length)]; return q ? once(q[0], q[1]) : pause(0.5); };
  // None of these is a programme: a beginning, and what comes of it is up to the moment
  const MENU = Object.assign({
    stroll: (w) => { later(Wits.roam((q) => spot(q, 110, 620), between(56, 98))); while (dice() < 0.34) later(dice() < 0.4 ? Wits.whim(w) : pause(Wits.long(0.2, 1.8)), Wits.roam((q) => spot(q, 90, 460), between(56, 98))); },
    trot: () => later(Wits.roam((w) => spot(w, 320, 1100), between(125, 165))),
    sit: () => later(sit(Wits.long(4, 32))),
    wash: () => later(Wits.flow({ first: 'wash', sec: Wits.long(4, 22), lean: { wash: 5, itch: 0.6, shake: 1, shakehead: 1, shiver: 1 } })),
    belly: () => later(Wits.flow({ first: dice() < 0.4 ? 'flop' : 'loll', sec: Wits.long(4, 16), lean: { loll: 4 } })),
    stretch: () => later(Wits.flow({ first: 'stretch', sec: dice() < 0.6 ? 0 : Wits.long(2, 9), quick: dice() < 0.5 })),
    hunt: (w) => {
      const all = prey(w), q = all.length && dice() < 0.8 && all[+pick(Object.fromEntries(all.map((o, i) => [i, o[3]])))]; if (q) { later(prowl(q[0], q[1], q[2])); return; }
      const a = S.yaw + between(-0.5, 0.5), far = between(200, 300) * w.scale, P = onFloor({ x: S.G.x + sin(a) * far, y: S.G.y + cos(a) * far * SE }, w); later(dice() < 0.5 && !w.blocks.some((r) => inside(P, r) || cuts(S.G, P, r)) ? prowl(() => P, '') : [hold('stalk', stalk, between(1.3, 2.4)), dice() < 0.55 ? bound(between(95, 135)) : go(ahead(between(80, 150)), 430), strike(), sit(between(2, 4))]);
    },
    petal: (w) => { // the nearest leaf: creep up to it, or have a sniff at it, or straight in
      const L = loneLeaves(w).sort((a, b) => span(a, S.G, w) - span(b, S.G, w))[0]; if (!L) { later(pause(0.4)); return; } const r = dice(), at = leafOf(L.id); S.leafAt = S.clock + between(8, 20);
      if (r < 0.4 && L.h < 3 && prey(w).some((q) => q[1] === 'leaf' && q[2] === L.id)) later(prowl(at, 'leaf', L.id)); else later(go((q) => { const l = at(q); return l ? onFloor(l, q) : S.H; }, between(80, 130)), ...(r > 0.65 && L.h < 3 ? [mine(L.id, fuss('sniff', 'sniff', between(1.6, 2.8)))] : []), romp(L.id));
    },
    knead: () => later(Wits.flow({ first: 'knead', sec: Wits.long(6, 26), lean: { loaf: 4, curl: 3, crossed: 3 } })),
    habit: (w) => { later(Wits.table() ? Wits.whim(w) : wheel()); if (dice() < 0.3) later(Wits.table() ? Wits.whim(w) : pause(0.4)); },
    rake: () => later(Wits.quip('rake')),
    flutter: (w) => { if (w.fly && w.fly.low && span(w.fly, S.G, w) > 90 && !w.blocks.some((r) => cuts(S.G, w.fly, r))) later(prowl((q) => q.fly, 'fly')); else later(w.fly ? hawk() : w.flies ? pause(0.4) : [flutter(1 + floor(dice() * 4)), ...since()]); },
    rub: (w) => { const all = rubbed(w), q = all[floor(dice() * all.length)]; later(q ? toBrush(...q) : pause(0.5)); },
    eat: (w) => { later(...(fed(w, -1) ? meal('eat', Wits.long(4, 13)) : [pause(0.5)])); if (kind() && dice() < 0.5) later(...More.after('eat')); },
    drink: (w) => later(fed(w, 1) ? [...meal('drink', Wits.long(3, 9)), ...(kind() && dice() < 0.5 ? More.after('drink') : [])] : pause(0.5)),
    zoom: (w) => { const sp = kind(); S.wildAt = isVehicle(sp) ? 0 : S.clock + between(35, 95); if (sp) { const how = w.shelf && (Kit.SPECIES[sp] || {}).kind === 'dog' ? () => Shelf.wild({ once, dash, pause, some, few, dice: () => dice() }) : wild(sp); later(how ? how() : pause(0.5), pause(0.3)); return; } later(frenzy()); },
    play: () => later(play(between(7, 15)), pause(0.3)),
    ball: () => later(notice(ballAt), game()),
    scratch: (w) => later(sharpen(between(3.5, 7), w)),
    talk: () => later(kind() ? once('meow', 1.4) : { name: 'meow', begin() { act(null); S.cry = 0; S.say = 'meow'; }, step: (dt, w, t) => t > 1.3 }),
    roll: () => later(once('roll', 2.6)),
    hide: (w) => { const h = hide(w, between(10, 24)); later(h || sit(between(4, 8))); },
    // goes up to something, or somebody, and has a good look at it
    inspect: (w) => {
      const all = [...THINGS.filter((n) => w[n]).map((n) => (q) => q[n]), ...(w.ball ? [ballAt] : []), ...w.others.filter((o) => o.m === 'foot' && !o.z).map((o) => (q) => q.others.find((f) => f.i === o.i)), ...(w.near ? [(q) => onFloor(q, q), (q) => onFloor(q, q)] : [])], get = all[floor(dice() * all.length)]; if (!get) return MENU.stroll(w);
      later(go((q) => { const p = get(q) || S.H, dx = S.H.x - p.x, dy = (S.H.y - p.y) / SE, l = hypot(dx, dy) || 1, far = min(l, 104 * q.scale); return onFloor({ x: p.x + dx / l * far, y: p.y + dy / l * far * SE }, q); }, 92), ...(!kind() && dice() < 0.55 ? [watch((q) => get(q), 0.8), fuss('tilt', 'tilt', between(4.4, 7))] : [watch((q) => get(q), between(2.2, 4))]), ...(dice() < 0.4 ? [sit(Wits.long(3, 14))] : dice() < 0.5 ? [Wits.whim(w)] : []));
    },
    court: () => later(chase()), // up to the pointer, though it does not stir

    greet: (w) => { const o = choose(w, 'greet'); later(o ? meet('greet', o.i, true) : pause(0.5)); },
    tag: (w) => { const o = choose(w, 'tag'); later(o ? meet('tag', o.i, true) : pause(0.5)); },
    spar: (w) => { const o = choose(w, 'spar'); later(o ? meet('spar', o.i, true) : pause(0.5)); },
    wrestle: (w) => { const o = choose(w, 'wrestle'); later(o ? meet('wrestle', o.i, true) : pause(0.5)); },
    trail: (w) => { const o = choose(w, 'trail'); later(o ? trail(o.i, between(9, 20)) : pause(0.5)); },
    nap: (w) => {
      const N = nature(), sec = between(28, 70) * N.nap, q = supple(kind()) && besides(w); if (More.garaged(w) && dice() < 0.9) { later(More.toGarage(w, sec)); return; } const own = kind() && Haunts.bed(w); if (own) { later(...own); return; } const soft = Play.beds(w); if (kind()) { const k = pick({ friend: q ? 7 : 0, kennel: roomy(w) ? 5 : 0, open: 1.6, ...soft }); later(k === 'friend' ? snuggle(q, sec) : k === 'kennel' ? visit(sec) : soft[k] ? Play.sleeps(k, sec) : doze(sec)); return; }
      const bed = pick({ house: roomy(w) ? N.bed.house : 0, carton: boxed(w) ? N.bed.carton : 0, open: N.bed.open, ...soft }); if (dice() < 0.3 && bed === 'open') later(Wits.flow({ first: 'knead', sec: Wits.long(4, 9) })); later(q && dice() < N.cuddle ? snuggle(q, sec) : soft[bed] ? Play.sleeps(bed, sec) : bed === 'house' ? visit(sec) : bed === 'carton' ? intoBox(sec, 'sleep') : doze(sec));
    },
  }, More.MENU, Haunts.MENU, Play.MENU, Pairs.MENU);
  function decide(w) {
    const E = S.energy, sp = kind(), wheels = isVehicle(sp), cat = !sp, toy = activeStyle && !wheels && activeConfig.idleToy && activeConfig.idleToy !== 'none', naps = activeConfig.allowNaps !== false, news = S.news.shift(), N = nature();
    if (news && news === lair() && roomy(w)) { later(visit(!naps ? 0 : E < 0.6 ? between(45, 90) : between(9, 16))); return; } // what is new has to be tried
    if (news === 'carton' && boxed(w)) { const tired = naps && E < 0.4; later(intoBox(tired ? between(45, 90) : between(9, 18), tired ? 'sleep' : S.temper === 'shy' ? 'hide' : 'sit')); return; }
    if ((news === 'post' || news === 'board') && clawed(w)) { MENU.scratch(w); return; }
    if (news && (More.tryOut(news, w) || Haunts.tryOut(news, w) || Play.tryOut(news, w))) return;
    if (news === 'bowls' && (fed(w, -1) || fed(w, 1))) { MENU[fed(w, -1) ? 'eat' : 'drink'](w); return; }
    if (news && news.startsWith('friend')) { const o = w.others.find((f) => 'friend' + f.i === news); if (o && free(o) && dice() < 4 * (N.w.greet === undefined ? 1 : N.w.greet)) { later(meet('greet', o.i, true)); return; } }
    const friends = w.others.filter(free), pals = friends.filter((o) => supple(o.k === 'cat' ? null : o.k)).length, bird = sp && (Kit.SPECIES[sp] || {}).kind === 'bird';
    const W = { stroll: wheels ? 5 : 4.4, trot: wheels ? 3 : 2 * E, sit: 1.4, wash: cat ? 1.1 : wheels ? 0 : 0.5, stretch: wheels ? 0 : 0.4, hunt: cat ? 2.2 * E : 0, habit: wheels ? 2 : 1.7, zoom: E > 0.55 && (cat || wild(sp)) && S.clock > S.wildAt ? 2 : 0, play: toy && !w.ball ? 1.3 * E : 0, ball: w.ball && playful() && S.keen > 0.35 && !S.tired ? 5 * S.keen : 0,
      scratch: clawed(w) ? 1.3 : 0, greet: friends.length ? 1.7 : 0, tag: friends.length && E > 0.3 && !wheels ? 2.6 * E * ({ ox: 0.25, big: 0.8, rat: 0.8, pig: 0.7 }[Pairs.group(sp)] || 1) : 0, spar: pals && supple(sp) && E > 0.3 ? 1.5 * E * ({ cat: 1, ape: 1, big: 0.7 }[Pairs.group(sp)] || 0.35) : 0, trail: friends.length ? (wheels || bird ? 2.2 : 0.5) : 0, talk: 0.3, roll: wheels || cat ? 0 : 0.2, nap: !naps ? 0 : E < 0.25 * N.top ? 9 : E < 0.45 * N.top ? 1 : 0.06,
      wrestle: cat && E > 0.3 && friends.some(feline) ? 2 * E : 0, rake: cat ? (clawed(w) ? 0.1 : 0.45) : 0, flutter: !cat || E < 0.2 || w.flies && (!w.fly || S.clock < S.flyAt) ? 0 : (w.fly ? 2 : 1.3) * E, petal: cat && S.clock > S.leafAt && loneLeaves(w).length ? 1.5 * E : 0, knead: cat ? 0.55 : 0, rub: cat && rubbed(w).length ? 0.55 : 0, eat: fed(w, -1) ? 0.1 + 3.2 * S.hunger ** 1.6 + 20 * max(0, S.hunger - 0.7) : 0, drink: fed(w, 1) ? 0.1 + 2.4 * S.thirst ** 1.6 + 20 * max(0, S.thirst - 0.7) : 0,
      belly: wheels || !supple(sp) ? 0 : 0.35, hide: boxed(w) || cat && roomy(w) ? 0.35 : 0, inspect: 0.35, court: w.near && N.w.court && !S.tired && !S.dull ? 1 : 0, ...More.wishes(w), ...Haunts.wishes(w), ...Play.wishes(w), ...Pairs.wishes(w) };
    if (w.shelf) { Shelf.weigh(W); if (!inside(S.H, w.lane, 5 * w.scale)) return later(go(onFloor({ x: S.H.x + (S.H.x < S.G.x ? -1 : 1) * between(60, 160) * w.scale, y: S.H.y }, w), 80)); } // done with a thing: back to the ledge
    const what = pick(Wits.weigh(W, w)); S.past = [what, S.past[0]].filter(Boolean); if (dice() < 0.22) later(pause(Wits.long(0.2, 1.6))); MENU[what](w); Wits.chosen(what);
  }
  function forget() { S.tight = false; S.paws = null; if (S.task && S.task.end) S.task.end(); S.task = null; S.plan = []; S.pace = 0; S.pivot = null; Object.assign(lens, { toy: 'none', awake: false, nap: false }); }

  // ================================================================ off its feet
  // where the hand holds it, from its spot on the floor, in units on the screen
  function hook(pose, sp) {
    const sk = solveStyled(pose, activeStyle), c = Rig.project(sk.chest), p = Rig.project(sk.pelvis), h = Rig.project(sk.head);
    return limp(sp) ? { x: c.x, y: c.y - 7 } : { x: (c.x + p.x) / 2, y: min(c.y, p.y, h.y) - 6 };
  }
  // hung from a point `at` high up, turned by `a` as seen on the screen
  function hang(pose, yaw, a, at) { Object.assign(pose.root, { yaw: (pose.root.yaw || 0) + yaw, pivotY: at, pitch: (pose.root.pitch || 0) - a * sin(yaw), roll: (pose.root.roll || 0) + a * cos(yaw) }); return pose; }
  const facing = () => (shown ? poseYaw(shown.pose) : -0.8);
  const slip = (dt, s) => { const k = exp(-dt / s); S.o.x *= k; S.o.y *= k; };

  function pickUp(w) {
    const at = rootAt(); forget(); S.into = null; S.does = ''; S.mode = 'hand'; S.t = 0; S.act = null; lens.pose = null; S.cry = null; S.mark = null; S.love = 0; S.astray = false; fadeFrom(0.2); S.yaw = wrap(facing());
    S.o = { x: S.A.x - w.x, y: S.A.y - w.y }; S.e = null; S.at = at; S.bob = { x: w.x, y: w.y + 95 * w.scale, vx: 0, vy: 0 };
    Object.assign(S, { swing: 0, slow: 0, pull: 0, vy: 0, kick: 0, kickAt: between(nature().kick[0], nature().kick[1]), giddy: 0, trace: [] }); S.puff = 0;
    if (dice() < 0.7) S.say = 'meow';
  }
  function inHand(dt, w, now) {
    const sp = kind(), L = 95 * w.scale, B = S.bob; S.t += dt;
    S.trace.push([now, w.x, w.y]); while (S.trace.length > 2 && now - S.trace[0][0] > 90) S.trace.shift();
    const v = speedOfHand(now);
    // the body: a weight on a string
    const n = 4, h = dt / n;
    for (let i = 0; i < n; i++) {
      B.vy += 4200 * w.scale * h; const drag = exp(-2.1 * h); B.vx *= drag; B.vy *= drag; const ox = B.x, oy = B.y; B.x += B.vx * h; B.y += B.vy * h;
      const dx = B.x - w.x, dy = B.y - w.y, d = hypot(dx, dy) || 1; B.x = w.x + dx / d * L; B.y = w.y + dy / d * L; B.vx = (B.x - ox) / h; B.vy = (B.y - oy) / h;
      const fast = hypot(B.vx, B.vy); if (fast > 4000) { B.vx *= 4000 / fast; B.vy *= 4000 / fast; }
    }
    const was = S.swing, a = clamp(atan2(B.x - w.x, max(B.y - w.y, 0.18 * L)), -1.2, 1.2); S.swing = a; S.slow += (a - S.slow) * ease(dt, 0.11);
    S.vy += (v.y - S.vy) * ease(dt, 0.12); S.pull += (clamp((S.vy - v.y) / 700, -1, 1) - S.pull) * ease(dt, 0.05);
    S.giddy = clamp(S.giddy + (abs(a - was) / dt > 7 ? 0.9 : -0.35) * dt, 0, 1);
    if (S.temper === 'sweet' && !sp && S.t - dt < 1.3 && S.t >= 1.3) S.say = 'purr';
    if (S.t > S.kickAt) { S.kickAt = S.t + between(nature().kick[2], nature().kick[3]); S.kickTo = S.t + between(0.7, 1.3); if (dice() < 0.5) S.say = 'meow'; }
    S.kick += ((S.t < (S.kickTo || 0) ? 1 : 0) - S.kick) * ease(dt, 0.09);
    // it looks where it is being carried
    if (abs(v.x) > 260) S.look = sign(v.x) * 0.85; else if (S.t < 0.05) S.look = (sin(S.yaw) < 0 ? -1 : 1) * 0.85;
    S.yaw += wrap(S.look - S.yaw) * ease(dt, 0.13);

    let pose = hang(worn(sp, S.clock, dangle(S.clock, { lag: clamp(S.slow - a, -1, 1), pull: S.pull, kick: S.kick })), S.yaw, a, limp(sp) ? HOOK : 60);
    if (!sp) pose.eyes.dizzy = ss(0.5, 0.8, S.giddy);
    pose = mien(dt, pose);
    if (S.fadeT < S.fade && S.from) { S.fadeT += dt; pose = blendOf(sp)(S.from, pose, ss(0, 1, S.fadeT / S.fade)); }
    const k = hook(pose, sp), G = { x: w.x - k.x * w.scale, y: w.y - k.y * w.scale };
    if (!S.e) S.e = { x: S.at.x - G.x, y: S.at.y - G.y }; const f = exp(-dt / 0.055); S.e.x *= f; S.e.y *= f;
    S.G.x = G.x + S.e.x; S.G.y = G.y + S.e.y; slip(dt, 0.1); S.A.x = w.x + S.o.x; S.A.y = w.y + S.o.y;
    draw(pose, w);
  }
  function speedOfHand(now) {
    const T = S.trace; if (T.length < 2) return { x: 0, y: 0 }; const a = T[0], b = T[T.length - 1], s = max(0.016, (max(now, b[0]) - a[0]) / 1000); return { x: (b[1] - a[1]) / s, y: (b[2] - a[2]) / s };
  }
  function letGo(w, now) { // the button went up since the last frame: that frame is not a rest of the hand
    S.lap = S.t;
    const v = speedOfHand(now - 1000 / 60), fast = hypot(v.x, v.y), k = min(1, 2600 / (fast || 1)), p = shown.pose.root.y * w.scale * CE;
    if (w.shelf) { const feet = S.G.y - p; S.G.y = clamp(S.G.y, w.box.t, w.box.b); const high = max(0, S.G.y - feet); launch(Shelf.fall(v, k, high, feet - w.top - 90 * w.scale, GRAVITY), high); drop(w); return; }
    launch({ x: v.x * k * 0.85, y: v.y * k * (v.y < 0 ? 0.32 : 0.5), z: max(0, -v.y * k) * 0.5 + min(170, fast * 0.16) }, p); drop(w);
  }
  /* Put down on something of its own it makes use of that from there: a cat let go over the box falls into the box. Things further off than
     this, or meant for others, or full, are no more than what it lands beside.
     x, y: where it comes down, from the foot of the thing; look: the way it faces then; lift, tilt: how high and how steep it stands there; front: what
     hides what; clip(k): what can be seen of it, k from 0 to 1 while it settles; go(w): what it does there */
  function drop(w) {
    const u = w.scale, v = S.v, L = { x: S.G.x + v.x * S.long, y: S.G.y + v.y * S.long }; if (hypot(v.x, v.y / SLANT) > 1500) return;
    const over = (n, wide, high, low = 40) => w[n] && inside(w[n], w.box, 40 * u) && abs(L.x - w[n].x) < wide * u && L.y > w[n].y - high * u && L.y < w[n].y + low * u, free = (n) => !taken(w, n).some((o) => o.d !== 'walk' && o.d !== 'run'), Q = seat(w, L, over, free); if (!Q) return;
    const P = w[Q.n], X = P.x + Q.x, Y = P.y + Q.y, feet = S.G.y - S.h, above = Y - feet, z = max(v.z, above > 40 * u ? 0 : 170 + 0.9 * hypot(X - S.G.x, min(0, above))); // straight down if it hangs above it, with a little hop if not
    S.G.y = above > 0 ? Y : feet; launch({ x: 0, y: 0, z }, above);
    S.v.x = (X - S.G.x) / S.long; S.v.y = (Y - S.G.y) / S.long; S.look = Q.look || 0.001; S.into = Q;
  }
  function seat(w, L, over, free) {
    const u = w.scale, cat = !kind(), n = lair(), nap = activeConfig.allowNaps !== false && S.energy < 0.5 * nature().top;
    if (n && over(n, 74, 150) && free(n)) { const K = Home.KINDS[n], dog = n === 'kennel'; return { n, x: 0, y: K.bed.z * SE * u, look: L.x < w[n].x ? -0.6 : 0.6, lift: K.bed.y, front: 1, clip: (k, P) => doorway(P, u, k, dog), go: () => [den(nap ? between(14, 24) : 0, between(9, 15), n, true)] }; }
    if (cat && over('carton', 62, 100) && free('carton')) return { n: 'carton', x: 0, y: Home.KINDS.carton.bed.z * SE * u, look: (L.x < w.carton.x ? -1 : 1) * between(0.3, 0.75), lift: Home.KINDS.carton.bed.y, front: 1, clip: (k, P) => (c) => Home.mouth(c, 240 + P.x - S.A.x, 240 + P.y - S.A.y, u), go: () => [crate(between(12, 20), nap ? 'sleep' : 'sit', true)] };
    const b = cat && ['board', 'post'].find((q) => over(q, 88, 80, 38)); if (b && taken(w, b).length < 2) { const o = taken(w, b)[0], side = o && o.s ? -o.s : L.x < w[b].x ? -1 : 1, low = b === 'board'; return { n: b, x: side * Home.KINDS[b].reach * u, y: (low ? -19 * SE : 3) * u, look: -side * (low ? 1.42 : 1.3), front: low ? 1 : null, go: () => { S.side = side; return [claw(b, between(4, 7), true), pause(0.3)]; } }; }
    if ((cat || More.dog()) && over('bowls', 100, 60, 44)) { const first = L.x < w.bowls.x ? -1 : 1, s = [first, -first].find((q) => fed(w, q)); if (s) { const D = dish(w, s); return { n: 'bowls', x: D.x - w.bowls.x, y: D.y - w.bowls.y, look: -s * 1.45, front: 1, go: () => { S.side = s; const what = s < 0 ? 'eat' : 'drink'; return [...meal(what, between(6, 10)).slice(1), ...(cat ? [] : More.after(what))]; } }; } }
    return Play.seat(w, L, over) || Haunts.seat(w, L, over) || More.seat(w, L, over, free);
  }
  // what is seen of it as it comes down in there: p, its pose; f: how far down; k: how far in
  function within(p, w, f, k) {
    const Q = S.into, P = Q && w[Q.n]; if (!Q) return; if (!P) { S.into = null; return; } if (S.mode === 'land') { S.G.x = P.x + Q.x; S.G.y = P.y + Q.y; }
    p.root.y = (p.root.y || 0) + (Q.lift || 0) * f; if (Q.tilt) p.root.pitch = (p.root.pitch || 0) + Q.tilt * f; if (Q.dark) p.shadow = Object.assign({}, p.shadow, { alpha: p.shadow.alpha * (1 - f) });
    S.front = Q.front ? P.y + Q.front : null; if (Q.clip) lens.clip = Q.clip(min(1, k), P, S.h);
  }
  // S.G is its spot on the floor; h px above it, off it goes
  function launch(v, h) {
    S.into = null; S.mode = 'air'; S.t = 0; S.v = v; S.h = max(0, h); S.long = max(0.12, (v.z + sqrt(v.z * v.z + 2 * GRAVITY * S.h)) / GRAVITY); fadeFrom(min(0.2, S.long * 0.8));
    S.flips = !kind() && hypot(v.x, v.y) > 700 && S.long > 0.45 ? (S.long > 0.95 ? 2 : 1) : 0;
    if (hypot(v.x, v.y) > 140) S.look = (v.x < 0 ? -1 : 1) * mix(0.85, 1.35, ss(200, 900, abs(v.x)));
    S.o = { x: S.A.x - S.G.x, y: S.A.y - (S.G.y - S.h - 40) };
  }
  function overTheFloor(dt, w) { // the sides of the screen send it back
    const { box } = w, G = S.G, v = S.v; G.x += v.x * dt; G.y += v.y * dt;
    for (const [k, lo, hi, back] of [['x', box.l, box.r, 0.5], ['y', box.t, box.b, 0.4]]) {
      const edge = clamp(G[k], lo, hi), over = G[k] - edge; if (!over) continue;
      if (over * v[k] > 0) v[k] *= -back; G[k] -= over * ease(dt, 0.09);
    }
  }
  function framed(dt, w) { slip(dt, 0.12); S.A.x = S.G.x + S.o.x; S.A.y = S.G.y - S.h - 40 + S.o.y; }
  function inAir(dt, w) {
    const sp = kind(); S.t += dt; overTheFloor(dt, w); S.v.z -= GRAVITY * dt; S.h += S.v.z * dt; S.yaw += wrap((S.look || S.yaw) - S.yaw) * ease(dt, 0.09);
    const down = S.h <= 0 && S.v.z < 0; if (down) S.h = 0;
    const u = clamp(S.t / S.long, 0, 1); let pose = worn(sp, S.clock, plunge(S.clock, u));
    pose.root.yaw = (pose.root.yaw || 0) + S.yaw; pose.root.pivotY = 30; if (S.flips) pose.root.pitch = TAU * S.flips * ss(0.04, 0.86, u);
    if (!sp) pose.eyes.dizzy = ss(0.5, 0.8, S.giddy);
    if (S.fadeT < S.fade && S.from) { S.fadeT += dt; pose = blendOf(sp)(S.from, pose, ss(0, 1, S.fadeT / S.fade)); }
    pose.root.y = S.h / (w.scale * CE); const up = ss(20, 165, S.h); pose.shadow.alpha *= 1 - up; pose.shadow.scale *= 1 - 0.3 * up; // gone before the edge of the canvas would cut it
    within(pose, w, S.into && S.into.lift ? u : 0, 0); framed(dt, w); draw(pose, w);
    if (down) touchDown(w);
  }
  function touchDown(w) {
    if (!S.into) More.thump(w);
    if (S.into && w[S.into.n]) { const Q = S.into; S.G.x = Q.x + w[Q.n].x; S.G.y = Q.y + w[Q.n].y; Object.assign(S.v, { x: 0, y: 0, z: 0 }); Object.assign(S, { hard: 0.6, t: 0, h: 0, mode: 'land', say: Q.say || 'thud' }); fadeFrom(0.07); if (Q.burst) S.swat = [-9, Q.burst, S.G.x, S.G.y]; return; }
    const along = hypot(S.v.x, S.v.y / SLANT); S.hard = clamp(abs(S.v.z) / 850, 0.4, 1); S.t = 0; S.h = 0;
    if (!kind() && along > 1050 * max(0.7, w.scale)) { S.mode = 'tumble'; S.turn = 0.1; S.say = 'roll'; fadeFrom(0.1); return; } // too fast for its feet
    S.mode = 'land'; S.say = 'thud'; fadeFrom(0.07);
  }
  function tumbling(dt, w) {
    S.t += dt; const k = exp(-dt * 2.1); S.v.x *= k; S.v.y *= k; overTheFloor(dt, w); const along = hypot(S.v.x, S.v.y / SLANT);
    const was = S.turn, slow = along < 190 * w.scale; S.turn += max(along / (120 * w.scale), 1.5) * dt; if (along > 60) S.yaw += wrap(atan2(S.v.x, S.v.y / SLANT) - S.yaw) * ease(dt, 0.05);
    let pose = Lib.clips.roll.pose(frac(S.turn)); pose.root.yaw += S.yaw; pose.eyes.dizzy = max(pose.eyes.dizzy || 0, 0.8);
    if (S.fadeT < S.fade && S.from) { S.fadeT += dt; pose = CP.lerp(S.from, pose, ss(0, 1, S.fadeT / S.fade)); }
    S.giddy = 1; framed(dt, w); draw(pose, w);
    if (slow && floor(was - 0.9) !== floor(S.turn - 0.9)) { // the turn is finished: up onto its feet
      S.mode = 'land'; S.t = 0; S.hard = 0.6; fadeFrom(0.16); S.say = 'thud';
    }
  }
  function landing(dt, w) {
    const sp = kind(), T = 0.4; S.t += dt; const k = exp(-dt * 9); S.v.x *= k; S.v.y *= k; overTheFloor(dt, w);
    const give = S.hard * ss(0, 0.055, S.t) * (1 - ss(0.1, T, S.t)); let pose = worn(sp, S.clock, crouch(S.clock, give)); if (!limp(sp)) pose.root.squash = 1 - 0.16 * give;
    pose.root.yaw = (pose.root.yaw || 0) + S.yaw; if (!sp) pose.eyes.dizzy = ss(0.5, 0.8, S.giddy);
    if (S.fadeT < S.fade && S.from) { S.fadeT += dt; pose = blendOf(sp)(S.from, pose, ss(0, 1, S.fadeT / S.fade)); }
    within(pose, w, 1, S.t / 0.22); framed(dt, w); draw(pose, w);
    if (S.t >= T) onFoot(w);
  }
  // Back to the engine, from exactly where it stands
  function attach(w) {
    const probe = makeCompanion(1e5, 1e5, w.scale, S.yaw).update(0.001, performance.now()), at = rootAt(), x = probe.x - 1e5, y = probe.y - 1e5;
    S.H.x = at.x - x; S.H.y = at.y - y; putDown(S.H.x, S.H.y, w.scale, S.yaw, 0); px = S.H.x; py = S.H.y; S.reach = hypot(x, y / SE) / w.scale;
    S.o = { x: S.A.x - S.H.x, y: S.A.y - S.H.y }; S.act = null; S.astray = false;
  }
  function onFoot(w) {
    attach(w); S.mode = 'foot'; fadeFrom(0.22); forget(); S.energy = max(S.energy, min(0.35, nature().top)); // wide awake now
    const Q = S.into; S.into = null; if (Q) { S.giddy = S.lap = 0; S.stay = S.clock + 12; S.dull = { x: w.x, y: w.y }; later(...Q.go(w)); return; }
    const yarn = w.ball && !w.ball.held && playful() && !S.tired && S.keen > 0.3 && hypot(w.ball.x - S.G.x, 1.5 * (w.ball.y - S.G.y)) < 80 * w.scale, toy = More.besides(w) || yarn && [game()]; if (toy && S.giddy < 0.75) { S.giddy = S.lap = 0; later(pause(0.15), ...toy); return; }
    if (S.giddy > 0.75 && !kind()) later(once('spinFall', 4)); else if (S.giddy > 0.75) later(pause(1));
    S.giddy = 0; const r = dice(), lap = S.lap || 0; S.lap = 0; const hole = S.temper === 'shy' && lap && hide(w, between(10, 20), 320);
    if (S.temper === 'grumpy' && lap > 0.5) { S.cross = min(14, 4 + 3 * lap); later(pause(0.3), away({ x: w.x, y: w.y }, 190, 115), kind() ? pause(1) : settle('prim', between(5, 9))); return; } // that was quite enough
    if (hole) { later(pause(0.2), hole); return; }
    if (S.temper === 'sweet' && lap && !kind() && r < 0.6) { S.winkAt = S.clock + 1.6; later(pause(0.4), sit(between(5, 9))); return; }
    if (kind() || r < 0.4) later(pause(0.5), go((q) => spot(q, 160, 480), 120)); else if (r < 0.75) later(pause(0.4), clean(between(4, 8))); else later(sit(between(3, 6)));
  }
  // Who walks nods some nine times a second: with two pictures to a nod it seems to shake. Without a browser there is time for all of them
  const brisk = () => !!g.quickCanvas && S.mode === 'foot' && S.pace > 8 && S.toll < 9;
  const draw = (pose, w) => (lens.brisk = brisk(), lens.lull = S.mode === 'foot' && S.pace < 1 && !(S.task && S.task.led) && hypot(S.o.x, S.o.y) < 0.5, 0) || show(pose, S.G.x - S.A.x, S.G.y - S.A.y, w.scale, false, { speedMag: 0 });

  // ================================================================ how it looks
  // tail up for a friend, ears flat when it is put out, a slow blink at somebody it trusts, fur on end: laid over the pose
  function mien(dt, p) {
    S.cross = max(0, S.cross - dt); S.puff = max(0, S.puff - dt); lens.puff = kind() ? 0 : S.mode === 'foot' ? ss(0, 0.75, S.puff) : 0; if (S.mode === 'foot') p = Wits.touch(p); if (kind()) return More.biting(p);
    const M = S.M, Q = S.task, name = Q ? Q.name : '', held = S.mode === 'hand', glad = S.mode === 'foot' && (name === 'greet' || S.love > 0 || S.temper === 'sweet' && (name === 'trail' || name === 'chase'));
    const flat = held ? (S.temper === 'grumpy' ? ss(0.3, 1.2, S.t) : S.temper === 'shy' ? 0.55 : 0) : name === 'hiss' || name === 'wrestle' ? 0 : S.cross > 0 ? 1 : name === 'spar' ? 0.35 : 0, k = ease(dt, 0.13), up = glad && !(S.cross > 0) && !(S.act && S.task && S.task.f);
    M.tail += ((up ? 1 : 0) - M.tail) * k; M.ears += (flat - M.ears) * k; if (S.wink !== null && (S.wink += dt) > 2.6) S.wink = null; M.blink = S.wink === null ? 0 : Shape.slowly(S.wink);
    if (M.tail < 0.01 && M.ears < 0.01 && !M.blink) return p;
    const q = Object.assign({}, p); for (const n of ['tail', 'earL', 'earR', 'eyes', 'head']) q[n] = Object.assign({}, p[n]); return Shape.mien(q, M, S.clock);
  }
  function trust(w) { // is there somebody to blink at?
    if (S.clock < S.winkAt || S.wink !== null || kind()) return; S.winkAt = S.clock + between(5, 11); const Q = S.task; if (!Q || Q.asleep || Q.name === 'nap' || S.cross > 0 || !(S.act || S.pace < 5)) return;
    const near = w.others.some((o) => o.m === 'foot' && span(o, S.G, w) < 190) || w.near && hypot(w.x - S.G.x, w.y - S.G.y) < SIGHT(w); if (near && dice() < nature().blink) S.wink = 0;
  }

  // ================================================================ on foot
  function afoot(dt, w, action) {
    const cost = (S.task && S.task.cost) || 0.0025; S.energy = clamp(S.energy - dt * cost * (cost > 0 ? nature().burn : 1 / nature().nap), 0, nature().top); S.hunger = min(1, S.hunger + dt / 320); S.thirst = min(1, S.thirst + dt / 260); attend(dt, w); drift(dt, w); mingle(dt, w); trust(w); Pairs.heed(dt, w); More.heed(dt, w); More.join(dt, w); Haunts.hears(w); Haunts.join(dt, w); Haunts.guards(w); Wits.tick(dt, w);
    for (const n of [...THINGS, 'cones']) { // something new here, or in a new place?
      const p = n === 'cones' ? w.cones && w.cones[0] : w[n], q = S.places[n]; if (!p) { delete S.places[n]; S.news = S.news.filter((k) => k !== n); continue; }
      if (!q || hypot(q.x - p.x, q.y - p.y) > 3) S.places[n] = { x: p.x, y: p.y, t: 0, moved: S.clock - S.since > 2 }; else if (q.moved && (q.t += dt) > 0.6) { q.moved = false; if (!S.news.includes(n)) S.news.push(n); if (S.task && S.task.name !== 'nap' && ![S.task, ...S.plan].some((o) => o.firm || o.led)) { forget(); act(null); } }
    }
    const led = S.task && S.task.led;
    if (w.shelf && w.box.t - S.G.y > 70 * w.scale) { const high = w.box.t - S.G.y; forget(); act(null); S.yaw = facing(); S.G = { x: clamp(S.G.x, w.box.l, w.box.r), y: w.box.t }; launch({ x: 0, y: 0, z: 0 }, high); return inAir(dt, w); } // the floor is gone: down it falls
    if (!led && !S.astray && !inside(S.H, w.box, 6) && !(S.task && S.task.home)) { // the screen has changed, or it was put down at the very edge
      const m = 8 + 20 * w.scale, q = { x: clamp(S.H.x, w.box.l + m, w.box.r - m), y: clamp(S.H.y, w.box.t + m, w.box.b - m) }; // well inside: a walk ends a little short of where it goes
      if (hypot(q.x - S.H.x, q.y - S.H.y) > 500) { forget(); act(null); appear(q, w); return inAir(dt, w); }
      if (![S.task, ...S.plan].some((o) => o && o.firm)) { forget(); act(null); later(Object.assign(go(q, 120), { home: true })); } // a chase brings it back by itself
    }
    S.actT += dt; S.fadeT += dt;
    if (action === 'meow' && !kind()) { S.cry = 0; action = ''; if (S.task && S.task.name === 'nap') { forget(); S.does = 'idle'; later(pause(1.4)); } }
    if (!S.task) {
      if (!S.plan.length) decide(w); S.task = S.plan.shift(); S.t = 0; lens.awake = true;
      if (STAYS[S.task.name] && !S.pal && S.clock > S.aside) { const o = w.others.find((q) => q.m === 'foot' && !q.z && q.d !== 'nap' && q.i < S.me && span(q, S.G, w) < 62); if (o) { S.aside = S.clock + 5; S.plan.unshift(S.task); S.task = away(o, 92, between(75, 95)); } } // no sitting down in somebody else
      if (S.astray && !S.task.led) { attach(w); S.fadeT = S.fade; } if (S.task.led && !S.astray) { S.astray = true; act(null); S.legs = 0; S.ph = 0; S.h = 0; S.yaw = facing(); S.o = { x: S.A.x - S.G.x, y: S.A.y - S.G.y + 40 }; fadeFrom(0.16); }
      if (S.task.begin) S.task.begin(w);
    }
    if (S.pivot) {
      if (!S.astray) { S.astray = true; act(null); S.legs = S.pace > 40 ? 0.6 : 0; S.h = 0; S.yaw = facing(); S.o = { x: S.A.x - S.G.x, y: S.A.y - S.G.y + 40 }; fadeFrom(0.12); }
      const p = pivoting(dt, w), quick = S.pivot.rate > 7; S.front = null; if (p) { S.t += dt; if (S.task.s >= 0) S.task.s += dt; return byHand(dt, w, p); } S.pivot = null; S.round = S.clock + (quick ? 0.2 : 0.6); /* once is enough: not to and fro between two ways */ attach(w); lens.awake = true; fadeFrom(0.12); S.pace = quick ? 150 : 40; S.way = atan2(cos(S.yaw) * SE / SLANT, sin(S.yaw));
    }
    S.t += dt; S.front = null; S.gaze = 0; if (S.mark && (S.mark.t += dt) > S.mark.sec) S.mark = null; lens.mark = S.mark ? [S.mark.s, ss(0, 0.12, S.mark.t) * (1 - ss(S.mark.sec - 0.25, S.mark.sec, S.mark.t))] : null;
    if (S.love) S.love = max(0, S.love - dt);
    if (S.task.led) { const p = S.task.pose(dt, w); if (p) return byHand(dt, w, p); if (S.task.end) S.task.end(); S.task = null; attach(w); lens.awake = true; fadeFrom(0.16); }
    else if (S.task.step(dt, w, S.t)) { if (S.task.end) S.task.end(); S.task = null; }
    lens.over = S.love ? { hearts: ss(0, 0.3, S.love), phase: frac(S.clock * 0.45) } : null;
    slip(dt, 0.12); lens.x = -S.o.x; lens.y = -S.o.y;
    lens.pose = (p) => {
      const sp = kind(); let q = p;
      if (S.act) { q = S.act(S.actT); const own = S.task && S.task.flow ? q.root.x || 0 : 0; q.root.yaw = (q.root.yaw || 0) + p.root.yaw; q.root.x = p.root.x + own; q.root.z = p.root.z; }
      S.up += ((S.act || sp ? 0 : S.gaze) - S.up) * ease(dt, 0.12); if (S.up > 0.01) q = Object.assign({}, q, { head: Object.assign({}, q.head, { pitch: q.head.pitch - S.up }) });
      if (S.cry !== null) { S.cry += dt; if (S.cry > 1.1) S.cry = null; else Lib.scream(q, Lib.meowAt(S.cry / 1.1), 1, S.cry); }
      q = mien(dt, q);
      if (S.fadeT < S.fade && S.from) q = blendOf(sp)(S.from, q, ss(0, 1, S.fadeT / S.fade));
      return q;
    };
    const does = action || S.does || '', hit = S.hit; S.does = ''; S.hit = 0; if (does === 'meow' && !action) { S.say = 'meow'; Haunts.voice(); }
    // Nobody teases it but the real pointer, once that is in its reach: its own ways to and fro are no strokes and no shaking
    TUNE.soft.lenMin = S.task && S.task.name === 'chase' && hypot(S.H.x - w.x, S.H.y - w.y) < 45 * w.scale ? WAY.len : Infinity;
    TUNE.faceAfter = Infinity; TUNE.sitAfter = lens.awake ? Infinity : WAY.sit; // it keeps the way it faces, and sits down only for a nap
    // while it lies, gets up or purrs on the spot the lure may not run ahead, or the body would be snatched after it afterwards
    // And a car that has yet to turn round is waited for: on a long rope it would be jerked along
    const lies = ROOTED[S.is], drives = isVehicle(kind()); if (lies || drives) { const dx = S.H.x - S.G.x, dy = (S.H.y - S.G.y) / SE, d = hypot(dx, dy) || 1, far = S.reach * w.scale + (lies ? 8 * d / (hypot(dx, dy * SE) || 1) : 40) * w.scale; if (d > far) { S.H.x = S.G.x + dx / d * far; S.H.y = S.G.y + dy / d * far * SE; if (lies) S.pace = min(S.pace, 120); } }
    const state = paint(S.H.x, S.H.y, hit, false, false, w.scale, 0, false, 0, 0, does, 0);
    S.A.x = S.H.x + S.o.x; S.A.y = S.H.y + S.o.y; S.G = rootAt(); S.yaw = facing(); S.reached = hypot(S.H.x - S.G.x, (S.H.y - S.G.y) / SE) < (S.reach + 16) * w.scale;
    shove(w); return S.act && S.task && S.task.asleep ? 'sleep' : state;
  }
  const STAYS = { sit: 1, wash: 1, knead: 1, watch: 1, belly: 1, stretch: 1 };
  const ROOTED = { sleep: 1, lieDown: 1, wake: 1, purr360: 1, spinFall: 1, roll: 1 };
  const WAY = { face: TUNE.faceAfter, sit: TUNE.sitAfter, len: TUNE.soft.lenMin };
  // a frame of a task that leads it by hand
  function byHand(dt, w, pose) {
    const sp = kind(); if (!pose.world) pose = turnPose(pose, S.yaw);
    if (S.cry !== null) { S.cry += dt; if (S.cry > 1.1) S.cry = null; else Lib.scream(pose, Lib.meowAt(S.cry / 1.1), 1, S.cry); }
    pose = mien(dt, pose);
    if (S.love && pose.fx) lens.over = Object.assign({}, lens.over, { hearts: ss(0, 0.3, S.love), phase: frac(S.clock * 0.45) }); else if (!lens.clip) lens.over = null;
    if (S.fadeT < S.fade && S.from) pose = blendOf(sp)(S.from, pose, ss(0, 1, S.fadeT / S.fade));
    framed(dt, w); draw(pose, w); return S.task.asleep ? 'sleep' : S.task.there ? 'scratch' : S.legs > 0.3 ? 'walk' : 'idle';
  }
  // it walks into the ball: off it rolls
  function shove(w) {
    const B = w.ball, v = S.pace * w.scale; if (!B || B.held || S.pace < 45 || S.push || S.task && S.task.name === 'ball') return;
    const x = sin(S.yaw), y = cos(S.yaw) * SE, dx = B.x - S.G.x - x * 16 * w.scale, dy = B.y + 12 - S.G.y - y * 16 * w.scale; if (hypot(dx, dy / 0.6) > 15 + 21 * w.scale || dx * x + dy * y < -4 || B.vx * x + B.vy * y > 0.8 * v) return;
    const d = hypot(dx, dy) || 1; S.push = { x: x * v * 1.1 + dx / d * v * 0.5, y: y * v * 1.1 + dy / d * v * 0.5 }; S.mine = true;
  }
  function pat() { // a click: it likes that
    if (S.mode !== 'foot') return; if (S.temper === 'grumpy' && !kind() && !(S.task && S.task.led) && dice() < 0.5) { forget(); act(null); S.cross = 5; S.hit = 2; lens.awake = true; if (dice() < 0.5) { S.hit = 0; later(hissing(1)); } later(pause(0.9), settle('prim', between(3, 6))); return; } // or not
    if (S.task && S.task.led) { S.love = 2.4; S.say = 'purr'; return; }
    forget(); act(null); S.does = kind() && isVehicle(kind()) ? 'meow' : 'purr360'; if (S.does === 'meow') S.say = 'meow';
    lens.awake = true; later(pause(2.9), sit(between(3, 6)));
  }
  function appear(at, w) { // set down on the desktop
    forget(); S.G = { x: at.x, y: at.y }; S.A = { x: at.x, y: at.y - 160 }; S.act = null; shown = null; S.from = null; S.giddy = 0; S.yaw = -0.85; S.look = -0.85; S.astray = false; S.cry = null; S.mark = null; S.love = 0;
    launch({ x: 0, y: 0, z: 60 }, 150 * w.scale); S.fadeT = S.fade; S.o = { x: 0, y: 0 };
  }

  // ---------------------------------------------------------------- what it says to itself
  /* Small sounds beside the calls: purring and snoring in spells, lapping, a mew at play. One at a time, with long pauses between. What they are
     from each animal, or that it has none, is up to the app: CatSpecies.murmur */
  const ASIDE = { yawn: 'yawn', yawnlow: 'yawn', lowyawn: 'yawn', sneeze: 'sneeze', sniff: 'sniff', airsniff: 'sniff', flehmen: 'sniff', chatter: 'chatter' }, GAMES = { tag: 0.16, spar: 0.24, wrestle: 0.24, tussle: 0.24, mousie: 0.12, feather: 0.12, bat: 0.1, romp: 0.1, ball: 0.1, fetch: 0.1, frolic: 0.12, tug: 0.16, hawk: 0.08, frenzy: 0.14, play: 0.1 };
  const PURRS = { sphynx: 1, tiger: 1, panther: 1, leopard: 1, jaguar: 1, cheetah: 1, lion: 1 }, purrs = () => !kind() || !!PURRS[kind()];
  function mutter(dt, held) {
    const T = S.task || {}, n = T.name || '', f = T.f || '', now = S.clock, V = S.voice || (S.voice = { was: '', quiet: 0, what: '', left: 0, at: 0, nap: 0, joy: 0, beg: now + between(15, 50), idle: now + between(15, 80) }), fresh = V.was !== n + f; V.was = n + f;
    const asleep = S.mode === 'foot' && !!(T.asleep || n === 'nap'), happy = !asleep && (S.love > 0 || f === 'knead' || n === 'knead' || n === 'groom'), say = (what, rest) => { S.say = what; V.quiet = now + rest; };
    if (S.say === 'purr' && kind() && !purrs() && dice() < 0.5) S.say = 'mew'; // not always the same panting
    if (S.say) { V.quiet = max(V.quiet, now + 1.3); return; } if (held || S.mode !== 'foot') { V.left = 0; return; }
    if (V.left > 0) { if (!(V.what === 'snore' ? asleep : asleep || happy || now < V.joy)) V.left = 0; else { if (now >= V.at) { V.left--; V.at = now + (V.what === 'snore' ? 3.3 : 3.1); say(V.what, 0.5); } return; } }
    if (fresh && ASIDE[f]) return say(ASIDE[f], 1.5); if (fresh && n === 'hiss') return say('spit', 1.5); if (now < V.quiet) return;
    const spell = (what, left) => { V.what = what; V.left = left; V.at = now + 0.4; };
    if (asleep) { if (!V.nap) V.nap = now + between(2, 9); else if (now > V.nap) { V.nap = now + between(40, 120); spell(purrs() && dice() < 0.7 ? 'purring' : 'snore', 2 + floor(dice() * 4)); } return; } V.nap = 0;
    if (happy && purrs() && now > V.joy) { V.joy = now + between(7, 11); return spell('purring', 2 + floor(dice() * 2)); }
    if (n === 'eat' && T.here) return say('munch', between(0.9, 1.5)); if (n === 'drink' && T.here) return say('lap', between(1, 1.4));
    if (GAMES[n] && dice() < dt * GAMES[n]) { const r = dice(), rough = n === 'spar' || n === 'wrestle' || n === 'tussle'; return say(rough && r < 0.55 ? 'yowl' : r < 0.8 ? 'mew' : 'trill', between(2, 6)); }
    if (fresh && (n === 'greet' || n === 'nose' || n === 'rub' || n === 'notice') && dice() < 0.4) return say('trill', 2);
    if (S.hunger > 0.72 && now > V.beg && !T.led && !T.firm) { V.beg = now + between(25, 70); if (!kind() && S.cry === null && !S.act) S.cry = 0; return say('ask', 3); }
    if (now > V.idle) { V.idle = now + between(50, 150); if (!T.led && !T.firm) say('mew', 3); }
  }

  /* One frame. x, y: the pointer; hand: 1 the animal is held, 2 it has just been clicked; l, t, r, b: the part of the screen it may
   * use. Everything in px of the page, y downwards, and well above zero: the engine knows nothing below it.
   * more: { near: it minds the pointer when that is near, hit: the button just pressed as for paint(), ball: [x, y, vx, vy, held],
   *         house: [x, y], carton: [x, y], bowls: [x, y], post: [x, y] where they stand, fly: [x, y, height, 1 = it has sat down] the butterfly and
   *         covers: [[name, x, y, y that decides what hides what, ..], ..] while things can be seen through: what may stand in front, see CatHome.hide,
   *         leaves: [[number, x, y, height], ..] by their spots on the floor, temper: see TEMPERS, id: which of the animals it is, others: the cards of the others }, whatever there is
   * -> [state, x, y of the middle of the window (from the pointer while held), trail x, y, paws x, y, 1 = held, draw every n-th frame,
   *     sound, the body: three points from the middle of the window and a radius,
   *     y of the spot on the floor that decides what hides what, and the speed x, y it gives the ball, 0, 0: none,
   *     its card for the others, and what it does to a leaf or the butterfly: 0: nothing; the number of a leaf, the speed x, y it gives it and how
   *     fast up; -1, x, y: the butterfly is scared away that way; -2, x, y, height: that is where the butterfly should hover] */
  function step(x, y, hand, l, t, r, b, scale, action, more) {
    const now = performance.now(), dt = clamp((now - S.last) / 1000, 0.001, 0.05), o = more || {}, at = (p) => (p ? { x: p[0], y: p[1] } : null); S.last = now; S.clock += dt; S.say = ''; S.push = S.swat = null;
    const m = 46 * scale, w = { x, y, scale, near: o.near, hit: o.hit || 0, ball: o.ball ? { x: o.ball[0], y: o.ball[1], vx: o.ball[2], vy: o.ball[3], held: o.ball[4] } : null, ...Object.fromEntries(THINGS.map((n) => [n, at(o[n])])), ramp: o.ramp ? { x: o.ramp[0], y: o.ramp[1], dir: o.ramp[2] < 0 ? -1 : 1 } : null,
      cones: o.cones && o.cones.length ? o.cones.map(([x, y, down]) => ({ x, y, down: !!down })) : null, toys: Object.fromEntries((o.toys || []).map(([n, x, y, h, vx, vy, up, st, by]) => [n, { x, y, h, vx, vy, up, st, by }])), tint: o.tint, flies: !!o.fly, fly: o.fly ? { x: o.fly[0], y: o.fly[1], h: o.fly[2], low: !!o.fly[3] } : null, leaves: (o.leaves || []).map(([id, x, y, h]) => ({ id, x, y, h })), box: { l: l + m, r: max(l + m + 1, r - m), t: t + 100 * scale, b: max(t + 100 * scale + 1, b - 16 * scale) } }; w.shelf = !!o.shelf; if (w.shelf) { w.top = t; Shelf.edges(w.box, scale); w.lane = { l: w.box.l, r: w.box.r, t: w.box.t, b: w.box.b }; if (hand !== 1) Object.assign(w, Shelf.pointer(w)); } // on the Dock: see shelf.js
    for (const n of THINGS) if (w[n] && !inside(w[n], w.box, 120 * scale)) w[n] = null; // on another screen
    if (w.cones && !w.cones.every((c) => inside(c, w.box, 60 * scale))) w.cones = null; for (const n in w.toys) if (!inside(w.toys[n], { l, t, r, b }, 40)) delete w.toys[n];
    if (w.ball && !inside(w.ball, { l, t, r, b }, 30)) w.ball = null;
    if (w.fly && !inside(w.fly, w.box, 90 * scale)) w.fly = null; w.leaves = w.leaves.filter((q) => inside(q, w.box, 20 * scale));
    lens.covers = o.covers && o.covers.length ? () => (S.mode === 'hand' ? [] : o.covers.filter((q) => q[3] > (S.front || S.G.y) && abs(q[1] - S.A.x) < 240 + 260 * scale && abs(q[2] - S.A.y) < 240 + 260 * scale).map(([n, x, y, , ...rest]) => [n, x - S.A.x, y - S.A.y, ...rest])) : null;
    w.blocks = blocks(w); S.me = o.id || 0; S.temper = o.temper || ''; hear(o.others, dt, w);
    if (!S.on) { S.on = true; lens.on = true; setRoom(0); S.energy = 0.8 * nature().top; S.cross = S.puff = 0; S.hunger = 0.3 + 0.4 * dice(); S.thirst = 0.3 + 0.4 * dice(); S.fly = null; S.wink = null; S.M = { tail: 0, ears: 0, blink: 0 }; S.past = []; S.places = {}; S.since = S.clock; Wits.reset(); S.news = []; S.keen = 1; S.dull = null; S.tired = false; Object.assign(S.mouse, { x, y, v: 0, eyed: 0 }); S.heard = {}; S.shy = {}; S.sprung = {}; S.wild = {}; S.wary = S.up = S.flyAt = S.leafAt = S.wildAt = S.coneAt = S.rampAt = S.heapAt = S.round = S.stay = S.aside = 0; S.into = null; S.toyAt = {}; S.toyWas = {}; S.goes = S.fill = 0; S.voice = null; S.carry = null; S.digAt = S.clock + between(20, 60); S.H = { x, y }; appear(S.me ? spot(w, 0, 1e9) : { x: clamp(x, w.box.l, w.box.r), y: clamp(y + 120 * scale, w.box.t, w.box.b) }, w); }
    if (hand === 1 && S.mode !== 'hand') pickUp(w); else if (hand !== 1 && S.mode === 'hand') letGo(w, now);
    if (hand === 2) pat();
    if (S.fly && !(S.mode === 'foot' && S.task && S.task.name === 'flutter')) { const F = S.fly; F.y -= 110 * scale * dt; F.flap = 0.5 + 0.5 * sin(S.clock * 33); if ((F.alpha -= dt * 2.4) <= 0) S.fly = null; } flying(w); // left alone it flies away
    let state = S.mode; if (S.mode !== 'foot') { lens.mark = lens.over = lens.clip = lens.rustle = lens.under = lens.prop = S.jaws = null; S.front = null; } else if (w.shelf && !S.front && !(S.task && S.task.led)) S.front = max(S.G.y, w.box.t + 4 * scale); // on the ledge one is in front of the things, whichever way one looks
    if (S.mode === 'hand') inHand(dt, w, now); else if (S.mode === 'air') inAir(dt, w); else if (S.mode === 'tumble') tumbling(dt, w); else if (S.mode === 'land') landing(dt, w); else state = afoot(dt, w, action) || S.mode; S.is = state; More.carrying(dt, w);
    const held = S.mode === 'hand', sk = shown.sk, body = ['pelvis', 'chest', 'head'].flatMap((k) => { const p = Rig.project(sk[k]); return [shown.dx + p.x * scale, shown.dy + p.y * scale]; });
    const calm = S.mode === 'foot' && S.task && !lens.drawn && S.pace < 1 && !S.fly && S.cry === null ? 2 : 1, // nothing to be seen of it: look again a little later
      lazy = S.mode === 'foot' && S.task && S.fadeT > S.fade && hypot(S.o.x, S.o.y) < 0.5 && !S.love && !S.fly && S.cry === null ? max(calm, S.task.rest || 1) : calm,
      // in a browser each of them costs 4 to 12 ms to draw: in company they take turns, and only who runs or hangs in the hand gets every frame, the costly ones not even then (toll: ms)
      n = (o.others || []).length, turns = !n || S.mode !== 'foot' || brisk() ? lazy : lazy > 1 ? lazy + 1 : S.pace > 170 && n < 3 && S.toll < 6 ? 1 : 2, K = S.push || { x: 0, y: 0 };
    if (lens.drawn) S.toll += (min(60, performance.now() - now) - S.toll) * 0.04;
    mutter(dt, held);
    return [state, held ? S.o.x : S.A.x, held ? S.o.y : S.A.y, g._catTrailX || 0, g._catTrailY || 0, g._catPawX || 0, g._catPawY || 0, held ? 1 : 0, turns, S.say, ...body, sk.drowned ? 0 : 27 * scale, S.front || S.G.y, K.x, K.y, card(), ...(S.swat || [0, 0, 0, 0])];
  }
  function end() {
    forget(); Object.assign(S, { on: false, mode: 'foot', act: null, from: null, does: '', cry: null, mark: null, love: 0, astray: false, front: null, fly: null }); Object.assign(lens, { on: false, x: 0, y: 0, pose: null, clip: null, over: null, mark: null, fly: null, held: null, rustle: null, under: null, prop: null, covers: null, puff: 0 }); S.carry = S.jaws = null; S.haunted = {}; S.ears = {}; S.loudTill = S.preyAt = S.flauntAt = S.guardAt = 0;
    TUNE.faceAfter = WAY.face; TUNE.sitAfter = WAY.sit; TUNE.soft.lenMin = WAY.len;
  }

  g.CatRoam = { step, end, POSES, TEMPERS, MENU: Object.keys(MENU), haunts: Haunts, wits: Wits, play: Play, pairs: Pairs, state: S, set dice(f) { dice = f; } };
})(typeof globalThis !== 'undefined' ? globalThis : window);
