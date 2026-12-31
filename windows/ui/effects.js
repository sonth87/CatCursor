/* What happens on the screen where the mouse is clicked: ClickEffects.swift of the Mac app, on a canvas.
 * CatEffects.draw(c, effect, t, seed, hex, size): round the origin, t from 0 to 1. Inside, y grows upwards as it does there. */
globalThis.CatEffects = (function () {
  'use strict';
  const { sin, cos, PI, pow, max, min, abs, hypot, atan2, exp, floor } = Math, TAU = PI * 2;
  const COLORFUL = 'colorful', REACH = 130, PALETTE = ['F0476B', 'FFC93C', '3FA9F5', '57C785', '8E4FD0', 'FF8A2B'], GREENS = ['5BA843', '7DC24B', '3F8F46', 'A5CF4F'];
  const unit = (x) => max(0, min(1, x)), out = (x) => 1 - pow(1 - unit(x), 3), polar = (a, r) => [cos(a) * r, sin(a) * r];
  const rgb = (hex) => { const n = parseInt(hex, 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  /** The same numbers every time for the same seed: a click keeps its shape from one frame to the next. */
  function dice(seed) {
    let s = seed >>> 0;
    const next = () => { s = (s + 0x6D2B79F5) >>> 0; let z = Math.imul(s ^ (s >>> 15), 1 | s); z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z; return ((z ^ (z >>> 14)) >>> 0) / 4294967296; };
    return { next, roll: (a, b) => a + (b - a) * next() };
  }

  function draw(c, effect, t, seed, hex, size, data) {
    if (effect === 'none' || !(t >= 0 && t < 1) || !ART[effect]) return;
    const colorful = hex === COLORFUL, natural = !hex, first = seed % PALETTE.length;
    let tint = rgb(natural || colorful ? data.hex : hex);
    const mixed = (k, to, a) => 'rgba(' + tint.map((v) => Math.round(v + (to - v) * k)).join() + ',' + unit(a) + ')';
    const b = {
      c, t, natural, colorful, dice: () => dice(seed), light: (k, a = 1) => mixed(k, 255, a), dark: (k, a = 1) => mixed(k, 0, a),
      ramp: (from, to, x = t) => unit((x - from) / (to - from)),
      /** Goes on with the colour of piece i. */
      paint(i, own) { if (natural && own) tint = rgb(own[i % own.length]); else if (colorful) tint = rgb(PALETTE[(first + i) % PALETTE.length]); },
      palette: (i, a) => 'rgba(' + rgb(PALETTE[i % PALETTE.length]).join() + ',' + unit(a) + ')',
      line(p, q, width, color) { if (width <= 0) return; c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.moveTo(...p); c.lineTo(...q); c.stroke(); },
      stroke(points, width, color) { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); points.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.stroke(); },
      circle(p, r, color) { if (r <= 0) return; c.fillStyle = color; c.beginPath(); c.arc(p[0], p[1], r, 0, TAU); c.fill(); },
      ring(p, r, width, color) { if (r <= 0 || width <= 0) return; c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.arc(p[0], p[1], r, 0, TAU); c.stroke(); },
      shape: (points) => () => { points.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); },
      fill(path, color, edge, width = 1.2) { c.beginPath(); path(); if (edge) { c.strokeStyle = edge; c.lineWidth = width * 2; c.stroke(); } c.fillStyle = color; c.fill(); },
      placed(p, turn, scale, body) { c.save(); c.translate(...p); c.rotate(turn); c.scale(scale, scale); body(); c.restore(); },
      /** All the colours one after the other, round the middle. */
      wheel() { const g = c.createConicGradient(0, 0, 0); for (let i = 0; i <= PALETTE.length; i++) g.addColorStop(i / PALETTE.length, '#' + PALETTE[(first + i) % PALETTE.length]); return g; },
      rainbow(path, a) { c.save(); c.globalAlpha *= unit(a); c.fillStyle = b.wheel(); c.beginPath(); path(); c.fill(); c.restore(); },
      rainbowRing(r, width, a) { if (r <= 0 || width <= 0) return; c.save(); c.globalAlpha *= unit(a); c.strokeStyle = b.wheel(); c.lineWidth = width; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); c.restore(); },
    };
    c.save(); c.scale(size, -size); c.lineCap = c.lineJoin = 'round'; b.paint(0); ART[effect](b); c.restore();
  }

  // Strokes that shoot out, and whose ends catch up with them
  function rays(b, angles, from, to) {
    const head = out(b.t / 0.6), tail = out(b.ramp(0.25, 1));
    angles.forEach((a, i) => { b.paint(i); b.line(polar(a, from + (to - from) * tail), polar(a, from + (to - from) * head), 3.4 * (1 - b.ramp(0.75, 1)), b.light(0)); });
  }
  // A line that starts wide and ends in a point. All of them run the same way round, so that they do not cut holes into each other
  function wedge(b, line, width) {
    const left = [], right = [];
    line.forEach((p, i) => {
      const q = line[max(0, i - 1)], r = line[min(line.length - 1, i + 1)], l = max(0.001, hypot(r[0] - q[0], r[1] - q[1])), w = width / 2 * (1 - i / (line.length - 1)), x = (r[1] - q[1]) / l * w, y = (r[0] - q[0]) / l * w;
      left.push([p[0] - x, p[1] + y]); right.push([p[0] + x, p[1] - y]);
    });
    return b.shape([...right, ...left.reverse()]);
  }
  // A leaf from its stalk at the origin upwards
  function leaf(b, long, a) {
    const { c } = b, wide = long * 0.34;
    b.fill(() => { c.moveTo(0, 0); c.bezierCurveTo(-wide * 1.5, long * 0.3, -wide, long * 0.75, 0, long); c.bezierCurveTo(wide, long * 0.75, wide * 1.5, long * 0.3, 0, 0); c.closePath(); }, b.light(0.05, a), b.dark(0.35, 0.6 * a), 0.5);
    b.line([0, -long * 0.14], [0, long * 0.8], long * 0.05, b.dark(0.35, 0.75 * a));
  }
  // Shot out, slowed by the air, and then swaying down. body draws one of them
  function scatter(b, count, far, sizes, own, body) {
    const d = b.dice(), { t, c } = b, a = 1 - b.ramp(0.68, 1);
    for (let i = 0; i < count; i++) {
      const angle = (i + d.roll(-0.35, 0.35)) / count * TAU, r = d.roll(...far), s = d.roll(...sizes), sway = d.roll(0, 6), spin = d.roll(2, 4.5) * (d.next() < 0.5 ? -1 : 1), p = polar(angle, r * out(t * 1.7)), late = b.ramp(0.3, 1);
      b.paint(i, own);
      b.placed([p[0] + sin(t * 9 + sway) * 8 * late, p[1] + 8 * out(t * 2) - 44 * late * late], angle - PI / 2 + spin * out(t) + sin(t * 8 + sway) * 0.4, s * min(1, 0.25 + t * 7), () => { c.scale(0.45 + 0.55 * abs(cos(t * 6 + sway)), 1); body(a); });
    }
  }

  const ART = {
    ring(b) { if (b.colorful) b.rainbowRing(6 + 13 * out(b.t), 2.8, 1 - b.t); else b.ring([0, 0], 6 + 13 * out(b.t), 2.4, b.light(0, 1 - b.t)); },
    rays(b) { rays(b, [0, 1, 2, 3, 4, 5, 6, 7].map((i) => i * PI / 4), 9, 34); },
    ticks(b) { rays(b, [0.55, 0.75, 0.95].map((k) => k * PI), 10, 30); }, // on the side the arrow is not
    dots(b) {
      for (const [n, count, far] of [[0, 10, 36], [1, 10, 22]]) {
        const own = b.ramp(n * 0.12, 0.88 + n * 0.12); if (own <= 0 || own >= 1) continue;
        for (let i = 0; i < count; i++) { b.paint(i); b.circle(polar((i + n / 2) / count * TAU, 5 + far * out(own)), (n ? 1.9 : 2.7) * (1 - own * own), b.light(n ? 0.35 : 0)); }
      }
    },
    pop(b) { // a disc that opens into a ring and throws off pairs of dots
      const open = out(b.t / 0.45), hole = out(b.ramp(0.1, 0.55)), r = 4 + 20 * open, width = r * (1 - hole);
      if (b.colorful) b.rainbowRing(r - width / 2, width, 1); else b.ring([0, 0], r - width / 2, width, b.light(0.1));
      const own = b.ramp(0.22, 1), a = 1 - b.ramp(0.7, 1); if (own <= 0) return;
      for (let i = 0; i < 8; i++) { const angle = i * PI / 4 + 0.2; b.paint(i, PALETTE.slice(0, 4)); b.circle(polar(angle, 18 + 24 * out(own)), 3 * (1 - own * 0.8), b.light(0, a)); b.circle(polar(angle + 0.24, 16 + 17 * out(own)), 2 * (1 - own * 0.8), b.light(0.35, a)); }
    },
    ripple(b) {
      for (let i = 0; i < 4; i++) {
        const own = b.ramp(i * 0.15, i * 0.15 + 0.55); if (own <= 0 || own >= 1) continue; b.paint(i);
        const r = 4 + (78 - i * 11) * out(own), a = (1 - own) * (1 - i * 0.12); b.circle([0, 0], r, b.light(0.25, a * 0.1)); b.ring([0, 0], r, 4.2 * (1 - own * 0.6), b.light(0, a * 0.85)); b.ring([0, 0], r - 2.6, 1.3, b.light(0.8, a * 0.9));
      }
    },
    crack(b) { // the ground breaks: tapering cracks with side branches, splinters between them, stones and dust
      const d = b.dice(), { t, c } = b, grown = out(t / 0.1), fade = 1 - b.ramp(0.68, 1), count = 7, turn = d.roll(0, TAU), cracks = [], spines = [];
      for (let i = 0; i < count; i++) {
        let angle = turn + (i + d.roll(-0.28, 0.28)) / count * TAU, p = polar(angle, 3); const length = d.roll(52, 100) * grown, line = [p];
        for (let n = 0; n < 6; n++) {
          angle += d.roll(-0.42, 0.42); p = [p[0] + cos(angle) * length / 6, p[1] + sin(angle) * length / 6]; line.push(p);
          const side = d.next(), bend = d.roll(0.55, 1) * (d.next() < 0.5 ? -1 : 1), long = d.roll(12, 28) * grown;
          if (n >= 1 && n <= 4 && side < 0.5) { const mid = [p[0] + cos(angle + bend) * long * 0.5, p[1] + sin(angle + bend) * long * 0.5], end = angle + bend * 0.55; cracks.push([[p, mid, [mid[0] + cos(end) * long * 0.6, mid[1] + sin(end) * long * 0.6]], 2.4]); }
        }
        spines.push(line); cracks.push([line, d.roll(4.6, 7)]);
      }
      for (let i = 0; i < count; i++) if (d.next() < 0.6) { const p = spines[i][2], q = spines[(i + 1) % count][2]; cracks.push([[p, [(p[0] + q[0]) / 2 * d.roll(0.95, 1.2), (p[1] + q[1]) / 2 * d.roll(0.95, 1.2)], q], 1.8]); }
      const hole = b.shape(Array.from({ length: 11 }, (_, i) => polar(i / 11 * TAU, d.roll(6, 12) * grown))), parts = cracks.map(([line, width]) => wedge(b, line, width)), all = () => { for (const f of parts) f(); hole(); };
      // a lit lower edge gives depth, and keeps it visible on a dark window
      b.placed([0.9, -1.3], 0, 1, () => b.fill(all, b.light(b.natural ? 0.78 : 0.6, 0.75 * fade), b.light(b.natural ? 0.78 : 0.6, 0.35 * fade), 0.5));
      if (b.colorful) b.rainbow(all, 0.95 * fade); else b.fill(all, b.dark(b.natural ? 0 : 0.35, 0.95 * fade));
      if (t < 0.09) b.circle([0, 0], 34 * out(t / 0.09), `rgba(255,255,255,${0.45 * (1 - t / 0.09)})`);
      const flight = t / 0.42;
      for (let i = 0; i < 9; i++) {
        b.paint(i); const angle = d.roll(0.15, PI - 0.15), speed = d.roll(60, 125), s = d.roll(2.2, 4.8), spin = d.roll(-7, 7), corners = [0, 1, 2, 3, 4].map((k) => polar(k / 5 * TAU, s * d.roll(0.7, 1.15))); if (flight >= 1) continue;
        const a = 1 - b.ramp(0.8, 1, flight); b.placed([cos(angle) * speed * flight, sin(angle) * speed * 1.25 * flight - 150 * flight * flight], spin * flight, 1, () => b.fill(b.shape(corners), b.natural ? `rgba(140,107,82,${a})` : b.light(0.15, a), b.dark(0.2, 0.8 * a), 0.7));
      }
      const dust = t / 0.5;
      for (let i = 0; i < 10; i++) { const angle = i / 10 * TAU + d.roll(-0.2, 0.2), far = d.roll(24, 52), s = d.roll(7, 13); if (dust < 1) b.circle(polar(angle, 6 + far * out(dust)), s * (0.5 + 0.7 * dust), `rgba(184,161,135,${0.3 * (1 - dust)})`); }
    },
    shockwave(b) {
      const d = b.dice(), e = out(b.t), a = 1 - b.t; b.circle([0, 0], 86 * e, b.light(0.2, 0.16 * a));
      if (b.colorful) b.rainbowRing(88 * e, 13 * a * a + 1, 0.85 * a); else b.ring([0, 0], 88 * e, 13 * a * a + 1, b.light(0, 0.75 * a));
      b.ring([0, 0], 88 * e - 4 * a, 3.5 * a, b.light(0.75, 0.95 * a)); b.ring([0, 0], 52 * e, 5 * a * a, b.light(0.35, 0.6 * a));
      for (let i = 0; i < 14; i++) { const angle = (i + d.roll(-0.3, 0.3)) / 14 * TAU, far = d.roll(76, 112); b.paint(i); b.line(polar(angle, far * e * (0.62 + 0.3 * b.t)), polar(angle, far * e), 2.6 * a, b.light(0.15, a)); }
      b.circle([0, 0], 20 * (1 - b.ramp(0, 0.35)), b.light(0.8, 0.9));
    },
    splash(b) {
      const d = b.dice(), { c, t } = b;
      for (let i = 0; i < 2; i++) { const own = b.ramp(i * 0.16, 0.7 + i * 0.16); b.paint(i); c.save(); c.scale(1, 0.42); b.ring([0, 0], 10 + 48 * out(own), 4 * (1 - own), b.light(0.1, 1 - own)); c.restore(); }
      for (let i = 0; i < 15; i++) {
        b.paint(i); const angle = PI * (0.14 + 0.72 * i / 14) + d.roll(-0.1, 0.1), speed = d.roll(95, 175), s = d.roll(2.6, 5.4), a = 1 - b.ramp(0.7, 1);
        b.placed([cos(angle) * speed * t, sin(angle) * speed * t - 185 * t * t], atan2(sin(angle) * speed - 370 * t, cos(angle) * speed) - PI / 2, 1, () => { // the tip trails behind
          b.fill(() => { c.moveTo(0, -s * 2.1); c.bezierCurveTo(s * 0.5, -s, s * 1.5, s, 0, s); c.bezierCurveTo(-s * 1.5, s, -s * 0.5, -s, 0, -s * 2.1); }, b.light(0.1, a), b.dark(0.25, 0.5 * a), 0.5); b.circle([-s * 0.25, s * 0.2], s * 0.26, `rgba(255,255,255,${0.85 * a})`);
        });
      }
    },
    lightning(b) {
      const d = b.dice(), { t } = b, a = 1 - b.ramp(0.45, 1), flicker = t >= 0.2 && t < 0.28 ? 0.35 : 1;
      const bolt = (from, to, steps, jitter) => Array.from({ length: steps + 1 }, (_, n) => { const k = n / steps, sway = n === 0 || n === steps ? 0 : d.roll(-jitter, jitter); return [from[0] + (to[0] - from[0]) * k + sway, from[1] + (to[1] - from[1]) * k]; });
      const main = bolt([d.roll(-24, 24), 122], [0, 0], 7, 13), lines = [[main, 4.2]];
      for (const i of [2, 3, 5]) { const p = main[i], end = [p[0] + d.roll(18, 40) * (d.next() < 0.5 ? -1 : 1), p[1] - d.roll(20, 36)]; lines.push([bolt(p, end, 3, 5), 2]); }
      for (const [width, white, alpha] of [[3.6, 0, 0.35 * a * flicker], [1.9, 0.1, 0.95 * a * flicker], [0.8, 0.88, a * flicker]]) lines.forEach(([line, w], i) => { b.paint(i); b.stroke(line, w * width * (1 - 0.4 * t), b.light(white, alpha)); });
      b.circle([0, 0], 30 * (1 - b.ramp(0, 0.4)), b.light(0.6, 0.5));
      for (let i = 0; i < 9; i++) { b.paint(i); const angle = d.roll(0, TAU), far = d.roll(26, 58) * out(t); b.line(polar(angle, far * 0.7), polar(angle, far), 2 * a, b.light(0.3, a)); }
    },
    sparks(b) {
      const d = b.dice(), { t } = b; b.circle([0, 0], 16 * (1 - b.ramp(0, 0.3)), b.light(0.8, 0.9));
      for (let i = 0; i < 22; i++) {
        b.paint(i); const angle = (i + d.roll(-0.4, 0.4)) / 22 * TAU, speed = d.roll(50, 118), life = d.roll(0.6, 1), white = d.roll(0, 0.6); if (t >= life) continue;
        const own = t / life, far = speed * out(own), drop = 26 * own * own, head = polar(angle, far), tail = polar(angle, far * (0.68 + 0.25 * own));
        for (const [width, color] of [[3.4 * (1 - own * 0.7), b.light(0, 1 - own * own)], [1.4 * (1 - own * 0.7), b.light(0.55 + white / 2, 1 - own * own)]]) b.line([tail[0], tail[1] - drop * 0.8], [head[0], head[1] - drop], width, color);
      }
    },
    stars(b) {
      const d = b.dice(), { t } = b, star = b.shape(Array.from({ length: 10 }, (_, i) => polar(i / 10 * TAU + PI / 2, i % 2 ? 4.4 : 10)));
      for (let i = 0; i < 9; i++) { b.paint(i); const angle = (i + d.roll(-0.25, 0.25)) / 9 * TAU, far = d.roll(42, 88), s = d.roll(0.5, 1.15), spin = d.roll(-4, 4), p = polar(angle, far * out(t)), a = 1 - b.ramp(0.6, 1); b.placed([p[0], p[1] - 14 * t * t], spin * t, s * min(1, 0.3 + t * 6) * (1 - 0.5 * b.ramp(0.6, 1)), () => b.fill(star, b.light(i % 3 ? 0 : 0.5, a), b.dark(0.3, 0.75 * a), 0.9)); }
    },
    hearts(b) {
      const d = b.dice(), { c, t } = b, heart = () => { c.moveTo(0, -9); c.bezierCurveTo(-17, 3, -8, 15, 0, 5); c.bezierCurveTo(8, 15, 17, 3, 0, -9); };
      for (let i = 0; i < 7; i++) {
        b.paint(i); const start = i * 0.05, own = b.ramp(start, start + 0.7), x = d.roll(-40, 40), high = d.roll(58, 108), s = d.roll(0.65, 1.25), sway = d.roll(0, 6); if (own <= 0 || own >= 1) continue;
        const a = 1 - b.ramp(0.6, 1, own); b.placed([x * out(own) + sin(own * 7 + sway) * 5, high * out(own * 0.85)], sin(own * 7 + sway) * 0.25, s * min(1, own * 6), () => { b.fill(heart, b.light(i % 3 === 1 ? 0.35 : 0, a), `rgba(255,255,255,${0.85 * a})`, 1); b.circle([-4, 4.5], 1.9, `rgba(255,255,255,${0.7 * a})`); });
      }
    },
    confetti(b) {
      const d = b.dice(), { c, t } = b;
      for (let i = 0; i < 30; i++) {
        const angle = d.roll(0.18, PI - 0.18), speed = d.roll(80, 215), w = d.roll(4, 7), h = d.roll(3, 5), spin = d.roll(-9, 9), flip = d.roll(6, 16), drag = (1 - exp(-2.6 * t)) / 2.6 * 1.25, a = 1 - b.ramp(0.72, 1);
        const color = b.natural || b.colorful ? b.palette(i, a) : i % 2 ? b.dark(i % 5 * 0.08, a) : b.light(i % 5 * 0.17, a), tall = max(0.8, h * abs(cos(flip * t)));
        b.placed([cos(angle) * speed * drag, sin(angle) * speed * drag - 105 * t * t], spin * t, 1, () => { c.fillStyle = color; c.beginPath(); if (i % 4) c.rect(-w / 2, -tall / 2, w, tall); else c.ellipse(0, 0, w / 2, tall / 2, 0, 0, TAU); c.fill(); });
      }
    },
    swirl(b) { // streamers that corkscrew away from the click, with specks between them
      const d = b.dice(), { t } = b;
      for (let i = 0; i < 20; i++) {
        const angle = d.roll(0, TAU), far = d.roll(30, 112), s = d.roll(1.3, 2.9), spin = d.roll(-9, 9), life = d.roll(0.65, 1); if (t >= life) continue;
        const p = polar(angle, far * out(t / life)), a = 1 - b.ramp(0.6, 1, t / life); b.paint(i, PALETTE);
        b.placed([p[0], p[1] - 18 * t * t], spin * t, 1, () => { if (i % 2) b.fill(b.shape([[-s, -s * 0.7], [s, -s * 0.7], [s, s * 0.7], [-s, s * 0.7]]), b.light(0, a)); else b.circle([0, 0], s, b.light(0.1, a)); });
      }
      for (let i = 0; i < 8; i++) {
        const angle = (i + d.roll(-0.35, 0.35)) / 8 * TAU, far = d.roll(62, 100), loop = d.roll(8, 14), turns = d.roll(2.2, 3.4) * (d.next() < 0.5 ? -1 : 1), bend = d.roll(-0.7, 0.7), life = d.roll(0.75, 1), width = d.roll(3, 4.8); if (t >= life) continue;
        const at = (u) => { const r = loop * min(1, u * 3), p = polar(angle + bend * u, far * u), q = polar(angle + turns * TAU * u, r), s = polar(angle, r); return [p[0] + q[0] - s[0], p[1] + q[1] - s[1]]; };
        const own = t / life, head = 1 - pow(1 - own, 2), tail = max(0, head - 0.5 * (1 - b.ramp(0.55, 1, own))), a = 1 - b.ramp(0.75, 1, own); if (head - tail <= 0.004) continue;
        const path = Array.from({ length: 49 }, (_, k) => at(head - (head - tail) * k / 48)); b.paint(i, PALETTE); b.fill(wedge(b, path, width), b.light(0, a)); b.circle(path[0], width * 0.62, b.light(0.3, a));
      }
    },
    petals(b) {
      const d = b.dice(), { c, t } = b, petal = () => { c.moveTo(0, -8); c.bezierCurveTo(-8, -3, -7, 6, -2.4, 8); c.lineTo(0, 5.6); c.lineTo(2.4, 8); c.bezierCurveTo(7, 6, 8, -3, 0, -8); }; // with the notch of a cherry blossom
      for (let i = 0; i < 12; i++) {
        b.paint(i); const angle = (i + d.roll(-0.3, 0.3)) / 12 * TAU, far = d.roll(26, 72), s = d.roll(0.6, 1.1), sway = d.roll(0, 6), turn = d.roll(0, 6), p = polar(angle, far * out(t * 1.6)), a = 1 - b.ramp(0.6, 1);
        b.placed([p[0] + sin(t * 8 + sway) * 9 * t, p[1] + 14 * out(t * 2) - 58 * t * t], turn + sin(t * 6 + sway) * 0.9, s, () => { c.scale(0.55 + 0.45 * abs(cos(t * 6 + sway)), 1); b.fill(petal, b.light(i % 2 ? 0.35 : 0, a), b.dark(0.18, 0.55 * a), 0.5); b.line([0, -6], [0, 1], 0.8, b.dark(0.15, 0.5 * a)); });
      }
    },
    leaves(b) { scatter(b, 13, [34, 86], [0.65, 1.2], GREENS, (a) => b.placed([0, -9], 0, 1, () => leaf(b, 18, a))); },
    maple(b) {
      const half = [[0, 12], [2.2, 7.8], [4.4, 8.8], [3.4, 2.8], [6.3, 5.8], [7.1, 4.1], [10.4, 4.8], [9.3, 1.7], [11, 0.5], [5.6, -4], [6.2, -6], [0.5, -5.2]], path = b.shape([...half, ...half.slice(1).reverse().map(([x, y]) => [-x, y])]);
      scatter(b, 10, [34, 84], [0.65, 1.15], ['D9482B', 'F08A24', 'E9B22F', 'B8321F'], (a) => { b.line([0, -5], [0.8, -12], 1.3, b.dark(0.25, a)); b.fill(path, b.light(0, a), b.dark(0.3, 0.65 * a), 0.6); for (const p of [[0, 8], [7, 3.2], [-7, 3.2], [4, -3.8], [-4, -3.8]]) b.line([0, -4.6], p, 0.7, b.dark(0.3, 0.6 * a)); });
    },
    twigs(b) { // whole twigs, with a few leaves that came off
      scatter(b, 6, [26, 80], [0.5, 0.8], GREENS.slice().reverse(), (a) => b.placed([0, -7], 0, 1, () => leaf(b, 14, a)));
      const d = b.dice(), { t } = b; d.next(); const a = 1 - b.ramp(0.68, 1), late = b.ramp(0.35, 1);
      for (let i = 0; i < 5; i++) {
        const angle = (i + d.roll(-0.25, 0.25)) / 5 * TAU + 0.3, far = d.roll(42, 62), s = d.roll(0.8, 1.1), spin = d.roll(-0.9, 0.9), bow = d.roll(-5, 5), p = polar(angle, far * out(t * 1.6)), stem = (u) => [bow * 4 * u * (1 - u), -20 + 38 * u]; b.paint(i, GREENS);
        b.placed([p[0], p[1] - 38 * late * late], angle - PI / 2 + spin * t * 1.6, s * min(1, 0.2 + t * 6), () => {
          b.stroke([0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => stem(k / 8)), 1.8, b.natural ? `rgba(115,82,51,${a})` : b.dark(0.45, a));
          for (let n = 0; n < 6; n++) b.placed(stem(0.24 + n * 0.13), (n % 2 ? -1 : 1) * 0.95, 1, () => leaf(b, 14 - n * 0.9, a)); b.placed(stem(1), 0, 1, () => leaf(b, 12, a));
        });
      }
    },
    bubbles(b) {
      const d = b.dice();
      for (let i = 0; i < 11; i++) {
        b.paint(i); const start = d.roll(0, 0.22), life = d.roll(0.5, 0.76), x = d.roll(-46, 46), high = d.roll(48, 106), s = d.roll(4, 11), sway = d.roll(0, 6), own = b.ramp(start, start + life); if (own <= 0 || own >= 1) continue;
        const p = [x * out(own) + sin(own * 8 + sway) * 4, high * own], burst = b.ramp(0.88, 1, own);
        if (burst > 0) { for (let k = 0; k < 6; k++) { const q = polar(k / 6 * TAU, s * (1 + 0.5 * burst)); b.circle([p[0] + q[0], p[1] + q[1]], 1.4 * (1 - burst) + 0.3, b.light(0, 1 - burst)); } continue; }
        const r = s * min(1, own * 5); b.circle(p, r, b.light(0.5, 0.28)); b.ring(p, r, 1.7, b.light(0, 0.95)); b.ring(p, r - 1.2, 0.7, b.light(0.8, 0.8)); b.circle([p[0] - r * 0.38, p[1] + r * 0.38], r * 0.22, 'rgba(255,255,255,0.95)');
      }
    },
    poof(b) {
      const d = b.dice(), { t } = b, a = 1 - b.ramp(0.55, 1), puffs = Array.from({ length: 10 }, (_, i) => { const angle = (i + d.roll(-0.3, 0.3)) / 10 * TAU; return [polar(angle, 10 + d.roll(26, 46) * out(t)), d.roll(10, 17) * (0.55 + 0.75 * out(t)) * (1 - b.ramp(0.35, 1))]; });
      const each = (f) => puffs.forEach(([p, r], i) => { b.paint(i); f(p, r); });
      each((p, r) => b.circle(p, r + 1.3 * min(1, r), b.dark(0.35, 0.75 * a))); each((p, r) => b.circle(p, r, b.light(0.1, a))); each((p, r) => b.circle([p[0] - r * 0.18, p[1] + r * 0.2], r * 0.7, b.light(0.65, a)));
    },
    paws(b) {
      const d = b.dice(), { c, t } = b, press = 1.35 - 0.35 * out(t / 0.12), a = 1 - b.ramp(0.55, 1);
      b.placed([0, 0], d.roll(-0.35, 0.35), press * 1.5, () => {
        const print = () => { c.moveTo(0, 2); c.bezierCurveTo(-5, 2, -9.5, -4, -8.5, -8); c.bezierCurveTo(-7.5, -12.5, -3, -9.5, 0, -9.5); c.bezierCurveTo(3, -9.5, 7.5, -12.5, 8.5, -8); c.bezierCurveTo(9.5, -4, 5, 2, 0, 2); c.closePath(); for (const [x, y, turn] of [[-10, 1.5, 0.45], [-4, 8, 0.12], [4, 8, -0.12], [10, 1.5, -0.45]]) { c.moveTo(x + 2.7 * cos(turn), y + 2.7 * sin(turn)); c.ellipse(x, y, 2.7, 3.8, turn, 0, TAU); } };
        b.fill(print, b.light(0, 0.92 * a), `rgba(255,255,255,${0.7 * a})`, 0.8); if (b.colorful) b.rainbow(print, a);
      });
      b.ring([0, 0], 22 + 22 * out(t / 0.4), 2.4 * (1 - b.ramp(0, 0.4)), b.light(0.3, 0.6 * (1 - b.ramp(0, 0.4))));
    },
  };

  /** The picture in the picker: those that rise stand lower, the small ones are shown larger. */
  function portrait(data, hex, side) {
    const canvas = document.createElement('canvas'), c = canvas.getContext('2d'), id = data.id; canvas.width = canvas.height = side * 2; c.scale(2, 2);
    if (id === 'none') { c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 2; c.beginPath(); c.arc(side / 2, side / 2, side * 0.2, 0, TAU); c.moveTo(side * 0.38, side * 0.62); c.lineTo(side * 0.62, side * 0.38); c.stroke(); return canvas.toDataURL(); }
    const zoom = ['ring', 'paws'].includes(id) ? 58 : ['rays', 'ticks', 'dots', 'pop'].includes(id) ? 88 : 150;
    c.translate(side / 2, ['splash', 'lightning', 'hearts', 'confetti', 'bubbles'].includes(id) ? side * 0.8 : side / 2); draw(c, id, data.at, 11, hex, side / zoom, data); return canvas.toDataURL();
  }

  /** Small canvases that open where the mouse was clicked. Whoever clicks faster than the effects end loses the oldest. */
  function player(parent, limit = 6) {
    const all = [];
    return {
      get playing() { return all.filter((e) => e.live).length; },
      click(data, x, y, hex, size, opacity, now, ground = 1, above = 9e6) {
        if (!data || data.id === 'none') return;
        let e = all.find((q) => !q.live); if (!e && all.length < limit) { e = { canvas: document.createElement('canvas') }; e.canvas.className = 'effect'; parent.append(e.canvas); all.push(e); }
        e = e || all.reduce((a, q) => (q.start < a.start ? q : a)); const half = Math.ceil(REACH * size), k = window.devicePixelRatio || 1;
        Object.assign(e, { data, hex, size, half, k, start: now, live: true, seed: floor(Math.random() * 4294967296) }); e.canvas.width = e.canvas.height = Math.ceil(2 * half * k);
        Object.assign(e.canvas.style, { width: 2 * half + 'px', height: 2 * half + 'px', left: x - half + 'px', top: y - half + 'px', opacity, zIndex: data.ground ? ground : above, display: 'block' });
      },
      step(now) {
        for (const e of all) {
          if (!e.live) continue; const t = (now - e.start) / e.data.seconds, c = e.canvas.getContext('2d'); if (t >= 1) { e.live = false; e.canvas.style.display = 'none'; continue; }
          c.setTransform(e.k, 0, 0, e.k, 0, 0); c.clearRect(0, 0, 2 * e.half, 2 * e.half); c.translate(e.half, e.half); draw(c, e.data.id, max(0, t), e.seed, e.hex, e.size, e.data);
        }
      },
    };
  }
  return { draw, portrait, player, COLORFUL, REACH, names: Object.keys(ART) };
})();
