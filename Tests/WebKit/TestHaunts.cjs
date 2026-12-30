// What everybody but the cats, the dogs and the cars does with its own things (haunts.js), and what the kinds are to each other: node Tests/WebKit/TestHaunts.cjs [species ...]
process.env.PACK_MINUTES = '0';
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict'), { page, frame, task, gap, animals } = require('./TestPack.cjs'), L = 1e5, T = 1e5, W = 1512, H = 900;
const kindOf = (style) => style.pattern, only = process.argv.slice(2), HERE = [L + 760, T + 520];
// one animal of each species
const species = {}; { const p = page('mouse', 0); for (const a of animals) { p.box.look = a.style; const k = p.run('setStyle(look); critterOf(activeStyle)'); if (k && !species[k]) species[k] = a.id; } }
const things = (n) => (n === 'pearl' ? { toys: [[3, 0, 0]] } : { [n]: HERE });
// the pearl as LooseToys.swift moves it
const Pearl = () => { const q = { x: HERE[0], y: HERE[1], h: 60, vx: 0, vy: 0, up: 0, st: 0, by: -1, taken: 0 }; return { q, more: () => ({ toys: [['pearl', q.x, q.y, q.h, q.vx, q.vy, q.up, q.st, q.by]] }), step(p) {
  const [k, b, c, d] = p.touch || [0]; if (k === -3 && b === 3 && (q.st === 0 || q.by === p.number)) { if (q.st === 0) q.taken++; Object.assign(q, { st: 2, by: p.number, x: c, y: d, vx: 0, vy: 0 }); } else if (k === -4 && q.st === 2) Object.assign(q, { st: 0, by: -1, vx: b, vy: c, up: d });
  if (q.st === 0) { q.vx *= 0.985; q.vy *= 0.985; q.x = Math.min(L + W - 40, Math.max(L + 40, q.x + q.vx / 60)); q.y = Math.min(T + H - 40, Math.max(T + 120, q.y + q.vy / 60)); q.h += (60 - q.h) * 0.05; } } }; };
const keep = (p, key) => p.run(`for (const k of [...Object.keys(CatRoam.haunts.JOBS), ...Object.keys(CatRoam.haunts.SHOWS)]) CatRoam.state.haunted[k] = k === '${key}' ? 0 : 1e9`), lines = [], fails = [];
const check = (name, f) => { try { const said = f(); if (said) lines.push(said); } catch (e) { fails.push(`${name}: ${e.message.split('\n').slice(0, 14).join('\n')}${e instanceof assert.AssertionError ? '' : '\n' + String(e.stack).split('\n').slice(1, 5).join('\n')}`); } };

const all = page('mouse', 0).run('({ JOBS: Object.values(CatRoam.haunts.JOBS).map((J) => ({ key: J.key, n: J.n, who: [...J.who], secs: J.secs, mode: J.mode })), SHOWS: Object.entries(CatRoam.haunts.SHOWS).map(([key, Q]) => ({ key, n: Q.n, who: [...Q.who], show: true })) })'), plays = [...all.JOBS, ...all.SHOWS];
if (process.env.HAUNTS !== 'company') for (const sp in species) {
  if (only.length && !only.includes(sp)) continue; const mine = plays.filter((q) => q.who.includes(sp));
  for (const J of mine) check(`${sp} ${J.key}`, () => { // left alone with it, it goes there, does something and goes away again
    const p = page(species[sp], 0), ball = J.n === 'pearl' ? Pearl() : null, S = p.S; let did = 0, done = false, i = 0, first = 0; const how = () => ({ more: ball ? ball.more() : things(J.n), scale: 1.1 });
    for (; i < 3600 * 6 && !done; i++) {
      if (i % 30 === 0) { keep(p, J.key); if (!did) { S.hunger = S.thirst = 0.95; } if (S.task && S.task.name !== 'haunt' && !S.plan.some((q) => q.name === 'haunt') && did) done = true; S.energy = Math.max(S.energy, 0.5); }
      frame([p], how()); if (ball) ball.step(p); if (S.task && S.task.name === 'haunt' && (J.show || S.task.k === 'do')) { first = first || i; did++; }
    }
    assert(did > 60, `never did it in ${Math.round(i / 60)} s: ${p.story.slice(-3).join('\n')}`); assert(done, `does not stop: ${p.story.slice(-3).join('\n')}`); if (ball) assert(ball.q.taken || did > 300, 'the pearl was left alone'); return `${sp} ${J.key}: there after ${Math.round(first / 60)} s, busy ${Math.round(did / 60)} s`;
  });
  for (const n of new Set(mine.filter((q) => q.n !== 'pearl').map((q) => q.n))) check(`${sp} put down on ${n}`, () => { // from the hand right onto it: it uses it from there
    const p = page(species[sp], 0), S = p.S; for (let i = 0; i < 200; i++) frame([p], { more: things(n), scale: 1.1 }); const top = p.run(`CatHome.KINDS['${n}'].top || 0`), to = [HERE[0] - L + 6, HERE[1] - T - 60 - top]; for (let i = 0; i < 60; i++) frame([p], { more: things(n), scale: 1.1, hold: { page: p, at: to }, pointer: to });
    let used = 0, far = 0; for (let i = 0; i < 60 * 7; i++) { frame([p], { more: things(n), scale: 1.1 }); if (S.mode === 'foot' && S.task && S.task.name === 'haunt') { used++; if (used < 90) far = Math.max(far, Math.hypot(p.at[0] + L - HERE[0], (p.at[1] + T - HERE[1]) / 0.3746)); } }
    assert(used > 60, `does nothing with it: ${p.story.slice(-3).join('\n')}`); if (mine.some((q) => q.n === n && !q.show)) assert(far < 190 * 1.1, `went off first: ${far}`);
  });
}

if (!only.length || only[0] === 'company') {
  check('the app offers what the page has a use for', () => { // `suits` in Furniture.swift says the same as `who` here
    const swift = fs.readFileSync(path.join(__dirname, '..', '..', 'Sources', 'CatCursor', 'Motion', 'Furniture.swift'), 'utf8'), body = swift.slice(swift.indexOf('func suits(')), js = (s) => s.replace(/\.contains\(species\)/g, '.includes(sp)').replace(/species == \.(\w+)/g, "sp === '$1'").replace(/(\[|, )\.(\w+)/g, "$1'$2'").replace(/ \+ /g, ', ').replace(/\(([\w\[][^()]*)\)\.includes\(sp\)/g, '[$1].flat().includes(sp)');
    const lists = {}; for (const [, n, l] of body.slice(0, body.indexOf('switch self')).matchAll(/(\w+): \[CatSpecies\] = (\[[^\]]*\])/g)) lists[n] = eval(js(l)); const names = Object.keys(lists), rows = [...body.matchAll(/case ((?:\.\w+(?:, )?)+): (.+)/g)]; let n = 0;
    for (const J of new Set(plays.map((q) => q.n))) { const row = rows.find((r) => r[1].split(', ').includes('.' + J)); assert(row, 'the app does not know the ' + J); const f = new Function('sp', ...names, 'return ' + js(row[2])); for (const sp in species) { assert.equal(f(sp, ...names.map((k) => lists[k])), plays.some((q) => q.n === J && q.who.includes(sp)), `${sp} and the ${J}`); n++; } }
    return n + ' pairs of species and thing agree';
  });
  const seen = (pack, how, sec, each) => { for (let i = 0; i < sec * 60; i++) { frame(pack, typeof how === 'function' ? how(i) : how); if (each(i)) return true; } return false; }, A = (k) => species[k];
  check('chick follows the hen', () => { const c = page(A('chick'), 0), h = page(A('hen'), 1); let near = 0, n = 0; seen([c, h], {}, 240, () => { n++; if (gap(c, h) < 190) near++; return false; }); assert(near / n > 0.2, `only ${Math.round(100 * near / n)}% of the time`); return `chick: ${Math.round(100 * near / n)}% of the time near the hen`; });
  check('the tiger creeps up on the goat', () => { const t = page(A('tiger'), 0), g = page(A('goat'), 1); let hit = false; seen([t, g], {}, 400, () => { t.S.energy = Math.max(t.S.energy, 0.6); return (hit = t.S.pal && t.S.pal.game === 'ambush' && t.S.pal.n > 0); }); assert(hit, 'never did'); });
  check('the lion roars and the mouse hides', () => { const l = page(A('lion'), 0), m = page(A('mouse'), 1), more = { rock: [L + 500, T + 520], cheese: [L + 900, T + 560] }; let hid = false; seen([l, m], { more }, 300, () => { l.S.haunted.throne = 0; m.S.haunted.cellar = m.S.haunted.nibble = 1e9; return (hid = m.S.wary > m.S.clock && m.S.plan.concat(m.S.task || []).some((q) => q && (q.f === 'cellar' || q.name === 'run'))); }); assert(hid, 'nobody minds'); });
  check('the rooster wakes the hen', () => { const r = page(A('rooster'), 0), h = page(A('hen'), 1), more = { fence: [L + 500, T + 520] }; let up = false; h.S.energy = 0.1; seen([r, h], { more }, 400, () => { r.S.haunted.perch = 0; if (h.S.task && h.S.task.name === 'nap') h.S.energy = Math.min(h.S.energy, 0.3); else if (!up) h.S.energy = Math.min(h.S.energy, 0.1); return (up = Object.keys(h.S.ears).length > 0 && h.S.task && h.S.task.name === 'wake'); }); assert(up, 'it slept on'); });
  check('two apes at one fire, never on top of each other', () => { const pack = [page(A('monkey'), 0), page(A('chimp'), 1), page(A('gorilla'), 2)], more = { campfire: HERE }; let both = 0, close = 0, n = 0; seen(pack, { more }, 420, () => { for (const p of pack) if (p.S.clock > 5) p.S.haunted.fire = Math.min(p.S.haunted.fire || 0, p.S.clock + 5); const at = pack.filter((p) => p.S.task && p.S.task.name === 'haunt' && p.S.task.k === 'do'); if (at.length > 1) { both++; n++; for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) if (gap(at[i], at[j]) < 46) close++; } return false; }); assert(both > 300, `together for ${both} frames only`); assert(close < both * 0.02, `on top of each other for ${close} of ${both}`); });
  check('drums make them dance', () => { const g = page(A('gorilla'), 0), c = page(A('chick'), 1), more = { drum: HERE }; let danced = false; seen([g, c], { more }, 400, () => { g.S.haunted.drum = 0; return (danced = c.S.task && c.S.task.name === 'show'); }); assert(danced, 'nobody dances'); });
  check('six of them for ten minutes', () => { const pack = ['tiger', 'capybara', 'octopus', 'asiandragon', 'hen', 'horse'].map((k, i) => page(A(k), i)), more = { pond: [L + 350, T + 420], spring: [L + 1150, T + 420], jar: [L + 250, T + 700], cloud: [L + 760, T + 300], nest: [L + 760, T + 720], fence: [L + 1150, T + 720] }, busy = {}; const tempers = ['playful', 'lazy', 'shy', 'curious', 'sweet', 'grumpy']; for (let i = 0; i < 36000; i++) { frame(pack, { more, temper: (p) => tempers[p.number] }); for (const p of pack) if (p.S.task && p.S.task.name === 'haunt') busy[p.id] = (busy[p.id] || 0) + 1; } return 'busy with their things: ' + pack.map((p) => `${p.id} ${Math.round((busy[p.id] || 0) / 360)}%`).join(', '); });
}
if (process.env.VERBOSE) console.log(lines.join('\n')); if (fails.length) { console.log(fails.join('\n\n')); console.log(`\n${fails.length} failed, ${lines.length} fine`); process.exit(1); } console.log(`Haunts: all fine (${lines.length} places used)`);
