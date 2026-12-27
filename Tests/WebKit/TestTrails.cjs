// The effects under the paws: every power, every size and speed, on nothing but the orders they give.
const assert = require('node:assert/strict'), path = require('path');
const T = require(path.resolve('Resources', 'trails.js'));
const o = (power, more) => Object.assign({ power, color: '', size: 0.72, width: 1, length: 1, opacity: 0.85 }, more);
function read(e, n) { // walks the list, checks it and tells what was drawn
  const seen = { fills: new Set(), pieces: 0 }; let i = 0, open = false;
  while (i < n) {
    const k = e.buf[i++]; assert(k >= 1 && k < T.ARGS.length, 'unknown order ' + k); for (let j = 0; j < T.ARGS[k]; j++) assert(Number.isFinite(e.buf[i + j]));
    if (k === T.OP.M) { open = true; seen.pieces++; } else if (k <= T.OP.Z) assert(open, 'a line starts nowhere');
    else { const c = k === T.OP.INK ? 4 : 0, a = e.buf[i + (k === T.OP.INK ? 7 : 3)]; assert(a >= 0 && a <= 1); seen.fills.add([0, 1, 2].map((d) => Math.round(e.buf[i + c + d] * 255)).join()); open = false; }
    i += T.ARGS[k];
  }
  assert.equal(i, n); return seen;
}
const looks = {}; let most = 0;
for (const power of T.powers) {
  for (const more of [{}, { size: 1.5, width: 2, length: 2.2 }, { size: 0.4, width: 0.4, length: 0.35 }, { color: '3E86D0' }, { density: 0.25 }, { density: 2.5, size: 1.5, length: 2.2 }]) for (const speed of [2, 9, 30, 200]) {
    const e = T.create(), s = o(power, more); let n = 0;
    for (let i = 0; i < 240; i++) { n = e.step(-i * speed, 40 * Math.sin(i / 9), 1 / 60, s, i % 40 === 20 ? [-i * speed, 0] : null); most = Math.max(most, n); assert(n < e.buf.length - 64, power + ' fills its list'); read(e, n); }
    assert(n > 0, power + ' leaves nothing'); assert(e.box[2] > e.box[0] && e.box[3] > e.box[1]);
    if (!Object.keys(more).length && speed === 9) looks[power] = read(e, n).fills;
    let left = n; for (let i = 0; i < 200; i++) left = e.step(-239 * speed, 40 * Math.sin(239 / 9), 1 / 60, s, null); assert.equal(left, 0, power + ' never goes out');
  }
  const e = T.create(); e.step(0, 0, 1 / 60, o(power)); for (let i = 0; i < 60; i++) assert.equal(e.step(Math.sin(i / 4) * 0.4, 0, 1 / 60, o(power)), 0, power + ' starts from breathing');
  assert(e.step(0, 0, 1 / 60, o(power), [0, 0]) >= 0); assert(e.step(0, 0, 1 / 60, o(power)) > 0, power + ' does not mark a click');
  assert.equal(e.step(0, 0, 1 / 60, o('none')), 0);
}
const names = Object.keys(looks); for (const a of names) for (const b of names) if (a < b) assert([...looks[a]].filter((c) => looks[b].has(c) && c !== '255,255,255').length === 0, a + ' and ' + b + ' share a colour');
// density: the same effect with fewer or with more pieces
for (const power of T.powers) {
  const many = (density) => { let sum = 0; for (let k = 0; k < 6; k++) { const e = T.create(); for (let i = 0; i < 90; i++) { const n = e.step(i * 6, 0, 1 / 60, o(power, { density })); if (i > 50) sum += read(e, n).pieces; } } return sum; };
  const few = many(0.3), some = many(1), lots = many(2.5); assert(few < some * 0.9 && lots > some * 1.15, power + ' does not follow the density: ' + [few, some, lots]);
}
// flames burn upwards whichever way the cat runs
for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const e = T.create(); for (let i = 0; i < 40; i++) e.step(x * i * 6, y * i * 6, 1 / 60, o('fire')); const lo = Math.min(0, y * 39 * 6), hi = Math.max(0, y * 39 * 6); assert(lo - e.box[1] > 2 * (e.box[3] - hi)); }
console.log('Fire, lightning, ice, quake, shadow, stars and light: distinct, sparse or dense, bounded (' + most + ' numbers at most) and they go out');
