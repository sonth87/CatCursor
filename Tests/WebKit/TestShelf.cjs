// Life on the edge of the Dock or the taskbar (shelf.js): everybody keeps to it, uses what stands there, comes down onto it from the hand, and
// is back on the floor when it may go anywhere again: node Tests/WebKit/TestShelf.cjs [minutes for each animal]
process.env.PACK_MINUTES = '0'; process.env.PACK_SEED = process.env.PACK_SEED || '4'; process.env.CHANCE_SEED = process.env.CHANCE_SEED || '6';
const assert = require('node:assert/strict'), { page, frame, task, animals } = require('./TestPack.cjs'); require('./World.js');
const L = 1e5, T = 1e5, W = 1512, H = 900, minutes = Number(process.argv[2] || 1.5), LOW = H - 8, HIGH = LOW - 14; // the lane
const TOYS = ['ball', 'bone', 'disc', 'pearl', 'mousie', 'rope'], FLAT = 37, foot = (n) => T + H - (['pond', 'mud', 'sand', 'spring', 'helipad', 'runway'].includes(n) ? FLAT : 24);
const MEANS = { den: ['house', 'kennel'], couch: ['catbed', 'cushion'], peek: ['carton', 'kennel'], hop: ['carton', ''], perch: ['tower', ''], scratch: ['tower', ''], burrow: ['tunnel', 'tunnel'], park: ['', 'garage'], eat: ['bowls', 'bowls'], drink: ['bowls', 'bowls'] };
const shelf = { shelf: true }, box = { l: L, t: T + H - 15, r: L + W, b: T + H }, feet = (p) => p.S.G.y - T, flat = (w) => { for (const n in w.toys) { const q = w.toys[n]; if (q.st !== 2) { q.y = T + H - 14; q.vy = 0; } } for (const l of w.leaves) l.y = T + H - 14; };
function live(pack, world, sec, each, { more = shelf, pointer = [20, 20], hold, scale = 1, temper = () => '' } = {}) {
  for (let i = 0; i < sec * 60; i++) { frame(pack, { low: 34, pointer, hold: hold && hold(i), scale, temper, more: { ...world.more(), ...more } }); for (const p of pack) { if (p.touch) world.hear(p.number, p.touch); p.touch = null; } world.tick(1 / 60); flat(world); if (each && each(i)) return i / 60; } return Infinity;
}

// ---- each of them, with everything that is meant for it
{
  const used = new Set(), offered = new Set(), walked = {}; let off = 0, n = 0;
  for (const a of animals) {
    const world = World(1, box), p = page(a.id, 0), things = a.things.filter((k) => k !== 'butterfly' && k !== 'cones'), kin = a.style.species || 'cat', seen = [Infinity, 0];
    things.filter((k) => !TOYS.includes(k)).forEach((k, i, all) => { world.stand[k] = [L + 130 + (W - 260) * (i + 0.5) / all.length, foot(k)]; offered.add(k); }); if (world.stand.ramp) { world.stand.ramp = [L + 520, foot('ramp'), 1]; world.stand.garage[0] = L + 130; } // as it does in the app, the ramp leads to the wider side
    for (const k of things) if (TOYS.includes(k)) world.put(k, L + 700, T + H - 14); if (a.things.includes('cones') && a.id !== 'pickup' && a.id !== 'motorbike') world.row(L + 900, T + H - 24);
    live([p], world, minutes * 60, () => {
      // where it is going counts: the body is behind that, or in front
      const y = feet(p), led = p.S.task && p.S.task.led; n++; seen[0] = Math.min(seen[0], p.at[0]); seen[1] = Math.max(seen[1], p.at[0]); assert(y > H - 95 && y < H + 34, `${a.id} is at ${y - H} while busy with ${task(p)}`);
      const lure = p.S.H.y - T; if (p.S.mode === 'foot' && !led && (lure < HIGH - 1 || lure > LOW + 1) && ['sit', 'nap', 'wash'].includes(task(p))) off++; const t = p.S.task; if (t) { used.add(t.name); for (const k of [t.n, t.w, t.use, t.kind, t.at && t.at.n]) if (typeof k === 'string') used.add(k); if (MEANS[t.name]) used.add(MEANS[t.name][kin === 'cat' || kin === 'sphynx' ? 0 : 1]); }
      assert(!['slalom', 'herd'].includes(task(p)), 'there is no room for ' + task(p));
    }, { temper: () => ['playful', 'curious', ''][n / 2000 % 3 | 0] });
    walked[a.id] = seen[1] - seen[0];
  }
  const far = Object.values(walked).sort((a, b) => a - b), lazy = Object.entries(walked).filter(([, d]) => d < 60);
  console.log(`${animals.length} animals, ${minutes} min each: at rest beside the lane ${(off / n * 100).toFixed(2)} % of the time, they get around ${far[far.length >> 1].toFixed(0)} px, stayed where they were: ${lazy.map(([k]) => k).join() || 'nobody'}`);
  console.log('used: ' + [...offered].filter((k) => used.has(k)).join(' ') + ' | not in this time: ' + [...offered].filter((k) => !used.has(k)).join(' '));
  assert(off / n < 0.06, 'they leave the edge'); assert(lazy.length < animals.length / 8, 'they do not move');
}

// ---- let go high up, at any size: down onto it, and nowhere else
for (const scale of [0.4, 1, 1.5]) for (const id of ['marmalade', 'corgi', 'pickup', 'crab', 'plane']) {
  const p = page(id, 0), world = World(scale, box); live([p], world, 2, null, { scale }); let x = 500, top = 0;
  live([p], world, 1.5, null, { scale, hold: (i) => ({ page: p, at: [(x = 500 + i * 3), 300] }) }); const from = p.at[1];
  const t = live([p], world, 6, () => { top = Math.min(top, p.at[1] - from); return p.S.mode === 'foot'; }, { scale }); assert(t < 4, `${id} does not come down`); live([p], world, 3, null, { scale });
  assert(p.S.mode === 'foot' && feet(p) > H - 30 * scale && feet(p) <= H, `${id} at ${scale} lands at ${feet(p) - H}`);
}
console.log('Everybody comes down from the hand');

// ---- the pointer: far above it is somewhere else, right over the edge they run along below it
{
  const p = page('marmalade', 0), world = World(1, box); live([p], world, 3); let moved = 0, x = p.at[0];
  live([p], world, 20, (i) => { if (task(p) === 'chase') moved++; }, { more: { ...shelf, near: true }, pointer: [x + 30, 200] }); assert.equal(moved, 0, 'it runs after a pointer high above');
  let k = 0, chased = 0; for (let i = 0; i < 20 * 60; i++) { k = 700 + 400 * Math.sin(i / 70); frame([p], { low: 34, pointer: [k, H - 120], more: { ...shelf, near: true } }); if (task(p) === 'chase') chased++; assert(feet(p) > HIGH - 60); } assert(chased > 120, 'it does not mind the pointer right above it: ' + chased);
  console.log('The pointer is chased for', (chased / 60).toFixed(0), 's of 20 while it is close');
}

// ---- together, and from one way to the other and back
{
  const pack = ['marmalade', 'siamese', 'corgi', 'husky', 'mouse', 'truck'].map(page), world = World(1, box), games = {}; world.put('ball', L + 700, T + H - 14); world.put('rope', L + 500, T + H - 14);
  live(pack, world, 300, () => { for (const p of pack) { if (p.S.pal) games[p.S.pal.game] = 1; assert(!p.S.pal || p.S.pal.game !== 'circle', 'there is no room to go round each other'); } }); assert(Object.keys(games).length > 2, 'they do not play: ' + Object.keys(games));
  const free = World(1); live(pack, free, 60, null, { more: {} }); assert(pack.some((p) => feet(p) < H - 120), 'nobody leaves the edge when it may');
  const t = live(pack, world, 10, () => pack.every((p) => p.S.mode === 'foot' && feet(p) > HIGH - 60)); assert(t < 6, 'not all of them are back on the edge'); console.log('Together they play', Object.keys(games).join(', '), '| back on the edge after', t.toFixed(1), 's');
}
