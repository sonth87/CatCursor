'use strict';
/* How vehicles.js moves. It rolls the way it points and no other: the front goes where the wheels are turned, the back axle only follows, so to
 * get beside itself it has to steer, and what lies inside its turning circle it reaches by backing up first. Only when the pointer is thrown
 * round behind it does the tail swing out. The body hangs on springs over the wheels, and what lies in the back is thrown about by them.
 */
(function (g) {
  const Mind = g.CompanionMind, Cars = g.CatVehicles, Sea = g.CatTitanic; if (!Mind || !Cars) return;
  const { clamp, mix, wrap, frac, ss, hump } = Mind.tools, { sin, cos, abs, min, max, PI, hypot, atan2, pow, floor, sign, exp, sqrt } = Math, TAU = PI * 2, SE = sin(g.CatRig.ELEVATION), CP = g.CatPose, S = g.CritterKit.SPECIES;
  const hash = (n) => frac(sin(n * 91.7 + 3.1) * 43758.5453);
  /* w: how eagerly it goes. lock: how far the wheels turn. axle: from its middle back to the axle that does not steer, in lengths of its front
     lean: into the bend (+) or out of it (-). nose: how far it lifts when it pulls away. rough: how much the road shakes it */
  const WAYS = {
    pickup: { w: 13, lock: 1.0, axle: 0.6, lean: -0.13, nose: 0.1, rough: 1.25 }, motorbike: { w: 15, lock: 1.05, axle: 0.6, lean: 0.62, nose: 0.2, rough: 0.8 },
 vf3: { w: 14, lock: 1.08, axle: 0.66, lean: -0.11, nose: 0.07, rough: 0.9 }, phantom: { w: 10, lock: 0.95, axle: 0.57, lean: -0.05, nose: 0.05, rough: 0.35 },
 truck: { w: 10, lock: 0.98, axle: 0.65, lean: -0.13, nose: 0.07, rough: 1.2 },

    plane: { w: 11, lock: 1.1, axle: 0.3, lean: 0.75, nose: 0.2, rough: 0.25 }, helicopter: { w: 11, lock: 1.4, axle: -0.1, lean: 0.42, nose: -0.32, rough: 0.2 },
    boat: { w: 9.5, lock: 1.1, axle: 0.5, lean: 0.26, nose: 0.2, rough: 0.7 }, submarine: { w: 9, lock: 1.3, axle: 0.1, lean: 0.2, nose: 0.1, rough: 0.2 },
    titanic: { w: 8, lock: 0.85, axle: 0.35, lean: 0.1, nose: 0.05, rough: 0.22, plane: 0.1 }, // plane: how far the bow comes out of the water at speed
  };
  const make = (t) => { const p = CP.make({}); p.veh = Object.assign(Cars.rest(), { t, rotorV: 0, stand: 0 }); p.tail = Object.assign({}, p.tail); return p; };

  // ================================================================ what it does in the studio and when it is asked to
  function clipsOf(name) {
    const B = S[name], W = WAYS[name], land = B.on === 'land', water = B.on === 'water', air = B.on === 'air', deep = B.on === 'deep', bike = name === 'motorbike', tale = name === 'titanic' ? Sea : null, plane = W.plane == null ? 1 : W.plane, works = name === 'submarine', R = B.wheel || 10;
    // the engine turns over
    const run = (t, e = 1) => { const p = make(t), b = p.veh; b.lamp = 0.55 * e; b.y = land ? 0.14 * e * sin(t * 40) : 0; b.smoke = 0.45 * e; b.stand = bike ? 1 : 0; b.lean = bike ? 0.16 : 0; if (water) { b.y = 1.1 * sin(t * 1.9); b.pitch = 0.035 * sin(t * 1.4); b.roll = 0.05 * sin(t * 1.7 + 1); } if (deep) { b.fly = 1; b.y = 2 * sin(t * 1.6); b.pitch = 0.03 * sin(t * 1.3); b.rotor = t * 3 * e; } if (air) { b.rotor = t * 9 * e; b.rotorV = 0.25 * e; } return p; };
    const idle = (t) => { const p = run(t), b = p.veh; if (works && !air) b.arm = 0.16 * hump(t % 7, 1.5, 2.6, 4, 5.4); if (land && !bike) b.steer = 0.3 * hump(t % 7, 5.4, 5.9, 6.2, 6.8); return p; };
    // the road under it, its springs and its load; ph turns of the wheel
    const gait = (n, ph, t) => {
      const p = make(t), b = p.veh, v = n === 'run' ? 1 : 0.42, k = W.rough * v; b.speed = v; b.lamp = 0.8; b.spin = ph * TAU; b.smoke = 0.35 + 0.3 * v; b.rotorV = 1; b.rotor = t * 23;
      const bump = abs(sin(t * 7.3)) * 0.6 + 0.4 * sin(t * 13.1) * sin(t * 5.3); b.y = (land ? 1.5 : 0.7) * k * bump ; b.pitch = 0.035 * k * sin(t * 7.3 + 0.8); b.roll = 0.035 * k * sin(t * 5.3);
      for (let i = 0; i < 6; i++) b['l' + i] = 6.4 * k * pow(abs(sin(t * (6.1 + 0.5 * i) + i * 1.9)), 1.6) * (0.55 + 0.45 * sin(t * 1.7 + i));
      if (land && !bike) b.steer = 0.16 * sin(t * 1.9) * (1.4 - v); if (bike) { b.lean = 0.24 * sin(t * 1.9); b.steer = 0.2 * sin(t * 1.9 + 0.5); b.roll = 0; }
      if (air || deep) { b.fly = 1; b.y = 2 * sin(t * 2.3); b.roll = W.lean * 0.35 * sin(t * 1.6); b.pitch = name === 'helicopter' ? -0.24 * v : 0.05 * sin(t * 2.3); }
      if (water) { b.pitch = (0.17 * v + 0.05 * sin(t * 8.6)) * plane; b.y = (2.4 * v + 1.6 * v * abs(sin(t * 4.3))) * plane; b.roll = 0.07 * sin(t * 2.6); } return p;
    };
    const jump = (p, e, land2) => { const b = p.veh; p.root.y += 20 * e; b.y -= 4 * land2; b.pitch += 0.12 * e; for (let i = 0; i < 6; i++) b['l' + i] += 9 * e * (0.6 + 0.4 * hash(i)); };
    const side = (p, s, e, t) => { const b = p.veh, on = frac(t * 5) < 0.55 ? e : 0; b[s > 0 ? 'left' : 'right'] = on; b.steer = s * 0.5 * e; if (bike) { b.lean = mix(b.lean, -0.2 * s, 0); } else b.roll += (air ? 1 : 0.6) * 0.16 * s * e; if (works) b.arm = max(b.arm, 0.55 * e); };
    const honk = (p, e, t) => { const b = p.veh; b.lamp = e > 0.1 ? 0.6 + 0.4 * sign(sin(t * 24)) * e : b.lamp; b.y += 0.9 * e * abs(sin(t * 17)); p.fx.meow = e; p.fx.loud = 1; };
    const off = (t) => { const p = make(t), b = p.veh; b.y = land ? -1.2 : water ? 0.9 * sin(t * 1.3) : 0; b.roll = water ? 0.045 * sin(t * 1.2) : 0; b.stand = bike ? 1 : 0; b.lean = bike ? 0.2 : 0; if (deep) { b.fly = 0.15; } b.lamp = 0; return p; };
    const asleep = (t) => { const p = off(t); p.eyes.open = 0; p.fx.zzz = 1; p.fx.phase = frac(t / 3.8); return p; };
    const fix = (t) => { const p = run(t), b = p.veh; b.hood = 1; b.arm = works ? 0.5 + 0.4 * sin(t * 2.2) : 0; b.left = b.right = frac(t * 1.6) < 0.5 ? 1 : 0; p.spinner.alpha = 1; p.spinner.phase = frac(t * 1.1); return p; };
    // round and round on the spot, then it does not know which way is ahead
    const spin = (t) => { const e = 1 - ss(1.9, 2.4, t), p = gait('run', t * 4, t), b = p.veh, q = run(t), a = q.veh, o = 1 - ss(3, 3.5, t); p.root.yaw = TAU * 3 * (t < 2.1 ? pow(t / 2.1, 1.1) : 1); b.roll = bike ? 0 : W.lean * 1.1; b.lean = bike ? 0.5 : 0; b.steer = 0.6; b.speed = 0.5; b.smoke = 1; a.roll = bike ? 0 : 0.14 * o * sin(t * 7); a.pitch = 0.08 * o * sin(t * 5.6); q.eyes.dizzy = o > 0.15 ? 1 : 0; q.eyes.phase = t * 5; q.fx.stars = o; q.fx.phase = frac(t / 1.4); return Mind.blend(q, p, e); };
    // up on the back wheels, dancing
    const show = (t) => { const p = gait('walk', t * 1.6, t), b = p.veh, e = 0.5 + 0.5 * sin(t * 5.2); b.speed = 0.2; if (land) { b.pitch = bike ? 0.5 + 0.12 * sin(t * 5) : 0.1 + 0.12 * e; if (!bike) b.y += 3 * e; b.roll = bike ? 0 : 0.1 * sin(t * 7); b.lean = bike ? 0.1 * sin(t * 4) : 0; } else { b.roll = 0.32 * sin(t * 5.2); b.pitch = 0.16 * sin(t * 5.2 + 1); } b.arm = works ? 0.5 + 0.5 * sin(t * 5.2) : 0; b.left = e > 0.5 ? 1 : 0; b.right = 1 - b.left; p.fx.hearts = 1; p.fx.phase = frac(t / 2.4); return p; };
    // wheels spinning in their own smoke
    const burn = (t) => { const p = run(t), b = p.veh; b.stand = 0; b.lean = 0; b.speed = land ? 0.62 : 0.8; b.spin = t * 34; b.smoke = 1; b.lamp = 1; b.y += 0.7 * sin(t * 31); b.pitch = land ? 0.05 + 0.014 * sin(t * 27) : 0.08 * sin(t * 6); b.rotorV = 1; b.rotor = t * 30; b.steer = 0.18 * sin(t * 6); b.fly = air ? 0.7 + 0.3 * sin(t * 3) : b.fly; if (works) b.arm = 0.5 + 0.5 * sin(t * 4); return p; };
    // lifted off its wheels by a hook
    const carry = (p, t) => { const b = p.veh; b.hang = 1; b.stand = 0; b.lean = 0; b.speed = 0; b.pitch = 0.1 * sin(t * 3.1); b.roll = 0.14 * sin(t * 2.6); b.steer = 0.25 * sin(t * 2); if (land) b.spin = 0.6 * sin(t * 2); p.root.y += 14; b.left = b.right = frac(t * 1.8) < 0.5 ? 1 : 0; b.fly = max(b.fly, 0); return p; };
    const start = (t) => { const p = Mind.blend(asleep(t), run(t), ss(0.5, 1, t)), b = p.veh; p.fx.zzz = 0; const e = hump(t, 0.15, 0.3, 0.7, 1.1); b.roll += 0.05 * e * sin(t * 60); b.y += 1.2 * e * abs(sin(t * 38)); b.smoke = max(b.smoke, e); b.lamp = t > 0.75 ? 0.55 : 0; return p; };
    const C = {
      idle: [7, true, idle], walk: [3.3, true, (t) => gait('walk', t * 1.1, t)], run: [3.3, true, (t) => gait('run', t * 3.2, t)], sit: [6, true, (t) => { const p = off(t); p.veh.lamp = 0.3; return p; }], loading: [4, true, fix],
      lieDown: [1.8, false, (t) => { const q = off(t); return Mind.blend(run(t), q, ss(0.2, 1.4, t)); }, 'sleep'], sleep: [7.6, true, asleep], wake: [1.7, false, start, 'idle'],
      pawLeft: [0.6, false, (t) => { const p = run(t); side(p, 1, hump(t, 0, 0.1, 0.36, 0.56), t); return p; }, 'idle'], pawRight: [0.6, false, (t) => { const p = run(t); side(p, -1, hump(t, 0, 0.1, 0.36, 0.56), t); return p; }, 'idle'], pawBoth: [0.8, false, (t) => { const p = run(t); jump(p, hump(t, 0.02, 0.22, 0.26, 0.5), hump(t, 0.44, 0.52, 0.56, 0.78)); return p; }, 'idle'],
      spinFall: [3.6, false, spin, 'idle'], purr360: [3.2, false, (t) => Mind.blend(Mind.blend(run(t), show(t), ss(0, 0.4, t)), run(t), ss(2.8, 3.2, t)), 'idle'], stretch: [4, true, (t) => carry(run(t, 0.4), t)], haul: [4, true, (t) => carry(run(t, 0.4), t)],
      meow: [1.3, false, (t) => { const p = run(t); honk(p, hump(t, 0.02, 0.12, 0.95, 1.2), t); return p; }, 'idle'], roll: [4, true, burn],
      rev: [1.5, false, (t) => { const p = run(t), b = p.veh, e = hump(t, 0, 0.1, 0.35, 0.6) + hump(t, 0.6, 0.7, 1, 1.35); b.smoke = 0.45 + 0.55 * e; b.y += 0.9 * e * sin(t * 52); b.pitch += (land ? 0.05 : 0.03) * e; b.rotor += 2 * e; return p; }],
      work: [4.4, false, (t) => { const p = run(t), b = p.veh, e = hump(t, 0.2, 1.5, 2.8, 4.1); b.arm = works ? e : 0; b.hood = name === 'truck' ? e : 0; if (!works && name !== 'truck') { b.left = b.right = frac(t * 1.7) < 0.5 ? e : 0; b.steer = 0.5 * e * sin(t * 2.6); } return p; }],
    };
    // a ship with a story to tell does not sleep: she lives through it, over and over
    const telling = (t, s, room) => { const p = run(t), b = p.veh, e = Sea.story(s); b.tale = max(s, 1e-3); b.back = e.back * room; b.speed = e.speed; b.lamp = e.lamp; b.smoke = e.smoke; b.pitch = 0.008 * sin(t * 1.4); b.roll = 0.015 * sin(t * 1.1); b.y = 0.35 * sin(t * 1.6); return p; };
    if (tale) { C.sleep = [tale.T.end, true, (t) => telling(t, t, 0.35)]; C.lieDown = [1.5, false, (t) => run(t), 'sleep']; }
    const out = {}; for (const n in C) { const [duration, loop, f, next] = C[n]; out[n] = { duration, loop, next, at: f, pose: (u) => f(u * duration) }; }
    return Object.assign(out, { _: { D: B.D, way: W, R, run, off, side, jump, honk, carry, reach: B.D, antics: ['rev', 'work', 'sit'], land, water, air, deep, bike, works, plane, tale, telling } });
  }

  // ================================================================ on the desktop
  function driver(opts) {
    const o = Object.assign({ x: 0, y: 0, scale: 1, reducedMotion: false }, opts), L = Mind.clips(o.species), K = L._, W = K.way, D = K.D, calm = !!o.reducedMotion, BUSY = { spinFall: 1, purr360: 1 }, REST = { sit: 1, lieDown: 1, sleep: 1 };
    let scale = o.scale, naps = true, awake = false, yaw = o.heading == null ? -PI / 4 : o.heading, yawV = 0, now = 0, t = Math.random() * 3, still = 0, moved = 0, act = null, paw = null, grip = false, gripK = 0, lap = null, gait = 'idle', armed = true, cool = -1e9, lastShake = -1e9, scrollUntil = -1e9, nextAntic = 3.4, dice = floor(Math.random() * 3), shown = null, from = null, fade = 1, fadeT = 0.3, state = 'idle';
    let thrust = 0, wheelAt = 0, drives = false, back = 0, skid = 0, v = 0, side = 0, go = 0, fly = K.deep ? 1 : 0, spin = 0, rotor = 0, rotorV = 0, steer = 0, slip = 0, kick = 0, trail = [], stamp = 0, count = 0, up = 0, told = 0, gone = 0, rise = 0, hit = null;
    // a ship that broke up comes back from below; one that is only damaged is made good on the spot
    const DIVE = K.tale && Sea.RISE.dive, wrecked = () => !calm && told > 0 && Sea.lost(told), tell = (b) => { b.tale = told; b.gone = gone; b.rise = rise; b.hitX = hit ? hit.x - R.x : 0; b.hitZ = hit ? hit.z - R.z : 0; b.hitH = hit ? hit.h : 0; };
    const spring = () => ({ x: 0, v: 0 }), pull = (s, to, w, z, h) => { s.v += (w * w * (to - s.x) - 2 * z * w * s.v) * h; s.x += s.v * h; }, body = { y: spring(), pitch: spring(), roll: spring() }, load = Array.from({ length: 6 }, () => ({ y: 0, v: 0 }));
    const fx = (a) => a / scale, fz = (a) => a / (scale * SE), ptr = { x: o.x, y: o.y }, shake = new g.CatController.Shake(), spot = (H) => ({ x: H.x - D * sin(yaw), z: H.z - D * cos(yaw) }), R = spot({ x: fx(ptr.x), z: fz(ptr.y) }), REAR = D * W.axle, BASE = D + REAR;
    const ease = (d) => { if (shown) { from = shown; fade = 0; fadeT = d; } }, begin = (name, d = 0.35, until) => { act = { name, t: 0, until }; ease(d); }, stop = (d = 0.35) => { if (act) { act = null; ease(d); } }, stir = () => { still = 0; nextAntic = 3.4; if (act && !BUSY[act.name]) stop(0.3); };
    function pointerMove(x, y, ms) {
      if (!isFinite(x) || !isFinite(y)) return; const d = hypot(x - ptr.x, y - ptr.y); ptr.x = x; ptr.y = y; if (!d) return; moved += d; if (moved > 5) { if (act && act.name !== 'meow') stir(); else { still = 0; nextAntic = 3.4; } moved = 0; } if (lap && d > 18) lap = null;
      if (shake.add(x, y, ms)) { const r = shake.read(ms); if (r.n >= 2) lastShake = ms; if (r.kind && armed && ms > cool && !grip && !rise && !wrecked() && !(act && BUSY[act.name])) { armed = false; begin(r.kind === 'hard' ? 'spinFall' : 'purr360', 0.25); } }
    }
    function press(which, x, y, ms) { if (isFinite(x) && isFinite(y)) pointerMove(x, y, ms); if (act && act.name === 'spinFall' || grip) return; if (act) { act = null; ease(0.2); } still = 0; nextAntic = 3.4; paw = { side: which === 'right' || which === 'both' ? which : 'left', t: 0 }; }
    function scroll(dx, dy) { if (!dx && !dy) return; scrollUntil = now + 320; still = 0; if (!act || (act.name !== 'roll' && !BUSY[act.name])) begin('roll', 0.25); }
    function trigger(name) {
      const s = { pawLeft: 'left', pawRight: 'right', pawBoth: 'both' }[name]; if (s) return press(s); if (BUSY[name] && (rise || wrecked())) return; if (name === 'idle') { if (act && !BUSY[act.name]) stir(); return; }
      if (name === 'walk' || name === 'run') { const fast = name === 'run' && !calm, r = clamp((190 / scale - D) / 2, 18, fast ? 80 : 44); act = null; ease(0.2); still = 0; lap = { t: 0, r, dur: TAU * r / (fast ? 300 : 100) }; return; }
      if (K.tale && (name === 'sleep' || name === 'lieDown')) { act = null; lap = null; paw = null; still = max(still, 60); return; } if (!L[name]) return; lap = null; paw = null; still = 0; begin(name, 0.35, name === 'roll' ? now + 2200 : name === 'loading' ? now + 4000 : name === 'stretch' ? now + 2400 : name === 'sit' ? now + 6000 : 0);
    }
    // where the pointer is from its nose: f ahead, l to its left
    const ahead = (H) => { const x = H.x - R.x - D * sin(yaw), z = H.z - R.z - D * cos(yaw); return { f: x * sin(yaw) + z * cos(yaw), l: x * cos(yaw) - z * sin(yaw) }; };
    const wants = (p) => p.f > (drives ? 3 : 9) || p.f < (drives ? -8 : -20) || abs(p.l) > (drives ? 18 : 24), far = () => wants(ahead({ x: fx(ptr.x), z: fz(ptr.y) }));
    // the nose is moved by f and l, the axle behind it rolls after it and never sideways
    function tow(f, l) { const bx = R.x - REAR * sin(yaw), bz = R.z - REAR * cos(yaw), turn = l / BASE, m = yaw + turn / 2; yaw = wrap(yaw + turn); R.x = bx + f * sin(m) + REAR * sin(yaw); R.z = bz + f * cos(m) + REAR * cos(yaw); return turn; }
    function travel(h) {
      const H = { x: fx(ptr.x), z: fz(ptr.y) }; if (lap) { lap.t += h; const u = lap.t / lap.dur; if (u >= 1) lap = null; else { const a = TAU * u; H.x += lap.r * sin(a); H.z += lap.r * (1 - cos(a)); } }
      const busy = act && (BUSY[act.name] || REST[act.name] || act.name === 'roll'), p = ahead(H), dist = hypot(p.f, p.l), dir = atan2(p.l, p.f); drives = !busy && wants(p);
      // inside its own turning circle? then back out, wheels the other way, until the pointer lies ahead
      const lock = W.lock, rope = max(10, min(80, 150 / scale - D)), hurry = ss(0.3, 1, dist / rope), s = p.l < 0 ? -1 : 1, inside = hypot(abs(p.l) - BASE / Math.tan(lock), p.f + BASE) - BASE / sin(lock); back = drives && (back > 0 ? inside < 12 && (p.f < 2 || abs(p.l) > 14) && back < 1.1 : p.f < 4 && inside < -4 || p.f < -20 && dist < 60) ? back + h : 0;
      const turnTo = !drives ? clamp(dir * 0.5, -0.35, 0.35) * (dist > 8 ? 1 : 0) : back ? (abs(p.l) < 9 ? 0 : -s * lock) : clamp(dir, -lock, lock), k = W.w * 0.62 + 17 * hurry; wheelAt += (turnTo - wheelAt) * (1 - exp(-h * (drives ? 20 : 6)));
      const go = !drives ? 0 : back ? -clamp(dist * 4, 90, 260) : k * dist * (0.55 + 0.45 * max(0, cos(dir - wheelAt))); thrust += (go - thrust) * (1 - exp(-h * (drives ? 15 + 25 * hurry : 18))); let turned = tow(thrust * cos(wheelAt) * h, thrust * sin(wheelAt) * h);
      // no farther from the pointer than the window reaches: on a tow rope then
      const q = ahead(H), far2 = hypot(q.f, q.l), lim = rope; let swing = 0;
      if (far2 > lim) { const c = 1 - lim / far2; if (q.f < 0) { swing = min(abs(atan2(q.l, q.f)), 13 * h) * (q.l < 0 ? -1 : 1); const nx = R.x + D * sin(yaw), nz = R.z + D * cos(yaw); yaw = wrap(yaw + swing); R.x = nx - D * sin(yaw); R.z = nz - D * cos(yaw); const u = ahead(H); R.x += (u.f * sin(yaw) + u.l * cos(yaw)) * c; R.z += (u.f * cos(yaw) - u.l * sin(yaw)) * c; } else turned += tow(q.f * c, q.l * c); }
      skid += ((swing ? 1 : 0) - skid) * (1 - exp(-h * (swing ? 30 : 7))); yawV += ((turned + swing) / h - yawV) * (1 - exp(-h * 24));
    }
    // springs, wheels and load
    function ride(h, v1, side1, a, idleY) {
      const sp = clamp(abs(v1) / 330, 0, 1.2), rough = W.rough * (calm ? 0.4 : 1); spin += (K.land ? v1 / K.R : v1 / 14) * h; rotorV += ((go > 0.02 || fly > 0.05 ? 1 : 0.25) - rotorV) * (1 - exp(-h * 3)); rotor += (K.deep ? 3 + 20 * sp : 5 + 20 * rotorV) * h;
      up -= h; if (up < 0 && sp > 0.08) { up = mix(0.42, 0.2, min(1, sp)) * (0.7 + 0.6 * Math.random()); kick = (0.4 + 0.6 * Math.random()) * sp * rough; body.y.v += 17 * kick; body.pitch.v += 0.8 * kick * (Math.random() - 0.5); if (!K.bike) body.roll.v += 1 * kick * (Math.random() - 0.5); for (const c of load) if (c.y < 1 && Math.random() < 0.8) c.v = max(c.v, 74 * kick * (0.55 + 0.8 * Math.random())); }
      const n = yawV * v1 / 1400, stiff = K.land ? 12 : K.water ? 9 : 6.5; pull(body.y, K.water ? 5 * K.plane * min(1, sp * 1.3) : 0, stiff, 0.34, h); pull(body.pitch, clamp(a / 2600, -1, 1) * W.nose * (K.water ? 0.6 : 1) + (K.water ? 0.17 * K.plane * min(1, sp * 1.4) : W.nose < 0 ? W.nose * min(1, sp) : 0), K.bike ? 9 : 11, 0.36, h);
      pull(body.roll, clamp(n * 1.5, -1, 1) * W.lean, K.bike ? 11 : stiff * 0.62, K.bike ? 0.85 : 0.34, h);
      const drop = max(0, -(body.y.v)) ; for (const c of load) { c.v -= 300 * h; c.y += c.v * h; if (c.y < 0) { c.y = 0; c.v = c.v < -26 ? -0.36 * c.v : 0; } if (drop > 34 && c.y === 0) c.v = drop * 0.5; c.y = min(c.y, 17); }
    }
    function update(dt, ms) {
      now = ms; t += dt; still += dt; moved *= exp(-dt * 3); if (!armed && ms - lastShake > 350) { armed = true; cool = max(cool, ms + 900); }
      const ox = R.x, oz = R.z, m = max(1, Math.ceil(dt / 0.008)), v0 = v; for (let i = 0; i < m; i++) travel(dt / m);
      const vx = (R.x - ox) / dt, vz = (R.z - oz) / dt, along = vx * sin(yaw) + vz * cos(yaw), across = vx * cos(yaw) - vz * sin(yaw), k = 1 - exp(-dt * 16), rolls = along, pace = hypot(vx, vz * 0.8); v += (rolls - v) * k; side += (across - side) * k; slip = max(skid, 0.75 * ss(3.2, 6, abs(yawV)) * ss(260, 480, pace)); if (pace > 30 && lap) still = 0;
      for (let i = 0; i < m; i++) ride(dt / m, v, side, clamp((v - v0) / dt, -4000, 4000));
      if (act) { act.t += dt; const C = L[act.name]; if (act.name === 'roll' && !act.until && ms > scrollUntil || act.until && ms > act.until) stop(0.35); else if (!C.loop && act.t >= C.duration) { const b = BUSY[act.name]; if (C.next === 'sleep') begin('sleep', 0.4); else stop(0.25); if (b) cool = ms + 1200; } else if (!BUSY[act.name] && far()) stir(); }
      else if (!K.tale && !grip && !paw && !lap && !awake && pace < 25) { if (naps && still > 11) begin('lieDown', 0.4); else if (still > nextAntic) { const A = K.antics; dice = (dice + 1) % A.length; const n = calm ? 'sit' : A[dice]; begin(n, 0.35, n === 'sit' ? ms + 3400 : 0); nextAntic = still + 5.4; } }
      gait = pace > (gait === 'run' ? 130 : 185) ? 'run' : pace > (gait === 'idle' ? 24 : 12) ? 'walk' : 'idle'; const moving = gait !== 'idle' && !grip; go += ((moving ? 1 : 0) - go) * (1 - exp(-dt * (moving ? 14 : 5))); const lift = moving || still < 0.9 ? 1 : 0; fly += ((K.deep ? 1 : K.air ? (act && REST[act.name] ? 0 : lift) : 0) - fly) * (1 - exp(-dt * (lift ? 6 : 2.6)));
      if (K.tale) {
        if (grip) { if (wrecked()) told = gone = 0; rise = 0; } else if (rise) { const was = rise; rise += dt; if (was < Sea.RISE.hit && rise >= Sea.RISE.hit) hit = { x: R.x, z: R.z, h: yaw || 1e-6 }; if (rise >= Sea.RISE.end) { rise = 0; hit = null; } }
        if (naps && !act && !grip && !paw && !lap && !awake && !gone && !rise && pace < 25 && still > 3) told += dt; else if (told) { if (!gone && wrecked()) rise = Sea.story(told).ship > 0 ? 1e-3 : DIVE; gone += dt / 0.8; if (gone >= 1) told = gone = 0; }
      }
      gripK += ((grip ? 1 : 0) - gripK) * (1 - exp(-dt * 10)); const turnIn = clamp(wheelAt * (K.bike ? 0.45 : 0.62), -0.6, 0.6); steer += (turnIn - steer) * (1 - exp(-dt * 13));
      // where it has been, for dust, foam, bubbles and vapour
      const lifeT = K.water ? 1.15 : K.air ? 0.85 : 0.75; stamp += dt; while (trail.length && ms - trail[trail.length - 1].born > lifeT * 1000) trail.pop(); const lastOne = trail[0]; if (pace > 26 && !grip && (!lastOne || hypot(lastOne.x - R.x, lastOne.z - R.z) > 9 || stamp > 0.07)) { stamp = 0; trail.unshift({ x: R.x, z: R.z, born: ms, h: yaw, s: clamp(pace / 420, 0.12, 1), k: K.land ? slip : 0, n: ++count }); if (trail.length > 48) trail.pop(); }
      let p, s = gait; if (act) { p = L[act.name].at(act.t); p.root.yaw = yaw + (p.root.yaw || 0); s = L[act.name].next === undefined && !L[act.name].loop ? 'idle' : act.name; } else { p = L.idle.at(t); p.root.yaw = yaw; }
      const b = p.veh; b.t = t; if (!act || !L[act.name].loop && !BUSY[act.name]) { b.spin = spin; b.rotor = rotor; b.rotorV = rotorV; b.steer = clamp(b.steer * (1 - go) + steer, -0.7, 0.7); b.stand *= 1 - go; b.arm *= 1 - go; b.lean *= 1 - go; b.speed = max(b.speed, clamp(abs(v) / 420, 0, 1) * go); b.lamp = mix(b.lamp, 0.9, go); b.smoke = max(b.smoke, 0.45 * go + clamp((v - v0) / dt / 2600, 0, 0.6)); if (K.air) b.fly = fly;
        b.y = b.y * (1 - go) + body.y.x; b.pitch = b.pitch * (1 - go) + body.pitch.x; if (K.bike) b.lean += body.roll.x; else b.roll = b.roll * (1 - go) + body.roll.x; load.forEach((c, i) => { b['l' + i] += c.y; }); }
      if (told) { // dropped back only as far as the window goes; when the pointer calls, all of it fades and she is whole again
        const q = K.telling(t, told, clamp(212 / scale - 2 * D, 0, 34) / 34), e = 1 - ss(0, 1, gone), h = q.veh; b.tale = h.tale; b.gone = gone; b.back = h.back * e; if (!gone) s = 'sleep'; b.speed = max(b.speed, h.speed * e); b.lamp = mix(b.lamp, h.lamp, e); b.smoke = mix(b.smoke, h.smoke, e); for (const c of ['y', 'pitch', 'roll']) b[c] = mix(b[c], h[c], e);
      }
      if (paw) { paw.t += dt; const T = paw.t; s = { left: 'pawLeft', right: 'pawRight', both: 'pawBoth' }[paw.side]; if (paw.side === 'both') { K.jump(p, hump(T, 0.02, 0.2, 0.24, 0.42), hump(T, 0.38, 0.46, 0.5, 0.66)); if (T > 0.4 && !paw.hit) { paw.hit = 1; body.y.v -= 44; for (const c of load) c.v = 60 + 40 * Math.random(); } } else K.side(p, paw.side === 'left' ? 1 : -1, hump(T, 0, 0.09, 0.4, 0.55), T); if (T > (paw.side === 'both' ? 0.66 : 0.55)) paw = null; }
      if (grip || gripK > 0.02) { if (grip) s = 'stretch'; const q = K.carry(K.run(t, 0.4), t); q.root.yaw = p.root.yaw; q.veh.spin = b.spin; q.veh.roll += clamp(-side / 900, -0.4, 0.4); q.veh.pitch += clamp(-along / 1000, -0.4, 0.4) * 0.8; p = gripK > 0.98 ? q : Mind.blend(p, q, gripK); }
      if (K.tale) tell(p.veh);
      if (from) { fade += dt / fadeT; if (fade >= 1) from = null; else { const keep = p.veh.spin, keepR = p.veh.rotor; p = Mind.blend(from, p, ss(0, 1, fade)); p.veh.spin = keep; p.veh.rotor = keepR; p.veh.t = t; if (K.tale) tell(p.veh); } } shown = p;
      const out = {}; for (const c in p) out[c] = Object.assign({}, p[c]); const px = fx(ptr.x), pz = fz(ptr.y), edge = 190 / scale; if (!act || !L[act.name].loop && !BUSY[act.name]) out.veh.trail = trail.map((e) => ({ x: e.x - R.x, z: e.z - R.z, a: (ms - e.born) / 1000 / lifeT, h: e.h, s: e.s, k: e.k, n: e.n, f: 1 - ss(edge * 0.75, edge, max(abs(e.x - px), abs(e.z - pz) * SE)) }));
      state = s; return { pose: out, x: R.x * scale, y: R.z * scale * SE, scale, state: s, yaw, grip: grip ? 1 : 0 };
    }
    return { critter: true, species: o.species, pointerMove, press, scroll, trigger, update, grab() { if (act && act.name === 'spinFall') return false; act = null; paw = null; lap = null; grip = true; return true; }, drop() { if (grip) { grip = false; still = 0; body.y.v -= 60; for (const c of load) c.v = 50 + 50 * Math.random(); } }, setNaps(q) { naps = !!q; }, setAwake(q) { awake = !!q; if (awake && act && REST[act.name]) stir(); },
      setScale(q) { if (!(q > 0) || q === scale) return; const ax = fx(ptr.x), az = fz(ptr.y); scale = q; R.x += fx(ptr.x) - ax; R.z += fz(ptr.y) - az; trail = []; },
      // how far she is under or coming up, to be handed to the one that takes her place when the pointer leaps
      get below() { return rise || (K.tale && wrecked() ? DIVE : 0); }, surface(q) { if (K.tale && !calm) { rise = max(q, DIVE); if (rise > Sea.RISE.hit) hit = { x: R.x, z: R.z, h: yaw || 1e-6 }; } }, get state() { return state; } };
  }
  Mind.add(Cars.names, clipsOf, driver);
  if (typeof module !== 'undefined') module.exports = Mind;
})(typeof globalThis !== 'undefined' ? globalThis : window);
