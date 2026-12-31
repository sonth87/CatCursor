/* The Windows side of Cat Cursor. One see-through window lies over all monitors; here everything is moved about in it: the animal at the
 * pointer, or the whole scene while they go their own way (scene.js). Rust only tells where the pointer is and shows the tray menu.
 * Opened in an ordinary browser the page follows the mouse in the page instead: for trying things out. */
(function () {
  'use strict';
  const { tauri, invoke, say, settings, look: dressed, play, text: t, tr, change, INSTANT } = CatShared, $ = (i) => document.getElementById(i);
  const catCanvas = $('cat'), trailCanvas = $('trail'), pen = trailCanvas.getContext('2d'), roaming = () => settings.manner !== 'follow';
  const SIZES = [20, 40, 60, 80, 100, 125, 150], DENSITIES = [0.35, 1, 2], FAINT = [0.3, 0.5, 0.7, 0.85, 1];
  let look, dirty = true;
  const dress = () => { look = dressed(); dirty = true; };

  // ---------------------------------------------------------------- the menu of the right button; the left one opens menu.html
  function menu() {
    const { data } = CatShared, line = { id: '', text: '-' }, a = CatShared.animal(), free = roaming(), out = CatShared.everybody(), room = out.length <= CatShared.COMPANY;
    const pick = (id, text, checked) => ({ id, text, checked }), name = (i) => CatShared.named(i).name || '…', thing = (k) => t('menu.' + k, a.style.species, a.family);
    return [
      { id: 'studio', text: t('menu.customize') }, line, // opened by Rust
      pick('shown', say('Show the animal', 'Hiện con vật', '显示动物'), settings.shown),
      { id: 'call', text: say('Say something', 'Kêu một tiếng', '叫一声') }, line,
      ...data.families.map((f) => ({ id: 'family:' + f.id, text: tr(f.name), items: data.animals.filter((q) => q.family === f.id).map((q) => pick('animal:' + q.id, tr(q.name), q.id === settings.animal)) })),
      ...(settings.styles.length ? [{ id: 'mine', text: t('gallery.yours'), items: settings.styles.map((s) => pick('animal:' + s.id, s.name || '…', s.id === settings.animal)) }] : []), line,
      { id: 'manners', text: t('manner.title'), items: ['follow', 'near', 'roam'].map((m) => pick('manner:' + m, t('manner.' + m), settings.manner === m)) },
      ...(free ? [
        { id: 'things', text: say('On the desktop', 'Đồ trên màn hình', '桌面上的东西'), items: CatShared.things().map((k) => pick('thing:' + k, thing(k), settings.furniture.includes(k))) },
        { id: 'company', text: t('pack.title'), items: [...settings.styles.map((s) => s.id), ...data.animals.map((q) => q.id)].filter((i) => i !== settings.animal && (room || out.includes(i))).map((i) => pick('invite:' + i, name(i), out.includes(i))) },
        { id: 'floors', text: t('floor.title'), items: [pick('floor:all', t('floor.all'), !settings.shelf), pick('floor:bar', t('floor.bar'), !!settings.shelf)] },
        pick('through', t('through.title'), settings.through),
      ] : []),
      pick('yarn', t(settings.yarn ? 'menu.yarnAway' : 'menu.yarnThrow'), settings.yarn), line,
      { id: 'powers', text: t('edit.power'), items: data.powers.map((p) => pick('power:' + p.id, tr(p.name), p.id === settings.power)) },
      { id: 'densities', text: t('edit.powerDensity'), items: DENSITIES.map((d, i) => pick('density:' + d, say(['Sparse', 'Normal', 'Dense'], ['Thưa', 'Vừa', 'Dày'], ['稀疏', '适中', '浓密'])[i], d === settings.density)) },
      { id: 'sizes', text: t('cursor.size'), items: SIZES.map((s) => pick('size:' + s, s + '%', s === Math.round(settings.size))) },
      { id: 'opacities', text: t('cursor.opacity'), items: FAINT.map((o) => pick('opacity:' + o, Math.round(o * 100) + '%', Math.round(settings.opacity * 100) === Math.round(o * 100))) },
      pick('sounds', t('menu.sounds'), settings.sounds), pick('login', t('cursor.login'), !!settings.login), line, { id: 'version', text: 'Cat Cursor ' + (data.version || ''), off: true }, { id: 'quit', text: t('menu.quit') },
    ];
  }
  let shownMenu = '';
  function showMenu() { // only when a line of it differs: a slider in the studio changes the settings many times a second
    const items = menu(), key = JSON.stringify(items);
    if (key === shownMenu) return; shownMenu = key;
    if (tauri) return invoke('set_menu', { items }).catch((e) => console.error(e));
  }
  let action = '';
  /** Rust notes it down in Windows; the settings only remember it, so that it outlives a new installation. */
  async function login(on) { if (!invoke) return; try { const is = await invoke('login', { on }); if (is !== settings.login) change({ login: is }); } catch (e) { console.error(e); } }
  function choose(id) {
    const at = id.indexOf(':'), what = at < 0 ? id : id.slice(0, at), value = at < 0 ? '' : id.slice(at + 1);
    if (['shown', 'sounds', 'through', 'yarn'].includes(what)) change({ [what]: !settings[what] });
    else if (what === 'call') { action = 'meow'; play('meow'); }
    else if (['size', 'density', 'opacity'].includes(what)) change({ [what]: Number(value) });
    else if (what === 'power' || what === 'manner') change({ [what]: value });
    else if (what === 'floor') change({ shelf: value === 'bar' });
    else if (what === 'thing') CatShared.place(value, !settings.furniture.includes(value));
    else if (what === 'invite') CatShared.invite(value, !CatShared.friends().includes(value));
    else if (what === 'login') login(!settings.login);
    else if (what === 'animal') { change({ animal: value }); action = 'meow'; play('meow'); }
  }

  // ---------------------------------------------------------------- the chase: only the animal is held back, never the pointer
  let at = null; const grip = CatGrip();
  function follow(x, y, dt, held) {
    const far = at ? Math.hypot(x - at[0], y - at[1]) : 0, step = Math.max(300, settings.speed) * dt;
    if (!at || held || settings.speed >= INSTANT || far <= step) return (at = [x, y]);
    return (at = [at[0] + (x - at[0]) * step / far, at[1] + (y - at[1]) * step / far]);
  }

  // ---------------------------------------------------------------- real pointers of Windows, made anew when their settings change
  let pointers = '', making = 0;
  function dressPointer(density) {
    const free = roaming() && !(settings.pointer !== 'none' && settings.pack), on = settings.shown && settings.replace && !free; // as on the Mac: an animal of its own mind leaves the usual arrow unless there is a set
    const key = on ? JSON.stringify([density, settings.pointer, settings.pack, settings.packColor, settings.packScale, settings.pointerColor, settings.pointerBorder, settings.pointerSize, settings.pointerOpacity]) : ''; if (key === pointers) return; pointers = key;
    clearTimeout(making); if (!invoke) return;
    making = setTimeout(async () => { try { const files = on ? await CatPointers.forWindows(settings, density) : null; if (pointers === key) await invoke('set_pointers', { files }); } catch (e) { console.error(e); } }, on ? 250 : 0);
  }

  // ---------------------------------------------------------------- every frame
  const trail = CatTrails.create(), below = CatEffects.player($('below')), above = CatEffects.player($('above'));
  let last = 0, before = 0, state = '', visible = false, inked = null, ours = false, starting = false, volume = null, still = 0, spot = [0, 0], fade = 1, typing = false;
  const wipe = () => { if (inked) pen.clearRect(inked[0], inked[1], inked[2], inked[3]); inked = null; };
  function fit() {
    const k = window.devicePixelRatio || 1, w = Math.round(innerWidth * k), h = Math.round(innerHeight * k);
    if (trailCanvas.width === w && trailCanvas.height === h) return;
    trailCanvas.width = w; trailCanvas.height = h; trailCanvas.style.width = innerWidth + 'px'; trailCanvas.style.height = innerHeight + 'px';
    pen.setTransform(k, 0, 0, k, 0, 0); inked = null;
  }
  function hideCat() { if (!visible) return; visible = false; catCanvas.style.visibility = 'hidden'; wipe(); trail.clear(); grip.drop(); at = null; typing = false; fade = 1; }
  function ink(x, y, dt, scale, hit) { wipe(); if (look.power !== 'none' && trail.step(x, y, dt, trailOptions(look, scale), hit)) { trail.paint(pen); const b = trail.box; inked = [b[0] - 24, b[1] - 24, b[2] - b[0] + 48, b[3] - b[1] + 48]; } }

  /* s: x, y the pointer and left, right the edges of its monitor, in physical pixels from the corner of the window;
     buttons 1 left, 2 right, 4 middle; taken those that have gone down on something of ours since the last call; ctrl; wheel [x, y] since the last call;
     own: the pointer is over the studio or the menu; monitors [l, t, r, b, and the same without the taskbar], the first one the main one;
     starting: Windows shows that an app is opening; volume counts its changes; typed: a key was pressed; toggled: the shortcut was. */
  function draw(s) {
    const now = performance.now() / 1000, dt = Math.min(0.05, Math.max(0.001, now - last)), k = window.devicePixelRatio || 1; last = now;
    if (s.toggled) change({ shown: !settings.shown }); dressPointer(k); below.step(now); above.step(now);
    const louder = volume !== null && s.volume !== volume, opening = s.starting && !starting, x = s.x / k, y = s.y / k, pressed = s.buttons & ~before & 7; volume = s.volume; starting = s.starting; before = s.buttons;
    if (!settings.shown) { hideCat(); CatScene.hide(); trail.clear(); wipe(); ours = false; return; }
    fit(); const free = roaming(), hit = !pressed ? 0 : pressed & 4 ? 3 : pressed & 2 || s.ctrl ? 2 : 1;
    if (settings.reactVolume && louder) { action = 'meow'; play('meow'); } if (settings.reactLaunch && opening && !free && !grip.held) action = 'loading';
    if (pressed && !s.own) { const effect = CatShared.data.clicks.find((c) => c.id === settings.click); if (effect) (effect.ground ? below : above).click(effect, x, y, CatShared.clickHex(), settings.clickSize, settings.clickOpacity, now); }
    const w = { p: { x, y }, down: (s.buttons & 1) !== 0, pressed: s.taken || 0, own: s.own, hit: free && settings.manner === 'near' && !s.own ? hit : 0, action: free ? action : '', now, dt, monitors: s.monitors.map((m) => { const [l, t, r, b, wl, wt, wr, wb] = m.map((v) => v / k); return { all: { l, t, r, b }, work: { l: wl, t: wt, r: wr, b: wb } }; }) };
    ours = CatScene.step(w, free);
    if (free) {
      if (visible) hideCat(); action = ''; dirty = true; trailCanvas.style.opacity = settings.opacity; const p = CatScene.lead(w.p); if (p) ink(p.x, p.y, dt, CatScene.scaleOf(), null); else { wipe(); trail.clear(); } return;
    }
    if (s.own) return hideCat();
    // it steps aside while words are written, until the mouse is moved
    if (Math.hypot(x - spot[0], y - spot[1]) > 1.5) { still = 0; typing = false; } else still += dt; spot = [x, y]; if (s.typed && settings.typing && still > 0.25 && !(s.buttons & 7)) typing = true;
    const faint = fade; fade += ((typing ? 0 : 1) - fade) * 0.18; if (Math.abs(fade - (typing ? 0 : 1)) < 0.01) fade = typing ? 0 : 1;
    const scale = CatScene.scaleOf(), held = grip.hold(x, y, w.down && !ours, now) && settings.gap <= NEAR, [cx, cy] = follow(x, y, dt, held); if (hit) play(hit === 2 ? 'tapRight' : 'tapLeft');
    if (dirty) { dirty = false; setStyle(look); setConfig({ allowNaps: settings.naps, idleToy: settings.toy }); } if (faint !== fade || catCanvas.style.opacity !== String(settings.opacity * fade)) catCanvas.style.opacity = trailCanvas.style.opacity = settings.opacity * fade;
    const edge = s.right / k - cx < 100 * scale ? 1 : cx - s.left / k < 100 * scale ? -1 : 0;
    const next = paint(cx + 100000, cy + 100000, hit, !visible, false, scale, settings.gap, held, s.wheel[0], s.wheel[1], action, edge); action = '';
    catCanvas.style.transform = 'translate(' + (cx - 240 - room) + 'px,' + (cy - 240 - room) + 'px)';
    if (!visible) { visible = true; catCanvas.style.visibility = 'visible'; }
    ink(cx + (globalThis._catTrailX || 0), cy + (globalThis._catTrailY || 0), dt, scale, hit ? [cx + (globalThis._catPawX || 0), cy + (globalThis._catPawY || 0)] : null);
    if (next !== state) { const cry = { purr360: 'purr', spinFall: 'fall', roll: 'roll' }[next]; if (cry) play(cry); state = next; } else if (state === 'roll') play('roll');
  }

  // ---------------------------------------------------------------- where the pointer comes from
  const mouse = { x: 300, y: 300, buttons: 0, taken: 0, ctrl: false, wheel: [0, 0], own: false, starting: false, volume: 0, typed: false, toggled: false };
  const pointer = invoke ? () => invoke('sample', { grab: ours }) : async () => {
    const k = devicePixelRatio, w = innerWidth * k, h = innerHeight * k, s = { ...mouse, x: mouse.x * k, y: mouse.y * k, left: 0, right: w, monitors: [[0, 0, w, h, 0, 0, w, h - 48 * k]] }; mouse.wheel = [0, 0]; mouse.taken = 0; mouse.typed = false; return s;
  };
  if (!tauri) {
    const note = (e) => { mouse.x = e.clientX; mouse.y = e.clientY; if (ours) mouse.taken |= e.buttons & ~mouse.buttons; mouse.buttons = e.buttons; mouse.ctrl = e.ctrlKey; };
    for (const n of ['pointermove', 'pointerdown', 'pointerup']) addEventListener(n, note); addEventListener('keydown', () => { mouse.typed = true; });
    addEventListener('wheel', (e) => { mouse.wheel[0] -= e.deltaX; mouse.wheel[1] -= e.deltaY; }); addEventListener('contextmenu', (e) => e.preventDefault());
  }
  let failures = 0;
  async function loop() {
    try { draw(await pointer()); failures = 0; } catch (e) { if (!failures++) console.error(e); hideCat(); CatScene.hide(); ours = false; }
    // hidden, or in trouble: look again now and then instead of sixty times a second
    if (settings.shown && failures < 30) requestAnimationFrame(loop); else setTimeout(loop, 250);
  }
  (async () => {
    await CatShared.open(() => { dress(); showMenu(); }); await CatPointers.open().catch((e) => console.error(e));
    dress(); if (tauri) await tauri.event.listen('menu', (e) => choose(e.payload)); await login(CatShared.isNew ? true : settings.login ?? null); // somebody new gets it switched on, once
    if (CatShared.isNew) change({}); await showMenu(); globalThis.catCursor = { choose, menu, settings }; loop();
  })();
})();
