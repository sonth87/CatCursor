// The things of playground.js and the games of pairs.js: everybody uses what is meant for it, whoever is put down on a thing uses it from there, two play together
// and part again, nobody else cares: node Tests/WebKit/TestPlayground.cjs [things | drop | pairs | others]
process.env.PACK_MINUTES = '0'; process.env.PACK_SEED = process.env.PACK_SEED || '9'; process.env.CHANCE_SEED = process.env.CHANCE_SEED || '12';
const assert = require('node:assert/strict'), { page, frame, task, animals } = require('./TestPack.cjs'); require('./World.js');
const L = 1e5, T = 1e5, only = process.argv[2], fails = [], kind = (p) => p.box.look.species || 'cat', LOOSE = ['mousie', 'rope'];
const wish = (p, w) => p.run(`for (const n in CatRoam.TEMPERS) { CatRoam.TEMPERS[n].w = Object.fromEntries(CatRoam.MENU.map((m) => [m, (${JSON.stringify(w)})[m] || 0])); CatRoam.TEMPERS[n].yes = [1, 1]; }`);
const check = (what, f) => { try { const s = f(); console.log('ok  ' + what + (s ? ': ' + s : '')); } catch (e) { fails.push(what + ': ' + e.message.split('\n')[0]); console.log('NOT ' + what + ': ' + e.message.split('\n')[0]); } };
function live(pack, world, sec, each, { pointer = [1450, 60], energy = 0.8, temper = 'playful', more = {} } = {}) {
  for (let i = 0; i < sec * 60; i++) { for (const p of pack) p.S.energy = Math.max(p.S.energy, energy); frame(pack, { pointer, more: { ...world.more(), ...more }, temper: () => temper }); for (const p of pack) { if (p.touch) world.hear(p.number, p.touch); p.touch = null; } world.tick(1 / 60); if (each && each(i)) return i / 60; } return Infinity;
}
const put = (world, n, x = 740, y = 520) => (LOOSE.includes(n) ? world.put(n, L + x, T + y) : (world.stand[n] = [L + x, T + y]));

if (!only || only === 'things') for (const [id, n, menu, name, parts] of [
  ['marmalade', 'tower', 'perch', 'perch', 'hop live'], ['siamese', 'tower', 'bat', 'bat', 'play'], ['midnight', 'tower', 'scratch', 'scratch', ''], ['sphynx', 'feather', 'feather', 'bat', 'play'], ['scottish', 'catbed', 'bed', 'couch', 'in live'], ['marmalade', 'tunnel', 'burrow', 'burrow', 'run'],
  ['siamese', 'catnip', 'nip', 'nip', 'high'], ['tiger', 'catnip', 'nip', 'nip', 'high'], ['lion', 'catnip', 'nip', 'nip', 'high'], ['midnight', 'mousie', 'mousie', 'mousie', 'take'], ['husky', 'cushion', 'cushion', 'couch', 'live'], ['dachshund', 'cushion', 'cushion', 'couch', 'live'],
  ['corgi', 'hydrant', 'hydrant', 'hydrant', 'news'], ['poodle', 'rope', 'rope', 'fetch', 'take'], ['husky', 'tunnel', 'burrow', 'burrow', 'run'], ['mouse', 'tunnel', 'burrow', 'burrow', 'run'], ['hamster', 'tunnel', 'burrow', 'burrow', 'run'],
]) for (const scale of [1]) check(`${id}, ${n}: ${menu}`, () => {
  const p = page(id, 0), world = globalThis.World(1), seen = new Set(); put(world, n); wish(p, { sit: 0.4, [menu]: 3 }); let begun = 0, over = 0, deep = 0;
  live([p], world, 240, () => { const t = p.S.task; if (t && t.name === name) { begun = begun || 1; seen.add(t.k); if (p.mode === 'foot') assert(p.moved < 12, 'jumps'); } else if (begun) { over++; if (over > 60 && parts.split(' ').every((k) => !k || seen.has(k))) return true; } if (p.mode === 'foot' && (!t || !['perch', 'couch', 'burrow', 'flutter'].includes(t.name))) { assert(!p.run('lens.clip'), 'still cut off'); assert(Math.abs(p.S.h || 0) < 1, 'still up there'); } return false; });
  assert(begun, 'never did'); for (const k of parts.split(' ')) assert(!k || seen.has(k), `never got to "${k}", only ${[...seen]}`); assert(over, 'never ends'); return [...seen].join(' ');
});

if (!only || only === 'drop') for (const [id, n, name] of [['marmalade', 'tower', 'perch'], ['sphynx', 'catbed', 'couch'], ['midnight', 'tunnel', 'burrow'], ['husky', 'tunnel', 'burrow'], ['mouse', 'tunnel', 'burrow'], ['corgi', 'cushion', 'couch'], ['husky', 'cushion', 'couch'], ['siamese', 'feather', 'bat'], ['marmalade', 'catnip', 'nip'], ['corgi', 'hydrant', 'hydrant'],
  ['husky', 'catbed', ''], ['cow', 'tower', ''], ['marmalade', 'cushion', ''], ['tiger', 'tower', '']]) check(`${id} put on the ${n}`, () => {
  const p = page(id, 0), world = globalThis.World(1), P = [740, 520], to = [P[0] + 4, P[1] - (n === 'tower' ? 150 : 90)]; wish(p, { sit: 1 }); live([p], world, 0.2); put(world, n); const from = p.at.slice();
  for (let i = 0; i < 80; i++) { const k = Math.min(1, i / 50); frame([p], { more: world.more(), temper: () => 'playful', hold: { page: p, at: [from[0] + (to[0] - from[0]) * k, from[1] - 60 + (to[1] - from[1] + 60) * k] } }); p.touch = null; }
  const seen = []; live([p], world, 3, () => { const k = task(p); if (p.mode === 'foot' && k && seen[seen.length - 1] !== k) seen.push(k); return seen.length > 0 && p.S.t > 3; }, { pointer: to });
  if (name) assert.equal(seen[0], name, `does ${seen}`); else assert(!seen.some((k) => ['perch', 'couch', 'bat', 'nip', 'burrow', 'hydrant'].includes(k)), `does ${seen}`); return seen.join(', ');
});

if (!only || only === 'pairs') {
  for (const [a, b, game] of [['marmalade', 'siamese', 'groom'], ['cow', 'buffalo', 'groom'], ['monkey', 'gorilla', 'groom'], ['hen', 'rooster', 'groom'], ['horse', 'husky', 'nose'], ['midnight', 'marmalade', 'stare'], ['corgi', 'husky', 'circle'], ['poodle', 'dachshund', 'tussle'], ['tiger', 'lion', 'tussle'], ['goat', 'sheep', 'butt'], ['yak', 'gaur', 'butt'], ['crab', 'crab', 'duel'], ['peacock', 'hen', 'dance'], ['husky', 'corgi', 'tug']]) check(`${a} and ${b}: ${game}`, () => {
    const pack = [a, b].map(page), world = globalThis.World(1), tug = game === 'tug'; wish(pack[0], { [tug ? 'rope' : game]: 1, sit: 0.2 }); wish(pack[1], { sit: 1 }); if (tug) world.put('rope', L + 700, T + 480); let both = 0, rope = 0, close = 0, ends = 0;
    live(pack, world, 300, () => { const on = pack.every((p) => task(p) === game && p.S.task.k === 'do'); if (on) { both++; if (Math.hypot(pack[0].S.G.x - pack[1].S.G.x, (pack[0].S.G.y - pack[1].S.G.y) / 0.3746) < 34) close++; if (tug && pack[0].run('Boolean(lens.prop)')) rope++; } else if (both > 40) ends++; return ends > 150; });
    assert(both > 40, `together for ${both} frames only`); assert(ends, 'never ends'); assert(close < both * 0.05, `in each other for ${close} of ${both}`); if (tug) assert(rope > both * 0.6, 'no rope between them'); for (const p of pack) assert(!p.run('Boolean(lens.prop)') && !p.S.tight, 'the rope is left hanging in the air'); return `${(both / 60).toFixed(1)} s`;
  });
  check('a cat has the bed left to it', () => { let won = 0, sat = 0; for (let round = 0; round < 200 && !won; round++) { const pack = ['marmalade', 'midnight'].map((id, i) => page(id, i)), world = globalThis.World(1); put(world, 'catbed'); wish(pack[0], { bed: 1 }); wish(pack[1], { evict: 1, sit: 0.2 }); live(pack, world, 200, () => { const [a, b] = pack, on = (p) => task(p) === 'couch' && p.S.task.k === 'live'; if (on(a)) sat = 1; assert(!(on(a) && on(b)), 'both in it'); return (won = sat && on(b) ? 1 : 0); }, { temper: 'sweet' }); } assert(won, 'never'); });
  check('a dog herds the sheep', () => { const pack = ['corgi', 'sheep'].map((id, i) => page(id, i)), world = globalThis.World(1); wish(pack[0], { herd: 1, sit: 0.1 }); wish(pack[1], { sit: 1 }); let at = null, far = 0; live(pack, world, 200, () => { const q = pack[1].S.G; if (task(pack[0]) === 'herd') { if (!at) at = { x: q.x, y: q.y }; far = Math.max(far, Math.hypot(q.x - at.x, q.y - at.y)); } return far > 120; }); assert(far > 120, `it went ${far.toFixed(0)} px`); });
  check('one howls, the others join in', () => { const pack = ['husky', 'corgi', 'poodle'].map((id, i) => page(id, i)), world = globalThis.World(1), did = new Set(); wish(pack[0], { howl: 1, sit: 0.5 }); for (const p of pack.slice(1)) wish(p, { sit: 1 }); live(pack, world, 120, () => { for (const p of pack) if (task(p) === 'call') did.add(p.id); return did.size > 2; }); assert(did.size > 1, [...did].join()); return [...did].join(', '); });
}

if (!only || only === 'others') check('nobody else cares', () => {
  const FOR = { perch: ['cat', 'sphynx'], bat: ['cat', 'sphynx'], couch: ['cat', 'sphynx', 'corgi', 'husky', 'poodle', 'dachshund'], hydrant: ['corgi', 'husky', 'poodle', 'dachshund'], burrow: ['cat', 'sphynx', 'corgi', 'husky', 'poodle', 'dachshund', 'mouse', 'hamster'], nip: ['cat', 'sphynx', 'tiger', 'panther', 'leopard', 'jaguar', 'cheetah', 'lion'], mousie: ['cat', 'sphynx'] }; let n = 0;
  for (const { id } of animals) { const p = page(id, 0), k = kind(p), world = globalThis.World(1); for (const [t, x, y] of [['tower', 1300, 420], ['catbed', 1000, 700], ['tunnel', 500, 700], ['feather', 900, 420], ['catnip', 300, 420], ['cushion', 200, 760], ['hydrant', 620, 420], ['mousie', 700, 600], ['rope', 420, 560]]) put(world, t, x, y); live([p], world, 50, () => { const t = task(p); if (FOR[t]) assert(FOR[t].includes(k), `${id}: ${t}`); return false; }, { energy: 0.6 }); n++; } return n + ' animals';
});
if (fails.length) { console.log(`\n${fails.length} failed`); process.exit(1); } console.log('Playground: all fine');
