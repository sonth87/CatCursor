'use strict';
/* What the app does with the toys, the cones and the leaves, as in LooseToys.swift: for the tests, which have no app. World(scale) -> { more, hear, tick } */
(function (g) {
  const NAMES = ['ball', 'bone', 'disc', 'pearl', 'mousie', 'rope'], SE = 0.374607;
  let seed = Number(process.env.WORLD_SEED || 5); const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // the same every time
  g.World = (u = 1, box = { l: 1e5, t: 1e5, r: 1e5 + 1512, b: 1e5 + 900 }) => {
    const toys = {}, cones = [], leaves = [], stand = {}, log = [], used = {}; let id = 0; // used: the wheel, the tyre, the fire, and for how much longer
    const W = { toys, cones, leaves, stand, log, used, tint: '#C23A54',
      put(n, x, y, o) { toys[n] = Object.assign({ x, y, h: 0, vx: 0, vy: 0, up: 0, st: 0, by: -1, age: 0 }, o); return toys[n]; },
      row(x, y, n = 4, gap = 150) { cones.length = 0; for (let i = 0; i < n; i++) cones.push({ x: x + (i - (n - 1) / 2) * gap * u, y, down: 0 }); },
      more() { return Object.assign({ tint: W.tint, toys: Object.entries(toys).map(([n, q]) => [n, q.x, q.y, q.h, q.vx, q.vy, q.up, q.st, q.by]), cones: cones.map((c) => [c.x, c.y, c.down > 0 ? 1 : 0]), leaves: leaves.map((l) => [l.id, l.x, l.y, l.h]) }, stand); },
      again(l) { l.life = Math.max(l.life, Math.min(3, 14 - l.age)); },
      hear(who, [a, b, c, d]) {
        if (a === 0) return; const mine = Object.entries(toys).find(([, q]) => q.st === 2 && q.by === who);
        if (a > 0) { const l = leaves.find((q) => q.id === a); if (l) { log.push(who + ' hits a leaf'); Object.assign(l, { vx: b, vy: c, up: d, h: Math.max(l.h, 0.5) }); W.again(l); } }
        else if (a === -3) { const n = NAMES[b], q = toys[n]; if (!q || q.st === 1 || q.st === 3 || q.st === 2 && q.by !== who) return; if (q.st !== 2) log.push(who + ' takes ' + n); Object.assign(q, { st: 2, by: who, x: c, y: d, h: 20 * u, vx: 0, vy: 0, up: 0, age: 0 }); }
        else if (a === -4 && mine) { log.push(who + ' lets go of ' + mine[0]); Object.assign(mine[1], { st: 0, by: -1, vx: b, vy: c, up: d }); }
        else if (a === -5 && mine) { log.push(who + ' buries it'); Object.assign(mine[1], { st: 3, by: -1, x: c, y: d, h: 0 }); }
        else if (a === -6) { const q = toys[NAMES[b]]; if (q && q.st === 3) { log.push(who + ' digs it up'); Object.assign(q, { st: 0, up: 230 * u, h: 1 }); } }
        else if (a === -7) { const q = cones[b]; if (q && !q.down) { log.push(who + ' knocks a cone over'); q.down = 18; q.vx = c; q.vy = d; } }
        else if (a === -11) { const n = ['wheel', 'tyre', 'campfire', 'feather', 'tower'][b]; if (!(used[n] > 0)) log.push(who + ' uses the ' + n); used[n] = 0.45; }
        else if (a === -9) { log.push('leaves fly'); for (let i = 0; i < b && leaves.length < 12; i++) leaves.push({ id: ++id, x: c, y: d, h: 30 * u, vx: 200 * (chance() - 0.5), vy: 90 * (chance() - 0.5), up: 200 + 250 * chance(), life: 8, age: 0 }); }
      },
      tick(dt) {
        for (const n in used) used[n] = Math.max(0, used[n] - dt); const P = toys.pearl; if (P) P.age += dt; // it hangs in the air, and slows down there
        for (const n in toys) {
          const q = toys[n]; if (q.st === 2 && (n === 'pearl' ? q.age : (q.age += dt)) > 0.5) Object.assign(q, { st: 0, by: -1 }); if (q.st) continue; if (n === 'pearl') { const k = Math.exp(-dt * 1.1); q.vx *= k; q.vy *= k; q.up += ((58 * u + 6 * Math.sin(q.age * 2) - q.h) * 5 - q.up) * (1 - Math.exp(-dt / 0.25)); q.h += q.up * dt; q.x += q.vx * dt; q.y += q.vy * dt; for (const [c, v, lo, hi] of [['x', 'vx', box.l + 16, box.r - 16], ['y', 'vy', box.t + 60, box.b - 14]]) if (q[c] < lo || q[c] > hi) { q[c] = Math.min(hi, Math.max(lo, q[c])); q[v] *= -0.6; } continue; } const air = q.h > 0 || q.up > 0;
          if (air) { if (n === 'disc') q.up += (-80 * (0.6 + 0.4 * u) - q.up) * (1 - Math.exp(-dt / 0.7)); else q.up -= 1500 * dt; q.h += q.up * dt; if (q.h <= 0) { q.h = 0; q.up = n === 'ball' && q.up < -130 ? -0.6 * q.up : 0; } }
          const k = Math.exp(-dt * (air ? (n === 'disc' ? 0.85 : 0.35) : n === 'ball' ? 1 : 5)); q.vx *= k; q.vy *= k; q.x += q.vx * dt; q.y += q.vy * dt; if (Math.hypot(q.vx, q.vy) < 4) q.vx = q.vy = 0;
          for (const [c, v, lo, hi] of [['x', 'vx', box.l + 16, box.r - 16], ['y', 'vy', box.t + 60, box.b - 14]]) if (q[c] < lo || q[c] > hi) { q[c] = Math.min(hi, Math.max(lo, q[c])); q[v] *= -0.6; }
        }
        const M = toys.mousie; if (M) { // wound up: one to three eights, then a rest, as in LooseToys.swift
          if (M.st || M.h > 0 || M.up > 0 || !M.run && (M.vx || M.vy)) { M.run = null; M.wait = 2.5; } else if (!M.run) { if ((M.wait = (M.wait ?? 2.5) - dt) <= 0) M.run = { x: M.x, y: M.y, t: 0, laps: 1 + Math.floor(chance() * 3) }; } else {
            const r = M.run, k = Math.min(1, (r.t += dt) / (4.6 * r.laps)), a = 2 * Math.PI * k * r.laps, x = Math.min(box.r - 16, Math.max(box.l + 16, r.x + 128 * u * Math.sin(a))), y = Math.min(box.b - 14, Math.max(box.t + 60, r.y + 42 * u * Math.sin(2 * a)));
            M.vx = (x - M.x) / dt; M.vy = (y - M.y) / dt; M.x = x; M.y = y; if (k >= 1) { M.run = null; M.vx = M.vy = 0; M.wait = 5 + 6 * chance(); }
          } }
        for (const c of cones) c.down = Math.max(0, c.down - dt);
        for (const l of leaves) { l.life -= dt; l.age += dt; if (l.h > 0) { l.up += (-72 - l.up) * (1 - Math.exp(-dt / 0.3)); l.h = Math.max(0, l.h + l.up * dt); l.x += l.vx * dt; l.y += l.vy * dt; } } for (let i = leaves.length; i--;) if (leaves[i].life < 0) leaves.splice(i, 1);
      } };
    return W;
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
