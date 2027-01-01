/* The window where everything is set: Studio.swift, StudioAnimal.swift and StudioPointer.swift of the Mac app. One page for the animal, one for
 * the pointer, and what concerns the whole app behind the gear. Every control writes to the settings (shared.js) and the desktop hears of it at once. */
(async function () {
  'use strict';
  const S = CatShared, { settings, text, tr, play } = S, $ = (i) => document.getElementById(i), frame = $('frame'), film = $('film');
  const VOICE = { pawLeft: 'tapLeft', pawBoth: 'tapLeft', pawRight: 'tapRight', meow: 'meow', purr360: 'purr', roll: 'roll', spinFall: 'fall' };
  let update = () => {}; await S.open(() => update()); await CatPointers.open();
  for (const f of [frame, film]) if (!f.contentWindow.renderThumbnail) await new Promise((r) => f.addEventListener('load', r, { once: true }));
  const stage = frame.contentWindow, C = CatControls(stage), { h, mark, fill, word, car, live, part, sign, icon, picture, info, label, slider, swatch, toggle, tile, tiles, global } = C, { data } = S;
  const field = (key) => [() => S.style()[key], (v) => S.edit({ [key]: v })];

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

  // ---------------------------------------------------------------- finding: StudioSearch.swift
  const tidy = (s) => s.normalize('NFC').toLowerCase().split(/[^\p{L}\p{N}\p{M}]+/u).filter(Boolean).join(' '), bare = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
  /** Those whose words match. Accents count when they are typed and somebody has them: "tý" is the rat, "tỵ" the snake, "ty" both. */
  function filter(items, query, words) {
    const q = tidy(query); if (!q) return items; const known = items.map((i) => [i, ' ' + tidy(words(i))]), of = (l) => l.map(([i]) => i);
    const start = /[\u3400-\u9fff]/.test(q) ? q : ' ' + q, exact = known.filter(([, w]) => w.includes(start)); if (bare(q) !== q && exact.length) return of(exact);
    const loose = known.filter(([, w]) => bare(w).includes(bare(start))); return of(loose.length ? loose : known.filter(([, w]) => bare(w).includes(bare(q))));
  }

  // ---------------------------------------------------------------- what both pages are made of
  let page = 'animal', open = { animal: false, pointer: false }, tab = { animal: 'coat', pointer: 'pointer' };
  const slide = (which, there = !open[which]) => { open[which] = there; update(); };
  const customize = (which) => { const b = h('button', { className: 'round', title: text('desk.customize'), ariaLabel: text('desk.customize'), on: { click: () => slide(which) } }, h('img', { src: 'data/icons/fan.png', alt: '', width: 17, height: 17 })); live(() => mark(b, open[which])); return b; };
  /** All there is to choose from: sections of { title, ids }, with the field to search in floating over it. */
  function choices(which, prompt, sections, make, chosen) {
    const grid = h('div', { className: 'choices' }), nothing = h('p', { className: 'nothing', textContent: text('gallery.nothing') }), box = h('input', { type: 'text', placeholder: prompt, ariaLabel: prompt, spellcheck: false, on: { input: () => update() } });
    const clear = h('button', { className: 'clear', title: text('search.clear'), ariaLabel: text('search.clear'), on: { click: () => { box.value = ''; box.focus(); update(); } } }, sign('close', 12, 3)), find = h('label', { className: 'floating find' }, sign('search', 16), box, clear), list = h('div', { className: 'list' }, grid);
    const back = h('button', { className: 'floating back', on: { click: () => slide(which, false) } }, icon(which === 'animal' ? 'animals' : 'pointer', 19), text(which === 'animal' ? 'desk.animals' : 'desk.pointers')), made = new Map(); let shown = null, seen = '';
    const reveal = (smooth) => { const e = made.get(chosen()); if (e && e.isConnected) list.scrollTo({ top: e.offsetTop - list.clientHeight / 2 + e.offsetHeight / 2, behavior: smooth && !C.still ? 'smooth' : 'instant' }); };
    live(() => {
      const all = sections(box.value), key = JSON.stringify(all); clear.hidden = !box.value; nothing.hidden = all.some((s) => s.ids.length); find.classList.toggle('needed', !!box.value);
      if (key !== shown) { shown = key; const keep = new Set(all.flatMap((s) => s.ids)); for (const id of made.keys()) if (!keep.has(id) && !box.value) made.delete(id); grid.replaceChildren(...all.filter((s) => s.ids.length).flatMap((s) => [s.title && h('h3', { textContent: s.title }), ...s.ids.map((id) => { if (!made.has(id)) made.set(id, make(id)); return made.get(id); })].filter(Boolean))); }
      for (const [id, e] of made) mark(e.firstChild, id === chosen()); const at = [chosen(), open[which], page].join(); if (at !== seen) { const first = !seen; seen = at; setTimeout(() => reveal(!first), first ? 0 : 450); }
    });
    return h('section', { className: 'side left' }, list, nothing, find, back);
  }
  const choice = (title, choose, inside, extra) => h('div', { className: 'choice' }, h('button', { title, ariaLabel: title, on: { click: choose } }, h('span', { className: 'plate' }, inside), h('span', { className: 'title', textContent: title })), extra);
  /** Settings in parts: an icon for each on the left, and the chosen one beside them. */
  function parted(which, groups, panels, reset, key) {
    const heading = h('h2'), again = h('button', { className: 'pill again', title: text('action.default'), ariaLabel: text('action.default'), on: { click: () => reset[tab[which]]() } }, sign('undo', 14, 2.2), h('span', { textContent: text('action.default') })), panel = h('div', { className: 'panel' });
    const tabs = groups.flat().map(([name, picture2]) => { const b = h('button', { on: { click: () => { tab[which] = name; panel.scrollTop = 0; update(); } } }, icon(picture2, 23), h('span', { className: 'flag' })); b.dataset.part = name; return b; });
    const title = (name) => (name === 'click' ? text('click.title') : word('tab.' + name)); let inside = null, shown = '';
    live(() => {
      heading.textContent = title(tab[which]); for (const b of tabs) { b.ariaLabel = b.lastChild.textContent = title(b.dataset.part); mark(b, b.dataset.part === tab[which]); }
      const now = [tab[which], key()].join('|'); if (now !== shown) { shown = now; const at = panel.scrollTop; inside = part(() => panels[tab[which]]().flat().filter(Boolean)); panel.replaceChildren(...inside.made); panel.scrollTop = at; } inside.refresh();
    });
    const rail = h('nav', {}, groups.map((g, i) => [i > 0 && h('hr'), g.map(([name]) => tabs.find((b) => b.dataset.part === name))])), forth = h('button', { className: 'floating forth', on: { click: () => slide(which, true) } }, h('img', { src: 'data/icons/fan.png', alt: '', width: 19, height: 19 }), text('desk.customize'));
    return h('section', { className: 'side right' }, h('div', { className: 'card' }, rail, h('div', { className: 'inside' }, h('div', { className: 'heading' }, heading, again), panel)), forth);
  }
  function desk(which, left, right) { const d = h('div', { className: 'desk' }, left, right); live(() => { d.classList.toggle('open', open[which]); left.classList.toggle('narrow', open[which]); right.classList.toggle('narrow', !open[which]); }); return d; }

  // ---------------------------------------------------------------- the animal
  let act = 'idle', heading = -0.78, bones = false, turning = null;
  const perform = (next, loud) => { act = next; stage.stageConfigure({ act, restart: true }); if (loud && VOICE[next]) play(VOICE[next]); update(); }, showRun = () => { if (act !== 'run') perform('run'); };
  const floor = stage.document; floor.addEventListener('pointerdown', (e) => { turning = e.clientX; floor.documentElement.setPointerCapture(e.pointerId); });
  floor.addEventListener('pointermove', (e) => { if (turning === null) return; heading += (e.clientX - turning) * 0.012; turning = e.clientX; stage.stageConfigure({ heading }); }); for (const n of ['pointerup', 'pointercancel']) floor.addEventListener(n, () => { turning = null; });
  frame.contentDocument.addEventListener('pointerdown', () => { $('general').hidden = true; });

  function ask() {
    const no = h('button', { className: 'pill', textContent: S.say('Cancel', 'Hủy', '取消'), on: { click: () => $('ask').close() } }), yes = h('button', { className: 'pill on', textContent: text('delete.title'), on: { click: () => { $('ask').close(); if (S.own()) S.remove(settings.animal); } } });
    $('ask').replaceChildren(h('b', { textContent: fill('delete.ask', { name: S.style().name }) }), h('p', { textContent: text('delete.warning') }), h('div', { className: 'row' }, no, yes)); $('ask').showModal();
  }
  const copy = () => { const now = S.style().name, [before, after] = text('edit.copyName').split('{name}'), copied = before + after && now.startsWith(before) && now.endsWith(after || '') && now.length > (before + after).length; S.add({ ...S.style(), from: S.animal().id, name: copied ? now : fill('edit.copyName', { name: now }) }); };
  function animalHero() {
    const title = h('h1'), action = (key, name, run) => h('button', { className: 'action', on: { click: run } }, sign(name, 14, 2.1), h('span', { textContent: text(key) })), gone = action('gallery.delete', 'trash', ask); live(() => { title.textContent = S.style().name || '…'; gone.hidden = !S.own(); });
    const seen = h('button', { className: 'pill', textContent: text('stage.bones'), on: { click: () => { bones = !bones; stage.stageConfigure({ bones }); update(); } } }); live(() => mark(seen, bones)); const names = h('div', { className: 'names' }); let shown = '';
    live(() => {
      const { moves } = S.animal(), key = moves.join() + S.style().species + S.lang; if (key !== shown) { shown = key; names.style.setProperty('--rows', Math.ceil(moves.length / 6)); names.replaceChildren(...moves.map((m) => { const t = word('move.' + m), b = h('button', { title: t, on: { click: () => perform(m, true) } }, h('span', { textContent: t })); b.dataset.act = m; return b; })); }
      for (const b of names.children) mark(b, b.dataset.act === act);
    });
    return h('div', { className: 'hero' }, h('div', { className: 'about' }, h('div', { className: 'titled' }, title, customize('animal')), h('div', { className: 'space' }), action('gallery.surprise', 'dice', surprise), action('gallery.copy', 'copy', copy), gone), h('div', { className: 'stage', id: 'stage', title: text('stage.turn') }, seen), h('div', { className: 'moves', id: 'moves' }, names));
  }
  function animalList() {
    const given = data.animals.map((a) => a.id), known = new Map(data.animals.map((a) => [a.id, a.search])), sections = (q) => {
      const own = settings.styles.slice().reverse(), yours = filter(own, q, (s) => s.name + ' , ' + (data.families.find((f) => f.id === kin(s)) ? data.animals.find((a) => a.family === kin(s)).search.split(' , ').slice(-2)[0] : '')).map((s) => s.id), rest = filter(given, q, (i) => known.get(i) + ' , ' + S.named(i).name);
      return yours.length ? [{ title: text('gallery.yours'), ids: yours }, { title: text('gallery.given'), ids: rest }] : [{ title: '', ids: rest }];
    }, kin = (s) => (data.animals.find((a) => a.id === s.from) || data.animals.find((a) => a.style.species === s.species) || {}).family;
    const make = (id) => { const img = h('img', { alt: '' }), e = choice(S.named(id).name || '…', () => S.change({ animal: id }), img, C.badge(id)); live(() => { const s = S.named(id); if (!s) return; picture(img, 'body', s); e.querySelector('.title').textContent = e.firstChild.title = s.name || '…'; }); return e; };
    return choices('animal', text('gallery.search'), sections, make, () => settings.animal);
  }

  const sameCoat = (p) => { const s = S.style(); return s.pattern === 'random' && s.patternSeed === p.seed && s.fur === p.fur && s.fur2 === p.fur2; };
  function keepCoat() {
    const s = S.style(), title = (n) => fill('pattern.savedName', { n }); if (settings.patterns.some(sameCoat)) return; let n = settings.patterns.length + 1; while (settings.patterns.some((p) => p.name === title(n))) n++;
    S.change({ patterns: [...settings.patterns, { name: title(n), seed: s.patternSeed, fur: s.fur, fur2: s.fur2, inner: s.inner }] });
  }
  function input(title, value, set, limit, placeholder = '') { const box = h('input', { type: 'text', maxLength: limit, placeholder, ariaLabel: title, on: { input: () => set(box.value) } }); live(() => { if (document.activeElement !== box) box.value = value(); }); return box; }
  const pair = (...all) => h('div', { className: 'pair' }, all), dressedAs = (more) => (img) => picture(img, 'body', contrast({ ...S.style(), ...more }));
  const ANIMAL = {
    coat() {
      const s = S.style(), a = S.animal(), keep = h('button', { on: { click: keepCoat } }); live(() => { const kept = settings.patterns.some(sameCoat); keep.className = 'pill' + (kept ? '' : ' on'); keep.disabled = kept; keep.replaceChildren(sign(kept ? 'check' : 'save', 13, 2.3), text(kept ? 'pattern.isSaved' : 'pattern.save')); });
      return [
        h('div', {}, h('div', { className: 'label', textContent: text('edit.name') }), input(text('edit.name'), () => S.style().name, (name) => S.edit({ name }), 40)),
        h('div', {}, tiles(word('edit.pattern'), a.patterns.map((p) => tile(word('pattern.' + p), () => S.style().pattern === p, () => S.edit(patterned(p)), dressedAs({ pattern: p })))),
          s.pattern === 'random' && [h('div', { className: 'row' }, h('button', { className: 'pill', on: { click: () => S.edit(patterned('random')) } }, sign('dice', 13, 2.1), text('pattern.reroll')), keep), h('p', { className: 'note', textContent: text('pattern.randomNote') })]),
        settings.patterns.length > 0 && tiles(text('pattern.savedTitle'), settings.patterns.map((p) => { const coat = { pattern: 'random', patternSeed: p.seed, fur: p.fur, fur2: p.fur2, inner: p.inner }; return h('div', { className: 'kept' }, tile(p.name, () => sameCoat(p), () => S.edit(coat), (img) => picture(img, 'body', { ...S.style(), ...coat })), h('button', { className: 'forget', title: text('pattern.forget'), ariaLabel: text('pattern.forget'), on: { click: () => S.change({ patterns: settings.patterns.filter((q) => q.name !== p.name) }) } }, sign('close', 9, 4))); })),
        pair(swatch(word('edit.mainColour'), field('fur')), (s.pattern !== 'solid' || !['cat', 'dog'].includes(a.family)) && swatch(word('edit.secondColour'), field('fur2')), s.species !== 'crab' && swatch(word('edit.insideEars'), field('inner'))),
      ];
    },
    face: () => [pair(slider(word('edit.eyeSize'), field('eyeSize'), 0.6, 1.4, { icon: 'eyeSize' }), !car() && slider(word('edit.pupilSize'), field('pupilSize'), 0.3, 0.95, { icon: 'pupilSize' }), swatch(word('edit.eyeLeft'), field('eye')), !car() && swatch(word('edit.eyeRight'), field('eyeRight')), swatch(word('edit.pupils'), field('pupil')), S.style().species === 'cat' && toggle(text('edit.nose'), field('nose')))],
    shape() {
      const a = S.animal(), kind = S.style().species, crab = kind === 'crab';
      return [
        a.earStyles.length > 0 && tiles(text('edit.earStyle'), a.earStyles.map((e) => tile(text('ears.' + e), () => S.style().earStyle === e, () => S.edit({ earStyle: e }), (img) => picture(img, 'body', { ...S.style(), earStyle: e })))),
        pair(slider(word('edit.body'), field('chub'), 0.8, 1.35, { icon: 'body' }), slider(word(crab ? 'edit.crabEyes' : 'edit.head'), field('head'), 0.8, 1.25, { icon: crab ? 'eyeSize' : 'head' }), kind !== 'snake' && slider(word(crab ? 'edit.crabStalks' : 'edit.ears'), field('ears'), 0.55, 1.45, { icon: crab ? 'pupilSize' : 'ears' }),
          (crab || a.hasTail) && slider(word(crab ? 'edit.crabClaws' : 'edit.tail'), field('tail'), 0.4, 1.35, { icon: crab ? 'extras' : 'tail' }), !crab && a.hasFluff && slider(word('edit.fluff'), field('fluff'), 0.7, 2.4, { icon: 'fluff' })),
      ];
    },
    extras: () => [tiles(word('edit.wearing'), S.animal().accessories.map((x) => tile(text('wear.' + x), () => S.style().accessory === x, () => S.edit({ accessory: x }), (img) => picture(img, 'body', { ...S.style(), accessory: x })))), !data.uncoloured.includes(S.style().accessory) && swatch(text('edit.itsColour'), field('accessoryColor'))],
    trail: () => [
      tiles(text('edit.power'), data.powers.map((p) => tile(tr(p.name), () => settings.power === p.id, () => { S.change({ power: p.id }); if (p.id !== 'none') showRun(); }, p.id === 'none' ? null : (img) => picture(img, 'power', { powerColor: settings.powerColor }, p.id), { sign: p.id === 'none' && '∅' }))),
      settings.power !== 'none' && pair(swatch(text('edit.powerColour'), global('powerColor'), { natural: text('edit.powerNatural') }), slider(text('edit.powerOpacity'), global('powerOpacity'), 0.1, 1, { icon: 'opacity', moved: showRun }), slider(text('edit.powerDensity'), global('density'), 0.25, 2, { icon: 'density', moved: showRun }), slider(text('edit.powerLength'), global('powerLength'), 0.4, 2, { icon: 'tail', moved: showRun }), slider(text('edit.powerScale'), global('powerScale'), 0.5, 1.8, { icon: 'fluff', moved: showRun })),
    ],
    sticker() {
      const talk = () => perform('meow', true), words = input(text('edit.says'), () => S.style().word, (v) => S.edit({ word: v }), 12, tr(S.animal().word)); words.addEventListener('keydown', (e) => { if (e.key === 'Enter') talk(); });
      return [slider(text('edit.edgeWidth'), field('outlineWidth'), 0, 2, { icon: 'sticker', info: 'info.edge' }), swatch(text('edit.edgeColour'), field('outline')), h('div', {}, h('div', { className: 'label' }, label(text('edit.says'), 'info.says')), h('div', { className: 'says' }, words, h('button', { className: 'talk', title: word('move.meow'), ariaLabel: word('move.meow'), on: { click: talk } }, sign('talk', 18)))), swatch(text('edit.hearts'), field('accent'))];
    },
    follow: () => [pair(slider(text('cursor.size'), global('size'), 20, 150, { icon: 'size' }), slider(text('cursor.opacity'), global('opacity'), 0.3, 1, { icon: 'opacity' }), slider(text('cursor.gap'), global('gap'), 0, 100, { icon: 'gap', info: 'info.gap' }), slider(text('cursor.speed'), global('speed'), 300, S.INSTANT, { icon: 'speed', info: 'cursor.speedHelp' })), toggle(text('cursor.typing'), global('typing'), { info: 'info.typing' })],
    life() {
      const note = h('p', { className: 'note' }); live(() => { note.textContent = text('manner.' + settings.manner + '.note'); });
      return [h('div', { className: 'label', textContent: text('manner.title') }), C.manners(), note, settings.manner !== 'follow' && [C.through(), C.pack(), h('div', { className: 'label' }, label(text('temper.title'), 'info.temper')), C.tempers(), C.furniture(false)]];
    },
    reacts: () => [
      !car() && [tiles(word('toy.title'), data.toys.map((x) => tile(word('toy.' + x), () => settings.toy === x, () => { S.change({ toy: x }); if (x !== 'none') perform('play'); }, x === 'none' || x === 'any' ? null : (img) => picture(img, 'toy', { species: S.style().species, accent: S.theme().accent }, x), { sign: { none: '∅', any: '?' }[x] }))), h('hr')],
      toggle(text('cursor.naps'), global('naps'), { info: 'info.naps' }), toggle(text('cursor.reactVolume'), global('reactVolume'), { info: 'info.reactVolume' }), toggle(text('cursor.reactLaunch'), global('reactLaunch'), { info: 'info.reactLaunch' }),
    ],
  };
  const usual = (...keys) => { const from = S.dressed(S.animal()); return Object.fromEntries(keys.map((k) => [k, from[k]])); };
  const ANIMAL_RESET = {
    coat: () => S.edit(usual('pattern', 'patternSeed', 'fur', 'fur2', 'inner')), face: () => S.edit(usual('eye', 'eyeRight', 'pupil', 'eyeSize', 'pupilSize', 'nose')), shape: () => S.edit(usual('chub', 'head', 'ears', 'earStyle', 'tail', 'fluff')), extras: () => S.edit(usual('accessory', 'accessoryColor')),
    trail: () => S.change(S.POWER), sticker: () => S.edit(usual('outline', 'outlineWidth', 'word', 'accent')), follow: () => S.change(S.FOLLOW), life: () => S.change({ ...S.LIFE, places: settings.places, ledge: settings.ledge }), reacts: () => S.change(S.REACTS),
  };
  const animalKey = () => { const s = S.style(); return [s.species, s.pattern === 'solid', s.pattern === 'random', data.uncoloured.includes(s.accessory), settings.power === 'none', settings.patterns.map((p) => p.name).join(), settings.manner === 'follow', S.own() && settings.animal].join('|'); };

  // ---------------------------------------------------------------- the pointer
  let role = 'arrow', poses = new Set(), clicks = null, tip = [0, 0]; const pack = () => (settings.pointer === 'none' ? undefined : CatPointers.pack(settings.pack)), chosenPointer = () => (pack() ? pack().id : 'shape-' + settings.pointer);
  /** A pointer of a pack, moving if it is one that does. length: how long the drawn part is to be, which is in the middle then. */
  function pose(e, p, which, { color = '', length } = {}) {
    const key = [p.id, which, color, length && Math.round(length)].join(); if (e.key === key) return; e.key = key; const canvas = e.firstChild || e.appendChild(h('canvas'));
    waiting = waiting.then(async () => {
      if (e.key !== key || !e.isConnected) { if (e.key === key) e.key = ''; return; } const fit = length ? await CatPointers.fit(p, which, length) : null, scale = fit ? fit.scale : 1;
      const show = (s, i) => { canvas.width = s.frames[0].width; canvas.height = s.frames[0].height; canvas.style.width = s.width + 'px'; canvas.style.height = s.height + 'px'; canvas.style.transform = fit ? `translate(${fit.centre[0]}px,${fit.centre[1]}px)` : ''; canvas.getContext('2d').drawImage(s.frames[i], 0, 0); };
      const first = await CatPointers.sprite(p, which, { color, scale, frame: 0 }); if (e.key !== key) return; show(first, 0); e.film = null; poses.delete(e); if (e.fitted) e.fitted(fit); if (first.count < 2 || C.still) return;
      const all = await CatPointers.sprite(p, which, { color, scale }); if (e.key !== key) return; e.film = { all, show, shown: 0 }; poses.add(e);
    }).catch((err) => console.error('a pointer was not drawn', err));
  }
  let waiting = Promise.resolve(); // one after the other, so that the window goes on answering meanwhile
  function turn(now) { for (const e of poses) { if (!e.isConnected || !e.offsetParent) { if (!e.isConnected) poses.delete(e); continue; } const { all, show, shown } = e.film, i = Math.floor(now / 1000 / Math.max(0.02, all.seconds)) % all.frames.length; if (i !== shown) { e.film.shown = i; show(all, i); } } if (clicks) clicks.step(now / 1000); requestAnimationFrame(turn); }
  requestAnimationFrame(turn);
  const plain = (side, size, look = {}) => CatPointers.shapeImage(look.style || settings.pointer, { fill: settings.pointerColor, border: settings.pointerBorder, size, opacity: look.opacity ?? 1 }, side);
  const effect = () => data.clicks.find((c) => c.id === settings.click), clickPreview = () => { const e = effect(), b = $('preview'); if (!clicks || !e || !b) return; clicks.click(e, b.clientWidth / 2 + tip[0], b.clientHeight / 2 + tip[1], S.clickHex(), settings.clickSize, settings.clickOpacity, performance.now() / 1000); };
  function colourDots(key, natural) {
    const all = [...(natural ? [['', natural]] : []), ...['FF3B30', 'FF9500', 'FFCC00', '34C759', '0A84FF', 'AF52DE', 'FF2D8E', 'FFFFFF', '111114'].map((c) => [c, '#' + c])].map(([v, c]) => { const t = v ? c : text('pack.pointer.natural'), b = h('button', { title: t, ariaLabel: t, on: { click: () => S.change({ [key]: v }) } }, h('i', { css: { background: c } })); live(() => mark(b, settings[key].toUpperCase() === v)); return b; });
    const any = h('input', { type: 'color', ariaLabel: text('edit.anyColour'), title: text('edit.anyColour'), on: { input: () => S.change({ [key]: any.value.slice(1).toUpperCase() }) } }); live(() => { any.value = '#' + (settings[key] || 'FF8F1F').toLowerCase(); }); return h('div', { className: 'presets' }, all, h('span', { className: 'wheel bare' }, any));
  }
  function pointerHero() {
    const title = h('h1'), maker = h('p', { className: 'maker' }), dots = h('div'), own = h('div', { className: 'pointer' }), glow = h('div', { className: 'glow' }), roles = h('div', { className: 'roles' }); clicks = CatEffects.player(glow, 4); let shown = '', hopped = settings.pack;
    const view = h('button', { className: 'preview', id: 'preview', title: text('pointer.preview'), ariaLabel: text('pointer.preview'), on: { click: clickPreview } }, glow, own); own.fitted = (fit) => { tip = fit ? fit.tip : [0, 0]; };
    live(() => {
      const p = pack(), key = [p ? p.id : settings.pointer, S.lang].join(); title.textContent = p ? p.name : text('pointer.' + settings.pointer); maker.textContent = p ? p.author + ' · ' + p.license : text('pack.pointer.shapes'); view.classList.toggle('off', !settings.replace);
      if (key !== shown) {
        shown = key; role = 'arrow'; dots.replaceChildren(...(p ? (p.color ? [part(() => colourDots('packColor', p.color)).made] : []) : settings.pointer !== 'none' ? [colourDots('pointerColor')] : []));
        roles.classList.toggle('few', !p); roles.replaceChildren(...(p ? data.roles.map((r) => { const t = text('role.' + r), b = h('button', { title: t, ariaLabel: t, on: { click: () => { role = r; update(); } } }, h('span', { className: 'pointer' })); b.dataset.role = r; return b; }) : [h('p', { textContent: text(settings.pointer === 'none' ? 'pointer.noneNote' : 'pointer.shapeNote') })]));
      }
      own.style.opacity = p ? settings.pointerOpacity : 1;
      if (p) { pose(own, p, role, { color: settings.packColor, length: 84 * Math.pow(settings.packScale, 0.7) }); for (const b of roles.children) { mark(b, b.dataset.role === role); pose(b.firstChild, p, b.dataset.role, { color: settings.packColor }); } }
      else { own.key = ''; poses.delete(own); tip = [0, 0]; const c = plain(96, settings.pointerSize, { opacity: settings.pointerOpacity }); c.style.width = c.style.height = '96px'; own.replaceChildren(c); }
      if (settings.pack !== hopped) { hopped = settings.pack; if (p && !C.still) own.animate([{ transform: 'none' }, { transform: 'translateY(-22px) rotate(-9deg)', offset: 0.3, easing: 'ease-in-out' }, { transform: 'none' }], { duration: 480, easing: 'ease-out' }); }
    });
    return h('div', { className: 'hero' }, h('div', { className: 'about wide' }, h('div', { className: 'titled' }, title, customize('pointer')), maker, dots, h('div', { className: 'space' }), toggle(text('pointer.replace'), global('replace'), { info: 'info.replace' })), view, roles);
  }
  function pointerList() {
    const look = new IntersectionObserver((all) => { for (const e of all) if (e.isIntersecting) { e.target.near = true; e.target.show(); look.unobserve(e.target); } }, { rootMargin: '250px' });
    const sections = (q) => [{ title: '', ids: [...filter(data.shapes, q, (s) => s.search + ' , ' + text('pointer.' + s.id)).map((s) => 'shape-' + s.id), ...filter(CatPointers.packs, q, (p) => [p.name, p.id, p.author, CatPointers.words[p.id] || ''].join(' , ')).map((p) => p.id)] }];
    const make = (id) => {
      const shape = id.startsWith('shape-') && id.slice(6), box = h('span', { className: 'pointer' }), p = !shape && CatPointers.pack(id);
      if (shape) { let was = ''; live(() => { const key = settings.pointerColor + settings.pointerBorder; if (key === was) return; was = key; const c = plain(66, 26, { style: shape }); c.style.width = c.style.height = '66px'; box.replaceChildren(c); }); return choice(text('pointer.' + shape), () => S.change({ pack: '', pointer: shape }), box); }
      box.show = () => { if (box.near) pose(box, p, 'arrow', { color: chosenPointer() === id ? settings.packColor : '', length: CatPointers.TILE }); }; look.observe(box); live(() => box.show());
      return choice(p.name, () => S.change({ pack: id, replace: true, ...(settings.pointer === 'none' && { pointer: 'dot' }), ...(settings.pack !== id && { packColor: '' }) }), box);
    };
    return choices('pointer', text('pack.pointer.search'), sections, make, chosenPointer);
  }
  const POINTER = {
    pointer() {
      const p = pack(); if (settings.pointer === 'none') return [h('p', { className: 'note', textContent: text('pointer.noneNote') })];
      return [pair(p ? [p.color && swatch(text('pack.pointer.color'), global('packColor'), { natural: text('pack.pointer.natural') }), slider(text('pointer.size'), global('packScale'), 0.6, 3, { icon: 'pointer' })] : [swatch(text('pointer.fill'), global('pointerColor')), swatch(text('pointer.border'), global('pointerBorder')), slider(text('pointer.size'), global('pointerSize'), 6, 32, { icon: 'pointer' })], slider(text('pointer.opacity'), global('pointerOpacity'), 0.15, 1, { icon: 'opacity' }))];
    },
    click() {
      const portraits = new Map(), portrait = (img, c) => { const hex = c.id === 'ring' && !settings.clickColor ? S.theme().accent : settings.clickColor, key = c.id + hex; if (img.dataset.key === key) return; img.dataset.key = key; if (!portraits.has(key)) portraits.set(key, CatEffects.portrait(c, hex, 56)); img.src = portraits.get(key); };
      return [h('div', { className: 'tiles' }, data.clicks.map((c) => tile(text('click.' + c.id), () => settings.click === c.id, () => { S.change({ click: c.id }); clickPreview(); }, (img) => portrait(img, c), { plate: true }))),
        settings.click !== 'none' && pair(swatch(text('click.color'), [() => settings.clickColor, (v) => { S.change({ clickColor: v }); clickPreview(); }], { natural: text('click.natural'), colorful: text('click.colorful') }), h('div', { className: 'stack' }, slider(text('click.size'), global('clickSize'), 0.15, 2, { icon: 'size', ended: clickPreview }), slider(text('click.opacity'), global('clickOpacity'), 0.1, 1, { icon: 'opacity', ended: clickPreview })))];
    },
  };
  const POINTER_RESET = { pointer: () => S.change({ ...S.SHAPE, replace: settings.replace }), click: () => S.change(S.CLICK) }, pointerKey = () => [settings.pack, settings.pointer, settings.click === 'none'].join('|');

  // ---------------------------------------------------------------- the whole app
  function topBar() {
    const face = h('img', { alt: '' }), on = toggle(() => text(settings.shown ? 'state.on' : 'state.off'), global('shown'), { compact: true }); on.title = 'Ctrl+Alt+Shift+C'; live(() => picture(face, 'head', S.style()));
    const pages = h('div', { className: 'pages', role: 'tablist' }, ['animal', 'pointer'].map((p) => { const b = h('button', { title: text('page.' + p), ariaLabel: text('page.' + p), on: { click: () => { page = p; update(); } } }, h('img', { src: 'data/icons/page-' + p + '.png', alt: '', height: 25 })); live(() => mark(b, page === p)); return b; }));
    const gear = h('button', { className: 'round big', title: text('general.title'), ariaLabel: text('general.title'), on: { click: (e) => { e.stopPropagation(); $('general').hidden = !$('general').hidden; } } }, sign('gear', 19, 1.7)); return [h('button', { className: 'who-made', title: text('about.title'), ariaLabel: text('about.title'), on: { click: () => about() } }, face, h('b', { textContent: 'Cat Cursor' }), h('i', { textContent: 'i' })), pages, h('div', {}, on, h('button', { className: 'round big', title: text('about.title'), ariaLabel: text('about.title'), on: { click: () => about() } }, h('i', { className: 'who', textContent: 'i' })), gear)];
  }
  function general() {
    const looks = h('div', { className: 'looks' }, ['yarn', 'parts'].map((l) => { const img = h('img', { alt: '' }), b = h('button', { css: { background: '#' + S.LOOKS[l].page }, on: { click: () => S.change({ look: l }) } }, img, h('span', { textContent: text('look.' + l) })); live(() => { mark(b, settings.look === l); if (l === 'yarn') img.src = 'data/icons/yarn.png'; else picture(img, 'head', S.style()); }); return b; }));
    const languages = h('div', { className: 'languages' }, [{ id: '', name: text('language.auto') }, ...data.languages].map((l) => { const sound = data.text['word.meow'], lang = l.id || (['vi', 'zh', 'ja', 'fr', 'es'].find((c) => (navigator.language || '').toLowerCase().startsWith(c)) || 'en'), b = h('button', { on: { click: () => S.change({ language: l.id }) } }, h('b', { textContent: sound[lang] || sound.en }), h('span', { textContent: l.name })); live(() => mark(b, settings.language === l.id)); return b; }));
    const volume = slider(text('cursor.volume'), global('volume'), 0.05, 1, { icon: 'volume', ended: () => play('meow') }); live(() => volume.classList.toggle('dim', !settings.sounds)); const title = (key) => h('b', { textContent: text(key) });
    return [title('look.title'), looks, h('hr'), title('language.title'), languages, h('hr'), toggle(text('cursor.sounds'), C.sounds()), volume, h('hr'), title('general.mac'), toggle(text('cursor.login'), C.login()), h('p', { className: 'note', textContent: text('cursor.shortcut') }), h('hr'), h('button', { className: 'more', on: { click: () => { $('general').hidden = true; about(); } } }, title('about.title'), sign('next', 14, 2.6))];
  }
  function about(which = 'about') {
    const link = (name, address, note) => h('div', {}, h('a', { href: address, textContent: name, title: address, on: { click: (e) => { e.preventDefault(); if (S.invoke) S.invoke('open_link', { address }).catch((err) => console.error(err)); else window.open(address, '_blank', 'noopener'); } } }), h('p', { textContent: text(note) }));
    const tabs = ['about', 'thanks'].map((t) => { const b = h('button', { textContent: text(t + '.title'), on: { click: () => about(t) } }); mark(b, t === which); return b; });
    $('about').replaceChildren(h('button', { className: 'round', ariaLabel: text('about.close'), title: text('about.close'), on: { click: () => $('about').close() } }, sign('close', 12, 3)), h('img', { src: 'data/icons/app.png', alt: '', width: 76, height: 76 }), h('h1', { textContent: 'Cat Cursor' }), h('small', { textContent: fill('about.version', { version: data.version || '' }) }), h('div', { className: 'tabs' }, tabs),
      h('div', { className: 'links' }, which === 'about' ? [link('Sonth', 'https://github.com/sonth87', 'about.author'), link(text('about.source'), 'https://github.com/sonth87/CatCursor', 'about.licence'), link(text('about.feedback'), 'https://github.com/sonth87/CatCursor/issues', 'about.feedbackNote')] : [link('@bitan_builds', 'https://x.com/bitan_builds', 'thanks.cats'), link('Fletch', 'https://github.com/dttdrv/fletch', 'thanks.pointers')]));
    if (!$('about').open) $('about').showModal();
  }
  addEventListener('pointerdown', (e) => { if (!$('general').contains(e.target)) $('general').hidden = true; }); addEventListener('keydown', (e) => { if (e.key === 'Escape') $('general').hidden = true; });

  // ---------------------------------------------------------------- after every change
  let whole = null, built = '', busy = false, again = false;
  function build() {
    const animal = h('div', { className: 'page' }, animalHero(), desk('animal', animalList(), parted('animal', [['coat', 'face', 'shape', 'extras', 'trail', 'sticker'].map((n) => [n, n]), ['follow', 'life', 'reacts'].map((n) => [n, n])], ANIMAL, ANIMAL_RESET, animalKey)));
    const pointer = h('div', { className: 'page' }, pointerHero(), desk('pointer', pointerList(), parted('pointer', [[['pointer', 'pointer'], ['click', 'click']]], POINTER, POINTER_RESET, pointerKey))); live(() => { animal.hidden = page !== 'animal'; pointer.hidden = page !== 'pointer'; }); return { animal, pointer };
  }
  /** The two frames lie over the card: moving a frame in the document would load it anew. */
  function lay() { for (const [f, id] of [[frame, 'stage'], [film, 'moves']]) { const e = $(id), r = e && page === 'animal' ? e.getBoundingClientRect() : null; f.style.visibility = r && r.width ? 'visible' : 'hidden'; if (r) Object.assign(f.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' }); } }
  update = () => {
    if (busy) { again = true; return; } busy = true;
    try {
      do {
        again = false; const key = [S.lang, settings.look].join(); if (key !== built) { built = key; poses.clear(); C.dressPage(); const at = $('general').scrollTop; whole = [part(topBar), part(build), part(general)]; $('top').replaceChildren(...whole[0].made); $('pages').replaceChildren(whole[1].made.animal, whole[1].made.pointer); $('general').replaceChildren(...whole[2].made); $('general').scrollTop = at; }
        for (const p of whole) p.refresh(); const style = S.look(), a = S.animal(); stage.stageConfigure({ style, toy: settings.toy }); film.contentWindow.movesConfigure({ style: { ...style, power: 'none' }, acts: a.moves, toy: settings.toy, cols: 6, gap: 6, label: 15 }); lay();
      } while (again);
    } finally { busy = false; }
  };
  addEventListener('resize', lay); addEventListener('contextmenu', (e) => { if (!e.target.matches('input')) e.preventDefault(); });
  stage.stageConfigure({ act, heading }); update(); stage.startStageLoop(); film.contentWindow.startMovesLoop();
  // the menu at the tray asks for it, before this window is there or after
  const asked = () => { if (localStorage.getItem('about')) { localStorage.removeItem('about'); about(); } }; addEventListener('storage', asked); asked();
  globalThis.catStudio = { S, perform, show(p, t, o) { page = p; if (t) tab[p] = t; open[p] = !!o; update(); }, about };
})().catch((e) => console.error(e));
