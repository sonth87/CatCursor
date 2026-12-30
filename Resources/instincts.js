'use strict';
/* CatInstincts: how an animal makes up its mind. Nothing in here is a list of things to do one after the other. It has needs that grow and are stilled again, tastes
 * of its own that stay the same for life, it gets tired of what it has just done, and what it does makes it feel like something else: washing after a meal,
 * a stretch after a nap. All of that only tips the scales; what comes then is decided on the spot, again and again, and it may drop what it is doing halfway.
 *
 *   flow      it stays where it is and lives: from one posture into the next, a paw licked in between, a yawn, a look round, up again when it has had enough.
 *             What it can do there comes from the tables in moves.js and kinmoves.js
 *   weigh     which of the larger things it feels like, see MENU in roam.js
 *   glance    where its eyes and ears are meanwhile: at whoever moves, at the pointer, at nothing in particular
 *   mull      on the way to nowhere in particular it stops, sniffs, thinks better of it */
(function (g) {
  const { sin, cos, abs, min, max, exp, hypot, floor, sqrt, PI, atan2 } = Math, TAU = PI * 2;
  g.CatInstincts = (R) => {
    const { S, SE, clamp, mix, frac, ss, ease, wrap, Kit, dice, between, pick, later, go, pause, act, kind, nature, forget, blendOf, span, spot, cry, inside } = R, Moves = g.CatMoves;
    const long = (a, b) => a * (b / a) ** dice(); // more often short than long
    const table = () => Moves.of(kind()), hump = (t, a, b, c, d) => ss(a, b, t) * (1 - ss(c, d, t));

    // ---------------------------------------------------------------- what kind of a fellow it is
    const known = new Map(), hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return ((h ^ h >>> 15) >>> 0) / 4294967296; };
    // for each thing a factor of its own, about 0.4 to 2.4: one is always washing, the other never misses a yawn
    const taste = (what) => { const who = (activeStyle ? activeStyle.id || activeStyle.species : 'cat') + S.me + what; if (!known.has(who)) known.set(who, exp(0.42 * clamp(sqrt(-2 * Math.log(hash(who) + 1e-9)) * cos(TAU * hash(who + '*')), -2.1, 2.1))); return known.get(who); };

    // ---------------------------------------------------------------- what it wants
    const NEEDS = { wash: 120, stretch: 170, claw: 170, social: 110, fun: 90, roam: 55 }; // seconds from none to all of it
    const need = (n) => (S.need[n] === undefined ? 0.5 : S.need[n]), sated = (n, by = 0.4) => { if (n) S.need[n] = max(0, need(n) - by); };
    const fresh = (what) => { const h = S.habit[what]; return h ? 1 - 0.92 * exp(-(S.clock - h.at) / h.tau) : 1; };
    const did = (what, tau) => { const h = S.habit[what], n = h ? h.n * exp(-(S.clock - h.at) / 240) + 1 : 1; S.habit[what] = { at: S.clock, n, tau: tau * (0.6 + 0.4 * n) }; };
    // for a while it is more inclined to this than to that: { what: how many times }
    const lean = (what, sec) => { S.leans.push({ what, sec, till: S.clock + sec }); };
    const leaning = (n, kin) => { let k = 1; for (const q of S.leans) { const left = (q.till - S.clock) / q.sec, v = q.what[n] === undefined ? q.what[kin] : q.what[n]; if (left > 0 && v !== undefined) k *= 1 + (v - 1) * min(1, left * 1.6); } return k; };
    // cats at dusk and dawn, mice by night, the others while it is light
    const awake = () => { const h = S.hour === undefined ? new Date().getHours() : S.hour, k = Moves.kin(kind()), dark = h >= 21 || h < 5; return k === 'cat' ? (h >= 17 && h < 22 || h >= 5 && h < 9 ? 1.25 : h >= 11 && h < 16 ? 0.8 : 1) : k === 'rat' ? (dark || h >= 19 ? 1.25 : 0.8) : k === 'vehicle' ? 1 : dark ? 0.75 : h < 10 ? 1.15 : 1; };

    // ---------------------------------------------------------------- what next, from this position
    const LEVEL = { stand: 0, sit: 1, low: 2, side: 3, back: 4 }, ROW = ['stand', 'sit', 'low', 'side', 'back'], apart = (a, b) => (a === b ? 0 : LEVEL[a] + LEVEL[b] === 2 && LEVEL[a] !== 1 ? 1 : abs(LEVEL[a] - LEVEL[b]));
    const way = (a, b) => { const all = []; let i = LEVEL[a]; const to = LEVEL[b], d = Math.sign(to - i); while (i !== to) { i += d; if (i !== to && !(i === 1)) all.push(ROW[i]); } return all; }; // it need not sit down to lie down
    const TEMPER = { wash: 'wash', stretch: 'stretch', claw: 'rake', knead: 'knead', loll: 'belly', fun: 'zoom', feel: 'inspect', paw: 'petal', feed: 'eat' };
    function liking(m) {
      const N = nature(), e = clamp(S.energy / N.top, 0, 1), key = TEMPER[m.kin], own = m.sleep ? N.sleeps[m.name] : m.stay ? N.sits[m.name] : undefined; let k = key && N.w[key] !== undefined ? max(0.06, sqrt(N.w[key])) : 1;
      if (own !== undefined) k = max(0.1, own / 1.6); return m.w * k * taste(m.name) * fresh(m.name) * leaning(m.name, m.kin) * (m.mood === 'lively' ? 0.12 + 1.5 * e * awake() : m.mood === 'drowsy' ? 0.2 + 1.7 * (1 - e) : 1) * (m.need ? 0.25 + 1.6 * need(m.need) : 1);
    }
    function next(T, lv, w, o) { // o: sleep, far, stays: how much rather it changes its posture than does something, of: only these
      const W = {}; for (const n in T.list) { const m = T.list[n], d = apart(lv, m.at); if (Boolean(m.sleep) !== Boolean(o.sleep) || d > (o.far || 1) || o.of && !o.of(m) || o.on && !o.on.includes(m.at) && !(m.at === 'stand' && o.on.includes('up') && !m.stay) || m.sees === 'fly' && !(w.fly || w.leaves.some((l) => l.h > 60))) continue; W[n] = liking(m) * (d ? (m.stay ? 0.55 : 0.3) / d : 1) * (m.stay ? o.stays : 1) + 1e-6; }
      return Object.keys(W).length ? T.list[pick(W)] : null;
    }
    const named = (T, first, lv, w, sleep, on) => T.list[first] || next(T, lv, w, { on, sleep, far: 4, stays: 0.4, of: (m) => m.kin === first }) || null;

    /* o.sec: about how long; first: what it begins with, by name or by kin; sleep: it goes to sleep; quick: that one thing, and up again; calm: nothing but sitting
       and lying; until(w): something else that ends it.
       inner: part of a task that leads it by hand, on a perch or in a bed: it is asked for its poses there, see living(). on: the positions there is room for; extra: what can be done only there */
    const COMPACT = { curl: 1, mask: 1, pillow: 1, asleep: 1, ball: 1, sploot: 1 };
    const flow = (o = {}) => (!table() ? pause(clamp(o.sec || 0.6, 0.6, 7)) : { name: o.sleep ? 'nap' : 'sit', rest: 1, flow: true, f: '', cost: 0.0025,
      begin(w) { const own = table(); this.T = o.extra ? { list: Object.assign({}, own.list, o.extra), via: own.via } : own; this.clock = 0; this.flip = sin(S.yaw) > 0.05; this.lv = o.lv || 'stand'; this.left = o.sec === undefined ? long(4, 26) : o.sec; this.asleep = false; this.base = null; this.kind = kind(); this.held = null; this.seg = { f: this.T.via.stand, t0: 0, ts: 0, long: 0, chain: [], till: 0, seed: 0 }; this.now = null; this.m = null; if (!o.inner) { act(this.show = (t) => this.at(t)); S.actT = 0; } if (o.lean) lean(o.lean, 40); this.turn(w, o.first); },
      time() { return o.inner ? this.clock : S.actT; },
      at(t) {
        const q = this.seg, n = q.chain.length + 1; let p;
        if (t < q.t0 + q.long && this.held) { const s = n * ss(0, 1, (t - q.t0) / q.long), i = min(n - 1, floor(s)), one = (j) => (j === 0 ? this.held : j === n ? q.f(max(0, t - q.ts), q.seed, this.flip) : this.T.via[q.chain[j - 1]](0.6, q.seed, this.flip)); p = blendOf(this.kind)(one(i), one(i + 1), s - i); } else p = q.f(max(0, t - q.ts), q.seed, this.flip);
        if (this.asleep && t - q.ts > 7) this.dream(p, t - q.ts); this.now = p; return Object.assign({}, p, { root: Object.assign({}, p.root) });
      },
      dream(p, t) { const u = t + q3(this.seg.seed), e = hump(frac(u / 13.7), 0.6, 0.63, 0.7, 0.74), f = u * 21; if (p.bird || p.crab || p.serp) return; if (e > 0.01) { for (const [l, k] of [['legFL', 0], ['legBR', 2]]) p[l] = Object.assign({}, p[l], { z: p[l].z + 1.7 * e * sin(f + k), y: p[l].y + 0.8 * e * max(0, sin(f + k)) }); p.earL = Object.assign({}, p.earL, { splay: (p.earL.splay || 0) + 0.25 * e * sin(f * 0.7) }); } const o1 = hump(frac(u / 31), 0.8, 0.82, 0.86, 0.89); if (o1 > 0.02) { p.eyes = Object.assign({}, p.eyes, { open: max(p.eyes.open, 0.42 * o1) }); if (p.fx) p.fx = Object.assign({}, p.fx, { zzz: p.fx.zzz * (1 - o1) }); } }, // it runs in its sleep; now and then an eye opens a little
      enter(m, sec) { // on to the next thing
        const t = this.time(), chain = way(this.lv, m.at), seed = floor(dice() * 99), n = chain.length + 1, T = this.held || this.now ? (0.24 + 0.27 * (n - 1) + (this.lv === m.at ? 0.1 : 0.14)) * between(0.85, 1.35) : 0.01, dur = m.len ? m.len(seed) : m.sec ? (m.sec[1] ? long(m.sec[0], m.sec[1]) * (m.stay && dice() < 0.08 ? 1.9 : 1) : m.sec[0]) : 0;
        this.held = this.now; const long1 = this.held ? T : 0; this.seg = { f: m.f, t0: t, long: long1, ts: t + long1 * (m.stay ? 0 : 0.6), chain, seed, till: t + long1 + (sec === undefined ? dur : sec) - (m.stay ? 0 : long1 * 0.4) }; this.m = m; this.lv = m.to || m.at; this.still = Boolean(m.still);
        this.asleep = Boolean(m.sleep); this.cost = this.asleep ? -0.02 : m.kin === 'fun' ? 0.008 : 0.0025; this.name = m.sleep ? 'nap' : m.kin === 'wash' || m.kin === 'stretch' || m.kin === 'knead' ? m.kin : m.at === 'back' && !m.stay ? 'belly' : 'sit'; this.f = m.sleep && COMPACT[m.name] ? '' : m.name || '';
        if (m.stay) this.base = m; if (m.name) did(m.name, m.stay ? 34 : 26); sated(m.need, 0.3); if (m.kin === 'fun') sated('fun', 0.25); if (m.say) cry(m); if (m.purr && dice() < m.purr) S.say = 'purr'; return false;
      },
      turn(w, first) { // what now? -> true: it has had enough
        const T = this.T, lv = this.lv, up = { at: 'stand', f: T.via.stand, sec: [0.05], stay: 1 }; let m = null;
        if (this.out) return true;
        if (this.asleep) {
          if (this.left > 0 && S.energy < nature().top) return this.enter(next(T, lv, w, { on: o.on, sleep: 1, stays: 1 }) || this.m); // it only turns over
          lean({ stretch: 7, yawn: 6, yawnlow: 9, lowyawn: 9, wash: 2, scratch: 3, rake: 3, nap: 0.05, sleep: 0.05, drink: 2, eat: 1.6 }, 45); this.asleep = false; this.woken = true; this.base = null; this.left = dice() < 0.3 ? 0.5 : long(2, 14); m = next(T, lv, w, { on: o.on, stays: 1.4 });
          if (m) return this.enter(m); // awake, but not up yet
        }
        if (first) m = named(T, first, lv, w, o.sleep, o.on); else if (o.sleep && !this.woken) m = next(T, lv, w, { on: o.on, sleep: 1, far: 4, stays: 1 });
        if (m) return this.enter(m); if (o.quick && this.m) this.left = 0;
        if (this.left <= 0 || o.until && o.until(w)) { // up it gets, some with a stretch, some with a shake
          this.out = true; if (lv === 'stand') return true; if (!o.quick && dice() < 0.34 && (m = next(T, 'stand', w, { on: o.on, stays: 0, of: (q) => q.at === 'stand' && !q.stay && { stretch: 1, wash: 1, feel: 1 }[q.kin] }))) return this.enter(m); return this.enter(up);
        }
        const rests = this.m && this.m.stay; if (!rests && this.base && apart(lv, this.base.at) < 2 && dice() < 0.6) return this.enter(this.base, long(1.2, this.base.sec[1])); // as it sat before
        if (this.soon) { m = this.soon; this.soon = null; return this.enter(m); }
        return this.enter(next(T, lv, w, { on: o.on, stays: rests ? 0.5 : 1.5, of: o.calm && ((q) => q.stay || q.kin === 'wash' || q.kin === 'feel') }) || up);
      },
      step(dt, w) {
        this.left -= dt; this.clock += dt; const t = this.time(), q = this.seg, on = t > q.t0 + q.long + 0.2; this.rest = !on ? 1 : this.asleep ? 4 : this.m && this.m.stay ? 2 : 1; if (!o.inner && S.act !== this.show) return true;
        if (this.asleep && S.energy >= nature().top && this.left > 0.1 && on) this.left = 0; if (t < q.till && !(this.asleep && this.left <= 0 && on)) return false; return this.turn(w);
      }, end() { if (!o.inner) act(null); } });
    /* The same as part of a task that leads it by hand: call it every frame, and it says what it looks like; null once it is up again */
    function living(T, dt, w, o) {
      if (!T.life) { T.life = flow(Object.assign({ inner: true }, o)); T.life.begin(w); } const L = T.life, done = L.step(dt, w); T.asleep = L.asleep; T.cost = L.asleep ? -0.022 : 0.001; T.rest = L.rest; T.f = L.f; T.still = L.still; if (done) { T.life = null; T.asleep = false; return null; } return L.at(L.clock);
    }
    const q3 = (seed) => seed * 1.7;
    const quip = (first) => flow({ first, quick: true, sec: 0 }); // just this one thing
    // something it does standing up, whatever comes to its mind
    const whim = (w) => { const T = table(), m = T && next(T, 'stand', w, { stays: 0, of: (q) => q.at === 'stand' && !q.stay || q.at === 'sit' && !q.stay && dice() < 0.5 }); return m ? quip(m.name) : pause(between(0.3, 1)); };

    // ---------------------------------------------------------------- which of the larger things
    const WANT = { wash: 'wash', stretch: 'stretch', rake: 'claw', scratch: 'claw', greet: 'social', trail: 'social', tag: 'social', spar: 'social', wrestle: 'social', rub: 'social', court: 'social', groom: 'social', join: 'social', circle: 'social', butt: 'social', nose: 'social', stare: 'social', tussle: 'social', duel: 'social', dance: 'social', evict: 'social', herd: 'fun', bat: 'fun', feather: 'fun', mousie: 'fun', burrow: 'fun', rope: 'fun', nip: 'fun', hydrant: 'roam', zoom: 'fun', hunt: 'fun', play: 'fun', flutter: 'fun', petal: 'fun', fetch: 'fun', frolic: 'fun', heap: 'fun', stroll: 'roam', trot: 'roam', inspect: 'roam' };
    const BUSY = { zoom: 1, trot: 1, hunt: 1, tag: 1, spar: 1, wrestle: 1, flutter: 1, petal: 1, fetch: 1, frolic: 1, play: 1, bat: 1, feather: 1, mousie: 1, rope: 1, tussle: 1, butt: 1, herd: 1 }, ALIAS = { tussle: 'wrestle', butt: 'spar', duel: 'spar', stare: 'spar', rope: 'fetch', bat: 'flutter', feather: 'flutter', mousie: 'hunt', burrow: 'frolic', groom: 'greet', nose: 'greet', join: 'greet', circle: 'greet', dance: 'greet', herd: 'trail', nip: 'belly', bed: 'sit', perch: 'inspect', cushion: 'sit', hydrant: 'inspect' }, PLACE = { scratch: ['board', 'post', 'tower'], eat: ['bowls'], drink: ['bowls'], hide: ['carton', 'house'], perch: ['tower'], bat: ['tower'], feather: ['feather'], bed: ['catbed'], nip: ['catnip'], burrow: ['tunnel'], cushion: ['cushion'], hydrant: ['hydrant'] };
    function weigh(W, w) {
      const day = awake(), N = nature(); S.leans = S.leans.filter((q) => q.till > S.clock);
      for (const n in W) { if (!W[n]) continue; const own = N.w[n] !== undefined ? N.w[n] : ALIAS[n] && N.w[ALIAS[n]] !== undefined ? clamp(N.w[ALIAS[n]], 0.15, 2.4) : 1; W[n] *= own; W[n] *= taste('+' + n) * fresh('+' + n) * leaning(n) * (WANT[n] ? 0.4 + 1.2 * need(WANT[n]) : 1) * (BUSY[n] ? day : n === 'nap' ? day ** -1.5 : 1); const P = PLACE[n] && PLACE[n].map((q) => w[q]).find(Boolean); if (P) W[n] *= 1.4 / (0.75 + span(P, S.G, w) / 600); }
      // the more there is to do here, the less it just walks about: but things are not all there is
      const things = ['perch', 'bat', 'feather', 'bed', 'nip', 'burrow', 'cushion', 'hydrant', 'mousie', 'rope', 'fetch', 'bone', 'frolic', 'scratch', 'hide', 'ball', 'play'], sum = things.reduce((a, n) => a + (W[n] || 0), 0), all = Object.values(W).reduce((a, v) => a + (v || 0), 0), k = sum > 0.45 * all && all - sum > 0.3 ? 0.82 * (all - sum) / sum : 1; if (k < 1) for (const n of things) if (W[n]) W[n] *= k; return W;
    }
    const FAR = { tag: 45, spar: 45, wrestle: 45, tussle: 45, greet: 35, nose: 45, butt: 60, zoom: 40, frolic: 50, stretch: 40, flutter: 40, scratch: 60, eat: 60, drink: 45, perch: 110, bat: 50, feather: 45, bed: 55, nip: 150, burrow: 45, cushion: 50, hydrant: 80, mousie: 30, evict: 90, herd: 60, howl: 90, stare: 60, groom: 50, join: 40 }; // how long it takes until the same thing is tempting again
    const chosen = (n) => { did('+' + n, n === 'nap' ? 20 : FAR[n] || 15); sated(WANT[n], 0.45); const L = AFTER[n]; if (L) lean(L[0], L[1]); };
    // what it feels like afterwards, more or less
    const AFTER = { eat: [{ wash: 6, chestlick: 3, drink: 3, nap: 1.8, sit: 1.5, lips: 6, eat: 0.1 }, 50], drink: [{ lips: 6, shake: 2, wash: 1.6, drink: 0.1 }, 25], zoom: [{ wash: 5, sit: 3, drink: 2.5, flop: 5, panting: 8, hipside: 3, loll: 2 }, 40], hunt: [{ wash: 2.4, sit: 1.6 }, 25], wrestle: [{ wash: 3.4, shake: 5, sit: 2 }, 30], tag: [{ sit: 2.4, panting: 6, flop: 3, drink: 1.8 }, 30], scratch: [{ zoom: 2.2, stretch: 2, trot: 1.6 }, 25], greet: [{ trail: 2, tag: 1.7, groom: 2.2, join: 2 }, 30], stroll: [{ sit: 1.4, inspect: 1.4 }, 20], fetch: [{ panting: 6, drink: 2.4 }, 40], nip: [{ zoom: 6, loll: 3, eat: 2.4, wash: 1.6 }, 45], mousie: [{ wash: 2.6, sit: 1.6 }, 25], feather: [{ wash: 2.2, zoom: 1.6 }, 25], perch: [{ stretch: 1.4, scratch: 2.4, drink: 1.6 }, 30], burrow: [{ zoom: 2.2, shake: 2 }, 20], tussle: [{ shake: 5, panting: 5, drink: 2 }, 30], groom: [{ nap: 2.6, sit: 2, wash: 2 }, 40], rope: [{ panting: 4, drink: 2 }, 30], hydrant: [{ scrape: 3, sniff: 2 }, 15] };

    // ---------------------------------------------------------------- on the way to nowhere in particular
    function mull(dt, w) {
      const T = S.task; if (!T || !T.roam || S.astray || S.t < 0.9 || S.clock < S.mullAt || dice() > dt * 0.3) return; S.mullAt = S.clock + long(1.6, 7);
      const what = pick({ stop: 2.4, turn: 1.6, slow: 1.2, hurry: 0.8 * S.energy, drop: 0.9, whim: 3 });
      if (what === 'turn') { T.to = spot(w, 120, 560); T.best = 1e9; T.stuck = 0; } else if (what === 'slow') T.v *= between(0.55, 0.85); else if (what === 'hurry') T.v = min(190, T.v * between(1.3, 1.9));
      else { const on = dice() < 0.6 ? [Object.assign(go(T.to, T.v0 || 80), { roam: true, v0: T.v0 })] : []; forget(); later(pause(between(0.15, 0.5)), ...(what === 'drop' ? [flow({ sec: long(4, 20) })] : what === 'whim' ? [whim(w), ...on] : [pause(long(0.4, 2.2)), ...on])); }
    }
    const roam = (to, speed) => Object.assign(go(to, speed), { roam: true, v0: speed });

    // ---------------------------------------------------------------- where it looks
    const eye = { yaw: 0, pitch: 0, ty: 0, tp: 0, till: 0, k: 0, get: null, ear: 0, side: 1, earAt: 2 };
    const bearing = (p) => wrap(atan2(p.x - S.G.x, (p.y - S.G.y) / SE) - S.yaw);
    function glance(dt, w) {
      const T = S.task, walks = S.pace > 8, led = T && T.led && !T.life, busy = !T || led || T.asleep || T.still || S.astray && !T.life || S.pivot || S.act && !T.flow, k = busy ? 0 : walks ? 0.5 : 1; eye.k += (k - eye.k) * ease(dt, 0.16); eye.ear = max(0, eye.ear - dt); if (S.clock > eye.earAt) { eye.earAt = S.clock + long(2.4, 11); eye.ear = 0.3; eye.side = dice() < 0.5 ? 1 : -1; }
      if (busy) return; if (S.clock > eye.till) look(w, walks);
      const p = eye.get && eye.get(w); if (eye.get && !p) { eye.get = null; eye.till = S.clock + 0.2; } if (p) { const a = bearing(p), d = span(p, S.G, w); if (abs(a) > 1.9) { eye.get = null; eye.till = S.clock; } eye.ty = clamp(a, -1, 1); eye.tp = clamp(-(p.h || 0) / w.scale / 420 + (d < 130 && !p.h ? 0.16 : 0), -0.42, 0.24); eye.x = clamp((p.x - S.G.x) / 160 / w.scale, -1, 1); }
      const top = walks ? 0.5 : 1, q = ease(dt, Moves.kin(kind()) === 'bird' ? 0.028 : 0.075); eye.yaw += (clamp(eye.ty, -top, top) - eye.yaw) * q; eye.pitch += (eye.tp - eye.pitch) * q;
    }
    function look(w, walks) {
      const all = [], add = (v, get, a, b) => all.push({ v, get, a, b }); for (const o of w.others) { const d = span(o, S.G, w), v = hypot(o.vx, o.vy / SE); if (d < 470 && abs(bearing(o)) < 1.5) add((v > 40 ? 3 : 0.5) * (o.m === 'hand' || o.e ? 2 : 1) / (0.6 + d / 260), (q) => q.others.find((f) => f.i === o.i), 0.8, 4); }
      if (w.near && S.mouse.v > 25 && span(w, S.G, w) < 480) add(2, (q) => ({ x: q.x, y: q.y }), 0.6, 2.4); if (w.fly && span(w.fly, S.G, w) < 480) add(3, (q) => q.fly, 0.8, 3); if (w.ball && hypot(w.ball.vx, w.ball.vy) > 30) add(3, (q) => q.ball, 0.6, 2.4); const L = w.leaves.find((l) => l.h > 40); if (L) add(1, (q) => q.leaves.find((l) => l.id === L.id), 0.6, 2);
      add(walks ? 5 : 2.4, null, 0.8, 5); add(walks ? 1.4 : 2.6, 'any', 0.5, 2.8); let r = dice() * all.reduce((a, q) => a + q.v, 0), q = all[0]; for (q of all) if ((r -= q.v) < 0) break;
      eye.till = S.clock + long(q.a, q.b); eye.get = typeof q.get === 'function' ? q.get : null; if (!eye.get) { const any = q.get === 'any'; eye.ty = any ? between(-0.85, 0.85) : 0; eye.tp = any ? between(-0.16, 0.2) : 0; eye.x = eye.ty; }
    }
    // laid over whatever it is doing
    function touch(p) {
      const k = eye.k, ear = eye.ear > 0 ? sin(PI * (1 - eye.ear / 0.3)) * (S.task && S.task.led ? 0 : 1) : 0; if (k < 0.01 && !ear || p.world) return p; const q = Object.assign({}, p), y = eye.yaw * k, x = eye.pitch * k;
      if (p.crab) { const e = p.crab.eyes || {}; q.crab = Object.assign({}, p.crab, { eyes: Object.assign({}, e, { lookX: clamp((e.lookX || 0) * (1 - 0.6 * k) + (eye.x || 0) * k, -1, 1), lookY: clamp((e.lookY || 0) - x, -1, 1) }) }); return q; }
      if (p.bird && p.bird.hyaw !== undefined) { q.bird = Object.assign({}, p.bird, { hyaw: p.bird.hyaw * (1 - 0.7 * k) + 1.1 * y, hpitch: (p.bird.hpitch || 0) + 0.7 * x }); return q; }
      if (p.serp) { q.serp = Object.assign({}, p.serp, { yaw: (p.serp.yaw || 0) + 0.8 * y, pitch: (p.serp.pitch || 0) + 0.6 * x }); return q; }
      if (!p.head) return p; q.head = Object.assign({}, p.head, { yaw: clamp((p.head.yaw || 0) * (1 - 0.6 * k) + y, -1.7, 1.7), pitch: (p.head.pitch || 0) + x, roll: (p.head.roll || 0) + 0.05 * y }); if (ear) { const n = eye.side > 0 ? 'earL' : 'earR'; q[n] = Object.assign({}, p[n], { splay: (p[n].splay || 0) + 0.42 * ear, pitch: (p[n].pitch || 0) + 0.15 * ear }); } return q;
    }

    // ---------------------------------------------------------------- catching
    const YAWNS = ['yawn', 'yawnlow', 'lowyawn', 'yawnup', 'gape'], STIRS = ['limber', 'downdog', 'hoop', 'hindreach'], LOOKS = ['airsniff', 'listen', 'lookout', 'alert', 'point', 'stare', 'skyward'];
    function infect(w) { // somebody near yawns, or stretches, or looks up: once in a while that is catching
      const T = S.task; if (!T || !T.flow || T.asleep || T.soon) return; for (const o of w.others) {
        if (S.caught[o.i] === o.f) continue; S.caught[o.i] = o.f; if (!o.f || span(o, S.G, w) > 290) continue; const all = [[YAWNS, 0.4], [STIRS, 0.25], [LOOKS, 0.4]].find(([q]) => q.includes(o.f)); if (!all || dice() > all[1]) continue;
        const m = Object.values(T.T.list).filter((q) => all[0].includes(q.name) && apart(T.lv, q.at) < 1)[0]; if (m) { T.soon = m; T.seg.till = min(T.seg.till, S.actT + between(0.6, 1.9)); T.base = T.m && T.m.stay ? T.m : T.base; }
      }
    }
    function tick(dt, w) { for (const n in NEEDS) S.need[n] = min(1, need(n) + dt / NEEDS[n]); mull(dt, w); infect(w); glance(dt, w); }
    const reset = () => { S.need = {}; for (const n in NEEDS) S.need[n] = 0.3 + 0.4 * dice(); S.habit = {}; S.leans = []; S.caught = {}; S.mullAt = 0; Object.assign(eye, { yaw: 0, pitch: 0, ty: 0, tp: 0, till: 0, k: 0, get: null, ear: 0, earAt: S.clock + 2 }); };
    reset(); return { flow, living, quip, whim, roam, lean, weigh, chosen, tick, touch, reset, long, taste, table, sated, next, eye };
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
