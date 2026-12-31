'use strict';
/* CritterKit: draws every companion the original cat rig cannot: other ear shapes, the hairless Sphynx, dogs and the crab.
 * menagerie.js adds the rest of the zodiac: more four-legged builds (SPECIES), and birds and serpents with bodies of their own (KINDS).
 *
 *   3D volumes (tapered cones, ellipsoids, bent ear blades) are splatted on ONE grid that holds, per cell,
 *     - a distance field per body part  -> melted together -> traced -> smooth sticker silhouette
 *     - the nearest surface (z-buffer)  -> body-local coordinates -> coat colour, so markings stay glued to the animal
 *   Thin inner lines are drawn where a part's own edge passes in front of something further away.
 *
 * Axes and camera are the ones of CatRig: +Z forward, +X the animal's LEFT, +Y up. Quadrupeds borrow CatRig's skeleton solver.
 */
(function (g) {
  const Rig = g.CatRig, E = Rig.ELEVATION, SE = Math.sin(E), CE = Math.cos(E);
  const { sin, cos, sqrt, abs, min, max, PI, hypot, atan2, asin, floor, ceil, pow, round } = Math;
  const TAU = PI * 2;

  // ---------------------------------------------------------------- maths
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, t) => a + (b - a) * t;
  const ss = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const V = (x, y, z) => ({ x, y, z });
  const add = (a, b, k = 1) => V(a.x + b.x * k, a.y + b.y * k, a.z + b.z * k);
  const sub = (a, b) => V(a.x - b.x, a.y - b.y, a.z - b.z);
  const mul = (a, k) => V(a.x * k, a.y * k, a.z * k);
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const cross = (a, b) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
  const unit = (a, f) => { const l = hypot(a.x, a.y, a.z); return l > 1e-6 ? mul(a, 1 / l) : (f || V(0, 1, 0)); };
  const lerp = (a, b, t) => V(mix(a.x, b.x, t), mix(a.y, b.y, t), mix(a.z, b.z, t));
  const bez = (a, b, c, t) => { const u = 1 - t, p = u * u, q = 2 * u * t, r = t * t; return V(a.x * p + b.x * q + c.x * r, a.y * p + b.y * q + c.y * r, a.z * p + b.z * q + c.z * r); };
  const spin = (v, k, a) => { const c = cos(a), s = sin(a), d = dot(v, k) * (1 - c), x = cross(k, v); return V(v.x * c + x.x * s + k.x * d, v.y * c + x.y * s + k.y * d, v.z * c + x.z * s + k.z * d); };
  const wrap = (a) => atan2(sin(a), cos(a));
  const project = Rig.project;
  const smin = (a, b, k) => { if (k <= 0) return a < b ? a : b; const h = k - abs(a - b); return (a < b ? a : b) - (h > 0 ? h * h / k / 4 : 0); };

  // ---------------------------------------------------------------- colour
  const rgb = (hex, fb) => {
    let h = String(hex == null ? '' : hex).trim().replace(/^#/, '');
    if (!/^[0-9a-fA-F]{6}$/.test(h)) h = String(fb || '050505').replace(/^#/, '');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  };
  const css = (c, a) => a == null ? `rgb(${c.map(round)})` : `rgba(${c.map(round)},${a.toFixed(3)})`;
  const blendRgb = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const lum = (c) => (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
  const tone = (c, k) => k >= 0 ? blendRgb(c, [255, 255, 255], k) : blendRgb(c, [0, 0, 0], -k);
  const rimOf = (c) => lum(c) < 0.18 ? tone(c, 0.25) : tone(c, -0.32);
  const px = new Float64Array(3);                       // the colour the running shader is writing
  const put = (c) => { px[0] = c[0]; px[1] = c[1]; px[2] = c[2]; };
  const over = (c, t) => { if (t <= 0) return; if (t > 1) t = 1; px[0] += (c[0] - px[0]) * t; px[1] += (c[1] - px[1]) * t; px[2] += (c[2] - px[2]) * t; };

  // ---------------------------------------------------------------- volumes
  const CONE = 0, BALL = 1, BLADE = 2, MESH = 3, FAR = 30;
  let PAD = 5;                                          // how far outside a part its distance is kept: just past the sticker edge
  let prims = [], parts = [];
  function begin() { prims = []; parts = []; }
  // join: how softly the part melts into the rest; rim: [gap that starts a line, gap that gives a full line] or null
  function part(o) { parts.push(Object.assign({ melt: 0, join: 4, rim: null, a: 0, b: 0 }, o)); return parts.length - 1; }
  // tapered cone from A (radius ra) to B (rb). shade(t, nx, ny, nz): t runs t0..t1, n = outward normal
  function cone(p, A, ra, B, rb, shade, t0 = 0, t1 = 1, noShadow = false) {
    const a = project(A), b = project(B);
    prims.push({ kind: CONE, p, A, B, ra, rb, ax: a.x, ay: a.y, aw: a.depth, bx: b.x, by: b.y, bw: b.depth, shade, t0, t1, noShadow });
  }
  const sphere = (p, C, r, shade, noShadow) => cone(p, C, r, C, r, shade, 0, 0, noShadow);
  // ellipsoid with unit axes X, Y, Z. shade(x, y, z) on the unit ball
  function ball(p, C, X, Y, Z, rx, ry, rz, shade) {
    const c = project(C), ax = [[X, rx], [Y, ry], [Z, rz]];
    let uu = 0, uv = 0, vv = 0, uw = 0, vw = 0, ww = 0;
    for (const [e, r] of ax) { const u = e.x * r, v = (e.z * SE - e.y * CE) * r, w = (e.z * CE + e.y * SE) * r; uu += u * u; uv += u * v; vv += v * v; uw += u * w; vw += v * w; ww += w * w; }
    const det = max(uu * vv - uv * uv, 1e-6), ia = vv / det, ib = -uv / det, ic = uu / det, gu = ia * uw + ib * vw, gv = ib * uw + ic * vw;
    const m = (uu + vv) / 2, d = hypot((uu - vv) / 2, uv), l1 = sqrt(m + d), l2 = sqrt(max(m - d, 1e-4)), an = 0.5 * atan2(2 * uv, uu - vv);
    prims.push({ kind: BALL, p, C, X, Y, Z, rx, ry, rz, cx: c.x, cy: c.y, cw: c.depth, ia, ib, ic, gu, gv, sg: max(0, ww - gu * uw - gv * vw), l1, l2, ca: cos(an), sa: sin(an), shade });
  }
  // flat blade: centre line c0 -> c1, half widths h0, h1 along unit W, thickness r. shade(s, t, front)
  function blade(p, c0, c1, W, h0, h1, r, shade, t0, t1) {
    const q = [add(c0, W, h0), add(c1, W, h1), add(c1, W, -h1), add(c0, W, -h0)].map(project), o = project(c0), e = project(add(c0, W)), f = project(c1);
    const wx = e.x - o.x, wy = e.y - o.y, dx = f.x - o.x, dy = f.y - o.y, det = wx * dy - wy * dx;
    const N = unit(cross(W, sub(c1, c0)));
    prims.push({ kind: BLADE, p, q, r, ox: o.x, oy: o.y, ow: o.depth, ww: e.depth - o.depth, dw: f.depth - o.depth, wx, wy, dx, dy, det, h0, h1, front: N.y * SE + N.z * CE, shade, t0, t1, c0, c1, flat: abs(det) < 0.09 * hypot(c1.x - c0.x, c1.y - c0.y, c1.z - c0.z) + 1e-4 }); // measured against its own length: short pieces are not flat ones
  }

  /* A convex solid with flat sides: corners C in the world, faces as lists of corners. Its near surface is the lowest of the planes that face the
     camera, so nothing has to be filled triangle by triangle. local(p) gives a point its place in the solid's own axes; shade(x, y, z, face) */
  const LIGHT = unit(V(-0.42, 0.74, 0.52));
  function mesh(p, C, faces, local, shade, foot, glow) {
    const mid = mul(C.reduce((a, b) => add(a, b), V(0, 0, 0)), 1 / C.length), planes = [];
    faces.forEach((f, i) => {
      let N = V(0, 0, 0); for (let k = 0; k < f.length; k++) { const a = C[f[k]], b = C[f[(k + 1) % f.length]]; N = V(N.x + (a.y - b.y) * (a.z + b.z), N.y + (a.z - b.z) * (a.x + b.x), N.z + (a.x - b.x) * (a.y + b.y)); }
      const m = mul(f.reduce((a, k) => add(a, C[k]), V(0, 0, 0)), 1 / f.length); N = unit(N); if (dot(N, sub(m, mid)) < 0) N = mul(N, -1);
      const nd = N.y * SE + N.z * CE; if (nd < 0.004) return;
      const o = project(m), l = dot(N, LIGHT); planes.push([o.depth + (N.x * o.x + (N.z * SE - N.y * CE) * o.y) / nd, -N.x / nd, -(N.z * SE - N.y * CE) / nd, i, glow ? 0 : l > 0.45 ? (l - 0.45) * 0.34 : (l - 0.45) * 0.36]);
    });
    if (!planes.length) return;
    // the outline: the hull of the corners as the camera sees them
    const P = C.map(project).sort((a, b) => a.x - b.x || a.y - b.y), turn = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x), half = (L) => { const h = []; for (const v of L) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], v) <= 1e-9) h.pop(); h.push(v); } h.pop(); return h; };
    const H = half(P).concat(half(P.reverse())); if (H.length < 3) return;
    prims.push({ kind: MESH, p, q: H, r: 0, planes, local, shade, foot });
  }

  // ---------------------------------------------------------------- the grid
  let gw = 0, gh = 0, gx = 0, gy = 0, gs = 1, cap = 0;
  let fields = [], sum = null, tmp = null, zb = null, id = null, link = null, facet = null;
  let sheet = null, sheetCtx = null, img = null;
  function grid(res) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const q of prims) {
      if (q.kind === CONE) { q.x0 = min(q.ax - q.ra, q.bx - q.rb); q.x1 = max(q.ax + q.ra, q.bx + q.rb); q.y0 = min(q.ay - q.ra, q.by - q.rb); q.y1 = max(q.ay + q.ra, q.by + q.rb); }
      else if (q.kind === BALL) { const ex = hypot(q.l1 * q.ca, q.l2 * q.sa), ey = hypot(q.l1 * q.sa, q.l2 * q.ca); q.x0 = q.cx - ex; q.x1 = q.cx + ex; q.y0 = q.cy - ey; q.y1 = q.cy + ey; }
      else { q.x0 = min(...q.q.map((v) => v.x)) - q.r; q.x1 = max(...q.q.map((v) => v.x)) + q.r; q.y0 = min(...q.q.map((v) => v.y)) - q.r; q.y1 = max(...q.q.map((v) => v.y)) + q.r; }
      x0 = min(x0, q.x0); x1 = max(x1, q.x1); y0 = min(y0, q.y0); y1 = max(y1, q.y1);
    }
    if (!(x1 >= x0 && y1 >= y0)) { x0 = y0 = -1; x1 = y1 = 1; } // nothing to draw: a ship under water
    gs = max(res, (x1 - x0 + PAD * 2 + 4) / 620, (y1 - y0 + PAD * 2 + 4) / 620);
    gx = floor((x0 - PAD - 2) / gs) * gs; gy = floor((y0 - PAD - 2) / gs) * gs;
    gw = ceil((x1 + PAD + 2 - gx) / gs) + 1; gh = ceil((y1 + PAD + 2 - gy) / gs) + 1;
    const n = gw * gh;
    if (n > cap) { cap = ceil(n * 1.25); fields = []; sum = new Float32Array(cap); tmp = new Float32Array(cap); zb = new Float32Array(cap); id = new Int16Array(cap); facet = new Uint8Array(cap); link = new Int32Array(cap * 2); }
    while (fields.length < parts.length) fields.push(new Float32Array(cap));
    for (let i = 0; i < parts.length; i++) { fields[i].fill(FAR, 0, n); parts[i].box = [gw, gh, 0, 0]; parts[i].in = [gw, gh, 0, 0]; }
    zb.fill(-1e9, 0, n); id.fill(-1, 0, n);
  }
  // The inner loops read everything from locals: WebKit is several times faster that way.
  function splat() {
    const G = gs, OX = gx, OY = gy, W = gw, H = gh, FARTHEST = PAD, Z = zb, ID = id, N = prims.length;
    for (let k = 0; k < N; k++) {
      const q = prims[k], P = parts[q.p], bx = P.box;
      const X0 = max(0, floor((q.x0 - PAD - OX) / G)), X1 = min(W - 1, ceil((q.x1 + PAD - OX) / G)), Y0 = max(0, floor((q.y0 - PAD - OY) / G)), Y1 = min(H - 1, ceil((q.y1 + PAD - OY) / G));
      if (X0 < bx[0]) bx[0] = X0; if (Y0 < bx[1]) bx[1] = Y0; if (X1 > bx[2]) bx[2] = X1; if (Y1 > bx[3]) bx[3] = Y1;
      const t = P.in, a = 1.5 + (P.melt || 0) / 4, x0 = max(0, floor((q.x0 - a - OX) / G) - 1), x1 = min(W - 1, ceil((q.x1 + a - OX) / G) + 1), y0 = max(0, floor((q.y0 - a - OY) / G) - 1), y1 = min(H - 1, ceil((q.y1 + a - OY) / G) + 1); if (x0 < t[0]) t[0] = x0; if (y0 < t[1]) t[1] = y0; if (x1 > t[2]) t[2] = x1; if (y1 > t[3]) t[3] = y1;
      (q.kind === CONE ? splatCone : q.kind === BALL ? splatBall : q.kind === MESH ? splatMesh : splatBlade)(q, k, fields[q.p], P.melt, X0, X1, Y0, Y1, G, OX, OY, W, FARTHEST, Z, ID);
    }
  }
  function splatCone(q, k, f, mk, X0, X1, Y0, Y1, G, OX, OY, W, far, Z, ID) {
    const ax = q.ax, ay = q.ay, aw = q.aw, ra = q.ra, rb = q.rb, ux = q.bx - ax, uy = q.by - ay, L2 = ux * ux + uy * uy, dr = ra - rb, solid = L2 > dr * dr + 1e-4, L = sqrt(L2), cs = solid ? sqrt(L2 - dr * dr) / L : 0, sn = solid ? dr / L : 0;
    const big = ra >= rb, bw = q.bw - aw, rr = big ? ra : rb, reach = rr + far, far2 = reach * reach, s0 = big ? 0 : 1, sx = ux * s0, sy = uy * s0, slant = L * cs;
    for (let y = Y0; y <= Y1; y++) {
      const Y = OY + y * G - ay;
      for (let x = X0, c = y * W + X0; x <= X1; x++, c++) {
        const X = OX + x * G - ax; let d, s;
        if (!solid) { s = s0; const ox = X - sx, oy = Y - sy, dd = ox * ox + oy * oy; if (dd > far2) continue; d = sqrt(dd) - rr; }
        else {
          const cr = X * uy - Y * ux, ac = (cr < 0 ? -cr : cr) / L; if (ac > reach) continue;
          const al = (X * ux + Y * uy) / L, e = al * cs - ac * sn; // along the slanted side
          if (e < 0) d = sqrt(X * X + Y * Y) - ra; else if (e > slant) { const ox = X - ux, oy = Y - uy; d = sqrt(ox * ox + oy * oy) - rb; } else d = ac * cs + al * sn - ra;
          s = al / L; s = s < 0 ? 0 : s > 1 ? 1 : s;
        }
        if (d > far) continue;
        const o = f[c];
        if (mk > 0) { const h = mk - (o > d ? o - d : d - o); f[c] = (o < d ? o : d) - (h > 0 ? h * h / mk / 4 : 0); } else if (d < o) f[c] = d;
        if (d < 0.2) { const r = ra - dr * s, ox = X - ux * s, oy = Y - uy * s, hh = r * r - ox * ox - oy * oy, w = aw + bw * s + (hh > 0 ? sqrt(hh) : 0); if (w > Z[c] + 0.12) { Z[c] = w; ID[c] = k; } }
      }
    }
  }
  function splatBall(q, k, f, mk, X0, X1, Y0, Y1, G, OX, OY, W, far, Z, ID) {
    const cx = q.cx, cy = q.cy, cw = q.cw, ca = q.ca, sa = q.sa, l1 = q.l1, l2 = q.l2, i1 = 1 / l1, i2 = 1 / l2, i11 = i1 * i1, i22 = i2 * i2, lim = 1 + far * 1.6 / l2, lim2 = lim > 1 ? lim * lim : 1, ia = q.ia, ib = q.ib, ic = q.ic, gu = q.gu, gv = q.gv, sg = q.sg;
    for (let y = Y0; y <= Y1; y++) {
      const Y = OY + y * G - cy;
      for (let x = X0, c = y * W + X0; x <= X1; x++, c++) {
        const X = OX + x * G - cx, a = (X * ca + Y * sa) * i1, b = (Y * ca - X * sa) * i2, aa = a * a, bb = b * b, kk = aa + bb;
        if (kk > lim2) continue;
        const k1 = sqrt(kk), k2 = sqrt(aa * i11 + bb * i22), d = k2 < 1e-6 ? -l2 : k1 * (k1 - 1) / k2;
        if (d > far) continue;
        const o = f[c];
        if (mk > 0) { const h = mk - (o > d ? o - d : d - o); f[c] = (o < d ? o : d) - (h > 0 ? h * h / mk / 4 : 0); } else if (d < o) f[c] = d;
        if (d < 0.2) { const m = (1 - (X * X * ia + 2 * X * Y * ib + Y * Y * ic)) * sg, w = cw + gu * X + gv * Y + (m > 0 ? sqrt(m) : 0); if (w > Z[c] + 0.12) { Z[c] = w; ID[c] = k; } }
      }
    }
  }
  function splatBlade(q, k, f, mk, X0, X1, Y0, Y1, G, OX, OY, W, far, Z, ID) {
    const v = q.q, n = v.length, vx = new Float64Array(n), vy = new Float64Array(n), ex = new Float64Array(n), ey = new Float64Array(n), il = new Float64Array(n), r = q.r;
    for (let i = 0, j = n - 1; i < n; j = i++) { vx[i] = v[i].x; vy[i] = v[i].y; ex[i] = v[j].x - v[i].x; ey[i] = v[j].y - v[i].y; il[i] = 1 / (ex[i] * ex[i] + ey[i] * ey[i] + 1e-9); }
    const m = max(q.h0, q.h1) + 2, det = q.det, flat = q.flat, near = r + far, near2 = near * near;
    for (let y = Y0; y <= Y1; y++) {
      const Y = OY + y * G;
      for (let x = X0, c = y * W + X0; x <= X1; x++, c++) {
        const X = OX + x * G; let d = 1e9, inside = false;
        for (let i = 0; i < n; i++) {
          const wx = X - vx[i], wy = Y - vy[i], EX = ex[i], EY = ey[i]; let t = (wx * EX + wy * EY) * il[i]; t = t < 0 ? 0 : t > 1 ? 1 : t;
          const ox = wx - EX * t, oy = wy - EY * t, dd = ox * ox + oy * oy; if (dd < d) d = dd;
          if ((wy < 0) !== (wy - EY < 0) && wx < EX * wy / (EY || 1e-9)) inside = !inside;
        }
        if (!inside && d > near2) continue;
        d = (inside ? -sqrt(d) : sqrt(d)) - r;
        const o = f[c];
        if (mk > 0) { const h = mk - (o > d ? o - d : d - o); f[c] = (o < d ? o : d) - (h > 0 ? h * h / mk / 4 : 0); } else if (d < o) f[c] = d;
        if (d < 0.2) {
          let w = r + q.ow;
          if (flat) w += q.dw * 0.5; else w += q.ww * clamp(((X - q.ox) * q.dy - (Y - q.oy) * q.dx) / det, -m, m) + q.dw * clamp((q.wx * (Y - q.oy) - q.wy * (X - q.ox)) / det, -0.3, 1.3);
          if (w > Z[c] + 0.12) { Z[c] = w; ID[c] = k; }
        }
      }
    }
  }
  function splatMesh(q, k, f, mk, X0, X1, Y0, Y1, G, OX, OY, W, far, Z, ID) {
    const v = q.q, n = v.length, vx = new Float64Array(n), vy = new Float64Array(n), ex = new Float64Array(n), ey = new Float64Array(n), len = new Float64Array(n), pl = q.planes, m = pl.length, w0 = new Float64Array(m), wx = new Float64Array(m), wy = new Float64Array(m);
    for (let i = 0; i < n; i++) { const a = v[i], b = v[(i + 1) % n], l = hypot(b.x - a.x, b.y - a.y) || 1; vx[i] = a.x; vy[i] = a.y; ex[i] = (b.x - a.x) / l; ey[i] = (b.y - a.y) / l; len[i] = l; }
    for (let i = 0; i < m; i++) { w0[i] = pl[i][0]; wx[i] = pl[i][1]; wy[i] = pl[i][2]; }
    const row = new Float64Array(n), wr = new Float64Array(m), FACE = facet;
    for (let y = Y0; y <= Y1; y++) {
      // each edge cuts the row at one point: only what lies between them is looked at
      const Y = OY + y * G; let lo = X0, hi = X1, off = false;
      for (let i = 0; i < n; i++) {
        const a = ey[i], b = -vx[i] * a - (Y - vy[i]) * ex[i]; row[i] = b;
        if (a > 1e-9) { const e = floor(((far - b) / a - OX) / G); if (e < hi) hi = e; } else if (a < -1e-9) { const e = ceil(((far - b) / a - OX) / G); if (e > lo) lo = e; } else if (b > far) { off = true; break; }
      }
      if (off || lo > hi) continue;
      for (let i = 0; i < m; i++) wr[i] = w0[i] + wy[i] * Y;
      for (let x = lo, c = y * W + lo; x <= hi; x++, c++) {
        const X = OX + x * G; let d = -1e9, at = 0;
        for (let i = 0; i < n; i++) { const e = X * ey[i] + row[i]; if (e > d) { d = e; at = i; } }
        if (d > 0) { let dd = 1e9; for (let j = -1; j < 2; j++) { const i = at + j < 0 ? n - 1 : at + j >= n ? 0 : at + j, a = X - vx[i], b = Y - vy[i]; let t = a * ex[i] + b * ey[i]; t = t < 0 ? 0 : t > len[i] ? len[i] : t; const ox = a - ex[i] * t, oy = b - ey[i] * t, e = ox * ox + oy * oy; if (e < dd) dd = e; } d = sqrt(dd); if (d > far) continue; }
        const o = f[c];
        if (mk > 0) { const h = mk - (o > d ? o - d : d - o); f[c] = (o < d ? o : d) - (h > 0 ? h * h / mk / 4 : 0); } else if (d < o) f[c] = d;
        if (d < 0.2) { let w = 1e9, z = 0; for (let i = 0; i < m; i++) { const e = wr[i] + wx[i] * X; if (e < w) { w = e; z = i; } } if (w > Z[c] + 0.05) { Z[c] = w; ID[c] = k; FACE[c] = z; } }
      }
    }
  }
  function soften(f, times, T, W, H) {
    const tmp = T, gw = W, gh = H;
    for (; times > 0; times--) {
      for (let y = 0; y < gh; y++) { const o = y * gw, e = o + gw - 1; tmp[o] = f[o]; tmp[e] = f[e]; for (let c = o + 1; c < e; c++) tmp[c] = (f[c - 1] + 2 * f[c] + f[c + 1]) * 0.25; }
      for (let y = 1; y < gh - 1; y++) for (let c = y * gw, e = c + gw; c < e; c++) f[c] = (tmp[c - gw] + 2 * tmp[c] + tmp[c + gw]) * 0.25;
    }
  }
  function meltIn(S, f, k, b, W) {
    const x0 = b[0], x1 = b[2], y1 = b[3];
    for (let y = b[1]; y <= y1; y++) for (let c = y * W + x0, e = y * W + x1; c <= e; c++) { const p = f[c]; if (p < FAR) S[c] = smin(S[c], p, k); }
  }
  function fuse(sigma) {
    const n = gw * gh; sum.fill(FAR, 0, n);
    for (let i = 0; i < parts.length; i++) meltIn(sum, fields[i], parts[i].join, parts[i].box, gw);
    soften(sum, round(2 * sigma * sigma / (gs * gs)), tmp, gw, gh);
  }
  // closed curves around f < iso. Cell edges: 2c = the one to the right, 2c + 1 = the one downwards
  const WAYS = [null, [3, 0], [0, 1], [3, 1], [1, 2], [3, 0, 1, 2], [0, 2], [3, 2], [2, 3], [2, 0], [0, 1, 2, 3], [2, 1], [1, 3], [1, 0], [0, 3], null];
  function trace(f, iso, passes, box) {
    const [X0, Y0, X1, Y1] = box || [0, 0, gw - 1, gh - 1], loops = [];
    for (let y = Y0; y <= Y1; y++) link.fill(-1, (y * gw + X0) * 2, (y * gw + X1 + 1) * 2);
    const edge = (c, e) => e === 0 ? c * 2 : e === 1 ? (c + 1) * 2 + 1 : e === 2 ? (c + gw) * 2 : c * 2 + 1;
    for (let y = Y0; y < Y1; y++) for (let c = y * gw + X0, e = y * gw + X1; c < e; c++) {
      const w = WAYS[(f[c] < iso ? 1 : 0) | (f[c + 1] < iso ? 2 : 0) | (f[c + gw + 1] < iso ? 4 : 0) | (f[c + gw] < iso ? 8 : 0)]; if (!w) continue;
      for (let i = 0; i < w.length; i += 2) link[edge(c, w[i])] = edge(c, w[i + 1]);
    }
    for (let y = Y0; y <= Y1; y++) for (let s = (y * gw + X0) * 2, z = (y * gw + X1 + 1) * 2; s < z; s++) {
      if (link[s] < 0) continue;
      let p = [];
      for (let e = s; e >= 0 && link[e] >= 0;) {
        const c = e >> 1, dn = e & 1, a = f[c], b = f[dn ? c + gw : c + 1], t = clamp((iso - a) / ((b - a) || 1e-6), 0, 1), x = c % gw, yy = (c - x) / gw;
        p.push(gx + (x + (dn ? 0 : t)) * gs, gy + (yy + (dn ? t : 0)) * gs);
        const nx = link[e]; link[e] = -1; e = nx;
      }
      if (p.length < 12) continue;
      p = Float64Array.from(p); for (let k = 0, m = p.length; k < passes; k++) { const r = new Float64Array(m); for (let i = 2; i < m - 2; i++) r[i] = (p[i - 2] + 2 * p[i] + p[i + 2]) / 4; for (const i of [0, 1, m - 2, m - 1]) r[i] = (p[(i - 2 + m) % m] + 2 * p[i] + p[(i + 2) % m]) / 4; p = r; }
      loops.push(p);
    }
    return loops;
  }
  function curves(ctx, loops) {
    ctx.beginPath();
    for (const p of loops) {
      const m = p.length; ctx.moveTo((p[m - 2] + p[0]) / 2, (p[m - 1] + p[1]) / 2);
      for (let i = 0; i < m; i += 2) { const k = (i + 2) % m; ctx.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[k]) / 2, (p[i + 1] + p[k + 1]) / 2); }
      ctx.closePath();
    }
  }
  const cell = (u, v) => { const x = round((u - gx) / gs), y = round((v - gy) / gs); return x < 0 || y < 0 || x >= gw || y >= gh ? -1 : y * gw + x; };
  const depthAt = (u, v) => { const c = cell(u, v); return c < 0 ? -1e9 : zb[c]; };

  // ---------------------------------------------------------------- colour every visible cell
  function tint(q, u, v, w, side) {
    if (q.kind === BLADE) {
      const X = u - q.ox, Y = v - q.oy, s = q.flat ? 0 : (X * q.dy - Y * q.dx) / q.det, t = q.flat ? 0.5 : clamp((q.wx * Y - q.wy * X) / q.det, -0.8, 1.8);
      q.shade(s / max(0.3, mix(q.h0, q.h1, t)), clamp(mix(q.t0, q.t1, t), 0, 1), q.front); return; // pieces overlap: each goes on counting past its end, so that no step shows at the joint
    }
    const Wx = u, Wy = w * SE - v * CE, Wz = w * CE + v * SE;        // back to the world
    if (q.kind === MESH) {
      const pl = q.planes; let P = pl[side]; if (!P) { let best = 1e9; for (let i = 0; i < pl.length; i++) { const a = pl[i], e = a[0] + a[1] * u + a[2] * v; if (e < best) { best = e; P = a; } } }
      const l = q.local(Wx, Wy, Wz); q.shade(l[0], l[1], l[2], P[3]); const k = P[4], to = k > 0 ? 255 : 0, a = abs(k); px[0] += (to - px[0]) * a; px[1] += (to - px[1]) * a; px[2] += (to - px[2]) * a; return;
    }
    if (q.kind === CONE) {
      const A = q.A, B = q.B; let e = 0;
      if (parts[q.p].chain) { // rings go round the solid, and each piece goes on counting past its end: no step at the joints
        const ux = B.x - A.x, uy = B.y - A.y, uz = B.z - A.z, l = ux * ux + uy * uy + uz * uz; if (l > 1e-4) e = clamp(((Wx - A.x) * ux + (Wy - A.y) * uy + (Wz - A.z) * uz) / l, -0.4, 1.4);
      } else { const ux = q.bx - q.ax, uy = q.by - q.ay, l = ux * ux + uy * uy; if (l > 1e-4) e = clamp(((u - q.ax) * ux + (v - q.ay) * uy) / l, 0, 1); }
      const s = clamp(e, 0, 1), r = mix(q.ra, q.rb, s) || 1, t = mix(q.t0, q.t1, e);
      q.shade(e === s ? t : clamp(t, 0, 1), (Wx - mix(A.x, B.x, s)) / r, (Wy - mix(A.y, B.y, s)) / r, (Wz - mix(A.z, B.z, s)) / r);
    } else { const a = Wx - q.C.x, b = Wy - q.C.y, d = Wz - q.C.z; q.shade((a * q.X.x + b * q.X.y + d * q.X.z) / q.rx, (a * q.Y.x + b * q.Y.y + d * q.Y.z) / q.ry, (a * q.Z.x + b * q.Z.y + d * q.Z.z) / q.rz); }
  }
  function paintCells(fine, quick) {
    if (!sheet) { if (typeof document === 'undefined' || !document.createElement) return false; sheet = document.createElement('canvas'); sheetCtx = sheet.getContext('2d', globalThis.sheetKind); }
    if (sheet.width < gw || sheet.height < gh) { sheet.width = max(sheet.width, gw + 24); sheet.height = max(sheet.height, gh + 24); img = null; }
    if (!img || img.width < gw || img.height < gh) img = sheetCtx.createImageData(sheet.width, sheet.height);
    const D = img.data, iw = img.width, todo = [], S = sum, ID = id, Z = zb, Q = prims, W = gw, H = gh, OX = gx, OY = gy, G = gs, ink = px, FACE = facet; D.fill(0, 0, gh * iw * 4);
    // Every cell is worked out: guessing one from its neighbours lets thin stripes come and go as the animal moves.
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = y * W + x; if (S[c] > 1.6) continue;
      const k = ID[c]; if (k < 0) { todo.push(c); continue; }
      const o = (y * iw + x) * 4; tint(Q[k], OX + x * G, OY + y * G, Z[c], FACE[c]);
      D[o] = ink[0]; D[o + 1] = ink[1]; D[o + 2] = ink[2]; D[o + 3] = 255;
    }
    for (let pass = 0, L = todo; pass < 7 && L.length; pass++) { // melted corners take the colour next to them
      const next = [], done = [];
      for (const c of L) {
        const x = c % gw, y = (c - x) / gw; let r = 0, gg = 0, b = 0, m = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= gw || Y >= gh) continue; const o = (Y * iw + X) * 4; if (D[o + 3]) { r += D[o]; gg += D[o + 1]; b += D[o + 2]; m++; } }
        if (m) done.push((y * iw + x) * 4, r / m, gg / m, b / m); else next.push(c);
      }
      for (let i = 0; i < done.length; i += 4) { const o = done[i]; D[o] = done[i + 1]; D[o + 1] = done[i + 2]; D[o + 2] = done[i + 3]; D[o + 3] = 255; }
      L = next;
    }
    // The edge of a marking falls between cells: there the colour is taken again on both sides, straight across the edge, so that it glides instead of hopping from cell to cell
    const E = [], lum = (o) => D[o] + D[o + 1] + D[o + 2], up = iw * 4;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const c = y * W + x, k = ID[c], o = (y * iw + x) * 4; if (k < 0 || !D[o + 3]) continue;
      const q = Q[k], P = q.p, l = lum(o), side = (n, a) => ID[n] >= 0 && D[a + 3] && Q[ID[n]].p === P; // inside one part only: where two parts meet there is nothing to soften
      const L = side(c - 1, o - 4), R = side(c + 1, o + 4), U = side(c - W, o - up), V = side(c + W, o + up), a = L ? lum(o - 4) - l : 0, b = R ? lum(o + 4) - l : 0, d = U ? lum(o - up) - l : 0, e = V ? lum(o + up) - l : 0;
      if (abs(a) < 48 && abs(b) < 48 && abs(d) < 48 && abs(e) < 48) continue;
      if (quick) { // in full flight: just half of what is round it
        let r = 0, g2 = 0, bl = 0, n = 0; if (L) { r += D[o - 4]; g2 += D[o - 3]; bl += D[o - 2]; n++; } if (R) { r += D[o + 4]; g2 += D[o + 5]; bl += D[o + 6]; n++; } if (U) { r += D[o - up]; g2 += D[o - up + 1]; bl += D[o - up + 2]; n++; } if (V) { r += D[o + up]; g2 += D[o + up + 1]; bl += D[o + up + 2]; n++; }
        E.push(o, (D[o] + r / n) / 2, (D[o + 1] + g2 / n) / 2, (D[o + 2] + bl / n) / 2); continue;
      }
      let vx = b - a, vy = e - d; if (abs(vx) + abs(vy) < 40) { vx = abs(a) + abs(b); vy = abs(d) + abs(e); if (vx > vy) vy = 0; else vx = 0; } // a line one cell wide has no slope: go across it
      const m = 0.66 / (hypot(vx, vy) || 1); vx *= m; vy *= m; const w = (L && R ? (Z[c + 1] - Z[c - 1]) / 2 : 0) * vx + (U && V ? (Z[c + W] - Z[c - W]) / 2 : 0) * vy, X = OX + x * G, Y = OY + y * G;
      tint(q, X + vx * G, Y + vy * G, Z[c] + w); const r = ink[0], g2 = ink[1], bl = ink[2]; tint(q, X - vx * G, Y - vy * G, Z[c] - w);
      E.push(o, D[o] * 0.36 + (r + ink[0]) * 0.32, D[o + 1] * 0.36 + (g2 + ink[1]) * 0.32, D[o + 2] * 0.36 + (bl + ink[2]) * 0.32);
    }
    for (let i = 0; i < E.length; i += 4) { const o = E[i]; D[o] = E[i + 1]; D[o + 1] = E[i + 2]; D[o + 2] = E[i + 3]; }
    // Flat sides meet in straight lines, and there steps would show: where two parts touch, every cell takes half of what is round it
    if (fine) {
      const F = [];
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        const c = y * W + x, k = ID[c], o = (y * iw + x) * 4; if (k < 0 || !D[o + 3]) continue; const P = Q[k].p; let n = 0, a = 0, b = 0, d = 0, m = 0;
        for (const [i, j] of [[c - 1, o - 4], [c + 1, o + 4], [c - W, o - up], [c + W, o + up]]) { if (!D[j + 3]) continue; if (ID[i] >= 0 && Q[ID[i]].p !== P) n++; a += D[j]; b += D[j + 1]; d += D[j + 2]; m++; }
        if (n) F.push(o, (D[o] + a / m) / 2, (D[o + 1] + b / m) / 2, (D[o + 2] + d / m) / 2);
      }
      for (let i = 0; i < F.length; i += 4) { const o = F[i]; D[o] = F[i + 1]; D[o + 1] = F[i + 2]; D[o + 2] = F[i + 3]; }
    }
    sheetCtx.putImageData(img, 0, 0, 0, 0, gw, gh);
    return true;
  }
  function rims(ctx, scale, colour) {
    const base = max(0.85, 1 / scale); ctx.beginPath();
    parts.forEach((P, i) => {
      if (!P.rim) return;
      const [g0, g1] = P.rim;
      for (const p of trace(fields[i], 0, 3, P.in)) {
        const m = p.length / 2; let r = new Float32Array(m), any = false; const nx = new Float32Array(m), ny = new Float32Array(m);
        for (let k = 0; k < m; k++) {
          const a = (k - 2 + m) % m, b = (k + 2) % m, dx = p[b * 2] - p[a * 2], dy = p[b * 2 + 1] - p[a * 2 + 1], l = hypot(dx, dy) || 1, u = p[k * 2], v = p[k * 2 + 1];
          nx[k] = -dy / l; ny[k] = dx / l;
          const c = cell(u, v), ci = cell(u - nx[k] * 1.5, v - ny[k] * 1.5), co = cell(u + nx[k] * 1.3, v + ny[k] * 1.3);
          if (c < 0 || ci < 0 || co < 0 || id[ci] < 0 || id[co] < 0) continue;
          const pi = prims[id[ci]].p, po = prims[id[co]].p; if (pi !== i || po === i || (P.kin && P.kin === parts[po].kin)) continue;
          r[k] = ss(zb[ci] - zb[co], g0, g1) * ss(-sum[c], 0.8, 2.6); if (r[k] > 0) any = true;
        }
        if (!any) continue;
        const span = max(1, round(2.2 / gs));
        const wide = 2 * span + 1; let pad = new Float32Array(m + 2 * span);
        const wrapped = () => { for (let k = 0; k < span; k++) { pad[k] = r[(k - span + m * 4) % m]; pad[m + span + k] = r[k % m]; } pad.set(r, span); };
        for (const up of [true, false, false, true]) { wrapped(); for (let k = 0; k < m; k++) { let z = pad[k]; for (let j = k + 1, e = k + wide; j < e; j++) { const v = pad[j]; if (up ? v > z : v < z) z = v; } r[k] = z; } }
        for (let z = 0; z < 2; z++) { wrapped(); for (let k = 0; k < m; k++) { let a = 0; for (let j = k, e = k + wide; j < e; j++) a += pad[j]; r[k] = a / wide; } }
        let s0 = 0; while (s0 < m && r[s0] > 0.05) s0++; if (s0 === m) s0 = 0;
        for (let k = 0; k < m;) {
          if (r[(s0 + k) % m] <= 0.05) { k++; continue; }
          let e = k, L = 0, top = 0; while (e < m && r[(s0 + e) % m] > 0.05) { const a = (s0 + e) % m, b = (a + 1) % m; L += hypot(p[b * 2] - p[a * 2], p[b * 2 + 1] - p[a * 2 + 1]); top = max(top, r[a]); e++; }
          if (L > 5 && top > 0.4) {
            for (let j = k; j < e; j++) { const a = (s0 + j) % m; j === k ? ctx.moveTo(p[a * 2], p[a * 2 + 1]) : ctx.lineTo(p[a * 2], p[a * 2 + 1]); }
            for (let j = e - 1; j >= k; j--) { const a = (s0 + j) % m, w = r[a] * base; ctx.lineTo(p[a * 2] - nx[a] * w, p[a * 2 + 1] - ny[a] * w); }
            ctx.closePath();
          }
          k = e;
        }
      }
    });
    ctx.fillStyle = colour; ctx.fill();
  }
  function shadow(ctx, alpha, ox, oz, sc) {
    const al = clamp(alpha, 0, 1) * 0.16, L = 7; if (al < 0.004) return;
    ctx.save(); ctx.transform(1, 0, 0, SE, 0, 0); ctx.fillStyle = `rgba(0,0,0,${(1 - pow(1 - al, 1 / L)).toFixed(4)})`;
    const drop = (p, r) => { const h = max(0, p.y), q = 34 * (1 - Math.exp(-h / 34)); return { x: ox + (p.x + 0.34 * q - ox) * sc, y: oz + (p.z + 0.13 * q - oz) * sc, r: r * sc, h }; };
    const flat = []; let end = null, last = null; // a chain of pieces shares its joints: each is dropped once
    for (const q of prims) if (!q.noShadow) {
      if (q.kind === CONE) { const a = end === q.A && last ? last : drop(q.A, q.sh || q.ra), b = q.A === q.B ? a : drop(q.B, q.rb); flat.push([a, b, a === last]); end = q.B; last = b; }
      else if (q.kind === BALL) { const d = drop(q.C, min(hypot(q.X.x * q.rx, q.Y.x * q.ry, q.Z.x * q.rz), hypot(q.X.z * q.rx, q.Y.z * q.ry, q.Z.z * q.rz))); flat.push([d, d]); }
      else if (q.kind === MESH) { if (q.foot) flat.push([drop(q.foot[0], q.foot[2]), drop(q.foot[1], q.foot[2])]); }
      else flat.push([drop(q.c0, q.h0 * 0.5), drop(q.c1, q.h1 * 0.5)]);
    }
    for (let l = 0; l < L; l++) {
      const g0 = mix(-4.2, 4.2, l / (L - 1)); ctx.beginPath();
      for (const [a, b, seen] of flat) {
        const r1 = a.r + g0 * (0.55 + a.h / 38), r2 = b.r + g0 * (0.55 + b.h / 38);
        if (r1 > 0.2 && !seen) { ctx.moveTo(a.x + r1, a.y); ctx.arc(a.x, a.y, r1, 0, TAU); }
        if (a === b || r2 <= 0.2) continue;
        ctx.moveTo(b.x + r2, b.y); ctx.arc(b.x, b.y, r2, 0, TAU);
        const dx = b.x - a.x, dy = b.y - a.y, d = hypot(dx, dy); if (d < 0.5 || r1 <= 0.2) continue;
        const nx = -dy / d, ny = dx / d;
        ctx.moveTo(a.x - nx * r1, a.y - ny * r1); ctx.lineTo(b.x - nx * r2, b.y - ny * r2); ctx.lineTo(b.x + nx * r2, b.y + ny * r2); ctx.lineTo(a.x + nx * r1, a.y + ny * r1); ctx.closePath();
      }
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- coats
  // Every method leaves its colour in px. Space: th = angle round the spine (0 top, +left), skull (x, y, z) on the unit ball.
  const rng = (seed) => { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const waves = (x, y, z, a) => sin(x * 0.31 + a) * cos(z * 0.27 - a * 1.7) + sin(y * 0.33 - a * 0.6 + z * 0.12);

  /* Random coat: blobs thrown at the animal standing in its rest pose. Each surface point knows where it sits in that pose, so a
     patch can run from the shoulder down a leg and never slides when the animal moves. Same seed, same coat, for ever. */
  const dice = new Map();
  function rollCoat(seed) {
    let c = dice.get(seed); if (c) return c;
    const r = rng(seed * 7919 + 13), kind = floor(r() * 4), blobs = [];
    const throwAt = (n, r0, r1, second) => { for (let i = 0; i < n; i++) {
      const w = r(), R = mix(r0, r1, r()), col = r() < second ? 2 : 1, a = r() * TAU;
      if (w < 0.56) { const z = mix(-24, 18, r()); blobs.push({ x: sin(a) * 14, y: 26 + cos(a) * 14, z, R, col }); }
      else if (w < 0.84) { const e = mix(-0.35, 1.2, r()); blobs.push({ x: sin(a) * cos(e) * 19, y: 54 + sin(e) * 15, z: 22 + cos(a) * cos(e) * 16, R: R * 0.82, col }); }
      else { const s = r() < 0.5 ? 1 : -1, f = r() < 0.5 ? 1 : -1; blobs.push({ x: s * 13, y: mix(4, 24, r()), z: f * 15, R: R * 0.8, col }); }
    } };
    if (kind !== 2) { // whatever the dice say, something shows on the face and on both flanks
      const s = r() < 0.5 ? 1 : -1, col = () => (kind === 0 && r() < 0.45 ? 2 : 1);
      blobs.push({ x: s * mix(5, 15, r()), y: mix(58, 68, r()), z: mix(26, 36, r()), R: mix(8, 12, r()), col: col() });
      for (const f of [s, -s]) blobs.push({ x: f * mix(9, 13, r()), y: mix(26, 38, r()), z: mix(-20, 8, r()), R: mix(8, 14, r()), col: col() });
    }
    if (kind === 0) throwAt(3 + floor(r() * 4), 10, 17, 0.45);                                     // calico
    else if (kind === 1) throwAt(2 + floor(r() * 3), 11, 18, 0);                                    // cow
    else if (kind === 2) throwAt(26 + floor(r() * 16), 3.2, 6.4, r() < 0.5 ? 0.3 : 0);               // speckles
    else { throwAt(1 + floor(r() * 3), 9, 15, 0.35); throwAt(9 + floor(r() * 9), 2.6, 5, 0.4); }    // both
    c = { blobs, wob: r() * 9, rough: mix(0.1, 0.24, r()), third: floor(r() * 3), socks: [0, 1, 2, 3].map(() => r() < 0.34 ? mix(0.55, 0.85, r()) : 2), sock: r() < 0.7 ? 1 : 2,
      tip: r() < 0.5 ? mix(0.45, 0.85, r()) : 2, tipCol: r() < 0.6 ? 1 : 2, ears: [0, 1].map(() => { const q = r(); return q < 0.3 ? 1 : q < 0.45 ? 2 : 0; }), snout: r() < 0.35 };
    if (dice.size > 200) dice.clear();
    dice.set(seed, c); return c;
  }

  function makeCoat(style, spec) {
    const fur = rgb(style.fur, '050505'), alt = rgb(style.fur2, '4A382F'), inner = rgb(style.inner, style.fur), pat = style.pattern || 'solid';
    const third = lum(fur) > 0.55 && lum(alt) > 0.35 ? rgb('26201D') : rgb('FBF5EA');
    const K = { fur, alt, inner, third, body() { put(fur); }, neck() { put(fur); }, leg() { put(fur); }, foot(n, s, f) { K.leg(n, 1, 0, s, f); }, tail() { put(fur); }, skull() { put(fur); }, snout() { put(fur); }, jaw() { K.snout(0.9, -1, 0); }, ear() { put(fur); }, wing(t) { put(tone(fur, -0.1 - 0.06 * t)); } };
    const two = (a, b, t) => { put(a); over(b, t); };
    if (pat === 'tabby') {
      const ring = (d, a, spanA, h) => { const k = a / spanA; return k * k >= 1 ? 0 : 1 - ss(abs(d) - h * pow(1 - k * k, 0.6), -0.35, 0.35); };
      const B = [[0, 1.5, 1.9], [0.24, 1.95, 2.1], [0.49, 1.5, 2.1], [0.74, 1.95, 2.1], [0.98, 1.45, 1.9]];
      K.body = (t, th, U, L, F, len) => { let m = 0; for (const b of B) m = max(m, ring((t - b[0]) * len, th, b[1], b[2])); two(fur, alt, m); };
      K.leg = (n, t, out, s, f, len) => two(fur, alt, max(ring((t - 0.56) * 20, Math.acos(clamp(out, -1, 1)), 1.35, 1.35), ring((t - 0.86) * 20, Math.acos(clamp(out, -1, 1)), 1.35, 1.35)));
      K.tail = (t, U, len) => { let m = ss(t, 0.89, 0.91); for (const i of [2.5, 4.7, 6.9, 9.1]) m = max(m, 1 - ss(abs(t - i / 12) * len - 1.25, -0.35, 0.35)); two(fur, alt, m); };
      const S = [[0, 0.62, 0, 1.6, 1.7], [0.27, 0.68, 0.3, 1.5, 1.5], [0, 1.75, 0, 2.95, 1.7], [0.36, 1.85, 0.42, 2.75, 1.5], [0.98, 0.02, 1.5, -0.25, 1.25], [0.94, -0.42, 1.42, -0.95, 1.2]];
      K.skull = (x, y, z) => {
        const l = abs(asin(clamp(x, -1, 1))), e = atan2(y, z), kx = 20.8, ky = 16.5 * cos(l); let m = 0;
        for (const [l0, e0, l1, e1, h] of S) { const ax = l0 * kx, ay = e0 * ky, bx = (l1 - l0) * kx, by = (e1 - e0) * ky, t = clamp(((l * kx - ax) * bx + (e * ky - ay) * by) / (bx * bx + by * by + 1e-6), 0, 1), k = 2 * t - 1; m = max(m, 1 - ss(hypot(l * kx - ax - bx * t, e * ky - ay - by * t) - h * pow(max(0, 1 - k * k), 0.6), -0.35, 0.35)); }
        two(fur, alt, m);
      };
      K.foot = () => put(fur);
    } else if (pat === 'tuxedo') {
      K.body = (t, th, U, L, F) => two(fur, alt, max(ss(-U, 0.12, 0.24), ss(t, 0.62, 0.74) * ss(F, 0.08, 0.24) * ss(-U, -0.35, -0.18)));
      K.neck = (t, F, L) => two(fur, alt, ss(F, 0.14, 0.3) * (1 - ss(abs(L), 0.72, 0.88)));
      K.leg = (n, t) => two(fur, alt, ss(t, 0.68, 0.76));
      K.tail = (t) => two(fur, alt, ss(t, 0.78, 0.85));
      K.skull = (x, y, z) => two(fur, alt, ss(z, 0.17, 0.33) * ss(-y - 0.07 + max(0, 1 - abs(x) / 0.33) * 0.3, 0, 0.13));
      K.snout = () => put(alt); K.jaw = () => put(alt);
    } else if (pat === 'points') {
      K.leg = (n, t) => two(fur, alt, ss(t, 0.44, 0.9)); K.tail = (t) => two(fur, alt, ss(t, 0.02, 0.28));
      K.skull = (x, y, z) => two(fur, alt, 1 - ss(hypot(x * 0.9, (y + 0.12) * 0.85, (z - 0.96) * 0.72), 0.5, 0.95));
      K.snout = () => put(alt); K.jaw = () => put(alt); K.ear = (s, t) => two(fur, alt, ss(t, 0.04, 0.5));
    } else if (pat === 'patches') {
      const el = (a, b, c, d) => a * a / (b * b) + c * c / (d * d);
      K.body = (t, th) => { const a = el(t - 0.68, 0.34, wrap(th - 0.56), 1.28), b = el(t - 0.19, 0.36, wrap(th + 0.76), 1.38), c = el(t - 0.82, 0.26, wrap(th + 1.38), 0.92); put(fur); over(alt, 1 - ss(min(a, c), 0.86, 1)); over(third, 1 - ss(b, 0.86, 1)); };
      K.neck = (t, F, L) => two(fur, alt, ss(L, 0.12, 0.28) * (1 - ss(t, 0.45, 0.68)));
      K.leg = (n, t) => { put(fur); if (n === 'legFL') over(alt, 1 - ss(t, 0.42, 0.54)); if (n === 'legBR') over(third, 1 - ss(t, 0.48, 0.6)); };
      K.tail = (t) => { put(fur); over(alt, ss(t, 0.26, 0.34)); over(third, ss(t, 0.64, 0.72)); };
      K.skull = (x, y, z) => { put(fur); over(third, 1 - ss(hypot(x + 0.6, y - 0.4, z + 0.38), 0.72, 0.84)); over(alt, 1 - ss(hypot(x - 0.55, y - 0.65, z - 0.06), 0.72, 0.84)); };
      K.ear = (s) => put(s > 0 ? alt : third);
    } else if (pat === 'spots') {
      const D = [[0.14, 0.25], [0.24, -1.25], [0.34, 1.32], [0.48, -0.35], [0.56, 1.45], [0.64, -1.42], [0.74, 0.42], [0.84, -0.95], [0.28, 2.35], [0.68, -2.3]];
      K.body = (t, th) => { let m = 9; for (const d of D) m = min(m, ((t - d[0]) / 0.145) ** 2 + (wrap(th - d[1]) / 0.56) ** 2); two(fur, alt, 1 - ss(m, 0.8, 1)); };
      K.leg = (n, t) => { put(fur); if (n === 'legFL' || n === 'legBR') over(alt, 1 - ss(abs(t - 0.42) / 0.14, 0.72, 1)); };
      K.tail = (t) => two(fur, alt, 1 - ss(min(abs(t - 0.24), abs(t - 0.52), abs(t - 0.8)) / 0.085, 0.74, 1));
      K.skull = (x, y, z) => two(fur, alt, 1 - ss(min(hypot(x - 0.36, y - 0.72, z - 0.52) / 0.27, hypot(x + 0.58, y - 0.28, z - 0.23) / 0.25, hypot(x - 0.1, y - 0.47, z + 0.8) / 0.28), 0.82, 1));
    } else if (pat === 'random') {
      const R = rollCoat(Number(style.patternSeed) || 1), C = [fur, alt, R.third === 0 ? third : R.third === 1 ? blendRgb(fur, alt, 0.5) : tone(alt, lum(alt) > 0.5 ? -0.4 : 0.35)];
      const flat = Float64Array.from(R.blobs.flatMap((b) => [b.x, b.y, b.z, b.R, b.col])), n5 = flat.length;
      const at = (x, y, z) => {
        put(fur); const w = 1 + R.rough * waves(x, y, z, R.wob); let one = -9, two2 = -9;
        for (let i = 0; i < n5; i += 5) {
          const r = flat[i + 3] * w, dx = x - flat[i], dy = y - flat[i + 1], dz = z - flat[i + 2], dd = dx * dx + dy * dy + dz * dz; if (dd > (r + 0.5) * (r + 0.5)) continue;
          const d = r - sqrt(dd); if (flat[i + 4] === 1) { if (d > one) one = d; } else if (d > two2) two2 = d;
        }
        over(C[1], ss(one, -0.4, 0.4)); over(C[2], ss(two2, -0.4, 0.4));
      };
      const legAt = { legFL: 0, legFR: 1, legBL: 2, legBR: 3 };
      K.at = at;
      K.body = (t, th, U, L, F) => at(L * 14.5, 26 + U * 14.5, mix(-15, 13, t) + (F || 0) * 14);
      K.neck = (t, F, L) => at(L * 13, mix(27, 48, t) + sqrt(max(0, 1 - F * F - L * L)) * 5 - F * 3, mix(13, 21, t) + F * 12);
      K.leg = (n, t, out, s, f) => { at(s * (8 + out * 6.5), mix(25, 1, t), (f ? 15 : -16)); const k = R.socks[legAt[n]]; over(C[R.sock], ss(t, k - 0.03, k + 0.03)); };
      K.tail = (t, U) => { at(0, 33 + U * 4 + t * 22, -24 - t * 30); over(C[R.tipCol], ss(t, R.tip - 0.03, R.tip + 0.03)); };
      K.skull = (x, y, z) => at(x * 20, 54 + y * 16, 22 + z * 17);
      K.snout = (t, U, L) => { if (R.snout) put(C[1]); else at(L * 8, 48 + U * 6, 38 + t * 8); };
      K.ear = (s, t) => { const k = R.ears[s > 0 ? 0 : 1]; if (k) put(C[k]); else at(s * 14, 68 + t * 14, 20); };
    } else if (pat === 'breed' && spec && spec.coat) spec.coat(K, two);
    return K;
  }
  // ---------------------------------------------------------------- breeds
  // h: leg length, long: extra body length, skull: half sizes, tail: [length, root, tip], ear: blade sizes
  const CAT_EAR = { at: [14.2, 14, -1], w: 11, l: 28.5, shape: 0.84, lean: 0.08 };
  const KINDS = {};          // renderers of animals that do not stand on four legs: { solve(pose, style, B), build(pose, style, B), face(ctx, q, style, scale) }
  const SPECIES = {
    cat: { kind: 'cat', skull: [26, 20, 21.5], h: 1, long: 0, body: 1, neck: 1, leg: 1, tail: [52, 4.5, 1.7], ear: CAT_EAR, eye: { az: 0.485, el: 0.12, r: 5.6, w: 1.5 } },
    sphynx: { kind: 'cat', skull: [23, 19.5, 21], h: 1.06, long: 0, body: 0.9, neck: 0.8, leg: 0.84, tail: [56, 3.1, 1.1], wrinkle: true, cheek: 0.7, headUp: 3.5,
      ear: { at: [13.6, 11.5, -1], w: 14, l: 34, shape: 0.72, lean: 0.3, narrow: 0.62 }, eye: { az: 0.47, el: 0.1, r: 5.7, w: 1.5, slant: 0.32 } },
    corgi: { kind: 'dog', skull: [24.5, 19.5, 20], h: 0.66, long: 9, body: 1.0, neck: 1.02, leg: 0.95, tail: [9, 5.2, 3.6], tailUp: 0.5, headUp: 1.5,
      ear: { at: [13, 13.5, -1], w: 9.8, l: 27, shape: 0.55, lean: 0.16 }, snout: { l: 13.5, r0: 9.6, r1: 6.2, y: -6.5 }, eye: { az: 0.5, el: 0.2, r: 3.7, w: 0.9 }, rump: 1.12,
      coat(K, two) {
        const { fur, alt } = K;
        K.body = (t, th, U, L, F) => two(fur, alt, max(ss(-U, 0.2, 0.36), ss(t, 0.8, 0.92) * ss(F, 0.0, 0.25) * (1 - ss(U, 0.1, 0.4)), (1 - ss(t, 0.02, 0.12)) * ss(-F, 0.35, 0.6) * ss(-U, -0.25, 0)));
        K.neck = (t, F) => two(fur, alt, ss(F, -0.35, 0.0));
        K.leg = (n, t, o, s, f) => two(fur, alt, ss(t, f ? 0.4 : 0.55, f ? 0.52 : 0.66)); K.tail = (t) => two(fur, alt, ss(t, 0.7, 0.9));
        K.skull = (x, y, z) => two(fur, alt, max(ss(z, 0.1, 0.3) * (1 - ss(abs(x), 0.06 + 0.12 * ss(-y, -0.6, 0.1), 0.14 + 0.13 * ss(-y, -0.6, 0.1))) * (1 - ss(y, 0.8, 0.92)), ss(-y, 0.16, 0.3) * ss(z, -0.05, 0.15)));
        K.snout = () => put(alt); K.jaw = () => put(alt);
      } },
    husky: { kind: 'dog', skull: [24.5, 20, 20.5], h: 1.06, long: 4, body: 1.02, neck: 1.12, leg: 1, tail: [44, 4.4, 3.4], tailUp: 0.75, tailCurl: 4.5, bushy: 0.65, headUp: 2,
      ear: { at: [12.5, 14.5, -1], w: 8.4, l: 21, shape: 0.8, lean: 0.04 }, snout: { l: 15.5, r0: 10, r1: 6.4, y: -6 }, eye: { az: 0.47, el: 0.17, r: 4.2, w: 1.5 },
      coat(K, two) {
        const { fur, alt } = K;
        K.body = (t, th, U, L, F) => two(fur, alt, max(ss(-U, 0.02, 0.16), ss(t, 0.82, 0.95) * ss(F, 0.05, 0.3) * (1 - ss(U, 0.1, 0.4))));
        K.neck = (t, F, L) => two(fur, alt, ss(F, -0.12, 0.1));
        K.leg = (n, t, o) => two(fur, alt, max(ss(t, 0.3, 0.42), 1 - ss(o, -0.4, -0.1))); K.tail = (t, U) => two(fur, alt, max(ss(t, 0.86, 0.94), K.plume * ss(-U, 0.15, 0.4)));
        K.skull = (x, y, z) => { // open white face under a dark cap that dips between the eyes
          const cap = 0.36 - 0.62 * (1 - ss(abs(x), 0.05, 0.2)) + 0.32 * ss(abs(x), 0.22, 0.42) - 0.55 * ss(abs(x), 0.52, 0.8);
          two(fur, alt, ss(z, 0.0, 0.18) * ss(cap - y, -0.05, 0.05));
        };
        K.snout = (t, U, L) => two(alt, fur, (1 - ss(t, 0.1, 0.55)) * ss(U, 0.72, 0.9)); K.jaw = () => put(alt);
      } },
    dachshund: { kind: 'dog', skull: [22, 18.5, 20.5], h: 0.52, long: 27, body: 0.86, neck: 0.94, leg: 0.86, tail: [36, 3.9, 1.3], tailUp: 0.55, headUp: 5,
      ear: { at: [16.5, 9.5, -1.5], w: 10, l: 29, shape: 0.82, lean: 0.1 }, snout: { l: 21, r0: 9, r1: 5.4, y: -5.5 }, eye: { az: 0.5, el: 0.24, r: 3.9, w: 0.9 },
      coat(K, two) {
        const { fur, alt } = K;
        K.body = (t, th, U, L, F) => two(fur, alt, max((1 - ss(hypot((abs(L) - 0.42) * 1.5, U + 0.35), 0.22, 0.32)) * ss(t, 0.85, 0.95), (1 - ss(t, 0, 0.06)) * ss(-U, 0.35, 0.55)));
        K.neck = (t, F, L) => two(fur, alt, (1 - ss(t, 0.1, 0.2)) * ss(F, 0.35, 0.5) * ss(abs(L), 0.18, 0.3));
        K.leg = (n, t) => two(fur, alt, ss(t, 0.5, 0.64));
        K.skull = (x, y, z) => two(fur, alt, max(1 - ss(hypot(abs(x) - 0.36, y - 0.6, (z - 0.72) * 0.8), 0.1, 0.15), ss(-y, 0.18, 0.32) * ss(z, 0.3, 0.45)));
        K.snout = (t, U) => two(alt, fur, ss(U, 0.3, 0.5)); K.jaw = () => put(alt);
      } },
    poodle: { kind: 'dog', skull: [22.5, 19, 19.5], h: 1.0, long: 0, body: 0.9, neck: 0.95, leg: 0.8, tail: [23, 2.9, 2.4], tailUp: 1.35, headUp: 4, curly: true,
      ear: { at: [16, 10, -1], w: 8, l: 25, shape: 0.85, lean: 0.12 }, snout: { l: 16.5, r0: 7.6, r1: 5, y: -5.5 }, eye: { az: 0.46, el: 0.12, r: 3.9, w: 0.9 },
      coat(K, two) { const { alt } = K; K.leg = (n, t) => put(alt); K.snout = () => put(alt); K.jaw = () => put(alt); K.tail = () => put(alt); K.skull = (x, y, z) => two(K.fur, alt, ss(z, 0.25, 0.45) * ss(-y, -0.3, -0.15)); } },
    crab: { kind: 'crab' },
  };
  const specOf = (style) => SPECIES[(style && style.species) || 'cat'] || SPECIES.cat;
  const earStyleOf = (style) => style.earStyle || 'upright';
  // the original rig keeps drawing the classic cat; everything else is ours
  const handles = (style) => !!style && (specOf(style) !== SPECIES.cat || earStyleOf(style) !== 'upright' || style.pattern === 'random');

  // ---------------------------------------------------------------- four-legged skeleton
  const num = (v, d, a, b) => clamp(v == null || !isFinite(Number(v)) ? d : Number(v), a, b);
  const legNames = ['legFL', 'legFR', 'legBL', 'legBR'];
  // cat-sized poses fitted to the build of a breed
  function fit(pose, B) {
    if (B.h === 1 && !B.long && !B.headUp && !B.headOut && !B.wide && !B.front) return pose;
    const p = {}; for (const k in pose) p[k] = pose[k] && typeof pose[k] === 'object' ? Object.assign({}, pose[k]) : pose[k];
    const drop = 28 * (1 - B.h), low = (y) => y - drop * ss(y, 7, 24), dc = p.chest.y - low(p.chest.y), level = 1 - ss(p.chest.y - p.pelvis.y, 7, 19), L = B.long * level;
    p.pelvis.y = low(p.pelvis.y); p.chest.y -= dc; p.head.y += (B.headUp || 0) - dc + (B.front || 0) * level; p.chest.y += (B.front || 0) * level; p.head.z += B.headOut || 0;
    if (B.wide) for (const l of legNames) p[l].x *= B.wide;
    p.pelvis.z -= L * 0.55; p.legBL.z -= L * 0.55; p.legBR.z -= L * 0.55; p.chest.z += L * 0.45; p.head.z += L * 0.45; p.legFL.z += L * 0.45; p.legFR.z += L * 0.45;
    return p;
  }
  function withDims(style, B, fn) {
    const D = Rig.DIM, old = { skull: D.skull, thigh: D.thigh, shin: D.shin, upper: D.upper, fore: D.fore, tailLen: D.tailLen, tailR0: D.tailR0, tailR1: D.tailR1 };
    const H = num(style.head, 1, 0.75, 1.35), T = num(style.tail, 1, 0.35, 1.45), F = num(style.fluff, 1, 0.65, 2.6), k = mix(1, B.h, 0.9);
    D.skull = B.skull.map((v) => v * H); D.thigh = 11.5 * k; D.shin = 11 * k; D.upper = 10.5 * k * (B.arm || 1); D.fore = 10.5 * k * (B.arm || 1); D.tailLen = B.tail[0] * T; D.tailR0 = B.tail[1] * pow(F, 0.85); D.tailR1 = B.tail[2] * F;
    try { return fn(H); } finally { Object.assign(D, old); }
  }
  const solve = (pose, style) => { const B = specOf(style); if (B.kind === 'crab') return crabBones(pose.crab || crabRest(), pose); if (KINDS[B.kind]) return KINDS[B.kind].solve(pose, style, B); return withDims(style, B, (H) => {
    const sk = Rig.solve(fit(pose, B)); if (B.snout) sk.mouthAt = sk._.hp(0, (B.snout.y - 3.8) * H, (11 + B.snout.l * 0.86) * H); holdOf(sk, pose, B); return sk; }); };
  // what it carries things with: the mouth, or the raised hand of an ape
  function holdOf(sk, pose, B) { if (B.hold === 'hand') sk.holdAt = add(sk[(pose.dog && pose.dog.hand) === 'legFR' ? 'legFR' : 'legFL'].foot, V(0, 3, 0)); }

  // ---------------------------------------------------------------- ears
  /* An ear is a blade bent along its length, in skull units (x out to its own side, y up, z forward). bend: angle added per step about the
     sideways axis (+ = forwards). Style decides the bend, breed decides the size. */
  function earPath(kind, G, e, size, flop) {
    const n = 7, pts = []; let l = G.l * size, w = G.w * mix(1, size, G.kind ? 1 : 0.6), lean = G.lean + (e.splay || 0) * 0.9, back = (e.pitch || 0) * 0.9, twist = 0, at = G.at, bend = () => 0, wide = (t) => pow(1 - t, G.shape) * (1 + 0.1 * sin(PI * t)) * (G.narrow ? mix(G.narrow, 1, ss(t, 0, 0.3)) : 1), start = 0;
    if (kind === 'upright' && G.kind === 'round') { wide = (t) => sqrt(max(0.02, 1 - (2 * mix(0.24, 1, t) - 1) ** 2)); twist = G.twist || 0; }
    else if (kind === 'upright' && G.kind === 'leaf') { wide = (t) => mix(0.5, 1, ss(t, 0, 0.32)) * pow(max(0, 1 - pow(t, 2.6)), 0.7) + 0.02; twist = G.twist || 0; const droop = G.droop || 0; bend = () => droop / n; lean -= (e.splay || 0) * 0.3; lean -= (flop || 0) * 0.25; }
    else if (kind === 'upright' && G.kind === 'flap') { wide = (t) => mix(0.92, 1, ss(t, 0, 0.3)) * pow(1 - t, 0.62) + 0.03; twist = 0.4; bend = (t) => t > 0.28 && t < 0.75 ? 0.6 + 0.12 * (flop || 0) : 0; }
    else if (kind === 'folded') { // short ear, creased near the base, its flap resting on the brow
      l = min(l, 28 * size) * 0.84; w = 9.4 * size ** 0.5; at = [12.6, 12.6, 1.5]; lean = 0.52 + (e.splay || 0) * 0.5; back *= 0.4; start = -0.1; twist = 0.5;
      bend = (t) => t > 0.12 && t < 0.5 ? 0.76 : 0.04; wide = (t) => (1 - 0.1 * ss(t, 0, 0.3)) * pow(1 - pow(t, 1.8), 0.85) + 0.05;
    }
    else if (kind === 'curled') { l *= 1.02; lean += 0.05; start = 0.3; twist = 0.35; bend = (t) => t > 0.36 ? -0.46 : 0; wide = (t) => 0.98 * pow(1 - t * 0.97, 0.78); }
    else if (kind === 'airplane') { lean += 1.12; twist = 0.35; l *= 0.95; }
    else if (kind === 'floppy') { l = max(l, 26 * size); w = max(min(w, 10.5), 8) * 0.95; at = [G.at[0] + 1.6, min(G.at[1], 10.5), G.at[2]]; lean = 2.62 - (flop || 0) - max(0, (e.splay || 0)) * 0.5; start = 0; twist = 0.55; wide = (t) => (0.62 + 0.38 * ss(t, 0, 0.62)) * sqrt(max(0, 1 - pow(t, 4.5))) + 0.03; }
    let a = start; const step = l / n; let c = V(at[0], at[1], at[2]);
    // out = direction the ear leans to (its own side), about the forward axis
    const fwd = (q) => { const y = cos(q), z = sin(q); return V(y * sin(lean), y * cos(lean), z); };
    const W0 = V(cos(lean), -sin(lean), 0);
    if (kind === 'floppy') { // leaves the skull sideways, then hangs
      const out = V(0.9, 0.42, 0), down = V(sin(lean), cos(lean), sin(-back) * 0.8);
      for (let i = 0; i <= n; i++) { const t = i / n; pts.push({ c, w: w * wide(t), W: unit(V(-0.22, 0.05, 1)), t }); const k = ss(t, 0, 0.2); c = add(c, unit(add(mul(out, 1 - k), down, k)), step); }
      return pts;
    }
    for (let i = 0; i <= n; i++) {
      const t = i / n, W = unit(add(W0, V(0, 0, -1), twist * (kind === 'folded' ? 1 : 0.6)));
      pts.push({ c, w: w * wide(t), W, t }); a += bend(t); c = add(c, fwd(a - back), step);
    }
    return pts;
  }
  const earKinds = { upright: ['upright', 'upright'], folded: ['folded', 'folded'], curled: ['curled', 'curled'], foldLeft: ['folded', 'upright'], foldRight: ['upright', 'folded'], airplane: ['airplane', 'airplane'], floppy: ['floppy', 'floppy'] };
  function buildEar(sk, side, kind, G, e, size, flop, H, K, bare) {
    const A = sk.headAxes, sc = hypot(A.y.x, A.y.y, A.y.z), dir = (v) => V(A.x.x * v.x * side + A.y.x * v.y + A.z.x * v.z, A.x.y * v.x * side + A.y.y * v.y + A.z.y * v.z, A.x.z * v.x * side + A.y.z * v.y + A.z.z * v.z);
    const P = part({ join: kind === 'folded' ? 1.4 : 2, rim: kind === 'folded' ? [0.3, 1.4] : G.kind && kind === 'upright' ? [1.2, 3.6] : kind === 'floppy' ? [1.2, 3.2] : [4, 11], kin: null, ear: side });
    const pts = earPath(kind, G, e, size, flop), show = K.inner.some((v, i) => abs(v - K.fur[i]) > 6) || bare;
    const S = (s, t, f) => {
      K.ear(side, t); // f > 0: the side of the blade that faces the viewer; the hollow is on the front
      if (kind === 'folded' && t > 0.2) { px[0] *= 0.93; px[1] *= 0.92; px[2] *= 0.92; }
      const hollow = kind === 'folded' || kind === 'floppy' ? 0 : ss(f * side, 0.05, 0.24); // fades as the ear turns its edge to you: it must not blink
      if (hollow > 0 && show) over(K.inner, hollow * (G.kind && kind === 'upright' ? 1 - ss(hypot(s, (t - 0.42) / 0.5), 0.58, 0.74) : (1 - ss(abs(s) + 0.6 * ss(t, 0.3, 0.86), 0.5, 0.66)) * ss(t + 0.12 * s * s, 0.05, 0.16)));
    };
    const world = pts.map((q) => ({ c: add(sk.head, dir(mul(q.c, H))), W: unit(dir(q.W)), w: q.w * sc * H, t: q.t }));
    for (let i = 0; i + 1 < world.length; i++) blade(P, world[i].c, world[i + 1].c, unit(add(world[i].W, world[i + 1].W)), world[i].w, world[i + 1].w, 1.25, S, world[i].t, world[i + 1].t);
    return world;
  }

  // ---------------------------------------------------------------- build a cat or a dog
  function puff(p, C, R, n, shade, noShadow) { // a cloud of curls
    sphere(p, C, R * 0.86, shade, noShadow); prims[prims.length - 1].sh = R * 1.05; // casts the shadow of the whole cloud
    for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, r = sqrt(1 - y * y), a = i * 2.39996; sphere(p, add(C, V(cos(a) * r, y, sin(a) * r), R * 0.72), R * 0.42, shade, true); }
  }
  function quadruped(pose, style, B, ex) {
    const p = fit(pose, B), H = num(style.head, 1, 0.75, 1.35), size = num(style.ears, 1, 0.5, 1.55), fl = num(style.fluff, 1, 0.65, 2.6);
    const sk = Rig.solve(p), I = sk._, F = I.F, up = I.up, kx = F.kx, K = makeCoat(style, B), dog = p.dog || {}, isDog = Boolean(B.snout);
    begin();
    const long = 28 + B.long, fat = clamp(pow(long / max(I.sl, 8), 0.25), 0.93, 1.13), bk = B.body * kx, back = unit(I.back), sl = max(8, I.sl);
    const curl = (c) => (t, nx, ny, nz) => { const f = ny * SE + nz * CE; put(c); over(tone(c, -0.2), (1 - ss(f, 0.18, 0.62)) * 0.85); };

    // torso and neck
    const body = part({ join: 4 }), rp = mix(14.8, 19, up) * fat * bk * (B.rump || 1), rm = mix(14.4, 19, up) * fat * bk * (B.belly || 1), rc = mix(14.6, 16.4, up) * fat * bk * (B.breast || (isDog ? 1.03 : 1)), rn = mix(10.6, 12.6, up) * B.neck * kx;
    const rad = (t) => (1 - t) * (1 - t) * rp + 2 * t * (1 - t) * rm + t * t * rc, NB = 7, NN = 4;
    const floor0 = p.root.y, flat = (c, r) => { const h = c.y - floor0; return h < r ? V(c.x, floor0 + max(h, r * 0.62), c.z) : c; }; // resting on the floor, not in it
    for (let i = 0; i < NB; i++) {
      const t0 = i / NB, t1 = (i + 1) / NB, a = bez(sk.pelvis, I.mid, sk.chest, t0), b = bez(sk.pelvis, I.mid, sk.chest, t1), f = unit(sub(b, a), V(0, 0, 1)), u = unit(add(back, f, -dot(back, f))), l = cross(u, f);
      cone(body, flat(a, rad(t0)), rad(t0), flat(b, rad(t1)), rad(t1), (t, x, y, z) => { const U = x * u.x + y * u.y + z * u.z, L = x * l.x + y * l.y + z * l.z; K.body(t, atan2(L, U), U, L, x * f.x + y * f.y + z * f.z, sl); }, t0, t1);
    }
    const tf = unit(V(sk.chest.x - sk.pelvis.x, 0, sk.chest.z - sk.pelvis.z), V(0, 0, 1));
    for (let i = 0; i < NN; i++) {
      const t0 = i / NN, t1 = (i + 1) / NN, a = bez(sk.chest, I.neckCtl, sk.head, t0), b = bez(sk.chest, I.neckCtl, sk.head, t1), u = unit(sub(b, a)), low = (1 - ss(u.y, 0.05, 0.35)) * ss(back.y, 0, 0.3), f = unit(add(mul(add(tf, u, -dot(tf, u)), 1 - low), V(tf.x * u.y, -dot(tf, u), tf.z * u.y), low), V(0, 0, 1)), l = cross(u, f); // the throat stays below as the head goes down
      cone(body, a, mix(rc, rn, sqrt(t0)), b, mix(rc, rn, sqrt(t1)), (t, x, y, z) => K.neck(t, x * f.x + y * f.y + z * f.z, x * l.x + y * l.y + z * l.z), t0, t1);
    }
    if (B.curly) { puff(part({ join: 1.5, melt: 0.5, kin: 'chest' }), add(sk.chest, tf, 1), 16.5 * fl ** 0.25 * kx, 26, curl(K.fur)); }

    // legs
    const rest = (1 - ss(sk.pelvis.y - floor0, 15 * mix(1, B.h, 0.6), 23 * mix(1, B.h, 0.6))) * (1 - ss(abs(p.root.roll), 0.2, 0.6));
    for (const n of legNames) {
      const L = sk[n], s = L._side, P = part({ join: mix(5, 3, rest), melt: 1.6, rim: [0.7, 3.6] }), top = lerp(L.hip, L._front ? sk.chest : sk.pelvis, 0.22);
      const ctl = V(L.knee.x * 1.7 - (L.hip.x + L.paw.x) * 0.35, L.knee.y * 1.7 - (L.hip.y + L.paw.y) * 0.35, L.knee.z * 1.7 - (L.hip.z + L.paw.z) * 0.35);
      const k = B.leg * kx, r0 = (L._front ? 7.4 * (B.shoulder || 1) : mix(8.6, 12, up) * (B.thigh || 1)) * k, r1 = (L._front ? 6.4 * (B.shoulder || 1) : mix(7.2, 9.5, up)) * k, r2 = 5.1 * k * (B.shank || 1), out = F.dir(V(s, 0, 0.35)), M = 5, r = (t) => (1 - t) * (1 - t) * r0 + 2 * t * (1 - t) * r1 + t * t * r2;
      for (let i = 0; i < M; i++) { const t0 = i / M, t1 = (i + 1) / M, a = bez(top, ctl, L.paw, t0), b = bez(top, ctl, L.paw, t1), d = unit(sub(b, a), V(0, -1, 0)); cone(P, a, r(t0), b, r(t1), (t, x, y, z) => K.leg(n, t, (x * out.x + y * out.y + z * out.z) / 1.06, s, L._front, undefined, x * d.x + y * d.y + z * d.z), t0, t1); }
      if (B.hoof) { const hr = 5 * B.leg * (B.shank || 1) * (B.hoofR || 1) * kx, dark = B.hoof; cone(P, L.paw, r2, add(L.foot, L.dir, 0.5), hr, (t) => { if (t > 0.45) put(dark); else K.leg(n, 1, 0, s, L._front); }); cone(P, add(L.foot, L.dir, -0.6), hr, add(L.foot, L.dir, 2.4), hr * 0.9, (t, x) => { put(dark); if (B.cloven) over(tone(dark, -0.5), (1 - ss(abs(x * F.dir(V(1, 0, 0)).x + 0), 0.06, 0.16)) * ss(t, 0.5, 0.8)); }); }
      else { const fr = (B.paw || 1) * (B.leg < 0.9 ? 0.94 : 1); cone(P, add(L.foot, L.dir, -1.6), 4.9 * fr * kx, add(L.foot, L.dir, 2.2), 4.6 * fr * kx, () => K.foot(n, s, L._front)); }
      if (B.curly) puff(P, lerp(L.paw, L.knee, 0.18), 7.6 * fl ** 0.2, 12, curl(K.fur));
    }
    if (rest > 0.05) for (const [a, b] of [['legFL', 'legFR'], ['legFL', 'legBL'], ['legFR', 'legBR']]) { const q = sk[a].foot, w = sk[b].foot, hi = max(q.y, w.y) - floor0 - 5, r = 4.6 * rest - max(0, hi); if (r > 1.2) cone(body, q, r, w, r, () => K.body(0.6, PI, -1, 0, 0, sl)); }

    // tail
    K.plume = ss(p.tail.curlUp || 0, 1.2, 2.2);   // the pale underside shows once the tail curls over the back
    const tl = part({ chain: true, join: B.bushy ? 2 : 4, rim: [0.8, 4] }), n = sk.tail.length - 1, bushy = B.bushy || 0, tr = (i) => I.tr(i) * (1 + bushy * sin(PI * clamp(i / n * 0.9 + 0.08, 0, 1))), len = Rig.DIM.tailLen;
    if (!B.noTail) for (let i = 0; i < n; i++) { const a = sk.tail[i], b = sk.tail[i + 1], d = unit(sub(b, a)), u = unit(add(unit(sub(a, sk.pelvis)), d, -dot(unit(sub(a, sk.pelvis)), d))); cone(tl, a, tr(i), b, tr(i + 1), (t, x, y, z) => K.tail(t, x * u.x + y * u.y + z * u.z, len), i / n, (i + 1) / n); }
    if (B.tuft) { const d = unit(sub(sk.tail[n], sk.tail[n - 2])), tc = B.tuftCol ? B.tuftCol(K) : K.alt, w = B.tuft * fl ** 0.5; cone(tl, sk.tail[n], w * 0.55, add(sk.tail[n], d, w * 0.9), w, () => put(tc)); cone(tl, add(sk.tail[n], d, w * 0.9), w, add(sk.tail[n], d, w * 2.7), 0.7, () => put(tc)); }
    if (B.curly) puff(tl, sk.tail[n], 8.2 * fl ** 0.5, 16, curl(K.fur));

    // skull and what grows on it
    const S = Rig.DIM.skull, A = sk.headAxes, sc = hypot(A.y.x, A.y.y, A.y.z), hsx = hypot(A.x.x, A.x.y, A.x.z), hp = I.hp, X = unit(A.x), Y = unit(A.y), Z = unit(A.z), hk = 0.8 * H * kx;
    const skull = part({ join: 4, rim: [0.9, 5], kin: 'head' }), skullShade = (x, y, z) => K.skull(x, y, z);
    ball(skull, sk.head, X, Y, Z, S[0] * hsx, S[1] * sc, S[2] * hsx, skullShade);
    if (B.cheek) for (const s of [1, -1]) cone(skull, hp(s * 9 * H, -4 * H, 13 * H), 5.2 * hk, hp(s * 3 * H, -8.5 * H, 16.5 * H), 4.8 * hk, (t, x, y, z) => K.skull(s * 0.35, -0.42, 0.85));
    let tip = hp(0, -3 * H, 21 * H), nose = null, mouth = null;
    if (isDog) {
      const q = B.snout, o = clamp((p.mouth && p.mouth.open) || 0, 0, 1.1), j = max(o, dog.jaw || 0), sn = part({ join: 3, rim: [0.8, 3], kin: 'head' }), z0 = 11 * H, z1 = z0 + q.l * H, y0 = (q.y + 1) * H, y1 = (q.y - 1 + o * 2.5) * H;
      if (j > 0.05) {
        const jw = part({ join: 1.5, rim: [0.5, 2] }), jy = (q.y - 6 - j * 8) * H, a = hp(0, (q.y - 4.5) * H, z0), b = hp(0, jy, (z0 + z1) / 2 + q.l * 0.26 * H - j * 2.4);
        cone(part({ join: 0.6 }), hp(0, (q.y - 3) * H, z0), q.r0 * 0.66 * hk, hp(0, (q.y - 3 - j * 3.4) * H, z1 - 3.4 * H), q.r1 * 0.74 * hk, () => put([110, 28, 42]), 0, 1, true);
        cone(jw, a, q.r0 * 0.62 * hk, b, q.r1 * 0.66 * hk, () => K.jaw());
        const tg = clamp(dog.tongue == null ? j * 0.5 : dog.tongue, 0, 1.4), sw = (dog.tongueSide || 0), t0 = hp(0, (q.y - 3.8 - j * 5.2) * H, z1 - 7 * H), t1 = hp(sw * 1.6, (q.y - 3.6 - j * 5.6) * H, z1 - 1.5 + tg * 0.8), t2 = hp(sw * 4.4, (q.y - 5 - j * 5.4 - tg * 6.6) * H, z1 + 0.6 - tg * 0.8);
        if (tg > 0.05) { const T = part({ join: 0.8, rim: [0.3, 1.4] }), pink = (t, x) => { put([240, 128, 142]); over([206, 84, 104], 0.6 * (1 - ss(abs(x), 0.05, 0.22)) * ss(t, 0, 0.3)); }; cone(T, t0, 2.6 * hk, t1, 3.5 * hk, pink, 0, 0.4, true); cone(T, t1, 3.5 * hk, t2, 3.4 * hk, pink, 0.4, 1, true); }
        mouth = b;
      }
      const u = Y, l = X;
      const snoutShade = (t, x, y, z) => K.snout(t, x * u.x + y * u.y + z * u.z, x * l.x + y * l.y + z * l.z);
      for (const s of q.split ? [1, -1] : [0]) cone(sn, hp(s * (q.split || 0) * 0.6 * H, y0, z0), q.r0 * hk, hp(s * (q.split || 0) * H, y1, z1), q.r1 * hk, snoutShade);
      if (q.pad) { const [rx, ry, rz, dy, dz] = q.pad, c = q.padCol ? q.padCol(K) : K.inner, w = [q.holeX || 0.42, q.holeY || 0.1, q.hole || 0.17]; // a broad soft muzzle or a pig's disc, with its nostrils
        ball(part({ join: q.padJoin == null ? 1.6 : q.padJoin, rim: [0.5, 2.2], kin: q.padJoin ? null : 'head' }), hp(0, y1 + (dy || 0) * H, z1 + (dz || 0) * H), X, Y, Z, rx * hk, ry * hk, rz * hk, (x, y, z) => { put(c); if (q.padTop) K.snout(1, y, x); if (q.padTop) over(c, 1 - ss(y, 0.12, 0.3)); over(tone(c, lum(c) < 0.2 ? -0.6 : -0.62), (1 - ss(hypot((abs(x) - w[0]) * 1.15, (y - w[1]) * (q.holeTall || 1)), w[2] * 0.75, w[2])) * ss(z, 0.1, 0.3)); }); }
      nose = hp(0, y1 + q.r1 * 0.62 * H, z1 + q.r1 * 0.62 * H); tip = hp(0, y1 - 2, z1 + q.r1 * H + 1.5); if (!mouth) mouth = hp(0, y1 - q.r1 * H * 0.8, z1);
      const N = part({ join: 0.4 }); const dark = q.noseCol ? q.noseCol(K) : style.nose ? K.inner : [34, 26, 28], nz = q.nose == null ? 1 : q.nose;
      if (nz) ball(N, nose, X, Y, Z, 3.5 * hk * nz, 2.6 * hk * nz, 2.4 * hk * nz, (x, y, z) => { put(dark); over([255, 255, 255], 0.5 * (1 - ss(hypot(x - 0.25, y - 0.55), 0.16, 0.34))); });
    }
    if (B.curly) { const T = part({ join: 1.2, melt: 0.5, rim: [1, 4], kin: 'head' }); puff(T, hp(0, 15.5 * H, -1 * H), 15.4 * hk * fl ** 0.25, 26, curl(K.fur), true); for (const s of [1, -1]) puff(T, hp(s * 8.5 * H, 11.5 * H, 1 * H), 9.4 * hk, 14, curl(K.fur), true); }
    const kinds = earKinds[earStyleOf(style)] || earKinds.upright, ears = [];
    if (B.ear) [[1, p.earL], [-1, p.earR]].forEach(([s, e], i) => {
      const flop = clamp((dog.flop || 0), -0.5, 2.2), w = buildEar(sk, s, kinds[i], B.ear, e, size, flop, H, K, B.wrinkle); ears.push(w);
      if (B.curly && kinds[i] === 'floppy') { const Q = part({ join: 1, melt: 0.5, rim: [1, 3.5] }); puff(Q, w[3].c, 7.4 * hk, 12, curl(tone(K.fur, -0.07)), true); puff(Q, w[6].c, 9 * hk, 16, curl(tone(K.fur, -0.07)), true); }
    });
    if (B.ear) sk.earL = { base: ears[0][0].c, tip: ears[0][ears[0].length - 1].c }; if (B.ear) sk.earR = { base: ears[1][0].c, tip: ears[1][ears[1].length - 1].c };
    sk.nose = nose; sk.mouthAt = mouth || tip; holdOf(sk, pose, B);
    const ringAt = (t, th) => { const C = bez(sk.pelvis, I.mid, sk.chest, t), f = unit(sub(bez(sk.pelvis, I.mid, sk.chest, t + 0.05), bez(sk.pelvis, I.mid, sk.chest, t - 0.05)), V(0, 0, 1)), u = unit(add(back, f, -dot(back, f))), l = cross(u, f); return add(C, add(mul(u, cos(th)), l, sin(th)), rad(t) * 1.01); };
    const neckAt = (t, th) => { const C = bez(sk.chest, I.neckCtl, sk.head, t), u = unit(sub(bez(sk.chest, I.neckCtl, sk.head, t + 0.05), bez(sk.chest, I.neckCtl, sk.head, t - 0.05))), f = unit(add(tf, u, -dot(tf, u)), V(0, 0, 1)), l = cross(u, f); return add(C, add(mul(f, cos(th)), l, sin(th)), mix(rc, rn, sqrt(t)) * 1.01); };
    const q0 = { sk, p, K, B, H, isDog, ringAt, neckAt, hp, hk, X, Y, Z, S, kx, fl, I, F, tf, rad, up, rest, bk, floor0, style, curl, size, back, tr };
    if (B.grow) B.grow(q0);
    return q0;
  }

  // bare skin: folds on the brow, neck, shoulders and haunches
  function folds(ctx, q, scale) {
    const { sk, H, K, ringAt, neckAt } = q, line = (n, fn, w) => { // thickest in the middle, gone at the ends
      const pts = []; for (let i = 0; i <= n; i++) { const v = fn(i / n); pts.push(v); }
      for (let i = 0; i < n; i++) { const a = pts[i], b = pts[i + 1]; if (!a.ok || !b.ok) continue; ctx.lineWidth = max(0.5 / scale, w * pow(sin(PI * (i + 0.5) / n), 0.6)); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    };
    ctx.lineCap = 'round'; ctx.strokeStyle = css(tone(blendRgb(K.fur, [170, 70, 70], 0.3), -0.24), 0.85);
    const D = decal(sk, 0, 0.62, H, 1.6);
    for (const s of [1, -1]) for (const [x, len, y, w] of [[1.5, 8, 4.5, 0.8], [4.4, 9.5, 5, 0.85]]) line(12, (t) => D(s * (x + (t - 0.5) * (t - 0.5) * x * 0.55 + t * t * x * 0.25), y + (t - 0.35) * len), w);
    for (const [y, x, w] of [[-1.6, 8.5, 0.95], [-4.4, 6.5, 0.8]]) line(12, (t) => { const u = 2 * t - 1; return D(u * x, y - 1.4 * u * u + 0.8 * cos(u * 5)); }, w);
    const on = (P) => { const v = project(P); return { x: v.x, y: v.y, ok: abs(depthAt(v.x, v.y) - v.depth) < 1.7 }; };
    for (const [t, a, w] of [[0.3, 1.05, 1.1], [0.52, 0.85, 1]]) line(16, (k) => { const th = (2 * k - 1) * a; return on(neckAt(t - 0.09 * cos(th * 1.4), th)); }, w);
    for (const s of [1, -1]) for (const [t, th0, th1, bow, w] of [[0.93, 0.35, 1.25, 0.05, 1.05], [0.82, 0.4, 1.35, 0.055, 1], [0.71, 0.55, 1.2, 0.05, 0.8], [0.2, 0.5, 1.35, -0.06, 1.05], [0.32, 0.65, 1.25, -0.055, 0.85]]) line(12, (k) => on(ringAt(t + bow * sin(PI * k) - 0.06 * k, s * mix(th0, th1, k))), w);
  }

  // ---------------------------------------------------------------- faces
  // f(a, b) -> point on the skull, a units to the animal's left and b up from the anchor
  function decal(sk, az, el, H, tol = 1.3) {
    const S = Rig.DIM.skull, A = sk.headAxes, hp = sk._.hp, d = V(sin(az) * cos(el), sin(el), cos(az) * cos(el)), k = 1 / hypot(d.x / S[0], d.y / S[1], d.z / S[2]), P = mul(d, k);
    const n = unit(V(P.x / S[0] ** 2, P.y / S[1] ** 2, P.z / S[2] ** 2)), t = unit(V(n.z, 0, -n.x), V(1, 0, 0)), b = cross(n, t);
    return (a, c) => {
      let q = add(add(P, t, a), b, c); q = mul(q, 1 / hypot(q.x / S[0], q.y / S[1], q.z / S[2]));
      const m = V(q.x / S[0] ** 2, q.y / S[1] ** 2, q.z / S[2] ** 2), l = hypot(m.x, m.y, m.z), w = hp(q.x, q.y, q.z), s = project(w);
      const f = ((A.x.y * m.x + A.y.y * m.y + A.z.y * m.z) * SE + (A.x.z * m.x + A.y.z * m.y + A.z.z * m.z) * CE) / l / 0.8;
      return { x: s.x, y: s.y, f, ok: f > 0.06 && depthAt(s.x, s.y) < s.depth + tol };
    };
  }
  const poly = (ctx, pts) => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); };
  function openLine(ctx, pts) { let pen = false; ctx.beginPath(); for (const p of pts) { if (p.ok) { pen ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); pen = true; } else pen = false; } ctx.stroke(); }
  function face(ctx, q, style, scale) {
    const { sk, p, K, B, H, isDog } = q, e = p.eyes, G = B.eye, es = num(style.eyeSize, 1, 0.55, 1.5), ps = num(style.pupilSize, 0.68, 0.25, 0.96), al = ctx.globalAlpha;
    const cols = { 1: rgb(style.eye, 'EAB73C'), [-1]: rgb(style.eyeRight || style.eye, 'EAB73C') }, pupil = rgb(style.pupil, '050505'), dark = lum(K.fur) < 0.22;
    const open = clamp(e.open == null ? 1 : e.open, 0, 1.25), hap = clamp(e.happy || 0, 0, 1), diz = clamp(e.dizzy || 0, 0, 1), R = G.r * es, W = G.w * pow(es, 0.8) * mix(2.25, 0.85, clamp((ps - 0.3) / 0.65, 0, 1));
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const s of [1, -1]) {
      const D = decal(sk, s * G.az + clamp(e.lookX || 0, -1, 1) * 0.09, G.el + clamp(e.lookY || 0, -1, 1) * 0.08, H), c = D(0, 0), vis = ss(c.f, 0.08, 0.26); if (vis <= 0) continue;
      ctx.globalAlpha = al * vis;
      const shut = max(hap, 1 - ss(open, 0.3, 0.55)), lid = isDog ? (dark ? tone(K.fur, 0.55) : [38, 26, 22]) : dark ? cols[s] : tone(K.fur, -0.52);
      const wide = (a) => 0.45 + 0.55 * clamp(a * 1.15, 0, 1), minW = 0.95 / scale;
      if (diz > 0.5) { const pts = []; for (let i = 0; i <= 30; i++) { const t = i / 30, a = t * TAU * 2.15 + (e.phase || 0) * s, r = (R + 0.5) * (0.06 + 0.94 * t); pts.push(D(cos(a) * r * s, sin(a) * r)); } ctx.strokeStyle = css(lid); ctx.lineWidth = max(minW, max(1.3, W * 0.8) * wide(c.f)); openLine(ctx, pts); continue; }
      if (shut > 0.5) { // closed: a soft U; happy: an arch
        const up = hap > 0.4 ? 1 : -1, r = max(R, isDog ? 4.6 : R), pts = []; for (let i = 0; i <= 14; i++) { const a = PI * i / 14; pts.push(D(cos(a) * r, up * (sin(a) * r * 0.62 - 1.6))); }
        ctx.strokeStyle = css(lid); ctx.lineWidth = max(minW, max(1.4, W * 0.95) * wide(c.f)); openLine(ctx, pts); continue;
      }
      const o = min(open, 1), top = open > 1 ? open : mix(0.3, 1, clamp((o - 0.12) / 0.88, 0, 1)), sl = G.slant || 0, ring = (r) => { const pts = []; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, x = cos(a) * r, y = sin(a) * r * (sin(a) > 0 ? top : 1); pts.push(D(x, y * (1 - sl * 0.45) + x * s * sl)); } return pts; };
      const seen = ring(R).filter((v) => v.ok); if (seen.length < 7) continue;
      poly(ctx, seen); ctx.closePath(); ctx.fillStyle = css(pupil); ctx.fill(); ctx.strokeStyle = css(cols[s]); ctx.lineWidth = max(minW, W * wide(c.f));
      if (seen.length === 26) ctx.stroke(); else openLine(ctx, ring(R));
      if (isDog) { const h = D(-1.1 * es, 1.3 * es); if (h.ok) { ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.ellipse(h.x, h.y, 1.05 * es * wide(c.f) * H, 1.15 * es * H, 0, 0, TAU); ctx.fill(); } }
    }
    ctx.globalAlpha = al;
    if (B.whiskers) whiskers(ctx, q, B.whiskers, scale);
    if (B.mark) B.mark(ctx, q, scale);
    const mo = clamp((p.mouth && p.mouth.open) || 0, 0, 1.15);
    if (!isDog && mo > 0.03) {
      const D = decal(sk, 0, -0.3, H), vis = ss(D(0, 0).f, 0.06, 0.24), w = mix(2.8, 8, sqrt(min(1, mo))), h = 11.5 * mo; if (vis > 0) {
        const blob = (kx, ky, y0, c) => { const pts = []; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, v = D(cos(a) * w * kx, y0 + sin(a) * h * ky); if (v.ok) pts.push(v); } if (pts.length > 4) { poly(ctx, pts); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); } };
        ctx.globalAlpha = al * vis; blob(1, 0.6, 3 - h * 0.55, '#A32A38'); blob(0.6, 0.22, 3 - h * 0.86, '#F2878C');
        if (mo > 0.35) for (const s of [1, -1]) { const f = [[0.74, 1.7], [0.36, 2.2], [0.54, -2.4 * mo]].map(([x, y]) => D(s * w * x, y + 0.5)); if (f.every((v) => v.ok)) { poly(ctx, f); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); } } ctx.globalAlpha = al;
      }
    }
    if (B.wrinkle || (!isDog && style.nose)) { // small nose and mouth of the cats
      const D = decal(sk, 0, -0.06, H, 7), c = D(0, 0), vis = ss(c.f, 0.2, 0.42) * (1 - ss(mo, 0.05, 0.25)); if (vis > 0) {
        const col = lum(K.inner) > 0.35 ? tone(K.inner, -0.18) : [214, 128, 140]; ctx.globalAlpha = al * vis; const f = [[-2.3, 0.8], [0, 1.3], [2.3, 0.8], [0.6, -1.3], [-0.6, -1.3]].map(([x, y]) => D(x, y - 1.5)); poly(ctx, f); ctx.closePath(); ctx.fillStyle = css(col); ctx.fill();
        ctx.strokeStyle = css(rimOf(K.fur)); ctx.lineWidth = max(minLine(scale), 0.9); openLine(ctx, [[-3.4, -4.6], [-1.7, -5.4], [0, -3.2], [1.7, -5.4], [3.4, -4.6]].map(([x, y]) => D(x, y))); ctx.globalAlpha = al;
      }
    }
    spinner(ctx, sk, p);
  }
  const minLine = (s) => 0.9 / s;
  function whiskers(ctx, q, w, scale) { // [length, x, y, z, colour] in skull units
    const { sk, H } = q, hp = sk._.hp, a = ctx.globalAlpha; ctx.lineCap = 'round'; ctx.strokeStyle = w[4] || 'rgba(70,56,50,.6)'; ctx.lineWidth = max(0.7, minLine(scale) * 0.8);
    for (const s of [1, -1]) for (const k of [1, 0, -1]) {
      const A = hp(s * w[1] * H, (w[2] + k * 1.1) * H, w[3] * H), B = hp(s * (w[1] + w[0]) * H, (w[2] + k * 4.2 - 1) * H, (w[3] - 3) * H), M = add(lerp(A, B, 0.5), V(0, 1.2, 0)), P = project(A), m = project(M), e = project(B);
      if (depthAt(P.x, P.y) > P.depth + 4) continue; ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.quadraticCurveTo(m.x, m.y, e.x, e.y); ctx.stroke();
    } ctx.globalAlpha = a;
  }
  function spinner(ctx, sk, p) { // loading: eight spokes turning over the head
    const a = clamp((p.spinner && p.spinner.alpha) || 0, 0, 1); if (a < 0.02) return;
    const h = project(sk.crown || add(sk.head, V(0, 34, 0))), base = ctx.globalAlpha; ctx.lineCap = 'round';
    for (const pass of [0, 1]) for (let i = 0; i < 8; i++) { const b = i / 8 * TAU, age = (((p.spinner.phase || 0) - i / 8) % 1 + 1) % 1; ctx.globalAlpha = base * a; ctx.strokeStyle = pass ? css(blendRgb([40, 40, 44], [186, 186, 190], ss(age, 0.1, 0.95))) : '#FAFAF7'; ctx.lineWidth = pass ? 2.6 : 5.2; ctx.beginPath(); ctx.moveTo(h.x + sin(b) * 5, h.y - cos(b) * 5); ctx.lineTo(h.x + sin(b) * 8.6, h.y - cos(b) * 8.6); ctx.stroke(); }
    ctx.globalAlpha = base;
  }

  // ---------------------------------------------------------------- crab
  /* Crab pose (all optional): x, z, y = body centre; yaw/roll/pitch; feet[8] = floor points in body space {x, y, z};
     claw: [{x, y, z, open, big}] L then R = where the hand is; eyes: {up, lookX, lookY, open}; sand 0..1 = how deep it is dug in. */
  const crabHome = [0, 1, 2, 3].map((i) => ({ x: [38, 46, 47, 40][i], z: [20, 8, -8, -22][i] }));
  const crabRest = () => ({ y: 17, yaw: 0, roll: 0, pitch: 0, sand: 0, feet: [1, -1].flatMap((s) => crabHome.map((h) => V(h.x * s, 0, h.z))), claw: [1, -1].map((s) => ({ x: 26 * s, y: 19, z: 31, open: 0.5, turn: 0.1, lift: 0.75 })), eyes: { up: 1, lookX: 0, lookY: 0, open: 1 } });
  function crabFrame(c, root) {
    const cy = cos(c.yaw), sy = sin(c.yaw), cp = cos(c.pitch || 0), sp = sin(c.pitch || 0), cr = cos(c.roll || 0), sr = sin(c.roll || 0), O = V(root.x || 0, (root.y || 0) + c.y, root.z || 0);
    const dir = (v) => { const x1 = v.x * cr - v.y * sr, y1 = v.x * sr + v.y * cr, y2 = y1 * cp - v.z * sp, z2 = y1 * sp + v.z * cp; return V(x1 * cy + z2 * sy, y2, -x1 * sy + z2 * cy); };
    return { O, dir, at: (x, y, z) => add(O, dir(V(x, y, z))), floor: (v) => V(O.x + v.x * cy + v.z * sy, (root.y || 0) + v.y, O.z - v.x * sy + v.z * cy) };
  }
  function crabBones(c, pose) {
    const F = crabFrame(c, pose.root || { x: 0, y: 0, z: 0 }), foot = (i) => F.floor(c.feet[i]), hand = (i) => { const h = c.claw[i]; return F.at(h.x, h.y - 17, h.z); }, f8 = F.dir(V(0, 0, 0.8)), x8 = F.dir(V(0.8, 0, 0)), y8 = F.dir(V(0, 0.8, 0));
    const sk = { root: F.O, pelvis: F.at(0, 0, -9), chest: F.at(0, -4, 3), spine: F.O, neck: F.O, head: F.at(0, 0, -7), crown: F.at(0, 42, 4), headAxes: { x: x8, y: y8, z: f8 },
      legFL: { foot: hand(0) }, legFR: { foot: hand(1) }, legBL: { foot: foot(3) }, legBR: { foot: foot(7) }, tail: [F.at(0, 0, -14)], frame: F };
    Object.defineProperty(sk, '_', { value: { F: { dir: F.dir, kx: 1 }, mid: F.at(0, 3, -3), neckCtl: F.at(0, 0, 3), back: F.dir(V(0, 1, 0)), up: 0, sl: 24, hp: (x, y, z) => add(add(add(sk.head, x8, x), y8, y), f8, z) }, enumerable: false });
    return sk;
  }
  function crab(pose, style) {
    const c = Object.assign(crabRest(), pose.crab), sk = crabBones(c, pose), F = sk.frame, K = makeCoat(style, SPECIES.crab), { fur, alt } = K, pat = style.pattern || 'solid', bk = pow(num(style.chub, 1, 0.78, 1.4), 0.7), hs = num(style.head, 1, 0.75, 1.35), stalk = num(style.ears, 1, 0.5, 1.55), cs = pow(num(style.tail, 1, 0.35, 1.45), 0.6);
    begin();
    const shell = part({ join: 2, rim: [1, 5], kin: 'shell' }), X = F.dir(V(1, 0, 0)), Y = F.dir(V(0, 1, 0)), Z = F.dir(V(0, 0, 1)), wide = 25.5 * bk, tall = 12.6 * bk, deep = 17.5 * bk;
    const shellShade = (x, y, z) => {
      if (pat === 'random') K.at(x * 15, 26 + y * 14, z * 17); else if (pat === 'spots' || pat === 'patches') K.body(clamp(z * 0.5 + 0.5, 0, 1), x * 1.8); else if (pat === 'tabby') { put(fur); over(alt, (1 - ss(abs(((x * 3.4 + 40) % 1) - 0.5), 0.13, 0.19)) * ss(y, 0.1, 0.35)); } else put(fur);
      over(alt, ss(-y, 0.18, 0.34));                                     // pale underside
      if (y > 0) { over(tone(fur, 0.32), 0.55 * (1 - ss(hypot((x + 0.36) * 1.1, (y - 0.78) * 1.2, (z - 0.22) * 1.6), 0.2, 0.34))); if (pat === 'breed' || pat === 'solid') for (const [a, b] of [[-0.3, -0.35], [0.3, -0.35], [0, -0.55], [-0.52, 0.02], [0.52, 0.02]]) over(tone(fur, -0.16), 0.9 * (1 - ss(hypot(x - a, z - b), 0.07, 0.11))); }
    };
    ball(shell, F.at(0, 0, 0), X, Y, Z, wide, tall, deep, shellShade);
    for (const s of [1, -1]) { // broad shoulders with small teeth along the edge
      ball(shell, F.at(s * 9 * bk, 0.6, 5 * bk), X, Y, Z, 18.6 * bk, 11.4 * bk, 13 * bk, (x, y, z) => shellShade((x * 18.6 + s * 9) / 25.5, y, (z * 13 + 5) / 17.5));
      for (const [x, z] of [[27.4, 6], [24.2, 11.4]]) cone(shell, F.at(s * (x - 5) * bk, 0, z * bk), 3.2, F.at(s * x * bk, 1.6, (z + 1.6) * bk), 0.9, () => put(fur));
    }
    // eight walking legs: hip, a knee held high, a pointed foot
    c.feet.forEach((f, i) => {
      const s = i < 4 ? 1 : -1, k = i % 4, hip = F.at(s * [17, 20, 19.5, 16][k] * bk, -4.5, [8, 2.6, -3.6, -9][k] * bk), foot = F.floor(f), P = part({ join: 0.8, melt: 0.6, rim: [0.6, 2.6], kin: 'shell' }), m = lerp(hip, foot, 0.5), bend = unit(add(V(0, 1, 0), F.dir(V(s, 0.35, 0)), 0.55)), reach = hypot(foot.x - hip.x, foot.y - hip.y, foot.z - hip.z), up = sqrt(max(9, (20 * (c.legs || 1)) ** 2 - (reach / 2) ** 2)), knee = add(m, c.tuck ? unit(sub(m, F.O)) : bend, up), wrist = lerp(knee, foot, 0.55);
      const leg = () => put(fur); cone(P, hip, 3.6, knee, 3.3, leg); cone(P, knee, 3.3, wrist, 2.4, leg); cone(P, wrist, 2.4, foot, 0.8, (t) => { put(fur); over(tone(fur, -0.38), ss(t, 0.45, 0.6)); });
    });
    // claws
    c.claw.forEach((h, i) => {
      const s = i ? -1 : 1, big = cs * (h.big || (i ? 1 : 1.14)), sh = F.at(s * 15 * bk, -2, 12 * bk), H = F.at(h.x, h.y - 17, h.z), arm = part({ join: 1.2, melt: 0.8, rim: [0.6, 2.8] }), hand = part({ join: 0.8, melt: 0.3, rim: [0.8, 3] }), el = add(lerp(sh, H, 0.42), F.dir(V(s * 11, 2, -1)));
      const aim = unit(F.dir(unit(V(s * (h.turn == null ? 0 : h.turn) - s * 0.35, h.lift == null ? 0.35 : h.lift, 1)))), sideways = unit(cross(aim, unit(add(F.dir(V(0, 1, 0)), F.dir(V(0, 0, 0.3)))))), n = cross(sideways, aim), leg = () => put(fur);
      cone(arm, sh, 4.4, el, 4.6, leg); cone(arm, el, 4.6, add(H, aim, -5 * big), 4, leg);
      const palm = (x, y, z) => { put(fur); over(tone(fur, 0.32), 0.5 * (1 - ss(hypot(x + 0.3, y - 0.55), 0.18, 0.34))); };
      ball(hand, add(H, aim, 1.6 * big), sideways, n, aim, 8.4 * big, 6.8 * big, 9.4 * big, palm);
      const o = clamp(h.open || 0, 0, 1.2) * 0.72, tipCol = (t) => { put(fur); over(alt, ss(t, 0.62, 0.8)); };
      for (const [k, len, w] of [[s, 18, 3.9], [-s, 15.5, 3.1]]) { // two fingers that bow apart and meet at the tips
        const q = add(add(H, aim, 7 * big), sideways, k * 4.7 * big), a1 = unit(add(aim, sideways, k * (0.42 + o))), m = add(q, a1, len * 0.5 * big), a2 = unit(add(aim, sideways, k * (-0.78 + o * 1.15))), t = add(m, a2, len * 0.56 * big);
        cone(hand, q, w * big, m, w * 0.82 * big, tipCol, 0, 0.5); cone(hand, m, w * 0.82 * big, t, 1.05 * big, tipCol, 0.5, 1);
      }
      sk[i ? 'legFR' : 'legFL'].foot = add(H, aim, 12 * big);
    });
    // eyes on stalks
    const ey = c.eyes, eyes = [];
    for (const s of [1, -1]) {
      const u = clamp(ey.up == null ? 1 : ey.up, 0.05, 1.3) * stalk, st = part({ join: 1.2, kin: 'shell' }), a = F.at(s * 6.6, 7.5, 12.4 * bk), b = F.at(s * (8 + 1.2 * u) + (ey.lookX || 0) * 1.6, 8 + 14.5 * u, 14 * bk + (ey.lookY || 0) * -1.2), r = 5 * hs * num(style.eyeSize, 1, 0.55, 1.5);
      cone(st, a, 2.7, b, 2.4, () => put(fur)); const P = part({ join: 0.6, rim: [0.6, 2.4] }), E0 = add(b, F.dir(V(0, 2.4, 0.6))); sphere(P, E0, r, () => put([255, 255, 255])); eyes.push([E0, r, s]);
    }
    sk.crabEyes = eyes; sk.mouthAt = F.at(0, -2.5, 17.5 * bk);
    return { sk, p: pose, c, K, F, bk, isCrab: true };
  }
  function crabFace(ctx, q, style, scale) {
    const { sk, c, F, bk, K, p } = q, e = Object.assign({}, c.eyes), pe = p.eyes || {}, al = ctx.globalAlpha, pupil = rgb(style.pupil, '16110F'), front = F.dir(V(0, 0, 1)), fz = front.y * SE + front.z * CE;
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const [C, r, s] of sk.crabEyes) {
      const o = project(C), col = rgb(s > 0 ? style.eye : style.eyeRight || style.eye, '3A2A22'), open = clamp(e.open == null ? 1 : e.open, 0, 1), dir = unit(F.dir(V((e.lookX || 0) * 0.55 + s * 0.08, (e.lookY || 0) * 0.45 + 0.02, 1))), k = project(add(C, dir, r * 0.62)), f = dir.y * SE + dir.z * CE; if (depthAt(o.x, o.y) > o.depth + r + 1.5) continue;
      ctx.strokeStyle = css(tone(K.fur, -0.5));
      if ((pe.dizzy || 0) > 0.5) { ctx.lineWidth = 1.3; ctx.beginPath(); for (let i = 0; i <= 26; i++) { const t = i / 26, a = t * TAU * 2 + (pe.phase || 0) * s; const x = o.x + cos(a) * r * 0.8 * t, y = o.y + sin(a) * r * 0.8 * t; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); continue; }
      if ((pe.happy || 0) > 0.5 || open < 0.35) { ctx.fillStyle = css(K.fur); ctx.beginPath(); ctx.arc(o.x, o.y, r - 0.2, 0, TAU); ctx.fill(); ctx.lineWidth = 1.5; ctx.beginPath(); if ((pe.happy || 0) > 0.5) ctx.arc(o.x, o.y + 1.4, r * 0.55, PI * 1.12, PI * 1.88); else ctx.arc(o.x, o.y - 1.2, r * 0.6, PI * 0.12, PI * 0.88); ctx.stroke(); continue; }
      if (f < 0.05) continue;
      const ps = num(style.pupilSize, 0.68, 0.25, 0.96), sq = mix(0.55, 1, f); ctx.globalAlpha = al * ss(f, 0.05, 0.3);
      ctx.fillStyle = css(col); ctx.beginPath(); ctx.ellipse(k.x, k.y, r * 0.68 * sq, r * 0.68 * open, 0, 0, TAU); ctx.fill(); ctx.fillStyle = css(pupil); ctx.beginPath(); ctx.ellipse(k.x, k.y, r * 0.68 * ps * sq, r * 0.68 * ps * open, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.arc(k.x - r * 0.2, k.y - r * 0.24, r * 0.17, 0, TAU); ctx.fill(); ctx.globalAlpha = al;
    }
    if (fz > 0.12) { // mouth and cheeks on the front of the shell
      const S = (x, y) => { const X = x / (25.5 * bk), Y0 = y / (12.6 * bk), z = 17.5 * bk * sqrt(max(0, 1 - X * X - Y0 * Y0)), w = project(F.at(x, y, z + 0.6 * bk)); return { x: w.x, y: w.y, ok: depthAt(w.x, w.y) < w.depth + 2.6 }; }, mo = clamp((p.mouth && p.mouth.open) || 0, 0, 1);
      ctx.globalAlpha = al * ss(fz, 0.12, 0.4);
      for (const s of [1, -1]) { const k = S(s * 11.5, 0.6); if (k.ok) { ctx.fillStyle = 'rgba(255,120,120,.5)'; ctx.beginPath(); ctx.ellipse(k.x, k.y, 3 * fz, 1.8, 0, 0, TAU); ctx.fill(); } }
      if (mo > 0.08) { const pts = []; for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; const v = S(cos(a) * mix(2.4, 5, mo), 0.4 + sin(a) * 4.6 * mo); if (v.ok) pts.push(v); } if (pts.length > 5) { poly(ctx, pts); ctx.closePath(); ctx.fillStyle = '#7C1F28'; ctx.fill(); } }
      else { ctx.strokeStyle = css(tone(K.fur, -0.5)); ctx.lineWidth = max(1.25, minLine(scale)); openLine(ctx, [-4.4, -3, -1.5, 0, 1.5, 3, 4.4].map((x) => S(x, 1.9 - 1.9 * (1 - (x / 4.4) ** 2)))); }
      ctx.globalAlpha = al;
    }
    spinner(ctx, sk, p);
  }
  function sand(ctx, q, front) { // the pit it digs itself into
    const k = clamp(q.c.sand || 0, 0, 1); if (k < 0.02) return; const o = project(V(q.F.O.x, 0, q.F.O.z)), a = ctx.globalAlpha; ctx.globalAlpha = a * min(1, k * 1.6);
    const w = 44 * mix(0.7, 1, k), h = 15 * k, r = rng(77), pts = []; for (let i = 0; i <= 22; i++) { const t = i / 22, x = mix(-w, w, t); pts.push([o.x + x, o.y + 8 - sin(PI * t) * (front ? h * 0.75 : h * 1.45) - (r() - 0.5) * 2.4 * k]); }
    ctx.beginPath(); pts.forEach((v, i) => i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1])); ctx.quadraticCurveTo(o.x + w * 0.9, o.y + 16, o.x, o.y + 17); ctx.quadraticCurveTo(o.x - w * 0.9, o.y + 16, o.x - w, o.y + 8); ctx.closePath();
    ctx.lineJoin = 'round'; ctx.strokeStyle = Rig.COLORS.sticker; ctx.lineWidth = 5; if (!front) ctx.stroke(); ctx.fillStyle = front ? '#EBCB8E' : '#D9B473'; ctx.fill();
    if (front) { ctx.fillStyle = '#CFA765'; for (let i = 0; i < 13; i++) { const x = (r() * 2 - 1) * w * 0.8; ctx.beginPath(); ctx.arc(o.x + x, o.y + 7 + r() * 6 - (1 - (x / w) ** 2) * h * 0.3, 0.8 + r() * 0.5, 0, TAU); ctx.fill(); } }
    ctx.globalAlpha = a;
  }

  function dirt(ctx, sk, d) { // clods flying out from under the paws, back between the hind legs
    const F = sk._.F, a = ctx.globalAlpha, r = rng(5); ctx.lineWidth = 1.6; ctx.strokeStyle = Rig.COLORS.sticker;
    const hole = project(lerp(sk.legFL.foot, sk.legFR.foot, 0.5)); ctx.globalAlpha = a * min(1, d.dig); ctx.fillStyle = 'rgba(92,62,38,.55)'; ctx.beginPath(); ctx.ellipse(hole.x, hole.y + 2, 17, 5.5, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 9; i++) { const u = (d.digPhase + i / 9) % 1, side = r() * 2 - 1, far = 24 + r() * 34, up = 16 + r() * 20, sz = 1.7 + r() * 1.8, w = project(add(lerp(sk.legFL.foot, sk.legFR.foot, 0.5), F.dir(V(side * (8 + 26 * u), up * 4 * u * (1 - u), -far * u)))); ctx.globalAlpha = a * min(1, d.dig) * (1 - ss(u, 0.75, 1)); ctx.fillStyle = i % 2 ? '#7A5232' : '#94673F'; ctx.beginPath(); ctx.arc(w.x, w.y, sz, 0, TAU); ctx.stroke(); ctx.fill(); }
    ctx.globalAlpha = a;
  }
  function drops(ctx, sk, d) { // water that misses the mouth: it drips off the tongue, and while it is drinking it splashes over the far rim
    const F = sk._.F, a = ctx.globalAlpha, r = rng(7), up = d.splash || 0, m = lerp(sk.mouthAt, sk.nose, 0.3 + 0.7 * up); ctx.lineWidth = 1.2; ctx.strokeStyle = '#4A9BC4'; ctx.fillStyle = '#8FD0EE';
    for (let i = 0; i < 5; i++) {
      const u = (d.dripPhase + i / 5) % 1, side = r() * 2 - 1, out = r(), sz = 1.2 + 0.7 * r(), v = add(m, F.dir(V(side * (3 + 13 * u * up), 0, up * (5 + (8 + 12 * out) * u)))), y = v.y + up * (2 + 34 * u * (0.6 + 0.4 * out)) - (1 - up) * 9 - (26 + 26 * up) * u * u; if (y < sk.root.y + 1) continue;
      const w = project(V(v.x, y, v.z)); ctx.globalAlpha = a * min(1, d.drip) * ss(u, 0, 0.12) * (1 - ss(u, 0.8, 1)); ctx.beginPath(); ctx.ellipse(w.x, w.y, sz * 0.85, sz * 1.25, 0, 0, TAU); ctx.fill(); ctx.stroke();
    }
    ctx.globalAlpha = a;
  }
  function foam(ctx, sk, c) { // little bubbles from the crab's mouth
    const o = project(sk.mouthAt), a = ctx.globalAlpha, r = rng(9);
    for (let i = 0; i < 6; i++) { const u = ((c.foamPhase || 0) + i / 6) % 1, x = o.x + (r() * 2 - 1) * 9 + sin(u * 9 + i) * 2.4, y = o.y - 3 - u * 30, R = (1.5 + r() * 1.9) * ss(u, 0, 0.25); if (R < 0.3) continue; ctx.globalAlpha = a * c.foam * (1 - ss(u, 0.7, 1)); ctx.fillStyle = 'rgba(214,240,255,.55)'; ctx.strokeStyle = 'rgba(120,170,205,.95)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - R * 0.3, y - R * 0.35, R * 0.26, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = a;
  }

  // ---------------------------------------------------------------- draw
  /* draw(ctx, pose, { x, y, scale, shadow, fx, outline, rim, view }, style, hooks)
     hooks.behind(ctx, sk) / hooks.front(ctx, sk): drawn under and over the animal, with sampleDepth() valid. */
  function draw(ctx, pose, opts, style, hooks) {
    const o = opts || {}, scale = o.scale || 1, B = specOf(style); let res = scale;
    if (!ctx.save) return solve(pose, style);
    if (ctx.getTransform) { const m = ctx.getTransform(); res *= hypot(m.a, m.b) || 1; }
    const run = () => {
      const kind = KINDS[B.kind], q = kind ? kind.build(pose, style, B) : B.kind === 'crab' ? crab(pose, style) : quadruped(pose, style, B, hooks), sk = q.sk, edge = style.outlineWidth == null ? 1 : num(style.outlineWidth, 1, 0, 2.2), root = pose.root || {};
      const clipY = q.c && q.c.sand > 0.02;
      PAD = max(4.6, 3.1 * edge + 1.2); grid(clamp((B.curly ? 2.1 : B.fine ? round(28 + 10 * (q.blur || 0)) / 20 : 1.85) / res, res > 3.2 ? 0.42 : 0.64, 0.85)); splat(); fuse(B.curly ? 0.55 : B.kind === 'crab' ? 0.65 : B.soft || 1.0); paintCells(B.fine, q.blur > 0.6);
      ctx.save(); ctx.translate(o.x || 0, o.y || 0); ctx.scale(scale, scale);
      const sh = pose.shadow || {}; if (o.shadow !== false && !clipY && !B.wet) shadow(ctx, sh.alpha == null ? 1 : sh.alpha, sk.root.x, sk.root.z, sh.scale == null ? 1 : sh.scale);
      if (clipY) sand(ctx, q, false);
      if (o.fx !== false) Rig.drawFx(ctx, pose, { layer: 'back' }, sk);
      if (B.under) B.under(ctx, q, res);
      if (hooks && hooks.behind) hooks.behind(ctx, sk);
      ctx.save();
      if (clipY) { const f = project(V(q.F.O.x, 0, q.F.O.z)); ctx.beginPath(); ctx.rect(f.x - 200, f.y - 300, 400, 300 + 10); ctx.clip(); }
      if (o.outline !== false && edge > 0.03) { ctx.fillStyle = '#' + String(style.outline || 'F6F6F3').replace('#', ''); curves(ctx, trace(sum, 3.1 * edge, 5)); ctx.fill(); }
      ctx.save(); curves(ctx, trace(sum, 0, 2)); ctx.clip(); ctx.imageSmoothingEnabled = true; if (sheet) ctx.drawImage(sheet, 0, 0, gw, gh, gx - gs / 2, gy - gs / 2, gw * gs, gh * gs); ctx.restore();
      if (kind) kind.face(ctx, q, style, res); else if (q.isCrab) crabFace(ctx, q, style, res); else face(ctx, q, style, res);
      if (o.rim !== false) rims(ctx, res, B.fine ? 'rgba(38,34,42,.6)' : css(rimOf(q.K.fur)));
      if (B.wrinkle) folds(ctx, q, res);
      ctx.restore();
      if (clipY) sand(ctx, q, true);
      if (pose.dog && pose.dog.dig > 0.02) dirt(ctx, sk, pose.dog); if (pose.dog && pose.dog.drip > 0.02) drops(ctx, sk, pose.dog);
      if (B.props) B.props(ctx, q, res);
      if (q.isCrab && q.c.foam > 0.02) foam(ctx, sk, q.c);
      if (hooks && hooks.front) hooks.front(ctx, sk);
      if (o.fx !== false) Rig.drawFx(ctx, pose, { layer: 'front', view: o.view && [(o.view[0] - (o.x || 0)) / scale, (o.view[1] - (o.y || 0)) / scale, (o.view[2] - (o.x || 0)) / scale, (o.view[3] - (o.y || 0)) / scale] }, sk);
      if (o.debug) bones(ctx, sk, q);
      ctx.restore();
      return sk;
    };
    return B.kind === 'crab' ? run() : KINDS[B.kind] ? KINDS[B.kind].dims(style, B, run) : withDims(style, B, run);
  }
  function bones(ctx, sk, q) {
    const line = (l, c) => { ctx.strokeStyle = c; ctx.lineWidth = 1.2; ctx.beginPath(); l.forEach((p, i) => { const v = project(p); i ? ctx.lineTo(v.x, v.y) : ctx.moveTo(v.x, v.y); }); ctx.stroke(); ctx.fillStyle = '#fff'; for (const p of l) { const v = project(p); ctx.beginPath(); ctx.arc(v.x, v.y, 1.3, 0, TAU); ctx.fill(); ctx.stroke(); } };
    if (q.isCrab || KINDS[q.B && q.B.kind]) { for (const r of prims) if (r.kind === CONE && r.ra !== r.rb) line([r.A, r.B], '#33b5e5'); return; }
    for (const n of legNames) { const L = sk[n]; line([L._front ? sk.chest : sk.pelvis, L.hip, L.knee, L.paw, L.toe], L._side > 0 ? '#33b5e5' : '#ff5d73'); }
    line([sk.pelvis].concat(sk.tail), '#b07cff'); line([sk.head, sk.earL.base, sk.earL.tip], '#5fd38d'); line([sk.head, sk.earR.base, sk.earR.tip], '#5fd38d'); line([sk.pelvis, sk.spine, sk.chest, sk.head], '#EAB73C');
  }

  g.CritterKit = { handles, draw, solve, sampleDepth: (u, v) => { let b = -1e9; for (const [a, c] of [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]]) b = max(b, depthAt(u + a, v + c)); return b; }, kindOf: (style) => specOf(style).kind, specOf, SPECIES, crabRest, crabHome, rollCoat, wrap,
    kit: { KINDS, V, add, sub, mul, dot, cross, unit, lerp, bez, spin, mix, clamp, ss, project, rgb, css, blendRgb, lum, tone, rimOf, px, put, over, begin, part, cone, sphere, ball, blade, mesh, puff, depthAt, rng, makeCoat, num, decal, poly, openLine, minLine, spinner, face } };
  if (typeof module !== 'undefined') module.exports = g.CritterKit;
})(typeof globalThis !== 'undefined' ? globalThis : window);
