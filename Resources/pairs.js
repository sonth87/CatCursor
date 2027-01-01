'use strict';
/* What two of them do with each other, beyond the games roam.js knows (greet, tag, spar, wrestle): a part of it, see `meet` there. One invites, the other
 * comes along, and each sees no more of the other than its card.
 *   groom    one washes, or picks, or nibbles, the other holds still; then the other way round        nose     nose to nose, and that was that
 *   stare    who looks away first?              circle   dogs: what does the other one smell like?      tussle   dogs and big cats: mouth to mouth, and down on its back
 *   butt     goats, sheep, cattle: a few steps back, and head on                duel  crabs, with their pincers               dance  birds, for each other
 *   tug      a rope with a dog at each end
 * And what needs no invitation: to sit down beside somebody (join), to want the very place where somebody lies (evict), to herd whoever can be herded,
 * to howl because somebody howls */
(function (g) {
  const { sin, cos, abs, min, max, PI, hypot, atan2, floor } = Math, TAU = PI * 2;
  g.CatPairs = (R) => {
    const { S, SE, CE, clamp, mix, frac, ss, ease, wrap, Home, Mind, Kit, dice, between, pick, later, go, pause, once, sit, act, fadeFrom, hunt, gait, onFloor, inside, span, spot, kind, nature, forget, turn, turnTo, away, free, choose, meet, stalk, shout, More, Wits } = R, Moves = g.CatMoves, POSES = Moves.POSES, long = Wits.long;
    const group = (k) => { const n = k === 'cat' || !k ? null : k; return !n ? 'cat' : Moves.kin(n) === 'cat' ? 'big' : Moves.kin(n); }, me = () => group(kind()), wall = () => Date.now() / 1000, via = () => Moves.of(kind()).via, list = () => Moves.of(kind()).list;
    const like = (n) => (nature().w[n] === undefined ? 1 : nature().w[n]), HERD = { sheep: 3, goat: 2, cow: 1, dairycow: 1, hen: 1.6, chick: 1.8, turkey: 1.2, pig: 1.2 }, DROVER = { corgi: 2.4, husky: 0.5, poodle: 0.6, dachshund: 0.6 };

    // ---------------------------------------------------------------- how it looks
    const copy = (p, ...names) => { const q = Object.assign({}, p); for (const n of names) if (p[n]) q[n] = Object.assign({}, p[n]); return q; };
    /* Cats have three ways of it, both of them know which: way 0: both sit, and one licks the other over the ears; 1: an arm round its neck, so that
       it does not get away; 2: the other one lies there with its eyes shut, and the tongue comes from above */
    let stood = 0; const towards = (p, far, k) => { const to = (sin(stood) < 0 ? -far : far) - stood; p.root = Object.assign({}, p.root, { yaw: (p.root.yaw || 0) + Math.atan2(sin(to), cos(to)) * k }); return p; }; // half towards the viewer, so that one sees whose tongue that is. stood: the way it faced before
    const licks = (t, seed, way) => {
      const l = 0.5 + 0.5 * sin(t * TAU * 2), on = 1 - ss(0.84, 0.88, frac(t / 5.1)) * (1 - ss(0.95, 0.99, frac(t / 5.1))), k = ss(0, 0.4, t), q = sin(t * 0.7 + seed), p = copy(via().sit(t, seed, false), 'head', 'chest', 'mouth', 'eyes', 'legFL', 'legFR');
      p.chest.z += 5 * k; p.head.z += (way === 2 ? 12 : 9) * k + 1.5 * l * on; p.head.y += ((way === 2 ? -13 : 3) - 3 * l * on) * k; p.head.pitch = ((way === 2 ? 0.42 : 0.16) + 0.16 * l * on) * k; p.head.yaw = 0.14 * q; p.head.roll = (way === 1 ? 0.3 : 0.14) * (0.6 + 0.4 * q) * k; p.mouth.lick = (0.4 + 0.6 * l) * on * k; p.eyes.open = mix(0.9, way === 1 ? 0.5 : 0.06, on * k);
      if (way) for (const n of way === 1 ? ['legFL'] : ['legFR']) p[n] = { x: (n === 'legFL' ? 1 : -1) * 12, y: (way === 1 ? 33 : 17) * k, z: mix(17, 41, k), curl: 0.1 }; return towards(p, 0.92, k);
    };
    const enjoys = (t, seed, way) => {
      const p = copy(way === 2 ? POSES.sphinx(t, seed, false) : via().sit(t, seed, false), 'head', 'chest', 'eyes'), k = ss(0, 0.5, t), s = floor(seed) % 2 ? 1 : -1; p.head.roll = (s * 0.2 + 0.07 * sin(t * 1.3)) * k; p.head.pitch = (way === 2 ? -0.12 : 0.16 + 0.06 * sin(t * 1.7)) * k; p.head.y -= (way === 1 ? 7 : 3) * k; p.head.z += 2 * k; p.eyes.open = mix(1, 0.05, k); p.eyes.happy = way === 2 ? k : 0; return towards(p, 0.55, k);
    };
    const washes = (t, seed) => { // its tongue, its teeth or its fingers in the other one's fur
      const G = me(), sits = { cat: 1, big: 1, ape: 1, rat: 1 }[G], p = copy(sits ? via().sit(t, seed, false) : via().stand(t, seed, false), 'head', 'chest', 'mouth', 'eyes', 'dog', 'bird', 'legFL', 'legFR'), on = 1 - 0.85 * ss(0.8, 0.86, frac(t / 4.7)) * (1 - ss(0.94, 1, frac(t / 4.7))), l = 0.5 + 0.5 * sin(t * TAU * (G === 'bird' ? 2.6 : 1.9));
      if (p.bird) { p.bird.hpitch = (p.bird.hpitch || 0) + (0.35 + 0.3 * l) * on; p.bird.hyaw = 0.2 * sin(t * 0.9); return p; }
      p.head.z += (6 + 1.5 * l) * on; p.head.y += (G === 'horse' || G === 'ox' ? 5 : 1) - 3.4 * l * on; p.head.pitch = (p.head.pitch || 0) + (0.12 + 0.24 * l) * on; p.head.yaw = 0.22 * sin(t * 0.7 + seed); p.head.roll = (p.head.roll || 0) + 0.16 * sin(t * 0.7 + seed); p.eyes.open = mix(1, 0.35, on); p.chest.z += 1.6 * on;
      if (G === 'ape') { for (const [n, s, o] of [['legFL', 1, 0], ['legFR', -1, 1.6]]) p[n] = { x: s * 5, y: 41 + 2.4 * sin(t * 7 + o), z: 27 + 1.5 * cos(t * 7 + o), curl: 0.3 }; p.head.pitch = 0.2; return p; } // it looks for what may live in there, and eats it
      if (p.dog) { p.dog.jaw = 0.1 + 0.2 * l * on; p.dog.tongue = { dog: 1, big: 1, ox: 0.8, rat: 0 }[G] ? (0.4 + 0.6 * l) * on : 0; } else p.mouth.open = 0.24 * l * on; return p;
    };
    const washed = (t, seed) => { // ah
      const G = me(), p = copy({ cat: 1, big: 1, ape: 1, rat: 1 }[G] ? via().sit(t, seed, false) : via().stand(t, seed, false), 'head', 'chest', 'eyes', 'dog', 'bird'), s = floor(seed) % 2 ? 1 : -1; if (p.bird) { p.bird.hyaw = 0.5 * s; p.bird.hpitch = -0.1 + 0.1 * sin(t); p.eyes.open = 0.3; return p; }
      p.head.roll = (p.head.roll || 0) + s * (0.24 + 0.05 * sin(t * 1.3)); p.head.pitch = (p.head.pitch || 0) + 0.2 + 0.05 * sin(t * 1.7); p.head.y -= 3; p.eyes.open = 0.08; if (p.dog) { p.dog.jaw = 0; p.dog.tongue = 0; } return p;
    };
    const sniffs = (t) => { const p = copy(via().stand(t, 1, false), 'head', 'chest', 'bird', 'eyes', 'dog'), e = ss(0, 0.3, t), q = sin(t * 17); if (p.bird) { p.bird.hpitch = 0.25 * e; return p; } if (!p.head) return p; p.head.z += (7 + 0.8 * q) * e; p.head.y -= (4 - 0.5 * q) * e; p.head.pitch = (p.head.pitch || 0) + 0.1 * e; p.chest.z += 2.5 * e; if (p.dog) { p.dog.jaw = 0; p.dog.tongue = 0; } return p; };
    const glares = (t, seed) => { const L = list(), p = copy((L.stare || L.gaze || { f: via().sit }).f(t, seed, false), 'tail', 'eyes'); p.eyes.open = max(0.92, p.eyes.open); if (p.tail && p.tail.side !== undefined) { p.tail.side = 0.9 * sin(t * 3.1) + 0.4 * sin(t * 7.3); p.tail.curlSide = 0.8 * sin(t * 3.1 - 0.9); } return p; };
    const rams = (t) => { const p = copy(via().stand(S.clock, 1, false), 'root', 'head', 'chest', 'pelvis', 'eyes', 'dog'), e = ss(0, 0.07, t) * (1 - ss(0.3, 0.6, t)), j = sin(t * 60) * e; p.head.y -= 15 * e; p.head.z += 6 * e; p.head.pitch = (p.head.pitch || 0) + 0.75 * e; p.chest.y -= 4 * e; p.chest.z += 4 * e; p.pelvis.y += 2 * e; p.head.x = (p.head.x || 0) + 1.4 * j; p.eyes.open = mix(1, 0.1, e); return p; };
    const braced = (t, side) => { // all four feet dug in, and pull. Both follow the same clock: what one wins the other loses
      const u = wall(), k = clamp(0.65 * sin(u * 2.3) + 0.35 * sin(u * 5.9 + 1), -1, 1) * side, p = copy(Mind.clips(kind())._.stand(t), 'head', 'chest', 'pelvis', 'legFL', 'legFR', 'legBL', 'legBR', 'dog', 'tail', 'eyes'), e = ss(0, 0.25, t), z = (-5 - 8.5 * k) * e;
      p.pelvis.y -= 7 * e; p.pelvis.z += z - 2 * e; p.chest.y -= 5 * e; p.chest.z += z; p.head.y -= 13 * e; p.head.z += z * 0.7 + 3 * e; p.head.pitch = 0.08 * e; p.head.yaw = 0.13 * sin(u * 8.7) * e; p.head.roll = 0.22 * sin(u * 6.1 + side) * e; for (const l of ['legFL', 'legFR']) p[l].z += 7 * e; for (const l of ['legBL', 'legBR']) p[l].z += 3 * e; p.dog.jaw = 0.22; p.dog.tongue = 0; p.eyes.open = 0.9; Mind.clips(kind())._.wag(p, t, 0.5, 3, 0.9); return p;
    };
    const mouthing = (t, top) => { const q = POSES && g.CatPostures.POSTURES[top ? 'over' : 'under'](t, 2, sin(S.yaw) > 0.05), p = Moves.wear(kind(), t, q); if (p.dog) { p.dog.jaw = 0.25 + 0.25 * abs(sin(t * (top ? 7.7 : 8.9))); p.dog.tongue = 0.2; } p.head.yaw = (p.head.yaw || 0) + 0.24 * sin(t * 4.3); p.head.roll = (p.head.roll || 0) + 0.2 * sin(t * 5.7); return p; };

    // ================================================================ the games
    /* who: which groups play it, both of the same; any: with anybody. near: how far apart they stand. run(T, c): once a frame when they are face to face, -> true when
       it is over. after(T, c): what it comes to, -> tasks */
    const set = (s) => new Set(s.split(' ')), GAMES = {
      groom: { who: set('cat big dog horse ox goat ape rat bird pig'), near: 60, yes: 0, run(T, c) {
        if (!T.act0) { if (!c.look(80)) return false; T.act0 = true; stood = S.yaw; T.len = long(5, 16); T.seed = floor(dice() * 9); } const mine = (c.P.n % 2 === 0) === c.host; if (T.mine !== mine) { T.mine = mine; const way = me() === 'cat' ? (c.o.i + S.me + c.P.n) % 3 : -1; act(mine ? (T.fa = (t) => (way < 0 ? washes(t, T.seed) : licks(t, T.seed, way))) : (T.fb = (t) => (way < 0 ? washed(t, T.seed) : enjoys(t, T.seed, way)))); S.fade = 0.4; if (!mine) S.love = 2.4; if (!mine && !kind()) S.say = 'purr'; }
        T.cost = 0.0005; if (c.host && !T.swap && T.s > T.len * 0.55 && dice() < c.dt * 0.7) { T.swap = true; c.P.n++; } return c.host ? T.s > T.len : T.s > 20; },
        after: (T, c) => (c.host && me() === 'cat' && S.energy > 0.35 && dice() < 0.3 ? [pause(0.2), meet('spar', c.o.i, true)] : [sit(long(3, 14))]) }, // it tends to end in a fight
      nose: { any: 1, near: 64, yes: 0, run(T, c) { if (!T.act0) { if (!c.look(90)) return T.s > 3; T.act0 = true; T.s = 0; T.len = between(0.9, 2.2); act(sniffs); } return T.s > T.len; }, after: () => [dice() < 0.4 ? Wits.quip('sniff') : pause(long(0.3, 1.5))] },
      stare: { who: set('cat dog goat ape'), mix: 1, near: 100, yes: 0, run(T, c) { if (!T.act0) { if (!c.look(70)) return T.s > 4; T.act0 = true; T.s = 0; T.len = long(3, 12); act((t) => glares(t, 1)); S.cross = max(S.cross, 1.2); } T.cost = 0; return c.host ? T.s > T.len : T.s > 14; },
        after: (T, c) => { const r = dice(); return !c.host ? [r < 0.7 ? away(c.o, 190, 46) : pause(0.8), sit(long(3, 12))] : r < 0.35 && S.energy > 0.3 && (me() === 'cat') ? [meet('spar', c.o.i, true)] : [Wits.flow({ first: 'wash', sec: long(3, 12) })]; } }, // as if nothing had been
      circle: { who: set('dog'), near: 70, yes: 0, run(T, c) {
        if (!T.act0) { T.act0 = true; T.len = between(3, 6.5); } const u = c.w.scale, M = { x: (S.G.x + c.o.x) / 2, y: (S.G.y + c.o.y) / 2 }, a = atan2(S.G.x - M.x, (S.G.y - M.y) / SE) + 1.08, r = 104 * u; hunt(c.dt, c.w, onFloor({ x: M.x + sin(a) * r, y: M.y + cos(a) * r * SE }, c.w), 92); return T.s > T.len || c.d > 190; },
        after: (T, c) => (c.host && S.energy > 0.35 && dice() < 0.55 ? [once('bow', 1.4), meet(dice() < 0.5 ? 'tussle' : 'tag', c.o.i, true)] : [Wits.whim(c.w)]) },
      tussle: { who: set('dog big'), near: 52, yes: 1, run(T, c) {
        if (T.s < 0.9) { c.look(110); if (T.s > 0.3 && !S.act && list().bow) act(list().bow.f); return false; } S.pace = 0; T.cost = 0.011; if (!T.len) T.len = long(4, 13); const top = (c.P.n % 2 === 0) === c.host; if (T.top !== top) { T.top = top; act((t) => mouthing(t, top)); S.fade = 0.42; if (dice() < 0.3) S.say = 'meow'; } S.front = S.G.y + (top ? -14 : 14) * c.w.scale;
        if (c.host && dice() < c.dt * 0.32) c.P.n++; return c.host && T.s > T.len || T.s > 16 || c.d > 104; }, after: (T, c) => (c.host && S.energy > 0.4 && dice() < 0.4 ? [pause(0.2), meet('tag', c.o.i, true)] : [dice() < 0.7 && list().shake ? Wits.quip('shake') : pause(0.3), sit(long(2, 9))]) },
      butt: { who: set('goat ox'), near: 76, yes: 1, run(T, c) {
        const u = c.w.scale; if (!T.act0) { T.act0 = true; T.C = { x: clamp((S.G.x + c.o.x) / 2, c.w.box.l + 215 * u, max(c.w.box.l + 215 * u, c.w.box.r - 215 * u)), y: (S.G.y + c.o.y) / 2 }; T.side = S.G.x < c.o.x ? -1 : 1; T.j = 'back'; T.js = 0; T.n0 = c.P.n; T.many = 1 + floor(dice() * 3); } T.js += c.dt; T.cost = 0.01;
        if (T.j === 'back') { const q = onFloor({ x: T.C.x + T.side * 190 * u, y: T.C.y }, c.w); if (!T.far) { if (hunt(c.dt, c.w, q, 120) < 10 * u && S.reached || T.js > 4) T.far = true; } else if (turn(c.dt, c.w, c.o, T) && c.host && c.d > 140 && T.js > 1.4 || c.host && T.js > 7) c.P.n++; if (c.P.n > T.n0) { T.n0 = c.P.n; T.j = 'charge'; T.js = 0; T.at = null; S.pace = 60; } }
        else if (T.j === 'charge') { hunt(c.dt, c.w, onFloor({ x: c.o.x - (c.o.x - S.G.x) * 0.1, y: c.o.y }, c.w), 330); if (c.d < 92 || T.js > 1.8) { S.pace = 0; S.H.x = S.G.x + sin(S.yaw) * S.reach * u; S.H.y = S.G.y + cos(S.yaw) * S.reach * u * SE; T.j = 'clash'; T.js = 0; act(rams); if (c.d < 110) S.say = 'thud'; } }
        else if (T.js > 0.75) { act(null); T.j = 'back'; T.js = 0; T.far = false; T.many--; } return c.host ? T.many <= 0 && T.j === 'back' : T.s > 26; },
        after: () => [Wits.quip(list().toss ? 'toss' : 'shake'), sit(long(2, 9))] },
      duel: { who: set('crab'), near: 72, yes: 1, run(T, c) { if (!T.act0) { T.act0 = true; T.len = long(4, 11); T.next = 0.3; } c.look(80); T.next -= c.dt; if (T.next < 0) { S.hit = 1 + floor(dice() * 3); T.next = between(0.5, 1.4); if (dice() < 0.3) S.say = 'tap'; } return c.host ? T.s > T.len : T.s > 13; }, after: (T, c) => [c.host ? pause(0.4) : away(c.o, 150, 130)] },
      dance: { who: set('bird'), near: 88, yes: 0, run(T, c) { if (!T.act0) { if (!c.look(80)) return T.s > 4; T.act0 = true; T.len = between(5, 11); T.n1 = 0; } const C = Mind.clips(kind()), n = floor((T.s + (c.host ? 0 : 1.6)) / 3.6); if (n !== T.n1) { T.n1 = n; const m = C[['show', 'stretch', 'pawBoth'][floor(dice() * 3)]] || C.show; if (m) act((t) => m.at(m.loop ? t : min(t, m.duration))); if (dice() < 0.4) S.say = 'meow'; } return c.host ? T.s > T.len : T.s > 13; }, after: () => [pause(0.4)] },
      tug: { who: set('dog'), near: 122, yes: 1, ask: () => S.carry === 'rope', run(T, c) {
        const u = c.w.scale; if (!T.act0) { if (!c.look(90)) return T.s > 4; T.act0 = true; T.s = 0; T.len = long(4, 13); T.dir = c.host ? 1 : -1; act((t) => braced(t, T.dir)); } S.pace = 0; T.cost = 0.01; T.growl = (T.growl || 1) - c.dt; if (T.growl < 0) { T.growl = between(1.5, 4); if (dice() < 0.5) S.say = 'meow'; }
        const sk = shown && shown.sk, m = sk && Rig2(sk.mouthAt || sk.head), at = m && { x: S.A.x + shown.dx + m.x * u, y: S.A.y + shown.dy + m.y * u }; if (at) S.bite = [at.x - S.G.x, at.y - S.G.y]; // where it holds its end, for the other page
        if (c.host) { if (!S.carry) return true; S.tight = true; if (at && c.o.j) { const e = [m.x + (c.o.x + c.o.j[0] - at.x) / u, m.y + (c.o.y + c.o.j[1] - at.y) / u]; lens.prop = (x) => taut(x, [m.x, m.y], e, c.w.tint); } }
        return c.host ? T.s > T.len : T.s > 15; },
        after: (T, c) => { S.tight = false; lens.prop = null; if (!c.host) return dice() < 0.5 ? [meet('tag', c.o.i, true)] : [once('bow', 1.4), sit(long(2, 7))]; if (S.carry && dice() < 0.6) return More.rope(c.w, 'run'); if (S.carry) { const dx = c.o.x - S.G.x, dy = c.o.y - S.G.y, l = hypot(dx, dy) || 1; More.loose(c.w, dx / l * 190, dy / l * 190, 150); } S.toyAt.rope = S.clock + between(14, 40); return [pause(0.5), once('shake', 1.1)]; } },
    };
    const Rig2 = (p) => g.CatRig.project(p);
    function taut(c, a, b, tint) { const dark = '#8A6B3E'; c.lineCap = 'round'; for (const [col, w] of [['#FAFAF7', 9], [dark, 6.4], ['#F4E8CF', 4.8]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); } c.save(); c.setLineDash([3.2, 5]); c.lineCap = 'butt'; c.strokeStyle = tint || '#C23A54'; c.lineWidth = 4.6; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); c.restore(); }

    const fits = (game, o) => { const Q = GAMES[game]; if (!Q) return true; const a = me(), b = group(o.k); if (a === 'vehicle' || b === 'vehicle' || a === 'serpent' || b === 'serpent') return false; return Q.any || (Q.who.has(a) && (a === b || Q.mix && Q.who.has(b) || game === 'groom' && a === 'ape' && b !== 'crab' && b !== 'soft')); };
    // once a frame of `meet`, when they have come together. -> true: it is over
    function run(T, game, dt, w, o, d, host, near, look) { const c = { dt, w, o, d, host, near, P: S.pal, look: (v) => { const e = abs(turnTo(o)), ok = e < 0.3 && abs(d - near) < 26; if (!ok || !T.act0) look(v); return ok || T.s > 1.6; } }; return GAMES[game].run(T, c); }
    // and what it comes to, for each of them
    function close(T, game, w, o, host) { const Q = GAMES[game], c = { w, o, host }; if (o) S.shy[o.i] = S.clock + between(8, 20); later(...[o && T.act0 && Q.after ? Q.after(T, c) : pause(0.4)].flat()); return true; }

    // ================================================================ without being asked
    // beside somebody who has made itself comfortable
    const settled = (w) => w.others.filter((o) => o.m === 'foot' && !o.z && o.p < 0 && ['sit', 'nap', 'wash', 'knead', 'belly'].includes(o.d) && group(o.k) !== 'vehicle' && span(o, S.G, w) < 900 && !w.others.some((q) => q !== o && span(q, o, w) < 84));
    const join = (w) => { const all = settled(w), o = all[floor(dice() * all.length)]; if (!o) return [pause(0.3)]; const s = S.G.x < o.x ? -1 : 1, side = [s, -s].find((q) => inside({ x: o.x + q * 78 * w.scale, y: o.y }, w.box, -4)) || s; return [go((q) => { const f = q.others.find((e) => e.i === o.i) || o; return onFloor({ x: f.x + side * (78 + S.reach) * q.scale, y: f.y + 3 }, q); }, 84), go((q) => { const f = q.others.find((e) => e.i === o.i) || o; return onFloor({ x: f.x + side * 60 * q.scale, y: f.y + 5 }, q); }, 60), Wits.flow({ sec: long(7, 40), sleep: S.energy < 0.35 * nature().top && activeConfig.allowNaps !== false, lean: { loaf: 2, sphinx: 2, wash: 1.6 } })]; };

    // that is my place!
    const CLAIM = { carton: 1, catbed: 1, tower: 1, house: 1, kennel: 1, cushion: 1 }, held = (w) => w.others.filter((o) => o.u && CLAIM[o.u] && w[o.u] && ['den', 'couch', 'perch'].includes(o.d) && group(o.k) === me() && span(o, S.G, w) < 900);
    const evict = (id) => ({ name: 'evict', cost: 0.003, begin() { act(null); this.s = 0; this.k = 'go'; S.pal = { id, game: 'evict', host: true, n: 0 }; this.long = long(4, 12); }, end() { S.pal = null; act(null); },
      step(dt, w, t) {
        const o = w.others.find((q) => q.i === id); this.s += dt; if (!o || t > 24) return true; if (!o.u || !CLAIM[o.u]) { const n = this.n; if (n && w[n] && this.k === 'wait') { later(pause(0.4)); if (R.occupy(n, w)) S.say = 'purr'; } return true; } this.n = o.u; const P = w[o.u]; if (!P) return true; const K = Home.KINDS[o.u], s = S.G.x < P.x ? -1 : 1, q = onFloor({ x: P.x + s * (K.floor[0] + 46) * w.scale, y: P.y + 26 * w.scale }, w);
        if (this.k === 'go') { if (hunt(dt, w, q, 92) < 12 * w.scale && S.reached || this.s > 9) { this.k = 'wait'; this.s = 0; S.pace = 0; } return false; } S.pace = 0; const there = turn(dt, w, P, this); if (there && !S.act) { const L = list(), m = L.beckon || L.givepaw || L.stare || L.sit; act((u) => (frac(u / 4.2) < 0.55 ? glares(u, 1) : m.f(u, 1, false))); } S.pal.n = floor(this.s); if (this.s > this.long) { later(dice() < 0.5 ? away(P, 170, 80) : sit(long(3, 10))); return true; } return false;
      } });

    // a dog and its flock, whether that knows of it or not
    const flock = (w) => (DROVER[kind()] ? w.others.filter((o) => HERD[o.k] && o.m === 'foot' && !o.z && !o.u && o.p < 0 && !((S.shy[o.i] || 0) > S.clock)) : []);
    const herding = (id, sec) => ({ name: 'herd', cost: 0.009, begin(w) { act(null); this.s = 0; this.to = spot(w, 250, 900); S.pal = { id, game: 'herd', host: true, n: 0 }; }, end() { S.pal = null; S.shy[id] = S.clock + between(30, 70); act(null); },
      step(dt, w, t) { // always on the far side of it, seen from where it is to go
        const o = w.others.find((q) => q.i === id); this.s += dt; if (!o || o.m !== 'foot' || o.z || o.u || t > sec) { later(once('bow', 1.3), sit(long(2, 7))); return true; } const u = w.scale, dx = o.x - this.to.x, dy = (o.y - this.to.y) / SE, l = hypot(dx, dy) || 1; if (l < 90 * u) this.to = spot(w, 250, 900);
        const swing = 0.5 * sin(t * 1.3), a = atan2(dx, dy) + swing, q = onFloor({ x: o.x + sin(a) * 104 * u, y: o.y + cos(a) * 104 * u * SE }, w), d = hunt(dt, w, q, 210); if (d < 26 * u && this.s > 2.4) { this.s = 0; S.pal.n++; if (dice() < 0.4) S.say = 'meow'; } return false;
      } });

    // ---------------------------------------------------------------- what the others do to it, once a frame. -> true: it has made up its mind
    const calls = () => { const G = me(); return G === 'dog' ? 'howl' : G === 'ox' || G === 'goat' ? 'moo' : ''; };
    const voice = () => { const G = me(), C = Mind.clips(kind()), m = G === 'dog' ? (C.howl ? 'howl' : 'meow') : 'meow'; return { name: 'call', rest: 1, begin() { act(null); if (C[m]) act((t) => C[m].at(C[m].loop ? t : min(t, C[m].duration))); S.say = 'meow'; this.long = C[m] ? min(4, C[m].duration) : 1.4; shout(calls()); }, step(dt, w, t) { return t > this.long; }, end() { act(null); } }; };
    function heed(dt, w) {
      const T = S.task; if (!T || S.mode !== 'foot') return false; const busy = T.firm || S.plan.some((q) => q.led || q.firm), asleep = T.asleep || T.name === 'nap';
      for (const o of w.others) {
        const d = span(o, S.G, w);
        if (o.g === 'evict' && o.p === S.me && o.n > 0 && T.led && !T.soon && (S.moved = S.moved || {})[o.i] !== o.n) { S.moved[o.i] = o.n; const N = { grumpy: 0.04, shy: 0.4, sweet: 0.34, lazy: 0.05 }[S.temper] || 0.16; if (dice() < N) { T.leave(true); return true; } } // all right, all right
        if (o.g === 'herd' && o.p === S.me && !busy && !T.led && !asleep && !S.pal && d < 150 && (S.herded || 0) < S.clock) { S.herded = S.clock + 1.1; forget(); act(null); later(away(o, 130, between(95, 170)), pause(long(0.3, 1.4))); return true; }
        if (o.e && calls() && (S.chimed = S.chimed || {})[o.i] !== o.e) { S.chimed[o.i] = o.e; const what = o.e.replace(/\d+$/, ''); if (what === calls() && !busy && !T.led && !S.pal && !(asleep && dice() < 0.6) && dice() < 0.55) { forget(); act(null); later(pause(long(0.2, 1.4)), voice(), pause(0.3)); return true; } }
      } return false;
    }

    // ================================================================ what it would like to do now
    function wishes(w) {
      if (Moves.of(kind()) === null) return {}; const W = {}, E = S.energy, all = w.others.filter(free), can = (n) => all.some((o) => fits(n, o)); if (all.length) {
        if (can('groom')) W.groom = me() === 'cat' ? 3 : 1.5; if (can('nose')) W.nose = 0.7; if (E > 0.3) { if (can('circle')) W.circle = 1.5; if (can('tussle')) W.tussle = 2.4 * E; if (can('butt')) W.butt = 1.6 * E; if (can('duel')) W.duel = 1.8 * E; } if (can('dance')) W.dance = 0.9; if (can('stare')) W.stare = me() === 'cat' ? 0.6 : 0.25; }
      if (settled(w).length) W.join = 0.9; if (held(w).length) W.evict = 0.35; const F = flock(w); if (F.length && E > 0.3) W.herd = 1.1 * DROVER[kind()] * E; if (calls() && Mind.clips(kind()).howl) W.howl = 0.35; else if (calls()) W.howl = 0.18; return W;
    }
    const ask = (game) => (w) => { const o = choose(w, game); later(...(o ? [meet(game, o.i, true)] : [pause(0.4)])); };
    const MENU = { ...Object.fromEntries(Object.keys(GAMES).filter((n) => n !== 'tug').map((n) => [n, ask(n)])), join: (w) => later(...join(w)), evict: (w) => { const all = held(w), o = all[floor(dice() * all.length)]; later(o ? evict(o.i) : pause(0.4)); },
      herd: (w) => { const all = flock(w), o = all.length && all[+pick(Object.fromEntries(all.map((q, i) => [i, HERD[q.k] / (0.4 + span(q, S.G, w) / 400)])))]; later(o ? herding(o.i, long(6, 20)) : pause(0.4)); }, howl: () => later(voice(), pause(0.3)) };
    return { GAMES, gentle: (n) => n === 'greet' || Boolean(GAMES[n] && !GAMES[n].yes), MENU, wishes, fits, run, close, heed, group, evict, join };
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
