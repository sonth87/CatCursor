/* The desktop while the animals go their own way: Agent.swift, Pet.swift and the windows of the Mac app, all in one page. Every animal is a small
 * page of its own (pet.html) that is moved about; its things are pictures. CatThings knows how all of that moves, roam.js what the animals want.
 * The scene fades as one, so nobody is ever seen through what stands in front. */
globalThis.CatScene = (function () {
  'use strict';
  const { settings, play, change, place: put } = CatShared, T = CatThings, FAR = 100000, HALF = 240, { hypot, min, max, round, floor } = Math;
  const scene = document.getElementById('scene'), CONTINUE = 0.45; // whoever uses a thing says so again with every frame it draws
  const make = (tag, name) => { const e = document.createElement(tag); if (name) e.className = name; e.style.display = 'none'; scene.append(e); return e; };
  const layer = (y) => 1000 + max(0, round(y * 8)), IN_HAND = 9e6; // who stands lower on the screen stands in front

  // ---------------------------------------------------------------- pictures, drawn once for every size and colour
  const pictures = new Map();
  /** [png, width, height, ...] of the drawing code -> the picture, once it is there. */
  function picture(key, draw) {
    if (pictures.has(key)) return pictures.get(key).url ? pictures.get(key) : null;
    if (pictures.size > 160) pictures.clear(); const p = {}; pictures.set(key, p); // also if it fails: there is no use in asking sixty times a second
    try {
      const { url, w, h, n = 1, foot } = draw(), image = new Image();
      image.onload = () => { // how clear it is where: what is clear lets a click through
        const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), W = max(1, round(w)), H = max(1, round(h)); c.width = W * n; c.height = H; g.drawImage(image, 0, 0, W * n, H);
        const d = g.getImageData(0, 0, W * n, H).data; p.solid = (x, y, i = 0) => x >= 0 && y >= 0 && x < W && y < H && d[(floor(y) * W * n + floor(x) + i * W) * 4 + 3] > 40; Object.assign(p, { url, w, h, n, foot });
      };
      image.onerror = () => console.error('no picture of ' + key); image.src = url;
    } catch (e) { console.error('no picture of ' + key, e); }
    return null;
  }
  const home = (kind, u, hex, way, state) => picture(['home', kind, u, hex, way, state].join(), () => { const [url, w, h, x, y, n] = renderHome(kind, u, '#' + hex, way, state); return { url, w, h, n, foot: [x, y] }; });
  const thing = (name, u, hex) => picture(['thing', name, u, hex].join(), () => { const [url, side] = renderThing(name, u, '#' + hex); return { url, w: side, h: side }; });
  const leafOf = (kind, u) => picture(['leaf', kind, u].join(), () => { const [url, side] = renderLeaf(kind, u); return { url, w: side, h: side }; });
  const wingsOf = (hue, u) => picture(['wings', hue, u].join(), () => { const [url, side, n] = renderWings(hue, u); return { url, w: side, h: side, n }; });

  /** One picture on the desktop. x, y: its middle. */
  class Piece {
    constructor() { this.el = make('div', 'thing'); this.shown = false; }
    show(p, x, y, z, { frame = 0, turn = 0, wide = 1, tall = 1, alpha = 1 } = {}) {
      const s = this.el.style;
      if (this.p !== p) { this.p = p; s.width = p.w + 'px'; s.height = p.h + 'px'; s.backgroundImage = 'url("' + p.url + '")'; s.backgroundSize = p.w * p.n + 'px ' + p.h + 'px'; }
      this.at = [x, y, turn, wide, tall, frame]; this.z = z; const key = `translate(${x - p.w / 2}px,${y - p.h / 2}px)` + (turn || wide !== 1 || tall !== 1 ? ` rotate(${turn}rad) scale(${wide},${tall})` : '');
      if (this.key !== key) s.transform = this.key = key; if (this.frame !== frame) { this.frame = frame; s.backgroundPosition = -frame * p.w + 'px 0'; } if (this.zed !== z) s.zIndex = this.zed = z; if (this.alpha !== alpha) s.opacity = this.alpha = alpha;
      if (!this.shown) { this.shown = true; s.display = 'block'; }
    }
    hide() { if (this.shown) { this.shown = false; this.el.style.display = 'none'; } }
    remove() { this.el.remove(); this.shown = false; }
    touches(p) { if (!this.shown) return false; const [x, y, turn, wide, tall, frame] = this.at, c = Math.cos(turn), s = Math.sin(turn), dx = p.x - x, dy = p.y - y; return this.p.solid((dx * c + dy * s) / wide + this.p.w / 2, (dy * c - dx * s) / tall + this.p.h / 2, frame); }
  }

  // ---------------------------------------------------------------- the animals
  let number = 0; // 0 is the chosen one; the pages tell the others apart by it
  class Pet {
    constructor(which) {
      this.number = which === null ? 0 : ++number; this.which = which; this.ready = false; this.frame = null; this.shown = false; this.pace = 1; this.ticks = 0; this.state = ''; this.wearing = this.told = ''; this.action = ''; this.hit = 0; this.pressing = this.patted = false; this.grip = CatGrip();
      this.el = make('iframe', 'pet'); this.el.src = 'pet.html'; this.el.tabIndex = -1; this.el.setAttribute('aria-hidden', 'true');
      this.el.addEventListener('load', () => { this.page = this.el.contentWindow; this.ready = !!this.page.CatRoam; if (!this.ready) console.error('the page of an animal is empty'); });
    }
    get style() { return this.which === null ? CatShared.look() : CatShared.named(this.which); }
    middle(p) { const f = this.frame; return f.held ? { x: p.x + f.x, y: p.y + f.y } : { x: f.x, y: f.y }; }
    place(p) { const m = this.middle(p), key = `translate(${m.x - HALF}px,${m.y - HALF}px)`, z = this.frame.held ? IN_HAND : layer(this.frame.front); if (key !== this.key) this.el.style.transform = this.key = key; if (z !== this.zed) this.el.style.zIndex = this.zed = z; }
    /** Whether a point is on the animal itself, not merely in the empty square around it. */
    touches(p) {
      if (!this.shown || !this.frame) return false; const m = this.middle(p), b = this.frame.body, x = p.x - m.x, y = p.y - m.y;
      for (let i = 0; i < 4; i += 2) { const dx = b[i + 2] - b[i], dy = b[i + 3] - b[i + 1], k = max(0, min(1, ((x - b[i]) * dx + (y - b[i + 1]) * dy) / max(0.001, dx * dx + dy * dy))); if (hypot(x - b[i] - k * dx, y - b[i + 1] - k * dy) <= this.frame.girth) return true; }
      return false;
    }
    /** The button is up again: a short click was a stroke of the hand, a long one ends the carrying. */
    letGo() { if (!this.pressing) return; this.pressing = false; if (!this.grip.held) this.patted = true; this.grip.drop(); }
    hide() { if (this.shown) { this.shown = false; this.el.style.display = 'none'; } this.pressing = this.patted = false; this.hit = 0; this.action = ''; this.frame = null; this.grip.drop(); }
    remove() { this.el.remove(); this.ready = this.shown = false; }
    /** w: what there is for all of the animals at one moment. */
    step(w, others) {
      if (!this.ready) return; if (this.pressing && !w.down) this.letGo(); const held = this.pressing && this.grip.hold(w.p.x, w.p.y, true, w.now);
      if (this.shown && this.frame.held) this.place(w.p); // in the hand it goes where the pointer goes
      if (w.hit) this.hit = w.hit; if (w.action && !held) this.action = w.action;
      const style = this.style, wearing = JSON.stringify(style), told = [settings.naps, settings.toy].join(), fresh = wearing !== this.wearing || told !== this.told;
      this.ticks++; if (this.ticks % this.pace && !held && !this.patted && !this.action && !this.hit && !fresh && this.shown) return;
      const page = this.page; if (wearing !== this.wearing) { this.wearing = wearing; page.setStyle(style); } if (told !== this.told) { this.told = told; page.setConfig({ allowNaps: settings.naps, idleToy: settings.toy }); }
      const g = w.ground(held || !this.frame ? w.p : this.middle(w.p)), struck = this.hit;
      const more = { id: this.number, temper: settings.tempers[this.which === null ? settings.animal : this.which] || '', near: w.near, shelf: w.shelf, hit: struck, ...w.things, others: others.map((c) => JSON.parse(c)) };
      const a = page.CatRoam.step(w.p.x + FAR, w.p.y + FAR, held ? 1 : this.patted ? 2 : 0, g.l + FAR, g.t + FAR, g.r + FAR, g.b + FAR, w.scale, this.action, more);
      this.patted = false; this.hit = 0; this.action = ''; if (!Array.isArray(a) || a.length !== 25) throw new Error('an animal gives no answer');
      const inHand = !!a[7], f = { state: a[0], held: inHand, x: a[1] - (inHand ? 0 : FAR), y: a[2] - (inHand ? 0 : FAR), trail: [a[3], a[4]], body: a.slice(10, 16), girth: a[16], front: a[17] - FAR, card: a[20] }; this.frame = f; this.pace = max(1, floor(a[8]));
      this.place(w.p); if (!this.shown) { this.shown = true; this.el.style.display = 'block'; }
      if (f.state !== this.state) { const cry = { purr360: 'purr', spinFall: 'fall', roll: 'roll' }[f.state]; if (cry) play(cry, this.which); this.state = f.state; }
      const sound = { meow: 'meow', thud: 'tapLeft', roll: 'roll', tap: struck === 2 ? 'tapRight' : 'tapLeft', purr: 'purr' }[a[9]] || a[9]; if (sound) play(sound, this.which);
      if (a[18] || a[19]) { if (yarn) yarn.kick(a[18], a[19], w.shelf); if (hypot(a[18], a[19]) > 200) play('yarn'); }
      if (a[21]) hear(this.number, a.slice(21), w);
    }
  }

  // ---------------------------------------------------------------- their things
  const standing = new Map(), toys = new Map(), leaves = []; // by kind: { piece, foot, way, until }; { toy, piece, shade }; { leaf, piece }
  let cones = null, wings = null, hue = 0, yarn = null, ball = null, grip = null; // grip: what the hand has, and where: { kind, dx, dy }

  function hear(who, [what, a, b, c], w) { // what an animal has just done; see roam.js
    const u = w.scale, L = T.LOOSE, toy = (i, f) => { const q = toys.get(L[i]); if (q) f(q.toy); };
    if (what > 0) { const l = leaves.find((q) => q.leaf.id === what); if (l) l.leaf.bat(a, b, c); }
    else if (what === -1) { if (wings) wings.fly.flee(a, b, w.ground(wings.fly), u); }
    else if (what === -2) { if (wings) wings.fly.tease(a - FAR, b - FAR, c); }
    else if (what === -3) toy(a, (q) => q.take(who, b - FAR, c - FAR, u));
    else if (what === -4) for (const q of toys.values()) q.toy.drop(who, a, b, c);
    else if (what === -5) toy(a, (q) => q.bury(who, b - FAR, c - FAR));
    else if (what === -6) toy(a, (q) => q.digUp(u));
    else if (what === -7) { if (cones && cones.row.topple(a, b, c)) play('tapLeft'); }
    else if (what === -9) for (const leaf of T.burst(max(0, min(a, T.MOST - leaves.length)), b - FAR, c - FAR, u)) leaves.push({ leaf, piece: new Piece() });
    else if (what === -11) { const q = standing.get(CatShared.data.moving[a]); if (q) q.until = b ? w.now + CONTINUE : 0; }
  }

  function furnish(w) {
    const { data } = CatShared, u = w.scale, hex = w.accent, main = w.monitors[0].work, wanted = settings.furniture, { shelf } = w, places = shelf ? settings.ledge : settings.places;
    const line = (p, units = T.SHELF.toy) => (shelf ? T.edge(w.ground(p), units, u) : undefined); // the edge of the taskbar, if everything is to stay there
    for (const [kind, q] of standing) if (!wanted.includes(kind)) { q.piece.remove(); standing.delete(kind); if (grip && grip.kind === kind) grip = null; }
    for (const kind of wanted) {
      if (!data.standing.includes(kind)) continue; let q = standing.get(kind); if (!q) standing.set(kind, (q = { piece: new Piece(), foot: null, way: 1, until: 0 }));
      const mine = grip && grip.kind === kind; if (q.shelf !== shelf) { q.shelf = shelf; q.home = null; } if (mine) q.foot = { x: w.p.x + grip.dx, y: shelf ? q.foot.y : w.p.y + grip.dy }; if (kind === 'ramp' && !mine && q.foot) q.way = q.foot.x < T.midX(w.ground(q.foot)) ? 1 : -1;
      const quiet = home(kind, u, hex, q.way, 0), used = data.moving.includes(kind) && home(kind, u, hex, q.way, 1), p = (q.until > w.now && used) || quiet; if (!p) continue;
      if (!mine) {
        const saved = places[kind], others = [...standing].filter(([k, o]) => k !== kind && o.foot && o.piece.shown).map(([, o]) => o.foot);
        if (!saved && !q.home) q.home = T.free(T.start(kind, main, u), others, main, u, shelf); const at = saved ? { x: saved[0], y: saved[1] } : q.home; q.foot = T.within(w.ground(at), at, u, max(60, p.foot[0] / u - 30), shelf);
        if (shelf) q.foot.y = line(q.foot, T.footing((p.h - p.foot[1]) / u));
      }
      q.piece.show(p, q.foot.x + p.w / 2 - p.foot[0], q.foot.y + p.h / 2 - p.foot[1], data.flat.includes(kind) ? 1 + max(0, floor(q.foot.y / 10)) : mine ? IN_HAND : layer(q.foot.y), { frame: p.n > 1 ? floor(w.now * 7) % p.n : 0 });
    }

    for (const kind of T.LOOSE) {
      let q = toys.get(kind); if (!wanted.includes(kind)) { if (q) { q.piece.remove(); q.shade.remove(); toys.delete(kind); if (grip && grip.kind === kind) grip = null; } continue; }
      const high = main.b - main.t; if (!q) toys.set(kind, (q = { toy: new T.Toy(kind, main.l + (main.r - main.l) * T.between(0.3, 0.7), main.b - high * T.between(0.18, 0.42), high * 0.4), piece: new Piece(), shade: new Piece() })); // it drops in from above
      const t = q.toy, mine = grip && grip.kind === kind; if (mine) { t.carry({ x: w.p.x + grip.dx, y: w.p.y + grip.dy }, w.ground(w.p), u, line(w.p)); grip.trace.push([w.now, w.p.x, w.p.y]); while (w.now - grip.trace[0][0] > 0.09) grip.trace.shift(); }
      t.step(w.dt, w.ground(t), u, line(t)); if (t.hold === 'mouth') { q.piece.hide(); q.shade.hide(); continue; } // the page of the animal draws it there
      const p = thing(t.hold === 'buried' ? 'mound' : kind, u, hex), m = t.middle(u); if (!p) continue;
      q.piece.show(p, m.x, m.y, mine ? IN_HAND : layer(t.y), { turn: t.turn, wide: Math.abs(t.facing) < 0.2 ? 0.2 : t.facing }); const shade = t.hold !== 'buried' && thing('shade', u, hex);
      if (shade) q.shade.show(shade, t.x + 2 * u, t.y - 1, layer(t.y - 1), { alpha: max(0.25, 1 - t.height / (330 * u)) }); else q.shade.hide();
    }

    if (!wanted.includes('cones')) { if (cones) for (const p of cones.pieces) p.remove(); cones = null; if (grip && grip.kind === 'cones') grip = null; }
    else {
      if (!cones) cones = { row: new T.Cones(), pieces: Array.from({ length: T.CONES }, () => new Piece()), at: null }; const mine = grip && grip.kind === 'cones', p = thing('cone', u, hex);
      if (mine) cones.at = { x: w.p.x + grip.dx, y: line(w.p, T.SHELF.thing) ?? w.p.y + grip.dy }; else { const s = places.cones, at = s ? { x: s[0], y: s[1] } : T.start('cones', main, u); cones.at = T.within(w.ground(at), at, u, T.GAP * (T.CONES - 1) / 2 + 40, shelf); }
      cones.row.step(w.dt); if (p) cones.row.all.forEach((c, i) => { const m = T.Cones.middle(c, T.Cones.place(i, cones.at, u), u); cones.pieces[i].show(p, m.x, m.y, mine ? IN_HAND : layer(cones.at.y + c.y), { turn: T.Cones.turn(c) }); });
    }

    if (!wanted.includes('butterfly')) { if (wings) { wings.piece.remove(); wings.second.remove(); } wings = null; }
    else {
      if (!wings) { hue = floor(Math.random() * 3); wings = { fly: new T.Butterfly(main, u), piece: new Piece(), second: new Piece() }; wings.mate = new T.Mate(wings.fly, u); } const b = wings.fly, m = wings.mate; b.step(w.dt, w.ground(b), u, w.threats); if (shelf) { b.y = b.goal.y = line(b); b.vy = 0; } m.step(w.dt, b, w.ground(b), u, line(b)); const p = wingsOf(hue, u), q = wingsOf((hue + 1) % 3, u);
      if (q) wings.second.show(q, m.x, m.y - m.height, layer(m.y + 2), { frame: max(0, min(q.n - 1, round(m.flap * (q.n - 1)))), turn: m.lean });
      if (p) wings.piece.show(p, b.x, b.y - b.height, layer(b.y + 2), { frame: max(0, min(p.n - 1, round(b.flap * (p.n - 1)))), turn: b.lean });
    }
    for (let i = leaves.length - 1; i >= 0; i--) {
      const { leaf: l, piece } = leaves[i]; l.step(w.dt, w.ground(l), u); if (shelf) { l.y = line(l); l.vy = 0; } if (l.gone || !wanted.includes('heap')) { piece.remove(); leaves.splice(i, 1); continue; }
      const p = leafOf(l.kind, u); if (p) piece.show(p, l.x, l.y - l.height - 3 * u, layer(l.y - 6), { turn: l.turn, tall: l.face, alpha: l.alpha });
    }
  }
  /** What the pages of the animals have to know of all that. */
  function words(w) {
    const more = { tint: '#' + w.accent }, at = (p) => [p.x + FAR, p.y + FAR]; if (yarn) more.ball = [...at(yarn), yarn.vx, yarn.vy, yarn.held];
    for (const [kind, q] of standing) if (q.foot && q.piece.shown) more[kind] = kind === 'ramp' ? [...at(q.foot), q.way] : at(q.foot);
    if (wings) more.fly = [...at(wings.fly), wings.fly.height, wings.fly.mode === 'sit']; const there = leaves.filter((l) => l.leaf.there); if (there.length) more.leaves = there.map(({ leaf: l }) => [l.id, ...at(l), l.height]);
    if (toys.size) more.toys = [...toys.values()].map(({ toy: q }) => [q.kind, ...at(q), q.height, q.vx, q.vy, q.climb, ['free', 'hand', 'mouth', 'buried'].indexOf(q.hold), q.by]);
    if (cones && !(grip && grip.kind === 'cones')) more.cones = cones.row.all.map((c, i) => [...at(T.Cones.place(i, cones.at, w.scale)), T.Cones.resting(c) ? 0 : 1]); return more;
  }

  // ---------------------------------------------------------------- the ball of yarn is there in every manner
  function rollYarn(w) {
    if (!settings.yarn) { if (yarn) { yarn = null; ball.style.display = 'none'; } return; }
    if (!ball) { ball = make('canvas', 'thing'); ball.width = ball.height = 128; ball.style.width = ball.style.height = '64px'; }
    if (!yarn) { yarn = new T.Yarn(w.p.x, w.p.y); play('yarn'); yarn.drawn = ''; } if (yarn.step(w.dt, w.p, w.down, w.ground(yarn), w.shelf)) play('yarn');
    const key = yarn.spin.toFixed(2) + w.accent, c = ball.getContext('2d'); if (key !== yarn.drawn) { yarn.drawn = key; c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, 64, 64); T.drawYarn(c, yarn.spin, w.accent); }
    ball.style.transform = `translate(${yarn.x - 32}px,${yarn.y - 32}px)`; ball.style.zIndex = layer(yarn.y + 13); ball.style.display = 'block';
  }

  // ---------------------------------------------------------------- the hand
  /** The thing in front where the pointer is: { z, press, dismiss }. */
  function under(p, roaming) {
    const all = [], add = (z, press, dismiss) => all.push({ z, press, dismiss });
    if (yarn && hypot(p.x - yarn.x, p.y - yarn.y) <= 21) add(layer(yarn.y + 13), () => yarn.grab(), () => change({ yarn: false }));
    if (roaming) {
      const take = (kind, from) => () => { grip = { kind, dx: from.x - p.x, dy: from.y - p.y, trace: [] }; };
      if (settings.manner === 'roam') for (const pet of pets) if (pet.touches(p)) add(pet.zed, () => { pet.grip.drop(); pet.pressing = true; }, () => { if (pet.which !== null) CatShared.invite(pet.which, false); });
      for (const [kind, q] of standing) if (q.piece.touches(p)) add(q.piece.z, take(kind, q.foot), () => put(kind, false));
      for (const [kind, q] of toys) if (q.piece.touches(p)) add(q.piece.z, take(kind, q.toy.middle(scaleOf())), () => put(kind, false));
      if (cones) for (const c of cones.pieces) if (c.touches(p)) add(c.z, () => { take('cones', cones.at)(); cones.row.standUp(); }, () => put('cones', false));
    }
    return all.sort((a, b) => b.z - a.z)[0] || null;
  }
  function open() { // the hand lets go
    const g = grip; grip = null; if (!g) return; const q = toys.get(g.kind), foot = g.kind === 'cones' ? cones && cones.at : standing.get(g.kind) && standing.get(g.kind).foot;
    if (q) { const [a, b] = [g.trace[0], g.trace.at(-1)], s = a && b[0] - a[0], v = s > 0 ? [(b[1] - a[1]) / s, (b[2] - a[2]) / s] : [0, 0]; q.toy.letGo(...v, settings.shelf ? 0 : undefined); if (hypot(...v) > 500) play('yarn'); } else if (foot) { const kept = settings.shelf ? 'ledge' : 'places'; change({ [kept]: { ...settings[kept], [g.kind]: [round(foot.x), round(foot.y)] } }); }
  }

  // ---------------------------------------------------------------- every frame
  const pets = [], scaleOf = () => min(1.5, max(0.2, settings.size / 100));
  /** As many animals as are wanted. One that trades its look with another stays where it is. */
  function gather(roaming) {
    if (!roaming) { while (pets.length) pets.pop().remove(); return; } if (!pets.length) pets.push(new Pet(null)); const wanted = CatShared.friends(), free = pets.filter((p) => p.which !== null && !wanted.includes(p.which));
    for (const which of wanted) if (!pets.some((p) => p.which === which)) { const pet = free.pop(); if (pet) pet.which = which; else pets.push(new Pet(which)); } for (const pet of free) { pet.remove(); pets.splice(pets.indexOf(pet), 1); }
  }
  function clear() { for (const q of standing.values()) q.piece.remove(); standing.clear(); for (const q of toys.values()) { q.piece.remove(); q.shade.remove(); } toys.clear(); for (const l of leaves) l.piece.remove(); leaves.length = 0; if (cones) for (const p of cones.pieces) p.remove(); if (wings) { wings.piece.remove(); wings.second.remove(); } cones = wings = grip = null; }

  /* w: p the pointer, down the left button, pressed the buttons that have just gone down on something of ours, own the pointer is over a window of
     ours, hit, action, now, dt, monitors [{ all, work }], the first one the main one. Returns whether the next click is ours. */
  function step(w, roaming) {
    Object.assign(w, { scale: scaleOf(), accent: CatShared.theme().accent, near: settings.manner === 'near', shelf: roaming && !!settings.shelf, ground: (p) => T.monitor(w.monitors, p).work }); if (scene.style.opacity !== String(settings.opacity)) scene.style.opacity = settings.opacity;
    gather(roaming); const mayTake = !w.own && !(roaming && settings.through), target = mayTake && under(w.p, roaming);
    if (w.pressed && target) { if (w.pressed & 1) target.press(); else if (w.pressed & 2) target.dismiss(); } if (!w.down || !mayTake && grip) open();
    rollYarn(w); if (!roaming) { if (standing.size || toys.size || cones || wings) clear(); return holding() || !!target; }
    w.threats = [...pets.filter((p) => p.shown && p.frame).map((p) => ({ x: p.middle(w.p).x, y: p.frame.front })), { x: w.p.x, y: w.p.y + 12 }]; furnish(w); w.things = words(w);
    for (const pet of [...pets]) {
      const others = pets.filter((q) => q !== pet && q.shown && q.frame && q.frame.card).map((q) => q.frame.card);
      try { pet.step(w, others); } catch (e) { if (pet.which === null) throw e; console.error('an animal stopped', e); CatShared.invite(pet.which, false); }
    }
    return holding() || !!(mayTake && under(w.p, roaming));
  }
  const holding = () => !!grip || pets.some((p) => p.pressing) || !!(yarn && yarn.held);
  function hide() { clear(); while (pets.length) pets.pop().remove(); if (yarn) { yarn = null; ball.style.display = 'none'; } }
  /** Where the trail of the chosen one goes, or nothing while it is carried. */
  function lead(p) { const pet = pets[0]; if (!pet || !pet.shown || !pet.frame || pet.frame.held) return null; const m = pet.middle(p); return { x: m.x + pet.frame.trail[0], y: m.y + pet.frame.trail[1] }; }

  return { step, hide, lead, scaleOf, pets, standing, toys, get yarn() { return yarn; }, get cones() { return cones; }, get wings() { return wings; }, leaves, under };
})();
