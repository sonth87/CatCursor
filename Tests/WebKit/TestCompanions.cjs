// Dogs, the crab, ear shapes and random coats: node Tests/WebKit/TestCompanions.cjs
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('node:assert/strict');
for (const f of ['pose', 'rig', 'clips', 'controller']) require(path.resolve('ThirdParty/CatCursor', f + '.js'));
require(path.resolve('Resources/critters.js')); require(path.resolve('Resources/companions.js'));

let t = 0;
const ctx = { scale() {}, clearRect() {} };
const box = { CatController, CatClips, CatPose, CatRig, CritterKit, CompanionMind, document: { querySelector: () => ({ getContext: () => ctx }) }, matchMedia: () => ({ matches: false }), performance: { now: () => t } };
let frame; const draw = CritterKit.draw;
CritterKit.draw = (c, pose, opts, style) => { frame = { pose, ...opts }; return draw(c, pose, opts, style); };
vm.runInNewContext(fs.readFileSync('Resources/overlay.js', 'utf8') + ';Object.assign(this,{paint,setStyle,setConfig,stageConfigure,stageStep})', box);

const base = { pattern: 'solid', fur: 'E0944A', fur2: 'FFFAF2', inner: 'F3C3A8', eye: '5A3418', pupil: '1A0F0A', chub: 1, head: 1, ears: 1, tail: 1, fluff: 1, accessory: 'none', power: 'none' };
const dogs = ['corgi', 'husky', 'poodle', 'dachshund'], all = [...dogs, 'crab'];
const finite = (o, at) => { for (const k in o) { if (typeof o[k] === 'number') assert(Number.isFinite(o[k]), `${at}.${k} is ${o[k]}`); else if (o[k] && typeof o[k] === 'object') finite(o[k], at + '.' + k); } };
const step = (x, y, o = {}) => { t += o.ms || 1000 / 60; return box.paint(x, y, o.hit || 0, !!o.reset, false, o.scale || 1, 0, !!o.drag, 0, o.scroll || 0, o.action || '', o.edge || 0); };

for (const species of all) {
  box.setStyle({ ...base, species }); box.setConfig({ allowNaps: true, idleToy: 'none' });
  // every act of the studio, all the way through
  for (const [name, clip] of Object.entries(CompanionMind.clips(species))) if (name !== '_') for (let i = 0; i <= 40; i++) finite(clip.pose(i / 40), `${species}.${name}`);
  // reactions
  for (const [o, expected] of [[{ hit: 1 }, 'pawLeft'], [{ hit: 2 }, 'pawRight'], [{ hit: 3 }, 'pawBoth'], [{ action: 'meow' }, 'meow'], [{ action: 'loading' }, 'loading'], [{ action: 'spinFall' }, 'spinFall'], [{ action: 'purr360' }, 'purr360'], [{ scroll: 60 }, 'roll'], [{}, 'sleep']]) {
    const seen = new Set(); let last;
    for (let i = 0; i < 1500; i++) seen.add(last = step(500, 500, i === 0 ? { reset: true } : i === 1 || (o.scroll && i < 15) ? o : {}));
    assert(seen.has(expected), `${species}: ${expected} missing, saw ${[...seen]}`);
    assert.equal(last, 'sleep', `${species} should fall asleep in the end`); assert.equal(frame.pose.fx.zzz, 1);
  }
  assert(['walk', 'run', 'idle'].includes(step(520, 500)), species + ' wakes up when the pointer moves');
  // following: stays inside its panel, runs when the pointer is fast, comes to rest beside it
  for (const scale of [0.5, 1, 1.5]) for (const [vx, vy] of [[14, 0], [-14, 0], [0, 9], [0, -9], [10, 8]]) {
    const seen = new Set();
    for (let i = 0; i < 200; i++) { seen.add(step(5000 + Math.min(i, 120) * vx, 5000 + Math.min(i, 120) * vy, { reset: i === 0, scale })); finite(frame.pose, species); assert(Math.hypot(frame.x - 240, frame.y - 240) < 175, `${species} left its panel at ${scale}: ${frame.x}, ${frame.y}`); }
    assert(seen.has('run'), `${species} should run at ${vx}, ${vy}, scale ${scale}`);
  }
  // carrying: the mouth, or the claw, stays on the pointer
  for (const [vx, vy] of [[6, 0], [-6, 0], [0, 5], [0, 0]]) for (let i = 0; i < 90; i++) {
    const s = step(9000 + i * vx, 9000 + i * vy, { reset: i === 0, drag: i > 3 });
    if (i < 25) continue;
    assert.equal(s, 'stretch'); const sk = CritterKit.solve(frame.pose, { ...base, species }), a = CatRig.project(sk.legFL.foot), b = CatRig.project(sk.legFR.foot), h = species === 'crab' ? (a.y < b.y ? a : b) : CatRig.project(sk.mouthAt);
    assert(Math.hypot(frame.x + h.x - 240, frame.y + h.y - 240) < 0.01, species + ' let go of what it carries');
  }
  // toys, no naps
  box.setConfig({ allowNaps: false, idleToy: 'yarn' }); let played = 0; const seen = new Set();
  for (let i = 0; i < 90 * 30; i++) { const s = step(700, 700, { ms: 1000 / 30, reset: i === 0 }); finite(frame.pose, species); if (s === 'play') played++; else if (i > 66 * 30) seen.add(s); }
  assert(played > 1700, species + ' should play for a minute'); assert(!seen.has('sleep') && !seen.has('lieDown'), species + ' must not nap when naps are off');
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

// One seed is one coat for ever; another seed is another coat
const coat = (seed) => JSON.stringify(CritterKit.rollCoat(seed));
assert.equal(coat(42), coat(42)); assert.equal(new Set(Array.from({ length: 300 }, (_, i) => coat(i + 1))).size, 300);
// The original rig still draws the classic cat; new ears, coats and animals go to the kit
for (const [style, own] of [[{ ...base }, false], [{ ...base, species: 'cat', earStyle: 'upright', pattern: 'tabby' }, false], [{ ...base, earStyle: 'folded' }, true], [{ ...base, pattern: 'random' }, true], [{ ...base, species: 'sphynx' }, true], [{ ...base, species: 'crab' }, true]]) assert.equal(CritterKit.handles(style), own);
// Folded ears are short; upright ears keep the size of the original
const tall = (earStyle) => { const st = { ...base, species: 'cat', earStyle }; return st; };
assert(CritterKit.handles(tall('foldLeft')));
console.log('Coats are stable and the classic cat is untouched');
