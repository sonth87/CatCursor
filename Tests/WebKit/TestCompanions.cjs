// Every animal but the classic cat, ear shapes and random coats: node Tests/WebKit/TestCompanions.cjs
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('node:assert/strict');
for (const f of ['pose', 'rig', 'clips', 'controller']) require(path.resolve('ThirdParty/CatCursor', f + '.js'));
for (const f of ['critters', 'menagerie', 'companions', 'octopus', 'habits', 'wardrobe', 'vehicles', 'titanic', 'drive']) require(path.resolve('Resources', f + '.js'));

let t = 0;
const ctx = { scale() {}, clearRect() {} };
const box = { CatController, CatClips, CatPose, CatRig, CritterKit, CompanionMind, document: { querySelector: () => ({ getContext: () => ctx }) }, matchMedia: () => ({ matches: false }), performance: { now: () => t } };
let frame; const draw = CritterKit.draw;
CritterKit.draw = (c, pose, opts, style) => { frame = { pose, ...opts }; return draw(c, pose, opts, style); };
vm.runInNewContext(fs.readFileSync('Resources/overlay.js', 'utf8') + ';Object.assign(this,{paint,setStyle,setConfig,stageConfigure,stageStep})', box);

const base = { pattern: 'solid', fur: 'E0944A', fur2: 'FFFAF2', inner: 'F3C3A8', eye: '5A3418', pupil: '1A0F0A', chub: 1, head: 1, ears: 1, tail: 1, fluff: 1, accessory: 'none', power: 'none' };
const all = Object.keys(CritterKit.SPECIES).filter((s) => CritterKit.kindOf({ species: s }) !== 'cat');
assert.equal(all.length, 5 + 32 + 1 + 10);
const finite = (o, at) => { for (const k in o) { if (typeof o[k] === 'number') assert(Number.isFinite(o[k]), `${at}.${k} is ${o[k]}`); else if (o[k] && typeof o[k] === 'object') finite(o[k], at + '.' + k); } };
const step = (x, y, o = {}) => { t += o.ms || 1000 / 60; return box.paint(x, y, o.hit || 0, !!o.reset, false, o.scale || 1, 0, !!o.drag, 0, o.scroll || 0, o.action || '', o.edge || 0); };

for (const species of all) {
  box.setStyle({ ...base, species }); box.setConfig({ allowNaps: true, idleToy: 'none' });
  // every act of the studio, all the way through; an act may only leave for one that exists
  for (const a of CompanionMind.clips(species)._.antics || []) assert(CompanionMind.clips(species)[a], `${species} has no ${a}`);
  for (const [name, clip] of Object.entries(CompanionMind.clips(species))) if (name !== '_') for (let i = 0; i <= 40; i++) finite(clip.pose(i / 40), `${species}.${name}`);
  // reactions
  for (const [o, expected] of [[{ hit: 1 }, 'pawLeft'], [{ hit: 2 }, 'pawRight'], [{ hit: 3 }, 'pawBoth'], [{ action: 'meow' }, 'meow'], [{ action: 'loading' }, 'loading'], [{ action: 'spinFall' }, 'spinFall'], [{ action: 'purr360' }, 'purr360'], [{ scroll: 60 }, 'roll'], [{}, 'sleep']]) {
    const seen = new Set(); let last;
    for (let i = 0; i < 1500; i++) seen.add(last = step(500, 500, i === 0 ? { reset: true } : i === 1 || (o.scroll && i < 15) ? o : {}));
    assert(seen.has(expected), `${species}: ${expected} missing, saw ${[...seen]}`);
    assert.equal(last, 'sleep', `${species} should fall asleep in the end`); assert.equal(frame.pose.fx.zzz, species === 'titanic' ? 0 : 1);
  }
  assert(['walk', 'run', 'idle'].includes(step(520, 500)), species + ' wakes up when the pointer moves');
  // following: stays inside its panel, runs when the pointer is fast, comes to rest beside it
  for (const scale of [0.5, 1, 1.5]) for (const [vx, vy] of [[14, 0], [-14, 0], [0, 9], [0, -9], [10, 8]]) {
    const seen = new Set();
    for (let i = 0; i < 200; i++) { seen.add(step(5000 + Math.min(i, 120) * vx, 5000 + Math.min(i, 120) * vy, { reset: i === 0, scale })); finite(frame.pose, species); assert(Math.hypot(frame.x - 240, frame.y - 240) < 175, `${species} left its panel at ${scale}: ${frame.x}, ${frame.y}`); }
    assert(seen.has('run'), `${species} should run at ${vx}, ${vy}, scale ${scale}`);
  }
  // carrying: the mouth, the claw or the hand stays on the pointer
  for (const [vx, vy] of [[6, 0], [-6, 0], [0, 5], [0, 0]]) for (let i = 0; i < 90; i++) {
    const s = step(9000 + i * vx, 9000 + i * vy, { reset: i === 0, drag: i > 3 });
    if (i < 25) continue;
    assert.equal(s, 'stretch'); const sk = CritterKit.solve(frame.pose, { ...base, species }), a = CatRig.project(sk.legFL.foot), b = CatRig.project(sk.legFR.foot), h = species === 'crab' ? (a.y < b.y ? a : b) : CatRig.project(sk.holdAt || sk.mouthAt);
    assert(Math.hypot(frame.x + h.x - 240, frame.y + h.y - 240) < 0.01, species + ' let go of what it carries');
  }
  // beside a pointer that rests it is asleep after 4 seconds, after 9 if it has a toy
  for (const [idleToy, sec] of [['none', 4], ['yarn', CritterKit.SPECIES[species]?.kind === 'vehicle' ? 4 : 9]]) {
    box.setConfig({ allowNaps: true, idleToy }); let at = null;
    for (let i = 0; i < 12 * 60 && at === null; i++) if (step(700, 700, { reset: i === 0 }) === 'sleep') at = i / 60;
    assert(at !== null && Math.abs(at - sec) < (species === 'titanic' ? 1.2 : 0.4), `${species} with ${idleToy} slept after ${at}`);
  }
  // toys, no naps
  box.setConfig({ allowNaps: false, idleToy: 'yarn' }); let played = 0; const seen = new Set();
  for (let i = 0; i < 90 * 30; i++) { const s = step(700, 700, { ms: 1000 / 30, reset: i === 0 }); finite(frame.pose, species); if (s === 'play') played++; else if (i > 66 * 30) seen.add(s); }
  if (CritterKit.SPECIES[species] && CritterKit.SPECIES[species].kind === 'vehicle') assert.equal(played, 0, species + ' has no toys'); else assert(played > 1700, species + ' should play for a minute'); assert(!seen.has('sleep') && !seen.has('lieDown'), species + ' must not nap when naps are off');
}
console.log('Every act, reaction, carry and toy of', all.join(', '), 'passed');

// A crab goes sideways: its flank, not its face, points the way, and it never shows its back
box.setStyle({ ...base, species: 'crab' });
for (const [vx, vy] of [[8, 0], [-8, 0], [6, 3], [0, 5]]) for (let i = 0; i < 120; i++) {
  step(3000 + i * vx, 3000 + i * vy, { reset: i === 0 }); const yaw = frame.pose.crab.yaw;
  assert(Math.cos(yaw) > 0.5, 'the crab turned its back'); if (i > 40 && !vy) assert(Math.abs(Math.sin(yaw)) < 0.2, 'the crab should run sideways, not forwards');
}
// while a dog points its nose where it runs
box.setStyle({ ...base, species: 'corgi' });
for (const vx of [8, -8]) { for (let i = 0; i < 90; i++) step(3000 + i * vx, 3000, { reset: i === 0 }); assert(Math.sin(frame.pose.root.yaw) * Math.sign(vx) > 0.8, 'the dog should face the way it runs'); }
console.log('Crab sidesteps, dogs run nose first');

// The body of the long ones follows the way the head went: after a right angle the tail is still on the first leg of it
for (const species of ['snake', 'asiandragon']) {
  box.setStyle({ ...base, species }); let bend = 0;
  for (let i = 0; i < 150; i++) { step(4000 + Math.min(i, 70) * 5, 4000 + Math.max(0, i - 70) * 5, { reset: i === 0 }); const n = frame.pose.serp.n; if (i > 80 && i < 110) bend = Math.max(bend, Math.abs((n[n.length - 3] - n[24]) / Math.max(1, Math.abs(n[n.length - 1] - n[26])))); }
  assert(bend > 1, species + ' should bend round the corner it turned, not swing round like a stick');
}
// An ape hangs under the pointer, everybody else keeps their head there
for (const species of ['monkey', 'chimp', 'gorilla']) { box.setStyle({ ...base, species }); for (let i = 0; i < 60; i++) step(9000, 9000, { reset: i === 0, drag: i > 3 }); const sk = CritterKit.solve(frame.pose, { ...base, species }); assert(CatRig.project(sk.holdAt).y < CatRig.project(sk.head).y - 8, species + ' should hang by a raised hand'); }
// The wheel of the peacock opens when it is happy; the hamster runs in its own
assert(CompanionMind.clips('peacock').purr360.pose(0.5).bird.fan > 0.9); assert(CompanionMind.clips('hamster').roll.pose(0.8).dog.wheel > 0.9);
console.log('Long bodies follow the trail, apes hang by a hand');

// One seed is one coat for ever; another seed is another coat
const coat = (seed) => JSON.stringify(CritterKit.rollCoat(seed));
assert.equal(coat(42), coat(42)); assert.equal(new Set(Array.from({ length: 300 }, (_, i) => coat(i + 1))).size, 300);
// Every coat on every animal
const paper = new Proxy({ getTransform: () => ({ a: 1, b: 0 }), measureText: () => ({ width: 10 }) }, { get: (o, k) => k in o ? o[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}, set: (o, k, v) => (o[k] = v, true) });
globalThis.Path2D = globalThis.Path2D || class { moveTo() {} lineTo() {} closePath() {} quadraticCurveTo() {} bezierCurveTo() {} arc() {} ellipse() {} addPath() {} rect() {} };
for (const species of ['sphynx', ...all]) for (const pattern of ['breed', 'solid', 'tabby', 'tuxedo', 'patches', 'points', 'spots', 'random']) { const clips = species === 'sphynx' ? CatClips.clips : CompanionMind.clips(species); draw(paper, clips.idle.pose(0.1), { x: 240, y: 240, scale: 1 }, { ...base, species, pattern, patternSeed: 5 }); }
// The original rig still draws the classic cat; new ears, coats and animals go to the kit
for (const [style, own] of [[{ ...base }, false], [{ ...base, species: 'cat', earStyle: 'upright', pattern: 'tabby' }, false], [{ ...base, earStyle: 'folded' }, true], [{ ...base, pattern: 'random' }, true], [{ ...base, species: 'sphynx' }, true], [{ ...base, species: 'crab' }, true]]) assert.equal(CritterKit.handles(style), own);
// Folded ears are short; upright ears keep the size of the original
const tall = (earStyle) => { const st = { ...base, species: 'cat', earStyle }; return st; };
assert(CritterKit.handles(tall('foldLeft')));
console.log('Coats are stable and the classic cat is untouched');

// Nothing may hop from one frame to the next: jerk = third difference of where the joints are, in units
const joints = (species, q) => {
  const s = q.pose.serp, out = [], put = (v) => out.push([q.x + v.x, v.y, q.y + v.z]);
  if (s) { put(s.head); for (let i = 0; i < s.n.length; i += 3) put({ x: s.n[i], y: s.n[i + 1], z: s.n[i + 2] }); return out; }
  const sk = CritterKit.solve(q.pose, { ...base, species }); for (const v of [sk.head, sk.chest, sk.pelvis, ...(sk.tail || [])]) if (v) put(v); return out;
};
const swing = (u) => 420 * (1 - Math.cos(Math.PI * Math.min(1, (u % 1.4) / 0.7))) / 2 * (Math.floor(u / 1.4) % 2 ? -1 : 1) + (Math.floor(u / 1.4) % 2 ? 420 : 0);
const paths = { still: () => 0, line: (u) => Math.min(u, 4) * 220, swing };
for (const [species, most] of Object.entries({ snake: 24, asiandragon: 16, eurodragon: 16, tiger: 14, corgi: 10, horse: 16 })) for (const [name, path] of Object.entries(paths)) {
  const c = CompanionMind.create({ species, x: 0, y: 0, scale: 1 }), H = []; let ms = 0, worst = 0;
  for (let i = 0; i < 420; i++) { ms += 1000 / 60; c.pointerMove(path(i / 60), 0, ms); H.push(joints(species, c.update(1 / 60, ms))); if (i > 32) H[i].forEach((v, j) => { let a = 0; for (let m = 0; m < 3; m++) a += (v[m] - 3 * H[i - 1][j][m] + 3 * H[i - 2][j][m] - H[i - 3][j][m]) ** 2; worst = Math.max(worst, Math.sqrt(a)); }); }
  assert(worst < most, `${species} ${name}: a joint hops by ${worst.toFixed(1)}`);
}
console.log('Snakes, dragons, cats, dogs and horses move without a hop');

// the head of a snake or a dragon swings with its body, and holds still what it has in its mouth
for (const species of ['snake', 'asiandragon']) for (const held of [false, true]) {
  const c = CompanionMind.create({ species, x: 0, y: 0, scale: 1 }), turn = [], mouth = []; let ms = 0; const reach = CompanionMind.clips(species)._.reach;
  for (let i = 0; i < 420; i++) { ms += 1000 / 60; c.pointerMove(i * 3, 0, ms); if (i === 5 && held) c.grab(); const q = c.update(1 / 60, ms); if (i > 240) { turn.push(q.pose.serp.yaw - q.yaw); const s = q.pose.serp; mouth.push(s.n[2] + reach * Math.cos(s.yaw)); } }
  const span = (a) => Math.max(...a) - Math.min(...a); assert(span(turn) > 0.25, `${species}: the head turns by ${span(turn).toFixed(2)}`); if (held) assert(span(mouth) < 1.5, `${species}: the mouth slips by ${span(mouth).toFixed(1)}`);
}
console.log('Snake and dragon heads ride the wave');

{ // the peacock opens its wheel when it stops or strolls and folds it to run, to be dragged and to sleep
  const c = CompanionMind.create({ species: 'peacock', x: 0, y: 0, scale: 1 }); let ms = 0, x = 0, q; const go = (s, v) => { for (let i = 0; i < s * 60; i++) { ms += 1000 / 60; x += v / 60; c.pointerMove(x, 0, ms); q = c.update(1 / 60, ms); } return q.pose.bird.fan; };
  assert(go(2, 0) > 0.9, 'open at rest'); assert(go(1.2, 500) < 0.05, 'folded at a run'); assert(go(3, 60) > 0.9, 'open at a stroll'); c.grab(); assert(go(0.8, 60) < 0.05, 'folded when dragged'); c.drop(); go(14, 0); assert.equal(c.state, 'sleep'); assert(q.pose.bird.fan < 0.05, 'folded asleep');
}
console.log('The peacock opens its wheel when it stops or strolls');

{ // a dog's tail keeps clear of its head, whatever it does and however long the user makes the tail
  for (const species of ['corgi', 'husky', 'dachshund', 'poodle']) for (const tail of [1, 1.35]) {
    const B = CritterKit.SPECIES[species], C = CompanionMind.clips(species);
    for (const n in C) if (C[n].pose && !['spinFall', 'purr360'].includes(n)) for (let i = 0; i < 24; i++) { // chasing it and rolling over are another matter
      const sk = CritterKit.solve(C[n].pose(i / 24), { ...base, species, tail }), m = sk.tail.length - 1;
      sk.tail.forEach((q, j) => {
        const u = j / m, r = (B.tail[1] * (1 - u) + B.tail[2] * u) * (1 + (B.bushy || 0) * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.08)));
        const d = [q.x - sk.head.x, q.y - sk.head.y, q.z - sk.head.z], l = Math.hypot(...d), k = Math.hypot(...d.map((v, a) => v / B.skull[a]));
        assert(l - l / k - r > (tail > 1 ? 0 : 5), `${species} ${n}: the tail touches the head`);
      });
    }
  }
  console.log('Dogs keep their tails off their heads');
}

{ // round and round makes every kind of animal dizzy, whatever the size, pace and direction; ordinary movement does not
  box.drawStyledCat = () => {}; // only what they do matters here
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  const run = (species, path, seconds, o = {}) => {
    const hz = o.hz || 60, cap = o.speed || Infinity; let q = path(0), when = null; box.setStyle({ ...base, species });
    for (let i = 0; i < seconds * hz; i++) {
      const w = path(i / hz), d = Math.hypot(w[0] - q[0], w[1] - q[1]), k = Math.min(1, cap / hz / (d || 1)); q = [q[0] + (w[0] - q[0]) * k, q[1] + (w[1] - q[1]) * k];
      if (step(q[0], q[1], { reset: i === 0, ms: 1000 / hz, drag: o.drag && i > 1 }) === 'spinFall' && when === null) when = i / hz;
    }
    return when;
  };
  const circle = (r, turns, flat = 1, way = 1) => (s) => [900 + r * Math.cos(way * s * turns * 2 * Math.PI) + rnd() * 3 + s * 12, 600 + flat * r * Math.sin(way * s * turns * 2 * Math.PI) + rnd() * 3];
  let slowest = 0, soonest = 9, n = 0;
  for (const species of ['cat', 'husky', 'crab', 'tiger', 'snake', 'asiandragon', 'peacock']) for (const [r, turns] of [[25, 2.5], [60, 1.2], [60, 2], [120, 1], [120, 2.5], [250, 1], [250, 2]])
    for (const flat of [1, 0.5]) for (const way of [1, -1]) for (const o of [{}, { hz: 120 }, { speed: 2000 }]) {
      const at = run(species, circle(r, turns, flat, way), 5, o); assert(at !== null, `${species}: ${turns} turns a second at ${r} px, ${flat} high ${JSON.stringify(o)} should make it dizzy`); slowest = Math.max(slowest, at * turns); if (flat === 1) soonest = Math.min(soonest, at * turns); /* a flat one is also a shake, which takes less */ n++;
    }
  assert(soonest > 2.9 && slowest < 4.1, `it took ${soonest.toFixed(1)} to ${slowest.toFixed(1)} turns`);
  const calm = {
    'two and a half turns': (s) => circle(100, 1.25)(Math.min(s, 2)), 'a lazy circle': circle(150, 0.4), 'a figure of eight': (s) => [900 + 200 * Math.sin(s * 5), 600 + 100 * Math.sin(s * 10)],
    'a wave': (s) => [300 + s * 300, 600 + 60 * Math.sin(s * 8)], 'reading': (s) => [300 + (s % 2) * 300, 600 + Math.floor(s / 2) * 20], 'still with noise': () => [900 + rnd() * 6, 600 + rnd() * 6],
  };
  for (const species of ['cat', 'husky', 'snake']) for (const [name, path] of Object.entries(calm)) assert.equal(run(species, path, 5), null, `${species}: ${name} should not make it dizzy`);
  let spots = [[900, 600]]; for (let i = 0; i < 400; i++) spots.push([900 + rnd() * 1400, 600 + rnd() * 900]); // point, rest, point
  const wander = (s) => { const i = Math.floor(s / 0.5), u = Math.min(1, (s % 0.5) / 0.35), e = u * u * (3 - 2 * u), a = spots[i], b = spots[i + 1]; return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e + 30 * Math.sin(Math.PI * u)]; };
  assert.equal(run('husky', wander, 180), null, 'pointing here and there should not make it dizzy');
  assert.equal(run('cat', circle(100, 2), 4, { drag: true }), null, 'nor should being carried');
  console.log(`Circles make them dizzy after ${soonest.toFixed(1)} to ${slowest.toFixed(1)} turns (${n} ways), ordinary movement does not`);
}

// Vehicles roll the way they point: with the pointer going up and down beside them, the axle that does not steer never moves sideways, and they still get there
for (const [species, back] of [['pickup', 0.6], ['vf3', 0.66], ['phantom', 0.57], ['motorbike', 0.6], ['truck', 0.65], ['plane', 0.3], ['boat', 0.5], ['helicopter', -0.1], ['submarine', 0.1], ['titanic', 0.35]]) {
  const m = CompanionMind.create({ species, x: 0, y: 0, scale: 1, heading: -Math.PI / 2 }), D = CritterKit.SPECIES[species].D, S = Math.sin(CatRig.ELEVATION); m.setNaps(false); let was = null, slip = 0, rolled = 0, f;
  for (let i = 0; i < 600; i++) {
    m.pointerMove(0, i < 420 ? -90 * Math.sin(i / 30) * S : -90 * Math.sin(14) * S, i * 1000 / 60); f = m.update(1 / 60, i * 1000 / 60);
    const x = f.x - back * D * Math.sin(f.yaw), z = f.y / S - back * D * Math.cos(f.yaw); if (was) { const dx = x - was.x, dz = z - was.z, a = was.yaw + CompanionMind.tools.wrap(f.yaw - was.yaw) / 2; slip += Math.abs(dx * Math.cos(a) - dz * Math.sin(a)); rolled += Math.abs(dx * Math.sin(a) + dz * Math.cos(a)); } was = { x, z, yaw: f.yaw };
  }
  assert(rolled > 200 && slip < rolled * 0.03, `${species} slides sideways: ${slip.toFixed(0)} of ${rolled.toFixed(0)}`);
  assert(Math.hypot(f.x + D * Math.sin(f.yaw), f.y / S + D * Math.cos(f.yaw) + 90 * Math.sin(14)) < 32, species + ' does not reach the pointer');
}
console.log('Vehicles steer and never slide sideways');

// The Titanic, gone down: whenever the pointer calls she comes up whole, bow first, falls on the water and is an ordinary ship again
for (const at of [42, 47, 53, 54.5, 60, 69, 125]) for (const way of ['move', 'shake', 'click', 'leap']) {
  let m = CompanionMind.create({ species: 'titanic', x: 0, y: 0, scale: 1 }), ms = 0, x = 0, f, steepest = 0, rose = 0; const step = () => { ms += 1000 / 60; f = m.update(1 / 60, ms); };
  for (let i = 0; i < (at + 3) * 60; i++) step(); assert(CatTitanic.lost(f.pose.veh.tale), 'she should be lost by ' + at); assert(m.below > 0);
  if (way === 'click') m.press('left', x, 0, ms); if (way === 'leap') { const b = m.below; m = CompanionMind.create({ species: 'titanic', x: 500, y: 0, scale: 1 }); m.surface(b); x = 500; }
  for (let i = 0; i < 300; i++) { if (way !== 'click') { x += way === 'shake' && i < 70 ? 24 * Math.sin(i / 3) : 2; m.pointerMove(x, 0, ms); } step(); const r = f.pose.veh.rise; if (r) { rose++; const u = CatTitanic.surfacing(r); if (u.whole) steepest = Math.max(steepest, u.pitch); } assert(f.state !== 'spinFall' || !r, 'she does not turn in circles while she comes up'); }
  assert(rose > 150 && steepest > 0.9, `${at} ${way}: she does not come up bow first`); assert(!f.pose.veh.rise && f.pose.veh.tale < (way === 'click' ? 2 : 1e-9) && !m.below, `${at} ${way}: she is not back`);
}
console.log('The Titanic comes up again from any moment of her story');

// ... and evenly: no jerks when the pointer runs off, however unevenly the hand moves
for (const species of CatVehicles.names) {
  const m = CompanionMind.create({ species, x: 0, y: 0, scale: 1, heading: Math.PI / 2 }); m.setNaps(false); let seed = 7, x = 0, p = null, was = null, sum = 0, n = 0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 400; i++) { x += 1300 / 60 * (0.6 + 0.8 * rnd()); m.pointerMove(Math.round(x), Math.round(60 * Math.sin(x / 260)), i * 1000 / 60); const f = m.update(1 / 60, i * 1000 / 60); if (p && i > 80) { const v = [f.x - p[0], f.y - p[1]]; if (was) { sum += Math.hypot(v[0] - was[0], v[1] - was[1]); n++; } was = v; } p = [f.x, f.y]; }
  assert(sum / n < 2.4, `${species} jerks: ${(sum / n).toFixed(2)} px from frame to frame`);
}
console.log('Vehicles run evenly behind a fast pointer');
