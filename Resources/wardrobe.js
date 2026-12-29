/* Things to wear: fruit, small friends, hats, glasses. Each is a handful of solids placed on the head, projected with the
 * camera of the animal and painted over it, so the same tangerine fits a cat, a capybara and an octopus.
 *
 *   CatWardrobe.has(name); CatWardrobe.draw(ctx, name, wearer, 'behind' | 'front')
 *   wearer: { O, X, Y, Z  the middle of the head and its axes (X its left, Y up, Z ahead), skull [x, y, z], eye { az, el, r },
 *             col, t seconds, speed, depth(u, v), edge { colour, width } }
 * The pass behind paints the pale sticker edge (the animal covers what lies over it) and all that the head hides. */
(function (g) {
  'use strict';
  const { sin, cos, PI, max, min, hypot, sqrt, abs, atan2 } = Math, TAU = PI * 2, Rig = g.CatRig || (typeof require === 'function' ? require('./rig.js') : null);
  const SE = sin(Rig.ELEVATION), CE = cos(Rig.ELEVATION);
  const V = (x, y, z) => ({ x, y, z }), flat = (p) => [p.x, p.z * SE - p.y * CE, p.z * CE + p.y * SE];
  const rgb = (h) => { h = String(h).replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) || 0); };
  const tone = (h, k) => '#' + rgb(h).map((c) => Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k).toString(16).padStart(2, '0')).join('');

  // a place with axes and a size of its own; everything is built in such places
  function place(O, X, Y, Z, s) {
    const F = { O, X, Y, Z, s,
      at: (x, y, z) => V(O.x + (X.x * x + Y.x * y + Z.x * z) * s, O.y + (X.y * x + Y.y * y + Z.y * z) * s, O.z + (X.z * x + Y.z * y + Z.z * z) * s),
      dir: (x, y, z) => V(X.x * x + Y.x * y + Z.x * z, X.y * x + Y.y * y + Z.y * z, X.z * x + Y.z * y + Z.z * z),
      // moved, then turned: yaw to its left, pitch nose down, roll to its left
      sub(x, y, z, yaw = 0, pitch = 0, roll = 0, k = 1) {
        const a = cos(yaw), b = sin(yaw), c = cos(pitch), d = sin(pitch), e = cos(roll), f = sin(roll);
        const m = (p, q, r) => { const [p1, q1] = [p * e + q * f, -p * f + q * e], [q2, r2] = [q1 * c - r * d, q1 * d + r * c]; return F.dir(p1 * a + r2 * b, q2, -p1 * b + r2 * a); };
        return place(F.at(x, y, z), m(1, 0, 0), m(0, 1, 0), m(0, 0, 1), s * k);
      } };
    return F;
  }

  function painter(w) {
    const groups = []; let G = null;
    const add = (part) => { G.parts.push(part); return part; };
    const P = {
      // parts of one group melt together; groups lie over each other by depth plus bias
      group(bias = 0, o = {}) { groups.push((G = Object.assign({ parts: [], bias }, o))); return P; },
      ball(F, x, y, z, r, col, o = {}) {
        const [a, b, c] = Array.isArray(r) ? r : [r, r, r], m = flat(F.at(x, y, z)), k = [flat(mul(F.X, a * F.s)), flat(mul(F.Y, b * F.s)), flat(mul(F.Z, c * F.s))];
        let A = 0, B = 0, D = 0, h = 0; for (const [u, v, d] of k) { A += u * u; B += u * v; D += v * v; h += d * d; }
        const q = sqrt((A - D) * (A - D) / 4 + B * B), rx = sqrt((A + D) / 2 + q), ry = sqrt(max(0.01, (A + D) / 2 - q)), rot = atan2(2 * B, A - D) / 2;
        const path = (c2, e) => { c2.beginPath(); c2.ellipse(m[0], m[1], rx + e, ry + e, rot, 0, TAU); };
        const part = add({ path, m, col, z: m[2], near: m[2] + sqrt(h), r: max(rx, ry), o, marks: [] });
        // a mark on its skin, towards (dx, dy, dz)
        part.mark = (dx, dy, dz, mr, mcol, oo = {}) => { const l = hypot(dx, dy, dz), n = [dx / l, dy / l, dz / l], N = F.dir(n[0] / a, n[1] / b, n[2] / c), f = (N.y * SE + N.z * CE) / hypot(N.x, N.y, N.z), p = flat(F.at(x + n[0] * a, y + n[1] * b, z + n[2] * c)), nu = N.x, nv = N.z * SE - N.y * CE; if (f > 0.02) part.marks.push({ p, f, rot: atan2(nv, nu), r: mr * F.s, col: mcol, o: oo }); return part; };
        return part;
      },
      // a block standing on y, narrower above by the share `slim`
      block(F, x, y, z, w2, h, l2, col, o = {}) {
        const k = 1 - (o.slim || 0), at = (sx, sy, sz) => flat(F.at(x + sx * w2 * (sy ? k : 1), y + sy * h, z + sz * l2 * (sy ? k : 1))), top = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => at(a, 1, b)), H = hull(top.concat([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => at(a, 0, b)))), m = flat(F.at(x, y + h / 2, z));
        const poly = (L) => (c2) => { c2.beginPath(); L.forEach((v, i) => (i ? c2.lineTo(v[0], v[1]) : c2.moveTo(v[0], v[1]))); c2.closePath(); };
        return add({ path: poly(H), poly: true, m, col, z: m[2], near: m[2] + max(w2, l2) * F.s * 0.8, r: max(w2, l2) * F.s, o, marks: [], lid: { path: poly(top), col: tone(col, 0.14) } });
      },
      // a round body with straight sides: a cone, a drum, a brim
      drum(F, a, b, ra, rb, col, o = {}) {
        const ax = sub(b, a), l = hypot(ax.x, ax.y, ax.z) || 1, n = mul(ax, 1 / l), h = abs(n.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0), p = unit(cross(h, n)), q = cross(n, p);
        const ring = (c, r) => Array.from({ length: 28 }, (_, i) => { const t = i / 28 * TAU; return flat(F.at(c.x + (p.x * cos(t) + q.x * sin(t)) * r, c.y + (p.y * cos(t) + q.y * sin(t)) * r, c.z + (p.z * cos(t) + q.z * sin(t)) * r)); });
        const A = ring(a, ra), B = ring(b, rb), H = hull(A.concat(B)), N = F.dir(n.x, n.y, n.z), up = N.y * SE + N.z * CE > 0, m = flat(F.at((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2));
        const poly = (L) => (c2) => { c2.beginPath(); L.forEach((v, i) => (i ? c2.lineTo(v[0], v[1]) : c2.moveTo(v[0], v[1]))); c2.closePath(); };
        const part = add({ path: poly(H), poly: true, m, col, z: m[2], near: m[2] + max(ra, rb) * F.s * 0.8, r: max(ra, rb) * F.s, o, marks: [], lid: { path: poly(up ? B : A), col: o.lid || tone(col, 0.12) } });
        if (o.noLid) part.lid = null;
        part.mark = (t, s, mr, mcol, oo = {}) => { const r = ra + (rb - ra) * s, d = V(p.x * cos(t) + q.x * sin(t), p.y * cos(t) + q.y * sin(t), p.z * cos(t) + q.z * sin(t)), D = F.dir(d.x, d.y, d.z), f = D.y * SE + D.z * CE, v = flat(F.at(a.x + ax.x * s + d.x * r, a.y + ax.y * s + d.y * r, a.z + ax.z * s + d.z * r)); if (f > 0.02) part.marks.push({ p: v, f, rot: atan2(D.z * SE - D.y * CE, D.x), r: mr * F.s, col: mcol, o: oo }); return part; };
        return part;
      },
      // the upper half of a ball: hats
      dome(F, x, y, z, [a, b, c], col, o = {}) {
        const pts = []; for (let j = 0; j < 6; j++) { const e = j / 5 * PI / 2; for (let i = 0; i < 24; i++) { const t = i / 24 * TAU; pts.push(flat(F.at(x + sin(t) * cos(e) * a, y + sin(e) * b, z + cos(t) * cos(e) * c))); } }
        const H = hull(pts), part = P.ball(F, x, y, z, [a, b, c], col, o); part.path = (c2) => { c2.beginPath(); H.forEach((v, i) => (i ? c2.lineTo(v[0], v[1]) : c2.moveTo(v[0], v[1]))); c2.closePath(); };
        return part;
      },
      rod(F, a, b, ra, rb, col, o = {}) {
        const p = flat(F.at(a.x, a.y, a.z)), q = flat(F.at(b.x, b.y, b.z)), A = ra * F.s, B = rb * F.s, t = atan2(q[1] - p[1], q[0] - p[0]), d = hypot(q[0] - p[0], q[1] - p[1]), k = d > abs(A - B) ? Math.acos((A - B) / d) : 0;
        const path = (c2, e) => { c2.beginPath(); if (!k) { const big = A > B ? p : q; c2.arc(big[0], big[1], max(A, B) + e, 0, TAU); return; } c2.arc(p[0], p[1], A + e, t + k, t - k + TAU); c2.arc(q[0], q[1], B + e, t - k, t + k); c2.closePath(); };
        return add({ path, m: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], col, z: (p[2] + q[2]) / 2, near: max(p[2] + A, q[2] + B), r: max(A, B), o, marks: [] });
      },
      // a piece of cloth: its edge as points of the world
      sheet(pts, col) {
        const L = pts.map((v) => flat(v)), z = L.reduce((s, v) => s + v[2], 0) / L.length, m = [L.reduce((s, v) => s + v[0], 0) / L.length, L.reduce((s, v) => s + v[1], 0) / L.length];
        return add({ path(c2) { c2.beginPath(); L.forEach((v, i) => (i ? c2.lineTo(v[0], v[1]) : c2.moveTo(v[0], v[1]))); c2.closePath(); }, poly: true, m, col, z, near: z + 6, r: 9, o: {}, marks: [], lid: null });
      },
      // a thread or wire through points
      line(F, pts, width, col, o = {}) {
        const L = pts.map((v) => flat(F.at(v.x, v.y, v.z))), W = width * F.s, m = L[L.length >> 1];
        return add({ L, W, col, m, z: L.reduce((s, v) => s + v[2], 0) / L.length, near: max(...L.map((v) => v[2])) + W, r: W, o, marks: [], path(c2) { c2.beginPath(); L.forEach((v, i) => (i ? c2.lineTo(v[0], v[1]) : c2.moveTo(v[0], v[1]))); if (o.closed) c2.closePath(); } });
      },
      paint(c, pass) {
        const hidden = (p, G2) => { if (G2.over || p.o.over) return false; const z = w.depth(p.m[0], p.m[1]); return p.near < z - 1.5; };
        c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
        if (pass === 'behind' && w.edge.width > 0.03) {
          c.fillStyle = c.strokeStyle = w.edge.colour;
          for (const g2 of groups) for (const p of g2.parts) { if (p.o.bare) continue; p.path(c, 0); c.lineWidth = (p.L ? p.W : 0) + 6.2 * w.edge.width + 2; c.stroke(); if (!p.L) c.fill(); }
        }
        for (const g2 of groups) g2.z = g2.bias + g2.parts.reduce((s, p) => s + p.z, 0) / (g2.parts.length || 1);
        for (const g2 of groups.sort((a, b) => a.z - b.z)) {
          const L = g2.parts.filter((p) => hidden(p, g2) === (pass === 'behind')).sort((a, b) => a.z + (a.o.lift || 0) - b.z - (b.o.lift || 0));
          for (const p of L) { if (p.o.bare) continue; c.strokeStyle = p.o.rim || tone(p.col, -0.42); p.path(c, 0); c.lineWidth = p.L ? p.W + 2 : 2; c.stroke(); }
          for (const p of L) {
            if (p.L) { c.strokeStyle = p.col; c.lineWidth = p.W; p.path(c, 0); if (p.o.glass) { c.fillStyle = p.o.glass; c.fill(); c.save(); c.globalAlpha *= 0.5; c.fillStyle = '#FFFFFF'; c.beginPath(); const k = p.L[0], q = p.L[12], r = hypot(k[0] - q[0], k[1] - q[1]) / 2; c.ellipse((k[0] + q[0]) / 2 - r * 0.3, (k[1] + q[1]) / 2 - r * 0.4, r * 0.34, r * 0.12, -0.5, 0, TAU); c.fill(); c.restore(); p.path(c, 0); } c.stroke(); if (p.o.shine) { c.strokeStyle = p.o.shine; c.lineWidth = p.W * 0.35; c.stroke(); } continue; }
            p.path(c, 0); c.fillStyle = p.col;
            if (!p.o.plain && c.createRadialGradient && p.r > 2) { const s = c.createRadialGradient(p.m[0] - p.r * 0.32, p.m[1] - p.r * 0.38, p.r * 0.1, p.m[0], p.m[1], p.r * 1.25); s.addColorStop(0, tone(p.col, 0.24)); s.addColorStop(0.45, p.col); s.addColorStop(1, tone(p.col, -0.2)); c.fillStyle = s; }
            c.fill();
            if (p.o.alphaFill) continue;
            if (p.lid) { p.lid.path(c); c.fillStyle = p.lid.col; c.fill(); }
            if (p.marks.length) { c.save(); p.path(c, 0); c.clip(); for (const k of p.marks) { c.fillStyle = k.col; c.beginPath(); c.ellipse(k.p[0], k.p[1], max(0.15, k.r * (k.o.round ? max(0.4, k.f) : k.f)), k.r * (k.o.tall || 1), k.rot, 0, TAU); c.fill(); if (k.o.star) { /* a glint in the eye */ c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(k.p[0] - k.r * 0.3, k.p[1] - k.r * 0.35, k.r * 0.36, 0, TAU); c.fill(); } } c.restore(); }
            if (p.o.gloss) { c.fillStyle = 'rgba(255,255,255,' + p.o.gloss + ')'; c.beginPath(); c.ellipse(p.m[0] - p.r * 0.36, p.m[1] - p.r * 0.36, p.r * 0.2, p.r * 0.13, -0.6, 0, TAU); c.fill(); }
          }
        }
        c.restore();
      },
    };
    return P;
  }
  const mul = (a, k) => V(a.x * k, a.y * k, a.z * k), sub = (a, b) => V(a.x - b.x, a.y - b.y, a.z - b.z), cross = (a, b) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x), unit = (a) => mul(a, 1 / (hypot(a.x, a.y, a.z) || 1));
  function hull(P) {
    P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (L) => { const h = []; for (const p of L) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
    return half(P).concat(half(P.reverse()));
  }
  const frac = (v) => v - Math.floor(v), ring = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * TAU, i));

  // ---------------------------------------------------------------- the things. T: the place on top of the crown, one unit of the cat's head
  const LEAF = '#5DAE4B', THINGS = {
    tangerine(P, T) {
      const F = T.sub(0, 0, 0, 0, 0, T.sway * 0.6); P.group(0, { over: true });
      const o = P.ball(F, 0, 7.4, 0, [10.6, 8.8, 10.6], '#F7941F', { gloss: 0.55 }); for (let i = 0; i < 16; i++) o.mark(sin(i * 2.4), cos(i * 1.7) * 0.8, cos(i * 2.4), 0.5, '#D9750C');
      P.group(6, { over: true }); P.rod(F, V(0, 15.4, 0), V(0.6, 18.4, 0), 1.3, 1, '#7A5A2E'); P.ball(F.sub(5, 17.6, 1.4, 0.3, 0.1, -0.35), 0, 0, 0, [5.6, 1, 2.9], LEAF);
    },
    duckling(P, T) {
      const t = T.t, F = T.sub(0, 0, -2, 0, 0, T.sway), H = F.sub(0, 14.6, 5.5, 0.35 * sin(t * 0.9), 0.06 * sin(t * 1.7), 0), y = '#FFD84A';
      P.group(0, { over: true }); P.ball(F, 0, 6, -1, [9.4, 7, 11], y); P.rod(F, V(0, 8.4, -9), V(0, 12.6, -14.5), 3.4, 1.2, y); const h = P.ball(H, 0, 1.4, 0, 7.4, y, { gloss: 0.4 });
      for (const s of [1, -1]) { h.mark(s * 0.62, 0.22, 0.75, 1.35, '#2A1D14', { star: true, round: true }); h.mark(s * 0.78, -0.2, 0.55, 1.5, '#FFA95E'); }
      P.group(2.5, { over: true }); P.ball(H, 0, -0.2, 8, [3.7, 1.5, 3.6], '#F58A1F');
      P.group(1, { over: true }); P.rod(H, V(0, 8, -1), V(0, 11.4, -2.6), 1, 0.4, y);
      for (const s of [1, -1]) { P.group(1); P.ball(F.sub(s * 8.8, 6.6, -2.5, 0, -0.2, s * (0.15 + 0.35 * max(0, sin(t * 7)) * T.lively)), 0, 0, 0, [2, 4.4, 6.6], '#F6C22E'); }
    },
    frog(P, T) {
      const F = T.sub(0, 0, 0, 0, 0, T.sway * 0.7), gr = '#7CC653', puff = 0.5 + 0.5 * sin(T.t * 3); P.group(0, { over: true });
      const b = P.ball(F, 0, 5.6, 0, [11.6, 7, 10], gr, { gloss: 0.4 }); for (const s of [1, -1]) { P.ball(F, s * 5.6, 12, 4.4, 4, gr).mark(s * 0.1, 0.2, 0.95, 2.6, '#FFFFFF', { round: true }).mark(s * 0.05, 0.22, 0.95, 1.7, '#221A16', { round: true, star: true }); P.ball(F, s * 9, 2.6, 7, [3.8, 2.4, 4.4], gr); b.mark(s * 0.75, -0.02, 0.66, 1.4, '#F5A8A0'); }
      P.group(4, { over: true }); P.ball(F, 0, 3.4, 7, [5.6, 2.2 + puff, 3 + puff], '#D9F0B4'); P.group(9); P.line(F, [-5, -2.5, 0, 2.5, 5].map((x) => V(x, 7 - (1 - x * x / 25) * 1.3, 9.4 - x * x * 0.05)), 0.9, '#3F7A2E', { bare: true });
    },
    snail(P, T) {
      const c = 1.4 * sin(T.t * 1.1), F = T.sub(0, 0, 0, 1.15, 0, T.sway * 0.4), sk = '#F2D3A2'; P.group(0, { over: true });
      P.rod(F, V(0, 2.4, -12 - c), V(0, 2.8, 8 + c), 1.8, 3.4, sk); P.rod(F, V(0, 3, 8 + c), V(0, 9, 12 + c), 3.4, 3.6, sk); for (const s of [1, -1]) { P.rod(F, V(s * 1.4, 11, 12.4 + c), V(s * 3, 17, 13.4 + c + sin(T.t * 2 + s)), 0.9, 0.8, sk); P.ball(F, s * 3, 17.6, 13.4 + c + sin(T.t * 2 + s), 1.5, '#3A2A20'); }
      P.group(3, { over: true }); P.ball(F, 0, 10.4, -2, [5.4, 8.6, 8.6], T.col, { gloss: 0.4 });
      for (const s of [1, -1]) if (F.dir(s, 0, 0).z * CE + F.dir(s, 0, 0).y * SE > 0.05) { P.group(12, { over: true }); P.line(F, Array.from({ length: 26 }, (_, i) => { const a = i * 0.5, r = 0.6 + i * 0.235; return V(s * 5.4 * sqrt(max(0, 1 - r * r / 74)), 10.4 + sin(a) * r, -2 + cos(a) * r); }), 1.1, tone(T.col, -0.4), { bare: true }); }
    },
    butterfly(P, T) {
      const f = 0.12 + 0.75 * abs(sin(T.t * (1.4 + 5 * T.lively))), F = T.sub(4, 4, 5, 0.6, 0.35, 0); for (const s of [1, -1]) { P.group(0, { over: true }); const W = F.sub(0, 0, 0, 0, 0, -s * f); P.ball(W, s * 7, 0, 3.4, [6.8, 0.6, 5.6], T.col).mark(0, 1, 0, 2.2, tone(T.col, 0.65), { round: true }); P.ball(W, s * 5.4, 0, -4.8, [5, 0.6, 4.2], tone(T.col, 0.25)); }
      P.group(5, { over: true }); P.rod(F, V(0, 0.4, -5.4), V(0, 0.8, 5), 1, 1.4, '#4A3528'); for (const s of [1, -1]) P.line(F, [V(0, 1, 5.6), V(s * 2, 3.4, 9), V(s * 3.4, 5, 10)], 0.8, '#4A3528', { bare: true });
    },
    sprout(P, T) {
      const b = T.sway + 0.12 * sin(T.t * 1.8), tip = V(-b * 14, 14, 0); P.group(0, { over: true }); P.rod(T, V(0, -1, 0), V(-b * 4, 7, 0), 1.7, 1.5, '#7CC653'); P.rod(T, V(-b * 4, 7, 0), tip, 1.5, 1.2, '#7CC653');
      for (const s of [1, -1]) { P.group(1, { over: true }); const L = T.sub(tip.x, tip.y, 0, 0.35, 0.55, s * -0.42 - b); P.ball(L, s * 7.4, 0.6, 0, [7.6, 1.2, 4.6], s > 0 ? '#6DBE46' : '#83CF58'); P.group(4, { over: true }); P.line(L, [V(s * 1, 1.4, 0), V(s * 12, 1.9, 0)], 0.7, '#4A9132', { bare: true }); }
    },
    flower(P, T) {
      const [a, b, c] = T.skull, F = T.head(a * 0.6, b * 0.78, c * 0.42).sub(0, 0, 0, 0.7, -0.75, 0, 1.2 * T.k); P.group(0);
      ring(5, (t) => P.ball(F, cos(t) * 6, sin(t) * 6, 1.4, [4.6, 4.6, 1.8], T.col)); P.group(4); P.ball(F, 0, 0, 2.6, [3.4, 3.4, 2.2], '#FFD24A', { gloss: 0.4 }); P.group(-3); for (const s of [0.6, 3.9]) P.ball(F.sub(cos(s) * 9.4, sin(s) * 9.4, 0, 0, 0, s), 0, 0, 0, [4.8, 2.3, 0.9], LEAF);
    },
    wreath(P, T) {
      const C = [T.col, '#FFFFFF', '#FFC94A', tone(T.col, 0.45)]; const F = T.sub(0, -3, -1, 0, -0.12, 0);
      ring(20, (t, i) => { const d = F.dir(sin(t), 0.55, cos(t)), over = { over: d.z * CE + d.y * SE > 0.12 }, R = 17.4, x = sin(t) * R, z = cos(t) * R * 0.93; if (i % 2) { P.group(-1, over); P.ball(F.sub(x, 1.4, z, t + (i % 4 ? 0.7 : -0.7), 0.3, 0), 0, 0, 1.4, [2.4, 1.2, 4.6], LEAF); } else { const q = F.sub(x, 1.4, z, t, -0.75, 0); P.group(2, over); ring(5, (u) => P.ball(q, cos(u) * 2.7, 1.2 + sin(u) * 2.7, 1.4, [2.3, 2.3, 1.2], C[(i / 2) % 4])); P.group(5, over); P.ball(q, 0, 1.2, 2.4, 1.5, (i / 2) % 4 === 2 ? '#C96F1C' : '#FFB52E'); } });
    },
    mushroom(P, T) {
      const F = T.sub(0, 0, 0, 0, 0, T.sway * 0.8); P.group(0, { over: true }); P.rod(F, V(0, 0, 0), V(0, 7, 0), 5.2, 4.4, '#FFF1DC');
      P.group(5, { over: true }); const c = P.ball(F, 0, 12, 0, [12.4, 7.6, 12.4], T.col, { gloss: 0.35 }); for (const [x, y, z, r] of [[0, 1, 0.25, 2.8], [0.8, 0.55, 0.5, 2.2], [-0.75, 0.6, 0.55, 2.4], [0.1, 0.35, 1, 2.1], [-0.5, 0.7, -0.75, 2.3], [0.7, 0.55, -0.7, 2.1], [-1, 0.2, -0.1, 1.8], [1, 0.12, 0.05, 1.7]]) c.mark(x, y, z, r, '#FFFFFF');
    },
    strawberry(P, T) {
      const F = T.sub(0, 0, 0, 0, 0.1, T.sway * 0.7); P.group(0, { over: true }); const b = P.ball(F, 0, 9, 0, [8.8, 9.6, 8.8], '#E8384A', { gloss: 0.5 }); P.rod(F, V(0, 9, 0), V(0, 1, 0), 8.2, 4, '#E8384A', { plain: true, lift: -20 });
      for (let i = 0; i < 26; i++) { const y = 0.75 - i / 26 * 1.5, a = i * 2.4; b.mark(sin(a) * sqrt(1 - y * y), y, cos(a) * sqrt(1 - y * y), 0.75, '#FFE08A', { tall: 1.3 }); }
      P.group(5, { over: true }); ring(6, (t) => P.ball(F.sub(sin(t) * 4.4, 17.4, cos(t) * 4.4, t, 0.4, 0), 0, 0, 0, [2, 0.8, 4.6], LEAF)); P.rod(F, V(0, 17.6, 0), V(1, 21, 0), 1.1, 0.8, '#4A9132');
    },
    egg(P, T) {
      const F = T.sub(0, 1.4, 0, 0, 0, T.sway * 0.25); P.group(0, { over: true }); for (const [x, z, r] of [[0, 0, 13], [9, 5, 7.5], [-10, 3, 8], [-4, -9, 8], [7, -8, 6.5], [1, 10, 7.5]]) P.ball(F, x, -r * 0.08, z, [r, 1.7, r], '#FFFDF6', { rim: '#C9BBA2', plain: true });
      P.group(5, { over: true }); P.ball(F, 0, 2.4, 0, [6, 4 + 0.4 * sin(T.t * 9) * T.lively, 6], '#FFB72B', { gloss: 0.75 });
    },
    strawhat(P, T) {
      const F = T.sub(0, -1.6, -1, 0, -0.1, 0), s = '#F0CF84'; P.group(-8, { over: true }); P.drum(F, V(0, 0, 0), V(0, 1.4, 0), 27, 26, s); for (const r of [23, 19.5]) P.line(F, ring(30, (t) => V(cos(t) * r, 1.6, sin(t) * r)), 0.7, '#CFA656', { closed: true, bare: true, lift: 9 });
      P.group(4, { over: true }); P.drum(F, V(0, 1, 0), V(0, 6.4, 0), 15.6, 15, T.col, { noLid: true }); P.group(6, { over: true }); P.dome(F, 0, 6, 0, [15, 10, 15], s, { gloss: 0.3 });
    },
    cap(P, T) {
      const F = T.sub(0, -3.4, 0, 0, -0.06, 0); P.group(-6, { over: true }); P.ball(F, 0, 0.6, 17, [13, 1.8, 15], tone(T.col, -0.16)); P.group(4, { over: true }); const d = P.dome(F, 0, 0, 0, [18, 14.5, 17.4], T.col, { gloss: 0.3 }); d.mark(0, 0.5, 0.8, 4.2, '#FFFFFF', { round: true }); d.mark(0, 0.5, 0.8, 2.3, T.col, { round: true });
      P.group(9, { over: true }); P.ball(F, 0, 15, 0, 1.8, tone(T.col, 0.25));
    },
    beanie(P, T) {
      const F = T.sub(0, -4, -0.6, 0, -0.08, 0); P.group(0, { over: true }); const d = P.dome(F, 0, 4, 0, [18, 15, 17.2], T.col); for (let i = 0; i < 14; i++) for (const y of [0.35, 0.6, 0.8]) d.mark(sin(i / 14 * TAU), y * 1.4, cos(i / 14 * TAU), 0.75, tone(T.col, -0.22), { tall: 2.6 });
      P.group(5, { over: true }); P.drum(F, V(0, 0, 0), V(0, 6, 0), 19.6, 19, tone(T.col, 0.5), { noLid: true, }); P.group(8, { over: true }); P.ball(F, -T.sway * 7, 21.6, 0, 5.6, '#FFFFFF', { rim: '#BDB4A8' });
    },
    party(P, T) {
      const F = T.sub(0, -1, 0, 0, 0, -0.14 + T.sway * 0.4); P.group(0, { over: true }); const c = P.drum(F, V(0, 0, 0), V(0, 27, 0), 11.6, 0.8, T.col); const K = ['#FFE066', '#FFFFFF', '#7BE0D6']; for (let i = 0; i < 18; i++) c.mark(i * 2.4, 0.08 + (i / 18) * 0.72, 1.9 - i * 0.05, K[i % 3]);
      P.group(5, { over: true }); ring(9, (t, i) => P.ball(F, sin(t) * 11.4, 0.8, cos(t) * 11.4, 2.6, i % 2 ? '#FFE066' : '#FFFFFF')); P.group(8, { over: true }); P.ball(F, 0, 28, 0, 4, '#FFE066');
    },
    tophat(P, T) {
      const F = T.sub(0, -1, 0, 0, -0.08, -0.1), k = '#2F2C36'; P.group(-6, { over: true }); P.drum(F, V(0, 0, 0), V(0, 1.8, 0), 20.5, 20, k); P.group(3, { over: true }); P.drum(F, V(0, 1.6, 0), V(0, 23, 0), 12.4, 14, k, { lid: '#4A4654' }); P.group(5, { over: true }); P.drum(F, V(0, 1.6, 0), V(0, 7, 0), 12.9, 13.3, T.col, { noLid: true });
    },
    wizard(P, T) {
      const F = T.sub(0, -1.4, 0, 0, -0.1, 0), b = -T.sway * 10; P.group(-8, { over: true }); P.drum(F, V(0, 0, 0), V(0, 1.6, 0), 25, 24, T.col); P.group(2, { over: true }); const c = P.drum(F, V(0, 1, 0), V(b * 0.4, 20, -1), 13.6, 6.4, T.col, { noLid: true }), d = P.drum(F, V(b * 0.4, 19, -1), V(b - 5, 32, -7), 6.6, 0.8, T.col, { noLid: true });
      for (const [t, s, r] of [[0.4, 0.55, 2.4], [1.9, 0.72, 1.6], [3.2, 0.5, 2.2], [4.6, 0.7, 1.8], [5.5, 0.45, 2]]) c.mark(t, s, r, '#FFE27A', { round: true }); d.mark(1.2, 0.3, 1.4, '#FFE27A', { round: true });
      P.group(5, { over: true }); P.drum(F, V(0, 1.4, 0), V(0, 5.6, 0), 14.2, 12.6, '#FFCF4D', { noLid: true });
    },
    chef(P, T) {
      const F = T.sub(0, -1.4, 0, 0, -0.06, -0.06 + T.sway * 0.3), w = '#FFFFFF', o = { rim: '#B9B3AA' }; P.group(4, { over: true }); const d = P.drum(F, V(0, 0, 0), V(0, 11, 0), 13.4, 13, w, { ...o, noLid: true }); ring(12, (t) => d.mark(t, 0.5, 0.5, '#D9D3C8', { tall: 9 }));
      P.group(8, { over: true }); ring(6, (t) => P.ball(F, sin(t) * 9, 15.4, cos(t) * 9, 7.4, w, o)); P.ball(F, 0, 19, 0, 9.4, w, { ...o, lift: 12 });
    },
    crown(P, T) {
      const F = T.sub(0, -1, 0, 0, -0.08, 0.08), y = '#FFC93C'; P.group(-10, { over: true }); P.drum(F, V(0, 6, 0), V(0, 6.6, 0), 12, 12, '#B07A12', { plain: true, lid: '#B07A12' }); P.group(2, { over: true }); const d = P.drum(F, V(0, 0, 0), V(0, 6.6, 0), 12.4, 13.2, y, { noLid: true });
      ring(7, (t) => { P.group(cos(t) > -0.2 ? 6 : -7, { over: true }); P.drum(F, V(sin(t) * 12.6, 5.6, cos(t) * 12.6), V(sin(t) * 14.4, 14.6, cos(t) * 14.4), 4, 0.6, y, { noLid: true }); P.ball(F, sin(t) * 14.5, 15.4, cos(t) * 14.5, 2, T.col, { gloss: 0.6 }); }); ring(7, (t) => d.mark(-t + 0.4, 0.42, 1.6, T.col, { round: true }));
    },
    halo(P, T) {
      const F = T.sub(0, 15 + 1.6 * sin(T.t * 2.4), -2, 0, 0.12, 0.1); P.group(0, { over: true }); P.line(F, ring(40, (t) => V(cos(t) * 14.5, 0, sin(t) * 14.5)), 4, '#FFD84A', { closed: true, shine: '#FFF6C9' });
    },
    headphones(P, T) {
      const [a, b] = T.skull, R = a + 2.5, H = b + 2.6; P.group(0, { over: true }); P.line(T.head(0, 0, 0), Array.from({ length: 21 }, (_, i) => { const t = i / 20 * PI; return V(cos(t) * R, sin(t) * H, -1.5); }), 4.4, '#3A3640', { shine: '#6A6474' });
      for (const s of [1, -1]) { const F = T.head(s * a * 0.93, -1, -1.5); P.group(3); P.drum(F, V(0, 0, 0), V(s * 3.4 * T.k, 0, 0), 9.4 * T.k, 9 * T.k, '#3A3640', { lid: '#3A3640' }); P.group(6); P.drum(F, V(s * 3.2 * T.k, 0, 0), V(s * 6.4 * T.k, 0, 0), 8 * T.k, 6.6 * T.k, T.col); }
    },
    glasses(P, T, dark) {
      const { az, el, r } = T.eye, [a, b, c] = T.skull, R = max(r * 1.7, 9 * T.fit), rim = T.col; let near = [];
      for (const s of [1, -1]) {
        const n = V(sin(s * az) * cos(el), sin(el), cos(az) * cos(el)), F = T.head(n.x * a * 1.08, n.y * b * 1.08, n.z * c * 1.1 + 1).sub(0, 0, 0, s * az * 0.55, 0, 0);
        const N = F.Z, f = N.y * SE + N.z * CE; if (f < 0.04) continue;
        const L = ring(24, (t) => V(cos(t) * R * 1.04, sin(t) * (dark ? 0.86 : 1) * R, 0)); P.group(2); P.line(F, L, 1.3, rim, { closed: true, glass: dark ? 'rgba(28,24,36,.93)' : 'rgba(255,255,255,.2)' }); near.push(s);
        P.line(T.head(0, 0, 0), [V(n.x * a * 1.08 + s * R * 0.9, n.y * b * 1.08 + 1, n.z * c * 1.02), V(s * a * 1.03, n.y * b + 2, -c * 0.1)], 1.1, rim);
      }
      if (near.length) { const x = sin(az) * cos(el) * a * 1.08 - R; if (x > 0.4) { P.group(3); P.line(T.head(0, sin(el) * b * 1.08 + 1, cos(az) * cos(el) * c * 1.1 + 1.6), [V(-x - 0.6, 0, 0), V(0, 1.4, 0.8), V(x + 0.6, 0, 0)], 1.9, rim); } }
    },
    siren(P, T) {
      const on = frac(T.t * 2.6) < 0.5, F = T.sub(0, 0, 0); P.group(0, { over: true }); P.block(F, 0, 0, 0, 13, 2.6, 5, '#3A3840');
      for (const s of [1, -1]) { const lit = on === s > 0, c = s > 0 ? T.col : '#2F6FE0'; P.group(3, { over: true }); P.group(4, { over: true }); P.dome(F, s * 7, 2.4, 0, [5.2, 6.4, 4.8], lit ? tone(c, 0.35) : c, { gloss: 0.6 }); P.group(5, { over: true }); if (lit) for (const a of [-0.9, -0.3, 0.3, 0.9]) P.line(F, [V(s * 7 + sin(a) * 8.4, 2.4 + cos(a) * 8.8, 0), V(s * 7 + sin(a) * 12.4, 2.4 + cos(a) * 12.8, 0)], 1.5, tone(c, 0.2), { bare: true }); }
    },
    taxi(P, T) {
      const F = T.sub(0, 0, 0); P.group(0, { over: true }); P.block(F, 0, 0, 0, 12, 1.8, 4.6, '#3A3840'); P.group(3, { over: true }); P.block(F, 0, 1.6, 0, 11, 8.6, 4, '#FFD23C', { slim: 0.12 });
      const front = F.Z.y * SE + F.Z.z * CE > 0 ? 1 : -1; P.group(6, { over: true }); for (const y of [4.4, 7]) for (let i = 0; i < 6; i++) if ((i + (y > 5 ? 1 : 0)) % 2) P.line(F, [V(-8.6 + i * 3.1, y, 4 * front), V(-6 + i * 3.1, y, 4 * front)], 2.5, '#2A2730', { bare: true, butt: true });
    },
    luggage(P, T) {
      const F = T.sub(0, 0, 0), b = 1.4 * T.lively * abs(sin(T.t * 13)), leather = '#A8693A'; P.group(0, { over: true }); P.block(F, 0, 0, 0, 12.5, 7.4, 9.5, leather); for (const x of [-6, 6]) { P.group(3, { over: true }); P.line(F, [V(x, 0.4, 9.6), V(x, 7.6, 9.6), V(x, 7.6, -9.4)], 1.5, '#E9C98F', { bare: true }); }
      P.group(5, { over: true }); P.block(F, -2, 7.4 + b, -1, 8.6, 6, 6.6, T.col); P.group(8, { over: true }); P.line(F, [V(-2, 7.8 + b, 5.7), V(-2, 13.6 + b, 5.7), V(-2, 13.6 + b, -7.4)], 1.4, tone(T.col, 0.5), { bare: true }); P.group(9, { over: true }); P.rod(F, V(-8, 15.8 + b, -1), V(5, 15.8 + b, -1), 2.6, 2.6, '#6B8F5A');
    },
    surfboard(P, T) {
      const F = T.sub(0, 1, -2, 0, 0, T.sway * 0.4); for (const z of [-9, 9]) { P.group(0, { over: true }); P.rod(F, V(-9, 0.6, z), V(9, 0.6, z), 1.2, 1.2, '#3A3840'); }
      P.group(3, { over: true }); P.ball(F, 0, 3, 0, [8, 1.7, 29], T.col, { gloss: 0.3 }); P.group(5, { over: true }); P.line(F, [V(0, 4.7, -27), V(0, 4.9, 0), V(0, 4.7, 27)], 1.6, '#FFFFFF', { bare: true }); P.line(F, [V(-6.4, 4.4, 9), V(6.4, 4.4, 9)], 2.4, tone(T.col, 0.55), { bare: true });
    },
    flag(P, T) {
      const F = T.sub(0, 0, 0), t = T.t * (3 + 8 * T.lively), wave = (u) => 2.6 * u * sin(t - u * 4), pt = (u, y) => F.at(0.6 + wave(u) * 0.8, y + wave(u) * 0.35 - (1 - T.lively) * 4 * u * u, -1 - 19 * u); P.group(0, { over: true }); P.rod(F, V(0, 0, 0), V(0, 29, 0), 1, 0.8, '#8A6A48'); P.ball(F, 0, 29.6, 0, 1.7, '#FFD24A');
      P.group(2, { over: true }); P.sheet([...Array.from({ length: 9 }, (_, i) => pt(i / 8, 27.6)), ...Array.from({ length: 9 }, (_, i) => pt(1 - i / 8, 15))], T.col);
    },
    sunglasses(P, T) { THINGS.glasses(P, T, true); },
  };
  const SMALL = new Set(['tangerine', 'duckling', 'frog', 'snail', 'butterfly', 'sprout', 'mushroom', 'strawberry', 'egg', 'party']);
  // how far above the crown each reaches: the speech bubble makes room
  const TALL = { tangerine: 14, duckling: 22, frog: 12, snail: 14, butterfly: 6, sprout: 14, mushroom: 16, strawberry: 18, strawhat: 10, cap: 8, beanie: 20, party: 26, tophat: 20, wizard: 28, chef: 22, crown: 12, halo: 14, siren: 8, taxi: 8, luggage: 14, surfboard: 4, flag: 24 };

  function draw(c, name, w, pass) {
    const f = THINGS[name]; if (!f || !c.ellipse) return;
    const k = w.skull[0] / 26, H = place(w.O, w.X, w.Y, w.Z, 1), lively = min(1, (w.speed || 0) / 260), T = H.sub(0, w.skull[1] * 0.93, 0, 0, 0, 0, SMALL.has(name) ? max(k, 0.8) * 1.22 : k * 1.08);
    Object.assign(T, { t: w.t, k, fit: max(k, 0.8), lively, sway: (0.03 + 0.1 * lively) * sin(w.t * (2.2 + 6 * lively)), col: w.col, skull: w.skull, eye: w.eye, head: (x, y, z) => H.sub(x, y, z) });
    const P = painter(w); f(P, T); P.paint(c, pass);
  }
  g.CatWardrobe = { has: (n) => Object.prototype.hasOwnProperty.call(THINGS, n), names: Object.keys(THINGS), tall: (n) => TALL[n] || 0, draw, place, painter, tone };
  if (typeof module !== 'undefined') module.exports = g.CatWardrobe;
})(typeof globalThis !== 'undefined' ? globalThis : window);
