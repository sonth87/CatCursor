// Several animals at once, each in a page of its own as in the app: node Tests/WebKit/TestPack.cjs
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..', '..'), text = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');
const pen = new Proxy({}, { get: (_, k) => (/Gradient$/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k === 'getTransform' ? () => ({ a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 }) : () => {}), set: () => true });
const element = () => ({ style: {}, width: 960, height: 960, getContext: () => pen });
const scripts = [...text('Resources', 'overlay.html').matchAll(/src="([^"]+)"/g)].map(([, f]) => new vm.Script(fs.existsSync(path.join(root, 'Resources', f)) ? text('Resources', f) : text('ThirdParty', 'CatCursor', f), { filename: f }));
const animals = JSON.parse(text('windows', 'ui', 'data', 'animals.json')).animals, L = 1e5, T = 1e5, W = 1512, H = 900;
let clock = 0, seed = Number(process.env.PACK_SEED || 2); const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let other = Number(process.env.CHANCE_SEED || 13); const chance = () => (other = (other * 16807) % 2147483647) / 2147483647;

function page(id, number) { // one animal
  const box = { console, document: { querySelector: element, createElement: element }, matchMedia: () => ({ matches: false }), performance: { now: () => clock }, Path2D: class { addPath() {} moveTo() {} lineTo() {} closePath() {} bezierCurveTo() {} quadraticCurveTo() {} arc() {} ellipse() {} rect() {} } };
  box.window = box.globalThis = box; vm.createContext(box); for (const s of scripts) s.runInContext(box); const run = (code) => vm.runInContext(code, box);
  run('drawStyledCat = (c, p) => solveStyled(p, activeStyle)'); box.dice = dice; box.look = animals.find((a) => a.id === id).style; box.chance = chance; box.clockNow = () => 1.8e12 + clock; run('Math.random = chance; Date.now = clockNow; CatRoam.state.hour = 18'); // the same every time, at any time of day
  run("CatRoam.dice = dice; setStyle(look); setConfig({ allowNaps: true, idleToy: 'none' })");
  return { id, number, box, run, S: run('CatRoam.state'), card: null, at: null };
}
const task = (p) => (p.S.task ? p.S.task.name : ''), gap = (a, b) => Math.hypot(a.at[0] - b.at[0], (a.at[1] - b.at[1]) / 0.3746);
/* A frame of all of them. more: ball, house, carton, bowls, post, near as for one; hold: { page: [x, y] } who is in the hand; skip: whose page is late */
function frame(pack, { pointer = [20, 20], more = {}, hold = null, skip = null, temper = () => '', scale = 1, floor = [0, 0, W, H], low = 14 } = {}) {
  clock += 1000 / 60;
  for (const p of pack) {
    p.ticks = (p.ticks || 0) + 1; const mine = hold && hold.page === p; // drawn as often as it has asked for, as the app does
    if (skip && skip(p) || !mine && p.ticks % (p.pace || 1)) { p.late = (p.late || 0) + 1; continue; } const gone = Math.min(3, 1 + (p.late || 0)); p.late = 0; const others = pack.filter((q) => q !== p && q.card).map((q) => JSON.parse(q.card)), held = hold && hold.page === p, [x, y] = held ? hold.at : pointer;
    const r = p.box.CatRoam.step(L + x, T + y, held ? 1 : 0, L + floor[0], T + floor[1], L + floor[2], T + floor[3], scale, '', { ...more, id: p.number, temper: temper(p), others }); assert.equal(r.length, 25); for (const v of r) assert(typeof v === 'string' || Number.isFinite(v), 'a number got lost: ' + r);
    const d = p.run('shown'), mid = r[7] ? [x + r[1], y + r[2]] : [r[1] - L, r[2] - T], at = [mid[0] + d.dx, mid[1] + d.dy]; p.moved = p.at ? Math.hypot(at[0] - p.at[0], at[1] - p.at[1]) / gone : 0; Object.assign(p, { at, pace: r[8], card: r[20], state: r[0], kick: [r[18], r[19]], touch: r.slice(21), mode: p.S.mode });
    p.story = [...(p.story || []).slice(-11), `${p.S.task ? p.S.task.name + ' ' + (p.S.task.k || '') : '-'} + ${p.S.plan.map((q) => q.name)} | ${p.state} at ${at.map(Math.round)} lure ${Math.round(p.S.H.x - L)},${Math.round(p.S.H.y - T)} pace ${Math.round(p.S.pace)} yaw ${p.S.yaw.toFixed(2)} off ${p.S.o.x.toFixed(1)},${p.S.o.y.toFixed(1)} moved ${p.moved.toFixed(1)}`];
    // it may dart off, but not from one frame to the next, and swing a few px wide of the edge in a turn
    if (p.mode === 'foot') { assert(at[0] > -low && at[0] < W + low && at[1] > -14 && at[1] < H + low, `${p.id} left the screen: ${at}`); assert(p.moved < 20 && p.moved - (p.went || 0) < 11.5, `${p.id} jumped ${p.moved.toFixed(1)} while busy with ${task(p)}\n${p.story.join('\n')}\n`); }
    p.went = p.mode === 'foot' ? p.moved : 99;
  }
}
// The butterfly and the leaves, roughly as the app moves them (OnTheWind.swift): put more() into `more`, and step(pack) after every frame
function wind({ fly = false, leaves = 0 } = {}) {
  const F = fly ? { x: 900, y: 300, h: 100, mode: 'fly', left: 0, goal: { x: 900, y: 300 }, wish: null } : null, all = [], V = {}; let n = 0; const far = () => ({ x: 80 + dice() * (W - 160), y: 180 + dice() * (H - 230) });
  return { F, all, scared: 0, more: () => ({ ...(F ? { fly: [L + F.x, T + F.y, F.h, F.mode === 'sit' ? 1 : 0] } : {}), ...(all.length ? { leaves: all.map((l) => [l.id, L + l.x, T + l.y, l.h]) } : {}) }),
    step(pack) {
      const flee = (x, y) => { const l = Math.hypot(x, y) || 1; F.mode = 'flee'; F.left = 2.2; F.wish = null; F.goal = { x: Math.min(W - 80, Math.max(80, F.x + x / l * 450)), y: Math.min(H - 50, Math.max(180, F.y + y / l * 200)) }; this.scared++; };
      for (const p of pack) { const [k, x, y, z] = p.touch || [0]; p.touch = null; if (k > 0) { const l = all.find((q) => q.id === k); if (l) Object.assign(l, { vx: x, vy: y, v: z, h: Math.max(l.h, 0.5) }); } else if (k === -1 && F) flee(x, y); else if (k === -2 && F && F.mode !== 'flee') { F.wish = { x: x - L, y: y - T, h: z, t: 0 }; F.mode = 'fly'; } }
      if (F) {
        F.left -= 1 / 60; if (F.wish && (F.wish.t += 1 / 60) > 0.3) { F.wish = null; F.left = 0; }
        if (F.wish) { for (const k of ['x', 'y', 'h']) F[k] += (F.wish[k] - F[k]) * 0.105; }
        else {
          if (F.mode === 'sit' && pack.some((p) => p.at && Math.hypot(p.at[0] - F.x, (p.at[1] - F.y) / 0.3746) < 66)) flee(F.x - pack[0].at[0], F.y - pack[0].at[1]); const dx = F.goal.x - F.x, dy = F.goal.y - F.y, d = Math.hypot(dx, dy) || 1, v = F.mode === 'flee' ? 330 : F.mode === 'fly' ? 105 : 0;
          if (F.mode === 'sit' ? F.left < 0 : d < 26 || F.left < 0) { if (F.mode === 'fly' && dice() < 0.5) { F.mode = 'sit'; F.left = 15; } else { F.mode = 'fly'; F.left = 10; F.goal = far(); } }
          F.x += dx / d * v / 60; F.y += dy / d * v / 60; F.h += ((F.mode === 'sit' ? 5 : F.mode === 'flee' ? 185 : 105) - F.h) * 0.05;
        }
      }
      if (all.length < leaves && dice() < 0.02) { const q = far(); all.push({ id: ++n, ...q, h: 300, vx: 0, vy: 0, v: -60, age: 0 }); }
      for (const l of all) { l.age += 1 / 60; if (l.h > 0) { l.v += (-72 - l.v) * 0.054; l.h = Math.max(0, l.h + l.v / 60); l.vx *= 0.976; l.vy *= 0.976; } else { l.vx *= 0.9; l.vy *= 0.9; } l.x = Math.min(W - 20, Math.max(20, l.x + l.vx / 60)); l.y = Math.min(H - 14, Math.max(14, l.y + l.vy / 60)); }
      for (let i = all.length; i--;) if (all[i].age > 90) all.splice(i, 1);
    } };
}
const MINUTES = Number(process.env.PACK_MINUTES || 10), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const off = (p, q) => Math.abs(wrap(p.S.yaw - Math.atan2(q.at[0] - p.at[0], (q.at[1] - p.at[1]) / 0.3746))); // how far p looks past q
const until = (pack, minutes, done, how) => { for (let i = 0; i < minutes * 3600; i++) { frame(pack, typeof how === 'function' ? how(i) : how); if (done(i)) return i / 60; } return Infinity; };
module.exports = { page, frame, task, gap, off, wind, animals };
if (MINUTES) {

// ---- left alone they lead a life together
{
  const pack = ['marmalade', 'siamese', 'husky', 'mouse', 'truck'].map(page), begun = {}, last = {}, met = new Set(), alone = {}; let deep = 0, n = 0, faced = 0, away = 0, deaf = 0;
  for (let i = 0; i < MINUTES * 3600; i++) {
    frame(pack); if (i < 300) continue;
    for (const p of pack) {
      const t = task(p), T = p.S.task, q = p.S.pal && pack.find((r) => r.number === p.S.pal.id); if (t !== last[p.id]) { if (last[p.id] === 'wake' && /sleep|lieDown/.test(p.state)) deaf++; begun[t] = (begun[t] || 0) + 1; last[p.id] = t; }
      if (q) met.add([p.id, q.id].sort().join('+')); if (q && ['greet', 'spar'].includes(t) && T.k === 'do' && T.s > 0.8 && p.id !== 'truck') { faced++; if (off(p, q) > 0.8) away++; }
      // nobody plays by itself for long
      const both = q && q.S.pal && q.S.pal.id === p.number; alone[p.id] = q && !both && !['trail', 'rub', 'prowl'].includes(t) ? (alone[p.id] || 0) + 1 : 0; assert(alone[p.id] < 100, `${p.id} plays ${t} with ${q && q.id}, who is not in it`);
    }
    for (let a = 0; a < pack.length; a++) for (let b = a + 1; b < pack.length; b++) { n++; if (gap(pack[a], pack[b]) < 25) deep++; }
  }
  console.log(`${MINUTES} minutes of five:`, Object.entries(begun).filter(([k]) => k).map(([k, v]) => `${k} ${v}`).join(', '), `| pairs ${met.size}, over each other ${(deep / n * 100).toFixed(2)} %, turned away ${away} of ${faced}`);
  if (MINUTES >= 8) { for (const k of ['greet', 'tag', 'spar', 'trail', 'nap', 'walk', 'sit']) assert(begun[k] > 1, 'never: ' + k); assert(met.size > 6, 'only few of them know each other'); }
  assert(deep / n < 0.01, 'they stand in each other'); assert(away <= faced * 0.02, 'they do not look at each other'); assert.equal(deaf, 0, 'asleep although it has got up');
}

// ---- somebody new is greeted
{
  const pack = ['marmalade', 'husky'].map(page); for (let i = 0; i < 600; i++) frame(pack); const guest = page('mouse', 7); pack.push(guest);
  const at = until(pack, 1.5, () => pack.slice(0, 2).some((p) => task(p) === 'greet' && p.S.pal.id === 7 && p.S.task.k === 'do')); assert(at < 90, 'nobody greets the new one'); console.log(`greeted after ${at.toFixed(0)} s`);
  // it leaves in the middle of it: the other gets over it
  pack.pop(); for (let i = 0; i < 90; i++) frame(pack); assert(pack.every((p) => !p.S.pal || p.S.pal.id !== 7), 'plays with somebody who has left');
}

// ---- picked up in the middle of a game, and dropped beside the others
{
  const pack = ['marmalade', 'siamese'].map(page), [a, b] = pack; assert(until(pack, 12, () => ['tag', 'spar', 'greet'].includes(task(a)) && b.S.pal && a.S.task.k === 'do') < 720, 'no game'); const at = [a.at[0], a.at[1] - 60];
  for (let i = 0; i < 90; i++) frame(pack, { hold: { page: a, at: [at[0], Math.max(150, at[1] - i)] } }); assert.equal(a.mode, 'hand'); assert(!a.S.pal && !b.S.pal, 'still in the game');
  let looked = false; for (let i = 0; i < 240; i++) { frame(pack, { hold: { page: a, at: [at[0], Math.max(150, at[1] - 90)] } }); looked = looked || task(b) === 'watch'; }
  for (let i = 0; i < 240; i++) frame(pack); assert.equal(a.mode, 'foot'); assert.equal(b.mode, 'foot'); console.log('looked up:', looked);
}

// ---- one ball: one has it, the other lies in wait
{
  const pack = ['marmalade', 'siamese', 'corgi'].map(page), ball = { x: 700, y: 500, vx: 0, vy: 0 }; let both = 0, one = 0; const kicks = {};
  for (let i = 0; i < 3 * 3600; i++) {
    const more = { ball: [L + ball.x, T + ball.y, ball.vx, ball.vy, i < 60] }; frame(pack, { more });
    for (const p of pack) if (p.kick[0] || p.kick[1]) { ball.vx += p.kick[0]; ball.vy += p.kick[1]; kicks[p.id] = (kicks[p.id] || 0) + 1; }
    ball.x += ball.vx / 60; ball.y += ball.vy / 60; ball.vx *= 0.975; ball.vy *= 0.975; if (ball.x < 60 || ball.x > W - 60) { ball.vx *= -0.7; ball.x = Math.min(W - 60, Math.max(60, ball.x)); } if (ball.y < 160 || ball.y > H - 60) { ball.vy *= -0.7; ball.y = Math.min(H - 60, Math.max(160, ball.y)); }
    const at = pack.filter((p) => task(p) === 'ball' && Math.hypot(p.at[0] - ball.x, (p.at[1] - ball.y - 12) / 0.3746) < 62).length; if (at > 1) both++; else if (at) one++;
  }
  console.log('kicks', kicks, `one at the ball ${one}, two ${both}`); assert(Object.keys(kicks).length > 1, 'only one gets to play'); assert(both < one * 0.35, 'they crowd round the ball');
}

// ---- one house: nobody goes in while another is inside; the post is for two, one on each side
{
  const pack = ['marmalade', 'siamese', 'midnight'].map(page), more = { house: [L + 400, T + 500], post: [L + 1000, T + 550] }; const slept = {}, clawed = {}; let two = 0, crowd = 0;
  for (let i = 0; i < 14 * 3600; i++) {
    if (i % 5400 === 0) for (const p of pack) p.S.energy = 0.15; frame(pack, { more });
    const inside = pack.filter((p) => task(p) === 'den' && ['in', 'turn', 'down', 'sleep', 'up', 'shut'].includes(p.S.task.k)); if (inside.length > 1) two++; for (const p of inside) slept[p.id] = 1;
    const at = pack.filter((p) => task(p) === 'scratch'); for (const p of at) clawed[p.id] = 1; if (at.length > 1 && Math.sign(at[0].at[0] - 1000) === Math.sign(at[1].at[0] - 1000)) crowd++;
  }
  console.log('slept in the house', Object.keys(slept).join(), '| at the post', Object.keys(clawed).join(), `| two in the house ${two}, on one side of the post ${crowd}`); assert(Object.keys(slept).length > 0 && Object.keys(clawed).length > 1); assert(two < 5, 'two in one house'); assert(crowd < 30, 'both on one side of the post');
}

// ---- one box for all: over its front and out again, one at a time, whoever is in it
{
  const pack = ['marmalade', 'siamese', 'husky'].map(page), more = { carton: [L + 700, T + 500] }, seen = new Set(), used = {}; let two = 0;
  for (let i = 0; i < 12 * 3600; i++) {
    if (i % 5400 === 0) for (const p of pack) p.S.energy = 0.15; frame(pack, { more, temper: (p) => ['shy', 'curious', 'shy'][p.number] });
    const inside = pack.filter((p) => task(p) === 'den' && !['in', 'off'].includes(p.S.task.k)); if (inside.length > 1) two++;
    for (const p of inside) { used[p.id] = 1; seen.add(p.S.task.k); if (p.S.task.k === 'stay' && p.S.task.t > 1) { assert(Math.abs(p.at[0] - 700) < 3 && p.at[1] < 500, 'not in the box: ' + p.at); assert(p.run('lens.clip !== null'), 'seen through its front'); } }
    for (const p of pack) if (task(p) !== 'den') assert(!p.run('lens.clip'), 'still cut off by the box');
  }
  assert.deepEqual([...seen].sort(), ['hop', 'stay', 'turn', 'up']); assert(!used.husky, 'a box is for cats'); assert(two < 5, 'two in one box'); console.log('in and out of the box', Object.keys(used).join());
}

// ---- a bowl of food and one of water, for cats and dogs: one of them at each, on its own side, seen behind the rim; and whoever is hungry eats
{
  const pack = ['marmalade', 'siamese', 'husky', 'dachshund', 'mouse'].map(page), more = { bowls: [L + 700, T + 500] }, used = {}, far = {}; let two = 0, both = 0;
  for (let i = 0; i < 12 * 3600; i++) {
    if (i % 5400 === 0) for (const p of pack) p.S.hunger = p.S.thirst = 1; frame(pack, { more });
    const at = pack.filter((p) => ['eat', 'drink'].includes(task(p)) && p.S.task.t > 0.1); if (at.length > 1) { both++; if (task(at[0]) === task(at[1])) two++; }
    for (const p of at) { const s = task(p) === 'eat' ? -1 : 1; used[p.id + ' ' + task(p)] = 1; const at = (p.at[0] - 700) * s, m = p.run('solveStyled(shown.pose, activeStyle).mouthAt'); if (['husky', 'dachshund'].includes(p.id)) { far[p.id] = at; if (p.S.task.t > 0.5) assert(Math.abs(p.S.G.x - L + m.x - 700 - s * 20) < 13, `${p.id}: its mouth is not over the bowl: ${m.x.toFixed(1)}`); } else assert(Math.abs(at - 65) < 3, 'not at its bowl: ' + p.at); assert(Math.abs(p.at[1] - 500) < 3, 'not at its bowl: ' + p.at); assert(Math.abs(wrap(p.S.yaw + s * 1.45)) < 0.1, 'looks away from its bowl'); assert(p.run('lens.clip !== null'), 'the rim of the bowl is not in front of it'); }
    for (const p of pack) if (!['eat', 'drink'].includes(task(p))) assert(!p.run('lens.clip'), 'still cut off by the bowl');
  }
  console.log('at the bowls', Object.keys(used).join(', '), `| two at once ${both}, at the same one ${two}`); for (const id of ['marmalade', 'siamese', 'husky', 'dachshund']) for (const n of ['eat', 'drink']) assert(used[id + ' ' + n], `${id} never: ${n}`); assert(!Object.keys(used).some((k) => k.startsWith('mouse'))); assert(far.dachshund > far.husky, 'a dachshund stands as near as a husky'); assert.equal(two, 0, 'two at one bowl');
}

// ---- what cats do: after a butterfly, along a house or a friend, claws on the floor, a long jump; and two of them wrestle
{
  const pack = ['marmalade', 'siamese', 'husky'].map(page), more = { house: [L + 420, T + 560] }, want = { flutter: 0, rub: 0, rake: 0, leap: 0, wrestle: 0, tilt: 0, stretch: 0, pounce: 0 }, last = {}; let flew = 0, high = 0, top = 0, wrong = 0;
  for (const p of pack) p.run("CatRoam.TEMPERS.playful.w = Object.fromEntries(CatRoam.MENU.map((n) => [n, { flutter: 2, rub: 2, rake: 1, hunt: 2, wrestle: 3, inspect: 2, stretch: 2 }[n] || 0])); CatRoam.TEMPERS.playful.w.sit = 1");
  for (let i = 0; i < 14 * 3600; i++) {
    for (const p of pack) p.S.energy = 0.8; frame(pack, { more, temper: () => 'playful' });
    for (const p of pack) {
      const f = p.S.task && p.S.task.f, t = f in want ? f : task(p); if (t !== last[p.id]) { if (t in want) { want[t]++; if (p.id === 'husky' && !['tilt', 'stretch', 'pounce'].includes(t)) assert.fail('a dog does as a cat: ' + t); } last[p.id] = t; }
      if (t === 'flutter') { flew++; high = Math.max(high, p.run('shown.pose.root.y || 0')); assert(p.run('lens.fly === null || Number.isFinite(lens.fly.x + lens.fly.y)')); } else if (p.S.fly) assert(p.S.fly.alpha < 1, 'the butterfly stays');
      if (t === 'rub' && p.S.task.k === 'along') assert(Math.abs(Math.sin(p.S.yaw)) > 0.8 || p.S.task.on < 0.6, 'does not go along it');
    }
    const [a, b] = pack, up = (p) => p.S.act && p.S.act === p.S.task.hi, low = (p) => p.S.act && p.S.act === p.S.task.lo; if (task(a) === 'wrestle' && task(b) === 'wrestle' && a.S.task.s > 1.8 && b.S.task.s > 1.8 && a.S.task.k === 'do' && b.S.task.k === 'do') { top++; if (!(up(a) && low(b) || up(b) && low(a))) wrong++; }
  }
  console.log('what cats do', want, `| in the air up to ${high.toFixed(0)}, wrestling ${(top / 60).toFixed(0)} s, both above or both below ${wrong}`);
  for (const k in want) assert(want[k] > (k === 'leap' || k === 'tilt' ? 0 : 1), 'never: ' + k); assert(high > 25 && flew > 600); assert(top > 300 && wrong < top * 0.1, 'who is on top?');
}

// ---- a butterfly that lives on the desktop, and leaves: the cats lie in wait for them, run after the one and bat the others; a dog does not care
{
  const pack = ['marmalade', 'siamese', 'midnight', 'husky'].map(page), air = wind({ fly: true, leaves: 4 }), want = { hawk: 0, flutter: 0, prowl: 0, romp: 0, sniff: 0, knead: 0, frenzy: 0, laps: 0 }, last = {}, sprang = new Set(); let hits = 0, near = 0, hover = 0;
  for (let i = 0; i < 14 * 3600; i++) {
    for (const p of pack) p.S.energy = Math.max(p.S.energy, 0.6); frame(pack, { more: air.more(), temper: () => 'playful' });
    for (const p of pack) {
      const T = p.S.task, t = task(p); if (T !== last[p.id]) { last[p.id] = T; if (t in want) { want[t]++; assert((p.id === 'husky') === (t === 'laps'), `${p.id} does what is not its kind: ${t}`); } } assert(!p.S.fly, 'one butterfly is enough');
      if (t === 'prowl' && T.k === 'jump' && T.t > 0.3) sprang.add(p.id); if (!p.touch) continue; const [k, x, y] = p.touch, l = air.all.find((q) => q.id === k);
      if (l) { hits++; assert(Math.hypot(l.x - p.at[0], (l.y - p.at[1]) / 0.3746) < 100, 'hits a leaf from afar'); } if (k === -2) { hover++; if (t === 'flutter' && ['rear', 'eyes', 'chat', 'paw', 'nose'].includes(T.k) && T.t > 0.6 && Math.hypot(air.F.x - p.at[0], (air.F.y - p.at[1]) / 0.3746) < 70) near++; }
    }
    air.step(pack);
  }
  console.log('butterfly and leaves', want, `| leaves hit ${hits}, butterfly over its nose ${(hover / 60).toFixed(0)} s, driven off ${air.scared} times, jumped out of hiding: ${[...sprang]}`);
  for (const k in want) assert(want[k] > (k === 'sniff' || k === 'knead' ? -1 : 1), 'never: ' + k); assert(hits > 10 && near > 200 && air.scared > 4 && sprang.size > 1);
}

// ---- lying in wait for somebody: it creeps, it jumps, and the other takes it as is its nature
{
  const met = {}; for (const [who, temper] of [['siamese', 'playful'], ['siamese', 'shy'], ['siamese', 'grumpy'], ['siamese', 'sweet'], ['siamese', 'lazy'], ['mouse', ''], ['chick', ''], ['corgi', ''], ['crab', '']]) {
    const key = temper || who, does = met[key] = {}; let jumps = 0, crept = 0, missed = 0;
    for (let round = 0; round < 40 && jumps < 4; round++) { // it is a matter of luck how soon they meet
      const pack = ['marmalade', who].map(page), [p, q] = pack; p.run("CatRoam.TEMPERS.playful.w = Object.fromEntries(CatRoam.MENU.map((n) => [n, n === 'hunt' ? 1 : n === 'stroll' ? 1 : 0]))"); /* whoever is busy does not answer */ q.run("for (const n in CatRoam.TEMPERS) CatRoam.TEMPERS[n].w = Object.fromEntries(CatRoam.MENU.map((m) => [m, m === 'sit' ? 1 : 0]))"); let sprung = 0;
      for (let i = 0; i < 100 * 60 && sprung < 90; i++) {
        p.S.energy = q.S.energy = 0.8; frame(pack, { temper: (o) => (o === p ? 'playful' : temper || 'curious') }); const T = p.S.task, on = p.S.pal && p.S.pal.game === 'ambush';
        if (on && T.k === 'creep' && T.t > 1) { crept++; assert(p.moved < 2.2, 'that is no creeping'); } if (on && p.S.pal.n && !sprung) { sprung = 1; if (gap(p, q) < 116) jumps++; else { missed++; assert(q.moved > 0.5, 'jumps short: ' + gap(p, q)); } } if (sprung) { sprung++; does[task(q)] = 1; }
      }
    }
    assert(missed < 4, 'it never hits'); assert(jumps > 0, 'nobody lies in wait for ' + key); assert(crept > 60 || who !== 'siamese', 'it does not creep');
  }
  console.log('jumped at:', Object.entries(met).map(([k, v]) => `${k}: ${Object.keys(v).filter(Boolean).join(' ')}`).join(' | '));
  assert(met.playful.tag || met.playful.wrestle); assert(met.shy.fright || met.shy.hiss); assert(met.grumpy.hiss); assert(met.sweet.greet); assert(met.lazy.watch && !met.lazy.run); assert(met.mouse.run && met.chick.run); assert(met.corgi.bow); assert(!met.crab.run);
}

// ---- every kind lets off steam in its own way, or not at all, and has habits of its own; what is for cats is for cats
{
  const calm = ['capybara', 'buffalo', 'cow', 'dairycow', 'holstein', 'gaur', 'yak', 'snake', 'gorilla', 'turkey', 'peacock'], cats = ['midnight', 'marmalade', 'siamese', 'scottish', 'sphynx'], dogs = ['corgi', 'husky', 'poodle', 'dachshund'], ways = {}, FELINE = ['prowl', 'hawk', 'flutter', 'romp', 'knead', 'frenzy', 'rub', 'rake', 'eat', 'drink', 'hiss']; // they all stretch and roll about, each in its own way
  for (const { id } of animals) {
    const p = page(id, 0), air = wind({ fly: true, leaves: 3 }), did = new Set(), still = new Set(); let fast = 0; p.run("CatRoam.TEMPERS.playful.w = Object.fromEntries(CatRoam.MENU.map((n) => [n, { zoom: 2, habit: 2, hunt: 1, petal: 1, flutter: 1, knead: 1, stretch: 1, belly: 1, rake: 1 }[n] || 0]))");
    for (let i = 0; i < 40 * 60 || dogs.includes(id) && !did.has('laps') && i < 200 * 60; i++) { p.S.energy = 0.8; frame([p], { more: air.more(), temper: () => 'playful' }); air.step([p]); did.add(task(p)); if (p.S.task && p.S.task.f) still.add(p.S.task.f); if (i > 300 && p.mode === 'foot') fast = Math.max(fast, p.moved * 60); }
    did.delete(''); ways[id] = [...did, ...still].filter((n, i, all) => all.indexOf(n) === i && !['walk', 'pause', 'run', 'sit'].includes(n)).join(' '); const own = FELINE.filter((n) => did.has(n)); if (!cats.includes(id)) assert.deepEqual(own, [], id + ' behaves like a cat'); else assert(own.length, id + ' does nothing a cat does');
    if (calm.includes(id)) assert(fast < 130, `${id} runs about at ${fast}`); assert.equal(did.has('laps'), dogs.includes(id), id + ' and running rings'); assert(ways[id], id + ' has no habits'); if (p.run('Boolean(CatMoves.of(critterOf(activeStyle)))')) assert(still.size > 1, id + ' only ever sits: ' + [...still]);
  }
  console.log('each in its own way:', ['husky', 'mouse', 'tiger', 'cow', 'pig', 'horse', 'hen', 'snake', 'crab', 'truck'].map((k) => `${k}: ${ways[k]}`).join(' | '));
}

// ---- the pointer again: often it creeps up to it first, and runs as soon as that is off
{
  const p = page('marmalade', 0), more = { near: true }; p.run("CatRoam.TEMPERS.playful.w = Object.fromEntries(CatRoam.MENU.map((n) => [n, { sit: 1, stroll: 1 }[n] || 0])); CatRoam.TEMPERS.playful.w.hunt = 2.4; CatRoam.MENU"); let crept = 0, sprang = 0, ran = 0;
  for (let round = 0; round < 14; round++) {
    for (let i = 0; i < 900; i++) { p.S.energy = 0.8; frame([p], { pointer: [20, 20], temper: () => 'playful' }); } const [x, y] = p.at, s = x < W / 2 ? 1 : -1; let was = '';
    for (let i = 0; i < 700; i++) { const dash = round % 2 && i > 200; frame([p], { pointer: [x + s * (225 + Math.max(0, 200 - i * 4) + (dash ? Math.min(260, (i - 200) * 22) : 0)), Math.min(H - 80, y + 25)], more, temper: () => 'playful' }); const t = task(p); if (t === 'prowl' && p.S.task.firm && was !== t) crept++; if (was === 'prowl' && p.S.hit >= 0 && t === 'pounce') sprang++; if (was === 'prowl' && ['chase', 'seek'].includes(t)) ran++; if (t) was = t; }
  }
  console.log(`crept up to the pointer ${crept} times, jumped at it ${sprang}, had to run after it ${ran}`); assert(crept > 2 && sprang > 0 && ran > 0);
}

// ---- the pointer: one that is fond of it goes to and fro along it, and stops when it moves away; one that goes its own way never does
{
  let p, along = 0; const at = [800, 480], more = { near: true };
  for (let n = 0; n < 4 && !along; n++) { p = page('siamese', 0); for (let i = 0; i < 300; i++) frame([p]); // one of them may have gone to sleep
  for (let i = 0; i < 90 * 60 && !along; i++) { p.S.energy = 0.8; frame([p], { pointer: i < 60 ? [740 + i, 480] : [at[0] + (i % 900 < 60 ? i % 60 : 0), at[1]], more, temper: () => 'sweet' }); if (task(p) === 'rub' && p.S.task.k === 'along' && p.S.task.on > 0.8) along++; } }
  assert(along, 'does not rub against the pointer'); frame([p], { pointer: [at[0] + 220, at[1] - 90], more, temper: () => 'sweet' }); frame([p], { pointer: [at[0] + 220, at[1] - 90], more, temper: () => 'sweet' }); assert(task(p) !== 'rub', 'rubs against thin air');
  const q = page('marmalade', 0); for (let i = 0; i < 6 * 3600; i++) { frame([q], { pointer: [800, 480], temper: () => 'sweet' }); assert(!['rub', 'chase'].includes(task(q)), 'minds the pointer'); } console.log('rubs against the pointer, and lets go of it');
}

// ---- six tempers: each lives as it is like, among others and with everything there is, and the temper may change at any moment
{
  const names = ['lazy', 'playful', 'curious', 'shy', 'sweet', 'grumpy'], more = { carton: [L + 1180, T + 700], house: [L + 300, T + 760], bowls: [L + 740, T + 780] }, life = Object.fromEntries(names.map((n) => [n, { asleep: 0, walked: 0, game: 0, hid: 0, blink: 0, flat: 0 }]));
  for (let round = 0; round < 2; round++) for (const n of names) {
    const pack = ['marmalade', 'siamese', 'husky'].map(page), [p] = pack, mine = life[n];
    for (let i = 0; i < 8 * 3600; i++) { frame(pack, { more, temper: (q) => (q === p ? n : '') }); const k = task(p); mine.asleep += /^sleep/.test(p.state); mine.walked += p.moved; mine.game += ['tag', 'spar', 'wrestle', 'flutter', 'leap', 'stalk', 'pounce'].includes(k); mine.hid += k === 'den' && p.state !== 'sleep'; mine.blink += p.S.wink !== null; mine.flat += p.S.M.ears > 0.5; }
  }
  const by = (k) => names.slice().sort((a, b) => life[b][k] - life[a][k]), order = Object.fromEntries(['asleep', 'walked', 'game', 'hid', 'blink', 'flat'].map((k) => [k, by(k)]));
  console.log('tempers', Object.entries(order).map(([k, v]) => `${k}: ${v.map((n) => `${n} ${Math.round(life[n][k] / (k === 'walked' ? 1000 : 60))}`).join(' ')}`).join('\n        '));
  assert(order.asleep.indexOf('lazy') < 2, 'the lazy one is up all day'); assert(life.lazy.walked < life.playful.walked * 0.6 && life.lazy.walked < life.curious.walked * 0.7, 'the lazy one is all over the place');
  assert(order.game.indexOf('playful') < 2, 'the playful one does not play'); assert(life.playful.game > 2 * life.grumpy.game, 'the grumpy one plays along'); assert.equal(order.flat[0], 'grumpy'); assert.equal(life.grumpy.blink, 0); assert(order.blink.indexOf('sweet') < 2, 'the sweet one does not blink');
  const pack = ['marmalade', 'husky', 'snake', 'crab', 'truck', 'siamese'].map(page); let held = null; for (let i = 0; i < 10 * 3600; i++) { if (i % 900 === 0) held = pack[(i / 900) % pack.length]; const at = i % 900 < 240 && held.at ? [Math.min(W - 80, Math.max(80, held.at[0] + (i % 900 ? 3 : 0))), Math.min(H - 80, Math.max(170, held.at[1] - 60))] : null; frame(pack, { more: { ...more, near: !at && i % 7200 > 3600 }, pointer: [700 + 500 * Math.sin(i / 90), 480 + 300 * Math.sin(i / 47)], hold: at && i % 900 > 5 ? { page: held, at } : null, temper: (p) => names[(p.number + Math.floor(i / 1200)) % 6] }); }
}

// ---- near the pointer all of them run after it, and do not end up in a heap
{
  const pack = ['marmalade', 'siamese', 'husky', 'mouse'].map(page); for (let i = 0; i < 300; i++) frame(pack, { more: { near: true } }); let chasing = 0, heap = 0, n = 0;
  for (let i = 0; i < 1800; i++) { const u = i / 60, c = pack[0].at; frame(pack, { pointer: [756 + 330 * Math.sin(u * 0.7), 480 + 180 * Math.sin(u * 1.1)], more: { near: true } }); const k = pack.filter((p) => task(p) === 'chase').length; chasing = Math.max(chasing, k); for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) { n++; if (gap(pack[a], pack[b]) < 20) heap++; } }
  console.log(`after the pointer: ${chasing} at once, in a heap ${(heap / n * 100).toFixed(1)} %`); assert(chasing >= 2, 'they do not run after it together'); assert(heap / n < 0.12, 'a heap of animals');
}

// ---- the Titanic goes down while she rests, and is in one piece again soon after she is up
{
  const pack = ['titanic', 'boat', 'marmalade'].map(page), [ship] = pack; let down = 0, rose = 0, was = false, awake = 0, rising = 0;
  for (let i = 0; i < 9 * 3600; i++) {
    if (i % 4000 === 900) ship.S.energy = 0.12; frame(pack); const veh = ship.run('shown.pose').veh, sunk = veh.tale > 45; if (sunk && !was) down++; if (veh.rise && !rising) rose++; was = sunk; rising = veh.rise;
    awake = ['nap', 'wake'].includes(task(ship)) ? 0 : awake + 1; if (awake > 360) assert(!veh.tale && !veh.rise, `the ship is about in pieces: ${task(ship)}, ${veh.tale}, ${veh.rise}`);
  }
  console.log(`the Titanic went down ${down} times and rose from the sea ${rose} times`); assert(down > 0);
}

// ---- pages answer late, cards are old or missing, and nothing goes wrong
{
  const pack = ['midnight', 'corgi', 'tractor'].filter((id) => animals.some((a) => a.id === id)).map(page); for (let i = 0; i < 2 * 3600; i++) frame(pack, { skip: (p) => dice() < 0.3 || (p.number === 1 && i % 600 > 500) });
  const p = pack[0]; assert.doesNotThrow(() => p.box.CatRoam.step(L, T, 0, L, T, L + W, T + H, 1, '', { id: 0, others: [null, {}, { i: 9 }, { i: 9, x: 'a', y: null }] })); for (let i = 0; i < 60; i++) frame([p]);
}
console.log('several animals: all right');
}
