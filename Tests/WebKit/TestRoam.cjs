// The animal on its own: node Tests/WebKit/TestRoam.cjs
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..', '..'), text = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');
const pen = new Proxy({}, { get: (_, k) => (/Gradient$/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k === 'getTransform' ? () => ({ a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 }) : () => {}), set: () => true });
const element = () => ({ style: {}, width: 960, height: 960, getContext: () => pen });
let clock = 0;
const box = { console, document: { querySelector: element, createElement: element }, matchMedia: () => ({ matches: false }), performance: { now: () => clock }, Path2D: class { addPath() {} moveTo() {} lineTo() {} closePath() {} bezierCurveTo() {} quadraticCurveTo() {} arc() {} ellipse() {} rect() {} } };
box.window = box.globalThis = box; vm.createContext(box);
const run = (code) => vm.runInContext(code, box);
// every script of the page, in its order
for (const [, f] of text('Resources', 'overlay.html').matchAll(/src="([^"]+)"/g)) vm.runInContext(fs.existsSync(path.join(root, 'Resources', f)) ? text('Resources', f) : text('ThirdParty', 'CatCursor', f), box, f);
run('drawStyledCat = (c, p) => solveStyled(p, activeStyle)'); // where everything is matters here, not the paint

const animals = JSON.parse(text('windows', 'ui', 'data', 'animals.json')).animals, S = run('CatRoam.state');
const L = 1e5, T = 1e5, W = 1512, H = 900, FRAME = 1000 / 60;
let seed = Number(process.env.ROAM_SEED) || 3; box.dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647; run('CatRoam.dice = dice'); let other = 11; box.chance = () => (other = (other * 16807) % 2147483647) / 2147483647; run('Math.random = chance; CatRoam.state.hour = 18');
const dress = (id, naps = true, toy = 'yarn') => { box.look = animals.find((a) => a.id === id).style; run(`CatRoam.end(); setStyle(look); setConfig({ allowNaps: ${naps}, idleToy: '${toy}' })`); };
let before = null, more = {}; // more: whether it minds the pointer, the ball, the house and the post
const step = (x, y, hand = 0, scale = 1, action = '') => {
  clock += FRAME; const r = box.CatRoam.step(L + x, T + y, hand, L, T, L + W, T + H, scale, action, more), d = run('shown');
  assert.equal(r.length, 25); assert.doesNotThrow(() => JSON.parse(r[20])); for (const v of r) assert(typeof v === 'string' || Number.isFinite(v), 'a number got lost: ' + r);
  const mid = r[7] ? [x + r[1], y + r[2]] : [r[1] - L, r[2] - T], at = [mid[0] + d.dx, mid[1] + d.dy];
  const high = S.mode === 'air' ? S.h : 0; assert(Math.abs(d.dx) < 200 && Math.abs(d.dy - high) < 235, `drawn outside the canvas in ${S.mode}: ${d.dx} ${d.dy - high}`);
  if (high > 170) assert(d.pose.shadow.alpha < 0.01, 'a shadow cut off by the canvas');
  const moved = before ? Math.hypot(at[0] - before[0], at[1] - before[1]) : 0; before = at;
  return { state: r[0], held: r[7] === 1, pace: r[8], sound: r[9], at, moved, pose: d.pose, sk: d.sk, mid, front: r[17] - T, kick: [r[18], r[19]] };
};
const settle = (x, y, frames = 90) => { let r; for (let i = 0; i < frames; i++) r = step(x, y); return r; };
const onFloor = (p, slack = 2) => p[0] > -slack && p[0] < W + slack && p[1] > -slack && p[1] < H + slack;

const MINUTES = Number(process.env.ROAM_MINUTES) || 12;
// ---- half an hour alone: it does all sorts of things, never leaves the floor and never jumps
{
  dress('marmalade'); before = null; const seconds = {}, begun = {}; let last = '';
  for (let t = 0; t < MINUTES * 60; t += FRAME / 1000) {
    const r = step(700, 400), n = S.mode === 'foot' ? (S.task ? S.task.name : 'between') : S.mode; seconds[n] = (seconds[n] || 0) + FRAME / 1000; if (n !== last) begun[last = n] = (begun[n] || 0) + 1;
    assert(onFloor(r.at), 'it left the screen: ' + r.at); assert(r.moved < 12, `it jumped ${r.moved.toFixed(1)} px while busy with ${n}`);
  }
  for (const n of ['walk', 'frenzy', 'sit', 'wash', 'stretch', 'prowl', 'play', 'nap']) assert(begun[n] > 0, 'never once: ' + n);
  const share = (n) => seconds[n] / (MINUTES * 60); assert(share('nap') > 0.1 && share('nap') < 0.5, 'naps ' + share('nap')); assert(share('walk') + share('frenzy') > 0.12, 'lazy');
  console.log(MINUTES + ' minutes alone:', Object.entries(begun).filter(([n]) => n !== 'between').map(([n, k]) => `${n} ${k}`).join(', '));
}
// ---- it rests the way it came: no turning round to the viewer, whether it stands, sits, washes or sleeps
const turned = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * 180 / Math.PI, STILL = ['pause', 'sit', 'wash', 'stretch', 'stalk', 'play', 'nap', 'seek', 'meow'], ROUND = new Set(['turnabout', 'tailchase', 'purr360', 'sidle', 'roll', 'rollover', 'hop', 'show', 'boing']); // but it may run after its own tail
{
  const seen = {}, away = {};
  for (const id of ['marmalade', 'siamese', 'husky', 'tiger', 'crab', 'snake', 'asiandragon', 'octopus', 'rooster', 'truck']) {
    dress(id); before = null; let task = null, last = 0, sum = 0, t = 0;
    for (let i = 0; i < 60 * 60 * Math.max(3, MINUTES / 3); i++) {
      step(700, 400); const yaw = run('poseYaw(shown.pose)'), now = S.mode === 'foot' ? S.task : null; if (now !== task || now && ROUND.has(now.f)) { task = now; sum = t = 0; }
      if (now && STILL.includes(now.name) && ++t > 45) { sum += turned(yaw, last); seen[now.name] = true; if (Math.cos(yaw) < -0.3) away[now.name] = true; assert(sum < 17, `${id} turns ${sum.toFixed(0)} degrees while busy with ${now.name}`); } // it may finish the last step
      last = yaw;
    }
  }
  for (const n of ['sit', 'wash', 'stretch', 'stalk', 'play', 'nap']) assert(seen[n], 'never once: ' + n); assert(away.sit || away.wash || away.nap, 'it never once rested with its back to the viewer'); console.log('Rests the way it came, also with its back to the viewer');
}
{
  dress('midnight', false, 'none'); before = null; const did = new Set(); for (let i = 0; i < 60 * 300; i++) { const r = step(700, 400); if (S.task) did.add(S.task.name); assert.notEqual(r.state, 'sleep', 'naps are off'); }
  assert(!did.has('nap') && !did.has('play'), 'no naps and no toy were asked for'); console.log('Naps and toys can be turned off');
}

// ---- in the hand: the scruff stays under the pointer, whatever the hand does; nothing jumps on the way up
const scruff = (r, scale) => { const c = box.CatRig.project(r.sk.chest); return [r.at[0] + c.x * scale, r.at[1] + (c.y - 7) * scale]; };
for (const scale of [0.4, 1, 1.5]) {
  dress('marmalade', true, 'none'); before = null; let r; for (let i = 0; i < 90; i++) r = step(600, 500, 0, scale);
  let x = r.at[0] + 10, y = r.at[1] - 45 * scale, worst = 0, swing = 0;
  for (let i = 0; i < 400; i++) {
    if (i > 30) { x = clampTo(x + 9 * Math.cos(i / 17), 200, 1300); y = clampTo(y + 5 * Math.sin(i / 11), 250, 700); }
    r = step(x, y, 1, scale); assert(r.held); assert(r.moved < 60 * scale + 14, 'a jump in the hand: ' + r.moved);
    if (i > 40) { const s = scruff(r, scale); worst = Math.max(worst, Math.hypot(s[0] - x, s[1] - y)); } swing = Math.max(swing, Math.abs(S.swing));
  }
  assert(worst < 3, `the hand lost it by ${worst.toFixed(1)} px at ${scale}`); assert(swing > 0.15, 'it hangs like a board');
}
function clampTo(v, a, b) { return Math.min(b, Math.max(a, v)); }
console.log('Carried by the scruff at every size');

// ---- let go and thrown, from all over the screen: it comes down on the floor, on its feet, and carries on
function thrown(x, y, vx, vy, scale = 1) {
  let q; for (let i = 0; i < 60; i++) q = step(700, 500, 0, scale); // the hand goes to the animal, takes it and carries it to x, y
  const [ax, ay] = [q.at[0], q.at[1] - 40 * scale]; for (let i = 0; i <= 50; i++) { const u = Math.min(1, i / 45); step(ax + (x - ax) * u, ay + (y - ay) * u, 1, scale); } for (let i = 0; i < 7; i++) { x = clampTo(x + vx * FRAME / 1000, 0, W - 1); y = clampTo(y + vy * FRAME / 1000, 0, H - 1); step(x, y, 1, scale); } // a pointer stops at the edge
  const seen = []; let r, high = 0, frames = 0, sounds = [];
  do { r = step(x, y, 0, scale); high = Math.max(high, S.h); if (seen.at(-1) !== S.mode) seen.push(S.mode); if (r.sound) sounds.push(r.sound); assert(r.moved < 90, 'a jump in the air: ' + r.moved); assert(++frames < 600, 'it never came down: ' + seen); } while (S.mode !== 'foot');
  assert(onFloor(r.at, 1), `it landed off the screen: ${r.at}`); assert.equal(r.pose.root.y < 1, true); assert(sounds.includes('thud'));
  const landed = r.at; for (let i = 0; i < 30; i++) { r = step(x, y, 0, scale); assert(r.moved < 9, 'a jump after landing: ' + r.moved); } return { seen, high, landed, from: [x, y] };
}
dress('marmalade'); before = null;
{ const r = thrown(700, 400, 0, 0); assert.deepEqual(r.seen, ['air', 'land', 'foot']); assert(Math.abs(r.landed[0] - 700) < 30, 'dropped straight down'); assert(r.high < 60); }
{ const r = thrown(300, 600, 700, -600); assert.deepEqual(r.seen, ['air', 'land', 'foot']); assert(r.landed[0] > 480, 'a throw goes somewhere'); assert(r.high > 80); }
{ const r = thrown(1200, 600, -2000, -500); assert.deepEqual(r.seen, ['air', 'tumble', 'land', 'foot'], 'too fast for its feet'); assert(r.landed[0] < 700); }
let throws = 0;
for (const id of ['marmalade', 'tiger', 'rooster', 'snake', 'crab', 'octopus', 'asiandragon', 'truck', 'helicopter', 'submarine', 'gorilla', 'husky']) {
  dress(id); before = null; for (const [x, y] of [[20, 60], [1500, 60], [750, 450], [10, 890], [1500, 895]]) for (const [vx, vy] of [[0, 0], [2600, -2600], [-3000, 1500], [400, 3000]]) { thrown(x, y, vx, vy, throws % 2 ? 1 : 1.5); throws++; }
}
console.log(throws, 'throws came down on the floor, in and out of every corner');

// ---- minding the pointer: it goes after what moves close by, as fast as it can run, and loses what gets away
const pointer = (from, to, speed, each) => { const d = Math.hypot(to[0] - from[0], to[1] - from[1]), n = Math.max(1, Math.round(d / speed * 60)); let r; for (let i = 1; i <= n; i++) { r = step(from[0] + (to[0] - from[0]) * i / n, from[1] + (to[1] - from[1]) * i / n); if (each) each(r); } return r; };
const gap = (r, x, y) => Math.hypot(r.at[0] - x, r.at[1] - y), task = () => (S.task ? S.task.name : ''), awake = (x, y) => { let r; do r = step(x, y); while (S.clock - S.since < 2.1 || S.mode !== 'foot' || ['nap', 'wake', 'den', 'chase', 'notice', 'ball', 'prowl', 'frenzy', 'laps'].includes(task()) || S.plan.some((q) => q.name === 'chase')); S.energy = 0.9; S.dull = null; return r; };
for (const id of ['marmalade', 'husky', 'truck', 'crab']) {
  more = { near: true }; dress(id, false, 'none'); before = null; let r = awake(1400, 860), [x, y] = r.at;
  // far away it may move as it likes
  for (let i = 0; i < 300; i++) { r = step(1400 + 40 * Math.sin(i / 9), 860); if (gap(r, 1400, 860) > 560) assert.notEqual(task(), 'chase', id + ' sees too far'); }
  // close by: it looks up, comes, and keeps up with a hand that takes its time
  r = awake(1400, 860); [x, y] = r.at; if (gap(r, 1400, 860) < 500) { for (let i = 0; i < 90; i++) step(100, 60); r = awake(100, 60); [x, y] = r.at; } const side = x < W / 2 ? 1 : -1; let marks = new Set(), chased = 0; const look = () => { if (S.mark) marks.add(S.mark.s); chased += task() === 'chase'; };
  r = pointer([x + side * 130, y], [x + side * 190, y - 10], 160, look); r = pointer([x + side * 190, y - 10], [x + side * 520, y - 30], 210, look);
  assert(chased > 30, `${id} does not come: ${task()}`); assert(marks.has('!')); assert(gap(r, x + side * 520, y - 30) < (id === 'truck' ? 160 : 130), // a truck may have had to turn round first
     `${id} cannot keep up: ${gap(r, x + side * 520, y - 30).toFixed(0)}`);
  // away with it, faster than anything can run: it loses it, looks about and goes back to its own affairs
  const x1 = x + side * 520, x2 = side > 0 ? 30 : W - 30; pointer([x1, y - 30], [x2, 60], 4200, look); let lost = 0; for (let i = 0; i < 60 && task() === 'chase'; i++) { step(x2, 60); lost++; } assert(lost < 60, id + ' still knows where it is'); step(x2, 60); assert.equal(S.mark && S.mark.s, '?');
  for (let i = 0; i < 400; i++) { r = step(x2, 60); assert.notEqual(task(), 'chase', id + ' runs after something it cannot see'); }
}
{ // a pointer that lies still gets dull; the same one ignored altogether when it is not minded at all
  more = { near: true }; dress('marmalade', false, 'none'); before = null; let r = awake(1400, 860); const [x, y] = r.at, side = x < W / 2 ? 1 : -1; r = pointer([x + side * 100, y], [x + side * 230, y], 150); let hits = 0, n = 0; while (task() === 'chase' || S.plan.some((q) => q.name === 'chase')) { r = step(x + side * 230, y); hits += r.state.startsWith('paw'); assert(++n < 900, 'it never gets enough'); }
  assert(hits > 10 || task() === 'rub' || S.plan.some((q) => q.name === 'rub'), 'not one swat at it, and no rubbing against it'); for (let i = 0; i < 600; i++) { step(x + side * 230, y); assert.notEqual(task(), 'chase'); }
  const [u, v] = r.at; for (let i = 0; i < 60; i++) step(700, 30); more = {}; dress('marmalade', false, 'none'); r = awake(1400, 860); const [a, b] = r.at; for (let i = 0; i < 300; i++) { step(a + 90 + 60 * Math.sin(i / 8), b); assert.notEqual(task(), 'chase', 'it was told not to mind the pointer'); assert.equal(S.mark, null); }
}
console.log('Notices, follows and loses the pointer, and has enough of it');

// ---- the ball of yarn: chased and batted about until it gets boring; thrown again it is new
function yarn(x, y, vx, vy) { more.ball = [L + x, T + y, vx, vy, false]; }
const roll = (r) => { const b = more.ball; if (r.kick[0] || r.kick[1]) { b[2] = r.kick[0]; b[3] = r.kick[1]; } b[0] += b[2] / 60; b[1] += b[3] / 60; const k = Math.exp(-1.45 / 60); b[2] *= k; b[3] *= k; if (Math.hypot(b[2], b[3]) < 2.5) b[2] = b[3] = 0; for (const [i, lo, hi] of [[0, L + 19, L + W - 19], [1, T + 19, T + H - 19]]) if (b[i] < lo || b[i] > hi) { b[i] = Math.min(hi, Math.max(lo, b[i])); b[i + 2] *= -0.72; } return Boolean(r.kick[0] || r.kick[1]); };
for (const id of ['marmalade', 'husky', 'crab', 'rooster', 'snake']) {
  more = {}; dress(id, false, 'none'); before = null; awake(1400, 860); let bats = [], game = 0, first = 0, over = 0; yarn(300, 500, 700, -200);
  for (let i = 0; i < 60 * 90; i++) { const r = step(1400, 860), hit = roll(r); assert(onFloor(r.at)); if (task() === 'ball') { game++; if (!first) first = i; if (hit) { bats.push(i); assert(Math.hypot(...r.kick) > 100 && Math.hypot(...r.kick) < 760, 'a kick of ' + Math.hypot(...r.kick)); assert(Math.hypot(r.at[0] - more.ball[0] + L, r.at[1] - more.ball[1] + T) < 110, 'hit from afar'); } } else if (first && !over && !S.plan.some((q) => q.name === 'ball')) { over = i; break; } }
  assert(first && first < 120, id + ' does not care'); assert(bats.length >= 5, `${id} hit it ${bats.length} times`); assert(over, id + ' never gets enough'); let again = 0; for (let i = 0; i < 600; i++) { roll(step(1400, 860)); again += task() === 'ball'; } assert(again < 60, id + ' is not bored at all');
  for (let i = 0; i < 12; i++) { more.ball = [L + 1100, T + 300, 0, 0, true]; step(1100, 300); } yarn(1100, 300, -600, 260); again = 0; // picked up and thrown for (let i = 0; i < 240; i++) { roll(step(1400, 860)); again += task() === 'ball'; } assert(again > 60, id + ' ignores a new throw'); console.log(`${id}: ${bats.length} swats in ${((over - first) / 60).toFixed(0)} s`);
}
{ // held in the hand it is watched and pawed at but stays there; a truck does not play but may run into it; in every corner it stays sane
  more = {}; dress('marmalade', false, 'none'); before = null; awake(1400, 860); let pawed = 0; for (let i = 0; i < 500; i++) { more.ball = [L + 700 + 60 * Math.sin(i / 20), T + 400, 0, 0, true]; const r = step(700, 400); pawed += r.state.startsWith('paw'); assert.deepEqual(r.kick, [0, 0]); } assert(pawed > 20);
  for (const [x, y] of [[20, 20], [W - 20, 20], [20, H - 20], [W - 20, H - 20]]) { yarn(x, y, 0, 0); S.keen = 1; S.energy = 0.9; S.had = false; yarn(x, y, 90, 0); let far = 0; for (let i = 0; i < 60 * 12; i++) { const r = step(700, 400); roll(r); assert(onFloor(r.at)); far = Math.max(far, Math.hypot(more.ball[0] - L - x, more.ball[1] - T - y)); } assert(far > 120, `it is stuck in the corner ${x} ${y}`); }
  dress('truck'); before = null; awake(1400, 860); yarn(0, 0, 0, 0); let bumped = 0; for (let i = 0; i < 60 * 240 && bumped < 2; i++) { const g = S.G; if (i % 400 === 0 && S.task && S.task.to) yarn(Math.min(W - 40, Math.max(40, (S.task.to.x - L + g.x - L) / 2)), (S.task.to.y - T + g.y - T) / 2 - 12, 0, 0); bumped += roll(step(1400, 860)); assert.notEqual(task(), 'ball'); } assert(bumped, 'it drives right through the ball');
}
console.log('Plays with the ball of yarn');

// ---- a house and a post: tried at once, slept in, never walked through; both may be moved or taken away at any time
{
  const place = (k, x, y) => { more[k] = [L + x, T + y]; }, floor = { house: [74, 96, 0], post: [38, 30, 26] };
  for (const [id, scale] of [['marmalade', 1], ['midnight', 1.4], ['siamese', 0.6]]) {
    more = {}; dress(id); before = null; awake(100, 60); before = null; place('house', 1200, 760); let phases = [], t = 0, slept = 0, worst = 0;
    for (; t < 60 * 100; t++) { const r = step(100, 60, 0, scale), T1 = S.task; if (T1 && T1.name === 'den') { if (phases.at(-1) !== T1.k) phases.push(T1.k); if (T1.asleep) { slept++; assert(Math.abs(r.at[0] - 1200) < 2 && r.at[1] < 760 && r.at[1] > 760 - 40 * scale, 'not on its cushion: ' + r.at); assert(run('lens.clip !== null') && r.front > 760, 'seen through the wall'); assert(turned(run('poseYaw(shown.pose)'), S.yaw) < 60); } worst = Math.max(worst, r.moved); } else if (phases.length) break; assert(r.moved < 9 * Math.max(1, scale), `a jump of ${r.moved.toFixed(1)} in ${T1 && T1.name} ${T1 && T1.k}`); if (T1 && T1.asleep && slept > 300) S.energy = 1; }
    assert.deepEqual(phases.filter((k) => k !== 'knead'), ['in', 'turn', 'down', 'sleep', 'up', 'out'], id + ': ' + phases); assert(!run('lens.clip')); assert(t > 60);
  }
  more = {}; dress('marmalade'); before = null; awake(100, 60); place('post', 400, 500); let scratched = 0, at = []; for (let i = 0; i < 60 * 40 && !(scratched > 60 && task() !== 'scratch'); i++) { const r = step(100, 60); if (S.task && S.task.there) { scratched++; at.push(r.at); } assert(r.moved < 9, 'a jump at the post: ' + r.moved); } assert(scratched > 150, 'its claws stay blunt'); assert(at.slice(30).every((p) => Math.abs(Math.abs(p[0] - 400) - 40) < 2 && Math.abs(p[1] - 503) < 2), 'beside the post, not at it');
  // both at once: it goes to see the one and then the other
  more = {}; dress('marmalade'); before = null; awake(100, 60); place('house', 1100, 600); place('post', 400, 500); const tried = new Set(); for (let i = 0; i < 60 * 60 && tried.size < 2; i++) { step(100, 60); if (['den', 'scratch'].includes(task())) tried.add(task()); } assert.equal(tried.size, 2, 'it has only seen ' + [...tried]);
  // months of ordinary life round the furniture
  place('house', 1100, 600); let inHouse = 0, slept = 0; for (let i = 0; i < 60 * 60 * MINUTES; i++) { const r = step(100, 60); assert(onFloor(r.at)); assert(r.moved < 12, `it jumped ${r.moved.toFixed(1)} while busy with ${task()}`); if (S.task && (S.task.asleep || task() === 'nap')) { slept++; inHouse += task() === 'den'; } if (!['walk'].includes(task())) continue;
    for (const k of ['house', 'post']) { const [s, b] = floor[k], x = r.at[0] - more[k][0] + L, y = r.at[1] - more[k][1] + T; assert(!(Math.abs(x) < s - 12 && y < -12 && y > -b * 0.37 + 6), `it walks through the ${k}: ${x.toFixed(0)} ${y.toFixed(0)}`); } } assert(slept > 60 * 40 && inHouse < slept + 1, 'it hardly sleeps: ' + slept);
  // moved with somebody in it, taken away, and the sleeper pulled out by the scruff
  const asleep = () => { let n = 0; do { step(100, 60); if (!S.task) S.news = ['house']; assert(++n < 60 * 200, 'it does not go home: ' + task()); } while (!(task() === 'den' && S.task.asleep)); };
  asleep(); for (let i = 0; i < 60; i++) { place('house', 1100 - i * 6, 600 - i); const r = step(100, 60); assert(Math.abs(r.at[0] - more.house[0] + L) < 2, 'it stays behind'); }
  asleep(); more.house = null; before = null; for (let i = 0; i < 200; i++) { const r = step(100, 60); assert(r.moved < 12); } assert(!run('lens.clip')); place('house', 800, 500); asleep(); let r = step(100, 60, 2); assert.equal(r.sound, 'purr'); assert(S.task.asleep, 'a stroke must not wake it');
  asleep(); r = step(100, 60); const [hx, hy] = [r.at[0], r.at[1] - 40]; before = null; r = step(hx, hy, 1); assert(r.held && !run('lens.clip')); for (let i = 0; i < 60; i++) r = step(hx - i * 5, hy, 1); for (let i = 0; i < 120; i++) r = step(100, 60); assert(onFloor(r.at)); assert.equal(S.mode, 'foot');
  // it wakes for a ball that rolls past the door, and for the pointer if it minds it
  place('house', 800, 500); asleep(); yarn(760, 520, 200, 0); let up = 0; for (let i = 0; i < 600; i++) { roll(step(100, 60)); up += task() === 'ball'; } assert(up > 30, 'fast asleep'); more = { house: more.house, near: true }; asleep(); for (let i = 0; i < 400; i++) step(800 + 50 * Math.sin(i / 5), 470); assert(['chase', 'notice', 'sit', 'wash', 'pause', 'stretch'].includes(task()), 'it does not wake: ' + task());
  // whoever does not fit stays outside
  for (const id of ['truck', 'snake', 'husky']) { more = {}; dress(id); before = null; awake(100, 60); place('house', 1100, 600); place('post', 400, 500); for (let i = 0; i < 60 * 60; i++) { step(100, 60); assert(!['den', 'scratch'].includes(task())); } }
}
more = {}; console.log('Sleeps in its house, sharpens its claws, walks round both');

// ---- a click pleases it, also asleep; a smaller screen fetches it back; the other way of living is untouched
dress('marmalade', true, 'none'); before = null; settle(700, 400); step(700, 400, 2); { const seen = new Set(); for (let i = 0; i < 200; i++) seen.add(step(700, 400).state); assert(seen.has('purr360'), [...seen].join()); }
{ clock += FRAME; const r = box.CatRoam.step(L + 100, T + 100, 0, L, T, L + 500, T + 400, 1, ''); assert(r); let p; for (let i = 0; i < 900; i++) { clock += FRAME; p = box.CatRoam.step(L + 100, T + 100, 0, L, T, L + 500, T + 400, 1, ''); } const d = run('shown'); assert(p[1] + d.dx < L + 505 && p[2] + d.dy < T + 405, 'left behind on a screen that is gone'); }
run('CatRoam.end()'); assert.equal(run('Boolean(lens.on || lens.pose !== null || lens.x !== 0 || lens.y !== 0 || lens.awake || lens.clip || lens.mark)'), false); assert.equal(run('CatController.TUNE.sitAfter'), 1); assert.equal(run('CatController.TUNE.faceAfter'), 0.5);
{ const seen = new Set(); for (let i = 0; i < 400; i++) { clock += FRAME; seen.add(run(`paint(${L + 500}, ${T + 500}, 0, ${i === 0}, false, 1, 0, false, 0, 0, '', 0)`)); } assert(seen.has('sleep'), 'back to following: ' + [...seen]); }
console.log('Petting, a smaller screen and going back to the pointer passed');

// ---- a wide pointer gap makes the canvas larger; an animal on its own has the usual one, or its house would cut it in the wrong place
for (const id of ['marmalade', 'husky', 'truck']) {
  dress(id); const follow = (gap, first) => { clock += FRAME; run(`paint(${L + 500}, ${T + 500}, 0, ${first}, false, 1, ${gap}, false, 0, 0, '', 0)`); };
  for (let i = 0; i < 60; i++) follow(100, i === 0); assert.equal(run('canvas.width'), 1120); assert(Math.hypot(run('_catTrailX'), run('_catTrailY')) > 40, id + ' does not keep its distance');
  before = null; more = {}; step(700, 400); assert.equal(run('canvas.width'), 960); assert.equal(run('room'), 0); for (let i = 0; i < 300; i++) step(700, 400);
  run('CatRoam.end()'); for (let i = 0; i < 60; i++) follow(100, i === 0); assert.equal(run('canvas.width'), 1120);
}
console.log('From a wide pointer gap to its own way and back passed');

// ---- while it sits and breathes the last picture will do, and what is drawn is never far from where it is
for (const id of ['marmalade', 'husky', 'snake', 'truck']) {
  dress(id, false, 'none'); before = null; more = {}; settle(700, 400, 240); const render = run('render'); let kept = 0, all = 0, seen = null, off = 0, age = 0;
  box.render = (...a) => { seen = [a[1], a[2]]; age = 0; return render(...a); };
  for (let i = 0; i < 1800; i++) { step(700, 400); all++; if (run('lens.drawn')) continue; kept++; const d = run('shown'); if (seen) off = Math.max(off, Math.hypot(d.dx - seen[0], d.dy - seen[1])); assert(++age < 7, id + ': an old picture'); }
  box.render = render; assert(kept / all > 0.15 && kept / all < 0.9, `${id}: ${kept} of ${all} pictures kept`); assert(off < 4, `${id}: drawn ${off.toFixed(1)} px beside its place`);
}
console.log('Draws only what has changed');
