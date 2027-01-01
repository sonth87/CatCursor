// The page of the Windows app with a stand-in for Tauri: node windows/scripts/assemble.mjs && node windows/scripts/test.cjs
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('node:assert/strict');
const dist = path.join(__dirname, '..', 'dist'), read = (f) => fs.readFileSync(path.join(dist, f));
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), scripts = (page) => [...String(read(page)).matchAll(/src="([^"]+\.js)"/g)].map((m) => m[1]);

// chance and the time of day are the same every time, for each page its own
const SIX = new Date(2027, 0, 1, 18).getTime(); let pages = Number(process.env.PAGE_SEED || 1) * 100;
function settle(box, clock) {
  let seed = ++pages * 7919; box.chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647; box.today = () => SIX + clock.now;
  vm.runInContext('Math.random = chance; { const now = today; Date = class extends Date { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } }; }', box); return box;
}

/** A page without a browser: what is drawn goes nowhere, everything else is real. */
function browser(ratio, clock, troubles, drawn, more = {}) {
  const pen = new Proxy({}, { get: (_, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createConicGradient' ? () => ({ addColorStop() {} }) : k === 'getTransform' ? () => ({ a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 }) : k === 'createImageData' ? (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(4 * w * h) }) : k === 'getImageData' ? (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(4 * w * h).fill(255) }) : k === 'measureText' ? () => ({ width: 40 }) : k === 'clearRect' ? (...a) => drawn.push(a) : () => {}), set: () => true });
  const element = (tag) => {
    const heard = {}, e = { tag, style: { setProperty() {} }, width: 960, height: 960, children: [], className: '', getContext: () => pen, toDataURL: () => 'data:image/png;base64,', setAttribute() {}, append(...c) { e.children.push(...c); for (const q of c) q.parent = e; if (tag !== 'iframe') for (const q of c) if (q.tag === 'iframe') setTimeout(q.load); }, remove() { if (e.parent) e.parent.children = e.parent.children.filter((q) => q !== e); }, addEventListener: (n, f) => { heard[n] = f; } };
    if (tag === 'iframe') e.load = () => { e.contentWindow = browser(ratio, clock, troubles, drawn); for (const f of scripts(e.src)) vm.runInContext(String(read(f)), e.contentWindow, f); heard.load(); }; return e;
  };
  const known = {}, box = {
    console: { ...console, error: (...e) => troubles.push(...e) }, Path2D: class { addPath() {} moveTo() {} lineTo() {} closePath() {} bezierCurveTo() {} quadraticCurveTo() {} arc() {} arcTo() {} ellipse() {} rect() {} roundRect() {} }, Image: class { set src(_) { setTimeout(() => this.onload && this.onload()); } }, setTimeout, clearTimeout, navigator: { language: 'vi-VN' }, devicePixelRatio: ratio, innerWidth: 1920 / ratio, innerHeight: 1080 / ratio,
    document: { getElementById: (i) => (known[i] = known[i] || element(i === 'cat' || i === 'trail' ? 'canvas' : 'div')), createElement: element, querySelector: () => (known.cat = known.cat || element('canvas')) }, matchMedia: () => ({ matches: false }), performance: { now: () => clock.now }, requestAnimationFrame: () => 0,
    fetch: async (f) => new Response(read(f)), Response, DecompressionStream, btoa, ...more,
  };
  box.window = box.globalThis = box; return settle(vm.createContext(box), clock);
}

async function run(ratio) {
  const troubles = [], calls = [], drawn = [], store = {}, frames = [], listeners = {}, clock = { now: 0 };
  let pointer = { x: 300, y: 300, left: 0, right: 1920, buttons: 0, taken: 0, ctrl: false, wheel: [0, 0], own: false, monitors: [[0, 0, 1920, 1080, 0, 0, 1920, 1032]], starting: false, volume: 0, typed: false, toggled: false };
  const box = browser(ratio, clock, troubles, drawn, {
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, requestAnimationFrame: (f) => frames.push(f),
    __TAURI__: { core: { invoke: async (name, args) => { calls.push([name, args]); return name === 'sample' ? pointer : name === 'login' ? args.on ?? false : undefined; } }, event: { listen: async (n, f) => { listeners[n] = f; }, emit: async () => {} } },
  });
  const cat = box.document.getElementById('cat'), trail = box.document.getElementById('trail'), choose = (payload) => listeners.menu({ payload }), last = (name) => calls.filter((c) => c[0] === name).at(-1)[1], fine = () => assert.deepEqual(troubles.map((e) => e.stack || e), []);
  for (const f of scripts('index.html')) vm.runInContext(String(read(f)), box, f);
  const frame = async (more = {}) => { clock.now += 1000 / 60; pointer = { ...pointer, taken: 0, toggled: false, typed: false, ...more }; const f = frames.shift(); assert(f, 'the page stopped drawing'); f(); await wait(0); };
  await wait(60);
  const { settings } = box.CatShared, menu = () => last('set_menu').items, find = (id, l = menu()) => l.reduce((r, m) => r || (m.id === id ? m : find(id, m.items || [])), null);
  assert(menu().some((m) => m.id === 'studio') && menu().some((m) => m.id === 'quit') && find('animal:marmalade').checked);
  assert.equal(last('login').on, true, 'somebody new gets it opened at login'); assert.equal(find('login').checked, true); choose('login'); await wait(1); assert.equal(find('login').checked, false);
  for (const a of menu().filter((m) => m.id.startsWith('family:')).flatMap((f) => f.items)) assert(a.text && !a.text.startsWith('style.'), a.id);
  choose('sounds'); assert.equal(find('sounds').checked, false);
  // every animal and every effect follows the pointer, clicks, scrolls and drags
  const powers = find('powers').items.map((p) => p.id), clicks = box.CatShared.data.clicks.map((c) => c.id);
  let i = 0; for (const f of menu().filter((m) => m.id.startsWith('family:'))) for (const a of f.items) {
    choose(a.id); choose(powers[i % powers.length]); box.CatShared.change({ click: clicks[i++ % clicks.length] });
    for (let k = 0; k < 24; k++) await frame({ x: 300 + k * 9, y: 300 + k * 2, buttons: k === 8 ? 1 : k > 16 && k < 20 ? 1 : 0, wheel: [0, k === 12 ? 48 : 0] });
    assert.equal(cat.style.visibility, 'visible', a.id);
    const [, x, y] = cat.style.transform.match(/translate\((.*)px,(.*)px\)/).map(Number); assert(Math.abs(x + 240 - pointer.x / ratio) < 1e-6 && Math.abs(y + 240 - pointer.y / ratio) < 1e-6);
  }
  fine(); assert(drawn.length > 50); assert.equal(trail.width, 1920); assert.equal(last('sample').grab, false, 'while it follows, clicks belong to others');
  // what the studio changes reaches the animal: size, opacity, a chase, a style of one's own
  const own = { ...box.CatShared.style(), id: 'mine1', name: 'Mine', from: 'corgi', species: 'corgi', fur: '3E86D0' };
  const tell = (more) => listeners.settings({ payload: { from: 'studio', settings: { ...settings, ...more } } });
  tell({ size: 20, opacity: 0.5, gap: 30, speed: 300, styles: [own], animal: 'mine1' });
  await frame({ x: 300, y: 300 }); await frame({ x: 300, y: 300 }); await frame({ x: 900 });
  const left = () => Number(cat.style.transform.match(/translate\((.*?)px/)[1]) + 240;
  assert(left() < 900 / ratio - 100, 'the animal should lag behind'); for (let k = 0; k < 200; k++) await frame(); assert(Math.abs(left() - 900 / ratio) < 1e-6, 'and arrive');
  assert.equal(cat.style.opacity, 0.5); assert.equal(find('animal:mine1').checked, true); assert.equal(box.CatShared.animal().id, 'corgi');
  const menus = calls.filter((c) => c[0] === 'set_menu').length; tell({ volume: 0.4 }); assert.equal(calls.filter((c) => c[0] === 'set_menu').length, menus);
  // it steps aside while words are written
  tell({ typing: true }); for (let k = 0; k < 40; k++) await frame({ typed: k > 20 }); assert(Number(cat.style.opacity) < 0.1); for (let k = 0; k < 40; k++) await frame({ x: 900 + k * 3 }); assert.equal(cat.style.opacity, 0.5);
  // a built-in animal is never changed, only copied
  tell({ animal: 'husky', styles: [] }); box.CatShared.edit({ fur: '111111' });
  assert.equal(settings.styles.length, 1); assert.equal(box.CatShared.style().fur, '111111'); assert.notEqual(box.CatShared.data.animals.find((a) => a.id === 'husky').style.fur, '111111');
  await frame({ own: true }); assert.equal(cat.style.visibility, 'hidden'); await frame({ own: false }); assert.equal(cat.style.visibility, 'visible'); fine();

  // ---- on their own: six at once with everything they own; one is taken by hand, one sent home, a house moved
  tell({ styles: [], animal: 'siamese', company: ['corgi', 'tiger', 'pickup', 'peacock', 'hamster'], manner: 'roam', furniture: [...box.CatShared.data.things], size: 100, opacity: 0.6, gap: 0, yarn: true, places: {}, tempers: {} }); box.CatShared.change({});
  assert.equal(new Set(Object.values(settings.tempers)).size, 6, 'each has a temper of its own');
  const { CatScene } = box, loaded = async () => { for (let k = 0; k < 3000 && !(CatScene.pets.length && CatScene.pets.every((p) => p.ready)); k++) await wait(10); assert(CatScene.pets.every((p) => p.ready), 'the page of an animal never comes'); }; await frame(); await loaded(); const states = new Set(), seen = new Set();
  for (let k = 0; k < 900; k++) { await frame({ x: 200 + k, y: 200 }); for (const p of CatScene.pets) if (p.frame) { states.add(p.frame.state); seen.add(p.which); assert(Number.isFinite(p.frame.x + p.frame.y + p.zed), 'an animal is nowhere'); } } fine();
  assert.equal(seen.size, 6); assert(states.size > 3, [...states].join()); assert.equal(CatScene.standing.size, box.CatShared.data.standing.filter((k) => box.CatShared.data.things.includes(k)).length); assert.equal(CatScene.toys.size, 6); assert(CatScene.cones && CatScene.wings && CatScene.yarn); assert.equal(cat.style.visibility, 'hidden');
  assert([...CatScene.standing.values()].every((q) => q.piece.shown), 'a thing is missing');
  const pet = CatScene.pets.find((p) => p.which === 'tiger'), over = () => { const f = pet.frame; return { x: (f.x + f.body[2]) * ratio, y: (f.y + f.body[3]) * ratio }; };
  pet.zed = 0; box.CatShared.change({ furniture: [], company: ['tiger'] }); for (let k = 0; k < 5; k++) await frame({ x: 5, y: 5 });
  let got = false; for (let k = 0; k < 60 && !got; k++) { await frame(over()); await frame(over()); if (!last('sample').grab) continue; await frame({ ...over(), buttons: 1, taken: 1 }); got = pet.pressing; } assert(got, 'nobody can be taken by hand');
  for (let k = 0; k < 30; k++) await frame({ x: 800, y: 300, buttons: 1 }); assert(pet.frame.held, 'it hangs from the hand'); await frame({ buttons: 0 }); for (let k = 0; k < 90; k++) await frame({ x: 5, y: 5 }); assert(!pet.frame.held);
  for (let k = 0; k < 60 && settings.company.length; k++) { await frame(over()); await frame(over()); if (last('sample').grab) await frame({ ...over(), buttons: 2, taken: 2 }); await frame({ buttons: 0 }); } assert.deepEqual([...settings.company], [], 'a right click sends it home');
  box.CatShared.change({ through: true }); for (let k = 0; k < 10; k++) await frame(); assert.equal(last('sample').grab, false); fine();
  // only along the taskbar: everybody and everything comes down onto it, and a house is moved sideways only, without losing its place on the desktop
  box.CatShared.change({ through: false, company: ['corgi', 'pickup'], furniture: ['tower', 'kennel', 'pond', 'ramp', 'cones', 'ball', 'mousie', 'butterfly', 'heap'], yarn: true, places: { tower: [600, 300] }, ledge: {} }); choose('floor:bar'); assert.equal(settings.shelf, true);
  const floor = 1032 / ratio; for (let k = 0; k < 600; k++) { await frame({ x: 200 + k, y: 200, buttons: 0 }); if (k === 1) await loaded(); if (k < 200) continue; for (const p of CatScene.pets) if (p.frame) assert(p.frame.front > floor - 110 && p.frame.front < floor + 40, `${p.which} is at ${p.frame.front - floor}`); for (const [n, q] of [...CatScene.standing]) assert(floor - q.foot.y >= 24 && floor - q.foot.y < 60, n + ' ' + q.foot.y); for (const { toy } of CatScene.toys.values()) if (toy.hold === 'free') assert(Math.abs(toy.y - floor + 14) < 24, `${toy.kind} is at ${toy.y - floor}`); /* let go of by a mouth it is on the line a frame later */ } fine();
  assert.equal(CatScene.standing.size, 5); assert(CatScene.yarn.y > floor - 200 && CatScene.wings.fly.y === floor - 14 && CatScene.cones.at.y === floor - 24); const tower = CatScene.standing.get('tower'), spot = () => ({ x: tower.foot.x * ratio, y: (tower.foot.y - 60) * ratio });
  tower.piece.touches = (p) => Math.abs(p.x - tower.foot.x) < 30 && Math.abs(p.y - tower.foot.y + 60) < 30; tower.piece.z = 8e6; const stood = { ...tower.foot }; await frame(spot()); await frame({ ...spot(), buttons: 1, taken: 1 }); for (let k = 1; k <= 20; k++) await frame({ x: (stood.x - k * 8) * ratio, y: (stood.y - 60 - k * 10) * ratio, buttons: 1 });
  assert(tower.foot.y === stood.y && Math.abs(tower.foot.x - stood.x + 160) < 1, 'it is moved sideways only'); await frame({ buttons: 0 }); assert.deepEqual(JSON.parse(JSON.stringify([settings.places, Object.keys(settings.ledge)])), [{ tower: [600, 300] }, ['tower']]);
  // whatever the size, a toy comes to rest there
  for (const kind of ['ball', 'bone', 'disc', 'mousie', 'rope']) for (const u of [0.2, 0.35, 0.6, 0.9, 1, 1.5]) { const g = { l: 0, r: 1440, t: 0, b: 800 }, line = box.CatThings.edge(g, 14, u), q = new box.CatThings.Toy(kind, 700, 500); for (let k = 0; k < 1500; k++) { q.step(1 / 60, g, u, line); if (k > 900) assert(q.height === 0 && Math.abs(q.y - line) <= (kind === 'mousie' ? 8 * u : 0), `${kind} still jumps at ${u}`); } }
  choose('floor:all'); await frame(); await frame(); assert.deepEqual({ ...CatScene.standing.get('tower').foot }, { x: 600, y: 300 }); box.CatShared.change({ furniture: [], company: [], yarn: false }); fine();
  choose('manner:near'); for (let k = 0; k < 60; k++) await frame({ x: 700 + k, y: 400, buttons: k === 30 ? 1 : 0 }); choose('manner:follow'); await frame(); await frame(); assert.equal(CatScene.pets.length, 0); assert.equal(cat.style.visibility, 'visible'); fine();

  // ---- pointers: real ones for Windows, and gone when they are not wanted
  for (const pack of ['', 'kitty', 'pizza']) {
    const before = calls.length; box.CatShared.change({ replace: true, pack, pointer: 'dot' }); await frame(); for (let k = 0; k < 400 && !calls.slice(before).some((c) => c[0] === 'set_pointers'); k++) await wait(10); fine();
    const { files } = last('set_pointers'); assert.equal(files.length, 13, pack); assert.equal(new Set(files.map((f) => f.id)).size, 13);
    for (const f of files) { const b = Buffer.from(f.file, 'base64'); if (f.moving) assert(b.toString('latin1', 0, 4) === 'RIFF' && b.readUInt32LE(4) === b.length - 8 && b.toString('latin1', 8, 12) === 'ACON'); else assert(b.readUInt32LE(0) === 0x20000 && b.readUInt32LE(14) === b.length - 22 && b.readInt32LE(26) === f.width); }
  }
  box.CatShared.change({ replace: false }); await frame(); await wait(20); assert.equal(last('set_pointers').files, null);
  await frame({ toggled: true }); await wait(5); assert.equal(cat.style.visibility, 'hidden'); assert.equal(JSON.parse(store.settings).shown, false); assert.equal(JSON.parse(store.settings).yarn, undefined, 'the ball stays only as long as the app runs'); fine();
}
(async () => {
  const data = JSON.parse(read('data/animals.json')); assert.equal(data.animals.length, 54); assert.match(data.version, /^\d+\.\d+\.\d+$/);
  for (const a of data.animals) for (const s of Object.values(a.sounds)) assert(read('data/voices/' + s + '.wav').length > 1000, s);
  for (const page of ['studio.html', 'stage.html', 'index.html', 'pet.html', 'menu.html']) { const all = [...String(read(page)).matchAll(/(?:src|href)="([^"]+)"/g)]; assert(all.length > 1, page); for (const [, f] of all) assert(read(f).length, f); }
  for (const f of ['studio.js', 'menu.js', 'controls.js', 'app.js']) for (const [, k] of String(read(f)).matchAll(/(?:\btext|\bword|\bt|\bfill)\('([a-zA-Z.]+[a-zA-Z])'[,)]/g)) assert(data.text[k], f + ': ' + k);
  for (const [, n] of String(read('studio.js') + read('menu.js') + read('controls.js')).matchAll(/data\/icons\/([a-z-]+)\.png/g)) assert(read('data/icons/' + n + '.png').length, n);
  for (const kind of data.things) assert(data.text['menu.' + kind] && data.notes[kind], kind);
  const packs = JSON.parse(read('pointers/index.json')); for (const p of packs) assert(read('pointers/' + p.id + '.deflate').length > 100, p.id);
  await run(1); await run(1.5);
  console.log('The Windows page: ' + data.animals.length + ' animals follow the pointer and lead their own lives, ' + packs.length + ' sets of pointers, at 100% and 150%'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
