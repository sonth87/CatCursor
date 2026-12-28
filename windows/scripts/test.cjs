// The page of the Windows app with a stand-in for Tauri: node windows/scripts/assemble.mjs && node windows/scripts/test.cjs
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('node:assert/strict');
const dist = path.join(__dirname, '..', 'dist'), read = (f) => fs.readFileSync(path.join(dist, f));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function run(ratio) {
  const troubles = [], calls = [], drawn = [], store = {}, frames = [];
  const pen = new Proxy({}, { get: (_, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'getTransform' ? () => ({ a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 }) : k === 'createImageData' || k === 'getImageData' ? (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(4 * w * h) }) : k === 'measureText' ? () => ({ width: 40 }) : k === 'clearRect' ? (...a) => drawn.push(a) : () => {}), set: () => true });
  const element = () => ({ style: {}, width: 960, height: 960, getContext: () => pen }), cat = element(), trail = element();
  let listener, pointer = { x: 300, y: 300, left: 0, right: 1920, buttons: 0, ctrl: false, wheel: [0, 0] }, clock = 0;
  const box = {
    console: { ...console, error: (e) => troubles.push(e) }, Path2D: class { addPath() {} moveTo() {} lineTo() {} closePath() {} bezierCurveTo() {} quadraticCurveTo() {} arc() {} ellipse() {} rect() {} }, setTimeout, navigator: { language: 'vi-VN' }, devicePixelRatio: ratio, innerWidth: 1920 / ratio, innerHeight: 1080 / ratio,
    document: { getElementById: (i) => (i === 'cat' ? cat : trail), createElement: element, querySelector: () => cat }, matchMedia: () => ({ matches: false }), performance: { now: () => clock },
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, requestAnimationFrame: (f) => frames.push(f),
    fetch: async (f) => ({ json: async () => JSON.parse(read(f)), arrayBuffer: async () => read(f) }),
    __TAURI__: { core: { invoke: async (name, args) => { calls.push([name, args]); return name === 'sample' ? pointer : undefined; } }, event: { listen: async (n, f) => { listener = f; } } },
  };
  box.window = box.globalThis = box; vm.createContext(box);
  for (const [, f] of String(read('index.html')).matchAll(/src="([^"]+)"/g)) vm.runInContext(String(read(f)), box, f);
  const frame = async (more = {}) => { clock += 1000 / 60; pointer = { ...pointer, ...more }; const f = frames.shift(); assert(f, 'the page stopped drawing'); f(); await wait(0); };
  await wait(30);
  const menu = () => calls.filter((c) => c[0] === 'set_menu').at(-1)[1].items, find = (id, l = menu()) => l.reduce((r, m) => r || (m.id === id ? m : find(id, m.items || [])), null);
  assert(menu().some((m) => m.id === 'quit') && find('animal:marmalade').checked);
  for (const a of menu().filter((m) => m.id.startsWith('family:')).flatMap((f) => f.items)) assert(a.text && !a.text.startsWith('style.'), a.id);
  listener({ payload: 'sounds' }); assert.equal(find('sounds').checked, false);
  // every animal and every effect follows the pointer, clicks, scrolls and drags
  const powers = find('powers').items.map((p) => p.id);
  let i = 0; for (const f of menu().filter((m) => m.id.startsWith('family:'))) for (const a of f.items) {
    listener({ payload: a.id }); listener({ payload: powers[i++ % powers.length] });
    for (let k = 0; k < 24; k++) await frame({ x: 300 + k * 9, y: 300 + k * 2, buttons: k === 8 ? 1 : k > 16 && k < 20 ? 1 : 0, wheel: [0, k === 12 ? 48 : 0] });
    assert.equal(cat.style.visibility, 'visible', a.id);
    const [, x, y] = cat.style.transform.match(/translate\((.*)px,(.*)px\)/).map(Number); assert(Math.abs(x + 240 - pointer.x / ratio) < 1e-6 && Math.abs(y + 240 - pointer.y / ratio) < 1e-6);
  }
  assert.deepEqual(troubles.map((e) => e.stack || e), []); assert(drawn.length > 50); assert.equal(trail.width, 1920);
  listener({ payload: 'shown' }); await frame(); assert.equal(cat.style.visibility, 'hidden');
  assert.equal(JSON.parse(store.settings).shown, false);
}
(async () => {
  const data = JSON.parse(read('data/animals.json')); assert.equal(data.animals.length, 53);
  for (const a of data.animals) for (const s of Object.values(a.sounds)) assert(read('data/voices/' + s + '.wav').length > 1000, s);
  await run(1); await run(1.5);
  console.log('The Windows page: ' + data.animals.length + ' animals follow the pointer at 100% and 150%'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
