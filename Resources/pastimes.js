'use strict';
/* What they do with the things in yard.js: a part of roam.js, which hands its tools over (see `tools` there).
 *   dogs   run after a ball and bring it back, leap at a disc in the air, gnaw a bone, bury it and dig it up again
 *   cars   weave between cones, jump off the ramp, back into the garage and sleep there
 *   both cats and dogs jump into the heap of leaves, each in its own way
 *
 * A toy is a [name, x, y, height, speed x, y and up, state, who has it], see LIE; its spot is the one on the floor below it. What is done to
 * it goes out as the four numbers of S.swat: -3, toy, x, y: I carry it, and that is where it would fall; -4, speed x, y, up: I let go of it;
 * -5, toy, x, y: buried there; -6, toy: dug up; -7, cone, speed x, y: knocked over; -9, how many, x, y: that many leaves fly up from there */
(function (g) {
  const { sin, cos, abs, min, max, PI, hypot, atan2, atan, floor, exp, sqrt } = Math, TAU = PI * 2;
  const TOY = ['ball', 'bone', 'disc', 'rope'], NUMBER = { ball: 0, bone: 1, disc: 2, pearl: 3, mousie: 4, rope: 5 }, LIE = { free: 0, hand: 1, mouth: 2, earth: 3 }, GLIDE = { sink: 80, slow: 0.7, drag: 0.85 }; // how a disc comes down: as in LooseToys.swift
  g.CatPastimes = (R) => {
    const { S, SE, CE, clamp, mix, frac, ss, ease, wrap, Lib, CP, Shape, Home, Mind, Kit, dice, between, pick, later, go, pause, once, sit, clean, act, fadeFrom, hunt, legs, amble, gait, standing, blendOf, notice, turn, turnTo, watch, onFloor, inside, cuts, span, spot, taken, kind, nature, forget, jump, bound, crouch, clear } = R;
    const dog = () => { const sp = kind(); return !!sp && (Kit.SPECIES[sp] || {}).kind === 'dog'; }, land = () => { const sp = kind(); return !!sp && isVehicle(sp) && !!Mind.clips(sp)._.land; };
    const clips = () => Mind.clips(kind()), ahead = (d, w) => ({ x: S.G.x + sin(S.yaw) * d * w.scale, y: S.G.y + cos(S.yaw) * d * w.scale * SE }), of = (n) => 'toy-' + n;
    const some = (o, w) => w.others.filter((q) => q.u === o);

    // ================================================================ a toy in its mouth
    const MOUTH = 34;
    function take(n, w) { S.carry = n; S.carryT = 0; lens.held = { kind: n, tint: w.tint }; }
    function loose(w, vx = 0, vy = 0, up = 0) { if (S.carry) S.swat = [-4, vx, vy, up]; S.carry = null; lens.held = null; }
    // once a frame: as long as there is something to be done with it, it holds on to it
    function carrying(dt, w) {
      if (!S.carry) { lens.held = null; return; } const Q = w.toys[S.carry]; S.carryT += dt;
      if (!Q || S.carryT > 0.4 && !(Q.st === LIE.mouth && Q.by === S.me)) { S.carry = null; lens.held = null; return; } // it is gone, or somebody else was quicker
      if (S.mode !== 'foot' || ![S.task, ...S.plan].some((o) => o && o.keep)) { loose(w); return; }
      const m = Object.assign({}, S.jaws || ahead(MOUTH, w)); if (S.paws) { m.x = S.paws.x; m.y = S.paws.y; } if (!S.swat) S.swat = [-3, NUMBER[S.carry], m.x, m.y]; lens.held = S.paws || S.tight ? null : { kind: S.carry, tint: w.tint };
    }
    const biting = (p) => (S.carry && p.dog ? Object.assign({}, p, { dog: Object.assign({}, p.dog, { jaw: S.chew ? 0.2 + 0.28 * abs(sin(S.clock * 8)) : 0.24, tongue: 0 }), mouth: Object.assign({}, p.mouth, { open: 0 }) }) : p);

    // ---- poses of a dog, from what companions.js knows
    const stoop = (t, k) => { const C = clips(), a = C._.stand(t), b = C.sniff.at(0); b.head.yaw = 0; b.head.x = 0; b.head.y -= 9; b.head.pitch += 0.16; b.chest.y -= 6; return Mind.blend(a, b, k); };
    const nosing = (t) => { const p = stoop(t, 1), w = sin(t * 9); p.head.z += 4 * w; p.head.x += 5 * sin(t * 3.4); p.head.pitch += 0.08 * w; p.chest.z += 1.5 * w; return p; };
    const chew = (t) => { const p = clips().lieDown.at(min(t, 2.3)), k = ss(1.1, 1.9, t), b = abs(sin(S.clock * 8)); p.head.yaw += 0.34 * sin(t * 0.8) * k; p.head.roll += 0.26 * sin(t * 1.5) * k; p.head.y += (3 + 1.3 * b) * k; p.eyes.open = mix(p.eyes.open, 0.62 + 0.3 * sin(t * 0.6), k); p.tail.side += 0.35 * sin(t * 9) * k; return p; };
    const eager = (t) => { const C = clips(); return Mind.blend(C._.stand(t), C.bow.at(t), ss(0, 0.25, t) * (1 - ss(1.5, 1.8, t % 3.4))); };

    // ================================================================ dogs: at the bowls
    /* A cat crouches over its food, takes a bite and chews it. A dog stays on its feet, puts its head down and bolts it, wagging its tail, and licks
       the bowl clean in the end; it scoops up the water with its whole tongue, and half of that ends up on the floor.
       up: 0 its muzzle in the bowl .. 1 its head raised over it; y: how low its head has to go */
    const bent = (t, y, up) => {
      const L = clips()._, p = L.stand(t), q = L.stand(t); for (const [l, s] of [['legFL', 1], ['legFR', -1]]) { p[l].x = s * 9.5; p[l].z += 3; q[l].x = s * 9.5; q[l].z += 3; }
      p.chest.y -= 6; Object.assign(p.head, { y, z: 32, pitch: 0.6 }); q.chest.y -= 2; Object.assign(q.head, { y: y + 19, z: 28, pitch: 0.12 }); return Mind.blend(p, q, up);
    };
    // every breed is built differently: how low the head has to go for the mouth to be in the bowl, and how far in front of it that is
    const builds = new WeakMap(), DEEP_IN = 8;
    function build() { let b = builds.get(activeStyle); if (!b) { b = { y: 22, far: 50 }; for (let i = 0; i < 4; i++) { const m = solveStyled(bent(0, b.y, 0), activeStyle).mouthAt; b.far = m.z; b.y += DEEP_IN - m.y; } builds.set(activeStyle, b); } return b; }
    const chops = (p, t, k) => { const s = sin(t * 7.5); p.dog.jaw = max(p.dog.jaw, 0.2 * k); p.dog.tongue = mix(p.dog.tongue, 0.75 + 0.3 * abs(s), k); p.dog.tongueSide = 1.5 * s * k; p.head.roll += 0.07 * s * k; return p; };
    const MEALS = {
      eat(t, seed, sec) {
        const left = sec - t, last = ss(2.4, 2, left), u = frac(t / 5.6 + 0.02), up = ss(0.68, 0.74, u) * (1 - ss(0.9, 0.96, u)) * (1 - last), g = sin(t * TAU * 2.7), p = bent(t, build().y + (1 - up) * (1.4 + 1.7 * g) * (1 - last), up), d = (1 - up) * (1 - last), lick = sin(t * TAU * 1.5);
        clips()._.wag(p, t, 0.62, 2.8, 1.05); p.head.z += d * 1.6 * sin(t * TAU * 1.35) + last * 3 * lick; p.head.yaw += d * 0.13 * sin(t * 1.9 + seed) + up * 0.35 * sin(t * 1.1 + seed); p.head.roll += d * 0.1 * sin(t * 2.7 + seed) + last * 0.14 * sin(t * 2.2);
        p.dog.jaw = mix(mix(0.1, 0.5, d * (0.5 + 0.5 * g)), 0.1 + 0.2 * abs(sin(t * 15)), up); p.dog.flop = 0.1 + 0.2 * d * abs(g); if (last > 0) { p.dog.jaw = mix(p.dog.jaw, 0.4, last); p.dog.tongue = last * (0.8 + 0.5 * lick); } p.eyes.open = up > 0.5 ? p.eyes.open : 0.75;
        return up > 0 ? chops(p, t, up * ss(0.8, 0.84, u)) : p;
      },
      drink(t, seed) {
        const u = frac(t / 6.4), up = ss(0.76, 0.81, u) * (1 - ss(0.94, 0.99, u)), d = 1 - up, g = sin(t * TAU * 3), p = bent(t, build().y + d * (1.6 + 1.5 * g), up);
        clips()._.wag(p, t, 0.34, 1.5, 0.85); p.head.yaw += up * 0.5 * sin(seed + floor(t / 6.4) * 2.1); p.head.pitch += 0.05 * d * g; p.chest.y += 0.4 * d * g; p.dog.jaw = mix(0.34 + 0.16 * g, 0.42, up); p.dog.tongue = mix(0.85 + 0.5 * g, 1.05, up); p.dog.flop = 0.08 + 0.1 * abs(g);
        p.dog.drip = max(up, 0.7 * ss(0.3, 0.8, t)); p.dog.dripPhase = frac(t * 1.5); p.dog.splash = d; p.eyes.open = up > 0.5 ? p.eyes.open : 0.72; return p;
      },
    };
    const meal = (what, t, seed, sec) => MEALS[what](t, seed, sec), reach = () => Home.KINDS.bowls.gap + build().far;
    // that was good
    const after = (what) => (what === 'eat' ? [{ name: 'chops', cost: 0, begin() { this.long = between(1.1, 1.9); act((t) => chops(clips().idle.at(t), t, ss(0, 0.15, t))); }, step(dt, w, t) { return t > this.long; }, end() { act(null); } }, ...(dice() < 0.35 ? [once('bow', 1.5)] : [sit(between(4, 7))])] : dice() < 0.6 ? [once('shake', 1.1), pause(0.3)] : [sit(between(3, 5))]);

    // ================================================================ dogs: fetch
    // where the disc is going to be, twentieth by twentieth of a second
    function flight(Q, u) { const all = [], k = 0.6 + 0.4 * u, h = 1 / 20; let { x, y, h: z, vx, vy, up } = Q; for (let i = 1; i < 70 && z > 0; i++) { up += (-GLIDE.sink * k - up) * ease(h, GLIDE.slow); z += up * h; const d = exp(-GLIDE.drag * h); vx *= d; vy *= d; x += vx * h; y += vy * h; all.push({ t: i * h, x, y, h: z }); } return all; }
    // beside the pointer, on the side it comes from
    function home(w) {
      const P = onFloor(w, w), s = S.G.x < P.x ? -1 : 1; for (const q of [s, -s].map((d) => ({ x: P.x + d * (96 + 40 * w.scale), y: P.y + 24 * w.scale }))) { const p = onFloor(q, w); if (hypot(p.x - q.x, p.y - q.y) < 40 && !w.blocks.some((b) => inside(p, b))) return p; } return P;
    }
    /* After it, wherever it rolls or flies; picks it up, and then: a bone it keeps, anything else it brings to the pointer.
       self: nobody has thrown it, so it does that itself, a few times over */
    const fetch = (n, self) => ({ name: 'fetch', use: of(n), firm: true, keep: true, cost: 0.011,
      begin() { act(null); this.k = S.carry === n ? 'have' : 'run'; this.s = 0; this.all = 0; this.at = null; this.tosses = self ? 1 + floor(dice() * 3) : 0; S.pace = max(S.pace, 60); this.tired = false; },
      to(k) { this.k = k; this.s = 0; this.at = null; act(null); },
      over(...q) { S.toyAt[n] = S.clock + between(20, 50); later(...q); return true; },
      step(dt, w) {
        const Q = w.toys[n], u = w.scale; this.s += dt; this.all += dt; if (!Q || Q.st === LIE.earth || Q.st === LIE.mouth && Q.by !== S.me || this.all > 60) return this.over(pause(0.4), sit(between(3, 6)));
        if (this.k === 'run' && Q.st === LIE.hand) this.to('wait'); else if (this.k === 'wait' && Q.st !== LIE.hand) this.to('run');
        if (this.k === 'wait') { // it is in the user's hand: come on, throw it!
          this.cost = 0.003; const P = onFloor(Q, w); if (this.s > 11) return this.over(sit(between(4, 7)));
          if (span(P, S.G, w) > 170 || !this.near) { this.near = hunt(dt, w, onFloor({ x: P.x + (S.G.x - P.x) / (hypot(S.G.x - P.x, S.G.y - P.y) || 1) * 70 * u, y: P.y + (S.G.y - P.y) / (hypot(S.G.x - P.x, S.G.y - P.y) || 1) * 70 * u * SE }, w), 300) < 26 * u; if (S.act) act(null); this.at = null; if (this.near) S.pace = 0; }
          else { const there = turn(dt, w, P, this); if (there && !S.act) act(eager); else if (!there && abs(turnTo(P)) > 0.7) { act(null); this.at = null; } } return false;
        }
        this.cost = 0.011;
        if (this.k === 'run') {
          let P = { x: Q.x + Q.vx * 0.12, y: Q.y + Q.vy * 0.12 }, top = legs() * (n === 'disc' ? 1.25 : 1.05); const high = Q.h > 30 * u;
          if (n === 'disc' && high) { // to where it can be had in the air
            const way = flight(Q, u), can = way.find((q) => q.h < 84 * u && inside(q, w.box) && span(q, S.G, w) - 34 < q.t * legs() * 1.12), P2 = can || way.find((q) => q.h < 8) || way[way.length - 1]; if (P2) P = P2;
            const soon = way.find((q) => q.t >= 0.35); if (soon && soon.h > 38 * u && soon.h < 104 * u && span(soon, S.G, w) < 150 && inside(soon, w.box) && S.energy > 0.1) { later(snap(soon), fetch(n)); return true; }
            if (can && span(can, S.G, w) < 60) top = 60; // it is there before the disc
          } else if (high) P = { x: Q.x + Q.vx * 0.3, y: Q.y + Q.vy * 0.3 };
          const off = hunt(dt, w, onFloor(P, w), top), there = hypot(Q.x - S.H.x, (Q.y - S.H.y) / SE) < 30 * u && S.reached && Q.h < 26 * u;
          if (there && hypot(Q.vx, Q.vy) < 620) { S.pace = 0; this.to('take'); act((t) => stoop(S.clock, ss(0, 0.13, t) * (1 - ss(0.2, 0.42, t)))); } else if (this.s > 16 || off < 4 && this.s > 5 && !inside(Q, w.box, 26 * u)) return this.over(pause(0.4), sit(between(3, 7)));
          return false;
        }
        if (this.k === 'take') {
          S.pace = 0; if (!S.carry && this.s > 0.14) { if (hypot(Q.x - S.H.x, (Q.y - S.H.y) / SE) < 52 * u && Q.h < 34 * u && Q.st === LIE.free) { take(n, w); S.say = 'tap'; } else { this.to('run'); return false; } }
          if (this.s > 0.44) this.to('have'); return false;
        }
        if (this.k === 'have') {
          if (!S.carry) { this.to('run'); return false; }
          if (n === 'bone') { later(...keepBone(w)); return true; }
          if (n === 'rope' && this.tosses < 1) { S.toyAt.rope = S.clock + between(16, 46); later(...rope(w)); return true; }
          if (S.energy < 0.1) { S.tired = true; later(lieWith()); return true; }
          if (this.tosses > 0) { this.tosses--; this.to('toss'); act((t) => { const p = clips()._.stand(S.clock), e = ss(0, 0.16, t) * (1 - ss(0.2, 0.3, t)), f = ss(0.2, 0.28, t) * (1 - ss(0.4, 0.6, t)); p.head.y += -12 * e + 7 * f; p.head.pitch += 0.4 * e - 0.55 * f; p.chest.y += -4 * e + 2 * f; return p; }); return false; }
          if (self && dice() < 0.45) { later(lieWith()); return true; }
          this.to('bring'); this.walk = null; return false;
        }
        if (this.k === 'toss') { // up with it, and after it again
          if (S.carry && this.s > 0.24) { const a = S.yaw + between(-0.5, 0.5), mx = (w.box.l + w.box.r) / 2 - S.G.x, my = (w.box.t + w.box.b) / 2 - S.G.y, l = hypot(mx, my) || 1, v = between(170, 330) * (0.6 + 0.4 * u), x = sin(a) + 0.8 * mx / l, y = cos(a) * SE + 0.5 * my / l, m = hypot(x, y) || 1; loose(w, x / m * v, y / m * v, between(260, 380) * (0.6 + 0.4 * u)); }
          if (this.s > 0.6) this.to('run'); return false;
        }
        if (this.k === 'bring') {
          if (!S.carry) return this.over(pause(0.3)); const to = home(w); if (!this.walk || hypot(to.x - this.walk.to.x, to.y - this.walk.to.y) > 70) { const v = S.pace; this.walk = go(to, 270); this.walk.begin(w); S.pace = v; }
          this.cost = 0.005; if (this.walk.step(dt, w) || this.s > 12) { this.to('face'); S.pace = 0; } return false;
        }
        if (this.k === 'face') { if (turn(dt, w, onFloor(w, w), this) || this.s > 1.2) { this.to('put'); act((t) => stoop(S.clock, ss(0, 0.2, t) * (1 - ss(0.42, 0.65, t)))); } return false; }
        // there you are
        if (S.carry && this.s > 0.3) { const x = onFloor(w, w).x - S.G.x; loose(w, clamp(x, -1, 1) * 46 * u, 8 * u, 0); } if (this.s < 0.66) return false;
        S.toyAt[n] = S.clock + between(14, 30); later(once('bow', 1.7), ...(dice() < 0.5 ? [once('meow', 1.3)] : []), sit(between(5, 6))); return true;
      } });
    // up it goes, and has it in the air
    const snap = (C) => ({ name: 'snap', led: true, firm: true, keep: true, use: of('disc'), cost: 0.03, leave() {},
      begin(w) { const u = w.scale; this.t = 0; const a = this.a = { x: S.G.x, y: S.G.y }, d = span(C, a, w) || 1, far = clamp(2 * (d - 30), 24, 200), dx = (C.x - a.x) / d, dy = (C.y - a.y) / d; this.to = Math.atan2(C.x - a.x, (C.y - a.y) / SE); this.b = onFloor({ x: a.x + dx * far, y: a.y + dy * far }, w); this.high = clamp(C.h / u / CE - 44, 12, 50); if (R.bumps(w, a, this.b)) this.b = a; },
      pose(dt, w) {
        const was = this.t; this.t += dt; const t = this.t, f = clamp((t - 0.1) / 0.5, 0, 1), L = clips()._, u = w.scale, Q = w.toys.disc; if (t > 0.78) return null; S.yaw = wrap(S.yaw + clamp(wrap(this.to - S.yaw), -14 * dt, 14 * dt)); S.G.x = mix(this.a.x, this.b.x, f); S.G.y = mix(this.a.y, this.b.y, f);
        if (was < 0.35 && t >= 0.35 && Q && Q.st === LIE.free) { const m = ahead(30, w); if (hypot(Q.x - m.x, (Q.y - m.y) / SE) < 62 * u && Q.h > 20 * u && Q.h < 130 * u) { take('disc', w); S.say = 'tap'; } } if (was < 0.6 && t >= 0.6) S.say = 'thud';
        const up = this.high * 4 * f * (1 - f), e = sin(PI * f), p = Mind.blend(L.gait('run', 0.2 + 0.25 * f, S.clock), L.stand(S.clock), f <= 0 || f >= 1 ? 1 : 0.35); L.pounce(p, e * 0.8, f <= 0 ? ss(0, 0.1, t) : f >= 1 ? 1 - ss(0.6, 0.78, t) : 0); p.root.y += up; p.root.pitch = -0.32 * sin(TAU * min(f, 0.98) * 0.5) * (1 - f) + 0.16 * e * f;
        p.head.pitch -= 0.34 * e * (S.carry ? 0.4 : 1); if (!S.carry) { p.dog.jaw = max(p.dog.jaw, e); p.dog.tongue *= 1 - e; } p.shadow = Object.assign({}, p.shadow, { alpha: 1 - 0.45 * up / 50, scale: 1 - 0.2 * up / 50 }); return p;
      } });
    const lieWith = () => ({ name: 'gnaw', keep: true, rest: 1, cost: 0, begin() { this.long = between(7, 13); act(chew); S.chew = false; }, step(dt, w, t) { return t > this.long || !S.carry; }, end() { act(null); } });

    // ---------------------------------------------------------------- the bone
    const gnaw = (sec) => ({ name: 'gnaw', use: of('bone'), keep: true, cost: -0.001, begin() { act(chew); S.chew = true; }, step: (dt, w, t) => t > sec || !S.carry, end() { S.chew = false; act(null); } });
    const lug = (to, speed) => Object.assign(go(to, speed), { name: 'fetch', use: of('bone'), keep: true });
    // the rope: shaken to death, carried past everybody, or somebody takes the other end of it
    const shaking = (t) => { const p = clips()._.stand(t), e = ss(0, 0.12, t), f = sin(t * 27); p.head.y -= 9 * e; p.head.z += 3 * e; p.head.yaw = 0.52 * f * e; p.head.roll = 0.3 * sin(t * 27 + 0.7) * e; p.chest.roll = 0.09 * f * e; p.pelvis.roll = -0.05 * f * e; p.dog.flop = e; p.dog.jaw = 0.2; clips()._.wag(p, t, 0.5, 3, 0.7); p.eyes.open = 0.5; return p; };
    const shaken = (sec) => ({ name: 'shaking', use: of('rope'), keep: true, cost: 0.008, begin() { act(shaking); }, step: (dt, w, t) => t > sec || !S.carry, end() { act(null); } });
    function rope(w, how) {
      const all = w.others.filter((o) => R.free(o) && R.matches('tug', o)), o = all.sort((a, b) => span(a, S.G, w) - span(b, S.G, w))[0], what = how || pick({ shake: 2, tug: o ? 5 * S.energy : 0, run: 1, chew: 1.2, bring: 0.8 }), end = () => (dice() < 0.6 ? [lieWith(), lay(), pause(0.3)] : [lay(), pause(0.4)]);
      if (what === 'tug') return [Object.assign(R.meet('tug', o.i, true), { keep: true, use: of('rope') }), Object.assign(pause(0.1), { keep: true })]; if (what === 'run') return [Object.assign(lug((q) => spot(q, 260, 900), 330), { use: of('rope') }), ...(dice() < 0.5 ? [shaken(between(0.8, 2))] : []), ...end()];
      if (what === 'chew') return end(); if (what === 'bring') return [Object.assign(lug((q) => home(q), 200), { use: of('rope') }), lay(), once('bow', 1.6)]; return [shaken(Math.exp(between(-0.1, 1.2))), ...(dice() < 0.35 && o ? rope(w, 'tug') : dice() < 0.4 ? rope(w, 'run') : end())];
    }
    const quiet = (w) => { let best = null, bv = -1; for (let i = 0; i < 9; i++) { const q = spot(w, 150, 620), v = min(500, ...w.others.map((o) => span(o, q, w))) - 0.3 * span(q, S.G, w); if (v > bv || !best) { bv = v; best = q; } } return best; };
    const lay = () => ({ name: 'fetch', keep: true, begin() { act((t) => stoop(S.clock, ss(0, 0.2, t) * (1 - ss(0.4, 0.62, t)))); }, step(dt, w, t) { if (S.carry && t > 0.28) loose(w); return t > 0.62; }, end() { act(null); } });
    function keepBone(w) { S.toyAt.bone = S.clock + between(30, 70); const near = w.others.some((o) => span(o, S.G, w) < 150); return [...(near ? [lug(quiet, 150)] : [pause2(0.2)]), gnaw(between(11, 22)), ...(dice() < 0.7 ? bury() : [lay(), pause(0.4)])]; }
    const pause2 = (sec) => Object.assign(pause(sec), { keep: true });
    // a hole for it where nobody is looking, and the earth back over it with its nose
    const bury = () => [lug(quiet, 170), pause2(0.4), { name: 'bury', use: of('bone'), keep: true, firm: true, cost: 0.006, begin() { this.long = between(1.9, 2.8); act((t) => clips().roll.at(t)); }, step(dt, w, t) { return t > this.long || !S.carry; }, end() { act(null); } },
      { name: 'bury', use: of('bone'), keep: true, firm: true, begin() { act(nosing); }, step(dt, w, t) { if (S.carry && t > 0.3) { const m = ahead(MOUTH + 3, w); S.swat = [-5, NUMBER.bone, m.x, m.y]; S.carry = null; lens.held = null; S.digAt = S.clock + between(45, 110); } return t > 1.7; }, end() { act(null); } }, pause(0.4), once('sniff', 1.2)];
    const unearth = () => [go((w) => (w.toys.bone ? onFloor(w.toys.bone, w) : S.H), 105), { name: 'unearth', use: of('bone'), firm: true, cost: 0.006, begin() { this.k = 0; this.long = between(1.7, 2.6); this.at = null; },
      step(dt, w, t) { const Q = w.toys.bone; if (!Q || Q.st !== LIE.earth && !this.k) return true; if (!this.k) { if ((turn(dt, w, Q, this) || t > 1.5) && t > 0.3) { this.k = t; act((q) => (q < 1 ? nosing(q) : clips().roll.at(q))); } return false; } if (t < this.k + 1 + this.long) return false; if (Q.st === LIE.earth) S.swat = [-6, NUMBER.bone, 0, 0]; later(pause(0.25), fetch('bone')); return true; }, end() { act(null); } }];

    function teased(w) { // the cat's mouse comes flying, or dances about in front of its nose
      const Q = w.toys.mousie, T = S.task, v = Q ? hypot(Q.vx, Q.vy) : 0, tired = S.clock < (S.toyAt.mousie || 0); let k = !Q ? '' : Q.st === LIE.hand ? 'hand' : Q.st === LIE.free && (v > 130 * min(1, w.scale) || Q.h > 30 * w.scale) ? 'fly' : ''; const was = S.toyWas.mousie; if (!k && was === 'fly' && v > 4) k = was; S.toyWas.mousie = k; if (k === 'fly' && was === '' && Q.h < 4 * w.scale && tired) return; // it only runs about by itself again
      const still = was === 'fly' && !k && Q && Q.st === LIE.free && !tired; // it has stopped: now is the time to creep up to it
      if (!k && !still || k === was || !T || T.firm || S.carry || S.pal || S.tired || S.energy < 0.12 || (T.asleep || T.name === 'nap') && span(Q, S.G, w) > 130 || span(Q, S.G, w) > 760 || dice() > 0.8 * (nature().w.hunt === undefined ? 1 : max(0.35, nature().w.hunt))) return;
      const up = [notice((q) => q.toys.mousie), still && span(Q, S.G, w) > 90 ? R.prowl((q) => q.toys.mousie, 'mousie') : R.mousing()]; if (T.led) { T.leave(true); S.plan = up; } else { forget(); act(null); later(...up); }
    }
    /* Is there something to run after? What is thrown, or waved about in front of its nose */
    function heed(dt, w) {
      if (!kind()) { teased(w); return; } if (!dog()) return; const T = S.task, asleep = T && (T.name === 'nap' || T.asleep), N = nature();
      for (const n of TOY) {
        const Q = w.toys[n], k = !Q ? '' : Q.st === LIE.hand ? 'hand' : Q.st === LIE.free && S.clock > (S.toss || 0) && (hypot(Q.vx, Q.vy) > 110 || Q.h > 24 * w.scale) ? 'fly' : '', was = S.toyWas[n]; S.toyWas[n] = k; if (!k || k === was) continue;
        if (T && (T.firm || T.name === 'gnaw' && S.chew) || S.carry || S.pal || S.tired || S.energy < 0.12 || asleep && span(Q, S.G, w) > 130 || span(Q, S.G, w) > 1100 || dice() > (N.w.fetch === undefined ? 1 : N.w.fetch) + 0.25) continue;
        const up = [notice((q) => q.toys[n]), fetch(n)]; if (T && T.led) { T.leave(true); S.plan = up; } else { forget(); act(null); later(...up); } return;
      }
    }

    // ================================================================ cars: along a way laid out beforehand
    /* In units on the floor, x to the right and z towards the viewer; a: the way it faces. A way is a row of such points, some units apart */
    const units = (p, w) => ({ x: p.x / w.scale, z: p.y / (w.scale * SE) }), here = (w) => Object.assign(units(S.G, w), { a: S.yaw });
    function bend(A, B, back, k) { // from A to B as a car drives, forwards or backwards
      const s = back ? -1 : 1, h = max(48, hypot(B.x - A.x, B.z - A.z) * k), P = [A, { x: A.x + s * h * sin(A.a), z: A.z + s * h * cos(A.a) }, { x: B.x - s * h * sin(B.a), z: B.z - s * h * cos(B.a) }, B], all = [];
      for (let i = 0; i <= 90; i++) { const t = i / 90, q = 1 - t, m = [q * q * q, 3 * q * q * t, 3 * q * t * t, t * t * t], d = [-3 * q * q, 3 * q * q - 6 * q * t, 6 * q * t - 3 * t * t, 3 * t * t], X = (n, c) => P.reduce((o, p, j) => o + p[n] * c[j], 0); all.push({ x: X('x', m), z: X('z', m), a: atan2(X('x', d), X('z', d)) + (back ? PI : 0) }); } return all;
    }
    const straight = (A, far, back) => { const all = [], s = back ? -1 : 1; for (let d = 0; d <= far; d += 4) all.push({ x: A.x + s * d * sin(A.a), z: A.z + s * d * cos(A.a), a: A.a }); return all; };
    const last = (a) => a[a.length - 1];
    function way(...parts) { const p = parts.flat().map((q) => ({ ...q })); p[0].s = 0; for (let i = 1; i < p.length; i++) p[i].s = p[i - 1].s + hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); return { p, long: last(p).s, i: 0 }; }
    const fits = (W, w, but) => W.p.every((q) => { const s = { x: q.x * w.scale, y: q.z * w.scale * SE }; return inside(s, w.box, 6) && !w.blocks.some((b) => b.of !== but && inside(s, b)); });
    // the first of these ways there is room for
    const open = (w, but, tries) => { for (const f of tries) { const W = f(); if (W && fits(W, w, but)) return W; } return null; };
    function along(W, s) { const p = W.p; while (W.i < p.length - 2 && p[W.i + 1].s < s) W.i++; while (W.i > 0 && p[W.i].s > s) W.i--; const a = p[W.i], b = p[W.i + 1], k = clamp((s - a.s) / max(1e-6, b.s - a.s), 0, 1); return { x: mix(a.x, b.x, k), z: mix(a.z, b.z, k), a: a.a + wrap(b.a - a.a) * k }; }
    const curve = (W, s) => { const a = along(W, max(0, s - 7)).a, b = along(W, min(W.long, s + 7)).a; return wrap(b - a) / 14; };
    /* A step along it: no faster than `top`, slower in bends, at `end` in the end. D: { s, v }. -> true when it has arrived */
    function roll(dt, w, D, top, back, end = 0) {
      const W = D.way, left = W.long - D.s, c = abs(curve(W, min(W.long, D.s + D.v * 0.15))), want = min(top, sqrt(1500 / max(c, 1e-4)), sqrt(end * end + 2 * 430 * max(0, left))); D.v = max(left > 0.5 ? 10 : 0, D.v + clamp(want - D.v, -950 * dt, 330 * dt)); D.s = min(W.long, D.s + D.v * dt);
      const q = along(W, D.s); S.G.x = q.x * w.scale; S.G.y = q.z * w.scale * SE; S.yaw = wrap(q.a); S.pace = D.v; S.legs = D.v > 20 ? 1 : 0; D.c = curve(W, D.s) * (back ? -1 : 1); return D.s >= W.long - 0.5;
    }
    function car(dt, D, back) { // how it looks as it goes
      const L = clips()._, v = D.v, c = D.c || 0; D.ph = (D.ph || 0) + (back ? -1 : 1) * v * dt / (TAU * L.R); D.wheel = (D.wheel || 0) + (clamp(atan(58 * c), -0.62, 0.62) - (D.wheel || 0)) * ease(dt, 0.08); D.lean = (D.lean || 0) + (clamp((back ? -1 : 1) * c * v * v / 950, -1, 1) - (D.lean || 0)) * ease(dt, 0.1);
      const p = Mind.blend(L.run(S.clock), clips()[v > 230 ? 'run' : 'walk'].at(S.clock), ss(4, 60, v)), b = p.veh; b.spin = D.ph * TAU; b.steer = D.wheel; b.lamp = 0.9; if (L.bike) b.lean += D.lean * L.way.lean * 1.4; else b.roll += D.lean * L.way.lean * 1.5; if (D.v > 20) b.stand = 0; return p;
    }
    const winks = (p, s) => { const on = frac(S.clock * 1.7) < 0.55 ? 1 : 0; if (s >= 0) p.veh.left = on; if (s <= 0) p.veh.right = on; };

    // ---------------------------------------------------------------- between the cones, one to the left, one to the right
    const row = (w, dir) => w.cones.map((c, i) => Object.assign(units(c, w), { i })).sort((a, b) => (a.x - b.x) * dir);
    function weave(w, dir, wide = 47) {
      const C = row(w, dir), n = C.length; if (n < 2) return null; const gap = (C[n - 1].x - C[0].x) * dir / (n - 1), z0 = C[0].z, x0 = C[0].x - dir * gap, long = gap * (n + 1), side = S.G.y / (w.scale * SE) < z0 ? -1 : 1, all = [], hit = dice() < 0.3 ? 1 + floor(dice() * n) : 0;
      for (let s = 0; s <= long; s += 3) { const near = hit ? 1 - ss(0, gap * 0.6, abs(s - hit * gap)) : 0, z = z0 + side * wide * cos(PI * (s - gap) / gap) * ss(0, gap * 0.8, s) * ss(0, gap * 0.8, long - s) * (1 - 0.86 * near); all.push({ x: x0 + dir * s, z, a: 0 }); }
      all.forEach((q, i) => { const a = all[max(0, i - 1)], b = all[min(all.length - 1, i + 1)]; q.a = atan2(b.x - a.x, b.z - a.z); }); return { all, hit: hit ? C[hit - 1] : null, start: { x: x0, z: z0 }, dir };
    }
    const course = (w) => (w.cones && w.cones.length > 1 && !w.cones.some((c) => c.down) ? [S.G.x < w.cones[0].x ? 1 : -1, S.G.x < w.cones[0].x ? -1 : 1].find((d) => fits(way(weave(w, d).all), w, 'cones')) || 0 : 0);
    const slalom = () => ({ name: 'slalom', use: 'cones', led: true, cost: 0.006, leave() { this.gone = true; },
      begin(w) { const d = course(w), E = d && weave(w, d); this.gone = !E || some('cones', w).some((o) => o.d === 'slalom'); if (this.gone) return; this.foot = { ...w.cones[0] }; const A = here(w), B = E.all[0]; const W = open(w, 'cones', [0.42, 0.62, 0.85, 0.3].map((k) => () => way(bend(A, B, false, k), E.all))); if (!W) { this.gone = true; return; } Object.assign(this, { way: W, s: 0, v: 40, hit: E.hit, honk: 0 }); },
      pose(dt, w) {
        const C = w.cones; if (this.gone || !C || !C.length || hypot(C[0].x - this.foot.x, C[0].y - this.foot.y) > 8) return null; const slow = this.honk > 0 ? 0 : 1, D = clips()._.D;
        if (this.honk > 0) { this.honk -= dt; this.v = max(0, this.v - 700 * dt); if (this.v > 0) roll(dt, w, this, this.v, false, 60); else this.c = 0; } else if (roll(dt, w, this, 172, false, 60)) return null;
        const p = car(dt, this, false); if (this.hit) { const H = C[this.hit.i]; if (H && [1, 0.75, 0.5].some((k) => span(ahead(D * k, w), H, w) < 19)) { S.swat = [-7, this.hit.i, sin(S.yaw) * this.v * 0.8 * w.scale, cos(S.yaw) * this.v * 0.8 * w.scale * SE]; S.say = 'thud'; this.hit = null; this.honk = 1.7; this.beep = false; } }
        if (this.honk > 0 && this.honk < 1.25) { if (!this.beep) { this.beep = true; S.say = 'meow'; } const e = ss(0, 0.1, 1.25 - this.honk) * ss(0, 0.25, this.honk); clips()._.honk(p, e, S.clock); p.eyes.open = 1; } return p;
      } });
    const toCones = (w) => { const d = course(w), E = d && weave(w, d); if (!E) return [pause(0.5)]; return [go((q) => onFloor({ x: (E.start.x - d * 62) * q.scale, y: (E.start.z + 40) * q.scale * SE }, q), 130), slalom(), pause(0.4)]; };

    // ---------------------------------------------------------------- off the ramp
    const SLOPE = Home.SLOPE.ramp, FALL = 640;
    const leapOf = (v, D) => { const k = SLOPE.high / SLOPE.long, y0 = k * (SLOPE.long + 0.62 * D), up = v * k, T = (up + sqrt(up * up + 2 * FALL * y0)) / FALL; return { y0, up, T, far: v * T }; };
    // as fast as the room behind the ramp allows
    function run(w) {
      if (!w.ramp) return null; const D = clips()._.D, P = units(w.ramp, w), d = w.ramp.dir, z = P.z - SLOPE.deep / 2, low = P.x - d * SLOPE.long / 2; for (const v of [430, 390, 350, 310, 275]) { const J = leapOf(v, D), out = SLOPE.long + 0.62 * D + J.far + v * v / 860 + 26, before = 60 + v * v / 900; const A = { x: low - d * before, z, a: d * PI / 2 }, W = straight(A, before + out); if (fits(way(W), w, 'ramp')) return { v, J, A, W, before, D, d }; } return null;
    }
    const REV = 0.75; // s: put down on it, it lets its engine roar first
    const hop = (put) => ({ name: 'ramp', use: 'ramp', led: true, cost: 0.012, leave() { if (this.s < this.lead) this.gone = true; }, end() { S.h = 0; },
      begin(w) { const E = run(w); this.gone = !E || some('ramp', w).some((o) => o.d === 'ramp'); if (this.gone) return; this.foot = { ...w.ramp }; if (put) { const W = way(E.W); Object.assign(this, { way: W, E, s: E.before + perch(E), v: 0, lead: 0, land: 0, air: null, rev: REV }); return; } const A = here(w), W = open(w, 'ramp', [0.42, 0.62, 0.85, 0.3].map((k) => () => way(bend(A, E.A, false, k), E.W))); if (!W) { this.gone = true; return; } Object.assign(this, { way: W, E, s: 0, v: 40, lead: W.long - way(E.W).long, land: 0, air: null }); },
      pose(dt, w) {
        const P = w.ramp, E = this.E; if (this.gone || !P || hypot(P.x - this.foot.x, P.y - this.foot.y) > 8) return null; const D = E.D, u = w.scale, d = this.s - this.lead - E.before; // how far its middle is past the foot of the ramp
        const on = d > -0.62 * D, top = d < -E.before + 8 ? 190 : this.done ? 0 : E.v; let y = 0, pitch = 0;
        if (this.done) { const over = roll(dt, w, this, max(24, this.v - 470 * dt), false, 0); if (over || this.v < 26) { this.idle = (this.idle || 0) + dt; } }
        else if (this.rev > 0) { this.rev -= dt; const q = along(this.way, this.s); S.G.x = q.x * u; S.G.y = q.z * u * SE; S.yaw = wrap(q.a); this.c = 0; if (!this.roar) { this.roar = true; S.say = 'meow'; } }
        else { roll(dt, w, this, top, false, E.v); if (put && !this.air) this.v = min(E.v, this.v + 900 * dt); else if (on) this.v = max(this.v, E.v * 0.86); }
        const p = car(dt, this, false), b = p.veh, h = (q) => SLOPE.high * max(0, q) / SLOPE.long, k = 0.62 * D;
        if (!this.done && on) {
          if (d < SLOPE.long + k) { const f = h(d + k), r = h(d - k); y = (f + r) / 2; pitch = -atan2(f - r, 2 * k); }
          else { if (!this.air) { this.air = { t: 0, y: h(d), up: this.v * SLOPE.high / SLOPE.long, a: -atan2(SLOPE.high, SLOPE.long) }; } const A = this.air; A.t += dt; y = A.y + A.up * A.t - FALL / 2 * A.t * A.t; const T = (A.up + sqrt(A.up * A.up + 2 * FALL * A.y)) / FALL; pitch = mix(A.a, 0.1, ss(0, T, A.t)); b.speed = 1; for (let i = 0; i < 6; i++) b['l' + i] += 10 * sin(PI * clamp(A.t / T, 0, 1)); if (y <= 0) { y = 0; this.done = true; this.t = 0; S.say = 'thud'; } }
        }
        if (this.rev > 0) { b.smoke = 1; b.y += 0.7 * sin(S.clock * 60); b.stand = 0; }
        if (this.done) { this.t += dt; const e = sin(min(1, this.t / 0.16) * PI) * (this.t < 0.16 ? 1 : 0), j = exp(-this.t * 7) * cos(this.t * 26); b.y -= 5.5 * e; pitch += 0.07 * j; b.smoke = max(b.smoke, 1 - ss(0.1, 0.7, this.t)); for (let i = 0; i < 6; i++) b['l' + i] += 8 * abs(j); if (this.idle > 0.1 && this.t > 0.8) { if (!this.beep) { this.beep = true; S.say = 'meow'; S.love = 2.2; this.t0 = this.t; } const q = this.t - this.t0; clips()._.honk(p, ss(0, 0.1, q) * (1 - ss(0.7, 0.95, q)), S.clock); if (q > 1.2) return null; } }
        p.root.y += y; p.root.pitch = (p.root.pitch || 0) + pitch; const up = this.air || on && !this.done ? ss(0, 14, y) : 0; p.shadow = Object.assign({}, p.shadow, { alpha: this.air && !this.done ? 0.75 : 1 - up }); if (on && d < SLOPE.long + D + 20) S.front = P.y + 2; return p;
      } });
    const perch = (E) => max(0.62 * E.D * 0.7, 0.42 * SLOPE.long); // where on the slope it stands when it is put down there
    const toRamp = (w) => { const E = run(w); if (!E) return [pause(0.5)]; return [go((q) => onFloor({ x: (E.A.x - E.d * 40) * q.scale, y: (E.A.z + 74) * q.scale * SE }, q), 130), hop(), pause(0.5)]; };

    // ---------------------------------------------------------------- into the garage, backwards, and the lights out
    function berth(w) { // past the door, back round the corner until it stands straight before it, and in
      if (!w.garage) return null; const P = units(w.garage, w), D = clips()._.D, first = S.G.x < w.garage.x ? 1 : -1; for (const [far, deep] of [[112, 82], [96, 66], [86, 54]]) for (const s of [first, -first]) { const A = { x: P.x + s * far, z: P.z + D + deep, a: s * PI / 2 }, B = { x: P.x, z: P.z + D + 10, a: 0 }, back = way(bend(A, B, true, 0.55)), start = { x: P.x - s * 60, z: A.z }; if (fits(back, w, 'garage') && fits(way(straight({ ...start, a: s * PI / 2 }, far + 60)), w, 'garage')) return { s, A, B, D, back, start, P }; } return null;
    }
    const DEEP = -58 - 8;
    const park = (sec, put) => ({ name: 'park', use: 'garage', led: true, cost: 0, end() { lens.clip = lens.over = null; },
      begin(w) { if (put && w.garage) { const P = units(w.garage, w), D = clips()._.D; this.t = 0; this.E = { s: S.G.x < (w.box.l + w.box.r) / 2 ? -1 : 1, D, P, B: { x: P.x, z: P.z + D + 10, a: 0 } }; this.foot = { x: w.garage.x, y: w.garage.y }; this.k = sec ? 'off' : 'look'; S.yaw = 0; S.legs = 0; return; } const E = berth(w); this.t = 0; this.gone = !E || some('garage', w).length > 0; if (this.gone) return; const A = here(w), W = open(w, 'garage', [0.4, 0.6, 0.85, 0.28].map((k) => () => way(bend(A, E.A, false, k)))); if (!W) { this.gone = true; return; } Object.assign(this, { E, k: 'past' }); this.foot = { x: w.garage.x, y: w.garage.y }; this.drive(W); },
      drive(W) { this.way = W; this.s = 0; this.v = 0; }, to(k, dur) { this.k = k; this.t = 0; if (dur) fadeFrom(dur); },
      leave() { if (['past', 'back'].includes(this.k)) this.gone = true; else if (this.k === 'in') this.soon = true; else if (this.k === 'sleep' || this.k === 'off') this.to('wake', 0.25); },
      pose(dt, w) {
        const P = w.garage, E = this.E, u = w.scale, L = kind() && clips(); if (this.gone || !P) return null; this.t += dt; this.asleep = this.k === 'sleep'; this.cost = this.asleep ? -0.022 : 0;
        const dx = P.x - this.foot.x, dy = P.y - this.foot.y; if (abs(dx) + abs(dy) > 0.01) { if (['past', 'back', 'away'].includes(this.k)) return null; this.foot = { x: P.x, y: P.y }; S.G.x += dx; S.G.y += dy; for (const q of [E.B, E.P, ...(this.way ? this.way.p : [])]) { q.x += dx / u; q.z += dy / (u * SE); } } // all of it goes along if it is moved
        let p, back = false; const deep = DEEP, inside2 = () => way(straight(E.B, E.B.z - E.P.z - deep, true));
        if (this.k === 'past') { if (roll(dt, w, this, 150, false)) { this.to('gear'); this.c = 0; this.v = 0; } p = car(dt, this, false); if (this.s > this.way.long - 120) winks(p, E.s); }
        else if (this.k === 'gear') { this.v = 0; p = car(dt, this, true); winks(p, 0); if (this.t > 0.45) { this.to('back'); this.drive(E.back); } }
        else if (this.k === 'back') { back = true; const there = roll(dt, w, this, 74, true, 40); p = car(dt, this, true); winks(p, 0); if (there) { const v = this.v; this.to('in'); this.drive(inside2()); this.v = v; } }
        else if (this.k === 'in') { const there = roll(dt, w, this, 52, true); p = car(dt, this, true); winks(p, 0); if (there) { S.legs = 0; this.v = 0; this.to(this.soon ? 'wake' : sec ? 'off' : 'look', 0.2); if (sec) S.say = 'tap'; } }
        else if (this.k === 'look') { p = L._.run(S.clock); if (this.t > (put ? 7 : 2.6)) this.to('wake', 0.2); }
        else if (this.k === 'off') { p = L.lieDown.at(this.t); if (this.t >= L.lieDown.duration) this.to('sleep', 0.4); }
        else if (this.k === 'sleep') { p = L.sleep.at(this.t); if (this.t > sec || S.energy >= nature().top && !(put && this.t < 6)) this.to('wake', 0.25); }
        else if (this.k === 'wake') { p = L.wake.at(min(this.t, L.wake.duration)); if (this.t > L.wake.duration) { const s = -E.s, A = { x: S.G.x / u, z: S.G.y / (u * SE), a: 0 }; this.drive(way(straight(A, E.P.z + E.D + 16 - A.z))); this.bow = { A: last(this.way.p), s }; this.to('out'); } }
        else if (this.k === 'out') { const there = roll(dt, w, this, 96, false, 80); p = car(dt, this, false); if (there) { const { A, s } = this.bow, v = this.v, W = open(w, 'garage', [s, -s].map((q) => () => way(bend(A, { x: A.x + q * 105, z: A.z + 62, a: q * PI / 2 }, false, 0.5)))); if (!W) return null; this.to('away'); this.drive(W); this.v = v; } }
        else { if (roll(dt, w, this, 130, false, 60)) return null; p = car(dt, this, false); }
        const within = ['in', 'look', 'off', 'sleep', 'wake', 'out'].includes(this.k); lens.clip = within ? gateway(P, u, 1) : null; if (within) S.front = P.y + 1; this.rest = this.asleep && this.t > 4 ? 3 : 1;
        if (within && p.fx && p.fx.zzz) { lens.over = { zzz: p.fx.zzz, phase: p.fx.phase }; p.fx = Object.assign({}, p.fx, { zzz: 0 }); } else if (!S.love) lens.over = null; return p;
      } });
    const gateway = (P, u, k) => (k > 0 ? (c) => { const x = 240 + P.x - S.A.x, y = 240 + P.y - S.A.y; Home.gate(c, x, y, u * mix(2.2, 1, ss(0, 1, k))); c.rect(x - 70 * u, y, 140 * u, 120 * u); } : null);
    const toGarage = (w, sec) => { const E = berth(w); if (!E) return null; return [go((q) => onFloor({ x: E.start.x * q.scale - E.s * 40 * q.scale, y: E.start.z * q.scale * SE }, q), 110), park(sec)]; };
    const garaged = (w) => land() && w.garage && !some('garage', w).length && !!berth(w);

    // ================================================================ the heap of leaves
    /* A cat makes itself small and jumps in, is gone but for its ears, bats at what comes down, and shoots out again. A dog comes running,
       ploughs in, rolls about on its back and digs until they fly, and shakes them off afterwards. Two have room in it, side by side */
    const SINK = 15; // how deep it is in there
    const place = (w) => { const o = some('heap', w); return o.length > 1 ? 0 : o.length && o[0].s ? -o[0].s : S.G.x < w.heap.x ? -1 : 1; };
    const heaped = (w) => (!kind() || dog()) && w.heap && inside(w.heap, w.box, 10 * w.scale) && some('heap', w).length < 2;
    const puff = (w, n) => { S.swat = [-9, n, S.G.x, S.G.y]; };
    const heap = (sec, put) => ({ name: 'heap', use: 'heap', led: true, cost: 0.008, end() { lens.clip = null; lens.rustle = null; S.h = 0; }, leave() { if (['go', 'aim', 'dash'].includes(this.k)) this.gone = true; else this.soon = true; },
      begin(w) { this.t = this.all = 0; this.k = 'go'; const s = this.side = w.heap ? S.side : 0; this.gone = !s || some('heap', w).some((o) => o.s === s && o.i < S.me); this.seed = floor(dice() * 99); this.dog = dog(); this.turnBy = 0; this.past = ''; if (put) { const k = this.past = this.dog ? 'wallow' : 'lurk'; this.to(k, 0, this.dog ? between(1.8, 3) : between(1.2, 2.4)); } },
      to(k, dur, long) { this.k = k; this.t = 0; this.long = long || 0; if (dur) fadeFrom(dur); },
      next(w) { // what now?
        const all = this.dog ? { wallow: 2.4, dig: 2, pop: 1.6 } : { lurk: 2.6, swipe: 2.2, dive: 1.6, spin: 1 }; delete all[this.past]; if (this.soon || this.all > sec) { this.to('out', 0.12); this.leap(w); puff(w, 5); return; } const k = this.past = pick(all); this.to(k, 0.22, { lurk: between(2.4, 5), swipe: between(1.6, 2.8), dive: 0.9, spin: between(1, 1.8), wallow: between(2.2, 3.6), dig: between(1.6, 2.8), pop: between(1.6, 2.8) }[k]); this.flick = 0;
      },
      leap(w) { const u = w.scale, a = this.a = { x: S.G.x, y: S.G.y }, go = [this.side, -this.side].map((s) => ({ x: w.heap.x + s * 118 * u, y: w.heap.y + 10 * u })).find((q) => inside(q, w.box) && !w.blocks.some((b) => b.of !== 'heap' && inside(q, b))); this.b = go || onFloor({ x: a.x, y: a.y + 90 * u * SE }, w); this.face = atan2(this.b.x - a.x, (this.b.y - a.y) / SE); },
      pose(dt, w) {
        const P = w.heap, u = w.scale; if (!P || this.gone) return null; this.t += dt; this.all += dt; const t = this.t, mid = { x: P.x + this.side * 19 * u, y: P.y - 20 * u * SE }; let p, y = 0, within = true, stir = 0.35;
        if (this.at) { S.G.x += P.x - this.at.x; S.G.y += P.y - this.at.y; } this.at = { x: P.x, y: P.y };
        const from = { x: P.x + this.side * (this.dog ? 205 : 132) * u, y: P.y - 8 * u }, start = inside(from, w.box) ? from : onFloor(from, w), look = -this.side * PI / 2;
        if (this.k === 'go') { within = false; if (amble(dt, w, start, look, 84)) { this.to('aim', 0.2, between(0.9, 1.5)); } p = gait(); if (this.all > 9) return null; }
        else if (this.k === 'aim') { within = false; S.legs = 0; p = this.dog ? clips().bow.at(t) : stalkAt(t); if (t > this.long) { this.a = { x: S.G.x, y: S.G.y }; this.v = 60; this.to(this.dog ? 'dash' : 'jump', 0.12); } }
        else if (this.k === 'jump') { p = jump(t, this.a, mid); within = t > 0.5; if (t > 0.6) { puff(w, 8); S.say = 'roll'; this.to('lurk', 0.14, between(1.2, 2.4)); this.past = 'lurk'; this.all = 0; } }
        else if (this.k === 'dash') { const L = clips()._; this.v = min(430, this.v + 900 * dt); const d = abs(mid.x - S.G.x) / u; S.G.x += sin(look) * min(d, this.v * dt) * u; S.G.y += (mid.y - S.G.y) * ease(dt, 0.15); S.yaw = look; S.ph += this.v / L.stride.run * dt; p = L.gait('run', S.ph, S.clock); const f = clamp(1 - d / 74, 0, 1); p.root.y += 17 * sin(PI * f); within = d < 40; if (d < 3) { puff(w, 9); S.say = 'roll'; this.to('wallow', 0.2, between(1.8, 3)); this.past = 'wallow'; this.all = 0; } }
        else if (this.k === 'out') { p = this.dog ? this.bolt(dt, w) : jump(t, this.a, this.b); S.yaw = this.dog ? S.yaw : wrap(S.yaw + clamp(wrap(this.face - S.yaw), -12 * dt, 12 * dt)); within = this.dog ? abs(S.G.x - P.x) < 60 * u : t < 0.4; if (!this.dog && t > 0.63 && !this.fell) { this.fell = true; S.say = 'thud'; fadeFrom(0.1); } if (t > (this.dog ? 0.62 : 0.8)) return null; stir = 0.9; }
        else {
          S.G.x += (mid.x - S.G.x) * ease(dt, 0.15); S.G.y += (mid.y - S.G.y) * ease(dt, 0.15); const burst = (every, n) => { this.flick -= dt; if (this.flick < 0) { this.flick = every * between(0.7, 1.4); puff(w, n); } };
          if (this.k === 'lurk') { const k = clamp(1.25 * sin(t * 1.15 + this.seed) + 0.35, 0, 1); p = Shape.POSTURES.tub(t, this.seed, 26, false, 0.75 - 0.65 * k); y = mix(-SINK * 0.9, 9, k); const e = wrap(-this.side * 0.5 - S.yaw); S.yaw = wrap(S.yaw + clamp(e, -2.4 * dt, 2.4 * dt)); p.head.yaw += 0.6 * sin(t * 1.3 + this.seed); stir = 0.16 + 0.3 * abs(sin(t * 3)); p.eyes.open = 1.08; } // nothing here but leaves, and two ears
          else if (this.k === 'swipe') { p = Shape.POSTURES.rear(t, this.seed); y = -SINK * 0.8; burst(0.55, 2); stir = 0.8; }
          else if (this.k === 'dive') { const f = clamp((t - 0.16) / 0.5, 0, 1); p = f > 0 && f < 1 ? Shape.leap(f) : crouch(S.clock, 0.9); y = -SINK + 44 * 4 * f * (1 - f) * 0.8; if (f >= 1 && !this.did) { this.did = true; puff(w, 6); S.say = 'roll'; } if (t < 0.1) this.did = false; stir = 1; }
          else if (this.k === 'spin') { S.yaw = wrap(S.yaw + 5.2 * dt * (this.seed % 2 ? 1 : -1)); S.ph += 2.6 * dt; p = Shape.creep(CP.lerp(Lib.clips.idle.pose(0.02), Lib.clips.walk.pose(frac(S.ph)), 0.8), 0.7, S.clock); y = -SINK * 0.7; burst(0.5, 1); stir = 1; }
          else if (this.k === 'wallow') { p = clips().purr360.at(min(2.4, 0.3 + t)); if (t > 2.1) p = clips().purr360.at(1.2 + (t % 1.1)); p.fx.hearts = 0; y = 9; burst(0.45, 2); stir = 1; }
          else if (this.k === 'dig') { p = clips().roll.at(t); p.dog.dig = 0; y = -SINK * 0.75; burst(0.3, 2); stir = 1; }
          else { const e = wrap(-this.side * 0.6 - S.yaw); S.yaw = wrap(S.yaw + clamp(e, -3 * dt, 3 * dt)); p = clips().idle.at(t); p.head.y += 3; p.head.yaw += 0.5 * sin(t * 2.2); y = -SINK; stir = 0.4; }
          if (t > this.long) this.next(w);
        }
        p.root.y = (p.root.y || 0) + y; if (within) { p.shadow = Object.assign({}, p.shadow, { alpha: 0 }); S.front = P.y + 1 + this.side * 0.2; } const X = P.x, Y = P.y; lens.clip = within ? (c) => Home.crest(c, 240 + X - S.A.x, 240 + Y - S.A.y, u) : null; lens.rustle = within ? { x: (X - S.G.x) / u, y: (Y - S.G.y) / u, at: (S.G.x - X) / u, k: stir, t: S.clock } : null; S.puff = !this.dog && within ? max(S.puff, 0.2) : S.puff; return p;
      },
      bolt(dt, w) { const L = clips()._, u = w.scale; this.v = min(400, (this.v || 0) + 1600 * dt); S.yaw = wrap(S.yaw + clamp(wrap(this.face - S.yaw), -13 * dt, 13 * dt)); const f = ss(0, 1, this.t / 0.6); S.G.x = mix(this.a.x, this.b.x, f); S.G.y = mix(this.a.y, this.b.y, f); S.ph += 330 / L.stride.run * dt; const p = L.gait('run', S.ph, S.clock); p.root.y += 13 * sin(PI * clamp(f * 1.6, 0, 1)); return p; } });
    const stalkAt = (t) => { const p = R.stalk(t + 0.4); p.eyes.open = 1.1; return p; };
    const frolic = (w, sec) => { S.side = place(w); if (!S.side) return [pause(0.4)]; const s = S.side; return [go((q) => { const P = q.heap; if (!P) return S.H; S.side = s; return onFloor({ x: P.x + s * (dog() ? 190 : 140) * q.scale, y: P.y + 6 * q.scale }, q); }, dog() ? 230 : 130), heap(sec), ...(dog() ? [once('shake', 1.1), pause(0.2), once('bow', 1.3)] : [pause(0.2), dice() < 0.5 ? R.shakeOff() : clean(between(3, 5))])]; };

    // ================================================================ put down right on it: see drop() in roam.js
    function seat(w, L, over, free) {
      const u = w.scale, nap = activeConfig.allowNaps !== false;
      if ((!kind() || dog()) && over('heap', 84, 78, 36) && some('heap', w).length < 2) { S.side = place(w); const o = some('heap', w)[0], s = o && o.s ? -o.s : L.x < w.heap.x ? -1 : 1; return { n: 'heap', x: s * 19 * u, y: -20 * u * SE, look: -s * (dog() ? 1.3 : 0.6), lift: -SINK * 0.7, dark: 1, front: 1 + s * 0.2, say: 'roll', burst: 11, clip: (k, P, h) => (h < 26 * u ? (c) => Home.crest(c, 240 + P.x - S.A.x, 240 + P.y - S.A.y, u) : null), go: () => { S.side = s; S.heapAt = S.clock + between(16, 45); return [heap(between(8, 15), true), ...(dog() ? [once('shake', 1.1), pause(0.2), once('bow', 1.3)] : [pause(0.2), dice() < 0.5 ? R.shakeOff() : clean(between(3, 5))])]; } }; }
      if (!land()) return null;
      if (over('garage', 82, 140, 44) && free('garage')) return { n: 'garage', x: 0, y: DEEP * SE * u, look: 0, front: 1, clip: (k, P) => gateway(P, u, k), go: () => [park(nap ? between(14, 26) : 0, true), pause(0.3)] };
      if (over('ramp', 74, 84, 34) && free('ramp')) { const E = run(w); if (E) { const at = perch(E), k = SLOPE.high / SLOPE.long, D = 0.62 * E.D, f = k * (at + D), r = k * max(0, at - D); return { n: 'ramp', x: (E.d * (at - SLOPE.long / 2)) * u, y: -SLOPE.deep / 2 * SE * u, look: E.d * PI / 2, lift: (f + r) / 2, tilt: -atan2(f - r, 2 * D), front: 2, dark: 1, go: () => { S.rampAt = S.clock + between(25, 60); return [hop(true), pause(0.5)]; } }; } }
      return null;
    }
    // it lands on a toy, or among the cones: these are no places to sit in
    function besides(w) {
      const m = !kind() && !S.tired && w.toys.mousie; if (m && m.st === LIE.free && m.h < 20 * w.scale && hypot(m.x - S.G.x, 1.5 * (m.y - S.G.y)) < 75 * w.scale) return [R.mousing()];
      if (dog() && !S.tired) { const n = TOY.find((k) => w.toys[k] && w.toys[k].st === LIE.free && w.toys[k].h < 20 * w.scale && hypot(w.toys[k].x - S.G.x, 1.5 * (w.toys[k].y - S.G.y)) < 75 * w.scale); if (n) return [fetch(n, true)]; }
      if (land() && w.cones && w.cones.length > 1 && !some('cones', w).length && S.G.x > w.cones[0].x - 70 * w.scale && S.G.x < w.cones[w.cones.length - 1].x + 70 * w.scale && abs(S.G.y - w.cones[0].y) < 34 * w.scale && course(w)) { S.coneAt = S.clock + between(25, 60); return toCones(w); }
      return null;
    }

    // and a cone it comes down on falls over
    function thump(w) { if (!land() || !w.cones) return; const i = w.cones.findIndex((c) => !c.down && hypot(c.x - S.G.x, (c.y - S.G.y) / SE) < 34 * w.scale); if (i >= 0) { const s = w.cones[i].x < S.G.x ? -1 : 1; S.swat = [-7, i, s * 130 * w.scale, 30 * w.scale]; } }

    const like = (n) => (nature().w[n] === undefined ? 1 : nature().w[n]);
    // how much each of them would like to do it now: added to the weights in `decide`
    function wishes(w) {
      const E = S.energy, D = dog(), B = w.toys.bone, at = (n) => D && w.toys[n] && w.toys[n].st === LIE.free && S.clock > (S.toyAt[n] || 0) && inside(w.toys[n], w.box, 20 * w.scale) && !S.tired && !some(of(n), w).length, cars = land();
      return { rope: at('rope') && E > 0.2 ? 2.4 * E : 0, fetch: (at('ball') || at('disc')) && E > 0.25 ? 2.6 * E : 0, bone: at('bone') ? 1.8 : 0, unearth: D && B && B.st === LIE.earth && S.clock > S.digAt && !some(of('bone'), w).length ? 1.6 : 0, frolic: heaped(w) && E > 0.25 && S.clock > S.heapAt ? 3 * E : 0,
        slalom: cars && w.cones && S.clock > S.coneAt && !some('cones', w).length && course(w) ? 2.6 : 0, ramp: cars && w.ramp && S.clock > S.rampAt && !some('ramp', w).length && run(w) ? 2.6 : 0, park: garaged(w) ? 0.45 : 0 };
    }
    const MENU = {
      fetch: (w) => { const n = ['ball', 'disc'].filter((k) => w.toys[k] && w.toys[k].st === LIE.free && S.clock > (S.toyAt[k] || 0)); later(...(n.length ? [notice((q) => q.toys[n[0]]), fetch(n[floor(dice() * n.length)], true)] : [pause(0.4)])); },
      rope: () => later(notice((q) => q.toys.rope), fetch('rope')), bone: () => later(notice((q) => q.toys.bone), fetch('bone')), unearth: () => later(...unearth()),
      slalom: (w) => { S.coneAt = S.clock + between(25, 60); later(...toCones(w)); }, ramp: (w) => { S.rampAt = S.clock + between(25, 60); later(...toRamp(w)); }, park: (w) => later(...(toGarage(w, between(16, 34)) || [pause(0.5)])),
      frolic: (w) => { S.heapAt = S.clock + between(16, 45); later(...frolic(w, between(7, 15))); },
    };
    // what is new has to be tried
    function tryOut(n, w) {
      if (n === 'cones' && land() && course(w)) MENU.slalom(w); else if (n === 'ramp' && land() && run(w)) MENU.ramp(w); else if (n === 'garage' && garaged(w)) later(...toGarage(w, activeConfig.allowNaps === false ? 0 : between(9, 16))); else if (n === 'heap' && heaped(w)) MENU.frolic(w); else return false; return true;
    }
    // somebody is in the leaves: that looks like fun
    function join(dt, w) {
      const T = S.task; if (!heaped(w) || !T || T.led || T.firm || T.asleep || T.name === 'nap' || S.pal || S.carry || S.tired || S.energy < 0.25 || S.clock < S.heapAt - 14 || S.plan.some((q) => q.led || q.firm)) return;
      if (w.others.some((o) => o.d === 'heap' && o.m === 'foot') && span(w.heap, S.G, w) < 640 && dice() < dt * 0.3 * like('frolic')) { forget(); act(null); MENU.frolic(w); }
    }
    return { MENU, OFF: { fetch: 1, snap: 1, gnaw: 1, bury: 1, unearth: 1, slalom: 1, ramp: 1, park: 1, heap: 1 }, wishes, tryOut, heed, join, carrying, biting, garaged, toGarage, loose, dog, meal, reach, after, land, seat, besides, thump, take, rope, course: { units, bend, straight, way, roll, car, last, take, loose } };
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
