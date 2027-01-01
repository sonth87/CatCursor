'use strict';
/* CatHome: what stands about on the desktop for an animal that lives there: a house to sleep in, a box to hide in, a post to scratch,
 * and two bowls, food on the left and water on the right.
 *   CatHome.draw(ctx, kind, accent)       in cat units; 0, 0 is where it stands: the middle of the doorstep, of the front of the box, the foot of the pole
 *   CatHome.door(ctx, x, y, scale)        the way in, as a path: whoever is inside is seen through it
 *   CatHome.mouth(ctx, x, y, scale)       the same for the box: everything above its front edge
 *   CatHome.rims(ctx, x, y, scale)        the same for the bowls: everything but their front walls
 *   renderHome(kind, scale, accent, way, state)  a picture for the desktop and where in it the foot is: [png, width, height, x, y, n] in px. way -1: the other way
 *                                         round; state 1: somebody uses it, see MOVING in lands.js; n: so many pictures side by side, for what is never still
 * And what comes and goes by itself, drawn round its middle: petals and leaves that drift down, and the butterfly (its shape: overlay.js).
 *   CatHome.leaf(ctx, kind)               0 .. LEAVES - 1
 *   renderLeaf(kind, scale)               [png, side in px]
 *   renderWings(hue, scale)               the butterfly with its wings shut .. open, WINGS pictures side by side: [png, side in px, how many]
 *   renderThing(kind, scale, accent)        what can be thrown, or knocked over: see TOYS in yard.js. [png, side in px]
 * The things of the dogs and of the vehicles, and the board of the cats: yard.js. Those of all the others: lands.js. */
(function (g) {
  const E = g.CatRig.ELEVATION, SE = Math.sin(E), TAU = Math.PI * 2;
  /* box: left, top, right, bottom of the picture. floor: how far it takes up the floor, to the sides, to the back and to the
     front of its foot: nobody walks through it. bed: where to lie, behind the doorstep and above the floor. rim: how high the box is. reach: how far from the pole to stand */
  const KINDS = {
    house: { box: [-92, -160, 92, 18], floor: [74, 96, 0], bed: { z: -46, y: 5 } },
    carton: { box: [-86, -92, 86, 14], floor: [46, 62, 0], bed: { z: -29, y: 3 }, rim: 27 },
    post: { box: [-52, -132, 52, 22], floor: [38, 30, 26], reach: 40 },
    bowls: { box: [-52, -30, 52, 18], floor: [36, 12, 10], reach: 65, gap: 20 },
  };
  const FELT = '#E8DAC4', SEAM = '#B79D7C', ROPE = '#E6CB98', TWINE = '#B9925C', PALE = '#FAFAF7';

  function door(c, x, y, k) {
    const X = (v) => x + v * k, Y = (v) => y + v * k; c.beginPath(); c.moveTo(X(-36), Y(-7)); c.lineTo(X(-36), Y(-54));
    c.bezierCurveTo(X(-36), Y(-80), X(-21), Y(-94), X(0), Y(-94)); c.bezierCurveTo(X(21), Y(-94), X(36), Y(-80), X(36), Y(-54)); c.lineTo(X(36), Y(-7)); c.quadraticCurveTo(X(0), Y(1), X(-36), Y(-7)); c.closePath();
  }
  const oval = (c, x, y, rx, ry) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); };
  // a white edge round everything, as round the animals
  const cut = (c, path, fill, edge) => { c.lineJoin = 'round'; path(); c.fillStyle = fill; c.fill(); if (edge) { c.strokeStyle = edge; c.lineWidth = 1.6; c.stroke(); } };
  const halo = (c, path) => { path(); c.strokeStyle = PALE; c.lineWidth = 6.4; c.lineJoin = 'round'; c.stroke(); };

  function house(c, accent) {
    const dark = shadeHex(accent, -0.3), pale = mixHex(accent, '#FFFFFF', 0.45);
    const shell = () => { c.beginPath(); c.moveTo(-72, -5); c.bezierCurveTo(-84, -66, -66, -130, 0, -131); c.bezierCurveTo(66, -130, 84, -66, 72, -5); c.quadraticCurveTo(0, 12, -72, -5); c.closePath(); };
    const ear = (s) => () => { c.beginPath(); c.moveTo(s * 66, -84); c.lineTo(s * 59, -143); c.quadraticCurveTo(s * 56, -152, s * 48, -146); c.lineTo(s * 14, -122); c.closePath(); };
    const inner = (s) => () => { c.beginPath(); c.moveTo(s * 58, -106); c.lineTo(s * 54, -136); c.lineTo(s * 33, -121); c.closePath(); };
    c.fillStyle = 'rgba(0,0,0,0.17)'; oval(c, 3, -3, 84, 17); c.fill();
    for (const s of [-1, 1]) halo(c, ear(s)); halo(c, shell);
    for (const s of [-1, 1]) { cut(c, ear(s), shadeHex(FELT, -0.07), SEAM); cut(c, inner(s), pale); }
    cut(c, shell, FELT, SEAM);
    c.save(); shell(); c.clip(); // the side away from the light, and the seams of the felt
    c.fillStyle = 'rgba(120,84,40,0.10)'; c.beginPath(); c.moveTo(80, 12); c.lineTo(80, -140); c.lineTo(20, -140); c.bezierCurveTo(66, -104, 62, -46, 46, 12); c.closePath(); c.fill();
    c.strokeStyle = SEAM; c.globalAlpha = 0.75; c.lineWidth = 1.3; c.setLineDash([5, 4.5]); c.beginPath(); c.moveTo(-54, 4); c.bezierCurveTo(-60, -62, -46, -112, 0, -113); c.bezierCurveTo(46, -112, 60, -62, 54, 4); c.stroke(); c.restore();
    // inside: a dark hollow and a cushion
    door(c, 0, 0, 1); c.fillStyle = '#4B3A30'; c.fill();
    c.save(); door(c, 0, 0, 1); c.clip(); c.fillStyle = '#5E4A3D'; c.beginPath(); c.moveTo(-40, 6); c.lineTo(-40, -22); c.quadraticCurveTo(0, -34, 40, -22); c.lineTo(40, 6); c.closePath(); c.fill();
    oval(c, 0, -10, 41, 13); c.fillStyle = dark; c.fill(); oval(c, 0, -14, 39, 11.5); c.fillStyle = accent; c.fill(); oval(c, 0, -15, 27, 6.6); c.fillStyle = pale; c.globalAlpha = 0.5; c.fill(); c.restore();
    door(c, 0, 0, 1); c.strokeStyle = dark; c.lineWidth = 6.4; c.stroke(); door(c, 0, 0, 1); c.strokeStyle = accent; c.lineWidth = 4; c.stroke();
    // it is asleep as well
    c.strokeStyle = '#7A6248'; c.lineWidth = 2.4; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 24, -112, 5, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); }
    c.fillStyle = dark; c.beginPath(); c.moveTo(-3.4, -107); c.quadraticCurveTo(0, -109, 3.4, -107); c.quadraticCurveTo(2, -102.6, 0, -102.4); c.quadraticCurveTo(-2, -102.6, -3.4, -107); c.fill();
  }

  function post(c, accent) {
    const dark = shadeHex(accent, -0.3), pale = mixHex(accent, '#FFFFFF', 0.45), slab = (y, rx, ry, h) => () => { c.beginPath(); c.moveTo(-rx, y); c.ellipse(0, y, rx, ry, 0, Math.PI, 0); c.lineTo(rx, y + h); c.ellipse(0, y + h, rx, ry, 0, 0, Math.PI); c.closePath(); };
    const pole = () => { c.beginPath(); c.rect(-9.5, -108, 19, 108); }, base = slab(-3, 40, 14, 5), top = slab(-116, 27, 9.5, 7);
    const ball = () => { c.beginPath(); c.arc(21, -80, 5.6, 0, TAU); };
    c.fillStyle = 'rgba(0,0,0,0.17)'; oval(c, 3, 4, 47, 16); c.fill();
    for (const p of [base, pole, top, ball]) halo(c, p);
    cut(c, base, shadeHex(FELT, -0.12), SEAM); oval(c, 0, -3, 40, 14); c.fillStyle = FELT; c.fill(); c.strokeStyle = SEAM; c.lineWidth = 1.3; c.stroke();
    oval(c, 0, -1, 14, 5.4); c.fillStyle = 'rgba(120,84,40,0.22)'; c.fill();
    c.beginPath(); c.moveTo(-9.5, -108); c.lineTo(-9.5, -3); c.ellipse(0, -3, 9.5, 3.6, 0, Math.PI, 0, true); c.lineTo(9.5, -108); c.closePath(); c.fillStyle = ROPE; c.fill();
    c.save(); c.clip(); c.fillStyle = 'rgba(120,84,40,0.16)'; c.fillRect(3.4, -110, 8, 114); c.strokeStyle = TWINE; c.lineWidth = 1.5;
    for (let y = -106; y < 6; y += 5.2) { c.beginPath(); c.moveTo(-10, y); c.quadraticCurveTo(0, y + 5.4, 10, y); c.stroke(); }
    c.strokeStyle = '#FBF0D6'; c.lineWidth = 1.2; c.lineCap = 'round'; for (const [x, y, l] of [[-6, -84, 11], [-3, -79, 15], [1, -86, 13], [4.4, -80, 12], [-4.6, -60, 9], [2.6, -62, 11]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 0.8, y + l); c.stroke(); } c.restore();
    c.strokeStyle = SEAM; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-9.5, -106); c.lineTo(-9.5, -3); c.moveTo(9.5, -106); c.lineTo(9.5, -3); c.stroke();
    c.strokeStyle = '#8B7355'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(21, -106); c.lineTo(21, -84); c.stroke(); ball(); c.fillStyle = accent; c.fill(); c.strokeStyle = dark; c.lineWidth = 1.2; c.stroke(); c.strokeStyle = pale; c.beginPath(); c.arc(20, -81, 3, 3.4, 5); c.stroke();
    cut(c, top, dark, shadeHex(accent, -0.45)); oval(c, 0, -116, 27, 9.5); c.fillStyle = accent; c.fill(); oval(c, 0, -117, 18, 5.4); c.fillStyle = pale; c.globalAlpha = 0.5; c.fill(); c.globalAlpha = 1;
  }

  // An open cardboard box. px on the screen: y up is height * CE, further back is depth * SE
  const CE = Math.cos(E), CARD = '#C99A62', W = 47, H = KINDS.carton.rim, D = 58, at = (x, h, z) => [x, z * SE - h * CE];
  function carton(c, accent) {
    const poly = (...p) => () => { c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.closePath(); }, edge = '#8A6236';
    const wall = poly(at(-W, 0, 0), at(W, 0, 0), at(W, H, 0), at(-W, H, 0)), back = poly(at(-W, H, -D), at(W, H, -D), at(W, 0, -D), at(-W, 0, -D));
    const left = poly(at(-W, H, 0), at(-W, H, -D), at(-W, 0, -D), at(-W, 0, 0)), right = poly(at(W, H, 0), at(W, H, -D), at(W, 0, -D), at(W, 0, 0)), floor = poly(at(-W, 0, 0), at(W, 0, 0), at(W, 0, -D), at(-W, 0, -D));
    // the four flaps, bent outwards; the front one hangs down
    const flapB = poly(at(-W + 1, H, -D), at(W - 1, H, -D), at(W - 6, H + 20, -D - 9), at(-W + 7, H + 21, -D - 9)), flapL = poly(at(-W, H, -1), at(-W, H, -D + 1), at(-W - 27, H + 4, -D + 7), at(-W - 28, H + 1, -7)), flapR = poly(at(W, H, -1), at(W, H, -D + 1), at(W + 25, H + 8, -D + 5), at(W + 27, H + 5, -8)), flapF = poly(at(-W + 1, H, 0), at(W - 1, H, 0), at(W - 5, H - 15, 7), at(-W + 6, H - 14, 7));
    c.fillStyle = 'rgba(0,0,0,0.17)'; oval(c, 4, -D * SE / 2 + 3, 60, 17); c.fill();
    for (const f of [flapB, flapL, flapR, back, left, right, wall, flapF]) halo(c, f);
    cut(c, flapB, shadeHex(CARD, 0.1), edge); cut(c, back, shadeHex(CARD, -0.22), edge); cut(c, left, shadeHex(CARD, -0.32), edge); cut(c, right, shadeHex(CARD, -0.14), edge);
    c.save(); floor(); c.clip(); c.fillStyle = shadeHex(CARD, -0.42); c.fill(); oval(c, 0, at(0, 2, -D / 2)[1], 43, 10); c.fillStyle = shadeHex(accent, -0.3); c.fill(); oval(c, 0, at(0, 4, -D / 2)[1], 42, 9.4); c.fillStyle = accent; c.fill(); c.restore();
    cut(c, flapL, shadeHex(CARD, 0.05), edge); cut(c, flapR, shadeHex(CARD, 0.14), edge);
    cut(c, wall, CARD, edge); // the front, taped up, and a paw print on the flap
    c.save(); wall(); c.clip(); c.fillStyle = 'rgba(90,56,20,0.10)'; c.fillRect(20, -40, 40, 60); c.fillStyle = 'rgba(255,240,205,0.55)'; c.fillRect(-7, -30, 14, 40); c.restore();
    cut(c, flapF, shadeHex(CARD, 0.18), edge); c.fillStyle = shadeHex(CARD, -0.3);
    const px = 25, py = -16.4; oval(c, px, py + 1.5, 3.7, 2.7); c.fill(); for (const [x, y] of [[-4.5, -1.1], [-1.6, -3.4], [1.7, -3.4], [4.6, -1.1]]) { oval(c, px + x, py + y, 1.3, 1.5); c.fill(); }
  }
  function mouth(c, x, y, k) { const [l, b] = at(-W, H, 0), [r] = at(W, H, 0); c.beginPath(); c.rect(x + (l - 90) * k, y + (b - 190) * k, (r - l + 180) * k, 190 * k); }

  // Food and water on a mat. rim: r of the opening and how high it is, foot: r of the bottom
  const RIM = [14.5, 10], FOOT = 17.5, GAP = KINDS.bowls.gap;
  const wallOf = (c, cx, X, Y, k) => { // the front of a bowl, drawn against the way of a rect: a hole in it
    const [r, h] = RIM, y = Y - h * CE * k; c.moveTo(X + (cx + r) * k, y); c.ellipse(X + cx * k, y, r * k, r * SE * k, 0, 0, Math.PI); c.lineTo(X + (cx - FOOT) * k, Y); c.ellipse(X + cx * k, Y, FOOT * k, FOOT * SE * k, 0, Math.PI, 0, true); c.closePath();
  };
  function rims(c, x, y, k) { c.beginPath(); c.rect(x - 400, y - 400, 800, 800); for (const s of [-1, 1]) wallOf(c, s * GAP, x, y, k); }
  function bowls(c, accent) {
    const dark = shadeHex(accent, -0.3), pale = mixHex(accent, '#FFFFFF', 0.6), [r, h] = RIM, y = -h * CE;
    const mat = () => { c.beginPath(); c.ellipse(0, 1, 47, 14.5, 0, 0, TAU); }, body = (cx) => () => { c.beginPath(); c.moveTo(cx - r, y); c.ellipse(cx, y, r, r * SE, 0, Math.PI, 0); c.lineTo(cx + FOOT, 0); c.ellipse(cx, 0, FOOT, FOOT * SE, 0, 0, Math.PI); c.closePath(); };
    c.fillStyle = 'rgba(0,0,0,0.13)'; oval(c, 3, 3.5, 48, 15); c.fill(); halo(c, mat); for (const s of [-1, 1]) halo(c, body(s * GAP));
    cut(c, mat, FELT, SEAM); c.strokeStyle = SEAM; c.globalAlpha = 0.7; c.lineWidth = 1.1; c.setLineDash([4, 3.6]); oval(c, 0, 1, 43, 12); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
    for (const s of [-1, 1]) {
      const cx = s * GAP, fill = s < 0 ? accent : pale, edge = s < 0 ? dark : shadeHex(accent, -0.05); cut(c, body(cx), fill, edge);
      oval(c, cx, y, r, r * SE); c.fillStyle = s < 0 ? '#5B3A22' : '#4FA3CE'; c.fill();
      if (s < 0) { // a heap of biscuits
        c.save(); c.beginPath(); c.rect(cx - r, y - 20, 2 * r, 20 + 2); c.ellipse(cx, y, r - 0.6, r * SE - 0.4, 0, 0, TAU); c.clip();
        for (const [bx, by, tone] of [[-8, -1, 0], [-3, -2.6, -0.12], [3, -2.8, 0.08], [8, -0.8, -0.06], [-5.6, 1.6, 0.1], [0, 0.4, 0], [5.6, 1.7, -0.1], [-1.4, -4.6, 0.12], [2.2, 3, 0.05], [-2.6, 3.2, -0.08]]) { oval(c, cx + bx, y + by, 3.1, 2.3); c.fillStyle = shadeHex('#B8763C', tone); c.fill(); c.strokeStyle = '#7A4A22'; c.lineWidth = 0.7; c.stroke(); } c.restore();
      } else { oval(c, cx - 1, y + 0.8, r - 3, r * SE - 1.9); c.fillStyle = '#86CBE8'; c.fill(); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 1.2; c.lineCap = 'round'; c.beginPath(); c.ellipse(cx, y, r - 5.5, r * SE - 2.6, 0, 3.5, 4.6); c.stroke(); }
      oval(c, cx, y, r, r * SE); c.strokeStyle = edge; c.lineWidth = 1.8; c.stroke();
      // a fish on the one, a drop on the other
      c.fillStyle = s < 0 ? pale : accent; if (s < 0) { oval(c, cx - 1, 2.2, 4.2, 2.1); c.fill(); c.beginPath(); c.moveTo(cx + 2.4, 2.2); c.lineTo(cx + 6, 0); c.lineTo(cx + 6, 4.4); c.closePath(); c.fill(); } else { c.beginPath(); c.moveTo(cx, -1.8); c.bezierCurveTo(cx + 3.4, 2, cx + 2.6, 5, cx, 5); c.bezierCurveTo(cx - 2.6, 5, cx - 3.4, 2, cx, -1.8); c.fill(); }
    }
  }

  // ---------------------------------------------------------------- on the wind
  const LEAVES = 7, WINGS = 5, LEAF = 38, WING = 46;
  // 0 petal, 1 orange, 2 blossom, 3 ginkgo, 4 green, 5 red, 6 brown. bare: without the pale rim, as they lie on one another in a heap
  function leaf(c, kind, bare) {
    const col = [['#F9BFD0', '#C8708B', '#EE9DB4'], ['#E98A3C', '#9A4E16', '#B9621F'], ['#F7D9E8', '#B9749A', '#F2C04A'], ['#F4CC4E', '#A97C14', '#D3A32A'], ['#A9BF5A', '#63762A', '#7F9638'], ['#D8563A', '#8A2A18', '#A93C26'], ['#C08A4E', '#7A4E22', '#95652F']][kind]; if (kind > 4) kind = 1;
    const shape = [
      () => { c.beginPath(); c.moveTo(0, 11); c.bezierCurveTo(-12, 4, -11, -10, -3.2, -11); c.quadraticCurveTo(-1, -10, 0, -7); c.quadraticCurveTo(1, -10, 3.2, -11); c.bezierCurveTo(11, -10, 12, 4, 0, 11); c.closePath(); }, // a cherry petal
      () => { c.beginPath(); c.moveTo(0, 12); c.bezierCurveTo(-10, 6, -9, -6, 0, -13); c.bezierCurveTo(9, -6, 10, 6, 0, 12); c.closePath(); },
      () => { c.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5, x = 6.4 * Math.cos(a), y = 6.4 * Math.sin(a); c.moveTo(x + 5.6, y); c.arc(x, y, 5.6, 0, TAU); } }, // a whole blossom
      () => { c.beginPath(); c.moveTo(0, 12); c.lineTo(-1.6, 5); c.bezierCurveTo(-7, 5, -13, 0, -13, -6); c.quadraticCurveTo(-7, -13, -0.8, -10.5); c.lineTo(0, -5.5); c.lineTo(0.8, -10.5); c.quadraticCurveTo(7, -13, 13, -6); c.bezierCurveTo(13, 0, 7, 5, 1.6, 5); c.closePath(); }, // ginkgo
      () => { c.beginPath(); c.moveTo(0, 12); c.bezierCurveTo(-10, 6, -9, -6, 0, -13); c.bezierCurveTo(9, -6, 10, 6, 0, 12); c.closePath(); },
    ][kind], [fill, edge, vein] = col;
    c.save(); c.lineJoin = c.lineCap = 'round'; shape(); if (!bare) { c.strokeStyle = PALE; c.lineWidth = 5.4; c.stroke(); } if (kind === 2) { c.strokeStyle = edge; c.lineWidth = 2.4; c.stroke(); } c.fillStyle = fill; c.fill(); if (kind !== 2) { c.strokeStyle = edge; c.lineWidth = 1.3; c.stroke(); }
    c.strokeStyle = c.fillStyle = vein; c.lineWidth = 1.2; c.beginPath();
    if (kind === 2) { c.arc(0, 0, 3.4, 0, TAU); c.fill(); }
    else if (kind === 0) { c.moveTo(0, 8); c.lineTo(0, 0); c.moveTo(0, 8); c.lineTo(-3.4, 1); c.moveTo(0, 8); c.lineTo(3.4, 1); c.stroke(); }
    else if (kind === 3) { for (const x of [-9, -4.6, 4.6, 9]) { c.moveTo(0, 4); c.lineTo(x, -6.4); } c.stroke(); }
    else { c.moveTo(0, 15); c.lineTo(0, -8); for (const y of [5, 0, -5]) { c.moveTo(0, y + 2); c.lineTo(-4.6, y - 2); c.moveTo(0, y + 2); c.lineTo(4.6, y - 2); } c.stroke(); }
    c.restore();
  }
  const AIR = { // the pictures on their buttons
    butterfly: (c) => { c.scale(2.3, 2.3); butterfly(c, { x: -5.5, y: 5.5, flap: 1, turn: -0.25, alpha: 1, hue: 1 }); butterfly(c, { x: 5.5, y: -4.5, flap: 0.85, turn: 0.35, alpha: 1, hue: 0 }); },
  };

  const ART = { house, carton, post, bowls }; // and what yard.js adds to it
  const draw = (c, kind, accent, way = 1, state = 0, f = 0) => { c.save(); if (way < 0) c.scale(-1, 1); ART[kind](c, normHex(accent, '#C23A54'), { state, f }); c.restore(); };
  g.CatHome = { KINDS, ART, AIR, SE, LEAVES, draw, door, mouth, rims, leaf, brush: { oval, cut, halo, at, FELT, SEAM, ROPE, TWINE, PALE } };
  // for a button: the whole of it, square
  g.renderHomeIcon = (px, kind, accent) => {
    if (AIR[kind]) { const out = document.createElement('canvas'), c = out.getContext('2d'); out.width = out.height = px * 2; c.translate(px, px); c.scale(px * 2 / 104, px * 2 / 104); AIR[kind](c, normHex(accent, '#C23A54')); return out.toDataURL('image/png'); }
    const [l, t, r, b] = KINDS[kind].box, k = px * 2 / Math.max(r - l, b - t), out = document.createElement('canvas'), c = out.getContext('2d');
    out.width = out.height = px * 2; c.translate(px, px); c.scale(k, k); c.translate(-(l + r) / 2, -(t + b) / 2); draw(c, kind, accent); return out.toDataURL('image/png');
  };
  const tiles = (n, units, scale, one) => {
    const side = Math.ceil(units * scale), out = document.createElement('canvas'), c = out.getContext('2d'); out.width = side * 2 * n; out.height = side * 2;
    for (let i = 0; i < n; i++) { c.save(); c.translate(side * (2 * i + 1), side); c.scale(2 * scale, 2 * scale); one(c, i); c.restore(); } return [out.toDataURL('image/png'), side];
  };
  g.renderLeaf = (kind, scale) => tiles(1, LEAF, scale, (c) => leaf(c, kind));
  g.renderWings = (hue, scale) => [...tiles(WINGS, WING, scale, (c, i) => butterfly(c, { x: 0, y: 1, flap: i / (WINGS - 1), turn: 0, alpha: 1, hue })), WINGS];
  g.renderThing = (kind, scale, accent) => tiles(1, g.CatHome.TOYS[kind].side, scale, (c) => g.CatHome.TOYS[kind].draw(c, normHex(accent, '#C23A54')));
  // Leaves out of a picture what the things in front of it cover. list: [name, x, y, way, state, how far on it is] of the furniture, x, y its foot;
  // ['*name', x, y, turn, facing] of the toys, by their middle
  const cuts = new Map();
  function cutOut(kind, scale, way, state, f) {
    const key = [kind, scale, way, state, f].join(); let q = cuts.get(key); if (q) return q; if (cuts.size > 40) cuts.clear();
    const toy = kind[0] === '*' && kind !== '*yarn' && g.CatHome.TOYS[kind.slice(1)], K = kind[0] === '*' ? null : KINDS[kind], h = toy ? toy.side / 2 : 0; if (!toy && !K) return null;
    const [l, t, r, b] = K ? K.box : [-h, -h, h, h], out = document.createElement('canvas'), c = out.getContext('2d'); out.width = Math.ceil((r - l) * scale) * 2; out.height = Math.ceil((b - t) * scale) * 2;
    c.scale(2 * scale, 2 * scale); c.translate(-l, -t); if (K) draw(c, kind, '#C23A54', way, state, f); else toy.draw(c, '#C23A54'); q = { out, x: l * scale, y: t * scale }; cuts.set(key, q); return q;
  }
  g.CatHome.hide = (c, list, scale) => {
    c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000';
    for (const [kind, x, y, way, state = 0, f = 0] of list) {
      if (kind === '*yarn') { c.beginPath(); c.arc(x, y, 17, 0, TAU); c.fill(); continue; }
      const toy = kind[0] === '*', q = cutOut(kind, scale, toy ? 1 : way, state, f); if (!q) continue;
      c.save(); c.translate(x, y); if (toy) { c.rotate(way); c.scale(state || 1, 1); } c.drawImage(q.out, q.x, q.y, q.out.width / 2, q.out.height / 2); c.restore();
    }
    c.restore();
  };
  g.renderHome = (kind, scale, accent, way = 1, state = 0) => {
    const K = KINDS[kind], [l, t, r, b] = K.box, w = Math.ceil((r - l) * scale), h = Math.ceil((b - t) * scale), out = document.createElement('canvas'), c = out.getContext('2d'), n = K.frames || 1;
    out.width = w * 2 * n; out.height = h * 2;
    for (let i = 0; i < n; i++) { c.save(); c.beginPath(); c.rect(w * 2 * i, 0, w * 2, h * 2); c.clip(); c.translate(w * 2 * i, 0); c.scale(2 * scale, 2 * scale); c.translate(-l, -t); draw(c, kind, accent, way, state, i / n); c.restore(); }
    return [out.toDataURL('image/png'), w, h, -l * scale, -t * scale, n];
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
