/* The Windows side of Cat Cursor. One see-through window lies over all monitors; here the animal and
 * its trail are moved about in it. Rust only tells where the pointer is and shows the tray menu.
 * Opened in an ordinary browser the page follows the mouse in the page instead: for trying things out. */
(function () {
  'use strict';
  const tauri = window.__TAURI__, invoke = tauri && tauri.core.invoke;
  const catCanvas = document.getElementById('cat'), trailCanvas = document.getElementById('trail'), pen = trailCanvas.getContext('2d');
  const SIZES = [60, 80, 100, 125, 150], DENSITIES = [0.35, 1, 2];
  const lang = ((l) => (l.startsWith('vi') ? 'vi' : l.startsWith('zh') ? 'zh' : 'en'))((navigator.language || 'en').toLowerCase());
  const say = (en, vi, zh) => ({ en, vi, zh }[lang]);

  // ---------------------------------------------------------------- what the user chose
  const settings = Object.assign({ animal: 'marmalade', power: 'none', density: 1, size: 100, sounds: true, shown: true }, (() => { try { return JSON.parse(localStorage.getItem('settings')) || {}; } catch { return {}; } })());
  let data, animal, look, dirty = true;
  const keep = () => localStorage.setItem('settings', JSON.stringify(settings));
  function dress() {
    animal = data.animals.find((a) => a.id === settings.animal) || data.animals[0];
    look = { ...animal.style, power: settings.power, powerDensity: settings.density };
    if (animal.family !== 'cat') look.word = animal.word[lang];
    dirty = true;
  }

  // ---------------------------------------------------------------- voices
  const LOUD = 0.6, PAUSE = { tapLeft: 0.03, tapRight: 0.03, roll: 0.3, meow: 1.2, purr: 0.8, fall: 0.6 };
  let audio = null; const clips = new Map(), lastTime = {};
  function load(name) {
    if (!clips.has(name)) clips.set(name, fetch('data/voices/' + name + '.wav').then((r) => r.arrayBuffer()).then((b) => audio.decodeAudioData(b)));
    return clips.get(name);
  }
  async function play(effect) {
    if (!settings.sounds) return;
    const now = performance.now() / 1000; if (now - (lastTime[effect] ?? -9) < PAUSE[effect]) return; lastTime[effect] = now;
    try {
      audio = audio || new AudioContext(); if (audio.state === 'suspended') audio.resume();
      const source = audio.createBufferSource(), gain = audio.createGain();
      source.buffer = await load(animal.sounds[effect]);
      source.playbackRate.value = effect === 'meow' ? 0.96 + 0.08 * Math.random() : 1; // never twice exactly the same
      gain.gain.value = LOUD * (effect === 'roll' ? 0.3 : 1);
      source.connect(gain).connect(audio.destination); source.start();
    } catch (e) { console.warn('no sound', e); }
  }

  // ---------------------------------------------------------------- tray menu
  function menu() {
    const t = (k) => data.text[k][lang], line = { id: '', text: '-' };
    const pick = (id, text, checked) => ({ id, text, checked });
    return [
      pick('shown', say('Show the animal', 'Hiện con vật', '显示动物'), settings.shown),
      { id: 'call', text: say('Say something', 'Kêu một tiếng', '叫一声') }, line,
      ...data.families.map((f) => ({ id: 'family:' + f.id, text: f.name[lang], items: data.animals.filter((a) => a.family === f.id).map((a) => pick('animal:' + a.id, a.name[lang], a.id === animal.id)) })), line,
      { id: 'powers', text: t('edit.power'), items: data.powers.map((p) => pick('power:' + p.id, p.name[lang], p.id === settings.power)) },
      { id: 'densities', text: t('edit.powerDensity'), items: DENSITIES.map((d, i) => pick('density:' + d, say(['Sparse', 'Normal', 'Dense'], ['Thưa', 'Vừa', 'Dày'], ['稀疏', '适中', '浓密'])[i], d === settings.density)) },
      { id: 'sizes', text: say('Size', 'Kích thước', '大小'), items: SIZES.map((s) => pick('size:' + s, s + '%', s === settings.size)) },
      pick('sounds', t('menu.sounds'), settings.sounds), line, { id: 'quit', text: t('menu.quit') },
    ];
  }
  const showMenu = () => (tauri ? invoke('set_menu', { items: menu() }).catch((e) => console.error(e)) : null);
  let action = '';
  function choose(id) {
    const [what, value] = id.split(':');
    if (what === 'shown') settings.shown = !settings.shown;
    else if (what === 'sounds') settings.sounds = !settings.sounds;
    else if (what === 'call') { action = 'meow'; play('meow'); return; }
    else if (what === 'size' || what === 'density') settings[what] = Number(value);
    else if (what === 'animal' || what === 'power') settings[what] = value;
    else return;
    keep(); dress(); if (what === 'animal') { action = 'meow'; play('meow'); } showMenu();
  }

  // ---------------------------------------------------------------- a held button is a drag: resolved without delaying short clicks
  const grip = { from: null, since: 0, held: false };
  function hold(x, y, down, now) {
    if (!down) { grip.from = null; return (grip.held = false); }
    if (!grip.from) { grip.from = [x, y]; grip.since = now; return grip.held; }
    const d = Math.hypot(x - grip.from[0], y - grip.from[1]), s = now - grip.since;
    if (s >= 0.22 || (s >= 0.14 && d >= 4) || d >= 12) grip.held = true;
    return grip.held;
  }

  // ---------------------------------------------------------------- every frame
  const trail = CatTrails.create();
  let last = 0, before = 0, state = '', visible = false, inked = null;
  const wipe = () => { if (inked) pen.clearRect(inked[0], inked[1], inked[2], inked[3]); inked = null; };
  function fit() {
    const k = window.devicePixelRatio || 1, w = Math.round(innerWidth * k), h = Math.round(innerHeight * k);
    if (trailCanvas.width === w && trailCanvas.height === h) return;
    trailCanvas.width = w; trailCanvas.height = h; trailCanvas.style.width = innerWidth + 'px'; trailCanvas.style.height = innerHeight + 'px';
    pen.setTransform(k, 0, 0, k, 0, 0); inked = null;
  }
  function hide() { if (!visible) return; visible = false; catCanvas.style.visibility = 'hidden'; wipe(); trail.clear(); before = 0; grip.from = null; grip.held = false; }

  /* s: x, y the pointer and left, right the edges of its monitor, in physical pixels from the corner of the window;
     buttons 1 left, 2 right, 4 middle; ctrl; wheel [x, y] since the last call */
  function draw(s) {
    const now = performance.now() / 1000, dt = Math.min(0.05, Math.max(0.001, now - last)); last = now;
    if (!settings.shown) return hide();
    fit();
    const k = window.devicePixelRatio || 1, x = s.x / k, y = s.y / k, scale = settings.size / 100;
    const held = hold(x, y, (s.buttons & 1) !== 0, now), pressed = s.buttons & ~before & 7; before = s.buttons;
    let hit = 0; if (pressed) { hit = pressed & 4 ? 3 : pressed & 2 || s.ctrl ? 2 : 1; play(hit === 2 ? 'tapRight' : 'tapLeft'); }
    if (dirty) { dirty = false; setStyle(look); setConfig({ allowNaps: true, idleToy: 'yarn' }); }
    const edge = s.right / k - x < 100 * scale ? 1 : x - s.left / k < 100 * scale ? -1 : 0;
    const next = paint(x + 100000, y + 100000, hit, !visible, false, scale, 0, held, s.wheel[0], s.wheel[1], action, edge); action = '';
    catCanvas.style.transform = 'translate(' + (x - 240) + 'px,' + (y - 240) + 'px)';
    if (!visible) { visible = true; catCanvas.style.visibility = 'visible'; }
    wipe();
    if (look.power !== 'none' && trail.step(x + (globalThis._catTrailX || 0), y + (globalThis._catTrailY || 0), dt, trailOptions(look, scale), hit ? [x + (globalThis._catPawX || 0), y + (globalThis._catPawY || 0)] : null)) {
      trail.paint(pen); const b = trail.box; inked = [b[0] - 24, b[1] - 24, b[2] - b[0] + 48, b[3] - b[1] + 48];
    }
    if (next !== state) { const cry = { purr360: 'purr', spinFall: 'fall', roll: 'roll' }[next]; if (cry) play(cry); state = next; } else if (state === 'roll') play('roll');
  }

  // ---------------------------------------------------------------- where the pointer comes from
  const mouse = { x: 300, y: 300, buttons: 0, ctrl: false, wheel: [0, 0] };
  const pointer = invoke ? () => invoke('sample') : async () => { const s = { ...mouse, x: mouse.x * devicePixelRatio, y: mouse.y * devicePixelRatio, left: 0, right: innerWidth * devicePixelRatio }; mouse.wheel = [0, 0]; return s; };
  if (!tauri) {
    const note = (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.buttons = e.buttons; mouse.ctrl = e.ctrlKey; };
    for (const n of ['pointermove', 'pointerdown', 'pointerup']) addEventListener(n, note);
    addEventListener('wheel', (e) => { mouse.wheel[0] -= e.deltaX; mouse.wheel[1] -= e.deltaY; }); addEventListener('contextmenu', (e) => e.preventDefault());
  }
  let failures = 0;
  async function loop() {
    try { draw(await pointer()); failures = 0; } catch (e) { if (!failures++) console.error(e); hide(); }
    // hidden, or in trouble: look again now and then instead of sixty times a second
    if (settings.shown && failures < 30) requestAnimationFrame(loop); else setTimeout(loop, 250);
  }
  (async () => {
    data = await (await fetch('data/animals.json')).json();
    dress(); if (tauri) { await tauri.event.listen('menu', (e) => choose(e.payload)); await showMenu(); }
    globalThis.catCursor = { choose, menu, settings }; loop();
  })();
})();
