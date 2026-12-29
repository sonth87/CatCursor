'use strict';
/* CatRoam: the animal goes its own way instead of after the pointer. It strolls, runs about, sits, washes, naps; it can be picked
 * up by the scruff, swung about and thrown, and lands on its feet. If it minds the pointer (near), it goes after it as long as it can
 * keep it in sight. It chases a ball of yarn, sleeps in its house and sharpens its claws on the post: see home.js.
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
  const CP = g.CatPose, Rig = g.CatRig, Lib = g.CatClips, SE = sin(Rig.ELEVATION), CE = cos(Rig.ELEVATION), wrap = CP.wrap, TUNE = g.CatController.TUNE, Home = g.CatHome;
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
    p.head.y -= 3.5 * on; p.eyes.open = 1 - 0.95 * on; p.eyes.happy = 0; return p;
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
  const POSES = { dangle, plunge, crouch, wash, gaze, stalk, scratch, perk, seek, nuzzle };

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
    //                                                                 keen: on the ball. mine: it is me who made it roll. news: the things and friends that are new here.
    // pal: whom it plays with, what and which round; heard: whose invitations it has answered; seen: how the others move; asked: how often it has invited; shy: whom it leaves alone until when
  };
  let dice = random;
  const between = (a, b) => a + (b - a) * dice();
  const fadeFrom = (dur) => { S.from = shown ? shown.pose : null; S.fade = dur; S.fadeT = 0; };
  const act = (f) => { if (S.act === f) return; fadeFrom(0.2); S.act = f; S.actT = 0; };
  const rootAt = () => ({ x: S.A.x + (shown ? shown.dx : 0), y: S.A.y + (shown ? shown.dy : 0) }); // where it was last drawn

  // ================================================================ what it feels like doing
  const later = (...tasks) => { S.plan.push(...tasks.flat()); };
  const inside = (p, b, m = 0) => p.x >= b.l - m && p.x <= b.r + m && p.y >= b.t - m && p.y <= b.b + m;
  // ---- things that stand about: nobody walks through them
  const blocks = (w) => ['house', 'post'].filter((n) => w[n]).map((n) => { const [side, back, front] = Home.KINDS[n].floor, u = w.scale, p = w[n]; return { l: p.x - (side + 32) * u, r: p.x + (side + 32) * u, t: p.y - (back * SE + 8) * u, b: p.y + (front * SE + 12) * u }; });
  const cuts = (a, b, R) => { // does the way from a to b lead through it?
    let t0 = 0, t1 = 1; for (const [p, d, lo, hi] of [[a.x, b.x - a.x, R.l, R.r], [a.y, b.y - a.y, R.t, R.b]]) { if (abs(d) < 1e-6) { if (p <= lo || p >= hi) return false; continue; } let u = (lo - p) / d, v = (hi - p) / d; if (u > v) [u, v] = [v, u]; t0 = max(t0, u); t1 = min(t1, v); } return t0 < t1;
  };
  function round(from, to, w) { // the next corner on the way to `to`, or `to` itself
    const all = [...w.blocks, ...w.folk].filter((q) => !inside(from, q) && !(S.pal && q.of === S.pal.id)); let R = all.find((q) => cuts(from, to, q)); if (!R || inside(to, R)) return to;
    for (let i = 0; i < all.length; i++) { // things that touch are gone round as one
      const q = all[i], U = { l: min(R.l, q.l), r: max(R.r, q.r), t: min(R.t, q.t), b: max(R.b, q.b) }; if (q.l < R.r && q.r > R.l && q.t < R.b && q.b > R.t && (U.l < R.l || U.r > R.r || U.t < R.t || U.b > R.b) && !inside(from, U) && !inside(to, U)) { R = U; i = -1; }
    }
    let best = null, bd = 1e9; const m = 7 * w.scale;
    for (const c of [{ x: R.l - m, y: R.t - m }, { x: R.r + m, y: R.t - m }, { x: R.l - m, y: R.b + m }, { x: R.r + m, y: R.b + m }]) { const d = hypot(c.x - from.x, c.y - from.y), e = d + hypot(to.x - c.x, to.y - c.y) + (cuts(c, to, R) ? 160 : 0); if (d > 3 && inside(c, w.box) && !cuts(from, c, R) && e < bd) { bd = e; best = c; } }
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

  /* A task: begin() once, then step(dt, w, t) until it says true. Speeds in cat units a second.
     rest: how lazily it may be drawn (1 every frame, 3 every third). firm: it does not look up from it */
  const go = (to, speed) => ({ name: speed > 200 ? 'run' : 'walk', cost: speed > 200 ? 0.03 : 0.005,
    begin(w) { act(null); this.to = typeof to === 'function' ? to(w) : to; this.best = 1e9; this.stuck = 0; },
    step(dt, w) {
      const T = round(S.H, this.to, w), rest = hypot(this.to.x - T.x, (this.to.y - T.y) / SLANT), dx = T.x - S.H.x, dy = (T.y - S.H.y) / SLANT, d = hypot(dx, dy), near = 12 * w.scale + S.pace * 0.02;
      this.stuck = d + rest < this.best - 1 ? 0 : this.stuck + dt; this.best = min(this.best, d + rest);
      if (!rest && d < near || this.stuck > 1.5) { S.pace = 0; return true; }
      // it curves into its way rather than turning on the spot, and slows down for sharp bends and at the end
      if (S.pace < 8) S.way = atan2(dy, dx);
      const e = wrap(atan2(dy, dx) - S.way), rate = rest ? 7 : speed > 200 ? 4.2 : 2.4; S.way += clamp(e, -rate * dt, rate * dt) + (d > 90 && !rest ? 0.25 * sin(S.clock * 0.9) * dt : 0);
      const want = min(speed, 30 + (d + rest) * (speed > 200 ? 3.4 : 2.2) / w.scale) * max(0.25, cos(clamp(e, -1.4, 1.4)));
      S.pace += clamp(want - S.pace, -900 * dt, (speed > 200 ? 700 : 170) * dt);
      const step = min(S.pace * w.scale * dt, d); S.H.x += cos(S.way) * step; S.H.y += sin(S.way) * SLANT * step; return false;
    } });
  const pause = (sec) => ({ name: 'pause', begin() {}, step: (dt, w, t) => t > sec });
  const hold = (name, make, sec) => ({ name, rest: 2, begin() { act(make); }, step: (dt, w, t) => t > sec, end() { act(null); } });
  const once = (name, sec) => ({ name, begin() { act(null); S.does = name; }, step: (dt, w, t) => t > sec }); // one of the engine's own
  // it sits, washes and stretches the way it happens to face
  const sit = (sec) => { if (kind()) return Object.assign(once('sit', min(sec, 6)), { name: 'sit' }); const seed = floor(dice() * 999); return hold('sit', (t) => gaze(t, seed), sec); };
  const clean = (sec) => hold('wash', wash, sec);
  const reach = () => hold('stretch', (t) => Lib.clips.stretch.pose(frac(t / 2.8)), 2.3);
  const nap = (sec) => ({ name: 'nap', cost: -0.014, begin() { act(null); lens.nap = true; lens.awake = false; }, rest: 1,
    step(dt, w, t) { this.rest = t > 6 ? 3 : 1; return t > sec || S.energy >= 1; },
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
  const SIGHT = (w) => 190 + 110 * w.scale, LOST = (w) => SIGHT(w) * 1.4;  // px: it notices what moves within, and loses what gets farther away
  const turnTo = (p) => clamp(wrap(atan2(p.x - S.G.x, (p.y - S.G.y) / SE) - S.yaw), -1.1, 1.1);
  const onFloor = (p, w) => ({ x: clamp(p.x, w.box.l, w.box.r), y: clamp(p.y, w.box.t, w.box.b) });
  const signal = (s, sec) => { S.mark = { s, t: 0, sec }; };
  // it has seen something: a look at it first
  const notice = (what) => (kind() ? pause(0.22) : { name: 'notice', firm: true, begin(w) { const to = turnTo(what(w) || w); act((t) => perk(t, to)); }, step: (dt, w, t) => t > 0.3, end() { act(null); } });
  // the lure goes after a thing that moves, no faster than its legs
  function hunt(dt, w, p, top) {
    const dx = p.x - S.H.x, dy = p.y - S.H.y, d = hypot(dx, dy), far = hypot(dx, dy / 0.7) || 1, want = min(top, far / w.scale / 0.07); S.pace += clamp(want - S.pace, -5000 * dt, 1500 * dt);
    const q = min(1, S.pace * w.scale * dt / far); S.H.x += dx * q; S.H.y += dy * q; if (d > 4) S.way = atan2(dy / SLANT, dx); return d * (1 - q);
  }
  const legs = () => 380 + 170 * S.energy; // how fast it can run, tired or fresh
  // several after the same thing: side by side, each with a place of its own in the row, not all of them on one spot
  function abreast(w, P, T) {
    const all = w.others.filter((o) => o.m === 'foot' && o.d === T.name), k = all.filter((o) => o.i < S.me).length, n = all.length + 1; if (n < 2) return P;
    const dx = P.x - (S.G.x + all.reduce((a, o) => a + o.x, 0)) / n, dy = (P.y - (S.G.y + all.reduce((a, o) => a + o.y, 0)) / n) / SE, d = hypot(dx, dy); if (d > 34 * w.scale || !T.row) T.row = { x: -dy / (d || 1), y: dx / (d || 1) };
    const far = [0, 1, -1, 2, -2, 3][k] * 50 * w.scale; return onFloor({ x: P.x + T.row.x * far, y: P.y + T.row.y * far * SE }, w);
  }
  const chase = () => ({ name: 'chase', firm: true,
    begin(w) { act(null); this.quiet = 0; this.next = between(0.9, 1.6); this.bore = between(4, 7); S.pace = max(S.pace, 60); },
    step(dt, w) {
      const P = onFloor(w, w), d = hypot(P.x - S.H.x, P.y - S.H.y); this.cost = S.pace > 200 ? 0.012 : 0.002;
      if (d > LOST(w)) { // out of sight: to where it was last seen, and a look round there
        const k = min(1, SIGHT(w) * 0.75 / d); signal('?', 1.7); later(go({ x: S.H.x + (P.x - S.H.x) * k, y: S.H.y + (P.y - S.H.y) * k }, 250), kind() ? pause(1.3) : hold('seek', seek, 2.9)); return true;
      }
      if (S.energy < 0.1) { S.tired = true; later(sit(between(6, 9))); return true; }
      const off = hunt(dt, w, abreast(w, P, this), legs()); this.quiet = off < 14 * w.scale && S.mouse.v < 30 ? this.quiet + dt : 0;
      if (w.hit && off < 60 * w.scale) { S.hit = w.hit; S.say = 'tap'; }
      else if (this.quiet > this.next) { S.hit = 1 + floor(dice() * 2.6); this.next = this.quiet + between(1.1, 2.4); } // is it alive?
      if (!this.quiet) this.next = between(0.9, 1.6);
      if (this.quiet > this.bore) { S.dull = { x: w.x, y: w.y }; later(pause(0.3), dice() < 0.5 ? sit(between(3, 7)) : kind() ? pause(1) : clean(between(4, 7))); return true; }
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
    if (!w.near) return;
    // the pointer: seen for a moment, and moving
    const d = hypot(w.x - S.G.x, w.y - S.G.y), stirs = M.v > 45 && d < (asleep ? 100 * w.scale : SIGHT(w)); M.eyed = T && T.firm ? 0 : clamp(M.eyed + (stirs ? dt : -dt * 0.7), 0, 0.5);
    if (stirs && M.eyed > (asleep ? 0.3 : 0.12) && !S.tired && !S.dull && !(T && T.firm) && S.plan.every((q) => q.name !== 'chase')) { M.eyed = 0; if (!T || !T.led) signal('!', 0.7); up(notice((q) => q), chase()); }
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
  const uses = () => { const n = [S.task, ...S.plan].map((q) => q && q.name).filter((q) => q && q !== 'walk' && q !== 'run').slice(0, 1); // now, or where it is walking to
    return n.includes('den') ? 'house' : n.includes('scratch') ? 'post' : ''; };
  const taken = (w, what) => w.others.filter((o) => o.u === what);
  const roomy = (w) => w.house && !taken(w, 'house').length && limp(kind()) && inside(w.house, w.box, 40 * w.scale);
  // in at the door, round once, down on the cushion; out again when it has slept enough. All of it goes along if the house is moved
  const den = (sec) => ({ name: 'den', led: true, cost: 0,
    begin() { this.k = 'in'; this.t = 0; this.shut = 0; }, end() { lens.clip = null; lens.over = null; },
    to(k, dur) { this.k = k; this.t = 0; if (dur) fadeFrom(dur); },
    leave(quick) { this.quick = quick; if (this.k === 'in' && !this.shut) this.gone = true; else if (this.k !== 'out' && this.k !== 'up') this.asleep || this.k === 'down' ? this.to('up', 0.25) : this.to('out'); },
    pose(dt, w) {
      const P = w.house, u = w.scale, K = Home.KINDS.house; if (!P || this.gone || this.k === 'in' && !this.shut && taken(w, 'house').some((o) => o.z || o.i < S.me)) return null; this.t += dt; this.asleep = this.k === 'sleep'; this.cost = this.asleep ? -0.016 : 0;
      if (this.at) { S.G.x += P.x - this.at.x; S.G.y += P.y - this.at.y; } this.at = { x: P.x, y: P.y };
      const bed = { x: P.x, y: P.y + K.bed.z * SE * u }, gate = { x: P.x, y: P.y + 42 * SE * u }; let p = null, y = 0;
      if (this.k === 'in') { if (!this.gate) this.gate = amble(dt, w, gate, PI, 78); else if (amble(dt, w, bed, PI, 62)) this.to('turn'); p = gait(); }
      else if (this.k === 'turn') { if (amble(dt, w, bed, kind() ? -0.36 : -0.62, 40)) this.to(sec ? 'down' : 'look', 0.2); p = gait(); }
      else if (this.k === 'look') { p = standing(kind(), S.clock); if (this.t > 3.5) this.to('out'); }
      else if (this.k === 'down') { const C = clipFor(activeStyle, 'lieDown'); p = clip('lieDown', this.t); if (this.t >= C.duration) this.to('sleep', kind() ? 0.4 : 0.05); }
      else if (this.k === 'sleep') { p = clip('sleep', this.t); if (this.t > sec || S.energy >= 1) this.to('up', 0.25); }
      else if (this.k === 'up') { const fast = this.quick ? 1.8 : 1, long = kind() ? 0.5 : 2.8 / fast; p = kind() ? standing(kind(), S.clock) : clip('wake', this.t * fast); if (this.t >= long) { S.legs = 0; this.to('out', 0.1); } }
      else { if (amble(dt, w, { x: P.x, y: P.y + 74 * SE * u }, 0, 74)) return null; p = gait(); }
      this.rest = this.asleep && this.t > 4 ? 3 : 1;
      // once it is past the doorstep only what the doorway leaves open is seen of it
      const deep = (P.y - S.G.y) / (SE * u); this.shut = clamp(this.shut + (deep > (this.k === 'out' ? 4 : 16) ? dt : -dt) / 0.22, 0, 1); y = K.bed.y * ss(0, 30, deep); p.root.y += y;
      const open = mix(2.6, 1, ss(0, 1, this.shut)); lens.clip = this.shut > 0 ? (c) => Home.door(c, 240 + P.x - S.A.x, 240 + P.y - S.A.y, u * open) : null; S.front = this.shut > 0 || deep > 0 ? P.y + 1 : null;
      if (this.shut > 0.5 && p.fx && p.fx.zzz) { lens.over = { zzz: p.fx.zzz, phase: p.fx.phase }; p.fx = Object.assign({}, p.fx, { zzz: 0 }); } else lens.over = null;
      return p;
    } });
  const visit = (sec) => [go((w) => (w.house ? { x: w.house.x, y: min(w.box.b, w.house.y + 62 * SE * w.scale) } : S.H), 72), den(sec)];
  // up to the post, claws out; two of them, one on each side
  const sideOf = (w, from) => { const o = taken(w, 'post')[0]; return o && o.s ? -o.s : from.x < w.post.x ? -1 : 1; };
  const claw = (sec) => ({ name: 'scratch', led: true, cost: 0.004, begin(w) { this.t = 0; this.side = S.side; this.gone = !w.post || (S.H.x - w.post.x) * S.side < 0 || taken(w, 'post').some((o) => o.s === S.side && (o.d === 'scratch' || o.i < S.me)); }, leave() { this.gone = true; },
    pose(dt, w) {
      const P = w.post, u = w.scale; if (!P || this.gone || this.t > sec) return null; if (this.at) { S.G.x += P.x - this.at.x; S.G.y += P.y - this.at.y; } this.at = { x: P.x, y: P.y };
      const x = P.x + this.side * Home.KINDS.post.reach * u, y = P.y + 3 * u; if (!this.there) { if (amble(dt, w, { x, y }, -this.side * 1.3, 66)) { this.there = true; fadeFrom(0.24); } return gait(); }
      this.t += dt; return scratch(this.t);
    } });
  const sharpen = (sec) => [go((w) => (w.post ? { x: w.post.x + (S.side = sideOf(w, S.H)) * 62 * w.scale, y: min(w.box.b, w.post.y + 6 * w.scale) } : S.H), 78), claw(sec), pause(0.3)];
  const clawed = (w) => !kind() && w.post && taken(w, 'post').length < 2 && inside(w.post, w.box, 40 * w.scale);

  // ---------------------------------------------------------------- company
  // how far it is from p to q on the floor, in cat units
  const span = (p, q, w) => hypot(p.x - q.x, (p.y - q.y) / SE) / w.scale;
  const mate = (w) => (S.pal ? w.others.find((o) => o.i === S.pal.id) : null);
  const OFF = { nap: 1, wake: 1, den: 1, scratch: 1, ball: 1, chase: 1, notice: 1 };                     // it has other things to do
  const free = (o) => o.m === 'foot' && o.p < 0 && !OFF[o.d] && !o.u && !((S.shy[o.i] || 0) > S.clock);
  const wheeled = (o) => isVehicle(o.k === 'cat' ? null : o.k), supple = (sp) => !sp || limp(sp), swivels = (sp) => !sp || !{ vehicle: 1, serpent: 1 }[(Kit.SPECIES[sp] || {}).kind];
  // whom would it like best? Somebody near, and old habits die hard
  function choose(w, game) {
    const sp = kind(), dog = sp && (Kit.SPECIES[sp] || {}).kind === 'dog';
    const all = w.others.filter((o) => free(o) && !(game === 'spar' && !(supple(o.k === 'cat' ? null : o.k)))), like = (o) => { const kin = o.k === 'cat' || o.k === 'sphynx' ? 'cat' : (Kit.SPECIES[o.k] || {}).kind, prey = !sp && (o.k === 'mouse' || kin === 'bird') || dog && (kin === 'cat' || kin === 'vehicle'); return (game === 'tag' && prey ? 3 : 1) / (0.4 + span(o, S.G, w) / 500); };
    let r = dice() * all.reduce((a, o) => a + like(o), 0); for (const o of all) { r -= like(o); if (r <= 0) return o; } return all[0] || null;
  }
  // it turns to p where it stands: the lure goes round it in a circle
  function turn(dt, w, p, it) {
    if (!it.at) it.at = { x: S.G.x, y: S.G.y }; const c = it.at, a = atan2(S.H.x - c.x, (S.H.y - c.y) / SE), e = wrap(atan2(p.x - c.x, (p.y - c.y) / SE) - a), b = a + clamp(e, -3.6 * dt, 3.6 * dt); S.pace = 0;
    if (swivels(kind()) && abs(e) > 0.12) { S.H.x = c.x + sin(b) * S.reach * w.scale; S.H.y = c.y + cos(b) * S.reach * w.scale * SE; } return abs(e) < 0.2;
  }
  // it looks at something, and only the head turns
  const watch = (get, sec) => ({ name: 'watch', rest: 1, begin() { this.a = 0; if (!kind()) act((t) => { const p = perk(t, this.a); p.head.pitch -= this.up || 0; return p; }); },
    step(dt, w, t) { const o = get(w); if (!o) return true; this.a += (turnTo(o) - this.a) * ease(dt, 0.12); this.up = o.m === 'hand' ? 0.16 : 0; return t > sec; }, end() { act(null); } });
  // away from p, as far as the floor goes
  const away = (p, far, speed) => go((w) => { const dx = S.G.x - p.x, dy = (S.G.y - p.y) / SE, d = hypot(dx, dy) || 1, at = (k, x, y) => onFloor({ x: S.G.x + x * k * far * w.scale, y: S.G.y + y * k * far * w.scale * SE }, w), a = at(1, dx / d, dy / d); return span(a, S.G, w) > far * 0.5 ? a : at(1, -dy / d, dx / d); }, speed);

  /* Two of them at one thing. The host has invited, the guest has come along; each sees of the other only its card. Both count the rounds, and
     the higher number holds. When one has had enough the other sees that it is no longer meant, and ends as well. */
  const meet = (game, id, host) => ({ name: game, cost: 0.003,
    begin() { act(null); S.pal = { id, game, host, n: 0 }; if (host) S.asked++; this.k = 'come'; this.s = 0; this.yes = !host; this.last = between(4, 8); this.rounds = 2 + floor(dice() * 4); this.stun = 0; },
    end() { S.pal = null; act(null); },
    to(k) { this.k = k; this.s = 0; this.at = null; },
    part(w, o) { // and what comes after
      if (!this.yes) S.shy[id] = S.clock + between(12, 25);
      if (game === 'tag') later(pause(0.4), S.energy < 0.3 || dice() < 0.6 ? sit(between(3, 7)) : clean2(between(3, 6)));
      else if (this.yes && host && this.k === 'do' && o && free({ ...o, p: -1 }) && !wheeled(o) && S.energy > 0.4 && dice() < (game === 'greet' ? 0.45 : 0.5)) later(pause(0.2), meet('tag', id, true));
      else later(pause(0.4)); return true;
    },
    step(dt, w, t) {
      const o = mate(w), P = S.pal; this.s += dt; if (!o || o.m !== 'foot') return this.part(w, null);
      const mine = o.p === S.me && o.g === game; if (mine) this.yes = this.sure = true; else if (this.sure || !host) { if (this.sure || t > 0.5) return this.part(w, o); }
      if (!this.yes && t > 1.2) return this.part(w, o); // it has other things on its mind
      if (mine && o.n > P.n) { P.n = o.n; this.stun = 0.55; act(null); }
      const d = span(o, S.G, w);
      if (game === 'tag') return this.tag(dt, w, t, o, d);
      // side by side as one sees them, or the one would hide the other
      const near = (game === 'spar' ? 60 : 66) + (wheeled(o) || isVehicle(kind()) ? 30 : 0), side = this.side || (this.side = S.G.x < o.x ? -1 : 1), off = S.reach * w.scale, beside = abs(S.G.y - o.y) < 9 * w.scale && abs(S.G.x - o.x) > 0.7 * near * w.scale;
      const face = () => { const l = hypot(S.G.x - o.x, (S.G.y - o.y) / SE) || 1, k = near * w.scale - off; return onFloor({ x: o.x + (S.G.x - o.x) / l * k, y: o.y + (S.G.y - o.y) / l * k }, w); };
      // first round to the other, then to the right distance: led straight across its own feet it would back off instead
      const look = (v) => { const e = abs(turnTo(o)); if (e > (this.at ? 0.25 : 0.7)) { if (turn(dt, w, o, this)) this.at = null; /* it has shifted meanwhile: measure anew */ } else { this.at = null; hunt(dt, w, face(), v); } };
      if (this.k === 'come') { // the host walks up to the guest, who turns to it
        if (host) {
          if (!this.lane && beside) this.lane = true; const to = this.lane ? { x: o.x + side * (near * w.scale - off), y: o.y + 2 } : { x: o.x + side * (near + 34) * w.scale, y: o.y + 2 }, q = onFloor(to, w); if (abs(q.x - to.x) > 20 * w.scale && !this.flip) { this.flip = true; this.side = -side; this.lane = false; }
          const left = hunt(dt, w, q, game === 'spar' ? 170 : 96); if (!this.lane && left < 8 * w.scale) this.lane = true; if (this.lane && this.yes && left < 9 * w.scale && S.reached && d < near + 26) this.to('do');
        } else { if (d < 230) turn(dt, w, o, this); if (d < near + 14 && beside) this.to('do'); }
        if (t > 14) return this.part(w, o); return false;
      }
      if (game === 'greet') {
        if (swivels(kind())) look(110); if (this.s > 0.5 && !S.act && !this.met) { this.met = this.s; if (!kind()) act(nuzzle); S.love = 2.2; if (host && dice() < 0.35) S.say = 'purr'; }
        return this.s > (host ? 2.7 : 3.4) ? this.part(w, o) : false;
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
        hunt(dt, w, onFloor({ x: o.x + o.vx * 0.12, y: o.y + o.vy * 0.12 }, w), legs()); this.run = null;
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
  const besides = (w) => w.others.filter((o) => o.m === 'foot' && o.d === 'nap').map((o) => { const s = S.G.x < o.x ? -1 : 1; return [s, -s].map((side) => ({ o, side, x: o.x + side * 68 * w.scale, y: o.y + 3 })).find((q) => inside({ x: q.x + q.side * 45 * w.scale, y: q.y }, w.box) && !w.others.some((f) => f !== o && span(f, q, w) < 50) && !w.blocks.some((b) => inside(q, b))); }).filter(Boolean)[0];
  const snuggle = (q, sec) => [go((w) => onFloor({ x: q.x + q.side * 40 * w.scale, y: q.y }, w), 84), go((w) => ({ x: q.x - q.side * S.reach * w.scale, y: q.y }), 60), nap(sec), wake()];

  // what the others know of it
  const card = () => JSON.stringify({ i: S.me, x: round1(S.G.x), y: round1(S.G.y), a: round1(S.yaw, 100), k: kind() || 'cat', m: S.mode, d: S.task ? S.task.name : '', u: S.mode === 'foot' ? uses() : '', s: S.side, z: lens.clip ? 1 : 0, p: S.pal ? S.pal.id : -1, g: S.pal ? S.pal.game : '', n: S.pal ? S.pal.n : 0, q: S.asked });
  const round1 = (v, k = 10) => Math.round(v * k) / k;
  function hear(cards, dt, w) { // the cards of the others, and how fast each of them moves
    const box = { l: w.box.l - 90, r: w.box.r + 90, t: w.box.t - 160, b: w.box.b + 60 };
    w.others = (cards || []).filter((o) => o && inside(o, box)); const now = {};
    for (const o of w.others) { const q = S.seen[o.i] || { x: o.x, y: o.y, vx: 0, vy: 0, since: S.clock }, k = ease(dt, 0.12), far = hypot(o.x - q.x, o.y - q.y) > 200; o.vx = far ? 0 : q.vx + ((o.x - q.x) / dt - q.vx) * k; o.vy = far ? 0 : q.vy + ((o.y - q.y) / dt - q.vy) * k; o.new = q.new; now[o.i] = { x: o.x, y: o.y, vx: o.vx, vy: o.vy, since: q.since, new: q.new === undefined ? S.clock - S.since > 2.5 : q.new }; }
    S.seen = now; const u = w.scale; // who stands or lies is walked round
    w.folk = w.others.filter((o) => o.m === 'foot' && !o.z && hypot(o.vx, o.vy) < 14).map((o) => ({ of: o.i, l: o.x - 54 * u, r: o.x + 54 * u, t: o.y - 54 * SE * u, b: o.y + 54 * SE * u }));
  }
  // what the others do to it
  function mingle(dt, w) {
    const T = S.task, led = T && T.led, asleep = T && (T.name === 'nap' || T.name === 'wake' || T.asleep), busy = T && (T.firm || led) || S.plan.some((q) => q.led || q.firm); if (!w.others.some((o) => span(o, S.G, w) < 47)) S.close = 0;
    for (const o of w.others) {
      const d = span(o, S.G, w), v = hypot(o.vx, o.vy / SE); if (o.new && o.m === 'foot') { S.seen[o.i].new = false; S.news.push('friend' + o.i); }
      // an invitation: answered once
      if (o.p === S.me && o.g !== 'trail' && S.heard[o.i] !== o.q && !S.pal && o.m === 'foot') { S.heard[o.i] = o.q; if (!busy && !asleep && !S.tired && S.energy > (o.g === 'greet' ? 0.12 : 0.28) && dice() < (o.g === 'greet' ? 0.95 : 0.8)) { forget(); later(meet(o.g, o.i, false)); return; } }
      if (led || asleep || S.clock < S.wary) continue;
      // somebody drops out of the sky beside it, or a car comes along
      const drop = (o.m === 'land' || o.m === 'tumble') && d < 62, dx = S.G.x - o.x, dy = (S.G.y - o.y) / SE, tt = v > 60 * w.scale ? (dx * o.vx + dy * o.vy / SE) / (v * v) : -1, car = wheeled(o) && !isVehicle(kind()) && !(S.pal && S.pal.id === o.i) && tt > 0 && tt < 0.75 && hypot(dx - o.vx * tt, dy - o.vy / SE * tt) < 58 * w.scale;
      if (drop || car) { const from = car ? { x: o.x + o.vx * tt, y: o.y + o.vy * tt } : o; S.wary = S.clock + 1.4; forget(); act(null); later(away(from, 105, 340), pause(0.3), watch((q) => q.others.find((f) => f.i === o.i), 1.2)); return; }
      if (o.m === 'hand' && !busy && !S.pal && d < 420 && !kind() && T && ['sit', 'pause', 'wash', 'walk'].includes(T.name) && dice() < dt * 1.6) { S.wary = S.clock + 3; forget(); act(null); later(watch((q) => q.others.find((f) => f.i === o.i && f.m !== 'foot'), 6)); return; }
      // too close: whoever is on its feet gives way, and of two that sit the one that came later gets up
      const close = 47 - d; if (close <= 0 || o.m !== 'foot' || o.z) { continue; }
      if (S.act || T && T.name === 'sit') { if (v < 14 && S.me > o.i && (S.close = (S.close || 0) + dt) > 0.9 && !S.pal) { S.close = 0; forget(); act(null); later(away(o, 100, 90)); return; } }
      else { const l = hypot(dx, dy) || 1, k = close * w.scale * 5 * dt; const p = onFloor({ x: S.H.x + (l > 1 ? dx / l : 1) * k, y: S.H.y + (l > 1 ? dy / l : 0) * k * SE }, w); S.H.x = p.x; S.H.y = p.y; }
    }
  }

  const MENU = {
    stroll: () => { const n = dice() < 0.4 ? 2 : 1; for (let i = 0; i < n; i++) later(go((w) => spot(w, 140, 620), between(62, 96)), pause(between(0.3, 0.9))); },
    trot: () => later(go((w) => spot(w, 320, 1100), between(125, 160)), pause(0.5)),
    sit: () => later(sit(between(5, 13))),
    wash: () => later(clean(between(5, 14)), pause(0.4)),
    stretch: () => later(reach(), pause(0.3)),
    hunt: () => later(hold('stalk', stalk, between(1.3, 2.4)), go(ahead(between(80, 150)), 430), strike(), sit(between(2, 4))),
    zoom: () => { for (let i = 0, n = 2 + floor(dice() * 3); i < n; i++) later(go((w) => spot(w, 380, 1400), between(330, 470))); later(pause(0.5), sit(between(3, 6))); },
    play: () => later(play(between(7, 15)), pause(0.3)),
    ball: () => later(notice(ballAt), game()),
    scratch: () => later(sharpen(between(3.5, 7))),
    talk: () => later(kind() ? once('meow', 1.4) : { name: 'meow', begin() { act(null); S.cry = 0; S.say = 'meow'; }, step: (dt, w, t) => t > 1.3 }),
    roll: () => later(once('roll', 2.6)),
    greet: (w) => { const o = choose(w, 'greet'); later(o ? meet('greet', o.i, true) : pause(0.5)); },
    tag: (w) => { const o = choose(w, 'tag'); later(o ? meet('tag', o.i, true) : pause(0.5)); },
    spar: (w) => { const o = choose(w, 'spar'); later(o ? meet('spar', o.i, true) : pause(0.5)); },
    trail: (w) => { const o = choose(w, 'trail'); later(o ? trail(o.i, between(9, 20)) : pause(0.5)); },
    nap: (w) => { const q = supple(kind()) && besides(w); later(q && dice() < 0.65 ? snuggle(q, between(45, 110)) : roomy(w) && dice() < 0.9 ? visit(between(45, 110)) : [nap(between(45, 110)), wake()]); if (kind()) return; later(reach()); if (clawed(w) && dice() < 0.5) later(sharpen(between(3, 5))); },
  };
  function decide(w) {
    const E = S.energy, sp = kind(), wheels = isVehicle(sp), cat = !sp, toy = activeStyle && !wheels && activeConfig.idleToy && activeConfig.idleToy !== 'none', naps = activeConfig.allowNaps !== false, news = S.news.shift();
    if (news === 'house' && roomy(w)) { later(visit(!naps ? 0 : E < 0.6 ? between(45, 90) : between(9, 16))); return; } // what is new has to be tried
    if (news === 'post' && clawed(w)) { MENU.scratch(); return; }
    if (news && news.startsWith('friend')) { const o = w.others.find((f) => 'friend' + f.i === news); if (o && free(o)) { later(meet('greet', o.i, true)); return; } }
    const friends = w.others.filter(free), pals = friends.filter((o) => supple(o.k === 'cat' ? null : o.k)).length, bird = sp && (Kit.SPECIES[sp] || {}).kind === 'bird';
    const W = { stroll: wheels ? 5 : 3, trot: wheels ? 3 : 0.8 * E, sit: 2.2, wash: cat ? 1.7 : 0, stretch: cat ? 0.4 : 0, hunt: cat ? 1.4 * E : 0, zoom: E > 0.55 ? 1.1 : 0, play: toy && !w.ball ? 1.3 * E : 0, ball: w.ball && playful() && S.keen > 0.35 && !S.tired ? 5 * S.keen : 0,
      scratch: clawed(w) ? 1.3 : 0, greet: friends.length ? 1.7 : 0, tag: friends.length && E > 0.35 && !wheels ? 2.6 * E : 0, spar: pals && supple(sp) && E > 0.3 ? 1.5 * E : 0, trail: friends.length ? (wheels || bird ? 2.2 : 0.5) : 0, talk: 0.3, roll: wheels ? 0 : 0.2, nap: !naps ? 0 : E < 0.25 ? 9 : E < 0.5 ? 1.6 : 0.2 };
    S.past.forEach((n, i) => { W[n] *= i ? 0.5 : 0.1; });
    let r = dice() * Object.values(W).reduce((a, b) => a + b, 0), pick = 'stroll';
    for (const n in W) { r -= W[n]; if (r < 0) { pick = n; break; } }
    S.past = [pick, S.past[0]].filter(Boolean); MENU[pick](w);
  }
  function forget() { if (S.task && S.task.end) S.task.end(); S.task = null; S.plan = []; S.pace = 0; Object.assign(lens, { toy: 'none', awake: false, nap: false }); }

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
    const at = rootAt(); forget(); S.does = ''; S.mode = 'hand'; S.t = 0; S.act = null; lens.pose = null; S.cry = null; S.mark = null; S.love = 0; S.astray = false; fadeFrom(0.2); S.yaw = wrap(facing());
    S.o = { x: S.A.x - w.x, y: S.A.y - w.y }; S.e = null; S.at = at; S.bob = { x: w.x, y: w.y + 95 * w.scale, vx: 0, vy: 0 };
    Object.assign(S, { swing: 0, slow: 0, pull: 0, vy: 0, kick: 0, kickAt: between(3, 6), giddy: 0, trace: [] });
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
    if (S.t > S.kickAt) { S.kickAt = S.t + between(4, 9); S.kickTo = S.t + between(0.7, 1.3); if (dice() < 0.5) S.say = 'meow'; }
    S.kick += ((S.t < (S.kickTo || 0) ? 1 : 0) - S.kick) * ease(dt, 0.09);
    // it looks where it is being carried
    if (abs(v.x) > 260) S.look = sign(v.x) * 0.85; else if (S.t < 0.05) S.look = (sin(S.yaw) < 0 ? -1 : 1) * 0.85;
    S.yaw += wrap(S.look - S.yaw) * ease(dt, 0.13);

    let pose = hang(worn(sp, S.clock, dangle(S.clock, { lag: clamp(S.slow - a, -1, 1), pull: S.pull, kick: S.kick })), S.yaw, a, limp(sp) ? HOOK : 60);
    if (!sp) pose.eyes.dizzy = ss(0.5, 0.8, S.giddy);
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
    const v = speedOfHand(now - 1000 / 60), fast = hypot(v.x, v.y), k = min(1, 2600 / (fast || 1)), p = shown.pose.root.y * w.scale * CE;
    launch({ x: v.x * k * 0.85, y: v.y * k * (v.y < 0 ? 0.32 : 0.5), z: max(0, -v.y * k) * 0.5 + min(170, fast * 0.16) }, p);
  }
  // S.G is its spot on the floor; h px above it, off it goes
  function launch(v, h) {
    S.mode = 'air'; S.t = 0; S.v = v; S.h = max(0, h); S.long = max(0.12, (v.z + sqrt(v.z * v.z + 2 * GRAVITY * S.h)) / GRAVITY); fadeFrom(min(0.2, S.long * 0.8));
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
    framed(dt, w); draw(pose, w);
    if (down) touchDown(w);
  }
  function touchDown(w) {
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
    framed(dt, w); draw(pose, w);
    if (S.t >= T) onFoot(w);
  }
  // Back to the engine, from exactly where it stands
  function attach(w) {
    const probe = makeCompanion(1e5, 1e5, w.scale, S.yaw).update(0.001, performance.now()), at = rootAt(), x = probe.x - 1e5, y = probe.y - 1e5;
    S.H.x = at.x - x; S.H.y = at.y - y; putDown(S.H.x, S.H.y, w.scale, S.yaw, 0); px = S.H.x; py = S.H.y; S.reach = hypot(x, y / SE) / w.scale;
    S.o = { x: S.A.x - S.H.x, y: S.A.y - S.H.y }; S.act = null; S.astray = false;
  }
  function onFoot(w) {
    attach(w); S.mode = 'foot'; fadeFrom(0.22); forget(); S.energy = max(S.energy, 0.35); // wide awake now
    if (S.giddy > 0.75 && !kind()) later(once('spinFall', 4)); else if (S.giddy > 0.75) later(pause(1));
    S.giddy = 0; const r = dice(); if (kind() || r < 0.4) later(pause(0.5), go((q) => spot(q, 160, 480), 120)); else if (r < 0.75) later(pause(0.4), clean(between(4, 8))); else later(sit(between(3, 6)));
  }
  const draw = (pose, w) => show(pose, S.G.x - S.A.x, S.G.y - S.A.y, w.scale, false, { speedMag: 0 });

  // ================================================================ on foot
  function afoot(dt, w, action) {
    S.energy = clamp(S.energy - dt * ((S.task && S.task.cost) || 0.0025), 0, 1); attend(dt, w); mingle(dt, w);
    for (const n of ['house', 'post']) { // something new here, or in a new place?
      const p = w[n], q = S.places[n]; if (!p) { delete S.places[n]; S.news = S.news.filter((k) => k !== n); continue; }
      if (!q || hypot(q.x - p.x, q.y - p.y) > 3) S.places[n] = { x: p.x, y: p.y, t: 0, moved: S.clock - S.since > 2 }; else if (q.moved && (q.t += dt) > 0.6) { q.moved = false; if (!S.news.includes(n)) S.news.push(n); if (S.task && S.task.name !== 'nap' && ![S.task, ...S.plan].some((o) => o.firm || o.led)) { forget(); act(null); } }
    }
    const led = S.task && S.task.led;
    if (!led && !S.astray && !inside(S.H, w.box, 6) && !(S.task && S.task.home)) { // the screen has changed, or it was put down at the very edge
      const q = { x: clamp(S.H.x, w.box.l + 8, w.box.r - 8), y: clamp(S.H.y, w.box.t + 8, w.box.b - 8) };
      if (hypot(q.x - S.H.x, q.y - S.H.y) > 500) { forget(); act(null); appear(q, w); return inAir(dt, w); }
      if (![S.task, ...S.plan].some((o) => o && o.firm)) { forget(); act(null); later(Object.assign(go(q, 120), { home: true })); } // a chase brings it back by itself
    }
    S.actT += dt; S.fadeT += dt;
    if (action === 'meow' && !kind()) { S.cry = 0; action = ''; if (S.task && S.task.name === 'nap') { forget(); S.does = 'idle'; later(pause(1.4)); } }
    if (!S.task) {
      if (!S.plan.length) decide(w); S.task = S.plan.shift(); S.t = 0; lens.awake = true;
      if (S.astray && !S.task.led) { attach(w); S.fadeT = S.fade; } if (S.task.led && !S.astray) { S.astray = true; act(null); S.legs = 0; S.ph = 0; S.h = 0; S.yaw = facing(); S.o = { x: S.A.x - S.G.x, y: S.A.y - S.G.y + 40 }; fadeFrom(0.16); }
      if (S.task.begin) S.task.begin(w);
    }
    S.t += dt; S.front = null; if (S.mark && (S.mark.t += dt) > S.mark.sec) S.mark = null; lens.mark = S.mark ? [S.mark.s, ss(0, 0.12, S.mark.t) * (1 - ss(S.mark.sec - 0.25, S.mark.sec, S.mark.t))] : null;
    if (S.love) S.love = max(0, S.love - dt);
    if (S.task.led) { const p = S.task.pose(dt, w); if (p) return byHand(dt, w, p); if (S.task.end) S.task.end(); S.task = null; attach(w); lens.awake = true; fadeFrom(0.16); }
    else if (S.task.step(dt, w, S.t)) { if (S.task.end) S.task.end(); S.task = null; }
    lens.over = S.love ? { hearts: ss(0, 0.3, S.love), phase: frac(S.clock * 0.45) } : null;
    slip(dt, 0.12); lens.x = -S.o.x; lens.y = -S.o.y;
    lens.pose = (p) => {
      const sp = kind(); let q = p;
      if (S.act) { q = S.act(S.actT); q.root.yaw = (q.root.yaw || 0) + p.root.yaw; q.root.x = p.root.x; q.root.z = p.root.z; }
      if (S.cry !== null) { S.cry += dt; if (S.cry > 1.1) S.cry = null; else Lib.scream(q, Lib.meowAt(S.cry / 1.1), 1, S.cry); }
      if (S.fadeT < S.fade && S.from) q = blendOf(sp)(S.from, q, ss(0, 1, S.fadeT / S.fade));
      return q;
    };
    const does = action || S.does || '', hit = S.hit; S.does = ''; S.hit = 0; if (does === 'meow' && !action) S.say = 'meow';
    // Nobody teases it but the real pointer, once that is in its reach: its own ways to and fro are no strokes and no shaking
    TUNE.soft.lenMin = S.task && S.task.name === 'chase' && hypot(S.H.x - w.x, S.H.y - w.y) < 45 * w.scale ? WAY.len : Infinity;
    TUNE.faceAfter = Infinity; TUNE.sitAfter = lens.awake ? Infinity : WAY.sit; // it keeps the way it faces, and sits down only for a nap
    // while it lies, gets up or purrs on the spot the lure may not run ahead, or the body would be snatched after it afterwards
    // And a car that has yet to turn round is waited for: on a long rope it would be jerked along
    const lies = ROOTED[S.is], drives = isVehicle(kind()); if (lies || drives) { const dx = S.H.x - S.G.x, dy = (S.H.y - S.G.y) / SE, d = hypot(dx, dy) || 1, far = S.reach * w.scale + (lies ? 8 * d / (hypot(dx, dy * SE) || 1) : 40) * w.scale; if (d > far) { S.H.x = S.G.x + dx / d * far; S.H.y = S.G.y + dy / d * far * SE; if (lies) S.pace = min(S.pace, 120); } }
    const state = paint(S.H.x, S.H.y, hit, false, false, w.scale, 0, false, 0, 0, does, 0);
    S.A.x = S.H.x + S.o.x; S.A.y = S.H.y + S.o.y; S.G = rootAt(); S.yaw = facing(); S.reached = hypot(S.H.x - S.G.x, (S.H.y - S.G.y) / SE) < (S.reach + 16) * w.scale;
    shove(w); return state;
  }
  const ROOTED = { sleep: 1, lieDown: 1, wake: 1, purr360: 1, spinFall: 1, roll: 1 };
  const WAY = { face: TUNE.faceAfter, sit: TUNE.sitAfter, len: TUNE.soft.lenMin };
  // a frame of a task that leads it by hand
  function byHand(dt, w, pose) {
    const sp = kind(); pose.root.yaw = (pose.root.yaw || 0) + S.yaw;
    if (S.cry !== null) { S.cry += dt; if (S.cry > 1.1) S.cry = null; else Lib.scream(pose, Lib.meowAt(S.cry / 1.1), 1, S.cry); }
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
    if (S.mode !== 'foot') return; if (S.task && S.task.led) { S.love = 2.4; S.say = 'purr'; return; }
    forget(); act(null); S.does = kind() && isVehicle(kind()) ? 'meow' : 'purr360'; if (S.does === 'meow') S.say = 'meow';
    lens.awake = true; later(pause(2.9), sit(between(3, 6)));
  }
  function appear(at, w) { // set down on the desktop
    forget(); S.G = { x: at.x, y: at.y }; S.A = { x: at.x, y: at.y - 160 }; S.act = null; shown = null; S.from = null; S.giddy = 0; S.yaw = -0.85; S.look = -0.85; S.astray = false; S.cry = null; S.mark = null; S.love = 0;
    launch({ x: 0, y: 0, z: 60 }, 150 * w.scale); S.fadeT = S.fade; S.o = { x: 0, y: 0 };
  }

  /* One frame. x, y: the pointer; hand: 1 the animal is held, 2 it has just been clicked; l, t, r, b: the part of the screen it may
   * use. Everything in px of the page, y downwards, and well above zero: the engine knows nothing below it.
   * more: { near: it minds the pointer when that is near, hit: the button just pressed as for paint(), ball: [x, y, vx, vy, held],
   *         house: [x, y], post: [x, y] where they stand, id: which of the animals it is, others: the cards of the others }, whatever there is
   * -> [state, x, y of the middle of the window (from the pointer while held), trail x, y, paws x, y, 1 = held, draw every n-th frame,
   *     sound, the body: three points from the middle of the window and a radius,
   *     y of the spot on the floor that decides what hides what, and the speed x, y it gives the ball, 0, 0: none,
   *     and its card for the others] */
  function step(x, y, hand, l, t, r, b, scale, action, more) {
    const now = performance.now(), dt = clamp((now - S.last) / 1000, 0.001, 0.05), o = more || {}, at = (p) => (p ? { x: p[0], y: p[1] } : null); S.last = now; S.clock += dt; S.say = ''; S.push = null;
    const m = 46 * scale, w = { x, y, scale, near: o.near, hit: o.hit || 0, ball: o.ball ? { x: o.ball[0], y: o.ball[1], vx: o.ball[2], vy: o.ball[3], held: o.ball[4] } : null, house: at(o.house), post: at(o.post), box: { l: l + m, r: max(l + m + 1, r - m), t: t + 100 * scale, b: max(t + 100 * scale + 1, b - 16 * scale) } };
    for (const n of ['house', 'post']) if (w[n] && !inside(w[n], w.box, 120 * scale)) w[n] = null; // on another screen
    if (w.ball && !inside(w.ball, { l, t, r, b }, 30)) w.ball = null;
    w.blocks = blocks(w); S.me = o.id || 0; hear(o.others, dt, w);
    if (!S.on) { S.on = true; lens.on = true; S.energy = 0.8; S.past = []; S.places = {}; S.since = S.clock; S.news = []; S.keen = 1; S.dull = null; S.tired = false; Object.assign(S.mouse, { x, y, v: 0, eyed: 0 }); S.heard = {}; S.shy = {}; S.wary = 0; S.H = { x, y }; appear(S.me ? spot(w, 0, 1e9) : { x: clamp(x, w.box.l, w.box.r), y: clamp(y + 120 * scale, w.box.t, w.box.b) }, w); }
    if (hand === 1 && S.mode !== 'hand') pickUp(w); else if (hand !== 1 && S.mode === 'hand') letGo(w, now);
    if (hand === 2) pat();
    let state = S.mode; if (S.mode !== 'foot') { lens.mark = lens.over = lens.clip = null; S.front = null; }
    if (S.mode === 'hand') inHand(dt, w, now); else if (S.mode === 'air') inAir(dt, w); else if (S.mode === 'tumble') tumbling(dt, w); else if (S.mode === 'land') landing(dt, w); else state = afoot(dt, w, action) || S.mode; S.is = state;
    const held = S.mode === 'hand', sk = shown.sk, body = ['pelvis', 'chest', 'head'].flatMap((k) => { const p = Rig.project(sk[k]); return [shown.dx + p.x * scale, shown.dy + p.y * scale]; });
    const lazy = S.mode === 'foot' && S.task && S.fadeT > S.fade && hypot(S.o.x, S.o.y) < 0.5 && !S.love && S.cry === null ? S.task.rest || 1 : 1,
      // each of them costs 4 to 12 ms to draw: in company they take turns, and only who runs or hangs in the hand gets every frame, the costly ones not even then (toll: ms)
      n = (o.others || []).length, turns = !n || S.mode !== 'foot' ? lazy : lazy > 1 ? 3 : S.pace > 170 && n < 3 && S.toll < 6 ? 1 : 2, K = S.push || { x: 0, y: 0 };
    S.toll += (min(60, performance.now() - now) - S.toll) * 0.04;
    return [state, held ? S.o.x : S.A.x, held ? S.o.y : S.A.y, g._catTrailX || 0, g._catTrailY || 0, g._catPawX || 0, g._catPawY || 0, held ? 1 : 0, turns, S.say, ...body, sk.drowned ? 0 : 27 * scale, S.front || S.G.y, K.x, K.y, card()];
  }
  function end() {
    forget(); Object.assign(S, { on: false, mode: 'foot', act: null, from: null, does: '', cry: null, mark: null, love: 0, astray: false, front: null }); Object.assign(lens, { on: false, x: 0, y: 0, pose: null, clip: null, over: null, mark: null });
    TUNE.faceAfter = WAY.face; TUNE.sitAfter = WAY.sit; TUNE.soft.lenMin = WAY.len;
  }

  g.CatRoam = { step, end, POSES, state: S, set dice(f) { dice = f; } };
})(typeof globalThis !== 'undefined' ? globalThis : window);
