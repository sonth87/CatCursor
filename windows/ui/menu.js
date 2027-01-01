/* The menu at the icon in the tray: CatPopover.swift of the Mac app. */
(async function () {
  'use strict';
  const S = CatShared, { settings, text } = S, $ = (i) => document.getElementById(i), frame = $('frame'); let update = () => {};
  await S.open(() => update()); if (!frame.contentWindow.renderThumbnail) await new Promise((r) => frame.addEventListener('load', r, { once: true }));
  const C = CatControls(frame.contentWindow), { h, mark, live } = C, close = () => { if (S.tauri) S.invoke('close_menu').catch((e) => console.error(e)); };
  const luma = (hex) => { const n = parseInt(hex, 16) || 0; return (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; };

  function build() {
    const card = h('section', { className: 'popover' }), title = h('b', { className: 'title' }), animal = h('img', { alt: '', className: 'animal' }), onOff = C.toggle(() => text(settings.shown ? 'state.on' : 'state.off'), C.global('shown'), { compact: true }); onOff.title = 'Ctrl+Alt+Shift+C';
    const yarn = h('button', { className: 'yarn', on: { click: () => S.change({ yarn: !settings.yarn }) } }, h('img', { alt: '' }));
    live(() => { yarn.firstChild.src = 'data/icons/' + (settings.look === 'parts' ? 'yarn' : 'yarn-gold') + '.png'; yarn.title = yarn.ariaLabel = text(settings.yarn ? 'menu.yarnAway' : 'menu.yarnThrow'); yarn.disabled = !settings.shown; mark(yarn, settings.yarn); });
    live(() => { const s = S.style(); title.textContent = s.name || '…'; C.picture(animal, 'body', s); card.style.setProperty('--fur', '#' + s.fur); card.classList.toggle('dark', luma(s.fur) < 0.54); card.classList.toggle('off', !settings.shown); });
    const head = h('header', {}, h('div', {}, title, h('div', { className: 'line' }, onOff, yarn)), animal, h('button', { className: 'version', title: text('about.title'), ariaLabel: text('about.title'), on: { click: () => { localStorage.setItem('about', '1'); close(); if (S.invoke) S.invoke('studio'); } } }, 'v' + (S.data.version || ''), h('i', { textContent: 'i' })));

    const strip = C.across(h('div', { className: 'animals' })); let shown = '';
    live(() => {
      const all = [...settings.styles.map((s) => s.id).reverse(), ...S.data.animals.map((a) => a.id)], key = all.join() + S.lang;
      if (key !== shown) { shown = key; strip.replaceChildren(...all.map((id) => { const b = h('div', { className: 'one' }, h('button', { on: { click: () => S.change({ animal: id }) } }, h('img', { alt: '' })), C.badge(id)); b.dataset.id = id; return b; })); }
      for (const b of strip.children) { const s = S.named(b.dataset.id); if (!s) continue; b.firstChild.title = b.firstChild.ariaLabel = s.name || '…'; mark(b.firstChild, s.id === settings.animal); C.picture(b.firstChild.firstChild, 'body', s); }
    });
    const life = h('div', { className: 'life' }, C.through(), C.pack(), C.across(C.furniture(true))); live(() => { life.hidden = !C.free(); });
    const press = (name, key, run) => h('button', { className: 'press', on: { click: run } }, C.sign(name, 14, 2.2), h('span', { textContent: text(key) }));
    card.append(head, h('div', { className: 'body' }, strip, h('div', { className: 'rows' }, C.manners(), life,
      h('div', { className: 'pair' }, C.slider(text('cursor.size'), C.global('size'), 20, 150, { icon: 'size' }), C.slider(text('cursor.opacity'), C.global('opacity'), 0.3, 1, { icon: 'opacity' })),
      C.toggle(text('menu.sounds'), C.sounds()), C.toggle(text('cursor.login'), C.login()))),
      h('footer', { className: 'pair' }, press('brush', 'menu.customize', () => { close(); if (S.invoke) S.invoke('studio'); }), press('power', 'menu.quit', () => { if (S.invoke) S.invoke('quit'); })));
    return { card, strip };
  }

  let built = '', now = null, chosen = '';
  const reveal = () => { const b = [...now.made.strip.children].find((e) => e.dataset.id === settings.animal); if (b) now.made.strip.scrollLeft = b.offsetLeft - now.made.strip.clientWidth / 2 + b.offsetWidth / 2; };
  const room = () => document.documentElement.style.setProperty('--room', Math.max(320, screen.availHeight - 16) + 'px');
  let told = ''; const tell = new ResizeObserver(() => { const b = $('menu').getBoundingClientRect(), key = [Math.ceil(b.width), Math.ceil(b.height)].join(); if (key === told || !b.height) return; told = key; if (S.invoke) S.invoke('fit_menu', { width: Math.ceil(b.width), height: Math.ceil(b.height) }).catch((e) => console.error(e)); });
  update = () => {
    room(); const key = [S.lang, settings.look].join();
    if (key !== built) { built = key; C.dressPage(); now = C.part(build); $('menu').replaceChildren(now.made.card); } now.refresh(); if (chosen !== settings.animal) { chosen = settings.animal; reveal(); }
  };
  addEventListener('focus', () => { room(); update(); }); addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); }); addEventListener('contextmenu', (e) => e.preventDefault());
  update(); reveal(); tell.observe($('menu'));
})().catch((e) => console.error(e));
