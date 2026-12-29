// The page of the Windows app with a stand-in for Tauri: node windows/scripts/assemble.mjs && node windows/scripts/test.cjs
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('node:assert/strict');
const dist = path.join(__dirname, '..', 'dist'), read = (f) => fs.readFileSync(path.join(dist, f));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function run(ratio) {
  const troubles = [], calls = [], drawn = [], store = {}, frames = [];
  const pen = new Proxy({}, { get: (_, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'getTransform' ? () => ({ a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 }) : k === 'createImageData' || k === 'getImageData' ? (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(4 * w * h) }) : k === 'measureText' ? () => ({ width: 40 }) : k === 'clearRect' ? (...a) => drawn.push(a) : () => {}), set: () => true });
  const element = () => ({ style: {}, width: 960, height: 960, getContext: () => pen }), cat = element(), trail = element();
  const listeners = {}, listener = (e) => listeners.menu(e); let pointer = { x: 300, y: 300, left: 0, right: 1920, buttons: 0, ctrl: false, wheel: [0, 0], own: false }, clock = 0;
  const box = {
    console: { ...console, error: (e) => troubles.push(e) }, Path2D: class { addPath() {} moveTo() {} lineTo() {} closePath() {} bezierCurveTo() {} quadraticCurveTo() {} arc() {} ellipse() {} rect() {} }, setTimeout, navigator: { language: 'vi-VN' }, devicePixelRatio: ratio, innerWidth: 1920 / ratio, innerHeight: 1080 / ratio,
    document: { getElementById: (i) => (i === 'cat' ? cat : trail), createElement: element, querySelector: () => cat }, matchMedia: () => ({ matches: false }), performance: { now: () => clock },
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, requestAnimationFrame: (f) => frames.push(f),
    fetch: async (f) => ({ json: async () => JSON.parse(read(f)), arrayBuffer: async () => read(f) }),
    __TAURI__: { core: { invoke: async (name, args) => { calls.push([name, args]); return name === 'sample' ? pointer : undefined; } }, event: { listen: async (n, f) => { listeners[n] = f; }, emit: async () => {} } },
  };
  box.window = box.globalThis = box; vm.createContext(box);
  for (const [, f] of String(read('index.html')).matchAll(/src="([^"]+)"/g)) vm.runInContext(String(read(f)), box, f);
  const frame = async (more = {}) => { clock += 1000 / 60; pointer = { ...pointer, ...more }; const f = frames.shift(); assert(f, 'the page stopped drawing'); f(); await wait(0); };
  await wait(30);
  const menu = () => calls.filter((c) => c[0] === 'set_menu').at(-1)[1].items, find = (id, l = menu()) => l.reduce((r, m) => r || (m.id === id ? m : find(id, m.items || [])), null);
  assert(menu().some((m) => m.id === 'studio') && menu().some((m) => m.id === 'quit') && find('animal:marmalade').checked);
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
  // what the studio changes reaches the animal: size, opacity, a chase, a style of one's own
  const own = { ...box.CatShared.style(), id: 'mine1', name: 'Mine', from: 'corgi', species: 'corgi', fur: '3E86D0' };
  const tell = (more) => listeners.settings({ payload: { from: 'studio', settings: { ...box.CatShared.settings, ...more } } });
  tell({ size: 20, opacity: 0.5, gap: 30, speed: 300, styles: [own], animal: 'mine1' });
  await frame({ x: 300, y: 300 }); await frame({ x: 300, y: 300 }); await frame({ x: 900 });
  const left = () => Number(cat.style.transform.match(/translate\((.*?)px/)[1]) + 240;
  assert(left() < 900 / ratio - 100, 'the animal should lag behind'); for (let k = 0; k < 200; k++) await frame(); assert(Math.abs(left() - 900 / ratio) < 1e-6, 'and arrive');
  assert.equal(cat.style.opacity, 0.5); assert.equal(find('animal:mine1').checked, true); assert.equal(box.CatShared.animal().id, 'corgi');
  const menus = calls.filter((c) => c[0] === 'set_menu').length; tell({ opacity: 0.6 }); assert.equal(calls.filter((c) => c[0] === 'set_menu').length, menus);
  // a built-in animal is never changed, only copied
  tell({ animal: 'husky', styles: [] }); box.CatShared.edit({ fur: '111111' });
  assert.equal(box.CatShared.settings.styles.length, 1); assert.equal(box.CatShared.style().fur, '111111'); assert.notEqual(box.CatShared.data.animals.find((a) => a.id === 'husky').style.fur, '111111');
  await frame({ own: true }); assert.equal(cat.style.visibility, 'hidden'); await frame({ own: false }); assert.equal(cat.style.visibility, 'visible');
  assert.deepEqual(troubles.map((e) => e.stack || e), []);
  listener({ payload: 'shown' }); await frame(); assert.equal(cat.style.visibility, 'hidden');
  assert.equal(JSON.parse(store.settings).shown, false);
}
(async () => {
  const data = JSON.parse(read('data/animals.json')); assert.equal(data.animals.length, 43);
  for (const a of data.animals) for (const s of Object.values(a.sounds)) assert(read('data/voices/' + s + '.wav').length > 1000, s);
  for (const page of ['studio.html', 'stage.html', 'index.html']) for (const [, f] of String(read(page)).matchAll(/(?:src|href)="([^"]+)"/g)) assert(read(f).length, f);
  for (const [, k] of String(read('studio.js')).matchAll(/(?:text|word)\('([a-zA-Z.]+[a-zA-Z])'\)/g)) assert(data.text[k], k);
  await run(1); await run(1.5);
  console.log('The Windows page: ' + data.animals.length + ' animals follow the pointer at 100% and 150%'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
