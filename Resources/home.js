'use strict';
/* CatHome: what stands about on the desktop for an animal that lives there: a house to sleep in and a post to scratch.
 *   CatHome.draw(ctx, kind, accent)       in cat units; 0, 0 is where it stands: the middle of the doorstep, the foot of the pole
 *   CatHome.door(ctx, x, y, scale)        the way in, as a path: whoever is inside is seen through it
 *   renderHome(kind, scale, accent)       a picture for the desktop and where in it the foot is: [png, width, height, x, y] in px */
(function (g) {
  const E = g.CatRig.ELEVATION, SE = Math.sin(E), TAU = Math.PI * 2;
  /* box: left, top, right, bottom of the picture. floor: how far it takes up the floor, to the sides, to the back and to the
     front of its foot: nobody walks through it. bed: where to lie, behind the doorstep and above the floor. reach: how far from the pole to stand */
  const KINDS = {
    house: { box: [-92, -160, 92, 18], floor: [74, 96, 0], bed: { z: -46, y: 5 } },
    post: { box: [-52, -132, 52, 22], floor: [38, 30, 26], reach: 40 },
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

  const draw = (c, kind, accent) => { c.save(); (kind === 'house' ? house : post)(c, normHex(accent, '#C23A54')); c.restore(); };
  g.CatHome = { KINDS, SE, draw, door };
  // for a button: the whole of it, square
  g.renderHomeIcon = (px, kind, accent) => {
    const [l, t, r, b] = KINDS[kind].box, k = px * 2 / Math.max(r - l, b - t), out = document.createElement('canvas'), c = out.getContext('2d');
    out.width = out.height = px * 2; c.translate(px, px); c.scale(k, k); c.translate(-(l + r) / 2, -(t + b) / 2); draw(c, kind, accent); return out.toDataURL('image/png');
  };
  g.renderHome = (kind, scale, accent) => {
    const K = KINDS[kind], [l, t, r, b] = K.box, w = Math.ceil((r - l) * scale), h = Math.ceil((b - t) * scale), out = document.createElement('canvas'), c = out.getContext('2d');
    out.width = w * 2; out.height = h * 2; c.scale(2 * scale, 2 * scale); c.translate(-l, -t); draw(c, kind, accent);
    return [out.toDataURL('image/png'), w, h, -l * scale, -t * scale];
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
