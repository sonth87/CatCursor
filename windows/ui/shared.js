/* What the pages of the app have in common: the settings, the looks made from them, the voices.
 * Each window keeps the settings in memory; whoever changes them saves them and tells the others. */
globalThis.CatShared = (function () {
  'use strict';
  const tauri = window.__TAURI__, invoke = tauri && tauri.core.invoke, me = Math.random().toString(36).slice(2);
  const INSTANT = 2500; // the fastest the animal can be told to run; from here on it simply is at the pointer
  const POWER = { power: 'none', density: 1, powerOpacity: 0.85, powerLength: 1, powerScale: 1, powerColor: '' };
  const FOLLOW = { size: 100, opacity: 1, gap: 0, speed: INSTANT, typing: false }, LIFE = { manner: 'follow', through: false, furniture: [], company: [], tempers: {}, places: {}, shelf: false, ledge: {} }; // where the things stand all over the desktop, and on the edge of the taskbar
  const REACTS = { toy: 'yarn', naps: true, reactVolume: true, reactLaunch: true };
  const SHAPE = { replace: false, pointer: 'dot', pointerColor: '333333', pointerBorder: 'FFFFFF', pointerSize: 11, pointerOpacity: 1, pack: '', packColor: '', packScale: 1 };
  const CLICK = { click: 'ring', clickColor: '', clickSize: 1, clickOpacity: 1 }, COMPANY = 5; // so many besides the chosen one
  /* yarn: the ball is out. Only for as long as the app runs. */
  const settings = { animal: 'marmalade', shown: true, styles: [], patterns: [], look: 'yarn', language: '', sounds: true, volume: 0.6, yarn: false, ...POWER, ...FOLLOW, ...LIFE, ...REACTS, ...SHAPE, ...CLICK };
  const read = () => { try { return JSON.parse(localStorage.getItem('settings')) || {}; } catch { return {}; } };
  const isNew = !localStorage.getItem('settings'); Object.assign(settings, read());
  let data = null, tell = () => {};

  const code = (l) => ['vi', 'zh', 'ja', 'fr', 'es'].find((c) => l.startsWith(c)) || 'en', lang = () => settings.language || code((navigator.language || 'en').toLowerCase());
  const tr = (words) => (words ? words[lang()] || words.en : '');
  /** For the few words the Mac app does not have. */
  const say = (en, vi, zh) => ({ vi, zh }[lang()] || en);
  const LOOKS = { yarn: { accent: 'C23A54', page: 'F1DAD9' }, parts: { accent: 'E5B437', page: 'F2E8CB' } }, theme = () => LOOKS[settings.look] || LOOKS.yarn;

  const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const own = () => settings.styles.find((s) => s.id === settings.animal);
  const kin = (style) => data.animals.find((a) => a.id === style.from) || data.animals.find((a) => a.style.species === style.species) || data.animals[0];
  /** The built-in animal that was chosen, or the one the user's own style descends from. */
  const animal = () => (own() ? kin(own()) : data.animals.find((a) => a.id === settings.animal) || data.animals[0]);
  function dressed(a) { const style = { ...a.style, name: tr(a.name) }; if (a.family !== 'cat') style.word = tr(a.word); return style; }
  const style = () => own() || dressed(animal());
  /** Any style by its id, or nothing. */
  function named(which) { const mine = settings.styles.find((s) => s.id === which); if (mine) return mine; const a = data.animals.find((q) => q.id === which); return a && { ...dressed(a), id: which }; }
  /** The style as the drawing code wants it. The paw effect belongs to the settings, so it stays when the animal changes. */
  const look = () => ({ ...style(), power: settings.power, powerDensity: settings.density, powerOpacity: settings.powerOpacity, powerLength: settings.powerLength, powerScale: settings.powerScale, powerColor: settings.powerColor });
  const clickHex = () => (!settings.clickColor && settings.click === 'ring' ? theme().accent : settings.clickColor);

  // ---------------------------------------------------------------- who is out, and what each of them is like
  const friends = () => settings.company.filter((i) => i !== settings.animal && named(i)).slice(0, COMPANY), everybody = () => [settings.animal, ...friends()];
  /** One more on the desktop, or one less. */
  function invite(which, out) { const rest = friends().filter((i) => i !== which); change({ company: out && which !== settings.animal && rest.length < COMPANY ? [...rest, which] : rest }); }
  /** Nothing leaves it to chance: another one than before, and if there is any left, one that nobody else out there has. */
  function chance(which, tempers) {
    const others = everybody().filter((i) => i !== which).map((i) => tempers[i]), fresh = data.tempers.filter((t) => t !== tempers[which]), rare = fresh.filter((t) => !others.includes(t)), from = rare.length ? rare : fresh;
    return from[Math.floor(Math.random() * from.length)];
  }
  const setTemper = (which, temper) => change({ tempers: { ...settings.tempers, [which]: temper || chance(which, settings.tempers) } });
  /** What the Mac app calls suits: which things the animals that are out can use, and whatever is out already. */
  function things() {
    const kinds = (settings.manner === 'follow' ? [settings.animal] : everybody()).map((i) => (settings.styles.some((s) => s.id === i) ? kin(named(i)) : data.animals.find((a) => a.id === i) || data.animals[0]));
    return data.things.filter((t) => settings.furniture.includes(t) || kinds.some((a) => a.things.includes(t)));
  }
  const place = (kind, there) => change({ furniture: there ? [...settings.furniture.filter((k) => k !== kind), kind] : settings.furniture.filter((k) => k !== kind) });

  function change(patch) {
    const was = settings.animal; Object.assign(settings, patch);
    if (data) {
      const at = settings.animal === was ? -1 : settings.company.indexOf(settings.animal); // the two change places: the same animals stay out
      if (at >= 0) settings.company = named(was) ? settings.company.map((c, i) => (i === at ? was : c)) : settings.company.filter((_, i) => i !== at);
      if (settings.manner !== 'follow') for (const i of everybody()) if (!data.tempers.includes(settings.tempers[i])) settings.tempers = { ...settings.tempers, [i]: chance(i, settings.tempers) };
    }
    localStorage.setItem('settings', JSON.stringify({ ...settings, yarn: undefined }));
    if (tauri) tauri.event.emit('settings', { from: me, settings }).catch((e) => console.error(e));
    tell();
  }
  const text = (key, ...kinds) => { for (const k of kinds) if (data.text[key + '.' + k]) return tr(data.text[key + '.' + k]); return data.text[key] ? tr(data.text[key]) : key; };
  /** Changing a built-in animal starts a copy, so that the original stays as it was. */
  function edit(patch) {
    const now = style(), next = { ...now, ...patch };
    if (JSON.stringify(now) === JSON.stringify(next)) return;
    if (own()) return change({ styles: settings.styles.map((s) => (s.id === next.id ? next : s)) });
    add({ ...next, from: animal().id, name: 'name' in patch ? patch.name : text('edit.copyName').replace('{name}', now.name) });
  }
  function add(s) { const made = { ...s, id: id() }; change({ styles: [...settings.styles, made], animal: made.id }); }
  function remove(which) { const { [which]: _, ...tempers } = settings.tempers; const next = settings.animal === which ? animal().id : settings.animal; change({ styles: settings.styles.filter((s) => s.id !== which), company: settings.company.filter((i) => i !== which), tempers, animal: next }); }

  async function open(changed) {
    data = await (await fetch('data/animals.json')).json(); api.data = data; tell = changed;
    if (tauri) await tauri.event.listen('settings', (e) => { if (e.payload.from !== me) { Object.assign(settings, e.payload.settings); tell(); } });
    else window.addEventListener?.('storage', (e) => { if (e.key === 'settings') { Object.assign(settings, read()); tell(); } });
  }

  // ---------------------------------------------------------------- voices
  const PAUSE = { tapLeft: 0.03, tapRight: 0.03, roll: 0.3, meow: 1.2, purr: 0.8, fall: 0.6, yarn: 0.1 };
  let audio = null; const clips = new Map(), lastTime = {};
  function load(name) {
    if (!clips.has(name)) clips.set(name, fetch('data/voices/' + name + '.wav').then((r) => r.arrayBuffer()).then((b) => audio.decodeAudioData(b)));
    return clips.get(name);
  }
  const REST = { ask: 1.1, chatter: 1.1, spit: 1.1, yowl: 1.1, yawn: 1.1, purring: 2.2, snore: 2.2 }; // the small sounds beside the calls
  /** which: the animal it comes from, if that is not the chosen one. What it says to itself is in `murmurs`, and some animals say nothing. */
  async function play(effect, which) {
    if (!settings.sounds) return; const who = which ? kin(named(which) || {}) : animal(), own = who.sounds[effect] ? [who.sounds[effect], effect === 'roll' ? 0.3 : 1] : who.murmurs[effect]; if (!own) return;
    const now = performance.now() / 1000; if (now - (lastTime[effect] ?? -9) < (PAUSE[effect] ?? REST[effect] ?? 0.5)) return; lastTime[effect] = now;
    try {
      audio = audio || new AudioContext(); if (audio.state === 'suspended') audio.resume();
      const source = audio.createBufferSource(), gain = audio.createGain();
      const take = data.lively.includes(own[0]) ? Math.floor(Math.random() * 3) : 0; source.buffer = await load(own[0] + (take ? '.' + (take + 1) : ''));
      source.playbackRate.value = effect === 'meow' ? 0.96 + 0.08 * Math.random() : 1; // never twice exactly the same
      gain.gain.value = settings.volume * own[1];
      source.connect(gain).connect(audio.destination); source.start();
    } catch (e) { console.warn('no sound', e); }
  }

  const api = { tauri, invoke, isNew, get lang() { return lang(); }, tr, say, text, settings, data, INSTANT, POWER, FOLLOW, LIFE, REACTS, SHAPE, CLICK, COMPANY, LOOKS, theme, open, change, edit, add, remove, own, animal, dressed, named, style, look, clickHex, friends, everybody, invite, setTemper, things, place, play };
  return api;
})();
