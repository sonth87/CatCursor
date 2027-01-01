'use strict';
/* What is done with the things in dens.js: a part of roam.js, which hands its tools over, like haunts.js and pastimes.js.
 *   perch    up the tower, one platform after the other, to live up there for a while; down again the same way, or in one long leap
 *   bat      the ball that dangles from it, or the feather on its rod: they swing as they are hit
 *   couch    a cat in its round bed, a dog on its cushion: round and round first, and then whatever it feels like
 *   burrow   through the tunnel, or into it to lie in wait: whoever comes past gets a fright
 *   nip      at the catnip. The big cats are no better
 *   mousing  the cat and its cloth mouse     hydrant  news from the other dogs     tugging  the rope, see pairs.js for two at it
 *
 * Nothing here is a fixed programme: at every step it is decided anew what comes next, and as soon as it is somewhere to stay, instincts.js takes over */
(function (g) {
  const { sin, cos, abs, min, max, PI, hypot, atan2, floor, asin } = Math, TAU = PI * 2;
  g.CatPlayground = (R) => {
    const { S, SE, CE, clamp, mix, frac, ss, ease, wrap, Lib, CP, Shape, Home, Mind, Kit, dice, between, pick, later, go, pause, sit, act, fadeFrom, hunt, legs, amble, gait, crouch, onFloor, inside, span, spot, taken, kind, nature, turn, turnTo, prowl, stalk, More, Wits } = R;
    const { TOWER, TUBE, WAND, KINDS } = Home, POSES = g.CatMoves.POSES, M = g.CatMoves.tools, long = Wits.long, kin = () => g.CatMoves.kin(kind()), hump = M.hump, tame = (o) => (nature().w[o] === undefined ? 1 : nature().w[o]);
    const dog = () => kin() === 'dog', cat = () => !kind(), wipe = () => { lens.clip = lens.over = lens.under = lens.prop = null; };
    const at = (P, x, z, w) => ({ x: P.x + x * w.scale, y: P.y + z * SE * w.scale }), there = (n, w, m = 30) => w[n] && inside(w[n], w.box, m * w.scale), sat = (w, n, s) => taken(w, n).some((o) => o.s === s);

    /* A task that leads it by hand at the thing n, from one stage to the next. K: stage -> what it looks like meanwhile, null: that was it.
       this.y: how high it is; this.t: since when it is in this stage. early: as long as it is in one of these it can simply turn round */
    const stages = (name, n, side, K, o = {}) => ({ name, use: n, led: true, cost: 0.002, rest: 1, f: '',
      begin(w) { const P = w[n]; S.side = side; this.t = this.all = this.y = 0; this.seed = floor(dice() * 99); this.k = 'come'; this.gone = !P || taken(w, n).some((q) => q.s === side && (q.d === name || q.i < S.me)); if (this.gone) return; this.at = { x: P.x, y: P.y }; if (o.begin) o.begin(this, w, P); },
      end() { S.o.y -= S.h; S.h = 0; wipe(); }, to(k, dur) { this.k = k; this.t = 0; if (dur) fadeFrom(dur); },
      leave(quick) { if (this.k === 'come') { this.gone = true; return; } this.soon = true; if (this.life) { this.life.left = 0; this.life.seg.till = min(this.life.seg.till, this.life.clock + (quick ? 0 : 0.6)); } },
      pose(dt, w) {
        const P = w[n]; if (!P || this.gone) return null; this.t += dt; this.all += dt; this.rest = 1; const dx = P.x - this.at.x, dy = P.y - this.at.y; if (dx || dy) { for (const q of [S.G, this.gate, this.a, this.b]) if (q) { q.x += dx; q.y += dy; } this.at = { x: P.x, y: P.y }; } // all of it goes along if it is moved
        if (this.k === 'come' && this.all > 14) return null; lens.clip = lens.under = lens.prop = null; S.front = null; const p = K[this.k](this, dt, w, P); if (!p) return null;
        p.root = Object.assign({}, p.root, { y: (p.root.y || 0) + this.y }); if (this.y > 1 || this.dark) p.shadow = Object.assign({}, p.shadow, { alpha: p.shadow.alpha * (this.dark ? 0 : 1 - ss(2, 16, this.y)) }); S.h += (max(0, this.y * CE * w.scale - 24 * w.scale) * 0.75 - S.h) * ease(dt, 0.14);
        if (lens.clip && p.fx && p.fx.zzz) { lens.over = { zzz: p.fx.zzz, phase: p.fx.phase }; p.fx = Object.assign({}, p.fx, { zzz: 0 }); } else if (!S.love) lens.over = null; return p;
      } });
    // it lives there for a while: see `living` in instincts.js
    const stays = (T, dt, w, o) => { if (T.soon && !T.life) return null; const p = Wits.living(T, dt, w, o); return p; };
    // from a to b, from the height ya up or down to yb: it makes itself small, and off
    function spring(T, dt, a, b, ya, yb) {
      const f = clamp((T.t - 0.26) / 0.46, 0, 1), e = wrap(atan2(b.x - a.x, (b.y - a.y) / SE) - S.yaw), k = 0.65 * f + 0.35 * ss(0, 1, f); S.G.x = mix(a.x, b.x, k); S.G.y = mix(a.y, b.y, k); if (hypot(b.x - a.x, b.y - a.y) > 8 && f < 1) S.yaw = wrap(S.yaw + clamp(e, -9 * dt, 9 * dt));
      T.y = mix(ya, yb, f) + (yb > ya ? 9 + 0.2 * (yb - ya) : 12) * 4 * f * (1 - f); if (f > 0 && f < 1) { const p = Shape.leap(f), c = cos(PI * f); p.root.pitch = (p.root.pitch || 0) - 0.3 * c * (yb > ya ? 1.4 : 0.4) + (yb < ya ? 0.35 * f : 0); p.root.pivotY = 24; return p; }
      const p = crouch(S.clock, f ? 1 - ss(0.72, 0.94, T.t) : 0.95 * ss(0, 0.2, T.t)); if (!f) p.head.pitch += (yb > ya ? -0.45 : 0.4) * ss(0.02, 0.2, T.t); return p;
    }
    const SPRING = 0.92, breathe = (t) => 0.5 - 0.5 * cos(t * 1.7);
    // as fast as v: walking, or running
    const flat = (v) => { const L = kind() ? Mind.clips(kind())._ : null, r = ss(110, 260, v), n = L ? L.stride : Lib.strideLength; return { per: mix(n.walk, n.run, r), pose: () => (L ? Mind.blend(L.gait('walk', S.ph, S.clock), L.gait('run', S.ph, S.clock), r) : CP.lerp(Lib.clips.walk.pose(frac(S.ph)), Lib.clips.run.pose(frac(S.ph)), r)) }; };

    // ================================================================ the tower
    const ON = { mid: TOWER.mid, top: TOWER.top }, place = (w, P, k) => (k === 'floor' ? null : { ...at(P, ON[k][0], ON[k][2], w), h: ON[k][1] });
    const ways = (w, P) => [at(P, 104, 16, w), at(P, 40, 78, w), at(P, -46, 80, w)].filter((q) => inside(q, w.box) && !w.blocks.some((b) => b.of !== 'tower' && inside(q, b)));
    const UP = { // only up there
      overedge: { name: 'overedge', at: 'low', sec: [6, 20], kin: 'sit', w: 2.4, stay: 1, f: (t, seed, flip) => { const p = POSES.chinrest(t, seed, flip), l = flip ? 'legFR' : 'legFL', s = flip ? -1 : 1; p[l] = { x: s * 9, y: -13 + 1.6 * sin(t * 0.9), z: 30, curl: 0.05 }; p.head.z += 3; p.head.pitch += 0.12; p.tail = Object.assign({}, p.tail, { lift: -0.5, side: -s * 0.7, curlSide: 0.3 * sin(t * 1.3), curlUp: -0.3 }); return p; } },
      watchman: { name: 'watchman', at: 'sit', sec: [4, 14], kin: 'sit', w: 2.2, stay: 1, f: (t, seed, flip) => { const p = POSES.prim(t, seed, flip), k = ss(0, 0.5, t); p.head.pitch += 0.3 * k; p.head.z += 6 * k; p.head.y -= 6 * k; p.head.yaw += 0.75 * sin(t * 0.55 + seed) * k; return p; } }, // who is that down there?
      poke: { name: 'poke', at: 'sit', sec: [1.6, 3], kin: 'paw', w: 0.3, still: 1, f: (t, seed, flip) => { const p = POSES.prim(t, seed, flip), s = flip ? -1 : 1, e = ss(0, 0.3, t), q = max(0, sin(t * 9)); p[flip ? 'legFR' : 'legFL'] = { x: s * 7, y: mix(0, -4 - 11 * q, e), z: mix(15, 30 + 3 * q, e), curl: 0.2 }; p.chest.z += 3 * e; p.head.pitch += 0.5 * e; p.head.z += 7 * e; p.head.y -= 9 * e; p.eyes.open = 1.08; return p; } },
    };
    const perch = (sec, o = {}) => stages('perch', 'tower', 3, {
      come(T, dt, w, P) { if (!T.gate) { const all = ways(w, P).sort((a, b) => hypot(a.x - S.G.x, a.y - S.G.y) - hypot(b.x - S.G.x, b.y - S.G.y)); if (!all.length) return null; T.gate = all[0]; } const m = place(w, P, 'mid'); if (amble(dt, w, T.gate, atan2(m.x - T.gate.x, (m.y - T.gate.y) / SE), 84)) T.off('mid', w, P); return gait(); },
      hop(T, dt, w, P) {
        const p = spring(T, dt, T.a, T.b, T.ya, T.yb); S.front = P.y + 1; if (T.t < SPRING) { if (!T.fell && T.t > 0.72) { T.fell = true; S.say = 'thud'; } return p; } T.fell = false; S.legs = 0; T.y = T.yb; T.on = T.next; if (T.on === 'floor') return null; const r = dice(); // up there, or only halfway?
        if (T.down) { if (T.on === 'mid' && !T.soon && r < 0.22) { T.down = false; T.to('live', 0.2); T.left = long(3, 9); } else T.off('floor', w, P); } else if (T.on === 'top') { T.look = wrap(S.yaw + between(-0.9, 0.9)); if (abs(T.look) > 1.7) T.look = between(-1.2, 1.2); T.to('turn', 0.16); } else if (T.soon) T.off('floor', w, P); else if (r < 0.62) T.off('top', w, P); else { T.left = r < 0.9 ? long(1.5, 6) : sec * 0.6; T.to('live', 0.2); } return p;
      },
      turn(T, dt, w, P) { S.front = P.y + 1; if (amble(dt, w, place(w, P, 'top'), T.look, 30) || T.t > 2.4) { S.legs = 0; T.left = sec; T.to('live', 0.25); } return gait(); },
      live(T, dt, w, P) {
        S.front = P.y + 1; const top = T.on === 'top', A = place(w, P, T.on); S.G.x += (A.x - S.G.x) * ease(dt, 0.2); S.G.y += (A.y - S.G.y) * ease(dt, 0.2); T.y = A.h; const p = stays(T, dt, w, { sec: T.left, sleep: top && o.sleep, on: ['up', 'sit', 'low', ...(top ? ['side'] : [])], extra: UP, lean: { overedge: 2, tailchase: 0, boing: 0, sidle: 0, flop: 0, bury: 0, scuff: 0, fun: 0, rug: 0.4, bunnykick: 0 } });
        const L = T.life; if (L && !T.asleep && S.clock > (T.pokeAt || 0) && L.m && L.m.stay && dice() < dt * 0.8) { const v = w.others.find((q) => q.m === 'foot' && !q.z && abs(q.x - S.G.x) < 95 * w.scale && abs(q.y - S.G.y) < 60 * w.scale); if (v) { T.pokeAt = S.clock + between(6, 16); L.soon = UP.poke; L.seg.till = L.clock; S.yaw = wrap(S.yaw + clamp(turnTo(v), -0.6, 0.6)); } } // hello down there
        if (p) return p; if (!T.soon && T.on === 'mid' && !T.been && dice() < 0.5) { T.been = true; T.off('top', w, P); } else { T.down = true; T.off(T.on === 'top' && dice() < 0.62 ? 'mid' : 'floor', w, P); } return gait();
      },
    }, { begin(T, w, P) { T.off = (k, v, Q) => { if (!T.gate) T.gate = ways(v, Q)[0] || onFloor(at(Q, 40, 78, v), v); const b = place(v, Q, k) || { ...T.gate, h: 0 }; T.next = k; T.a = { x: S.G.x, y: S.G.y }; T.b = { x: b.x, y: b.y }; T.ya = T.y; T.yb = b.h; T.to('hop', 0.14); }; if (o.here) { T.on = o.here; T.y = ON[o.here][1]; T.left = sec; T.been = true; T.k = 'live'; } } });

    // ================================================================ what dangles there: it swings as it is hit
    /* x, z: where it sits, and the way it faces; hook: where the string hangs from; far: how long it is; i: its number in MOVING; wild: it may get up on its hind legs for it */
    const DANGLE = {
      tower: { x: 88, z: 24, a: -1.22, hook: TOWER.ball, far: TOWER.ball[3], i: 4, side: 1, draw: (c, tint, a) => Home.pompon(c, tint, a) },
      feather: { x: 68, z: 22, a: -1.2, hook: WAND.tip, far: WAND.long, i: 3, side: 1, wild: 1, draw: (c, tint, a) => Home.lure(c, tint, a) },
    };
    const paddle = (T, q, s) => { const p = POSES[T.sits](T.all, T.seed, false), l = s > 0 ? 'legFL' : 'legFR', up = hump(q, 0, 0.36, 0.6, 1), out = hump(q, 0.26, 0.5, 0.6, 0.94); p[l] = { x: s * (7 - 4 * out), y: 27 * up, z: 15 + 17 * out + 3 * up, curl: 0.5 * up * (1 - out) }; p.chest.z += 2.4 * out; p.chest.roll = (p.chest.roll || 0) - 0.05 * s * up; p.head.roll += 0.08 * s * up; p.eyes.open = 1.06; return p; };
    const clutch = (t) => { const p = POSES.prim(t, 1), e = ss(0, 0.16, t), j = sin(t * 23) * (0.5 + 0.5 * sin(t * 2.6)); for (const [l, s] of [['legFL', 1], ['legFR', -1]]) p[l] = { x: s * mix(7, 4.4, e), y: mix(0, 29 + 1.2 * j * s, e), z: mix(15, 25, e), curl: 0.35 * e }; p.head.y -= 9 * e; p.head.z += 5 * e; p.head.pitch += 0.34 * e; p.head.roll += 0.12 * j * e; p.eyes.open = mix(1, 0.5, e); return p; };
    const bat = (n, sec) => { const D = DANGLE[n]; return stages('bat', n, D.side, {
      come(T, dt, w, P) { S.front = null; if (!T.gate) T.gate = at(P, D.x, D.z, w); if (amble(dt, w, T.gate, D.a, 80)) { S.legs = 0; T.next(w); } return gait(); },
      play(T, dt, w, P) {
        S.front = P.y + 1; const n2 = 3, h = dt / n2; for (let i = 0; i < n2; i++) { T.v += (-(D.i === 3 ? 42 : 70) * sin(T.a) - 1.25 * T.v) * h; T.a += T.v * h; } T.a = clamp(T.a, -1.5, 1.35); if (!S.swat) S.swat = [-11, D.i, 1, 0];
        const X = P.x, Y = P.y, u = w.scale, tint = w.tint || '#C23A54'; lens.prop = (c) => { c.save(); c.translate((X - S.G.x) / u, (Y - S.G.y) / u); D.draw(c, tint, T.a); c.restore(); }; T.does += dt; let p; const reach = asin(clamp((D.x - 26 - D.hook[0]) / D.far, -0.9, 0.9));
        if (T.w === 'watch') { p = POSES.stare(T.all, T.seed, false); p.head.yaw += clamp(T.a * 0.7, -0.5, 0.5); p.head.pitch += 0.06; if (T.does > T.need) T.next(w); }
        else if (T.w === 'pat') { T.q += dt / T.beat; if (T.q > 0.5 && !T.hit) { T.hit = true; T.v += (dice() < 0.8 ? -1 : 0.7) * between(3.4, 7.5); if (dice() < 0.6) S.say = 'tap'; } p = paddle(T, min(1, T.q), T.paw); if (T.q >= 1) { T.q = 0; T.hit = false; T.beat = between(0.32, 0.62); if (dice() < 0.5) T.paw = -T.paw; if (T.does > T.need) T.next(w); } }
        else if (T.w === 'rear') { p = Shape.POSTURES.rear(T.does, T.seed); T.q += dt / 0.36; if (T.q >= 1) { T.q = 0; T.v += (sin(T.a) > 0 ? -1 : 1) * between(4, 8); if (dice() < 0.4) S.say = 'tap'; } if (T.does > T.need) T.next(w); }
        else if (T.w === 'clutch') { p = clutch(T.does); T.v = 0; T.a += (reach + 0.05 * sin(T.does * 23) - T.a) * ease(dt, 0.05); if (T.does > T.need) { T.v = -between(4, 9); T.next(w); } }
        else { p = stays(T, dt, w, { sec: T.need, calm: true, on: ['sit', 'low'] }); if (!p) { T.next(w); p = gait(); } }
        T.cost = T.w === 'rest' || T.w === 'watch' ? 0.001 : 0.009; return T.over ? null : p;
      },
    }, { begin(T, w, P) {
      T.a = 0; T.v = 0; T.sits = dice() < 0.5 ? 'prim' : 'splay'; T.paw = 1; T.q = 0; T.beat = 0.5; T.hit = false; T.next = () => {
        const was = T.w; if (T.k === 'come') T.to('play', 0.25); else fadeFrom(T.w === 'rear' ? 0.26 : 0.18); if (T.soon || T.all > sec || S.energy < 0.08) { T.over = true; return; } const L = { watch: was ? 1.3 : 3, pat: 4 * S.energy + 1, rear: D.wild ? 2.4 * S.energy : 0, clutch: D.wild && was ? 1.5 : 0, rest: was ? 0.7 : 0 }; delete L[was]; T.w = pick(L); T.does = 0; T.q = 0; T.hit = false; T.life = null; T.need = { watch: long(0.6, 4), pat: long(1.2, 5), rear: long(1, 3.2), clutch: long(0.8, 3), rest: long(2, 9) }[T.w];
      }; if (R.put) { R.put = false; S.legs = 0; T.next(); }
    } }); };

    // ================================================================ a bed, or a cushion
    const COUCH = { catbed: { y: 6, z: -12, front: 58, on: ['up', 'sit', 'low'], mouth: 1 }, cushion: { y: 3, z: -4, front: 66 } };
    const couch = (n, sec, o = {}) => { const C = COUCH[n]; return stages('couch', n, 1, {
      come(T, dt, w, P) { if (!T.gate) T.gate = [at(P, 0, C.front, w), at(P, 70, 24, w), at(P, -70, 24, w)].find((q) => inside(q, w.box)) || onFloor(at(P, 0, C.front, w), w); if (amble(dt, w, T.gate, atan2(P.x - T.gate.x, (P.y + C.z * SE * w.scale - T.gate.y) / SE), 78)) T.to('in'); return gait(); },
      in(T, dt, w, P) { T.sink(w, P); if (amble(dt, w, at(P, 0, C.z, w), S.yaw, 46) || T.t > 4) { T.turns = (dice() < 0.22 ? 0 : between(0.5, dog() ? 2.6 : 1.7)) * (dice() < 0.5 ? 1 : -1) * TAU; T.face = between(-1, 1); T.to('round'); } return gait(); },
      round(T, dt, w, P) { // round and round, until it is just right
        T.sink(w, P); const s = T.turns < 0 ? -1 : 1, q = min(abs(T.turns), 3.3 * dt); if (q > 0.001) { T.turns -= s * q; S.yaw = wrap(S.yaw + s * q); S.ph += 1.5 * dt; S.legs += (0.75 - S.legs) * ease(dt, 0.1); const p = gait(); if (p.head) { p.head.y -= 8; p.head.pitch = (p.head.pitch || 0) + 0.3; p.head.yaw = (p.head.yaw || 0) + 0.4 * s; } return p; }
        if (amble(dt, w, at(P, 0, C.z, w), T.face, 30) || T.t > 7) { S.legs = 0; T.to('live', 0.2); } return gait();
      },
      live(T, dt, w, P) { T.sink(w, P); const p = stays(T, dt, w, { sec, sleep: o.sleep, first: T.once ? undefined : (T.once = true, o.first || (dice() < 0.4 ? (dog() ? 'scrape' : 'knead') : undefined)), on: C.on }); if (p) return p; T.to('out', 0.2); return gait(); },
      out(T, dt, w, P) { T.sink(w, P); if (!T.way) T.way = T.gate || [at(P, 0, C.front, w), at(P, 70, 24, w), at(P, -70, 24, w)].find((q) => inside(q, w.box)) || onFloor(at(P, 0, C.front, w), w); if (amble(dt, w, T.way, S.yaw, 74) || T.t > 4) return null; return gait(); },
    }, { begin(T, w, P) {
      T.sink = (v, Q) => { const u = v.scale, deep = (Q.y - S.G.y) / (SE * u), side = abs(S.G.x - Q.x) / u, k = C.mouth ? ss(-22, 6, deep) * (1 - ss(26, 46, side)) : 1 - ss(0.75, 1.05, hypot((S.G.x - Q.x) / u / 74, (S.G.y - Q.y) / u / SE / 62)); T.y = C.y * k; S.front = C.mouth && k > 0 ? Q.y + 1 : null; if (C.mouth && k > 0.05) lens.clip = (c) => Home.mouths.catbed(c, 240 + Q.x - S.A.x, 240 + Q.y - S.A.y + 60 * (1 - k) * u, u); };
      if (o.here) { T.k = 'round'; T.turns = dice() < 0.4 ? TAU * 0.7 : 0; T.face = clamp(S.yaw, -1.2, 1.2); S.legs = 0; }
    } }); };

    // ================================================================ the tunnel
    const PIPE = (() => { const n = 48, p = Array.from({ length: n + 1 }, (_, i) => Home.spine(i / n)); let l = 0; p[0].l = 0; for (let i = 1; i <= n; i++) p[i].l = l += hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); return { p, long: l }; })();
    // d: so far from the end it goes in at, less than 0: not in there yet. dir 1: from the left to the right
    function pipe(d, dir) { const { p, long: L } = PIPE, e = clamp(d, 0, L), q = dir > 0 ? e : L - e; let i = 0; while (i < p.length - 2 && p[i + 1].l < q) i++; const a = p[i], b = p[i + 1], f = clamp((q - a.l) / (b.l - a.l), 0, 1), h = atan2((b.x - a.x) * dir, (b.z - a.z) * dir), o = d - e; return { x: mix(a.x, b.x, f) + sin(h) * o, z: mix(a.z, b.z, f) + cos(h) * o, a: h }; }
    const OUT = 58, burrow = (mood, sec, o = {}) => stages('burrow', 'tunnel', 1, {
      come(T, dt, w, P) { const q = pipe(-OUT, T.dir), G = at(P, q.x, q.z, w); if (!inside(G, w.box, 14 * w.scale)) return null; if (amble(dt, w, G, q.a, 96)) { T.d = -OUT; T.v = 40; T.to('run', 0.1); } return gait(); },
      run(T, dt, w, P) {
        const L = PIPE.long, rest = T.stop - T.d, top = mood === 'dash' || T.burst ? (T.burst ? 430 : 300) * nature().pace : 88; T.v = min(top, T.v + 900 * dt, T.stop < L ? max(24, 5 * rest) : 1e9); T.d += T.v * dt; T.set(w, P); const f = flat(T.v); S.ph += T.v / f.per * dt; S.legs = 1; S.pace = T.v; const p = f.pose(); if (T.d > 0 && T.d < L && p.head && kin() !== 'rat') { p.head.y -= 8; p.chest.y -= 4; p.pelvis.y -= 3; }
        if (T.stop < L && rest < 1.5) { S.legs = 0; T.to('peep', 0.2); } else if (T.d > L + OUT - 6) { S.pace = 0; if (T.burst && T.prey !== undefined) later(R.meet('tag', T.prey, true)); return null; } return p;
      },
      peep(T, dt, w, P) { // nobody in here
        T.set(w, P); const p = stays(T, dt, w, { sec, on: ['up', 'low'], calm: true, lean: { hunker: 3, stare: 0, pillow: 0 } }); if (!p || T.soon) { T.v = 50; T.stop = 1e4; T.to('run', 0.15); return p || gait(); }
        const v = w.others.find((q) => q.m === 'foot' && !q.z && hypot(q.vx, q.vy) > 22 && span(q, S.G, w) < 150 && abs(turnTo(q)) < 1); if (v && T.t > 1 && !T.asleep && dice() < dt * 3 * tame('tag')) { T.burst = true; T.v = 200; T.stop = 1e4; if (v.p < 0 && !v.u) T.prey = v.i; S.pal = { id: v.i, game: 'ambush', host: true, n: 1 }; S.say = 'tap'; T.to('run', 0.1); } return p;
      },
    }, { begin(T, w, P) {
      const L = PIPE.long, from = (d) => { const q = pipe(-OUT, d); return at(P, q.x, q.z, w); }, ok = [1, -1].filter((d) => inside(from(d), w.box, 10 * w.scale)); T.dir = o.dir || ok.sort((a, b) => hypot(from(a).x - S.G.x, from(a).y - S.G.y) - hypot(from(b).x - S.G.x, from(b).y - S.G.y))[0] || 1; T.stop = mood === 'dash' ? 1e4 : L - 15; if (o.here) { T.d = L - 15; T.k = 'peep'; T.v = 0; S.legs = 0; }
      T.set = (v, Q) => { const u = v.scale, q = pipe(T.d, T.dir), G = at(Q, q.x, q.z, v); S.G.x = G.x; S.G.y = G.y; S.yaw = wrap(q.a); const first = T.d < L / 2, e = first ? T.d : L - T.d, end = (first ? T.dir > 0 : T.dir < 0) ? 0 : 1, wide = mix(3.4, 1, ss(-2, 16, e)); T.dark = e > 6; S.front = T.d > -30 && T.d < L + 30 ? Q.y + 1 : null; if (e > -2) lens.clip = (c) => { if (e > 52) { c.beginPath(); c.rect(0, 0, 0.01, 0.01); } else Home.lookIn(c, 240 + Q.x - S.A.x, 240 + Q.y - S.A.y, u, end, wide); }; };
      const end = T.end; T.end = function () { if (S.pal && S.pal.game === 'ambush') S.pal = null; end.call(this); };
    } });

    // ================================================================ the catnip
    const nip = (sec) => stages('nip', 'catnip', 1, {
      come(T, dt, w, P) { const s = T.s; if (!T.gate) T.gate = at(P, s * 52, 9, w); if (amble(dt, w, T.gate, -s * 1.3, 78)) { S.legs = 0; T.to('high', 0.2); } return gait(); },
      high(T, dt, w, P) { S.front = P.y + 1; const p = stays(T, dt, w, { sec, first: T.once ? undefined : (T.once = true, 'sniff'), lean: { sniff: 3, flehmen: 5, cheekrub: 8, facerub: 8, loll: 6, flop: 7, wriggle: 8, belly: 7, topsy: 3, bunnykick: 6, fun: 2, wash: 0.2, nod: 0.1 } }); if (p) { if (p.eyes && T.all > 5) p.eyes = Object.assign({}, p.eyes, { open: min(1.12, p.eyes.open * 1.14) }); return p; } return null; },
    }, { begin(T, w, P) { T.s = R.put || (S.G.x < P.x ? -1 : 1); if (!inside(at(P, T.s * 52, 9, w), w.box)) T.s = -T.s; if (R.put) { R.put = 0; T.k = 'high'; } S.love = max(S.love, 0); } });

    // ================================================================ news from the other dogs
    const lifted = (t, s) => { const p = Mind.clips(kind())._.stand(t), e = hump(t, 0, 0.35, 2.2, 2.6), l = s > 0 ? 'legBL' : 'legBR'; p[l] = Object.assign({}, p[l], { x: s * mix(9, 25, e), y: mix(0, 21, e), z: p[l].z + 3 * e, curl: 0.55 * e }); p.pelvis.roll = -0.2 * s * e; p.pelvis.x = -3 * s * e; p.chest.x = -1.4 * s * e; p.head.yaw = -0.5 * s * e; p.eyes.open = mix(p.eyes.open, 0.55, e); return p; };
    const hydrant = () => stages('hydrant', 'hydrant', 1, {
      come(T, dt, w, P) { if (amble(dt, w, at(P, T.s * 50, 10, w), -T.s * 1.32, 92)) { S.legs = 0; T.n++; T.to('news', 0.2); } return gait(); },
      news(T, dt, w, P) { S.front = T.n > 1 ? null : P.y + 1; const p = stays(T, dt, w, { first: 'sniff', quick: true, sec: 0 }); if (p) return p; const r = dice(); if (T.soon || T.n > 3) return null; if (r < 0.42) { T.s = -T.s; T.to('round'); } else if (r < 0.86) T.to('beside'); else return null; return gait(); },
      round(T, dt, w, P) { const q = at(P, 0, 44, w), past = T.past || (T.past = hypot(S.G.x - q.x, S.G.y - q.y) < 8 * w.scale); if (!past) { amble(dt, w, q, T.s * 1.4, 88); return T.t > 5 ? null : gait(); } if (!inside(at(P, T.s * 50, 10, w), w.box) || T.t > 7) return null; if (amble(dt, w, at(P, T.s * 50, 10, w), -T.s * 1.32, 84)) { T.past = false; S.legs = 0; T.n++; T.to('news', 0.2); } return gait(); },
      beside(T, dt, w, P) { if (amble(dt, w, at(P, T.s * 40, 12, w), T.s * 0.42, 60) || T.t > 4) { S.legs = 0; T.to('sign', 0.2); } return gait(); },
      sign(T, dt, w, P) { S.front = P.y + 1; if (T.t > 2.7) { later(dice() < 0.55 ? Wits.quip('scrape') : pause(0.2), Wits.roam((q) => spot(q, 160, 620), between(110, 160))); return null; } return lifted(T.t, -T.s); },
    }, { begin(T, w, P) { T.n = 0; T.s = R.put || (S.G.x < P.x ? -1 : 1); if (!inside(at(P, T.s * 50, 10, w), w.box)) T.s = -T.s; if (R.put) { R.put = 0; T.n = 1; T.k = 'news'; } } });

    // ================================================================ a cat and its mouse
    const nose = (k) => { const p = CP.lerp(Lib.clips.idle.pose(0.02), POSES.sniff(0.6, 1, false), k); p.eyes.open = 1; return p; };
    const proud = (t) => { const p = M.stand ? M.stand(t) : Lib.clips.idle.pose(0.02); p.head.y += 3; p.head.pitch -= 0.1; return p; };
    const flung = (t) => { const p = Lib.clips.idle.pose(0.02), e = hump(t, 0, 0.14, 0.18, 0.28), f = hump(t, 0.2, 0.3, 0.42, 0.62); p.head.y += -9 * e + 9 * f; p.head.pitch += 0.45 * e - 0.6 * f; p.chest.y += -4 * e + 3 * f; p.eyes.open = 1.1; return p; };
    const mousing = () => ({ name: 'mousie', use: 'toy-mousie', firm: true, keep: true, cost: 0.009,
      begin() { act(null); this.k = 'run'; this.s = this.all = 0; this.n = 0; this.fun = long(8, 32) * nature().bore; S.pace = max(S.pace, 50); }, end() { S.paws = null; act(null); },
      to(k) { this.k = k; this.s = 0; this.did = false; this.walk = null; this.put = 0; act(null); }, 
      over(...q) { // after one to three goes it has had enough of it for some minutes
        const b = clamp(nature().bore || 1, 0.5, 2); S.goes = (S.goes || 0) + 1; if (S.goes >= (S.fill = S.fill || 1 + floor(dice() * 3))) { S.goes = S.fill = 0; S.toyAt.mousie = S.clock + between(150, 360) / b; } else S.toyAt.mousie = S.clock + between(8, 25); S.paws = null; later(...q); return true; },
      // it is flung away: into its paws for the length of a frame, and off
      fling(w, x, y, up) { const Q = w.toys.mousie; S.paws = { x: Q.x, y: Q.y }; More.take('mousie', w); this.sent = [x, y, up]; },
      step(dt, w) {
        const Q = w.toys.mousie, u = w.scale; this.s += dt; this.all += dt; if (!Q || Q.st === 3 || Q.st === 2 && Q.by !== S.me && !S.carry || this.all > 70) return this.over(pause(0.4)); if (this.sent) { const [x, y, up] = this.sent; this.sent = null; More.loose(w, x, y, up); S.paws = null; return false; }
        if (Q.st === 1) { // in the hand of the user
          this.cost = 0.002; const P = onFloor(Q, w); if (this.k !== 'hand') this.to('hand'); if (this.s > 9) return this.over(sit(between(3, 6))); if (span(P, S.G, w) > 120) { act(null); hunt(dt, w, onFloor({ x: P.x + (S.G.x < P.x ? -74 : 74) * u, y: P.y + 4 }, w), 260); } else { S.pace = 0; if (turn(dt, w, P, this) && !S.act) act(Q.h > 30 * u ? (t) => Shape.POSTURES.rear(t, 1) : stalk); } return false;
        }
        if (this.k === 'hand') this.to('run'); this.cost = 0.009;
        if (this.k === 'run') {
          const P = { x: Q.x + Q.vx * 0.1, y: Q.y + Q.vy * 0.1 }, off = hunt(dt, w, onFloor(P, w), this.n && dice() < 1 ? legs() : 250), near = hypot(Q.x - S.H.x, (Q.y - S.H.y) / SE) < 30 * u && S.reached && Q.h < 26 * u; if (!near) return this.s > 14 || off < 4 && this.s > 5 ? this.over(pause(0.4)) : false;
          S.pace = 0; this.n++; const E = S.energy; if (this.all > this.fun || E < 0.08) { const r = dice(); if (r < 0.4) { this.to('take'); this.next = 'bring'; return false; } return this.over(r < 0.7 ? sit(long(3, 12)) : Wits.whim(w)); }
          const what = pick({ pat: 3, toss: 1.8 * E + 0.3, kick: 1.3, eye: 1, bring: 0.35, lie: 0.5 }); if (what === 'pat' || what === 'eye') this.to(what); else { this.to('take'); this.next = what; } this.long = { eye: long(0.7, 3.5), pat: 0.5 }[what]; return false;
        }
        if (this.k === 'eye') { if (!S.act) act(dice() < 0.5 ? stalk : (t) => POSES.hunker(t, 1, false)); if (this.s > this.long) this.to(dice() < 0.7 ? 'pat' : 'run'); return false; } // it may still be alive
        if (this.k === 'pat') { if (!S.act) { const s = dice() < 0.5 ? 1 : -1; act((t) => { const p = nose(0.55 * ss(0, 0.15, t)), e = hump(t, 0.05, 0.18, 0.24, 0.42); p[s > 0 ? 'legFL' : 'legFR'] = { x: s * (8 - 5 * e), y: 9 * e, z: 17 + 12 * e, curl: 0.2 * e }; return p; }); } if (this.s > 0.2 && !this.did) { this.did = true; const a = S.yaw + between(-1.1, 1.1), v = between(130, 420) * u; this.fling(w, sin(a) * v, cos(a) * v * SE, between(40, 190) * u); S.say = 'tap'; } if (this.s > 0.46) this.to(dice() < 0.3 ? 'eye' : 'run'), this.long = long(0.4, 1.6); return false; }
        if (this.k === 'take') { if (!S.act) act((t) => nose(ss(0, 0.14, t) * (1 - ss(0.22, 0.4, t)))); if (this.s > 0.15 && !S.carry) { if (Q.st !== 0) return this.over(pause(0.3)); More.take('mousie', w); } if (this.s > 0.4) { this.to(this.next); this.long = this.next === 'kick' ? long(1.8, 6) : long(3, 11); } return false; }
        if (!S.carry && this.k !== 'toss' && !this.put) { this.to('run'); return false; }
        if (this.k === 'toss') { if (!S.act) act(flung); if (S.carry && this.s > 0.27) { const a = S.yaw + between(-0.7, 0.7), v = between(20, 130) * u; More.loose(w, sin(a) * v, cos(a) * v * SE, between(300, 460) * (0.6 + 0.4 * u)); } if (this.s > 0.5) { if (dice() < 0.5 && Q.h > 40 * u) { act((t) => Shape.POSTURES.snatch(t + 0.16)); this.k = 'grab'; this.s = 0; } else this.to('run'); } return false; }
        if (this.k === 'grab') { if (this.s > 0.7) this.to('run'); return false; }
        if (this.k === 'kick') { if (!S.act) act((t) => POSES.bunnykick(t, 1, false)); if (this.s > this.long) { More.loose(w, between(-50, 50), 20, 60); this.to('eye'); this.long = long(0.5, 2); } return false; }
        if (this.k === 'lie') { if (!S.act) act((t) => { const p = POSES.sphinx(t, 1, false); p.head.y -= 4; return p; }); this.cost = 0; if (this.s > this.long) { More.loose(w, 0, 0, 0); return this.over(Wits.flow({ sec: long(3, 14) })); } return false; }
        if (this.k === 'bring') { // look what I have got
          if (!this.walk) { const o = w.others.filter((q) => q.m === 'foot' && !q.z)[0], P = w.near ? onFloor({ x: w.x + (S.G.x < w.x ? -90 : 90), y: w.y + 20 }, w) : o && dice() < 0.6 ? onFloor({ x: o.x + (S.G.x < o.x ? -84 : 84) * u, y: o.y + 4 }, w) : spot(w, 150, 500); this.walk = go(P, 92); this.walk.begin(w); }
          if (!this.put && (this.walk.step(dt, w) || this.s > 12)) { this.put = this.s; S.pace = 0; act((t) => nose(ss(0, 0.2, t) * (1 - ss(0.45, 0.7, t)))); } if (!this.put) return false; if (S.carry && this.s > this.put + 0.34) More.loose(w, 0, 0, 0); if (this.s < this.put + 0.8) return false; if (dice() < 0.6) S.say = 'meow'; return this.over(sit(long(4, 14)));
        } return true;
      } });

    // ================================================================ what it would like to do now
    const ok = (w, n, side) => there(n, w) && !sat(w, n, side), BIG = () => kin() === 'cat' && !cat(), piper = () => cat() || kin() === 'dog' || ['mouse', 'hamster'].includes(kind()); // a capybara would not get in
    const pipes = (w) => ok(w, 'tunnel', 1) && piper() && [1, -1].some((d) => { const q = pipe(-OUT, d); return inside(at(w.tunnel, q.x, q.z, w), w.box, 10 * w.scale); });
    function wishes(w) {
      const E = S.energy, W = {}, c = cat(); if (c) { if (ok(w, 'tower', 3) && ways(w, w.tower).length) W.perch = 0.9; if (ok(w, 'tower', 1)) W.bat = 1 * E; if (ok(w, 'feather', 1)) W.feather = 1.7 * E; if (ok(w, 'catbed', 1)) W.bed = 0.7; if (w.toys.mousie && w.toys.mousie.st === 0 && S.clock > (S.toyAt.mousie || 0)) W.mousie = 2.2 * E; }
      if (dog()) { if (ok(w, 'cushion', 1)) W.cushion = 0.8; if (ok(w, 'hydrant', 1)) W.hydrant = 1.1; } if (pipes(w)) W.burrow = (kin() === 'rat' ? 2 : 1.5) * (0.4 + E); if ((c || BIG()) && ok(w, 'catnip', 1)) W.nip = c ? 0.8 : 1.4; return W;
    }
    const rest = () => long(9, 40), sleepy = () => activeConfig.allowNaps !== false && S.energy < 0.4 * nature().top;
    const holeMood = () => (S.temper === 'shy' ? 'peep' : pick({ dash: 1.4 * S.energy + 0.2, peep: 1.3, walk: 0.7 })), through = (m = holeMood()) => { const all = [burrow(m === 'walk' ? 'dash0' : m, m === 'peep' ? long(4, 18) : 0)]; if (m === 'walk') all[0].begin = ((b) => function (w) { b.call(this, w); this.stop = 1e4; })(all[0].begin); if (m === 'dash' && dice() < 0.4) all.push(burrow('dash', 0)); return all; }; // and back again
    const near = (n, x, z) => go((w) => (w[n] ? onFloor(at(w[n], (S.H.x < w[n].x ? -1 : 1) * x, z, w), w) : S.H), between(76, 104));
    const MENU = {
      perch: () => later(near('tower', 96, 60), perch(rest(), { sleep: sleepy() })), bat: () => later(near('tower', 118, 44), bat('tower', long(6, 22)), pause(0.3)), feather: () => later(near('feather', 104, 40), bat('feather', long(8, 30)), pause(0.3)),
      bed: () => later(near('catbed', 30, 72), couch('catbed', rest(), { sleep: sleepy() })), cushion: () => later(near('cushion', 40, 80), couch('cushion', rest(), { sleep: sleepy() })), hydrant: () => later(near('hydrant', 74, 24), hydrant()),
      burrow: () => later(near('tunnel', 90, 92), ...through(), pause(0.3)), nip: () => { later(near('catnip', 74, 24), nip(long(8, 26))); }, mousie: (w) => { if (w.toys.mousie && dice() < 0.45 && span(w.toys.mousie, S.G, w) > 90) later(prowl((q) => q.toys.mousie, 'mousie')); later(mousing()); },
    };
    const NEW = { tower: 'perch', catbed: 'bed', tunnel: 'burrow', feather: 'feather', catnip: 'nip', cushion: 'cushion', hydrant: 'hydrant' };
    function tryOut(n, w) { const k = NEW[n]; if (!k || !wishes(w)[k]) return false; MENU[k](w); return true; }
    // somewhere soft to sleep: -> { what: how much rather than anywhere else }
    function beds(w) { const N = nature().bed || {}, W = {}; if (cat()) { if (ok(w, 'catbed', 1)) W.bed = 3.4 * (N.carton === undefined ? 1 : N.carton / 3); if (ok(w, 'tower', 3) && ways(w, w.tower).length) W.perch = 2.6; } else if (dog() && ok(w, 'cushion', 1)) W.cushion = 4; return W; }
    const sleeps = (k, sec) => (k === 'perch' ? [near('tower', 96, 60), perch(sec, { sleep: 1 })] : k === 'bed' ? [near('catbed', 30, 72), couch('catbed', sec, { sleep: 1 })] : [near('cushion', 40, 80), couch('cushion', sec, { sleep: 1 })]);

    // ================================================================ put down right on it: see drop() in roam.js
    function seat(w, L, over) {
      const u = w.scale, nap = activeConfig.allowNaps !== false && S.energy < 0.5 * nature().top, s = (n) => (L.x < w[n].x ? -1 : 1);
      if (cat() && over('tower', 78, 150, 30) && !sat(w, 'tower', 3)) { const k = L.x > w.tower.x + 14 * u && L.y > w.tower.y - 84 * u ? 'mid' : 'top', [x, h, z] = ON[k]; return { n: 'tower', x: x * u, y: z * SE * u, look: clamp(S.yaw || 0.6, -1.1, 1.1) || 0.6, lift: h, dark: 1, front: 1, go: () => [perch(long(8, 24), { here: k, sleep: nap })] }; }
      for (const n of ['catbed', 'cushion']) if ((n === 'catbed' ? cat() : dog()) && over(n, n === 'catbed' ? 66 : 84, 70, 40) && !sat(w, n, 1)) { const C = COUCH[n]; return { n, x: 0, y: C.z * SE * u, look: clamp(S.yaw || 0.5, -1.1, 1.1) || 0.5, lift: C.y, front: C.mouth ? 1 : null, clip: C.mouth ? (k, P) => (k > 0.2 ? (c) => Home.mouths.catbed(c, 240 + P.x - S.A.x, 240 + P.y - S.A.y, u) : null) : null, go: () => [couch(n, long(10, 30), { here: 1, sleep: nap })] }; }
      if (piper() && over('tunnel', 104, 92, 44) && !sat(w, 'tunnel', 1)) { const dir = s('tunnel'), q = pipe(PIPE.long - 15, dir); return { n: 'tunnel', x: q.x * u, y: q.z * SE * u, look: q.a || 0.001, dark: 1, front: 1, clip: (k, P) => (k > 0.1 ? (c) => Home.lookIn(c, 240 + P.x - S.A.x, 240 + P.y - S.A.y, u, dir > 0 ? 1 : 0, mix(3, 1, k)) : null), go: () => [burrow('peep', long(6, 16), { here: 1, dir }), pause(0.3)] }; }
      if (cat() && over('feather', 84, 130, 44) && !sat(w, 'feather', 1)) { const D = DANGLE.feather; return { n: 'feather', x: D.x * u, y: D.z * SE * u, look: D.a, front: 1, go: () => { R.put = 1; return [bat('feather', long(10, 26)), pause(0.3)]; } }; }
      if ((cat() || BIG()) && over('catnip', 74, 90, 44) && !sat(w, 'catnip', 1)) { const d = s('catnip'); return { n: 'catnip', x: d * 52 * u, y: 9 * SE * u, look: -d * 1.3, front: 1, go: () => { R.put = d; return [nip(long(10, 26))]; } }; }
      if (dog() && over('hydrant', 74, 90, 44) && !sat(w, 'hydrant', 1)) { const d = s('hydrant'); return { n: 'hydrant', x: d * 50 * u, y: 10 * SE * u, look: -d * 1.32, front: 1, go: () => { R.put = d; return [hydrant()]; } }; }
      return null;
    }
    // somewhere to hide, for whoever is small enough
    const bolt = (w, sec) => (pipes(w) ? [near('tunnel', 90, 92), burrow('peep', sec)] : null);
    return { MENU, wishes, tryOut, beds, sleeps, seat, bolt, mousing, stages, perch, bat, couch, burrow, nip, hydrant, pipe, PIPE };
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
