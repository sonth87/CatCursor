'use strict';
/* What stands and lies about for a dog, for whatever has wheels, and the scratching board of a cat. Drawn as in home.js, and added to what is there.
 *   board     two slopes wound with rope, a cat at each of them          kennel   for a dog, which sleeps with its head out of the door
 *   ramp      up from the left to the right, or the other way round      garage   to back into
 *   TOYS      what is thrown, carried, buried or knocked over, each drawn round the middle of a square `side` units wide: ball, bone, disc,
 *             mound (where a bone lies buried), cone (its foot is `foot` below the middle), shade (what they cast on the floor)
 *   heap      of leaves, to jump into: crest() is the way to what is seen above its front, for whoever sits in it
 * Slopes, for roam.js: SLOPE.board and SLOPE.ramp { long: from one end to the other, high, deep } */
(function (g) {
  const Home = g.CatHome, { KINDS, ART, AIR, SE } = Home, { oval, cut, halo, at, FELT, SEAM, ROPE, TWINE, PALE } = Home.brush, TAU = Math.PI * 2, CE = Math.cos(g.CatRig.ELEVATION);
  const mix = (a, b, t) => a + (b - a) * t, poly = (c, ...p) => () => { c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.closePath(); };
  const within = (c, path, f) => { c.save(); path(); c.clip(); f(); c.restore(); }, line = (c, a, b, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); };
  const SLOPE = { board: { long: 92, high: 36, deep: 44 }, ramp: { long: 112, high: 36, deep: 60 } };
  Object.assign(KINDS, {
    board: { box: [-58, -60, 58, 16], floor: [48, 44, 0], reach: 62 },
    kennel: { box: [-92, -166, 92, 20], floor: [70, 84, 0], bed: { z: -30, y: 4 }, sill: -13 },
    ramp: { box: [-70, -66, 70, 14], floor: [58, 60, 0] },
    heap: { box: [-74, -56, 74, 18], floor: [58, 44, 6] },
    garage: { box: [-90, -150, 90, 24], floor: [78, 116, 0], bed: { z: -70, y: 0 } },
  });

  // ================================================================ the cat's
  function board(c, accent) {
    const { long, high, deep } = SLOPE.board, W = long / 2, dark = shadeHex(accent, -0.3), pale = mixHex(accent, '#FFFFFF', 0.45);
    const slope = (s) => poly(c, at(s * W, 0, 0), at(0, high, 0), at(0, high, -deep), at(s * W, 0, -deep)), front = () => { c.beginPath(); c.moveTo(...at(-W, 0, 0)); c.lineTo(...at(-4, high - 2, 0)); c.quadraticCurveTo(...at(0, high + 1, 0), ...at(4, high - 2, 0)); c.lineTo(...at(W, 0, 0)); c.closePath(); };
    c.fillStyle = 'rgba(0,0,0,0.17)'; oval(c, 3, -5, 53, 15); c.fill(); for (const p of [slope(-1), slope(1), front]) halo(c, p);
    for (const s of [-1, 1]) {
      cut(c, slope(s), s < 0 ? ROPE : shadeHex(ROPE, -0.1), SEAM);
      within(c, slope(s), () => { // rope, wound round and round, and where the claws have been
        for (let i = 1; i < 15; i++) { const u = i / 15; line(c, at(s * W * (1 - u), high * u, 1), at(s * W * (1 - u), high * u, -deep - 1), TWINE, 1.2); }
        c.lineCap = 'round'; for (const [u, z, l] of [[0.3, -13, 0.2], [0.36, -18, 0.24], [0.28, -23, 0.2], [0.5, -29, 0.17], [0.46, -34, 0.2]]) line(c, at(s * W * (1 - u), high * u, z), at(s * W * (1 - u - l), high * (u + l), z), '#FBF0D6', 1.5);
      });
    }
    line(c, at(0, high, 0), at(0, high, -deep), SEAM, 2.2);
    cut(c, front, accent, dark); // the side of it: a way through for a mouse, and something that dangles
    const hole = () => { c.beginPath(); c.moveTo(-13, 0.5); c.lineTo(-13, -8); c.bezierCurveTo(-13, -22, 13, -22, 13, -8); c.lineTo(13, 0.5); c.closePath(); };
    within(c, front, () => { hole(); c.fillStyle = shadeHex(accent, -0.55); c.fill(); }); hole(); c.strokeStyle = pale; c.lineWidth = 2; c.stroke();
    line(c, [0, -18], [0, -10], PALE, 1.1); oval(c, 0, -7.4, 3.7, 3.7); c.fillStyle = PALE; c.fill(); c.strokeStyle = SEAM; c.lineWidth = 0.9; c.stroke();
    c.fillStyle = pale; for (const s of [-1, 1]) { const x = s * 23.5, y = -5.6; oval(c, x, y + 1, 2.7, 2); c.fill(); for (const [a, b] of [[-3.2, -1.2], [-1.1, -2.8], [1.2, -2.8], [3.3, -1.2]]) { oval(c, x + a, y + b, 0.95, 1.1); c.fill(); } }
  }

  // ================================================================ the dog's
  const boneShape = (c, x, y, k) => { c.beginPath(); for (const [a, b] of [[-9, -3], [-9, 3], [9, 3], [9, -3]]) { c.moveTo(x + (a + 3.6) * k, y + b * k); c.arc(x + a * k, y + b * k, 3.6 * k, 0, TAU); } c.rect(x - 9 * k, y - 2.8 * k, 18 * k, 5.6 * k); };
  function kennel(c, accent) {
    const dark = shadeHex(accent, -0.34), WOOD = '#DDAE74', EDGE = '#94663A', W = 62, E = 76, R = 124, D = 82, O = 9; // wall, eaves, ridge, how deep, how far the roof sticks out
    const rise = (R - E) / W, wall = poly(c, at(-W, 0, 0), at(-W, E, 0), at(0, R, 0), at(W, E, 0), at(W, 0, 0));
    const roof = (s) => poly(c, at(0, R + 7, O), at(s * (W + 11), E - 11 * rise + 7, O), at(s * (W + 11), E - 11 * rise + 7, -D), at(0, R + 7, -D)), rim = (s) => poly(c, at(0, R + 8, O), at(s * (W + 12), E - 12 * rise + 8, O), at(s * (W + 12), E - 12 * rise - 2, O), at(0, R - 3, O));
    c.fillStyle = 'rgba(0,0,0,0.17)'; oval(c, 3, -5, 80, 19); c.fill(); for (const p of [roof(-1), roof(1), wall, rim(-1), rim(1)]) halo(c, p);
    cut(c, wall, WOOD, EDGE);
    within(c, wall, () => { // planks, and the shade under the eaves
      for (let i = 1; i < 10; i++) { const y = -i * 12.4; line(c, [-W, y], [W, y], 'rgba(120,76,34,0.42)', 1.2); } for (const [x, i] of [[-49, 1], [47, 2], [-51, 4], [50, 5], [-20, 8]]) { oval(c, x, -i * 12.4 + 6, 1.1, 1.1); c.fillStyle = EDGE; c.fill(); }
      c.strokeStyle = 'rgba(90,50,16,0.22)'; c.lineWidth = 12; c.beginPath(); c.moveTo(...at(-W - 12, E - 14, 0)); c.lineTo(...at(0, R - 5, 0)); c.lineTo(...at(W + 12, E - 14, 0)); c.stroke();
    });
    for (const s of [-1, 1]) {
      cut(c, roof(s), s < 0 ? accent : shadeHex(accent, -0.13), dark);
      within(c, roof(s), () => { // tiles, row upon row
        c.strokeStyle = shadeHex(accent, s < 0 ? -0.2 : -0.32); c.lineWidth = 1.3; for (let i = 1; i < 7; i++) { const u = i / 7, x = s * (W + 11) * u, h = R + 7 - (W + 11) * rise * u; for (let j = 0; j < 6; j++) { const z0 = O - (j + (i % 2 ? 0.5 : 0)) * 16, a = at(x, h, z0), b = at(x, h, z0 - 16), m = at(x + s * 4, h - 4 * rise, z0 - 8); c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(...m, ...b); c.stroke(); } }
      });
    }
    for (const s of [-1, 1]) cut(c, rim(s), '#FFF6E6', SEAM);
    // inside, and the frame of the door
    Home.door(c, 0, 0, 1); c.fillStyle = '#493527'; c.fill();
    c.save(); Home.door(c, 0, 0, 1); c.clip(); c.fillStyle = '#5D4534'; c.beginPath(); c.moveTo(-40, 6); c.lineTo(-40, -20); c.quadraticCurveTo(0, -30, 40, -20); c.lineTo(40, 6); c.closePath(); c.fill(); oval(c, 0, -9, 40, 12.5); c.fillStyle = dark; c.fill(); oval(c, 0, -12.5, 38, 11); c.fillStyle = mixHex(accent, '#FFFFFF', 0.25); c.fill(); c.restore();
    Home.door(c, 0, 0, 1); c.strokeStyle = SEAM; c.lineWidth = 7; c.stroke(); Home.door(c, 0, 0, 1); c.strokeStyle = '#FFF6E6'; c.lineWidth = 4.6; c.stroke();
    boneShape(c, 0, -102, 0.94); c.strokeStyle = SEAM; c.lineWidth = 2.4; c.lineJoin = 'round'; c.stroke(); c.fillStyle = '#FFFDF6'; c.fill();
  }

  // ================================================================ for whatever has wheels
  function ramp(c, accent) {
    const { long, high, deep } = SLOPE.ramp, L = long / 2, dark = shadeHex(accent, -0.34), WOOD = '#D8A86C', EDGE = '#8A6236', on = (x, z) => at(x, high * (x + L) / long, z);
    const deck = poly(c, on(-L, 0), on(L, 0), on(L, -deep), on(-L, -deep)), side = poly(c, on(-L, 0), on(L, 0), at(L, 0, 0)), back = poly(c, at(L, 0, 0), at(L, high, 0), at(L, high, -deep), at(L, 0, -deep));
    c.fillStyle = 'rgba(0,0,0,0.17)'; oval(c, 4, -7, 64, 16); c.fill(); for (const p of [deck, side, back]) halo(c, p);
    cut(c, back, shadeHex(WOOD, -0.3), EDGE); cut(c, side, WOOD, EDGE);
    within(c, side, () => { // what holds it up, with the dark below the boards
      c.fillStyle = 'rgba(66,38,12,0.55)'; for (const [a, b] of [[-22, -2], [4, 23], [29, 50]]) { poly(c, on(a, 0).map((v, i) => v + (i ? 6 : 0)), on(b, 0).map((v, i) => v + (i ? 6 : 0)), at(b, 3, 0), at(a, 3, 0))(); c.fill(); } for (const [a, b] of [[4, 23], [29, 50]]) line(c, at(a, 3, 0), on(b, 0).map((v, i) => v + (i ? 6 : 0)), EDGE, 3.4);
    });
    cut(c, deck, accent, dark);
    within(c, deck, () => { // up here, please
      const band = (z0, z1, col) => { poly(c, on(-L, z0), on(L, z0), on(L, z1), on(-L, z1))(); c.fillStyle = col; c.fill(); }; band(0, -5, '#FFFDF6'); band(-deep + 5, -deep, '#FFFDF6');
      c.strokeStyle = '#FFFDF6'; c.lineWidth = 5; c.lineJoin = 'miter'; for (const x of [-30, -8, 14]) { c.beginPath(); c.moveTo(...on(x, -13)); c.lineTo(...on(x + 13, -deep / 2)); c.lineTo(...on(x, -deep + 13)); c.stroke(); }
      for (let i = 0; i < 8; i++) { poly(c, on(L - 10, -i * deep / 8), on(L, -i * deep / 8), on(L, -(i + 1) * deep / 8), on(L - 10, -(i + 1) * deep / 8))(); c.fillStyle = i % 2 ? '#2F2D33' : '#FFD34D'; c.fill(); }
    });
    c.lineJoin = 'round'; deck(); c.strokeStyle = dark; c.lineWidth = 1.6; c.stroke();
  }

  const GATE = { half: 35, high: 82 };
  function gate(c, x, y, k) { const w = GATE.half * k, h = GATE.high * CE * k, r = 9 * k; c.beginPath(); c.moveTo(x - w, y + 1); c.lineTo(x - w, y - h + r); c.quadraticCurveTo(x - w, y - h, x - w + r, y - h); c.lineTo(x + w - r, y - h); c.quadraticCurveTo(x + w, y - h, x + w, y - h + r); c.lineTo(x + w, y + 1); c.closePath(); }
  function garage(c, accent) {
    const dark = shadeHex(accent, -0.34), WALL = '#F2E9DA', EDGE = '#A8947A', W = 68, H = 104, D = 104, O = 7;
    const wall = poly(c, at(-W, 0, 0), at(-W, H, 0), at(W, H, 0), at(W, 0, 0)), roof = poly(c, at(-W - O, H + 3, O), at(W + O, H + 3, O), at(W + O - 5, H + 3, -D), at(-W - O + 5, H + 3, -D)), lip = poly(c, at(-W - O, H + 4, O), at(W + O, H + 4, O), at(W + O, H - 8, O), at(-W - O, H - 8, O));
    const apron = poly(c, at(-46, 0, 0), at(46, 0, 0), at(54, 0, 44), at(-54, 0, 44));
    c.fillStyle = 'rgba(0,0,0,0.17)'; oval(c, 3, -4, 82, 18); c.fill(); for (const p of [apron, roof, wall, lip]) halo(c, p);
    cut(c, apron, '#BDB8B0', '#8C877F'); for (const s of [-1, 1]) line(c, at(s * 33, 0, 3), at(s * 38, 0, 40), '#FFFDF6', 2.4);
    cut(c, wall, WALL, EDGE);
    within(c, wall, () => { // a low course of bricks
      const B = '#D98E6A'; c.fillStyle = B; c.fillRect(-W, -21, 2 * W, 22); c.strokeStyle = '#F4DCC8'; c.lineWidth = 1.3; for (let j = 0; j < 3; j++) { c.beginPath(); c.moveTo(-W, -7 * j - 7); c.lineTo(W, -7 * j - 7); c.stroke(); for (let x = -W + (j % 2 ? 7 : 0); x < W; x += 14) { c.beginPath(); c.moveTo(x, -7 * j); c.lineTo(x, -7 * j - 7); c.stroke(); } }
      c.fillStyle = 'rgba(90,60,30,0.16)'; c.fillRect(-W, -(H - 8) * CE, 2 * W, 7);
    });
    cut(c, roof, accent, dark); within(c, roof, () => { for (let x = -60; x <= 60; x += 20) line(c, at(x * 1.09, H + 3, O), at(x, H + 3, -D), shadeHex(accent, -0.16), 1.5); }); cut(c, lip, shadeHex(accent, 0.12), dark);
    // inside: dark, a lamp and a shelf; the shutter is up
    gate(c, 0, 0, 1); c.fillStyle = '#3C3A44'; c.fill();
    c.save(); gate(c, 0, 0, 1); c.clip(); c.fillStyle = '#54515C'; poly(c, at(-GATE.half, 0, 0), at(GATE.half, 0, 0), at(GATE.half - 5, 0, -D), at(-GATE.half + 5, 0, -D))(); c.fill(); c.fillStyle = 'rgba(255,226,150,0.16)'; c.beginPath(); c.moveTo(-8, -70); c.lineTo(8, -70); c.lineTo(30, 0); c.lineTo(-30, 0); c.closePath(); c.fill();
    for (let i = 0; i < 3; i++) { c.fillStyle = i % 2 ? '#C9CED6' : '#E3E7EC'; c.fillRect(-40, -GATE.high * CE + i * 4.2, 80, 4.2); } c.fillStyle = '#8D939C'; c.fillRect(-40, -GATE.high * CE + 12.6, 80, 2); c.restore();
    gate(c, 0, 0, 1); c.strokeStyle = EDGE; c.lineWidth = 6.4; c.stroke(); gate(c, 0, 0, 1); c.strokeStyle = '#FFFDF6'; c.lineWidth = 4.2; c.stroke();
    // yellow and black where one might bump into it
    for (const s of [-1, 1]) { const x = s * (GATE.half + 7.4), post = () => { c.beginPath(); c.rect(x - 3.4, -25, 6.8, 25); }; cut(c, post, '#FFD34D', '#6B5A1E'); within(c, post, () => { for (let y = -30; y < 6; y += 9) line(c, [x - 6, y + 6], [x + 6, y - 2], '#2F2D33', 3.6); }); post(); c.strokeStyle = '#6B5A1E'; c.lineWidth = 1.2; c.stroke(); }
    // a wheel for a sign, and a lamp on either side
    const y = -(H - 11) * CE + 0.5; oval(c, 0, y, 7.6, 7.6); c.fillStyle = '#3A3840'; c.fill(); c.strokeStyle = PALE; c.lineWidth = 1.6; c.stroke(); oval(c, 0, y, 3.8, 3.8); c.fillStyle = '#D9DDE3'; c.fill(); c.strokeStyle = '#7E848D'; c.lineWidth = 1; for (let i = 0; i < 5; i++) { const a = i * TAU / 5 - TAU / 4; c.beginPath(); c.moveTo(0, y); c.lineTo(3.8 * Math.cos(a), y + 3.8 * Math.sin(a)); c.stroke(); }
    for (const s of [-1, 1]) { const x = s * 53, q = -58; oval(c, x, q, 4.4, 5.4); c.fillStyle = '#FFE7A3'; c.fill(); c.strokeStyle = EDGE; c.lineWidth = 1.3; c.stroke(); c.fillStyle = dark; c.beginPath(); c.moveTo(x - 6, q - 4); c.lineTo(x + 6, q - 4); c.lineTo(x + 3, q - 9); c.lineTo(x - 3, q - 9); c.closePath(); c.fill(); }
  }
  // ================================================================ for cats and dogs
  const HEAP = [[-60, 2], [-54, -8], [-46, -13], [-37, -17], [-28, -19], [-17, -22.5], [-6, -21.5], [5, -24], [16, -21.5], [27, -21], [37, -16.5], [46, -13.5], [55, -7], [61, 2]]; // the edge of its front
  function crest(c, x, y, k) { const P = HEAP; c.beginPath(); c.moveTo(-600, -600); c.lineTo(1200, -600); c.lineTo(1200, y + 2 * k); for (let i = P.length - 1; i >= 0; i--) c.lineTo(x + P[i][0] * k, y + P[i][1] * k); c.lineTo(-600, y + 2 * k); c.closePath(); }
  const chance = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rest = (c, x, y, a, z, i) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(z, z * 0.8); Home.leaf(c, i, true); c.restore(); }, KINDS_OF = [1, 3, 5, 6, 1, 3, 5, 1, 6, 4, 3, 5]; // autumn
  function heap(c) {
    const r = chance(11), back = (x) => -46 * Math.sqrt(Math.max(0, 1 - (x / 60) ** 2)) - 2, all = [];
    c.fillStyle = 'rgba(0,0,0,0.16)'; oval(c, 2, -5, 66, 16); c.fill();
    for (let i = 0; i < 150; i++) { const u = r() * 2 - 1, x = 58 * Math.sign(u) * Math.abs(u) ** 0.8, y = mix(7, back(x) + 7, r() ** 0.85); all.push([x, y, r() * TAU, 0.92 + 0.34 * r(), KINDS_OF[Math.floor(r() * 12)]]); } all.sort((a, b) => a[1] - b[1]);
    for (let i = 0; i < 9; i++) all.push([(r() < 0.5 ? -1 : 1) * (52 + 12 * r()), 4 + 7 * r(), r() * TAU, 0.95 + 0.2 * r(), KINDS_OF[Math.floor(r() * 12)]]);
    const body = () => { c.beginPath(); c.moveTo(-59, 2); c.bezierCurveTo(-56, -26, -30, -45, 0, -45); c.bezierCurveTo(30, -45, 56, -26, 59, 2); c.quadraticCurveTo(0, 17, -59, 2); c.closePath(); };
    halo(c, body); body(); c.fillStyle = '#A85F22'; c.fill(); c.save(); c.shadowColor = 'transparent'; for (const q of all) rest(c, ...q); c.restore();
  }
  // what stirs along its edge while somebody is in it: k how much, at: where
  const LOOSE = (() => { const r = chance(29); return Array.from({ length: 34 }, (_, i) => [mix(-57, 57, (i + r()) / 34), 1 + 9 * r(), r() * TAU, 0.95 + 0.3 * r(), KINDS_OF[Math.floor(r() * 12)], 7 + 6 * r(), r() * TAU]); })();
  function rustle(c, q) { c.save(); c.translate(q.x, q.y); for (const [x, y, a, z, i, hz, ph] of LOOSE) { const j = q.k * Math.exp(-(((x - q.at) / 27) ** 2)), w = q.t * hz + ph; rest(c, x + 3 * j * Math.sin(w * 0.7), crestAt(x) + y - 7 * j * Math.abs(Math.sin(w)), a + 0.9 * j * Math.sin(w), z, i); } c.restore(); }
  const crestAt = (x) => { let i = 0; while (i < HEAP.length - 2 && HEAP[i + 1][0] < x) i++; const [a, b] = [HEAP[i], HEAP[i + 1]]; return mix(a[1], b[1], (x - a[0]) / (b[0] - a[0])); };
  Object.assign(ART, { board, kennel, ramp, garage, heap });

  // ================================================================ what lies about
  const TOYS = {
    ball: { side: 26, draw(c) { const r = 8.4; oval(c, 0, 0, r, r); c.strokeStyle = PALE; c.lineWidth = 5; c.stroke(); c.strokeStyle = '#93A62A'; c.lineWidth = 2; c.stroke(); c.fillStyle = '#CBE24B'; c.fill(); c.save(); oval(c, 0, 0, r, r); c.clip(); c.strokeStyle = '#FFFFFF'; c.lineWidth = 1.7; for (const k of [-1, 1]) { oval(c, k * 10.6, 0, 7.5, 7.5); c.stroke(); } c.restore(); } },
    bone: { side: 42, draw(c) { c.lineJoin = 'round'; boneShape(c, 0, 0, 1.2); c.strokeStyle = PALE; c.lineWidth = 6; c.stroke(); c.strokeStyle = '#C9A878'; c.lineWidth = 2.6; c.stroke(); c.fillStyle = '#FFF6E2'; c.fill(); c.strokeStyle = 'rgba(201,168,120,0.6)'; c.lineWidth = 1.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(-6, 1.4); c.lineTo(1, 1.4); c.stroke(); } },
    disc: { side: 44, draw(c, accent) { // seen as everything here is, from a little above
      const rx = 16, ry = 6.6, dark = shadeHex(accent, -0.34), body = () => { c.beginPath(); c.ellipse(0, -1.6, rx, ry, 0, Math.PI, 0); c.lineTo(rx, 1.4); c.ellipse(0, 1.4, rx, ry, 0, 0, Math.PI); c.closePath(); };
      halo(c, body); cut(c, body, shadeHex(accent, -0.16), dark); oval(c, 0, -1.6, rx, ry); c.fillStyle = accent; c.fill(); c.strokeStyle = dark; c.lineWidth = 1.1; c.stroke(); oval(c, 0, -1.9, rx * 0.66, ry * 0.62); c.fillStyle = mixHex(accent, '#FFFFFF', 0.42); c.fill(); oval(c, 0, -1.9, rx * 0.34, ry * 0.32); c.fillStyle = accent; c.fill(); c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 1.3; c.beginPath(); c.ellipse(0, -1.9, rx * 0.84, ry * 0.8, 0, 3.5, 4.5); c.stroke(); } },
    mound: { side: 56, draw(c) { // freshly dug, and nobody knows what is in there
      const heap = () => { c.beginPath(); c.moveTo(-22, 6); c.bezierCurveTo(-18, -3, -11, -10, -3, -10.5); c.bezierCurveTo(6, -12, 14, -5, 22, 5); c.bezierCurveTo(14, 11, -13, 12, -22, 6); c.closePath(); };
      halo(c, heap); cut(c, heap, '#8A6242', '#5A3C24'); c.fillStyle = '#A67B57'; for (const [x, y, r] of [[-9, -4, 3], [3, -7, 3.4], [11, -1, 2.6], [-2, 1, 2.4]]) { oval(c, x, y, r, r * 0.7); c.fill(); } c.fillStyle = '#6E4B30'; for (const [x, y, r] of [[-14, 3, 2], [7, 4, 2.2], [15, 4, 1.7], [-5, 6, 1.8]]) { oval(c, x, y, r, r * 0.7); c.fill(); } } },
    cone: { side: 60, foot: 20, draw(c) {
      c.translate(0, 20); const mat = () => { c.beginPath(); c.moveTo(-14, 0); c.lineTo(-9.5, -7); c.lineTo(9.5, -7); c.lineTo(14, 0); c.lineTo(13.4, 3); c.lineTo(-13.4, 3); c.closePath(); }, body = () => { c.beginPath(); c.moveTo(-9, -3); c.lineTo(-2.4, -36); c.quadraticCurveTo(0, -38.4, 2.4, -36); c.lineTo(9, -3); c.quadraticCurveTo(0, 1.4, -9, -3); c.closePath(); };
      halo(c, mat); halo(c, body); cut(c, mat, '#3E3B42', '#211F24'); cut(c, body, '#FF7A2B', '#A9430C');
      within(c, body, () => { c.fillStyle = '#FFFDF6'; for (const [y, h] of [[-29, 6.4], [-16.4, 7.4]]) { c.beginPath(); c.moveTo(-12, y); c.quadraticCurveTo(0, y + 3, 12, y); c.lineTo(12, y + h); c.quadraticCurveTo(0, y + h + 3.4, -12, y + h); c.closePath(); c.fill(); } c.fillStyle = 'rgba(120,40,0,0.16)'; c.beginPath(); c.moveTo(1.4, -40); c.lineTo(12, -40); c.lineTo(12, 4); c.lineTo(4, 4); c.closePath(); c.fill(); }); } },
    shade: { side: 40, draw(c) { c.fillStyle = 'rgba(0,0,0,0.2)'; oval(c, 0, 0, 15, 5.6); c.fill(); } },
  };
  const on = (name, z, x = 0, y = 0) => (c, accent) => { c.translate(x, y); c.scale(z, z); TOYS[name].draw(c, accent); };
  Object.assign(AIR, { ball: on('ball', 3.4), bone: (c, a) => { c.rotate(-0.5); on('bone', 2.4)(c, a); }, disc: (c, a) => { c.rotate(-0.2); on('disc', 2.5)(c, a); }, cones: (c, a) => { for (const [x, y, z] of [[24, -14, 1.5], [-22, -10, 1.6], [2, 6, 1.8]]) { c.save(); on('cone', z, x, y)(c, a); c.restore(); } } });
  Object.assign(Home, { TOYS, SLOPE, GATE, gate, crest, rustle });
})(typeof globalThis !== 'undefined' ? globalThis : window);
