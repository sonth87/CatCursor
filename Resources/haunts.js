'use strict';
/* What everybody but the cats, the dogs and the cars does with the things in lands.js: a part of roam.js, which hands its tools over.
 *
 * JOBS     a thing, who uses it and how. It goes there, does one thing after the other as it feels like, and goes away again: `stay`.
 *            mode   by: stands beside it, its mouth right over what it eats   in: walks into it, and sinks if there is water or mud in it
 *                   on: jumps, climbs or flies up onto it                     hole: into it, and only what looks out is seen
 *            ids    which of the places at it (SPOTS); nobody goes to a place that is taken. The number goes out with its card
 *            mood   rest, food, play, hide or show: how much each temper cares for that, see MOODS
 *            acts   what it does there, as [clip or function, seconds, how likely, more]
 * SHOWS    what takes a run-up or a course: over the fence, through the hoop, after the pearl, off the runway, round the lighthouse
 *
 * How it gets about when it is led by hand: whoever has legs walks, the crab goes sideways, the long ones draw their body after them along the
 * way their head has gone, up and down as well, and whatever has an engine follows a course laid out before (pastimes.js).
 * And what the kinds are to each other: a chick runs after a hen, the big cats creep up on whoever may be eaten, everybody small hides when the lion roars, the
 * rooster wakes those who sleep, and where there is a drum there is dancing. */
(function (g) {
  const { sin, cos, abs, min, max, PI, hypot, atan2, floor, round, sqrt } = Math, TAU = PI * 2;
  g.CatHaunts = (R) => {
    const { S, SE, CE, clamp, mix, frac, ss, ease, wrap, Home, Mind, Kit, dice, between, pick, later, go, pause, once, sit, act, fadeFrom, hunt, amble, gait, onFloor, inside, cuts, span, taken, kind, nature, forget, trail, away, signal, watch, wake, course } = R, { KINDS, PITS } = Home;
    const set = (s) => new Set(s.split(' ')), hump = (t, a, b, c, d) => ss(a, b, t) * (1 - ss(c, d, t)), clips = () => Mind.clips(kind()), build = () => (Kit.SPECIES[kind()] || {}).kind;
    const DOGS = 'corgi husky poodle dachshund', BIG = 'tiger panther leopard jaguar cheetah lion', OX = 'cow dairycow buffalo gaur yak', HOOF = 'horse unicorn goat sheep', APE = 'monkey chimp gorilla', FOWL = 'chick rooster hen turkey peacock', SHIP = 'boat submarine titanic';
    const isOne = (all) => { const s = set(all); return () => s.has(kind()); }, big = isOne(BIG), ox = isOne(OX), hoof = isOne(HOOF), ape = isOne(APE), fowl = isOne(FOWL + ' ostrich'), rat = isOne('mouse hamster');
    const long = () => build() === 'serpent', stand = (t = S.clock) => { const L = clips(); return L._.stand ? L._.stand(t) : L._.base ? L._.base(t) : L.idle.at(t % L.idle.duration); };
    // it sits, or lies, whatever is its way of doing so. (The one that waits has a wheel turning beside it.)
    const seat0 = (t) => { const p = clips().loading.at(t % 4); p.spinner.alpha = 0; return p; };
    const wipe = () => { lens.clip = lens.over = lens.under = lens.prop = null; };

    // ================================================================ getting there
    const WALK = { start() {}, go: (T, dt, w, to, yaw, v) => amble(dt, w, to, yaw, v), pose: () => gait() };
    const CRAB = {
      start(T) { T.ph = T.amt = 0; T.s = 1; },
      go(T, dt, w, to, yaw, v) {
        const dx = (to.x - S.G.x) / w.scale, dz = (to.y - S.G.y) / (w.scale * SE), d = hypot(dx, dz); if (d > 7) { const a = atan2(dx, dz), l = wrap(a - PI / 2), r = wrap(a + PI / 2); T.s = abs(wrap(l - S.yaw)) < abs(wrap(r - S.yaw)) ? 1 : -1; yaw = T.s > 0 ? l : r; }
        const e = wrap(yaw - S.yaw), r = clamp(e, -5 * dt, 5 * dt), q = min(d, v * max(0.2, cos(clamp(e, -1.5, 1.5))) * dt); if (d > 1e-3) { S.G.x += dx / d * q * w.scale; S.G.y += dz / d * q * w.scale * SE; } S.yaw = wrap(S.yaw + r);
        const there = d < 0.4 && abs(e) < 0.03; T.ph += (q / dt + abs(r / dt) * 9) / 20 * dt; T.amt += ((there ? 0 : 1) - T.amt) * ease(dt, 0.07); return there;
      },
      pose(T) { const L = clips()._, p = L.base(S.clock); L.scuttle(p, T.ph, T.s, 0, T.amt); return p; },
    };
    // road: where the head has been, newest first, in units on the floor and above it. The body lies along it
    const WORM = {
      start(T, w) { const u = w.scale, q = shown && shown.pose, c = q && q.serp, X = S.G.x / u, Z = S.G.y / (u * SE); T.road = []; T.level = T.level || 0; if (c) for (let i = 0; i < c.n.length; i += 3) T.road.push({ x: X + (q.root.x || 0) + c.n[i], y: T.level, z: Z + (q.root.z || 0) + c.n[i + 2] }); else T.road.push({ x: X, y: T.level, z: Z }); T.dir = S.yaw; T.ph = 0; T.v = 0; T.mid = 0; fadeFrom(0.45); },
      go(T, dt, w, to, yaw, v) {
        const u = w.scale, H = T.road[0], dx = to.x / u - H.x, dz = to.y / (u * SE) - H.z, d = hypot(dx, dz), up = T.high ? T.high(H.x - T.foot.x, H.z - T.foot.z) : to.h || 0; if (d < 4 && abs(up - H.y) < 9) return true;
        const e = wrap(atan2(dx, dz) - T.dir), rate = 3.6 * (1 + 1.6 * ss(60, 10, d)); T.dir = wrap(T.dir + clamp(e, -rate * dt, rate * dt)); T.v += (v * max(0.3, cos(clamp(e, -1.4, 1.4))) * mix(0.35, 1, ss(0, 60, d)) - T.v) * ease(dt, 0.15); T.ph += T.v * dt / (clips()._.dragon ? 19 : 11);
        const a = d < 14 ? atan2(dx, dz) : T.dir + 0.55 * sin(T.ph) * ss(14, 60, d), q = min(T.v * dt, d), climb = max(60, v * 0.8) * dt; T.road.unshift({ x: H.x + sin(a) * q, y: H.y + clamp((up - H.y) * ease(dt, 0.14), -climb, climb), z: H.z + cos(a) * q }); if (T.road.length > 700) T.road.length = 700;
        S.yaw = T.dir; T.mid += ((d > 80 ? 1 : 0) - T.mid) * ease(dt, 0.3); return false;
      },
      pose(T, w) {
        const L = clips()._, u = w.scale, p = L.make(S.clock), c = p.serp, n = c.n.length / 3, seg = L.seg * 0.9, P = [T.road[0]]; let q = T.road[0], left = seg, k = 1;
        for (; k < T.road.length && P.length < n; k++) { const b = T.road[k], d = hypot(b.x - q.x, b.y - q.y, b.z - q.z); if (d < 1e-6) continue; let f = left / d; while (f <= 1 && P.length < n) { P.push({ x: mix(q.x, b.x, f), y: mix(q.y, b.y, f), z: mix(q.z, b.z, f) }); f += seg / d; } left = (f - 1) * d; q = b; }
        while (P.length < n) { const a = P[P.length - 1], b = P[P.length - 2] || { x: a.x + sin(T.dir), y: a.y, z: a.z + cos(T.dir) }, l = hypot(a.x - b.x, a.z - b.z) || 1; P.push({ x: a.x + (a.x - b.x) / l * seg, y: a.y, z: a.z + (a.z - b.z) / l * seg }); }
        for (let m = 0; m < 4; m++) { let a = P[0]; for (let i = 1; i < n - 1; i++) { const b = P[i], e = P[i + 1]; P[i] = { x: (a.x + 2 * b.x + e.x) / 4, y: (a.y + 2 * b.y + e.y) / 4, z: (a.z + 2 * b.z + e.z) / 4 }; a = b; } }
        const M = P[round(n * 0.36)], X = mix(P[0].x, M.x, T.mid), Z = mix(P[0].z, M.z, T.mid); S.G.x = X * u; S.G.y = Z * u * SE; for (let i = 0; i < n; i++) { c.n[i * 3] = P[i].x - X; c.n[i * 3 + 1] = P[i].y + L.lift(i / (n - 1), T.ph, 0.7); c.n[i * 3 + 2] = P[i].z - Z; }
        const A = P[0], B = P[2], l = hypot(A.x - B.x, A.z - B.z) || 1; L.headOn(c, 3, atan2(A.x - B.x, A.z - B.z), clamp(-0.8 * atan2(A.y - B.y, l), -0.7, 0.7)); c.face = T.dir; c.paddle = T.ph / TAU; L.flick(p, S.clock); p.world = true; T.level = A.y;
        if (p.shadow) p.shadow = Object.assign({}, p.shadow, { alpha: 1 - 0.7 * ss(4, 50, A.y) }); return p;
      },
    };
    const mover = () => (long() ? WORM : kind() === 'crab' ? CRAB : WALK);
    // off the floor for a moment, and making itself small before that
    const aloft = (f) => { const L = clips(), t = S.clock, b = build(); if (b === 'bird') return L.stretch.at(t % L.stretch.duration); if (b === 'soft' || kind() === 'eurodragon') return L._.gait('run', t * 1.2, t); if (!L._.gait) return stand(t); const p = Mind.blend(L._.gait('run', 0.2 + 0.25 * f, t), stand(t), 0.25); p.root.pitch = -0.34 * cos(PI * f); p.root.pivotY = 24; return p; };
    const small = (k) => { const p = stand(); if (p.crab) p.crab.y -= 5 * k; else if (p.bird) p.bird.y -= 3 * k; else if (!p.serp) { p.pelvis.y -= 6 * k; p.chest.y -= 7 * k; p.head.y -= 9 * k; } return p; };

    // ================================================================ at the table
    /* With its head down to something. Every kind is built differently: how low the head has to go for the mouth to be `y` above the floor, and how far
       ahead of its feet that is */
    const bent = (t, y) => { const p = stand(t); for (const [l, s] of [['legFL', 1], ['legFR', -1]]) { p[l].x += s * 2; p[l].z += 3; } p.chest.y -= 6; Object.assign(p.head, { y, z: p.head.z + 9, pitch: 0.6, yaw: 0, roll: 0 }); return p; };
    const measured = new WeakMap();
    function mouth(y) { let all = measured.get(activeStyle); if (!all) measured.set(activeStyle, all = {}); if (!all[y]) { const m = { y: y + 14, far: 50 }; for (let i = 0; i < 4; i++) { const at = solveStyled(bent(0, m.y), activeStyle).mouthAt; if (!at) break; m.far = at.z; m.y += y - at.y; } all[y] = m; } return all[y]; }
    // how: chew, lap up, tear or root about. A look round in between
    const feed = (how, y) => (t, T) => {
      const every = { chew: 6.2, lap: 7, tear: 5, root: 5.6 }[how], u = frac(t / every + 0.02), up = hump(u, 0.7, 0.77, 0.92, 0.98), d = 1 - up, m = mouth(y), g0 = sin(t * TAU * (how === 'lap' ? 2.8 : 1.6)), p = bent(t, m.y + d * (how === 'lap' ? 0.8 : 1.6) * (1 + g0)), q = stand(t);
      if (p.dog) { p.dog.jaw = how === 'lap' ? 0.16 + 0.08 * g0 : 0.12 + 0.12 * (1 + g0) * d; if (how === 'lap') p.dog.tongue = d * (0.55 + 0.45 * g0); if (how === 'root') { p.dog.dig = 0.5 * d; p.dog.digPhase = frac(t * 1.6); p.head.z += 3 * sin(t * 6); p.head.yaw += 0.25 * sin(t * 2.6); } if (how === 'tear') { const r = hump(frac(t / 1.25), 0.45, 0.7, 0.8, 0.95) * d; p.head.y += 9 * r; p.head.z -= 7 * r; p.chest.z -= 4 * r; p.head.roll += 0.25 * r * sin(t * 24); p.dog.jaw = 0.12 + 0.2 * (1 - r) * d; } }
      p.head.yaw += 0.12 * d * sin(t * 1.3 + T.seed); if (q.dog) q.dog.jaw = max(q.dog.jaw, 0.16 * max(0, sin(t * 6.4))); q.head.yaw += 0.4 * sin(t * 0.9 + T.seed); if (p.tail) for (const e of [p, q]) e.tail.side = 0.3 * sin(t * 2.1); return up > 0 ? Mind.blend(p, q, up) : p;
    };

    // ================================================================ poses that are nobody's clip
    const lying = (t, T) => { const p = clips().lieDown.at(0.74); p.head.y += 0.5 * sin(t * 1.7); p.head.yaw += 0.42 * sin(t * 0.7 + T.seed); if (p.tail) { p.tail.side = 0.55 * sin(t * 1.3); p.tail.curlSide = 0.7 * sin(t * 1.3 - 0.8); } p.eyes.open = 0.55 + 0.35 * sin(t * 0.5 + T.seed); return p; };
    // only its face at the way in, and now and then a bit more of it
    const peep = (t, T) => { const p = clips().sleep.at(0.4), o = hump(frac(t / 6 + T.seed), 0.2, 0.3, 0.7, 0.8), b = frac(t / 3.3); p.fx.zzz = 0; p.eyes.open = b > 0.95 ? 0.1 : 1; Object.assign(p.head, { y: 19 + 0.5 * sin(t * 19) * o, z: p.head.z + 5 + 9 * o, x: 0, pitch: 0.04, roll: 0, yaw: 0.35 * o * sin(t * 1.9) }); return p; };
    const bask = (t, T) => { const p = seat0(t); p.eyes.happy = 1; p.head.roll += 0.06 * sin(t * 0.8 + T.seed); p.head.pitch -= 0.06; if (p.dog && kind() === 'capybara') p.dog.yuzu = 1; return p; };
    const roast = (t) => { const p = seat0(t), r = sin(t * 9) * hump(frac(t / 4.4), 0.1, 0.18, 0.5, 0.6); for (const [l, s] of [['legFL', 1], ['legFR', -1]]) Object.assign(p[l], { x: s * (5 + 2 * abs(r)) + 1.6 * r, y: 31 + 2 * r * s, z: 27, curl: 0.3 }); p.eyes.happy = 1; p.head.pitch += 0.1; return p; };
    const drumming = (t, T, dt) => { // one hand after the other, now and then both at once
      const p = seat0(t), k = floor(t / 0.29), both = k % 8 > 5, hit = (o) => { const u = frac(t / 0.58 + o); return ss(0, 0.6, u) * (1 - ss(0.72, 0.95, u)); }, a = both ? hit(0) : hit(0), b = both ? a : hit(0.5); p.chest.y += 5; p.head.y += 5 + 1.6 * sin(t * TAU / 0.58); p.head.roll = 0.14 * sin(t * TAU / 1.16);
      for (const [l, s, h] of [['legFL', 1, a], ['legFR', -1, b]]) Object.assign(p[l], { x: s * 13, y: 41 - T.lvl + 19 * h, z: 31 - 3 * h, curl: 0.5 * h }); p.eyes.happy = 1; if (k !== T.beat) { T.beat = k; if (k % 2 === 0 || both) S.say = 'tap'; if (k % 16 === 8) shout('drum'); } return p;
    };
    const faces = (t) => { const p = seat0(t), k = floor(t / 1.7) % 3, e = hump(frac(t / 1.7), 0.1, 0.25, 0.75, 0.9); if (k === 0) { p.dog.jaw = 0.5 * e; p.dog.tongue = 1.1 * e; p.dog.tongueSide = sin(t * 9); p.head.roll += 0.3 * e; } else if (k === 1) { for (const [l, s] of [['legFL', 1], ['legFR', -1]]) Object.assign(p[l], { x: mix(p[l].x, s * 19, e), y: mix(p[l].y, 56 + 4 * sin(t * 14), e), z: mix(p[l].z, 14, e) }); p.dog.jaw = 0.3 * e; } else { p.head.z += 11 * e; p.head.y -= 3 * e; p.head.yaw += 0.3 * e * sin(t * 6); p.eyes.open = 1.1; } return p; };
    // the tyre goes to and fro, and it with it. T.arc: how far it swings
    function swinging(t, T, dt, w) {
      const P = w.tyre, bar = KINDS.tyre.bar, more = T.arc = min(0.62, (T.arc || 0.03) + 0.09 * dt) * (T.soon ? 1 - ss(0, 1.4, T.slow = (T.slow || 0) + dt) : 1), q = t * 2.75, a = more * sin(q), p = seat0(t), v = cos(q);
      for (const [l, s] of [['legFL', 1], ['legFR', -1]]) Object.assign(p[l], { x: s * 4, y: 58 + 4 * s, z: 11, curl: 0.35 }); for (const [l, s] of [['legBL', 1], ['legBR', -1]]) Object.assign(p[l], { x: s * 8, y: 4 + 9 * max(0, v) * more * 1.6, z: 20 + 7 * v * more * 1.6, curl: 0.2 }); p.eyes.happy = more > 0.3 ? 1 : 0; if (p.dog) p.dog.jaw = max(p.dog.jaw, 0.5 * ss(0.35, 0.6, more)); p.head.pitch -= 0.1; if (p.tail) { p.tail.ground = 0; p.tail.lift = -0.4; p.tail.side = -1.1 * v * more; }
      const at = S.yaw; Object.assign(p.root, { pivotY: bar - T.lvl, pitch: (p.root.pitch || 0) - a * sin(at), roll: (p.root.roll || 0) + a * cos(at) }); const rig = (half) => (c) => { c.save(); c.translate((P.x - S.G.x) / w.scale, (P.y - S.G.y) / w.scale - bar * CE); c.rotate(-a); Home.swing(c, 1, half); c.restore(); }; lens.under = rig(-1); lens.prop = rig(1); using(1); return p;
    }
    const inWheel = (t, T) => { T.turn = (T.turn || 0) + 1; const L = clips()._, hz = 3.3 * ss(0, 0.8, t), p = L.gait('run', t * hz, t), k = kind() === 'mouse' ? 1 : 1; p.root.y = 2; p.dog.wheel = k; p.dog.wheelTurn = -t * hz * 2.2; using(0); return p; };
    const using = (i) => { if (!S.swat) S.swat = [-11, i, 1, 0]; };
    const kindle = (t, T) => { const p = stand(t), e = hump(t, 0.3, 0.7, 2.2, 2.6), b = hump(t, 0, 0.3, 0.45, 0.6); p.head.pitch += 0.22 * e - 0.3 * b; p.head.z += 6 * e - 4 * b; p.head.y -= 10 * e; p.dog.jaw = 0.9 * e; p.dog.fire = 0.95 * e; p.dog.wing = 0.6; if (t > 1) T.lit = true; return p; };
    // round and round in the water, one way and then the other
    function swimming(t, T, dt, w) {
      const P = w[T.n], [rx, rz] = PITS[T.n] || [100, 80], u = w.scale; if (T.ang === undefined || t < dt * 1.5) { T.ang = atan2((S.G.y - P.y) / SE, S.G.x - P.x); T.turn = dice() < 0.5 ? -1 : 1; } const v = kind() === 'octopus' ? 78 : kind() === 'crab' ? 44 : 52, r = 0.5; T.ang += T.turn * v / (rx * r) * dt;
      T.m.go(T, dt, w, { x: P.x + cos(T.ang) * rx * r * u, y: P.y + sin(T.ang) * rz * r * u * SE }, S.yaw, v * 1.1); if (kind() === 'octopus') return clips()._.gait('run', t * 1.1, t); const p = T.m.pose(T, w); if (p.head && !p.crab) p.head.y += 4; return p;
    }
    const wallow = (t) => { const L = clips(), pig = kind() === 'pig' || kind() === 'boar', p = pig ? L.purr360.at(0.5 + (t % 2)) : seat0(t); p.fx.hearts = 0; p.dog.mud = pig ? 1 : 0.7 * hump(frac(t / 3), 0.1, 0.2, 0.6, 0.8); if (!pig) { p.head.roll += 0.22 * sin(t * 5) * hump(frac(t / 3), 0.1, 0.2, 0.6, 0.8); p.eyes.happy = 1; } return p; };
    const buried = (t, T) => { const L = clips(), n = T.A.long; if (t < 1.75) return L.lieDown.at(t); if (t > n - 1.4) return L.wake.at(t - n + 1.4); const p = L.lieDown.at(1.75); if (p.crab) { p.crab.eyes.up = 0.9 + 0.25 * sin(t * 1.4); p.crab.eyes.open = 1; p.crab.eyes.lookX = sin(t * 1.9 + T.seed); p.crab.eyes = Object.assign({}, p.crab.eyes); } return p; };
    const blending = (t) => { const p = clips().sit.at(t % 6); p.bird.tint = 0.5 + 0.5 * sin(t * 1.2); p.bird.spread = 0.8; return p; }; // now it is the colour of sand, now it is not
    const lookout = (t, T) => { const p = clips().idle.at(t % clips().idle.duration); p.head.y += 3; p.head.yaw = 0.7 * sin(t * 0.8 + T.seed); return p; };
    const swayed = (t) => { const p = clips().charm.at(t % clips().charm.duration); return p; };

    // ================================================================ where to stand, and what to do there
    const by = (x, z, a, y = 0) => ({ m: [x, z], a, y }), pt = (x, z, a, gx, gz) => ({ p: [x, z], a, g: gx === undefined ? null : [gx, gz] });
    const SPOTS = {
      pond: [by(-98, 8, 1.42, 3), by(98, 8, -1.42, 3), pt(0, 4, -0.9, -146, 6)], spring: [pt(-34, 4, 0.55, -118, 8), pt(36, 8, -0.55, 118, 8)], mud: [pt(-36, 2, 0.95, -132, 8), pt(38, 8, -0.95, 132, 8)], sand: [pt(-14, 46, -0.6, -150, 46), pt(58, -24, -0.7, 156, -20)],
      rock: [pt(0, -22, -0.75, -98, 4)], log: [pt(-6, -12, 1.35, -40, 48), by(-92, -6, 1.4, 14), by(96, -6, -1.4, 14)], hay: [by(-44, 8, 1.4, 24), by(46, 8, -1.4, 24), pt(8, 52, 0.95), pt(0, -16, -0.7, -96, 4)], veggies: [by(-20, 2, 1.38, 27), by(20, 2, -1.38, 27)], meat: [by(-16, 4, 1.4, 21), by(16, 4, -1.4, 21)],
      grain: [by(-34, 10, 1.25), by(34, 10, -1.25), by(4, -14, 0.1)], bananas: [pt(-74, 12, 0.55), pt(76, 12, -0.55)], cheese: [pt(-16, -22, 0, -16, 46), pt(-82, 12, 1.1), pt(84, 12, -1.1)], wheel: [pt(0, 0, 1.05)], nest: [pt(0, -20, -0.5, 0, 48)], fence: [pt(0, 0, -0.8, -74, 6)],
      tyre: [pt(0, 0, 0.05, 0, 50)], drum: [pt(0, -42, 0.12, -92, -30), pt(-54, 14, 0.8)], mirror: [pt(-52, 18, 1.72), pt(52, 18, -1.72)], basket: [pt(0, -24, 0.3, 0, 52)], jar: [pt(0, -20, -0.2, 0, 50)], cloud: [pt(0, -18, -0.8, -124, 6)], gold: [pt(0, -24, -0.75, -122, 8)], campfire: [pt(-60, 12, 0.85), pt(60, 12, -0.85), pt(0, -52, 0, -96, -30)],
    };
    const NAP = (n = 1) => ['sleep', [18, 36], n], tired = () => activeConfig.allowNaps !== false && S.energy < 0.42 * nature().top;
    const HOOFED = new Set(HOOF.split(' ')), habit = (n) => { const m = g.CatMoves.of(kind()).list[n]; return m ? (t) => m.f(t, 1, false) : 'idle'; }; // a habit of its own, at the place for it
    const JOBS = {
      sip: { n: 'pond', who: `${BIG} ${OX} ${HOOF} ${DOGS} capybara ostrich`, mode: 'by', ids: [0, 1], mood: 'food', need: 'thirst', secs: [5, 9], acts: () => (kind() === 'ostrich' ? [['peck', 5, 1]] : [[feed('lap', 3), 6, 1]]) },
      bathe: { n: 'pond', who: DOGS + ' tiger jaguar buffalo cow dairycow capybara horse crab octopus', mode: 'in', ids: [2], mood: 'play', secs: [9, 18], sink: { corgi: 13, husky: 21, poodle: 18, dachshund: 10, tiger: 23, jaguar: 22, buffalo: 25, cow: 18, dairycow: 18, capybara: 17, horse: 20, crab: 7, octopus: 9 }, like: { cow: 0.4, dairycow: 0.4, horse: 0.6, husky: 0.8, corgi: 0.6, dachshund: 0.4, poodle: 0.8 }, acts: () => [[swimming, [5, 9], 3, { free: 1 }], ['idle', [2, 4], 1], ...(kind() === 'horse' ? [['paw', 2.2, 1.5]] : kind() === 'octopus' ? [['wave', 3, 1]] : kind() === 'crab' ? [['purr360', 3.4, 0.6]] : [[bask, [3, 6], 1.2]])], after: () => (clips().shake ? [once('shake', 1.1), pause(0.3)] : [pause(0.3)]) },
      onsen: { n: 'spring', who: 'capybara monkey', mode: 'in', ids: [0, 1], mood: 'rest', secs: [16, 34], sink: { capybara: 9, monkey: 11 }, cost: -0.004, like: { capybara: 2 }, acts: () => [[bask, [6, 14], 3], ...(kind() === 'monkey' ? [['lick', 3.2, 0.4]] : []), ...(tired() ? [[(t) => { const p = bask(t, { seed: 1 }); p.eyes.happy = 0; p.eyes.open = 0; p.fx.zzz = 1; p.fx.phase = frac(t / 3.8); p.head.y -= 3; return p; }, [12, 22], 5, { asleep: 1 }]] : [])], after: () => [once('shake', 1.1), pause(0.3)] },
      wallow: { n: 'mud', who: 'buffalo gaur pig boar capybara', mode: 'in', ids: [0, 1], mood: 'play', secs: [10, 20], sink: { buffalo: 11, gaur: 10, pig: 5, boar: 5, capybara: 6 }, like: { pig: 2, buffalo: 1.6 }, acts: () => [[wallow, [4, 8], 3], ...(kind() === 'pig' || kind() === 'boar' ? [['root', 3, 1.4], [seat0, [3, 6], 1]] : kind() === 'capybara' ? [[bask, [4, 9], 3]] : [['swat', 2, 1], [bask, [3, 6], 1]])], after: () => [once('shake', 1.1), pause(0.3)] },
      ooze: { n: 'mud', who: 'crab', mode: 'in', ids: [0, 1], mood: 'play', secs: [9, 18], hide: { crab: buried }, acts: () => [[buried, [5, 10], 2.4], ['nibble', 3, 1.6], ['peek', 2.2, 1.2], ['roll', [1.6, 3], 0.7]], after: () => [pause(0.3)] },
      dust: { n: 'sand', who: 'hen chick rooster turkey horse unicorn', mode: 'in', ids: [0, 1], mood: 'play', secs: [8, 17], like: { hen: 1.5, horse: 0.9, unicorn: 0.5 }, acts: () => (HOOFED.has(kind()) ? [[habit('rollover'), [3.4, 5], 3], ['paw', 2.2, 1.4]] : [[habit('dustbath'), [4, 8], 3.4], [habit('scratch'), [2, 4], 1.3], ['sit', [3, 7], 1], [habit('sunning'), [3, 6], 0.7]]), after: () => [once('shake', 1.1), pause(0.3)] },
      beach: { n: 'sand', who: 'crab ostrich octopus', mode: 'in', ids: [0, 1], mood: 'play', secs: [9, 18], hide: { crab: buried, octopus: blending }, acts: () => ({ crab: [[buried, [5, 10], 2.4], ['nibble', 3, 1.4], ['roll', [1.6, 3], 1.2], ['peek', 2.2, 1], ['purr360', 3.4, 0.5]], ostrich: [['bury', 3.9, 3], ['sit', [4, 7], 1.4], ['roll', [2, 4], 1.2], ['show', 3.6, 0.6]], octopus: [[blending, [4, 8], 2.4], ['wave', 3.1, 1], ['roll', [1.2, 2.4], 0.7]] })[kind()] },
      throne: { n: 'rock', who: 'lion cheetah goat yak snake', mode: 'on', ids: [0], mood: 'show', bed: { snake: 1, lion: 0.6, cheetah: 0.5 }, secs: [10, 22], first: () => (kind() === 'lion' && dice() < 0.7 ? ['meow', 1.9, 1, { cry: 'roar' }] : null), acts: () => [...({ lion: [[seat0, [4, 8], 2], ['meow', 1.9, 1.6, { cry: 'roar' }], ['yawn', 2.6, 1], ['lick', 3.2, 0.8], [lying, [5, 9], 1.6]], cheetah: [[lookout, [4, 8], 2.4], ['sit', [4, 7], 1.2], [lying, [5, 9], 1.6], ['lick', 3.2, 0.8]], goat: [[lookout, [3, 6], 2], ['hop', 1.8, 2], ['meow', 1.4, 1, { say: 'meow' }], ['shake', 1.1, 0.5]], yak: [[lookout, [3, 6], 2], ['shake', 1.1, 1.2], [seat0, [4, 8], 1]], snake: [['sit', [6, 12], 3], ['yawn', 2.2, 0.7], ['charm', 3.6, 0.7]] })[kind()], ...(tired() && kind() !== 'goat' ? [NAP(6)] : [])] },
      bough: { n: 'log', who: 'tiger panther leopard jaguar snake', mode: 'on', ids: [0], mood: 'rest', bed: { leopard: 1, panther: 1, jaguar: 0.8, tiger: 0.5, snake: 0.8 }, secs: [10, 24], like: { leopard: 1.6, panther: 1.5 }, acts: () => [...(kind() === 'snake' ? [['sit', [5, 10], 3], ['yawn', 2.2, 1]] : [[lying, [6, 12], 3], ['yawn', 2.6, 0.7], ['lick', 3.2, 0.7]]), ...(tired() ? [NAP(6)] : [])] },
      claw: { n: 'log', who: BIG, mode: 'by', ids: [1, 2], mood: 'play', secs: [3.5, 6], acts: () => [['roll', [3, 5], 1, { say: 'tap' }]], after: () => (dice() < 0.4 ? [once('yawn', 2.6)] : [pause(0.3)]) },
      grubs: { n: 'log', who: 'boar pig', mode: 'by', ids: [1, 2], mood: 'food', secs: [5, 9], acts: () => [[feed('root', 5), [4, 7], 2], ['roll', [2, 4], 1]] },
      hay: { n: 'hay', who: `${OX} ${HOOF}`, mode: 'by', ids: [0, 1], mood: 'food', need: 'hunger', secs: [8, 15], acts: () => [[feed('chew', 24), 9, 1]] },
      haybed: { n: 'hay', who: `cow dairycow buffalo gaur yak horse unicorn sheep`, mode: 'by', ids: [2], mood: 'rest', bed: 1, secs: [12, 24], acts: () => [['sit', [5, 9], 2], ...(tired() ? [NAP(6)] : [])] },
      haytop: { n: 'hay', who: 'goat', mode: 'on', ids: [3], mood: 'show', secs: [8, 16], acts: () => [[lookout, [3, 6], 2], ['hop', 1.8, 1.6], ['graze', 3.9, 1.4], ['meow', 1.4, 0.8, { say: 'meow' }], ...(tired() ? [NAP(5)] : [])] },
      greens: { n: 'veggies', who: `${HOOF} cow dairycow buffalo capybara hamster pig boar gorilla`, mode: 'by', ids: [0, 1], mood: 'food', need: 'hunger', secs: [7, 13], acts: () => (rat() || kind() === 'gorilla' ? [['munch', 3.2, 3], ...(rat() ? [['wash', 2.8, 0.6]] : [['sit', [3, 6], 1]])] : [[feed(kind() === 'pig' || kind() === 'boar' ? 'root' : 'chew', 27), 9, 1]]) },
      grain: { n: 'grain', who: `${FOWL} ostrich mouse hamster`, mode: 'by', ids: [0, 1, 2], mood: 'food', need: 'hunger', secs: [6, 13], acts: () => (rat() ? [['munch', 3.2, 3], ['wash', 2.8, 0.5]] : [['peck', [2.4, 5], 3], ...(kind() === 'ostrich' || kind() === 'peacock' ? [] : [['roll', [2, 4], 1.4]])]) },
      kill: { n: 'meat', who: `${BIG} eurodragon`, mode: 'by', ids: [0, 1], mood: 'food', need: 'hunger', secs: [8, 14], first: () => (kind() === 'eurodragon' ? [kindle, 2.7, 1] : null), acts: () => [[feed('tear', 21), 9, 1]], after: () => [once(clips().lick && kind() !== 'eurodragon' ? 'lick' : 'yawn', 3), sit(between(3, 6))] }, // the dragon likes it well done
      fruit: { n: 'bananas', who: APE, mode: 'by', ids: [0, 1], mood: 'food', need: 'hunger', secs: [8, 15], acts: () => [['munch', 3.2, 4], ['sit', [3, 5], 1]], after: () => (kind() === 'monkey' && dice() < 0.5 ? [once('roll', 1.6)] : [pause(0.4)]) },
      nibble: { n: 'cheese', who: 'mouse', mode: 'by', ids: [1, 2], mood: 'food', need: 'hunger', secs: [6, 12], acts: () => [['munch', 3.2, 4], ['wash', 2.8, 1]] },
      cellar: { n: 'cheese', who: 'mouse', mode: 'hole', ids: [0], mood: 'hide', bed: 1.4, secs: [9, 18], hide: { mouse: peep }, acts: () => [[peep, [5, 11], 1], ...(tired() ? [NAP(6)] : [])] },
      wheel: { n: 'wheel', who: 'hamster mouse', mode: 'in', ids: [0], y: 7, mood: 'play', secs: [7, 15], cost: 0.012, like: { hamster: 2 }, acts: () => [[inWheel, [6, 12], 1]], after: () => [once('wash', 2.8)] },
      nest: { n: 'nest', who: `chick rooster hen turkey ostrich mouse hamster`, mode: 'hole', ids: [0], mood: 'rest', bed: 1.4, secs: [10, 22], like: { hen: 1.8, rooster: 0.6 }, hide: { chick: 'sit', mouse: seat0, hamster: seat0, hen: 'sit' }, acts: () => [...(rat() ? [[seat0, [4, 8], 2], ['munch', 3.2, 1], ['wash', 2.8, 1]] : [['sit', [5, 9], 3], ['preen', 2.7, 1], ...(kind() === 'hen' ? [['lay', 4.3, 2, { love: 1 }]] : kind() === 'rooster' ? [['meow', 2.2, 1, { cry: 'crow' }]] : [])]), ...(tired() ? [NAP(7)] : [])] },
      perch: { n: 'fence', who: 'rooster hen peacock', mode: 'on', ids: [0], top: 45, mood: 'show', secs: [8, 16], first: () => (kind() === 'rooster' && dice() < 0.7 ? ['meow', 2.2, 1, { cry: 'crow' }] : null), acts: () => ({ rooster: [['meow', 2.2, 2, { cry: 'crow' }], ['idle', [3, 5], 2], ['preen', 2.7, 1]], hen: [['idle', [3, 5], 2], ['preen', 2.7, 1.4], ['sit', [4, 7], 1]], peacock: [['idle', [4, 7], 2], ['preen', 2.7, 1.4], ['meow', 2, 0.7, { say: 'meow' }]] })[kind()] },
      swing: { n: 'tyre', who: 'monkey chimp', mode: 'on', ids: [0], top: 15, mood: 'play', secs: [9, 19], cost: 0.006, acts: () => [[swinging, [40, 60], 1, { long: 1 }]], after: () => [once(dice() < 0.5 ? 'hop' : 'roll', 1.8)] },
      drum: { n: 'drum', who: APE, mode: 'by', ids: [0, 1], ys: [17, 0], mood: 'play', secs: [7, 14], cost: 0.006, acts: () => [[drumming, [4, 8], 4], ['thump', 2.2, 1]] },
      mirror: { n: 'mirror', who: 'peacock turkey rooster monkey chimp', mode: 'by', ids: [0, 1], mood: 'show', secs: [7, 14], acts: () => (ape() ? [[faces, [5, 8], 3], ['munch', 3.2, 0.5], ['thump', 2.2, 0.7]] : kind() === 'rooster' ? [['pawBoth', 0.7, 2], ['idle', [2, 4], 1.4], ['pawLeft', 0.6, 1.4], ['meow', 2.2, 0.7, { cry: 'crow' }]] : [['show', 3.6, 3], ['preen', 2.7, 1.2], ['idle', [2, 4], 1]]) }, // who is that rooster in there?
      basket: { n: 'basket', who: 'snake', mode: 'hole', ids: [0], mood: 'hide', bed: 1.6, secs: [12, 24], like: { snake: 1.6 }, hide: { snake: 'sit' }, acts: () => [[swayed, [3.6, 7.2], 2.4, { up: 9 }], ['sit', [4, 8], 1.6], ['yawn', 2.2, 0.7], ...(tired() ? [NAP(7)] : [])] },
      jar: { n: 'jar', who: 'octopus', mode: 'hole', ids: [0], mood: 'hide', bed: 1.6, secs: [12, 24], like: { octopus: 1.8 }, hide: { octopus: 'sit' }, acts: () => [['sit', [4, 8], 2, { up: -12 }], ['wave', 3.1, 1.6, { up: 14 }], ['idle', [3, 6], 1.6, { up: 6 }], ...(tired() ? [['sleep', [18, 36], 7, { up: -4 }]] : [])] },
      cloud: { n: 'cloud', who: 'asiandragon unicorn', mode: 'on', ids: [0], mood: 'rest', bed: 1.6, secs: [12, 26], acts: () => [...(kind() === 'unicorn' ? [['sit', [5, 9], 2], ['purr360', 3.2, 1.6], ['shake', 1.1, 0.5]] : [['sit', [5, 9], 2.4], ['idle', [4, 7], 1.4], ['ring', 3, 0.8], ['yawn', 2.2, 0.6]]), ...(tired() ? [NAP(7)] : [])] },
      hoard: { n: 'gold', who: 'eurodragon', mode: 'on', ids: [0], mood: 'rest', bed: 1.8, secs: [14, 28], like: { eurodragon: 1.6 }, acts: () => [['sit', [5, 9], 2.4], [lying, [5, 9], 2], ['yawn', 2.6, 0.8], ['sneeze', 1.5, 0.8], ...(tired() ? [NAP(7)] : [])], guard: 1 },
      fire: { n: 'campfire', who: `${APE} eurodragon`, mode: 'by', ids: [0, 1, 2], own: { eurodragon: [0, 1] }, mood: 'rest', secs: [10, 22], cost: -0.002, first: () => (kind() === 'eurodragon' ? [kindle, 2.7, 1] : null), acts: () => (kind() === 'eurodragon' ? [['sit', [5, 9], 2]] : [[roast, [6, 11], 3], ['munch', 3.2, 0.7], ['sit', [3, 6], 0.6]]) },
    };
    for (const k in JOBS) { const J = JOBS[k]; J.key = k; J.who = set(J.who); J.K = KINDS[J.n]; }
    /* How much each temper cares for what. stay: how long */
    const MOODS = {
      lazy: { rest: 1.9, food: 1.3, play: 0.35, show: 0.6, hide: 1, stay: 1.5 }, playful: { rest: 0.45, food: 0.8, play: 1.9, show: 1.1, hide: 0.7, stay: 0.85 }, curious: { rest: 0.7, food: 0.9, play: 1.4, show: 1.5, hide: 1.1, stay: 0.75 },
      shy: { rest: 1.1, food: 0.9, play: 0.6, show: 0.25, hide: 2.4, stay: 1.2, crowd: 0.35 }, sweet: { rest: 1.2, food: 1.1, play: 1, show: 0.8, hide: 0.6, stay: 1.1, crowd: 1.8 }, grumpy: { rest: 1.3, food: 1.2, play: 0.6, show: 1, hide: 1.4, stay: 1.2, crowd: 0.15 },
    };
    const mood = (m) => { const q = MOODS[S.temper]; return q && q[m] !== undefined ? q[m] : 1; };

    // ---------------------------------------------------------------- places
    const ahead = (J) => { const b = build(), L = clips()._; return b === 'bird' ? L.reach + 2 : ape() || rat() ? 30 : 0; };
    function place(J, id, w) { // its feet, in px, and the way it faces
      const P = w[J.n], Q = SPOTS[J.n][id], u = w.scale; let x, z, a = Q.a; if (Q.p) { [x, z] = Q.p; if (kind() === 'crab') a *= 0.25; } else if (ahead(J) === 30 && abs(Q.a) > 0.5) { const f = Q.a < 0 ? -1 : 1; x = Q.m[0] - f * 40; z = Q.m[1] + 9; a = f * 0.72; } else { const far = J.key === 'claw' ? 38 : ahead(J) || (J.key === 'grubs' ? mouth(5) : mouth(Q.y)).far; x = Q.m[0] - sin(Q.a) * far; z = Q.m[1] - cos(Q.a) * far; } return { x: P.x + x * u, y: P.y + z * u * SE, a };
    }
    // where it comes from, and goes back to: as the place says, or on the other side
    function gate(J, id, w) {
      const P = w[J.n], Q = SPOTS[J.n][id], u = w.scale, G = Q.g; if (!G) return place(J, id, w); const all = [G, ...(J.mode === 'hole' ? [] : [[-G[0], G[1]]])].map(([x, z]) => ({ x: P.x + x * u, y: P.y + z * u * SE })).filter((q) => open(q, w, J.n)).sort((a, b) => hypot(a.x - S.G.x, a.y - S.G.y) - hypot(b.x - S.G.x, b.y - S.G.y)); return all[0] || onFloor({ x: P.x + G[0] * u, y: P.y + G[1] * u * SE }, w);
    }
    const open = (q, w, but) => inside(q, w.box, 4) && !w.blocks.some((b) => b.of !== but && inside(q, b, -14 * w.scale));
    const reachable = (J, id, w) => { const Q = SPOTS[J.n][id]; if (!Q.g) return open(place(J, id, w), w, J.n); const u = w.scale, P = w[J.n]; return [Q.g, ...(J.mode === 'hole' ? [] : [[-Q.g[0], Q.g[1]]])].some(([x, z]) => open({ x: P.x + x * u, y: P.y + z * u * SE }, w, J.n)); };
    const level = (J, id) => (J.ys ? J.ys[id] : J.mode === 'on' ? (J.top === undefined ? J.K.top : J.top) : J.mode === 'hole' ? J.K.bed.y : J.y || 0);
    const vacant = (J, w) => { const mine = (J.own && J.own[kind()]) || J.ids; return mine.filter((id) => !taken(w, J.n).some((o) => o.s === id + 1) && reachable(J, id, w)); };
    const nearest = (J, ids, w, p = S.G) => ids.map((id) => [id, place(J, id, w)]).sort((a, b) => hypot(a[1].x - p.x, a[1].y - p.y) - hypot(b[1].x - p.x, b[1].y - p.y))[0][0];
    const fits = (J) => J.who.has(kind()); let known = {}; const homely = () => { const k = kind() || ''; return known[k] === undefined ? (known[k] = Object.values(JOBS).some(fits) || Object.values(SHOWS).some((Q) => Q.who.has(k))) : known[k]; }; // is there anything here for it?

    // ---------------------------------------------------------------- what is seen of it in there
    const throughHole = (J, P, u, k) => { const f = Home.mouths[J.n]; return !f ? null : (c) => { const x = 240 + P.x - S.A.x, y = 240 + P.y - S.A.y; if (J.n === 'cheese') f(c, x + 16 * (k - 1) * u, y, k * u); else f(c, x, y, u); }; };
    // k: how far in it is. The line goes round it, longer the way it is longer
    function wet(J, u, k, sink) {
      const B = Kit.SPECIES[kind()] || {}, r = J.n === 'mud' ? 'rgba(214,176,132,' : 'rgba(255,255,255,', half = (build() === 'soft' ? 30 : build() === 'crab' ? 30 : 36 + (B.long || 0) * 0.5) * (B.size || 1), slim = min(half, 21), a = abs(sin(S.yaw)), b = abs(cos(S.yaw)), W = hypot(half * a, slim * b), D = hypot(half * b, slim * a) * SE;
      lens.clip = (c) => { const x = 240 + S.G.x - S.A.x, y = 240 + S.G.y - S.A.y; Home.waterline(c, x, y, u, mix(W + 60, W, ss(0, 0.3, k)), mix(D + 60, D, ss(0, 0.3, k))); };
      lens.prop = (c) => { for (let i = 0; i < 3; i++) { const f = frac(S.clock * 0.55 + i / 3), q = 1 + 0.34 * f; c.strokeStyle = r + (0.75 * k * (1 - f)).toFixed(3) + ')'; c.lineWidth = 1.7; c.beginPath(); c.ellipse(0, 0, W * q, D * q, 0, i ? 0.15 : 0, i ? PI - 0.15 : PI); c.stroke(); } };
    }
    const sinkOf = (J) => (J.sink ? J.sink[kind()] || 10 : 0), depth = (J, w) => { const P = w[J.n], q = PITS[J.n]; return q ? 1 - ss(0.72, 1.02, hypot((S.G.x - P.x) / w.scale / q[0], (S.G.y - P.y) / (w.scale * SE) / q[1])) : 0; };

    // ================================================================ one stay at one place
    const stay = (key, id, sec, here, hiding) => { const J = JOBS[key]; return { name: 'haunt', f: key, use: J.n, n: J.n, led: true, cost: J.cost === undefined ? 0.002 : J.cost,
      begin(w) {
        const P = w[J.n]; S.side = id + 1; this.t = this.all = this.in = 0; this.seed = dice() * 9; this.lvl = level(J, id); this.y = here ? this.lvl : 0; this.level = this.y; this.m = mover(); this.gone = !P || taken(w, J.n).some((o) => o.s === id + 1 && (o.d === 'haunt' || o.i < S.me)); if (this.gone) return;
        this.k = here ? 'do' : 'come'; this.at = { x: P.x, y: P.y }; this.foot = { x: P.x / w.scale, z: P.y / (w.scale * SE) }; this.shut = here ? 1 : 0; if (!here || this.m === CRAB) this.m.start(this, w); this.crawls = this.m === WORM && J.mode === 'on'; if (this.crawls) this.high = (x, z) => this.lvl * (1 - ss(0.62, 1.04, hypot(x / (J.K.floor[0] + 14), z / 60)));
        const first = J.first && !hiding && J.first(); this.queue = first ? [first] : [];
      },
      end() { wipe(); }, leave() { if (this.k === 'come') this.gone = true; else this.soon = true; }, to(k, dur) { this.k = k; this.t = 0; if (dur) fadeFrom(dur); },
      next(w) {
        if (this.soon || this.in > sec || S.energy < 0.05 && !this.asleep && J.cost > 0) { this.out(w); return; }
        let all = this.queue.length ? this.queue.splice(0, 1) : hiding && J.hide && J.hide[kind()] ? [[J.hide[kind()], [4, 7], 1, { up: J.mode === 'hole' ? -9 : 0 }]] : J.acts(); if (all.length > 1 && this.A) all = all.filter((a) => a[0] !== this.A.what); const [what, s, , o] = all[+pick(Object.fromEntries(all.map((a, i) => [i, a[2]])))], C = typeof what === 'string' ? clips()[what] : null, n = typeof s === 'number' ? s : between(s[0], s[1]);
        const A = this.A = { what, long: C && !C.loop ? C.duration * max(1, round(n / C.duration)) : n, ...o }; if (what === 'sleep') { const L = clips(); A.sleep = [L.lieDown.duration, L.lieDown.duration + n * nature().nap]; A.long = A.sleep[1] + L.wake.duration; } else A.f = C ? (t) => C.at(t % C.duration) : what; this.said = false; this.to('do', long() ? 0.5 : 0.26);
      },
      out(w) { this.A = null; this.asleep = false; if (J.mode === 'by') { this.done = true; return; } this.back = gate(J, id, w); this.to(J.mode === 'in' || this.crawls ? 'out' : J.n === 'cheese' ? 'out' : 'off', 0.2); if (this.m === WORM) { this.level = this.y; this.m.start(this, w); } else S.legs = 0; },
      leap(a, b, ya, yb) { const f = ss(0, 1, (this.t - 0.2) / 0.46), e = wrap(atan2(b.x - a.x, (b.y - a.y) / SE) - S.yaw); S.G.x = mix(a.x, b.x, f); S.G.y = mix(a.y, b.y, f); if (f < 1 && hypot(b.x - a.x, b.y - a.y) > 8 && !this.keep) S.yaw = wrap(S.yaw + e * min(1, 0.2 * this.t)); this.y = mix(ya, yb, f) + (24 + 0.25 * abs(yb - ya)) * 4 * f * (1 - f); return f > 0 && f < 1 ? aloft(f) : small(f ? 0 : 0.9 * ss(0, 0.17, this.t)); },
      pose(dt, w) {
        const P = w[J.n], u = w.scale; if (!P || this.gone) return null; this.t += dt; this.all += dt; this.rest = 1; this.asleep = false; const dx = P.x - this.at.x, dy = P.y - this.at.y; if (dx || dy) { S.G.x += dx; S.G.y += dy; this.at = { x: P.x, y: P.y }; this.foot = { x: P.x / u, z: P.y / (u * SE) }; if (this.back) this.back = { x: this.back.x + dx, y: this.back.y + dy }; if (this.road) for (const q of this.road) { q.x += dx / u; q.z += dy / (u * SE); } } // all of it goes along if it is moved
        const to = place(J, id, w), jumps = (J.mode === 'on' || J.mode === 'hole' && J.n !== 'cheese') && !this.crawls, v = (hiding ? 210 : 74) * (long() ? 1.15 : 1); let p, y = 0; lens.under = lens.prop = null;
        if (this.k === 'come') {
          if (!this.door) this.door = gate(J, id, w); const step1 = jumps || (J.mode === 'hole' || J.mode === 'by' && SPOTS[J.n][id].g) && !this.past, goal = step1 ? this.door : to, there = this.m.go(this, dt, w, goal, step1 ? atan2(to.x - goal.x, (to.y - goal.y) / SE) : to.a, v); p = this.m.pose(this, w); if (this.m === WORM && !this.crawls) y = 0; if (this.all > 14) return null;
          if (there) { if (jumps) { this.keep = this.m === CRAB; this.to('hop', 0.12); } else if (step1) this.past = true; else this.next(w); }
        } else if (this.k === 'hop') { p = this.leap(this.door, to, 0, this.lvl); y = this.y; if (this.t > 0.7) { S.say = 'thud'; S.legs = 0; this.next(w); } }
        else if (this.k === 'do') {
          if (!this.A) this.next(w); if (this.k === 'do' && this.A) {
            const A = this.A, t = this.t; this.in += dt; if (J.need) S[J.need] = max(0, S[J.need] - dt / 8);
            if (!A.free) { S.G.x += (to.x - S.G.x) * ease(dt, 0.18); S.G.y += (to.y - S.G.y) * ease(dt, 0.18); const e = wrap(to.a - S.yaw); if (this.m !== WORM && !hiding) S.yaw = wrap(S.yaw + clamp(e, -2.6 * dt, 2.6 * dt)); }
            if (A.sleep) { const L = clips(), [a, b] = A.sleep; if (t > a && t < b && (S.energy >= nature().top && t > a + 6 || this.soon)) { A.sleep[1] = t; A.long = t + L.wake.duration; } const z = A.sleep[1]; p = t < a ? L.lieDown.at(t) : t < z ? L.sleep.at((t - a) % L.sleep.duration) : L.wake.at(t - z); this.asleep = t >= a && t < z; }
            else p = A.f(t, this, dt, w); if (A.asleep) this.asleep = true; if (p.serp && J.n === 'cloud') p.serp.cloud = 0; // one is enough
            if (A.up) y += A.up * ss(0, 0.6, t) * (1 - ss(A.long - 0.5, A.long, t));
            if (!this.said && t > 0.1) { this.said = true; if (A.say) S.say = A.say; if (A.cry) { S.say = 'meow'; shout(A.cry); } if (A.love) S.love = 3; } if (this.lit && J.n === 'campfire') using(2);
            this.rest = this.asleep ? 4 : A.free || J.n === 'wheel' || J.n === 'tyre' || J.n === 'drum' ? 1 : t > 0.5 ? 2 : 1; if (t >= A.long || (this.soon || this.in > sec) && t > 1 && !A.sleep && (A.long > 5 && !(A.long < 45 && A.what === swinging)) && (A.what !== swinging || (this.soon = true, (this.slow || 0) > 1.3))) this.next(w); if (this.done) return null;
          } if (!p) { p = stand(); if (this.done) return null; } y += J.mode === 'in' ? this.lvl * ss(0, 0.3, this.in) : this.lvl;
        } else if (this.k === 'off') { p = this.leap(to, this.back, this.lvl, 0); y = this.y; if (this.t > 0.7) { S.legs = 0; S.say = 'thud'; return null; } }
        else { const there = this.m.go(this, dt, w, this.back, S.yaw, 84); p = this.m.pose(this, w); if (J.mode === 'in') y = this.lvl * (1 - ss(0, 0.3, this.t)); if (there || this.t > 6) return null; }
        // what it is standing in or on, and what hides what
        const wetness = J.sink && PITS[J.n] ? depth(J, w) : 0; if (wetness > 0.01) { y -= sinkOf(J) * wetness; wet(J, u, wetness, sinkOf(J)); if (J.n === 'mud' && this.k === 'do' && lens.prop) lens.prop = null; } else if (J.mode !== 'hole') lens.clip = null;
        this.level = y; if (!p.world) p.root.y = (p.root.y || 0) + y; const high = max(0, y), over = J.mode === 'on' && (this.k !== 'come' || this.crawls && high + (this.road ? this.road[0].y : 0) > 2); if (y !== 0 || over) p.shadow = Object.assign({}, p.shadow, { alpha: p.shadow.alpha * (1 - (J.mode === 'hole' && this.k === 'do' ? 1 : wetness > 0 ? wetness : ss(0, 12, high))) });
        if (J.mode === 'hole') {
          const deep = this.k === 'do' || (this.k === 'hop' ? this.t > 0.44 : this.k === 'off' ? this.t < 0.42 : (P.y - S.G.y) / (u * SE) > 8); this.shut = J.n === 'cheese' ? clamp(this.shut + (deep ? dt : -dt) / 0.24, 0, 1) : deep ? 1 : 0; lens.clip = this.shut ? throughHole(J, P, u, mix(2.6, 1, ss(0, 1, this.shut))) : null; S.front = this.shut || this.k !== 'come' ? P.y + 1 : null;
        } else S.front = J.mode === 'on' ? (over ? P.y + 1 : null) : J.mode === 'by' && !SPOTS[J.n][id].p || J.n === 'wheel' ? P.y + 1 : null;
        if (lens.clip && p.fx && p.fx.zzz) { lens.over = { zzz: p.fx.zzz, phase: p.fx.phase }; p.fx = Object.assign({}, p.fx, { zzz: 0 }); } else if (!S.love) lens.over = null; return p;
      } }; };
    const staying = (J) => between(J.secs[0], J.secs[1]) * mood('stay'), rested = (J, k = 1) => { S.haunted[J.key] = S.clock + between(26, 70) * k * (J.mood === 'food' ? 0.8 : 1); };
    const approach = (J, id, hiding) => go((w) => { S.side = id + 1; if (!w[J.n]) return S.H; const by = J.mode === 'by' && !SPOTS[J.n][id].g, q = by ? place(J, id, w) : gate(J, id, w), P = w[J.n], s = q.x < P.x ? -1 : 1, d = by ? 14 : 0; return onFloor({ x: q.x + s * d * w.scale, y: q.y + 3 * w.scale }, w); }, hiding ? 360 : long() ? 100 : 84);
    const visit = (J, id, hiding) => { rested(J); return [approach(J, id, hiding), stay(J.key, id, hiding ? between(8, 15) : staying(J), false, hiding), ...(hiding ? [pause(0.3)] : J.after ? J.after() : [pause(0.4)])]; };

    // ================================================================ what the others hear of it
    // roar, crow, drum: goes out with its card, and each of them makes of it what it likes
    const shout = (what) => { S.louds = (S.louds || 0) + 1; S.loud = what + S.louds; S.loudTill = S.clock + 1.6; };
    const TIMID = set('mouse hamster chick hen rooster turkey peacock goat sheep pig monkey crab octopus ostrich corgi poodle dachshund'), DANCE = { snake: ['charm', 3.6], hen: ['show', 3.6], chick: ['show', 3.6], rooster: ['show', 3.6], turkey: ['show', 3.6], peacock: ['show', 3.6], ostrich: ['show', 3.6], monkey: ['hop', 1.8], chimp: ['hop', 1.8], goat: ['hop', 1.8], sheep: ['hop', 1.8], horse: ['purr360', 3.2], unicorn: ['purr360', 3.2], octopus: ['purr360', 3.2], crab: ['purr360', 3.4], mouse: ['hop', 1.8], hamster: ['hop', 1.8], pig: ['hop', 1.8], corgi: ['purr360', 3], poodle: ['purr360', 3], husky: ['howl', 3], asiandragon: ['ring', 3] };
    // somewhere to hide, if there is any: it runs there and stays until it is over
    function refuge(w) { for (const k in JOBS) { const J = JOBS[k]; if (!J.hide || !J.hide[kind()] || !fits(J) || !w[J.n]) continue; const ids = vacant(J, w); if (ids.length && span(w[J.n], S.G, w) < 900) return visit(J, nearest(J, ids, w), true); } return null; }
    function hears(w) {
      const T = S.task, asleep = T && (T.name === 'nap' || T.asleep), busy = T && (T.led || T.firm) || S.plan.some((q) => q.led || q.firm);
      for (const o of w.others) {
        if (!o.e || S.ears[o.i] === o.e) continue; S.ears[o.i] = o.e; const d = span(o, S.G, w), what = o.e.replace(/\d+$/, ''), see = (q) => q.others.find((f) => f.i === o.i);
        if (what === 'crow' && asleep && d < 1500 && dice() < 0.8) { S.energy = max(S.energy, 0.5 * nature().top); if (T.led) T.leave(); else { forget(); act(null); later(pause(0.25), clips().stretch ? once('stretch', 2.4) : wake()); } return; } // up, all of you
        if (busy || asleep || S.pal) continue;
        if (what === 'roar' && d < 620 && (kind() ? TIMID.has(kind()) : S.temper === 'shy')) { S.wary = S.clock + 3; forget(); act(null); later(...(refuge(w) || [away(o, 280, 380), pause(0.8)])); return; }
        if (what === 'roar' && d < 620 && !kind() && dice() < 0.6) { forget(); act(null); later(watch(see, between(1.4, 2.6))); return; }
        if (what === 'drum' && d < 640 && DANCE[kind()] && dice() < 0.55 * mood('play')) { const [c, s] = DANCE[kind()]; if (!clips()[c]) continue; S.ears[o.i] = o.e; forget(); act(null); later(once(c, s), ...(dice() < 0.4 ? [once(c, s)] : []), pause(0.3)); return; }
      }
    }

    // ================================================================ over the fence
    const runUp = (w, n, all) => { const P = w[n], u = w.scale, first = S.G.x < P.x ? 1 : -1; for (const L of all) for (const d of [first, -first]) { const a = { x: P.x - d * L * u, y: P.y + 2 }, b = { x: P.x + d * L * 0.92 * u, y: P.y + 2 }; if (inside(a, w.box, 6) && inside(b, w.box, 6) && !w.blocks.some((q) => q.of !== n && (inside(a, q) || cuts(a, b, q))) && !w.folk.some((q) => cuts(a, b, q))) return { d, L, a, b }; } return null; };
    const vault = () => ({ name: 'haunt', f: 'vault', use: 'fence', led: true, cost: 0.02, end: wipe, leave() { if (this.k === 'come') this.gone = true; }, begin(w) { S.side = 1; this.E = w.fence && runUp(w, 'fence', [200, 170, 145]); this.gone = !this.E || taken(w, 'fence').some((o) => o.d === 'haunt'); this.k = 'come'; this.t = this.all = 0; this.v = 60; this.at = w.fence && { ...w.fence }; },
      pose(dt, w) {
        const P = w.fence, E = this.E, u = w.scale; if (this.gone || !P || hypot(P.x - this.at.x, P.y - this.at.y) > 6) return null; this.t += dt; this.all += dt; const L = clips()._, face = E.d * PI / 2; if (this.k === 'come') { if (amble(dt, w, E.a, face, 92)) { this.k = 'run'; this.t = 0; fadeFrom(0.16); } return this.all > 14 ? null : gait(); }
        const left = (P.x - S.G.x) * E.d / u; S.yaw = wrap(S.yaw + clamp(wrap(face - S.yaw), -6 * dt, 6 * dt)); this.v = this.k === 'slow' ? max(26, this.v - 420 * dt) : min(kind() === 'horse' || kind() === 'unicorn' ? 370 : 310, this.v + 760 * dt); S.G.x += E.d * this.v * dt * u; S.pace = this.v; S.legs = 1; S.ph += this.v / L.stride.run * dt; let p, y = 0;
        if (this.k === 'run' && left < 58) { this.k = 'jump'; this.x0 = left; fadeFrom(0.08); if (kind() === 'sheep') { S.sheep = (S.sheep || 0) % 99 + 1; signal(String(S.sheep), 1.3); } }
        if (this.k === 'jump') { const f = clamp((this.x0 - left) / (this.x0 * 2), 0, 1); y = 66 * 4 * f * (1 - f); p = Mind.blend(L.gait('run', 0.2 + 0.3 * f, S.clock), stand(), 0.2); p.root.pivotY = 26; p.root.pitch = -0.5 * cos(PI * f); for (const l of ['legFL', 'legFR']) { p[l].y += 12 * sin(PI * f); p[l].curl = 0.8 * sin(PI * f); } if (f >= 1) { this.k = 'slow'; S.say = 'thud'; fadeFrom(0.1); } }
        else p = Mind.blend(L.gait('walk', S.ph, S.clock), L.gait('run', S.ph, S.clock), ss(90, 200, this.v)); p.root.y = (p.root.y || 0) + y; p.shadow = Object.assign({}, p.shadow, { alpha: p.shadow.alpha * (1 - 0.6 * ss(0, 50, y)), scale: 1 - 0.2 * ss(0, 66, y) }); S.front = left < 90 && left > -90 ? P.y + 2 : null; return this.k === 'slow' && (this.v < 40 || (S.G.x - E.b.x) * E.d > 0) ? null : p;
      } });

    // ================================================================ after the pearl, through the hoop: the dragon that flies without wings
    const PEARL = 3;
    const pearl = (sec) => ({ name: 'haunt', f: 'pearl', use: 'toy-pearl', keep: true, led: true, cost: 0.006, end: wipe, leave() { this.gone = true; }, begin(w) { this.t = this.all = 0; this.ang = dice() * TAU; this.turn = dice() < 0.5 ? -1 : 1; this.gone = !w.toys.pearl; if (!this.gone) WORM.start(this, w); this.next = between(4, 7); },
      pose(dt, w) {
        const Q = w.toys.pearl, u = w.scale; if (this.gone || !Q || Q.st === 2 && Q.by !== S.me) return null; this.t += dt; this.all += dt; let to, v = 190; const has = S.carry === 'pearl';
        if (has) { if (!this.away) this.away = R.spot(w, 200 * u, 700 * u); to = { ...this.away, h: 26 + 12 * sin(S.clock * 2) }; const H = this.road[0]; if (hypot(to.x - H.x * u, to.y - H.z * u * SE) < 40 * u || this.t > 5) { const a = this.dir; course.loose(w, sin(a) * 260 * u, cos(a) * 260 * u * SE, 240 * u); this.away = null; this.t = 0; this.next = between(3, 6); S.love = 2; } }
        else { // round and round it, above and below
          const H = this.road[0], far = hypot(Q.x / u - H.x, (Q.y / SE) / u - H.z), free = Q.st === 0 && hypot(Q.vx, Q.vy) < 60; if (far > 120) { to = { x: Q.x, y: Q.y, h: max(0, Q.h / u - 40) }; v = 250; this.ang = atan2(H.x - Q.x / u, H.z - Q.y / (u * SE)); this.t = min(this.t, 0.5); }
          else { this.ang += this.turn * 3 * dt; to = { x: Q.x + sin(this.ang) * 54 * u, y: Q.y + cos(this.ang) * 54 * u * SE, h: max(0, Q.h / u - 42 + 20 * sin(this.ang * 1.5)) }; }
          if (free && this.t > this.next) { to = { x: Q.x, y: Q.y, h: max(0, Q.h / u - 42) }; v = 220; if (far < 26) { course.take('pearl', w); S.say = 'tap'; this.t = 0; } else if (this.t > this.next + 4) { this.t = 0; } }
          if (this.all > sec && Q.st === 0) return null; if (Q.st === 1 && this.all > sec + 20) return null;
        }
        WORM.go(this, dt, w, to, 0, v); return WORM.pose(this, w);
      } });
    const threading = () => ({ name: 'haunt', f: 'hoop', use: 'hoop', led: true, cost: 0.012, end: wipe, leave() { this.gone = true; }, begin(w) { S.side = 1; this.E = w.hoop && runUp(w, 'hoop', [190, 160]); this.gone = !this.E || taken(w, 'hoop').some((o) => o.d === 'haunt'); this.i = 0; this.all = 0; this.at = w.hoop && { ...w.hoop }; if (!this.gone) WORM.start(this, w); },
      pose(dt, w) {
        const P = w.hoop, E = this.E, u = w.scale, H = KINDS.hoop.mid - 40; if (this.gone || !P || hypot(P.x - this.at.x, P.y - this.at.y) > 6) return null; this.all += dt; const q = (x, z, h) => ({ x: P.x + E.d * x * u, y: P.y + z * u * SE, h }), way = [q(-E.L, 20, 24), q(-80, 0, H), q(0, 0, H), q(90, 0, H), q(E.L * 0.8, 24, H * 0.6), q(E.L * 0.86, 44, 0)], to = way[this.i], h = this.road[0];
        WORM.go(this, dt, w, to, 0, this.i ? 210 : 170); if (hypot(to.x / u - h.x, to.y / (u * SE) - h.z) < (this.i === 2 ? 14 : 30)) { if (this.i === 2) { S.love = 2.4; S.say = 'purr'; } if (++this.i >= way.length) return null; } if (this.all > 30) return null; ringed(P, w); return WORM.pose(this, w);
      } });
    const ringed = (P, w) => { S.front = P.y + 1; lens.prop = (c) => { c.save(); c.translate((P.x - S.G.x) / w.scale, (P.y - S.G.y) / w.scale); Home.ring(c, normHex(w.tint, '#C23A54'), true); c.restore(); }; };

    // ================================================================ along a course: whatever has an engine, and the dragon that has wings
    /* steps: { W: a way, top, end: how fast, air(s, long): 0 on the ground .. 1 flying, high(s, long): units higher than that, beep: where it sounds its horn }
       or { c: a clip, sec, say, up } or { sleep: seconds } */
    const { units, bend, straight, way, roll, car, last } = course, hereIs = (w) => Object.assign(units(S.G, w), { a: S.yaw });
    const arc = (A, r, turn) => { const all = [], n = max(8, round(abs(turn) * 12)), s = turn < 0 ? -1 : 1, cx = A.x + s * r * cos(A.a), cz = A.z - s * r * sin(A.a); for (let i = 1; i <= n; i++) { const a = A.a + turn * i / n; all.push({ x: cx - s * r * cos(a), z: cz + s * r * sin(a), a }); } return all; };
    const within = (W, w, but, air) => W.p.every((q) => { const s = { x: q.x * w.scale, y: q.z * w.scale * SE }; return inside(s, w.box, 6) && (air || !w.blocks.some((b) => b.of !== but && inside(s, b))); });
    const lane = (w, B, but, air) => { const A = hereIs(w); for (const k of [0.42, 0.62, 0.85, 0.3, 1.1]) { const W = way(bend(A, B, false, k)); if (within(W, w, but, air)) return W; } return null; };
    const tour = (key, n, make) => ({ name: 'haunt', f: key, use: n, led: true, cost: 0.005, end() { wipe(); }, leave() { this.gone = true; },
      begin(w) { S.side = 1; this.at = w[n] && { ...w[n] }; const E = w[n] && make(w); this.gone = !E || taken(w, n).some((o) => o.d === 'haunt'); this.steps = E || []; this.i = -1; this.D = { v: 40, s: 0 }; this.next(); },
      next() { const Q = this.Q = this.steps[++this.i]; this.t = 0; if (!Q) return; if (Q.W) { this.D.way = Q.W; this.D.s = 0; Q.W.i = 0; } else { this.D.v = 0; fadeFrom(0.4); } this.said = false; },
      pose(dt, w) {
        const P = w[n], L = clips(), u = w.scale; if (this.gone || !P || !this.Q || hypot(P.x - this.at.x, P.y - this.at.y) > 6) return null; const Q = this.Q, D = this.D; this.t += dt; this.asleep = false; this.rest = 1; this.cost = 0.005; let p, over; S.front = null; lens.prop = null;
        if (Q.W) {
          over = roll(dt, w, D, Q.top, false, Q.end || 0); if (Q.end === 0 && D.v < 12 && Q.W.long - D.s < 3) over = true; p = L._.land !== undefined ? car(dt, D, false) : Mind.blend(L._.gait('walk', S.ph, S.clock), L._.gait('run', S.ph, S.clock), Q.air ? Q.air(D.s, Q.W.long) : 0); if (L._.land === undefined) S.ph += D.v / L._.stride.walk * dt;
          if (p.veh && L._.air) p.veh.fly = Q.air ? Q.air(D.s, Q.W.long) : 1; if (Q.high) p.root.y = (p.root.y || 0) + Q.high(D.s, Q.W.long); if (Q.spin && p.veh) p.veh.roll += Q.spin(D.s, Q.W.long); if (Q.beep !== undefined && !this.said && D.s > Q.beep * Q.W.long) { this.said = true; S.say = 'meow'; S.love = Q.love || 0; } if (Q.ring) ringed(P, w); if (L._.air || !p.veh) p.shadow = Object.assign({}, p.shadow, { alpha: p.shadow.alpha * (1 - 0.65 * ss(0, 70, p.root.y || 0)) });
        } else if (Q.sleep) { const a = L.lieDown.duration, n2 = Q.sleep; this.asleep = this.t > a && this.t < a + n2; this.cost = this.asleep ? -0.022 : 0; p = this.t < a ? L.lieDown.at(this.t) : this.t < a + n2 ? L.sleep.at((this.t - a) % L.sleep.duration) : L.wake.at(min(L.wake.duration, this.t - a - n2)); over = this.t > a + n2 + L.wake.duration; if (this.asleep && S.energy >= nature().top && this.t > a + 8 && !Q.tale) Q.sleep = this.t - a; this.rest = this.asleep && !Q.tale ? 4 : 1; }
        else { const C = L[Q.c]; p = Q.f ? Q.f(this.t, Q) : C.at(this.t % C.duration); if (Q.say && !this.said && this.t > 0.1) { this.said = true; S.say = Q.say; } over = this.t > Q.sec; this.rest = Q.f || !C.loop ? 1 : 2; }
        S.yaw = wrap(S.yaw); if (Q.behind) S.front = P.y - 1; if (over) this.next(); return p;
      } });
    const flat = (P, w) => units(P, w);
    // off it goes, round, and down again
    const flight = (w) => {
      const P = flat(w.runway, w), first = S.G.x < w.runway.x ? 1 : -1; for (const d of [first, -first]) { const A = { x: P.x - d * 205, z: P.z, a: d * PI / 2 }, on = lane(w, A, 'runway', true); if (!on) continue; const rest = tired() ? [{ sleep: between(18, 34) }] : [{ c: 'sit', sec: between(4, 9) }];
        for (const r of [96, 78, 62]) for (const s of [-1, 1]) { const a = straight(A, 400), b = arc(last(a), r, s * PI), c = straight(last(b), 400), e = arc(last(c), r, s * PI), f = straight(last(e), 330), W = way(a, b, c, e, f); if (within(W, w, 'runway', true)) return [{ W: on, top: 170, end: 0, air: (q, l) => 1 - ss(l - 90, l - 12, q) }, { c: 'rev', sec: 1.5, say: 'meow' }, { W, top: 330, end: 0, air: (q, l) => ss(150, 250, q) * (1 - ss(l - 330, l - 230, q)), high: (q, l) => 40 * ss(190, 420, q) * (1 - ss(l - 560, l - 290, q)) }, ...rest]; }
        const W = way(straight(A, 410)); return [{ W: on, top: 170, end: 0, air: (q, l) => 1 - ss(l - 90, l - 12, q) }, { c: 'rev', sec: 1.5, say: 'meow' }, { W, top: 300, end: 0, air: (q) => hump(q, 100, 170, 250, 330), high: (q) => 26 * hump(q, 120, 200, 220, 310) }, ...rest]; } return null;
    };
    const pad = (w) => { const P = flat(w.helipad, w), d = S.G.x < w.helipad.x ? 1 : -1, B = { x: P.x, z: P.z, a: d * 1.15 }, on = lane(w, B, 'helipad', true) || way(straight({ ...hereIs(w), a: atan2(P.x - S.G.x / w.scale, P.z - S.G.y / (w.scale * SE)) }, hypot(P.x - S.G.x / w.scale, P.z - S.G.y / (w.scale * SE)))), L = () => clips(); const hang = (t, down) => { const k = down ? 1 - ss(0, 2.2, t) : ss(0.3, 2.2, t), p = L().walk.at(S.clock % 3.3); p.veh.speed = 0; p.veh.pitch = 0; p.veh.fly = k; p.root.y += 26 * k; return p; };
      return [{ W: on, top: 150, end: 0, high: (q, l) => 26 * ss(0, min(120, l), q) }, { c: 'idle', sec: 2.3, f: (t) => hang(t, true) }, tired() ? { sleep: between(18, 34) } : { c: 'sit', sec: between(5, 10) }, { c: 'rev', sec: 1.5, say: 'meow' }, { c: 'idle', sec: 2.3, f: (t) => hang(t, false) }]; };
    // alongside the pier, and off again
    const moor = (w) => { const P = flat(w.pier, w), first = S.G.x < w.pier.x ? 1 : -1; for (const d of [first, -first]) { const B = { x: P.x - d * 6, z: P.z + 60, a: d * PI / 2 }, on = lane(w, B, 'pier'); if (!on) continue; const off = [arc(B, 150, d * -0.5), arc(B, 150, d * 0.5)].map((q) => way([B], q)).find((W) => within(W, w, 'pier')); return [{ W: on, top: 110, end: 0, beep: 0.6 }, tired() && kind() !== 'titanic' ? { sleep: between(18, 34) } : { c: kind() === 'submarine' ? 'work' : 'sit', sec: between(7, 14) }, { c: 'meow', sec: 1.3, say: 'meow' }, ...(off ? [{ W: off, top: 90, end: 50 }] : [])]; } return null; };
    // round it, once or twice
    function orbit(w, n, r0, turns, more) { const P = flat(w[n], w), A = hereIs(w), near = atan2(A.x - P.x, A.z - P.z); for (const r of [r0, r0 * 0.86]) for (const o of [0, 0.7, -0.7, 1.4, -1.4]) for (const s of [1, -1]) { const q = near + o, T = { x: P.x + sin(q) * r, z: P.z + cos(q) * r, a: q + s * PI / 2 }, ring0 = arc(T, r, s * TAU * turns); if (!within(way([T], ring0), w, n)) continue; const on = lane(w, T, n); if (on) return [{ W: way(on.p, ring0), top: more.top, end: 60, beep: more.beep, love: more.love }]; } return null; }
    const beacon = (w) => orbit(w, 'lighthouse', 122, dice() < 0.5 ? 1 : 1.75, { top: 130, beep: 0.5, love: 2 });
    const berg = (w) => { if (kind() !== 'titanic') return orbit(w, 'iceberg', 142, 1, { top: 92, beep: 0.4 }); const P = flat(w.iceberg, w), first = S.G.x < w.iceberg.x ? 1 : -1; for (const d of [first, -first]) { const B = { x: P.x - d * 148, z: P.z + 26, a: d * PI / 2 }, on = lane(w, B, 'iceberg'); if (on) return [{ W: on, top: 105, end: 0, beep: 0.75 }, { c: 'meow', sec: 1.3, say: 'meow' }, { sleep: clips().sleep.duration, tale: 1 }]; } return null; }; // everybody knows how that goes
    const through = (w) => { // with an engine, or with wings
      const E = runUp(w, 'hoop', [235, 205, 175]); if (!E) return null; const u = w.scale, A = { x: E.a.x / u, z: E.a.y / (u * SE), a: E.d * PI / 2 }, on = lane(w, A, 'hoop', !!clips()._.air), W = way(straight(A, E.L * 1.9)); if (!on) return null; const wings = kind() === 'eurodragon', plane = kind() === 'plane', p = wings ? clips()._.gait('run', 0, 0) : clips().run.at(0), sk = solveStyled(p, activeStyle), H = max(0, KINDS.hoop.mid - (sk.pelvis.y + sk.chest.y) / 2 - 4), up = (s, l) => ss(0, E.L * 0.62, s) * (1 - ss(E.L * 1.3, l - 12, s));
      return [{ W: on, top: wings ? 92 : 150, end: 50 }, { W, top: wings ? 230 : plane ? 300 : 190, end: 60, air: wings ? (s, l) => ss(0, 0.3, up(s, l)) : () => 1, high: (s, l) => H * up(s, l), spin: plane ? (s) => TAU * ss(E.L * 0.5, E.L * 1.5, s) : null, ring: true, beep: 0.62, love: 2.4 }];
    };
    const SHOWS = {
      vault: { n: 'fence', who: set(`${HOOF} ${DOGS}`), mood: 'play', w: { goat: 1.8, horse: 1.6 }, ok: (w) => S.energy > 0.25 && runUp(w, 'fence', [200, 170, 145]), plan: () => [go((w) => { const E = w.fence && runUp(w, 'fence', [200, 170, 145]); return E ? E.a : S.H; }, 120), vault(), ...(kind() === 'sheep' && dice() < 0.6 || kind() === 'goat' && dice() < 0.4 ? [pause(0.3), vault()] : []), ...(dice() < 0.5 ? [once('shake', 1.1)] : [pause(0.4)])] },
      hoop: { n: 'hoop', who: set('asiandragon eurodragon plane helicopter'), mood: 'play', w: {}, ok: (w) => S.energy > 0.2 && (long() ? runUp(w, 'hoop', [190, 160]) : through(w)), plan: () => (long() ? [threading(), pause(0.5)] : [tour('hoop', 'hoop', through), pause(0.4)]) },
      runway: { n: 'runway', who: set('plane'), mood: 'play', w: { plane: 1.8 }, bed: 1.4, ok: flight, plan: () => [tour('runway', 'runway', flight), pause(0.3)] }, helipad: { n: 'helipad', who: set('helicopter'), mood: 'rest', w: { helicopter: 1.8 }, bed: 1.4, ok: pad, plan: () => [tour('helipad', 'helipad', pad), pause(0.2)] },
      moor: { n: 'pier', who: set(SHIP), mood: 'rest', w: {}, bed: 1.4, ok: moor, plan: () => [tour('moor', 'pier', moor), pause(0.2)] }, beacon: { n: 'lighthouse', who: set(SHIP), mood: 'show', w: {}, ok: beacon, plan: () => [tour('beacon', 'lighthouse', beacon)] }, berg: { n: 'iceberg', who: set(SHIP), mood: 'show', w: { titanic: 0.8 }, ok: berg, plan: () => [tour('berg', 'iceberg', berg), pause(0.3)] },
      pearl: { n: 'pearl', who: set('asiandragon'), mood: 'play', w: { asiandragon: 2 }, ok: (w) => S.energy > 0.15 && w.toys.pearl && w.toys.pearl.st === 0, plan: () => [pearl(between(9, 18) * mood('stay')), pause(0.4)] },
    };
    const there = (n, w) => (n === 'pearl' ? w.toys.pearl : w[n] && inside(w[n], w.box, 40 * w.scale));

    // ================================================================ what it would like to do now
    // -> [key, weight, plan]. bed: only where it could sleep
    function options(w, only, bed) {
      const all = [], me = kind(); if (!me) return all;
      for (const k in JOBS) { const J = JOBS[k]; if (!fits(J) || !w[J.n] || only && J.n !== only || !there(J.n, w)) continue; const b = J.bed && (typeof J.bed === 'number' ? J.bed : J.bed[me]); if (bed && !b || !only && !bed && S.clock < (S.haunted[k] || 0)) continue; const ids = vacant(J, w); if (!ids.length) continue;
        const crowd = taken(w, J.n).length, need = J.need ? 0.25 + 2.6 * S[J.need] ** 1.5 : 1, like = (J.like && J.like[me]) || 1; all.push([k, (bed ? b : need * like * mood(J.mood)) * (crowd ? mood('crowd') * 1.2 : 1) * (J.cost > 0.004 && S.energy < 0.25 ? 0.2 : 1), () => visit(J, nearest(J, ids, w))]); }
      for (const k in SHOWS) { const Q = SHOWS[k]; if (!Q.who.has(me) || only && Q.n !== only || !there(Q.n, w) || bed && !Q.bed || !only && !bed && S.clock < (S.haunted[k] || 0) || taken(w, Q.n === 'pearl' ? 'toy-pearl' : Q.n).length || !Q.ok(w)) continue; all.push([k, bed ? Q.bed : (Q.w[me] || 1) * mood(Q.mood), () => { S.haunted[k] = S.clock + between(30, 75); return Q.plan(); }]); }
      return all;
    }
    const choose = (all) => { const k = pick(Object.fromEntries(all.map((o, i) => [i, o[1]]))); return all[+k][2](); };
    const PARENT = { chick: set('hen rooster turkey ostrich'), sheep: set('sheep goat husky corgi'), goat: set('goat sheep'), cow: set('cow dairycow'), dairycow: set('cow dairycow'), mouse: set('mouse hamster'), hamster: set('hamster mouse'), monkey: set('monkey chimp gorilla'), pig: set('pig boar') }, SHOWY = isOne('peacock turkey rooster');
    const EATEN = { goat: 2.4, sheep: 2.4, pig: 2, boar: 1.4, chick: 1.4, hen: 1.8, rooster: 1.6, turkey: 1.8, ostrich: 1.6, horse: 1.2, monkey: 1.6, mouse: 0.8, hamster: 0.8, capybara: 1.4, buffalo: 0.8, cow: 1, dairycow: 1, crab: 0.5, peacock: 1.4, cat: 0.5 };
    const idle = (o) => o.m === 'foot' && !o.z && !o.u && o.p < 0 && !((S.shy[o.i] || 0) > S.clock) && o.d !== 'haunt', kin = (w) => w.others.filter((o) => idle(o) && PARENT[kind()] && PARENT[kind()].has(o.k)), meals = (w) => (big() || kind() === 'snake' ? w.others.filter((o) => idle(o) && EATEN[o.k] && (kind() !== 'snake' || EATEN[o.k] < 1.5 && set('mouse hamster chick hen').has(o.k)) && span(o, S.G, w) < 900) : []);
    function wishes(w) {
      if (!kind()) return {}; const all = options(w), sum = all.reduce((a, o) => a + o[1], 0), like = (n) => (nature().w[n] === undefined ? 1 : nature().w[n]);
      return { haunt: all.length ? min(7.5, 1.4 + 1.5 * sum) : 0, follow: kin(w).length ? (kind() === 'chick' ? 5 : 1.5) * like('trail') : 0, prey: S.energy > 0.35 && S.clock > (S.preyAt || 0) && meals(w).length ? 3.6 * S.energy * like('hunt') : 0, flaunt: SHOWY() && w.others.some(idle) && S.clock > (S.flauntAt || 0) ? 1.6 * mood('show') : 0 };
    }
    // creeps up on it, a rush at the end, and never a hair is harmed
    const stalking = (id) => ({ name: 'prowl', cost: 0.008, begin() { act(null); this.k = 'creep'; this.s = 0; S.pal = { id, game: 'ambush', host: true, n: 0 }; }, end() { S.pal = null; S.preyAt = S.clock + between(25, 60); },
      step(dt, w, t) {
        const o = w.others.find((f) => f.i === id); this.s += dt; if (!o || o.m !== 'foot' || o.z || t > 22) return true; const d = span(o, S.G, w), far = hypot(o.vx, o.vy / SE) > 200 * w.scale; if (this.k === 'done') { S.pace = 0; return this.s > 1.1; } if (far && this.k === 'creep') return true;
        const stop = this.k === 'creep' && frac(t / 2.6) > 0.72; hunt(dt, w, onFloor({ x: o.x + (S.G.x - o.x) * 0.1, y: o.y }, w), stop ? 5 : this.k === 'creep' ? 58 : 470); if (stop) S.pace = 0; if (this.k === 'creep' && d < 170) { this.k = 'rush'; this.s = 0; } if (this.k === 'rush' && (d < 74 || this.s > 1.6)) { if (d < 100) { S.pal.n = 1; S.hit = 3; } this.k = 'done'; this.s = 0; } return false;
      } });
    const MENU = {
      haunt: (w) => { const all = options(w); later(...(all.length ? choose(all) : [pause(0.4)])); },
      follow: (w) => { const all = kin(w).sort((a, b) => span(a, S.G, w) - span(b, S.G, w)); later(all.length ? trail(all[0].i, between(12, 26)) : pause(0.4)); if (kind() === 'chick') later(once('meow', 1.4)); },
      prey: (w) => { const all = meals(w); later(...(all.length ? [stalking(all[+pick(Object.fromEntries(all.map((o, i) => [i, EATEN[o.k] / (0.4 + span(o, S.G, w) / 400)])))].i), once(kind() === 'snake' ? 'yawn' : 'lick', 2.6), pause(0.3)] : [pause(0.4)])); },
      // look at me!
      flaunt: (w) => { S.flauntAt = S.clock + between(25, 60); const all = w.others.filter(idle), o = all[floor(dice() * all.length)]; if (!o) { later(pause(0.4)); return; } later(go((q) => { const f = q.others.find((e) => e.i === o.i) || S.H, s = S.H.x < f.x ? -1 : 1; return onFloor({ x: f.x + s * 104 * q.scale, y: f.y + 8 * q.scale }, q); }, 84), once('show', 3.6), ...(dice() < 0.5 ? [once('meow', 2)] : [once('show', 3.6)]), pause(0.4)); },
    };
    // what is new has to be tried
    function tryOut(n, w) { if (!kind()) return false; const all = options(w, n); if (!all.length) return false; later(...choose(all)); return true; }
    const bed = (w) => { const all = options(w, null, true); return all.length && dice() < 0.88 ? choose(all) : null; };
    // somebody is having a good time over there
    function join(dt, w) {
      if (kind() === 'asiandragon') watchPearl(w); const T = S.task; if (!homely() || !T || T.led || T.firm || T.asleep || T.name === 'nap' || S.pal || S.carry || S.tired || S.plan.some((q) => q.led || q.firm) || dice() > dt * 0.05 * (MOODS[S.temper] && MOODS[S.temper].crowd || 1)) return;
      const o = w.others.find((q) => q.d === 'haunt' && q.m === 'foot' && JOBS[q.f] && fits(JOBS[q.f]) && JOBS[q.f].ids.length > 1 && S.clock > (S.haunted[q.f] || 0) - 20 && span(q, S.G, w) < 700); if (!o || !w[JOBS[o.f].n]) return; const J = JOBS[o.f], ids = vacant(J, w); if (!ids.length) return; forget(); act(null); later(...visit(J, nearest(J, ids, w)));
    }
    // it is being waved about, or has been thrown
    function watchPearl(w) { const Q = w.toys.pearl, k = !Q ? '' : Q.st === 1 ? 'hand' : Q.st === 0 && hypot(Q.vx, Q.vy) > 140 ? 'fly' : '', was = S.pearlWas; S.pearlWas = k; const T = S.task; if (!k || k === was || S.carry || T && (T.f === 'pearl' || T.firm) || T && T.asleep && span(Q, S.G, w) > 200 || dice() > 1.2 * mood('play')) return; const up = [pearl(between(8, 14)), pause(0.4)]; if (T && T.led) { T.leave(true); S.plan = up; } else { forget(); act(null); later(...up); } }

    // ================================================================ put down right on it: see drop() in roam.js
    function seat(w, L, over) {
      if (!kind()) return null; const u = w.scale, WHERE = { hole: 4, on: 3, in: 2, by: 1 }; const box = (n) => { const [l, t, r, b] = KINDS[n].box; return over(n, min(170, (r - l) / 2) * 0.92, -t * 0.95, b + 54); };
      const all = Object.values(JOBS).filter((J) => fits(J) && w[J.n] && box(J.n)).map((J) => [J, ((J.own && J.own[kind()]) || J.ids).filter((id) => !taken(w, J.n).some((o) => o.s === id + 1) && (J.mode !== 'by' || inside(place(J, id, w), w.box, 10)))]).filter((q) => q[1].length).sort((a, b) => hypot(w[a[0].n].x - L.x, w[a[0].n].y - L.y) - hypot(w[b[0].n].x - L.x, w[b[0].n].y - L.y) || WHERE[b[0].mode] - WHERE[a[0].mode]);
      if (all.length) {
        const [J, ids] = all[0], id = nearest(J, ids, w, L), to = place(J, id, w), P = w[J.n], sink = PITS[J.n] ? sinkOf(J) : 0, y = level(J, id) - sink;
        return { n: J.n, x: to.x - P.x, y: to.y - P.y, look: long() ? 0.001 : to.a || 0.001, lift: y, dark: y || sink ? 1 : 0, front: J.mode === 'on' || J.mode === 'hole' ? 1 : null, say: sink ? 'roll' : 'thud', clip: J.mode === 'hole' ? (k, Q, h) => (h < 26 * u || k > 0 ? throughHole(J, Q, u, 1) : null) : sink ? (k, Q, h) => { if (h > 14 * u) return null; S.yaw = S.yaw || 0; wet(J, u, 1, sink); return lens.clip; } : null, go: () => { S.side = id + 1; rested(J); return [stay(J.key, id, max(9, staying(J)), true), ...(J.after ? J.after() : [pause(0.3)])]; } };
      }
      for (const k in SHOWS) { const Q = SHOWS[k]; if (Q.n === 'pearl' || !Q.who.has(kind()) || !w[Q.n] || !box(Q.n) || taken(w, Q.n).length) continue; return { n: Q.n, x: clamp(L.x - w[Q.n].x, -60 * u, 60 * u), y: clamp(L.y - w[Q.n].y, 0, 40 * u), look: S.yaw || 0.001, front: null, go: (q) => (Q.ok(q) ? Q.plan() : [pause(0.4)]) }; }
      return null;
    }
    const guards = (w) => { const T = S.task; if (!T || T.f !== 'hoard' || !T.A || T.asleep || S.clock < (S.guardAt || 0)) return; const o = w.others.find((q) => q.m === 'foot' && span(q, S.G, w) < 150); if (o) { S.guardAt = S.clock + between(9, 18); T.queue.push(['meow', 1.9, 1, { cry: 'roar' }]); if (T.t > 1 && T.A.what !== 'meow') T.next(w); } }; // nobody touches the gold
    const voice = () => { if (kind() === 'lion') shout('roar'); else if (kind() === 'rooster') shout('crow'); };
    return { MENU, wishes, tryOut, join, seat, bed, hears, refuge, guards, voice, shout, JOBS, SHOWS, SPOTS, options, homely, TIMID };
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
