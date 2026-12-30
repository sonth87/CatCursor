/* The studio: the counterpart of the Mac's settings window. Every control writes to the settings (shared.js) and
 * the animal's page hears of it at once. The stage and all little pictures are drawn in the frame, by the same code. */
(async function () {
  'use strict';
  const S = CatShared, { settings, text, say, play } = S, $ = (i) => document.getElementById(i);
  const TABS = ['coat', 'face', 'shape', 'extras', 'sticker', 'cursor'];
  const COLOURS = ['050505', 'FAF8F5', '8A5A3C', 'EE8E35', 'F3CB57', 'D8392F', 'F2A0B5', '8E4FD0', '3E86D0'];
  const VOICE = { pawLeft: 'tapLeft', pawBoth: 'tapLeft', pawRight: 'tapRight', meow: 'meow', purr360: 'purr', roll: 'roll', spinFall: 'fall' };
  const frame = $('frame'), stage = frame.contentWindow;
  if (!stage.startStageLoop) await new Promise((r) => frame.addEventListener('load', r, { once: true }));
  await S.open(() => update());
  const { data } = S;

  function h(tag, props = {}, ...inside) {
    const { on = {}, ...rest } = props, e = Object.assign(document.createElement(tag), rest);
    for (const [name, f] of Object.entries(on)) e.addEventListener(name, f);
    e.append(...inside.flat().filter((x) => x != null && x !== false)); return e;
  }
  const mark = (e, on) => { e.classList.toggle('on', on); e.setAttribute('aria-pressed', on); };
  const kinds = () => [S.animal().style.species, S.animal().family], word = (key) => text(key, ...kinds()), car = () => S.animal().family === 'vehicle'; // vehicles have lamps for eyes and no toys

  // ---------------------------------------------------------------- pictures, a few at a time; only the newest wish of each image counts
  const drawn = new Map(), wishes = new Map(); let drawing = false;
  function picture(img, kind, style, name = '') {
    const { id, name: _, from, word: __, ...seen } = style, key = kind + name + JSON.stringify(seen);
    if (img.dataset.key === key) return; img.dataset.key = key;
    if (drawn.has(key)) { wishes.delete(img); img.src = drawn.get(key); return; }
    wishes.set(img, { key, draw: () => (kind === 'body' ? stage.renderThumbnail(style, 76) : kind === 'head' ? stage.renderStatusHeadIcon(style, 44) : kind === 'power' ? stage.renderPower(style, 60, name) : stage.renderToy(style, 60, name)) });
    if (!drawing) { drawing = true; setTimeout(draw); }
  }
  function draw() {
    const until = performance.now() + 8;
    for (const [img, { key, draw: make }] of wishes) {
      wishes.delete(img);
      if (!img.isConnected) { delete img.dataset.key; continue; }
      if (!drawn.has(key)) { if (drawn.size > 400) drawn.clear(); drawn.set(key, make()); }
      img.src = drawn.get(key);
      if (performance.now() > until) break;
    }
    if (wishes.size) setTimeout(draw, 8); else drawing = false;
  }

  // ---------------------------------------------------------------- colours and chance
  const between = (a, b) => a + Math.random() * (b - a), one = (list) => list[Math.floor(Math.random() * list.length)];
  const luma = (hex) => { const n = parseInt(hex, 16) || 0; return (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; };
  const colour = (hue, s, v) => [5, 3, 1].map((n) => { const k = (n + hue * 6) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0'); }).join('').toUpperCase();
  const seed = (old) => { let n; do n = 1 + Math.floor(Math.random() * 999999); while (n === old); return n; };
  /** Markings need a second colour that can be told from the first. */
  function contrast(s) {
    const same = s.fur.toUpperCase() === s.fur2.toUpperCase(), near = s.pattern === 'random' && Math.abs(luma(s.fur) - luma(s.fur2)) < 0.16;
    return same || near ? { ...s, fur2: luma(s.fur) < 0.4 ? 'FAF8F5' : '4A382F' } : s;
  }
  const patterned = (pattern) => { const s = S.style(), next = { ...s, pattern, patternSeed: pattern === 'random' ? seed(s.patternSeed) : s.patternSeed }; return pattern === 'solid' ? next : contrast(next); };
  function surprise() {
    const a = S.animal(), hue = Math.random(), dark = Math.random() < 0.5, eye = car() ? 'FFE9A8' : colour(hue + 0.48, 0.65, 0.95), kind = a.style.species;
    S.add(contrast({
      ...S.dressed(a), from: a.id, name: one(text('surprise.names').split(/[,，、]/).map((n) => n.trim()).filter(Boolean)),
      pattern: one([...a.patterns, 'random', 'random']), patternSeed: seed(), earStyle: kind === 'poodle' || kind === 'dachshund' ? 'floppy' : one([...a.earStyles, 'upright', 'upright']),
      fur: colour(hue, between(0.15, 0.68), dark ? between(0.1, 0.34) : between(0.76, 0.98)), fur2: colour(hue + between(0, 0.12), between(0.22, 0.72), dark ? between(0.65, 0.96) : between(0.25, 0.55)),
      inner: colour(0.97, 0.32, 0.92), eye, eyeRight: car() || Math.random() < 0.5 ? eye : colour(hue + 0.18, 0.7, 0.95), pupil: '121214', eyeSize: between(0.88, 1.22), pupilSize: between(0.58, 0.84),
      nose: Math.random() < 0.5, chub: between(0.88, 1.22), head: between(0.92, 1.15), ears: between(0.85, 1.25), tail: between(0.75, 1.22), fluff: between(0.9, 1.75),
      accessory: Math.random() < 0.5 ? 'none' : one(a.accessories), accessoryColor: colour(hue + 0.33, 0.76, 0.88), accent: eye,
      ...(car() && { fur: colour(hue, between(0.45, 0.85), between(0.72, 0.96)), fur2: Math.random() < 0.5 ? 'F6F2EA' : '34323A', inner: colour(hue + 0.5, 0.5, 0.8), pupil: '7FB4CC' }), // clear glass, warm lamps, bright paint
    }));
  }

  // ---------------------------------------------------------------- the stage
  let act = 'idle', heading = -0.78, bones = false;
  const perform = (next) => { act = next; stage.stageConfigure({ act, restart: true }); for (const b of $('moves').children) mark(b, b.dataset.act === act); };
  const showRun = () => { if (act !== 'run') perform('run'); };
  let turning = null; const floor = stage.document;
  floor.addEventListener('pointerdown', (e) => { turning = e.clientX; floor.documentElement.setPointerCapture(e.pointerId); });
  floor.addEventListener('pointermove', (e) => { if (turning === null) return; heading += (e.clientX - turning) * 0.012; turning = e.clientX; stage.stageConfigure({ heading }); });
  for (const n of ['pointerup', 'pointercancel']) floor.addEventListener(n, () => { turning = null; });
  const bonesButton = h('button', { className: 'pill', textContent: text('stage.bones'), on: { click: () => { bones = !bones; mark(bonesButton, bones); stage.stageConfigure({ bones }); } } });
  mark(bonesButton, false);
  $('stagebar').append(text('stage.turn'), bonesButton);

  // ---------------------------------------------------------------- controls: each knows how to show the present value again
  let fresh = [];
  const live = (f) => { fresh.push(f); f(); };
  const global = (key) => [() => settings[key], (v) => S.change({ [key]: v })], part = (key) => [() => S.style()[key], (v) => S.edit({ [key]: v })];
  const percent = (v) => Math.round(v * 100) + '%';
  function slider(label, [get, set], min, max, show = percent, done, step = (max - min) / 200) {
    const out = h('output'), bar = h('input', { type: 'range', min, max, step, ariaLabel: label, on: { input: () => { set(Number(bar.value)); if (done && done.live) done.live(); }, change: () => done && done.end && done.end() } });
    live(() => { const v = get(); if (Number(bar.value) !== v) bar.value = v; out.textContent = show(v); });
    return h('div', {}, h('div', { className: 'label' }, h('span', { textContent: label }), out), bar);
  }
  function swatch(label, [get, set], natural) {
    const any = h('input', { type: 'color', title: text('edit.anyColour'), ariaLabel: label, on: { input: () => set(any.value.slice(1).toUpperCase()) } });
    const dots = COLOURS.map((c) => { const b = h('button', { title: '#' + c, ariaLabel: label + ' #' + c, on: { click: () => set(c) } }); b.style.background = '#' + c; return b; });
    const none = natural && h('button', { className: 'pill', textContent: natural, on: { click: () => set('') } });
    live(() => { const v = get().toUpperCase(); any.value = '#' + (v || 'FF8F1F').toLowerCase(); dots.forEach((b, i) => mark(b, COLOURS[i] === v)); if (none) mark(none, !v); });
    return h('div', {}, h('div', { className: 'label' }, h('span', { textContent: label }), none), h('div', { className: 'swatches' }, any, dots));
  }
  function toggle(label, [get, set]) {
    const box = h('input', { type: 'checkbox', on: { change: () => set(box.checked) } });
    live(() => { box.checked = get(); }); return h('label', { className: 'toggle' }, h('span', { textContent: label }), box);
  }
  function tile(title, active, click, paint, sign) {
    const img = sign ? h('span', { className: 'sign', textContent: sign }) : h('img', { alt: '' }), b = h('button', { className: 'tile', title, on: { click } }, img, h('span', { textContent: title }));
    live(() => { mark(b, active()); if (!sign) paint(img); }); return b;
  }
  const grid = (label, tiles, four) => h('div', {}, h('div', { className: 'label', textContent: label }), h('div', { className: 'grid' + (four ? ' four' : '') }, tiles));
  function field(label, value, set, max, placeholder = '') {
    const box = h('input', { type: 'text', maxLength: max, placeholder, ariaLabel: label, on: { input: () => set(box.value) } });
    live(() => { if (document.activeElement !== box) box.value = value(); }); return box;
  }

  // ---------------------------------------------------------------- the tabs
  const sameCoat = (p) => { const s = S.style(); return s.pattern === 'random' && s.patternSeed === p.seed && s.fur === p.fur && s.fur2 === p.fur2; };
  function keepCoat() {
    const s = S.style(), title = (n) => text('pattern.savedName').replace('{n}', n); if (settings.patterns.some(sameCoat)) return;
    let n = settings.patterns.length + 1; while (settings.patterns.some((p) => p.name === title(n))) n++;
    S.change({ patterns: [...settings.patterns, { name: title(n), seed: s.patternSeed, fur: s.fur, fur2: s.fur2, inner: s.inner }] });
  }
  const PANELS = {
    coat() {
      const s = S.style(), a = S.animal(), note = h('p', { className: 'note', textContent: text('edit.copyNote') });
      live(() => { note.hidden = !!S.own(); });
      const save = h('button', { on: { click: keepCoat } });
      live(() => { const kept = settings.patterns.some(sameCoat); save.className = 'pill' + (kept ? '' : ' on'); save.disabled = kept; save.textContent = text(kept ? 'pattern.isSaved' : 'pattern.save'); });
      return [
        h('div', {}, h('div', { className: 'label', textContent: text('edit.name') }), field(text('edit.name'), () => S.style().name, (name) => S.edit({ name }), 40), note),
        h('div', {}, grid(word('edit.pattern'), a.patterns.map((p) => tile(word('pattern.' + p), () => S.style().pattern === p, () => S.edit(patterned(p)), (img) => picture(img, 'body', contrast({ ...S.style(), pattern: p }))))),
          s.pattern === 'random' && h('div', { className: 'row' }, h('button', { className: 'pill', textContent: text('pattern.reroll'), on: { click: () => S.edit(patterned('random')) } }), save),
          s.pattern === 'random' && h('p', { className: 'note', textContent: text('pattern.randomNote') })),
        settings.patterns.length > 0 && grid(text('pattern.savedTitle'), settings.patterns.map((p) => {
          const coat = { pattern: 'random', patternSeed: p.seed, fur: p.fur, fur2: p.fur2, inner: p.inner };
          return h('div', { className: 'kept' }, tile(p.name, () => sameCoat(p), () => S.edit(coat), (img) => picture(img, 'body', { ...S.style(), ...coat })),
            h('button', { className: 'forget', textContent: '✕', title: text('pattern.forget'), on: { click: () => S.change({ patterns: settings.patterns.filter((q) => q.name !== p.name) }) } }));
        })),
        swatch(word('edit.mainColour'), part('fur')),
        (s.pattern !== 'solid' || !['cat', 'dog'].includes(a.family)) && swatch(word('edit.secondColour'), part('fur2')),
        s.species !== 'crab' && swatch(word('edit.insideEars'), part('inner')),
      ];
    },
    face: () => [
      slider(word('edit.eyeSize'), part('eyeSize'), 0.6, 1.4), !car() && slider(word('edit.pupilSize'), part('pupilSize'), 0.3, 0.95),
      swatch(word('edit.eyeLeft'), part('eye')), !car() && swatch(word('edit.eyeRight'), part('eyeRight')), swatch(word('edit.pupils'), part('pupil')),
      S.style().species === 'cat' && toggle(text('edit.nose'), part('nose')),
    ],
    shape() {
      const a = S.animal(), kind = S.style().species, crab = kind === 'crab';
      return [
        a.earStyles.length > 0 && grid(text('edit.earStyle'), a.earStyles.map((e) => tile(text('ears.' + e), () => S.style().earStyle === e, () => S.edit({ earStyle: e }), (img) => picture(img, 'body', { ...S.style(), earStyle: e })))),
        slider(word('edit.body'), part('chub'), 0.8, 1.35),
        slider(word(crab ? 'edit.crabEyes' : 'edit.head'), part('head'), 0.8, 1.25),
        kind !== 'snake' && slider(word(crab ? 'edit.crabStalks' : 'edit.ears'), part('ears'), 0.55, 1.45),
        (crab || a.hasTail) && slider(word(crab ? 'edit.crabClaws' : 'edit.tail'), part('tail'), 0.4, 1.35),
        !crab && a.hasFluff && slider(word('edit.fluff'), part('fluff'), 0.7, 2.4),
      ];
    },
    extras: () => [
      grid(word('edit.wearing'), S.animal().accessories.map((x) => tile(text('wear.' + x), () => S.style().accessory === x, () => S.edit({ accessory: x }), (img) => picture(img, 'body', { ...S.style(), accessory: x })))),
      !data.uncoloured.includes(S.style().accessory) && swatch(text('edit.itsColour'), part('accessoryColor')),
      grid(text('edit.power'), data.powers.map((p) => tile(p.name[S.lang], () => settings.power === p.id, () => { S.change({ power: p.id }); if (p.id !== 'none') showRun(); },
        (img) => picture(img, 'power', { powerColor: settings.powerColor }, p.id), p.id === 'none' && '∅')), true),
      ...(settings.power === 'none' ? [] : [
        swatch(text('edit.powerColour'), global('powerColor'), text('edit.powerNatural')),
        slider(text('edit.powerOpacity'), global('powerOpacity'), 0.1, 1, percent, { live: showRun }), slider(text('edit.powerDensity'), global('density'), 0.25, 2, percent, { live: showRun }, 0.05),
        slider(text('edit.powerLength'), global('powerLength'), 0.4, 2, percent, { live: showRun }), slider(text('edit.powerScale'), global('powerScale'), 0.5, 1.8, percent, { live: showRun }),
      ]),
    ],
    sticker() {
      const talk = () => { perform('meow'); play('meow'); };
      const words = field(text('edit.says'), () => S.style().word, (v) => S.edit({ word: v }), 12, S.animal().word[S.lang]);
      words.addEventListener('keydown', (e) => { if (e.key === 'Enter') talk(); });
      return [
        slider(text('edit.edgeWidth'), part('outlineWidth'), 0, 2), swatch(text('edit.edgeColour'), part('outline')),
        h('div', {}, h('div', { className: 'label', textContent: text('edit.says') }), words, h('div', { className: 'row' }, h('button', { className: 'pill', textContent: word('move.meow'), on: { click: talk } }))),
        swatch(text('edit.hearts'), part('accent')),
      ];
    },
    cursor: () => [
      slider(text('cursor.size'), global('size'), 20, 150, (v) => Math.round(v) + '%', null, 1), slider(text('cursor.opacity'), global('opacity'), 0.3, 1, percent, null, 0.01),
      slider(text('cursor.gap'), global('gap'), 0, 100, (v) => Math.round(v) + ' px', null, 1),
      h('div', {}, slider(text('cursor.speed'), global('speed'), 300, S.INSTANT, (v) => (v >= S.INSTANT ? say('Instant', 'Tức thì', '即时') : Math.round(v) + ' px/s'), null, 10), h('p', { className: 'note', textContent: text('cursor.speedHelp') })),
      !car() && h('div', {}, grid(word('toy.title'), data.toys.map((x) => tile(word('toy.' + x), () => settings.toy === x, () => { S.change({ toy: x }); if (x !== 'none') perform('play'); },
        (img) => picture(img, 'toy', { species: S.style().species, accent: S.style().accent }, x), { none: '∅', any: '?' }[x]))), h('p', { className: 'note', textContent: word('toy.note') })),
      toggle(text('cursor.naps'), global('naps')),
      toggle(text('cursor.sounds'), [() => settings.sounds, (v) => { S.change({ sounds: v }); play('meow'); }]),
      slider(text('cursor.volume'), global('volume'), 0.05, 1, percent, { end: () => play('meow') }, 0.05),
    ],
  };
  const parts = (...keys) => { const from = S.dressed(S.animal()); return Object.fromEntries(keys.map((k) => [k, from[k]])); };
  const RESET = {
    coat: () => S.edit(parts('pattern', 'patternSeed', 'fur', 'fur2', 'inner')), face: () => S.edit(parts('eye', 'eyeRight', 'pupil', 'eyeSize', 'pupilSize', 'nose')),
    shape: () => S.edit(parts('chub', 'head', 'ears', 'earStyle', 'tail', 'fluff')), extras: () => { S.edit(parts('accessory', 'accessoryColor')); S.change(S.POWER); },
    sticker: () => S.edit(parts('outline', 'outlineWidth', 'word', 'accent')), cursor: () => S.change(S.CURSOR),
  };

  // ---------------------------------------------------------------- the fixed parts of the window
  let tab = 'coat';
  const tabs = TABS.map((k) => h('button', { className: 'pill', on: { click: () => { tab = k; $('panel').scrollTop = 0; update(); } } })); $('tabs').append(...tabs);
  $('reset').textContent = '↺ ' + text('action.default'); $('reset').addEventListener('click', () => RESET[tab]());
  $('shown').addEventListener('change', () => S.change({ shown: $('shown').checked }));
  const removal = h('button', { className: 'pill', textContent: text('gallery.delete'), on: { click: () => { $('question').textContent = text('delete.ask').replace('{name}', () => S.style().name); $('ask').showModal(); } } });
  $('warning').textContent = text('delete.warning'); $('yes').textContent = text('gallery.delete'); $('no').textContent = say('Cancel', 'Hủy', '取消');
  $('no').addEventListener('click', () => $('ask').close()); $('yes').addEventListener('click', () => { $('ask').close(); if (S.own()) S.remove(settings.animal); });
  $('galleryhead').append(h('b', { textContent: text('gallery.title') }), h('button', { className: 'pill', textContent: text('gallery.surprise'), on: { click: surprise } }),
    h('button', { className: 'pill', textContent: text('gallery.copy'), on: { click: () => S.add({ ...S.style(), from: S.animal().id, name: S.own() ? S.style().name : text('edit.copyName').replace('{name}', S.style().name) }) } }), removal);
  for (const id of ['signs', 'gallery']) $(id).addEventListener('wheel', (e) => { if (!e.deltaX && !e.shiftKey) { $(id).scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });

  // ---------------------------------------------------------------- after every change: rebuild what has other controls now, refresh the rest
  let builtPanel = '', builtMoves = '', builtGallery = '', chosen = '', cards = new Map();
  function gallery() {
    const all = [...settings.styles.slice().reverse(), ...data.animals.map((a) => ({ ...S.dressed(a), id: a.id, family: a.family }))], key = all.map((s) => s.id).join();
    if (key !== builtGallery) {
      builtGallery = key;
      cards = new Map(all.map((s) => [s.id, h('button', { className: 'tile', on: { click: () => S.change({ animal: s.id }) } }, h('img', { alt: '' }), h('span'))]));
      $('gallery').replaceChildren(...cards.values());
      const bring = (i) => cards.get(i).scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' }), mine = settings.styles.at(-1);
      $('signs').replaceChildren(...[mine && { id: '', name: text('sign.mine'), first: mine.id }, ...data.families.map((f) => ({ id: f.id, name: f.name[S.lang], first: data.animals.find((a) => a.family === f.id).id }))].filter(Boolean)
        .map((f) => { const b = h('button', { className: 'pill', textContent: f.name, on: { click: () => bring(f.first) } }); b.dataset.sign = f.id; return b; }));
    }
    for (const s of all) { const card = cards.get(s.id), { family, ...style } = s; card.title = card.lastChild.textContent = s.name || '…'; mark(card, s.id === settings.animal); picture(card.firstChild, 'body', style); }
    for (const b of $('signs').children) mark(b, b.dataset.sign === (S.own() ? '' : S.animal().family));
    if (chosen !== settings.animal) { const first = !chosen; chosen = settings.animal; cards.get(chosen)?.scrollIntoView({ behavior: first ? 'instant' : 'smooth', inline: 'center', block: 'nearest' }); }
  }
  function update() {
    const s = S.style(), a = S.animal();
    stage.stageConfigure({ style: S.look(), toy: settings.toy });
    $('shown').checked = settings.shown; $('onoff').textContent = text(settings.shown ? 'state.on' : 'state.off');
    picture($('face'), 'head', s); removal.hidden = !S.own();
    tabs.forEach((b, i) => { b.textContent = word('tab.' + TABS[i]); mark(b, TABS[i] === tab); }); $('title').textContent = word('tab.' + tab);
    const moves = a.style.species;
    if (moves !== builtMoves) { builtMoves = moves; $('moves').replaceChildren(...a.moves.map((m) => { const b = h('button', { className: 'pill', textContent: word('move.' + m), on: { click: () => { perform(m); if (VOICE[m]) play(VOICE[m]); } } }); b.dataset.act = m; mark(b, m === act); return b; })); }
    const panel = [tab, s.species, s.pattern === 'solid', s.pattern === 'random', data.uncoloured.includes(s.accessory), settings.power === 'none', settings.patterns.map((p) => p.name).join()].join('|');
    if (panel !== builtPanel) { builtPanel = panel; fresh = []; const at = $('panel').scrollTop; $('panel').replaceChildren(...PANELS[tab]().filter(Boolean)); $('panel').scrollTop = at; }
    for (const f of fresh) f(); // once more after building: pictures are only drawn for images that are in the page
    gallery();
  }
  stage.stageConfigure({ act, heading }); update(); stage.startStageLoop();
  globalThis.catStudio = { S, perform };
})();
