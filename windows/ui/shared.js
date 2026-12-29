/* What the animal's page and the studio have in common: the settings, the looks made from them, the voices.
 * Each window keeps the settings in memory; whoever changes them saves them and tells the other. */
globalThis.CatShared = (function () {
  'use strict';
  const tauri = window.__TAURI__, me = Math.random().toString(36).slice(2);
  const lang = ((l) => (l.startsWith('vi') ? 'vi' : l.startsWith('zh') ? 'zh' : 'en'))((navigator.language || 'en').toLowerCase());
  const say = (en, vi, zh) => ({ en, vi, zh }[lang]);
  const INSTANT = 2500; // the fastest the animal can be told to run; from here on it simply is at the pointer
  const POWER = { power: 'none', density: 1, powerOpacity: 0.85, powerLength: 1, powerScale: 1, powerColor: '' };
  const CURSOR = { size: 100, opacity: 1, gap: 0, speed: INSTANT, toy: 'yarn', naps: true, sounds: true, volume: 0.6 };
  const settings = { animal: 'marmalade', shown: true, styles: [], patterns: [], ...POWER, ...CURSOR };
  const read = () => { try { return JSON.parse(localStorage.getItem('settings')) || {}; } catch { return {}; } };
  Object.assign(settings, read());
  let data = null, tell = () => {};

  const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const own = () => settings.styles.find((s) => s.id === settings.animal);
  const kin = (style) => data.animals.find((a) => a.id === style.from) || data.animals.find((a) => a.style.species === style.species) || data.animals[0];
  /** The built-in animal that was chosen, or the one the user's own style descends from. */
  const animal = () => (own() ? kin(own()) : data.animals.find((a) => a.id === settings.animal) || data.animals[0]);
  function dressed(a) { const style = { ...a.style, name: a.name[lang] }; if (a.family !== 'cat') style.word = a.word[lang]; return style; }
  const style = () => own() || dressed(animal());
  /** The style as the drawing code wants it. The paw effect belongs to the settings, so it stays when the animal changes. */
  const look = () => ({ ...style(), power: settings.power, powerDensity: settings.density, powerOpacity: settings.powerOpacity, powerLength: settings.powerLength, powerScale: settings.powerScale, powerColor: settings.powerColor });

  function change(patch) {
    Object.assign(settings, patch);
    localStorage.setItem('settings', JSON.stringify(settings));
    if (tauri) tauri.event.emit('settings', { from: me, settings }).catch((e) => console.error(e));
    tell();
  }
  const text = (key, ...kinds) => { for (const k of kinds) if (data.text[key + '.' + k]) return data.text[key + '.' + k][lang]; return data.text[key] ? data.text[key][lang] : key; };
  /** Changing a built-in animal starts a copy, so that the original stays as it was. */
  function edit(patch) {
    const now = style(), next = { ...now, ...patch };
    if (JSON.stringify(now) === JSON.stringify(next)) return;
    if (own()) return change({ styles: settings.styles.map((s) => (s.id === next.id ? next : s)) });
    add({ ...next, from: animal().id, name: 'name' in patch ? patch.name : text('edit.copyName').replace('{name}', now.name) });
  }
  function add(s) { const made = { ...s, id: id() }; change({ styles: [...settings.styles, made], animal: made.id }); }
  function remove(which) { change({ styles: settings.styles.filter((s) => s.id !== which), animal: settings.animal === which ? animal().id : settings.animal }); }

  async function open(changed) {
    data = await (await fetch('data/animals.json')).json(); api.data = data; tell = changed;
    if (tauri) await tauri.event.listen('settings', (e) => { if (e.payload.from !== me) { Object.assign(settings, e.payload.settings); tell(); } });
    else window.addEventListener?.('storage', (e) => { if (e.key === 'settings') { Object.assign(settings, read()); tell(); } });
  }

  // ---------------------------------------------------------------- voices
  const PAUSE = { tapLeft: 0.03, tapRight: 0.03, roll: 0.3, meow: 1.2, purr: 0.8, fall: 0.6 };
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
      source.buffer = await load(animal().sounds[effect]);
      source.playbackRate.value = effect === 'meow' ? 0.96 + 0.08 * Math.random() : 1; // never twice exactly the same
      gain.gain.value = settings.volume * (effect === 'roll' ? 0.3 : 1);
      source.connect(gain).connect(audio.destination); source.start();
    } catch (e) { console.warn('no sound', e); }
  }

  const api = { tauri, lang, say, text, settings, data, INSTANT, POWER, CURSOR, open, change, edit, add, remove, own, animal, dressed, style, look, play };
  return api;
})();
