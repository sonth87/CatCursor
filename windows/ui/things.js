/* What lies, stands and flies about while the animals go their own way: LooseToys.swift, OnTheWind.swift, DesktopToys.swift and the places of
 * Furniture.swift of the Mac app, in the space of the page. y grows downwards; a height above the floor grows upwards. Nothing here is drawn.
 * A ground is { l, t, r, b }. */
globalThis.CatThings = (function () {
  'use strict';
  const { min, max, hypot, exp, sin, cos, atan2, abs, round, PI, random } = Math, SE = 0.3746;
  const between = (a, b) => a + (b - a) * random(), inside = (v, lo, hi) => max(lo, min(max(lo, hi), v));
  const clamp = (p, f) => ({ x: inside(p.x, f.l, f.r), y: inside(p.y, f.t, f.b) }), holds = (f, p) => p.x >= f.l && p.x <= f.r && p.y >= f.t && p.y <= f.b;
  const midX = (g) => (g.l + g.r) / 2, midY = (g) => (g.t + g.b) / 2;

  /** Life on the edge of the taskbar: how far above it things stand and toys lie, in units, see Shelf.swift. */
  const SHELF = { toy: 14, thing: 24 }, edge = (g, units, u) => g.b - units * u, footing = (below) => max(SHELF.thing, below - 6); // a pond is not to hang over the taskbar

  // ---------------------------------------------------------------- toys
  const LOOSE = ['ball', 'bone', 'disc', 'pearl', 'mousie', 'rope'], LAP = 4.6;
  /** What a hand can throw and a mouth can carry. hold: free, hand, mouth, buried. */
  class Toy {
    constructor(kind, x, y, height = 0) { Object.assign(this, { kind, x, y, height, vx: 0, vy: 0, climb: 0, hold: 'free', by: -1, turn: 0, bump: 0, facing: 1, age: 0, clock: 0, wait: 2.5, round: null }); }
    get inTheAir() { return this.height > 0 || this.climb > 0; }
    get resting() { return this.hold === 'buried' || this.hold === 'free' && this.kind !== 'pearl' && !this.inTheAir && !this.vx && !this.vy; }
    middle(u) { return { x: this.x, y: this.y - (this.hold === 'buried' ? 4 : this.height + 8 * u) }; }
    /** There is no floor but the edge of the taskbar: whatever is higher up is in the air. */
    settle(line) { if (this.hold !== 'buried') this.height = max(0, this.height + line - this.y); this.y = line; this.vy = 0; }
    /** line: the edge, if it is not to leave that. */
    carry(p, g, u, line) { this.hold = 'hand'; this.vx = this.vy = this.climb = 0; const low = p.y + 8 * u; if (line !== undefined) { this.x = p.x; this.y = line; this.height = max(0, line - low); return; } this.height = min(max(0, g.b - 14 - low), 46 * u); this.x = p.x; this.y = low + this.height; }
    /** The hand opens while it moves this fast. */
    letGo(vx, vy, line) {
      if (this.hold !== 'hand') return; this.hold = 'free'; const disc = this.kind === 'disc', fast = hypot(vx, vy), k = min(1, (disc ? 1200 : 2000) / max(fast, 1)); if (fast <= 60) return;
      if (line !== undefined) { this.vx = vx * k * 0.85; this.vy = 0; this.climb = -vy * k * 0.6; return; }
      this.vx = vx * k * 0.85; this.vy = vy * k * (vy < 0 ? 0.32 : 0.5); this.climb = max(0, -vy * k) * 0.5 + min(170, fast * 0.16) + (disc ? 40 : 0);
    }
    /** Somebody has it in its mouth, and says so again with every frame it draws. */
    take(who, x, y, u) { if (this.hold !== 'free' && !(this.hold === 'mouth' && this.by === who)) return false; Object.assign(this, { hold: 'mouth', by: who, x, y, height: 20 * u, vx: 0, vy: 0, climb: 0, age: 0 }); return true; }
    has(who) { return this.hold === 'mouth' && this.by === who; }
    drop(who, vx, vy, up) { if (this.has(who)) Object.assign(this, { hold: 'free', by: -1, vx, vy, climb: up }); }
    bury(who, x, y) { if (this.has(who)) Object.assign(this, { hold: 'buried', by: -1, x, y, height: 0, turn: 0 }); }
    digUp(u) { if (this.hold === 'buried') Object.assign(this, { hold: 'free', height: 1, climb: 230 * u }); }
    step(dt, g, u, line) {
      this.bump = 0; if (this.hold === 'mouth' && (this.age += dt) > 0.5) { this.hold = 'free'; this.by = -1; } // whoever had it is gone
      if (line !== undefined && (this.hold === 'free' || this.hold === 'buried') && !this.round) this.settle(line);
      if (this.kind === 'mousie') { this.scurry(dt, g, u, line); if (this.round) return; }
      if (this.hold !== 'free' || this.resting) return;
      if (this.kind === 'pearl') { // it hangs in the air, bobbing up and down
        this.clock += dt; this.climb += (((64 + 7 * sin(this.clock * 1.7)) * u - this.height) * 11 - this.climb * 4) * dt; this.height = max(4, this.height + this.climb * dt);
        const slow = exp(-dt * 0.9); this.vx *= slow; this.vy *= slow; return this.move(dt, g, line);
      }
      const air = this.inTheAir, disc = this.kind === 'disc', ball = this.kind === 'ball';
      if (air) {
        if (disc) this.climb += (-80 * (0.6 + 0.4 * u) - this.climb) * (1 - exp(-dt / 0.7)); else this.climb -= 1500 * dt;
        this.height += this.climb * dt; if (this.height <= 0) { this.height = 0; this.bump = -this.climb; this.climb = ball && this.climb < -130 ? -0.6 * this.climb : 0; }
      }
      const slow = exp(-dt * (air ? (disc ? 0.85 : 0.35) : ball ? 1 : 5)); this.vx *= slow; this.vy *= slow; this.move(dt, g, line);
      if (ball) this.turn += this.vx * dt / (8.4 * u);
      else if (disc) this.turn = air ? inside(this.vx * 0.0005, -0.32, 0.32) : 0;
      else { const half = this.kind === 'mousie' ? 2 * PI : PI; if (air) this.turn += this.vx * dt * 0.016; else this.turn += (round(this.turn / half) * half - this.turn) * (1 - exp(-dt / 0.06)); } // it tumbles, and lies flat in the end
      if (hypot(this.vx, this.vy) < 4) this.vx = this.vy = 0;
    }
    /** On the edge of the taskbar only the ends of the field count: its bottom is higher than the line of a small toy, and would lift it again and again. */
    move(dt, g, line) {
      this.x += this.vx * dt; this.y += this.vy * dt; const f = field(g);
      if (this.x < f.l || this.x > f.r) this.vx *= -0.6; if (this.y < f.t || this.y > f.b) this.vy *= -0.6; Object.assign(this, clamp(this, f)); if (line !== undefined) { this.y = line; this.vy = 0; }
    }
    /** The cloth mouse, once to three times along an eight, unsteadily, and back to where it started. Then it lies still for a while: that is when a cat gets it.
     * On the edge of the taskbar the eight is a flat one. */
    scurry(dt, g, u, line) {
      if (this.hold !== 'free' || this.inTheAir || !this.round && (this.vx || this.vy)) { this.round = null; this.wait = 2.5; return; }
      const f = field(g), wide = 128 * u, deep = (line === undefined ? 42 : 7) * u;
      if (!this.round) {
        this.facing = this.facing < 0 ? -1 : 1; this.wait -= dt; this.turn = this.wait < 0.7 ? 0.08 * sin(this.wait * 55) : 0; if (this.wait > 0) return; // it winds itself up
        const dx = min(wide * 1.05, (f.r - f.l) / 2), dy = min(deep * 1.1, (f.b - f.t) / 2), m = clamp(this, { l: f.l + dx, r: f.r - dx, t: f.t + dy, b: f.b - dy });
        this.round = { fx: this.x, fy: this.y, mx: m.x, my: m.y, t: 0, laps: 1 + Math.floor(random() * 3), way: random() < 0.5 ? 1 : -1 }; return;
      }
      const r = this.round; r.t += dt; const long = r.laps * LAP, t = min(long, r.t), k = t / LAP, a = 2 * PI * k + 0.13 * sin(10 * PI * k), slide = min(1, t / 1.6) * min(1, (long - t) / 1.6);
      let next = { x: r.fx + (r.mx - r.fx) * slide + r.way * wide * slide * sin(a), y: (line === undefined ? r.fy + (r.my - r.fy) * slide : line) - (deep * sin(2 * a) + 0.1 * deep * sin(18 * PI * k)) * slide };
      if (line === undefined) next = clamp(next, f); else next.x = inside(next.x, f.l, f.r); this.vx = (next.x - this.x) / dt; this.vy = (next.y - this.y) / dt; this.x = next.x; this.y = next.y;
      if (abs(this.vx) > 12 * u) this.facing += ((this.vx > 0 ? -1 : 1) - this.facing) * (1 - exp(-dt / 0.05));
      this.turn = 0.13 * sin(r.t * 19) + this.facing * inside(-this.vy * 0.003 / u, -0.4, 0.4);
      if (t >= long) { this.round = null; this.vx = this.vy = this.turn = 0; this.wait = between(5, 11); }
    }
  }
  const field = (g) => ({ l: g.l + 16, r: max(g.l + 17, g.r - 16), t: min(g.b - 15, g.t + 60), b: g.b - 14 });

  // ---------------------------------------------------------------- cones
  const CONES = 4, GAP = 150;
  /** A row to weave through. One that is hit falls over, and stands up again after a while. */
  class Cones {
    constructor() { this.standUp(); }
    standUp() { this.all = Array.from({ length: CONES }, () => ({ x: 0, y: 0, vx: 0, vy: 0, tilt: 0, tip: 0, down: 0, way: 1 })); }
    static resting(c) { return c.down <= 0 && !c.tilt && !c.x && !c.y; }
    static place(i, p, u) { return { x: p.x + (i - (CONES - 1) / 2) * GAP * u, y: p.y }; }
    static turn(c) { return 1.74 * c.way * c.tilt; }
    static middle(c, p, u) { return { x: p.x + c.x + 12 * c.way * c.tilt * u, y: p.y + c.y - (20 - 8 * c.tilt) * u }; }
    topple(i, vx, vy) { const c = this.all[i]; if (!c || c.down > 0) return false; Object.assign(c, { down: 18, way: vx < 0 ? -1 : 1, vx, vy, tip: 2 }); return true; }
    step(dt) {
      this.all.forEach((c, i) => {
        if (Cones.resting(c)) return; c.down -= dt;
        if (c.down > 0) { c.tip += 34 * dt; c.tilt += c.tip * dt; if (c.tilt >= 1) { c.tilt = 1; c.tip = c.tip > 3 ? -0.3 * c.tip : 0; } const slow = exp(-dt * 4.5); c.vx *= slow; c.vy *= slow; c.x += c.vx * dt; c.y += c.vy * dt; }
        else { const k = 1 - exp(-dt / 0.13); c.tilt -= c.tilt * k; c.x -= c.x * k; c.y -= c.y * k; if (c.tilt < 0.01 && hypot(c.x, c.y) < 0.6) this.all[i] = { x: 0, y: 0, vx: 0, vy: 0, tilt: 0, tip: 0, down: 0, way: 1 }; }
      });
    }
  }

  // ---------------------------------------------------------------- the butterfly
  class Butterfly {
    constructor(g, u) { const f = Butterfly.field(g, u); Object.assign(this, { x: random() < 0.5 ? f.l : f.r, y: between(f.t, f.b), height: 170 * u, mode: 'fly', flap: 1, lean: 0, vx: 0, vy: 0, left: 0, clock: 0, wish: null }); this.goal = { x: this.x, y: this.y }; }
    static field(g, u) { const side = min(70 * u, (g.r - g.l) / 3), h = g.b - g.t; return { l: g.l + side, r: g.r - side, t: g.t + min(150 * u, h / 2), b: g.b - min(30 * u, h / 4) }; }
    /** Somebody plays with it: it keeps to this spot over the floor, at this height. */
    tease(x, y, height) { if (this.mode !== 'flee') { this.wish = { x, y, height, age: 0 }; this.mode = 'fly'; } }
    flee(vx, vy, g, u) {
      const l = max(1, hypot(vx, vy)), far = between(320, 620), a = l > 1 ? atan2(vy, vx) + between(-0.7, 0.7) : between(0, 2 * PI), f = Butterfly.field(g, u); let p = { x: this.x + cos(a) * far, y: this.y + sin(a) * far * 0.5 };
      if (!holds(f, p)) p = { x: f.l + f.r - this.x, y: f.t + f.b - this.y }; // no way out there: over their heads
      Object.assign(this, { goal: clamp(p, f), mode: 'flee', left: 2.2, wish: null });
    }
    roam(f) { this.left = between(7, 14); for (let i = 0; i < 8; i++) { this.goal = { x: between(f.l, max(f.l + 1, f.r)), y: between(f.t, max(f.t + 1, f.b)) }; if (hypot(this.goal.x - this.x, this.goal.y - this.y) > 220) return; } }
    beat(dt, v, u) { this.flap = 0.5 + 0.5 * sin(this.clock * 33); this.lean += (inside(v / u * 0.004, -0.5, 0.5) - this.lean) * (1 - exp(-dt / 0.12)); }
    /** threats: spots on the floor from which something could get at it. */
    step(dt, g, u, threats) {
      this.clock += dt; this.left -= dt; const f = Butterfly.field(g, u), ease = (s) => 1 - exp(-dt / s), w = this.wish;
      if (w) {
        if ((w.age += dt) > 0.3) { this.wish = null; this.left = 0; this.mode = 'fly'; }
        else { const was = this.x, k = ease(0.15); this.x += (w.x - this.x) * k; this.y += (w.y - this.y) * k; this.height += (w.height - this.height) * k; this.vx = this.vy = 0; return this.beat(dt, (this.x - was) / max(dt, 0.001), u); }
      }
      const away = (p) => hypot(p.x - this.x, (p.y - this.y) / SE);
      if (this.mode === 'sit' || this.mode === 'land') { const p = threats.filter((q) => away(q) < 66 * u).sort((a, b) => away(a) - away(b))[0]; if (p) this.flee(this.x - p.x, this.y - p.y, g, u); }
      const near = hypot(this.goal.x - this.x, this.goal.y - this.y) < 26;
      if (this.mode === 'sit') { this.height += (5 * u - this.height) * ease(0.1); this.flap = 0.55 + 0.45 * sin(this.clock * 2.1); this.lean += (0.12 - this.lean) * ease(0.3); if (this.left <= 0) { this.mode = 'fly'; this.roam(f); } return; }
      if (this.mode === 'land') { if (this.height < 8 * u) { this.mode = 'sit'; this.vx = this.vy = 0; this.left = between(9, 22); return; } if (this.left <= 0) this.mode = 'fly'; }
      else if (near || this.left <= 0) { // it comes down where nobody is about
        if (this.mode === 'fly' && near && !threats.some((p) => away(p) < 170 * u) && random() < 0.5) { this.mode = 'land'; this.left = 5; this.goal = { x: this.x, y: this.y }; } else { this.mode = 'fly'; this.roam(f); }
      }
      // along its way, but never straight
      const land = this.mode === 'land', flee = this.mode === 'flee', dx = this.goal.x - this.x, dy = (this.goal.y - this.y) / 0.5, d = max(1, hypot(dx, dy)), t = this.clock;
      const speed = (flee ? 330 : land ? 14 : 105) * (0.55 + 0.45 * u) * min(1, d / 60 + (land ? 0 : 0.3)), sway = (land ? 10 : 62) * sin(t * 1.9) + 26 * sin(t * 4.7);
      this.vx += (dx / d * speed - dy / d * sway - this.vx) * ease(0.24); this.vy += ((dy / d * speed + dx / d * sway) * 0.5 - this.vy) * ease(0.24); this.x += this.vx * dt; this.y += this.vy * dt; Object.assign(this, clamp(this, f));
      const aim = min((land ? 0 : flee ? 185 : 100 + 34 * sin(t * 0.41)) * u, this.y - g.t - 24 * u) + (land ? 0 : (7 * sin(t * 4.3) + 4 * sin(t * 9.7 + 1)) * u);
      this.height = max(0, this.height + (aim - this.height) * ease(land ? 0.8 : 0.3)); this.beat(dt, this.vx, u);
    }
  }

  /** The second butterfly: round and round the first one, now close, now wide, and never far. It sits down beside it. */
  class Mate {
    constructor(b, u) { Object.assign(this, { x: b.x + 40 * u, y: b.y, height: b.height, flap: 1, lean: 0, angle: between(0, 2 * PI), clock: between(0, 9) }); }
    step(dt, b, g, u, line) {
      const t = this.clock += dt, sits = b.mode === 'sit', was = this.x, k = 1 - exp(-dt / (sits ? 0.55 : 0.22)), f = Butterfly.field(g, u); this.angle += dt * (2.5 + 1.3 * sin(t * 0.7)); const a = this.angle, wide = (34 + 16 * sin(t * 0.9)) * u;
      const to = sits ? { x: b.x + (this.x < b.x ? -25 : 25) * u, y: b.y - 2 * u } : { x: b.x + cos(a) * wide, y: b.y - sin(a) * wide * SE }, high = sits ? 5 * u : b.height + (15 * sin(a * 1.37 + 1) + 5 * sin(t * 7)) * u;
      this.x = inside(this.x + (to.x - this.x) * k, f.l - 40 * u, f.r + 40 * u); this.y = line ?? inside(this.y + (to.y - this.y) * k, f.t - 12 * u, f.b + 12 * u); this.height = max(0, this.height + (min(high, this.y - g.t - 20 * u) - this.height) * k);
      const down = sits && this.height < 9 * u; this.flap = down ? 0.55 + 0.45 * sin(t * 2.6) : 0.5 + 0.5 * sin(t * 30); this.lean += ((down ? -0.12 : inside((this.x - was) / max(dt, 0.001) / u * 0.004, -0.5, 0.5)) - this.lean) * (1 - exp(-dt / 0.12));
    }
  }

  // ---------------------------------------------------------------- leaves
  const LEAVES = [1, 3, 5, 6, 1, 3, 5, 4], MOST = 12; let number = 0;
  /** Out of the heap: it flies up, drifts down, lies about, flies up again when a paw hits it, and is gone after a while. */
  class Leaf {
    constructor(x, y, height) { Object.assign(this, { id: ++number, kind: LEAVES[Math.floor(random() * LEAVES.length)], x, y, height, turn: between(0, 2 * PI), face: 1, alpha: 0, climb: -60, vx: 0, vy: 0, phase: between(0, 6), tumble: 0, life: between(7, 11), age: 0 }); }
    get lying() { return this.height <= 0 && !this.vx && !this.vy; }
    get gone() { return this.life <= 0 && this.alpha <= 0; }
    get there() { return this.life > 0 && this.alpha > 0.5; } // nobody goes after one that is about to vanish
    bat(vx, vy, up) { this.vx = vx; this.vy = vy; this.climb = up; if (up > 0) this.height = max(this.height, 0.5); this.tumble = 9; this.life = max(this.life, min(3, 14 - this.age)); }
    step(dt, g, u) {
      this.life -= dt; this.age += dt; this.alpha = this.life > 0 ? min(1, this.alpha + dt * 9) : max(0, this.alpha - dt * 0.6); if (this.lying) return; this.phase += dt;
      if (this.height > 0) {
        this.climb += (-72 * (0.6 + 0.4 * u) - this.climb) * (1 - exp(-dt / 0.3)); this.height += this.climb * dt; const slow = exp(-dt / 0.7); this.vx *= slow; this.vy *= slow;
        this.x += (this.vx + (this.climb < 0 ? sin(this.phase * 2.3) * 46 * u : 0)) * dt; this.y += this.vy * dt; this.tumble += (2.2 - this.tumble) * (1 - exp(-dt / 0.6));
        this.turn += (0.5 * cos(this.phase * 2.3) + 0.22 * this.tumble) * dt; this.face = 0.35 + 0.65 * abs(cos(this.phase * this.tumble * 0.55)); if (this.height <= 0) this.height = this.climb = 0;
      } else {
        const slow = exp(-dt * 6); this.vx *= slow; this.vy *= slow; this.x += this.vx * dt; this.y += this.vy * dt; this.turn += this.vx * 0.01 * dt; this.face += (0.62 - this.face) * (1 - exp(-dt / 0.12)); // flat on the floor, seen at a slant
        if (hypot(this.vx, this.vy) < 3 && abs(this.face - 0.62) < 0.01) this.vx = this.vy = 0; else if (!this.vx && !this.vy) this.vx = 0.01;
      }
      const dx = min(20, (g.r - g.l) / 4), dy = min(14, (g.b - g.t) / 4), f = { l: g.l + dx, r: g.r - dx, t: g.t + dy, b: g.b - dy }; if (this.x < f.l || this.x > f.r) this.vx *= -0.5; Object.assign(this, clamp(this, f));
    }
  }
  const burst = (n, x, y, u) => Array.from({ length: n }, () => { const l = new Leaf(x + between(-34, 34) * u, y + 6 * u, 30 * u); l.bat(between(-190, 190) * u, between(-40, 70) * u, between(210, 460) * u); return l; });

  // ---------------------------------------------------------------- the ball of yarn
  const R = 17;
  class Yarn {
    constructor(x, y) { Object.assign(this, { x, y, vx: between(380, 600) * (random() < 0.5 ? 1 : -1), vy: between(-290, 290), spin: 0, held: false, last: { x, y } }); }
    grab() { this.held = true; this.vx = this.vy = 0; }
    kick(vx, vy, shelf) { if (!this.held) { this.vx = vx; this.vy = shelf ? -min(420, abs(vy) * 0.6 + abs(vx) * 0.35) : vy; } }
    /** Returns whether the pointer has bumped into it. */
    step(dt, p, down, g, shelf) { // shelf: it falls onto the edge of the taskbar and bounces along there
      if (dt <= 0.0001) return false; const px = (p.x - this.last.x) / dt, py = (p.y - this.last.y) / dt; this.last = { x: p.x, y: p.y }; let bump = false;
      if (this.held) {
        if (down) { this.vx += (px - this.vx) * 0.36; this.vy += (py - this.vy) * 0.36; this.spin += (p.x - this.x) / R; this.x = p.x; this.y = p.y; }
        else { this.held = false; const s = hypot(this.vx, this.vy); if (s > 1650) { this.vx *= 1650 / s; this.vy *= 1650 / s; } }
        return false;
      }
      const ox = this.x - p.x, oy = this.y - p.y, d = hypot(ox, oy), fast = hypot(px, py);
      if (!down && d < R + 10 && fast > 320) { const n = max(d, 1), push = min(760, fast * 0.48); this.vx = ox / n * push * 0.42 + px / fast * push; this.vy = oy / n * push * 0.42 + py / fast * push; bump = true; }
      if (shelf) this.vy += 1500 * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.spin += this.vx * dt / R; const slow = exp(-1.45 * dt); this.vx *= slow; if (!shelf) this.vy *= slow; if (!shelf && hypot(this.vx, this.vy) < 2.5) this.vx = this.vy = 0;
      const e = R + 2;
      if (this.x < g.l + e) { this.x = g.l + e; this.vx = abs(this.vx) * 0.72; } else if (this.x > g.r - e) { this.x = g.r - e; this.vx = -abs(this.vx) * 0.72; }
      if (this.y < g.t + e) { this.y = g.t + e; this.vy = abs(this.vy) * 0.72; } else if (this.y > g.b - e) { this.y = g.b - e; this.vy = -abs(this.vy) * (shelf ? 0.6 : 0.72); if (shelf && this.vy > -70) { this.vy = 0; if (abs(this.vx) < 4) this.vx = 0; } }
      return bump;
    }
  }
  /** On a canvas of 64 x 64: everything but the ball stays as it is while it rolls. */
  function drawYarn(c, spin, hex, shade = true) {
    const r = 16, n = parseInt(hex, 16), dark = 'rgb(' + [16, 8, 0].map((s) => round((n >> s & 255) * 0.65)).join() + ')', col = '#' + hex, tail = () => { c.beginPath(); c.moveTo(38, 46); c.bezierCurveTo(48, 56, 52, 42, 60, 49); };
    if (shade) { c.fillStyle = 'rgba(0,0,0,0.16)'; c.beginPath(); c.ellipse(35, 48.5, 17, 5.5, 0, 0, 2 * PI); c.fill(); }
    c.lineCap = 'round'; tail(); c.strokeStyle = '#fff'; c.lineWidth = 4.6; c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(32, 32, r + 2, 0, 2 * PI); c.fill(); tail(); c.strokeStyle = col; c.lineWidth = 2; c.stroke();
    c.save(); c.translate(32, 32); c.rotate(spin); c.beginPath(); c.arc(0, 0, r, 0, 2 * PI); c.clip(); c.fillStyle = col; c.fillRect(-r, -r, 2 * r, 2 * r); c.strokeStyle = dark; c.lineWidth = 1.2;
    for (const [a, lines] of [[-0.5, 5], [1, 4], [-2.2, 4]]) { c.save(); c.rotate(a); for (let i = 0; i < lines; i++) { const y = -3 - i * 3.3; c.beginPath(); c.moveTo(-r, y + 5); c.quadraticCurveTo(0, y - 7, r * 0.72, y + 3); c.stroke(); } c.restore(); }
    c.restore();
  }

  // ---------------------------------------------------------------- where the furniture stands at first
  // [from the right, up], [from the left, up] in units, or [how far across, up]: whatever needs a run-up is further up
  const RIGHT = { tower: [110, 230], catbed: [300, 210], feather: [470, 220], catnip: [780, 60], house: [112, 44], carton: [300, 44], bowls: [480, 44], post: [630, 44], board: [630, 44] };
  const LEFT = { cushion: [150, 190], hydrant: [470, 50], kennel: [120, 44], heap: [330, 60], garage: [130, 300] };
  const ALONG = {
    tunnel: [0.42, 150], pond: [0.5, 70], spring: [0.66, 260], mud: [0.3, 80], sand: [0.22, 80], rock: [0.74, 60], log: [0.24, 280], hay: [0.86, 250], veggies: [0.64, 60], grain: [0.6, 70], meat: [0.36, 60], bananas: [0.88, 60],
    cheese: [0.9, 60], wheel: [0.78, 60], nest: [0.13, 60], fence: [0.45, 330], tyre: [0.17, 60], drum: [0.33, 60], mirror: [0.76, 270], basket: [0.14, 60], jar: [0.8, 60], cloud: [0.34, 420], gold: [0.86, 70], campfire: [0.56, 240],
    hoop: [0.5, 420], helipad: [0.2, 330], runway: [0.5, 110], pier: [0.14, 70], lighthouse: [0.84, 300], iceberg: [0.62, 400], ramp: [0.4, 400],
  };
  function start(kind, g, u) {
    if (kind === 'cones') return { x: midX(g), y: g.b - min(230 * u, (g.b - g.t) * 0.4) };
    if (RIGHT[kind]) return { x: g.r - RIGHT[kind][0] * u, y: g.b - RIGHT[kind][1] * u }; if (LEFT[kind]) return { x: g.l + LEFT[kind][0] * u, y: g.b - LEFT[kind][1] * u };
    if (ALONG[kind]) return { x: g.l + (g.r - g.l) * ALONG[kind][0], y: g.b - min(ALONG[kind][1] * u, (g.b - g.t) * 0.6) }; return { x: midX(g), y: midY(g) };
  }
  /** All of it stays on the screen, with a little floor in front for the animal. */
  function within(g, p, u, units = 60, shelf = false) { const side = min(units * u, (g.r - g.l) / 2); return { x: inside(p.x, g.l + side, g.r - side), y: shelf ? edge(g, SHELF.thing, u) : max(min(g.t + 110 * u, g.b - 28 * u), min(p.y, g.b - 28 * u)) }; }
  /** The nearest place to p with nothing else standing there, if there is any. */
  function free(p, others, g, u, shelf) {
    if (shelf) { // side by side, as long as there is any room
      const side = min(110 * u, (g.r - g.l) / 3), room = (x) => min(240 * u, ...others.map((o) => abs(o.x - x))); let best = p.x;
      for (let x = g.l + side; x <= g.r - side; x += 20 * u) if (room(x) > room(best) || room(x) === room(best) && abs(x - p.x) < abs(best - p.x)) best = x; return { x: best, y: edge(g, SHELF.thing, u) };
    }
    const dx = min(110 * u, (g.r - g.l) / 3), dy = min(44 * u, (g.b - g.t) / 4), f = { l: g.l + dx, r: g.r - dx, t: g.t + dy, b: g.b - dy }; let best = p, far = Infinity;
    for (let i = -8; i <= 8; i++) for (let j = -4; j <= 4; j++) { const q = { x: p.x + i * 110 * u, y: p.y + j * 90 * u }, d = hypot(q.x - p.x, 1.6 * (q.y - p.y)); if (d < far && (!d || holds(f, q)) && !others.some((o) => hypot((o.x - q.x) / (200 * u), (o.y - q.y) / (120 * u)) < 1)) { best = q; far = d; } }
    return best;
  }
  /** The monitor a point is on, or the nearest one. */
  function monitor(all, p) { const away = ({ l, t, r, b }) => hypot(max(l - p.x, 0, p.x - r), max(t - p.y, 0, p.y - b)); return all.reduce((a, m) => (away(m.all) < away(a.all) ? m : a)); }

  return { SHELF, edge, footing, LOOSE, Toy, Cones, CONES, GAP, Butterfly, Mate, Leaf, MOST, burst, Yarn, drawYarn, start, within, free, monitor, midX, midY, between };
})();
/** A held button is a drag: resolved without delaying short clicks. */
globalThis.CatGrip = () => ({
  from: null, since: 0, held: false,
  drop() { this.from = null; this.held = false; },
  hold(x, y, down, now) {
    if (!down) { this.drop(); return false; } if (!this.from) { this.from = [x, y]; this.since = now; return this.held; }
    const d = Math.hypot(x - this.from[0], y - this.from[1]), s = now - this.since; if (s >= 0.22 || (s >= 0.14 && d >= 4) || d >= 12) this.held = true; return this.held;
  },
});
