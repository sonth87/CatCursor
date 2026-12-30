// What each of them has of its own: toys and a kennel for dogs, cones, a ramp and a garage for cars, a board for cats, leaves for both; and what they do when they are put down on it: node Tests/WebKit/TestYard.cjs
process.env.PACK_MINUTES = '0';
const assert = require('node:assert/strict'), { page, frame, task, gap, animals } = require('./TestPack.cjs');
require('./World.js'); const L = 1e5, T = 1e5, W = 1512, H = 900;
const wish = (p, w) => p.run(`CatRoam.TEMPERS.playful.w = Object.fromEntries(CatRoam.MENU.map((n) => [n, (${JSON.stringify(w)})[n] || 0]))`);
function live(pack, world, minutes, each, { pointer = () => [760, 300], more = {}, tired = false } = {}) {
  for (let i = 0; i < minutes * 3600; i++) {
    for (const p of pack) { if (!tired) p.S.energy = Math.max(p.S.energy, 0.55); else if (i % 7200 === 0) p.S.energy = 0.12; } frame(pack, { pointer: pointer(i), more: { ...world.more(), ...more }, temper: () => 'playful' });
    for (const p of pack) { if (p.touch) world.hear(p.number, p.touch); p.touch = null; } world.tick(1 / 60); if (each && each(i)) return i / 60;
  } return Infinity;
}
const kind = (p) => (p.box.look.species || 'cat');

// ---- a ball that is thrown comes back to the pointer; a disc is caught in the air; nobody else cares
for (const id of ['husky', 'corgi', 'poodle', 'dachshund']) {
  const p = page(id, 0), world = globalThis.World(1); wish(p, { sit: 1, fetch: 1 }); live([p], world, 0.1); const t = {};
  for (const n of ['ball', 'disc']) {
    let back = 0, high = 0; for (let round = 0; round < 5; round++) {
      for (const k in world.toys) delete world.toys[k]; live([p], world, 0.15); const s = p.at[0] < W / 2 ? 1 : -1; world.put(n, L + p.at[0] + s * 60, T + Math.max(300, Math.min(H - 100, p.at[1])), { h: 60, vx: s * 640, vy: -10, up: 190 }); let had = false;
      const at = live([p], world, 0.6, () => { const q = world.toys[n]; if (q.st === 2 && !had) { had = true; high = Math.max(high, p.run('shown.pose.root.y || 0')); } return had && q.st === 0 && q.h === 0 && !q.vx; }); const q = world.toys[n]; if (had && at < 30 && Math.hypot(q.x - L - 760, q.y - T - 300) < 260) back++;
    } t[n] = [back, high.toFixed(0)]; assert(back >= 4, `${id} brings the ${n} back ${back} times out of 5`); if (n === 'disc') assert(high > 12, id + ' does not jump for the disc: ' + high);
  }
  console.log(id, 'brings back', t);
}
// ---- the bone: gnawed, buried, dug up again; never two of them at it
{
  const pack = ['husky', 'corgi', 'marmalade', 'truck'].map(page), world = globalThis.World(1), did = {}; for (const p of pack) wish(p, { bone: 3, unearth: 3, fetch: 1, sit: 0.4, stroll: 0.6 }); world.put('bone', L + 800, T + 500); let mouths = 0;
  live(pack, world, 14, () => { for (const p of pack) { const n = task(p); if (['gnaw', 'bury', 'unearth', 'fetch'].includes(n)) did[p.id + ' ' + n] = 1; } if (pack.filter((p) => p.S.carry).length > 1) mouths++; if (world.toys.bone.st === 3) { const b = world.toys.bone; assert(b.x > L && b.x < L + W && b.y > T + 60 && b.y < T + H); } });
  console.log('the bone:', Object.keys(did).join(', ')); for (const n of ['gnaw', 'bury', 'unearth']) assert(Object.keys(did).some((k) => k.endsWith(n)), 'never: ' + n); assert(!Object.keys(did).some((k) => /marmalade|truck/.test(k))); assert(mouths < 30, 'two have the same bone: ' + mouths);
}
// ---- a house for the cat, a kennel for the dog, with its head out of the door; a board to scratch at; the heap is for both, two at a time
{
  const pack = ['marmalade', 'husky', 'siamese', 'corgi', 'truck', 'mouse'].map(page), world = globalThis.World(1), did = {}, seen = {}; Object.assign(world.stand, { house: [L + 1300, T + 850], kennel: [L + 130, T + 850], board: [L + 900, T + 860], heap: [L + 560, T + 640] }); for (const p of pack) wish(p, { nap: 1.4, rake: 1.5, scratch: 1.5, frolic: 1.5, stroll: 1, sit: 0.3 }); let crowd = 0, flew = 0;
  live(pack, world, 16, () => {
    for (const p of pack) { const Q = p.S.task, n = task(p); if (!n) continue; did[n] = did[n] || new Set(); if (n === 'den') { for (const [at, x] of [['kennel', 130], ['house', 1300]]) if (Math.abs(p.at[0] - x) < 40 && p.at[1] < 850) (seen[at] = seen[at] || new Set()).add(p.id); } else did[n].add(p.id); if (n !== 'den' && n !== 'heap' && p.mode === 'foot' && !['eat', 'drink'].includes(n)) assert(!p.run('lens.clip'), `${p.id} is cut off while busy with ${n}`); if (p.moved > 0) assert(!(n === 'heap' && Q.k === 'lurk' && Math.hypot(p.at[0] - 560, p.at[1] - 640) > 70), 'hides beside the heap'); }
    if (pack.filter((p) => task(p) === 'heap' && !['go', 'aim', 'out'].includes(p.S.task.k)).length > 2) crowd++; flew = Math.max(flew, world.leaves.length);
  }, { tired: true });
  const who = (s) => [...(s || [])].sort().join(); console.log(`kennel: ${who(seen.kennel)} | house: ${who(seen.house)} | board: ${who(did.scratch)} | leaves: ${who(did.heap)}, ${flew} in the air`);
  assert(seen.kennel && [...seen.kennel].every((k) => ['husky', 'corgi'].includes(k))); assert(seen.house && [...seen.house].every((k) => ['marmalade', 'siamese'].includes(k))); assert(did.scratch && [...did.scratch].every((k) => ['marmalade', 'siamese'].includes(k)));
  assert(did.heap && did.heap.size >= 3 && ![...did.heap].some((k) => ['truck', 'mouse'].includes(k))); assert(flew > 5 && flew <= 12); assert.equal(crowd, 0, 'three in one heap');
}
// ---- cars: round the cones and never over one that stands, up the ramp and through the air, backwards into the garage; also with everything where the app puts it first
for (const id of ['pickup', 'vf3', 'phantom', 'motorbike', 'truck']) {
  const p = page(id, 0), world = globalThis.World(1), n = { slalom: 0, ramp: 0, park: 0 }; let last = null, high = 0, over = 0, slept = 0, sides = new Set(); world.row(L + 756, T + 670); Object.assign(world.stand, { ramp: [L + 605, T + 500, 1], garage: [L + 130, T + 600], kennel: [L + 120, T + 856], heap: [L + 330, T + 840] }); wish(p, { slalom: 2, ramp: 2, park: 1, stroll: 1 });
  live([p], world, 12, () => {
    const Q = p.S.task, k = task(p); if (Q !== last) { last = Q; if (k in n) n[k]++; } if (k === 'ramp') high = Math.max(high, p.run('shown.pose.root.y || 0')); if (k === 'park' && Q.k === 'sleep') { slept++; assert(Math.abs(p.at[0] - 130) < 4 && p.at[1] < 600, 'beside the garage: ' + p.at); assert(p.run('lens.clip !== null')); }
    if (k === 'slalom') for (const c of world.cones) { const dx = p.at[0] - (c.x - L), dy = (p.at[1] - (c.y - T)) / 0.3746; if (Math.abs(dx) < 14) { if (!c.down) sides.add(Math.sign(dy)); if (Math.abs(dy) < 14 && !c.down) over++; } }
    if (k !== 'ramp' && p.mode === 'foot') assert(Math.abs(p.run('shown.pose.root.y || 0')) < 30, 'in the air for no reason');
  });
  const fell = world.log.filter((l) => /cone/.test(l)).length; console.log(id, n, `| ${high.toFixed(0)} high, parked ${(slept / 60).toFixed(0)} s, cones knocked over ${fell}`); for (const k in n) assert(n[k] > 0, `${id} never: ${k}`); assert(high > 30 && high < 200); assert(slept > 300); assert(over < 6, 'drives over a cone: ' + over); assert.equal(sides.size, 2, 'passes all of them on one side');
}
// ---- what goes off behind it: it turns round where it stands, and does not run backwards
for (const [id, what] of [['husky', 'ball'], ['dachshund', 'disc'], ['poodle', 'bone'], ['corgi', 'pointer'], ['marmalade', 'pointer'], ['tiger', 'pointer'], ['rooster', 'pointer']]) {
  let back = 0, run = 0; for (let k = 0; k < 10; k++) {
    const p = page(id, 0), world = globalThis.World(1), more = {}; wish(p, { sit: 1, fetch: 1 }); let at = [160 + 120 * k, 300 + 50 * k]; live([p], world, 0.07, null, { pointer: (i) => (i < 20 ? at : [20, 20]) });
    const a = p.S.yaw + Math.PI + (k / 10 - 0.5) * 0.9, dx = Math.sin(a), dy = Math.cos(a) * 0.3746, x = p.S.G.x, y = p.S.G.y; if (what === 'pointer') more.near = true; else world.put(what, x + dx * 40, y + dy * 40, { h: 50, vx: dx * 640, vy: dy * 640, up: 170 }); let was = null;
    live([p], world, 0.04, () => { const g = { x: p.S.G.x, y: p.S.G.y }; if (was && p.mode === 'foot') { const vx = (g.x - was.x) * 60, vz = (g.y - was.y) * 160, v = Math.hypot(vx, vz); if (v > 60) { run++; if ((vx * Math.sin(p.S.yaw) + vz * Math.cos(p.S.yaw)) / v < -0.25) back++; } } was = g; }, { pointer: (i) => (what === 'pointer' ? [x - L + dx * Math.min(260, 40 + i * 5), y - T + dy * Math.min(260, 40 + i * 5)] : [20, 20]), more });
  }
  console.log(`${id} after the ${what}: ${back} of ${run} frames backwards`); assert(run > 100); assert(back <= run * 0.06, `${id} runs backwards after the ${what}: ${back} of ${run}`);
}
// ---- put down right on a thing of its own it uses it from there; on anything else it only lands
{
  const does = { house: 'den', carton: 'den', bowls: 'eat drink', board: 'scratch', kennel: 'den', garage: 'park', ramp: 'ramp', heap: 'heap' }, FOR = { cat: ['house', 'carton', 'bowls', 'board', 'heap'], dog: ['kennel', 'bowls', 'heap'], car: ['garage', 'ramp'], other: [] }, fell = [];
  const drop = (p, world, P, dx, dy, each) => { const to = [P[0] - L + dx, P[1] - T + dy]; let from = p.at.slice(); for (let i = 0; i < 80; i++) { const k = Math.min(1, i / 50); frame([p], { more: world.more(), temper: () => 'playful', hold: { page: p, at: [from[0] + (to[0] - from[0]) * k, from[1] - 60 + (to[1] - from[1] + 60) * k] } }); p.touch = null; } let feet = p.S.G.y; live([p], world, 0.03, each, { pointer: () => to }); return feet; };
  for (const [id, sort] of [['marmalade', 'cat'], ['sphynx', 'cat'], ['husky', 'dog'], ['corgi', 'dog'], ['truck', 'car'], ['vf3', 'car'], ['motorbike', 'car'], ['mouse', 'other'], ['tiger', 'other'], ['rooster', 'other'], ['snake', 'other'], ['octopus', 'other'], ['titanic', 'other']]) for (const n in does) for (const [dx, dy] of [[0, -110], [-22, -130], [25, -95]]) {
    if (!animals.some((a) => a.id === id)) continue; const p = page(id, 0), world = globalThis.World(1), P = [L + 700, T + 560], mine = FOR[sort].includes(n); wish(p, { sit: 1 }); live([p], world, 0.05); world.stand[n] = n === 'ramp' ? [...P, 1] : P; const seen = []; let before = 0;
    drop(p, world, P, dx, dy, (i) => { const k = task(p); if (p.mode !== 'foot' || !k) return false; if (seen[seen.length - 1] !== k) seen.push(k); if (!seen.some((q) => does[n].split(' ').includes(q))) before++; return seen.length > 0 && before > 40 || i > 100; });
    if (mine) { assert(does[n].split(' ').includes(seen[0]) && before < 3, `${id} put on the ${n} (${dx},${dy}) does ${seen}`); if (n === 'house' || n === 'carton' || n === 'heap' || n === 'garage') assert(p.run('lens.clip !== null'), `${id} is not inside the ${n}`); fell.push(n); } else assert(!seen.some((q) => ['den', 'eat', 'drink', 'scratch', 'park', 'ramp', 'heap'].includes(q)), `${id} put on the ${n} does ${seen}`);
  }
  // full already, taken away in the air, and out of it again by hand
  const [a, b] = ['marmalade', 'siamese'].map(page), world = globalThis.World(1), P = [L + 700, T + 560]; world.stand.carton = P; for (const p of [a, b]) wish(p, { sit: 1 }); const both = (n, hold, each) => { for (let i = 0; i < n; i++) { frame([a, b], { more: world.more(), temper: () => 'playful', hold }); if (each && each(i)) return; } };
  both(120); both(60, { page: a, at: [705, 440] }); both(90); assert.equal(task(a), 'den'); both(60, { page: b, at: [705, 440] }); let twice = 0; both(240, null, () => { if (task(b) === 'den') twice++; }); assert.equal(twice, 0, 'two in one box'); assert.equal(task(a), 'den');
  both(40, { page: a, at: [300, 300] }); assert(!a.run('lens.clip')); both(60); assert.notEqual(task(a), 'den'); const c = page('marmalade', 0); wish(c, { sit: 1 }); live([c], world, 0.05); drop(c, world, P, 0, -150, (i) => { if (i === 2) delete world.stand.carton; return c.mode === 'foot'; }); assert(!c.run('lens.clip') && !c.S.into, 'falls into a box that is gone');
  // a dog on its ball, a car among the cones
  const d = page('husky', 0), w2 = globalThis.World(1); wish(d, { sit: 1 }); live([d], w2, 0.05); w2.put('ball', L + 700, T + 560); drop(d, w2, [L + 700, T + 560], 0, -90); assert.equal(task(d), 'fetch', 'does not care for the ball under its feet'); const e = page('vf3', 0), w3 = globalThis.World(1); wish(e, { sit: 1 }); live([e], w3, 0.05); w3.row(L + 700, T + 560); drop(e, w3, [L + 700, T + 560], 0, -90); assert(['run', 'walk', 'slalom'].includes(task(e)) || e.S.plan.some((q) => q.name === 'slalom'), 'put among the cones: ' + task(e));
  console.log('put down on it:', [...new Set(fell)].join(', '));
}
// ---- one loose leaf, two cats: it is for one of them, it does not last for ever, and they do not walk about in each other
for (const scale of [1, 0.62]) {
  const pack = ['marmalade', 'scottish'].map(page), world = globalThis.World(scale), temper = (p) => (p.id === 'marmalade' ? 'playful' : 'curious'), rounds = 30; let both = 0, one = 0, deep = 0, all = 0, most = 0; world.stand.heap = [L + 600, T + 560];
  const go = (n) => { let hits = 0; for (let i = 0; i < n; i++) { frame(pack, { pointer: [1400, 120], more: world.more(), temper, scale }); for (const p of pack) { p.S.energy = Math.max(p.S.energy, 0.6); if (p.touch && p.touch[0] > 0) hits++; if (p.touch) world.hear(p.number, p.touch); p.touch = null; } world.tick(1 / 60); const [p, q] = pack, at = pack.filter((r) => task(r) === 'romp'); if (at.length > 1 && at[0].S.task.use === at[1].S.task.use) both++; if (at.length) one++; if (p.mode === 'foot' && q.mode === 'foot') { all++; if (Math.hypot(p.at[0] - q.at[0], p.at[1] - q.at[1]) < 26 * scale) deep++; } } most = Math.max(most, hits); };
  go(120); for (let k = 0; k < rounds; k++) { for (const p of pack) p.S.leafAt = 0; world.leaves.length = 0; world.leaves.push({ id: 100 + k, x: L + (pack[0].at[0] + pack[1].at[0]) / 2, y: T + (pack[0].at[1] + pack[1].at[1]) / 2, h: 150 * scale, vx: 0, vy: 0, up: 0, life: 9, age: 0 }); go(1500); }
  console.log(`a leaf between two cats at ${scale}: ${(one / 60).toFixed(0)} s of play, both at it ${(both / 60).toFixed(1)} s, in each other ${(deep / all * 100).toFixed(1)} %, ${most} hits at most`); assert(one > 600, 'nobody plays with the leaf'); assert(both < 30, 'two at one leaf'); assert(deep / all < 0.03, 'they walk about in each other'); assert(most < 24, 'the leaf is never left alone: ' + most);
}
// ---- everybody else leaves all that alone, and nothing breaks when things are taken away in the middle
{
  const OWN = ['fetch', 'gnaw', 'bury', 'unearth', 'slalom', 'ramp', 'park', 'heap', 'scratch', 'den'], idle = []; for (const { id } of animals) {
    let any = 0, mine; for (let round = 0; round < 4 && (!round || mine.length && any < 60); round++) { // it need not feel like it at once
    const p = page(id, 0), k = kind(p), world = globalThis.World(1); world.row(L + 756, T + 670); for (const n of ['ball', 'bone', 'disc']) world.put(n, L + 500 + 90 * n.length, T + 420); Object.assign(world.stand, { ramp: [L + 605, T + 500, 1], garage: [L + 1300, T + 560], kennel: [L + 120, T + 856], heap: [L + 330, T + 740], board: [L + 1000, T + 860], house: [L + 1350, T + 860] });
    mine = ['cat', 'sphynx'].includes(k) ? ['heap', 'scratch', 'den'] : ['corgi', 'husky', 'poodle', 'dachshund'].includes(k) ? ['fetch', 'gnaw', 'bury', 'unearth', 'heap', 'den'] : ['pickup', 'vf3', 'phantom', 'motorbike', 'truck'].includes(k) ? ['slalom', 'ramp', 'park'] : [];
    live([p], world, 1.5, (i) => { const n = task(p); if (OWN.includes(n) && !(n === 'bury' && k === 'ostrich')) { any++; assert(mine.includes(n), `${id} (${k}) does what is not for it: ${n}`); } if (i % 1500 === 1490) { const all = Object.keys(world.stand); delete world.stand[all[(i / 1500 | 0) % all.length]]; delete world.toys[['ball', 'bone', 'disc'][(i / 1500 | 0) % 3]]; if (i > 3000) world.cones.length = 0; } }); } if (mine.length && any < 60) idle.push(id);
  }
  assert(idle.length < 2, 'no use for their things: ' + idle); console.log('to each its own, for all', animals.length);
}
