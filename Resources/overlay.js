'use strict';
const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
ctx.scale(2, 2);

let cat, catFrame, last, px, py, dragging = false, pull = 0, facing = 0, gap = 0;
const motion = matchMedia('(prefers-reduced-motion: reduce)');

// Exposed cat world-offset anchors (relative to the pointer, the middle of the canvas) so Swift anchors trails to the CAT, never the mouse!
globalThis._catTrailX = 0;
globalThis._catTrailY = 0;
globalThis._catPawX = 0;
globalThis._catPawY = 0;

// Default rig baselines captured once so sliders never drift cumulatively.
const BASE_DIM = {
  skull: [...CatRig.DIM.skull],
  thigh: CatRig.DIM.thigh,
  shin: CatRig.DIM.shin,
  upper: CatRig.DIM.upper,
  fore: CatRig.DIM.fore,
  tailLen: CatRig.DIM.tailLen,
  tailR0: CatRig.DIM.tailR0,
  tailR1: CatRig.DIM.tailR1,
  outline: CatRig.DIM.outline,
  eyeR: CatRig.DIM.eyeR,
  eyeW: CatRig.DIM.eyeW,
  eyeAz: CatRig.DIM.eyeAz,
  eyeEl: CatRig.DIM.eyeEl,
};
const BASE_COL = {
  sticker: CatRig.COLORS.sticker,
  amber: CatRig.COLORS.amber,
};

let activeStyle = null;
let activeConfig = {
  allowNaps: true,
  idleToy: 'yarn', // 'none' | 'any' | 'yarn' | 'mouse' | 'feather' | 'fish'
};

// Beside the pointer: a toy comes out two seconds after it stops, and the animal is asleep after 9 seconds, or after 4 without a toy.
// One that is not to nap plays for a minute.
const PLAY_START_SEC = 2.0;
const PLAY_DURATION_SEC = 60.0;
const PLAY_END_SEC = PLAY_START_SEC + PLAY_DURATION_SEC;
const ASLEEP_SEC = 4, ASLEEP_PLAYED_SEC = 9;
const CAT_SETTLES_SEC = 3.2; // from the last game to sleep: it sits down first

let idleTimer = 0;
let lastKeepAwakeAt = -10;
let chosenRandomToy = 'yarn';
let toyClock = 0;
const REAL_TOYS = ['yarn', 'mouse', 'feather', 'fish'];

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function mix(a, b, t) { return a + (b - a) * t; }
function smooth(v, a, b) { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
function smooth01(t) { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); }
function normHex(h, fallback) {
  if (typeof h !== 'string') return fallback;
  const s = h.trim().replace(/^#/, '');
  return /^[0-9a-fA-F]{6}$/.test(s) ? '#' + s.toUpperCase() : fallback;
}
function hexRgb(hex) {
  const h = normHex(hex, '#050505').slice(1);
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function rgbHex(r, g, b) {
  const c = (x) => clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0');
  return ('#' + c(r) + c(g) + c(b)).toUpperCase();
}
function mixHex(hexA, hexB, t) {
  const u = clamp(t, 0, 1);
  if (u <= 0.001) return normHex(hexA, '#050505');
  if (u >= 0.999) return normHex(hexB, '#050505');
  const [r1, g1, b1] = hexRgb(hexA), [r2, g2, b2] = hexRgb(hexB);
  return rgbHex(mix(r1, r2, u), mix(g1, g2, u), mix(b1, b2, u));
}
function rgbaStr(hex, alpha) {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${clamp(alpha, 0, 1).toFixed(3)})`;
}
function luma(hex) {
  const [r, g, b] = hexRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}
function shadeHex(hex, delta) {
  const [r, g, b] = hexRgb(hex);
  if (delta >= 0) return rgbHex(mix(r, 255, delta), mix(g, 255, delta), mix(b, 255, delta));
  const k = 1 + delta;
  return rgbHex(r * k, g * k, b * k);
}
function rimForFur(furHex) {
  if (furHex.toUpperCase() === '#EE8E35') return '#B4520F';
  if (furHex.toUpperCase() === '#050505') return '#414141';
  const L = luma(furHex);
  return L < 0.18 ? shadeHex(furHex, 0.25) : shadeHex(furHex, -0.32);
}
function calicoThird(furHex, fur2Hex) {
  return luma(furHex) > 0.55 && luma(fur2Hex) > 0.35 ? '#26201D' : '#FBF5EA';
}

// ---------------------------------------------------------------- Other animals, ear shapes and coats (critters.js, menagerie.js, companions.js, habits.js)
const Kit = globalThis.CritterKit || null, Mind = globalThis.CompanionMind || null, Wardrobe = globalThis.CatWardrobe || null;
let kitDepth = false;
// the species name of every animal with a mind of its own; null for every cat, the Sphynx included
function critterOf(style) {
  if (!Kit || !Mind || !style) return null;
  return Kit.kindOf(style) !== 'cat' ? style.species : null;
}
function makeCompanion(x, y, scale, heading) {
  const species = critterOf(activeStyle), o = { x, y, scale, reducedMotion: motion.matches };
  if (heading != null) o.heading = heading;
  return species ? Mind.create(Object.assign(o, { species })) : CatController.create(o);
}
function clipFor(style, act) {
  const species = critterOf(style), set = species ? Mind.clips(species) : CatClips.clips;
  return set[act] || set.idle;
}
function turnPose(pose, yaw) {
  if (pose.serp) return Mind.bake(pose, yaw);
  if (pose.crab) pose.crab = Object.assign({}, pose.crab, { yaw: (pose.crab.yaw || 0) + yaw });
  else pose.root.yaw = (pose.root.yaw || 0) + yaw;
  return pose;
}
const poseYaw = (pose) => (pose.serp ? pose.serp.face : pose.crab ? pose.crab.yaw : pose.root && pose.root.yaw) || 0;
const solveStyled = (pose, style) => (Kit && style && Kit.handles(style) ? Kit.solve(pose, style) : CatRig.solve(pose));

// A crab has no neck: the bow and the bell sit under its chin, the cape hangs off the back of the shell
function drawCrabWear(c, sk, pose, style, speed, pass) {
  const F = sk.frame, col = normHex(style.accessoryColor, '#D8392F'), dark = shadeHex(col, -0.34), P = (x, y, z) => CatRig.project(F.at(x, y, z)), acc = style.accessory;
  const facing = F.dir(V3(0, 0, 1)), front = facing.y * Math.sin(CatRig.ELEVATION) + facing.z * Math.cos(CatRig.ELEVATION);
  c.save(); c.lineJoin = 'round'; c.strokeStyle = dark; c.lineWidth = 1.4; c.fillStyle = col;
  if (acc === 'cape' && (pass === 'behind') === (front > 0)) {
    const f = Math.sin(performance.now() / 190) * 3 + Math.min(9, speed / 60), pts = [P(-17, 9, -5), P(17, 9, -5), P(31, 13 + f, -31), P(11, 17 - f, -36), P(-11, 14 + f, -36), P(-31, 17 - f, -31)];
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.closePath(); c.fill(); c.stroke();
  }
  if (acc !== 'cape' && pass === 'front' && front > 0.15) {
    const o = P(0, -8.5, 17.5), w = 0.35 + 0.65 * front; c.globalAlpha *= clamp((front - 0.15) / 0.2, 0, 1); c.translate(o.x, o.y); c.scale(w, 1);
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(s * 6, -7.5, s * 11.5, -5.2); c.quadraticCurveTo(s * 9.6, 0, s * 11.5, 5.2); c.quadraticCurveTo(s * 6, 7, 0, 0); c.closePath(); c.fill(); c.stroke(); }
    c.fillStyle = acc === 'collar' ? '#F5C842' : dark; c.strokeStyle = acc === 'collar' ? '#7A560C' : dark; c.beginPath(); c.arc(0, acc === 'collar' ? 1.6 : 0, acc === 'collar' ? 3.7 : 2.6, 0, Math.PI * 2); c.fill(); c.stroke();
  }
  c.restore();
}

// What each animal says, eats and rolls about. Unlisted: the dogs' ways
const FOLK = {};
for (const [names, word, ball, food] of [
  ['mouse', 'SQUEAK!', 'yarn', 'cheese'], ['hamster', 'SQUEAK!', 'beach', 'seed'], ['capybara', 'WHEEK!', 'orange', 'melon'],
  ['buffalo cow dairycow gaur yak', 'MOOO!', 'beach', 'grass'], ['tiger panther cheetah jaguar leopard lion', 'ROAR!', 'yarn', 'steak'],
  ['asiandragon', 'RAWR!', 'pearl', 'steak'], ['eurodragon', 'RAWR!', 'pearl', 'steak'], ['snake', 'HISS!', 'yarn', 'egg'],
  ['horse unicorn', 'NEIGH!', 'beach', 'carrot'], ['goat', 'MEEEH!', 'beach', 'grass'], ['sheep', 'BAAA!', 'beach', 'grass'],
  ['monkey chimp', 'OOH OOH!', 'beach', 'banana'], ['gorilla', 'OOH OOH!', 'beach', 'banana'],
  ['chick', 'CHEEP!', 'beach', 'corn'], ['rooster', 'COCK-A-DOODLE!', 'beach', 'corn'], ['hen', 'CLUCK!', 'beach', 'corn'], ['turkey', 'GOBBLE!', 'beach', 'corn'], ['peacock', 'AOWW!', 'beach', 'corn'], ['ostrich', 'BOOM!', 'beach', 'corn'],
  ['octopus', 'BLOOP!', 'beach', 'fish'],
  ['pickup', 'BEEP BEEP!', 'beach', 'fish'], ['vf3', 'BEEP!', 'beach', 'fish'], ['phantom', 'TOOOT!', 'beach', 'fish'], ['motorbike', 'VROOM!', 'beach', 'fish'], ['truck', 'HOOONK!', 'beach', 'fish'],
 ['plane', 'NYOOM!', 'beach', 'fish'], ['helicopter', 'CHOP CHOP!', 'beach', 'fish'], ['boat', 'TOOT!', 'beach', 'fish'], ['submarine', 'PING!', 'beach', 'fish'], ['titanic', 'TOOOOT!', 'beach', 'fish'],
  ['pig', 'OINK!', 'beach', 'apple'], ['boar', 'GRUNT!', 'beach', 'apple'], ['crab', 'CLACK!', 'beach', 'fish'], ['husky', 'AWOOO!', 'tennis', 'bone'],
]) for (const n of names.split(' ')) FOLK[n] = { word, ball, food };
const isVehicle = (species) => Boolean(species && Kit && (Kit.SPECIES[species] || {}).kind === 'vehicle');
const folkOf = (species) => FOLK[species] || { word: 'WOOF!', ball: 'tennis', food: 'bone' };

// How big a collar, hat and cape have to be, and where they go. null: as for the cat
let wearing = null, activeWear = null; // activeWear: what the animal being drawn has on its head
function wearOf(style, sk) {
  const B = Kit.specOf(style); if (B.kind === 'dog' || B.kind === 'cat' || B.kind === 'crab') return null;
  const w = { hat: B.skull[0] / 26, crown: B.skull[1] * clamp(Number(style.head) || 1, 0.75, 1.35), chub: clamp(Number(style.chub) || 1, 0.6, 1.4) };
  if (B.kind === 'vehicle') return { hat: 0.86 / clamp(Number(style.head) || 1, 0.75, 1.35), crown: 1, chub: 1 }; // it stands on the roof
  if (B.kind === 'bird') Object.assign(w, { at: 0.72, R: B.neck[1] * 1.18 + 1.6, cape: B.body[0] / 15 });
  else if (B.kind === 'soft') Object.assign(w, { at: 0.12, R: B.skull[0] * 0.62, cape: 0.8 });
  else if (B.kind === 'serpent') Object.assign(w, { nodes: sk.nodes, R: B.thick * w.chub * 1.1, cape: 0.62 });
  else Object.assign(w, { at: 0.42, R: 13 * Math.max(0.86, (B.neck || 1) * 1.02) * (B.wool ? 1.2 : 1), cape: (B.body || 1) * (B.wool ? 1.42 : 1.05) });
  return w;
}

let crabTrack = 1; // which flank trails behind
function drawCritter(targetCtx, rawPose, opts, style, ex) {
  const species = critterOf(style), pose = species === 'crab' || rawPose.serp ? clonePose(rawPose) : adjustPoseForStyle(rawPose, style);
  if (rawPose.crab) pose.crab = rawPose.crab; // its lists stay as they are
  if (rawPose.earL) { pose.earL = Object.assign({}, rawPose.earL); pose.earR = Object.assign({}, rawPose.earR); } // size is the kit's own business
  const word = style.word ? String(style.word).trim() : '', says = (pose.fx && pose.fx.meow) || 0, loud = pose.fx && pose.fx.loud != null ? pose.fx.loud : 1;
  const plain = !word || word === 'MEOW!' || word === 'MEOW', own = says > 0.01 && (species || !plain);
  if (own) pose.fx = Object.assign({}, pose.fx, { meow: 0 });
  const text = plain && species ? folkOf(species).word : word;
  const wears = Boolean(style.accessory && style.accessory !== 'none'), dress = species === 'crab' && ['collar', 'bow', 'cape', 'scarf'].includes(style.accessory) ? drawCrabWear : draw3DAccessory, speed = ex.speedMag || 0;
  kitDepth = true; activeWear = style.accessory;
  const fitted = (c, sk, pass) => { if (sk.drowned) return; wearing = wearOf(style, sk); try { dress(c, sk, pose, style, speed, pass); } finally { wearing = null; } };
  try {
    return Kit.draw(targetCtx, pose, opts, style, {
      behind: wears ? (c, sk) => fitted(c, sk, 'behind') : null,
      front: (c, sk) => {
        if (wears) fitted(c, sk, 'front');
        if (ex.toy && ex.toySpot) drawToyGraphic(c, pose, ex.toy, ex.toySpot, style.accent || '#C23A54', ex.toyAlpha == null ? 1 : ex.toyAlpha, species);
        if (own) drawCustomSpeechBubble(c, sk, says, loud, text);
      },
    });
  } finally { kitDepth = false; activeWear = null; }
}

function setStyle(style) {
  activeStyle = style ? Object.assign({}, style) : null;
  return 'ok';
}
function setConfig(cfg) {
  if (cfg && typeof cfg === 'object') {
    const prevToy = activeConfig.idleToy;
    Object.assign(activeConfig, cfg);
    if (cfg.idleToy && cfg.idleToy !== prevToy) {
      chosenRandomToy = REAL_TOYS[Math.floor(Math.random() * REAL_TOYS.length)];
    }
  }
  return 'ok';
}

function paws(pose) {
  const sk = CatRig.solve(pose);
  const l = CatRig.project(sk.legFL.foot), r = CatRig.project(sk.legFR.foot);
  return { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2 };
}

function clonePose(pose) {
  const o = {};
  for (const k in pose) o[k] = Object.assign({}, pose[k]);
  return o;
}

function isOriginalMarmaladePalette(fur, fur2, eyeL, eyeR, pupil, pattern, pupilSize) {
  return pattern === 'tabby' &&
    fur === '#EE8E35' &&
    fur2 === '#C55F14' &&
    eyeL === '#FFF3D6' &&
    eyeR === '#FFF3D6' &&
    pupil === '#1D0D04' &&
    Math.abs(pupilSize - 0.78) < 0.03;
}

function isOriginalMidnightPalette(fur, eyeL, eyeR, pupil, pattern, pupilSize) {
  return pattern === 'solid' &&
    fur === '#050505' &&
    eyeL === '#EAB73C' &&
    eyeR === '#EAB73C' &&
    pupil === '#050505' &&
    Math.abs(pupilSize - 0.68) < 0.03;
}

// Exact replica of CatRig's decal(sk, az, el)(0,0).f visibility check so left & right eye colors never swap!
function computeEyeFacing(sk, pose, side) {
  if (!sk || !sk.headAxes) return 1;
  const e = (pose && pose.eyes) || {};
  const az = side * BASE_DIM.eyeAz + clamp(e.lookX || 0, -1, 1) * 0.09;
  const el = BASE_DIM.eyeEl + clamp(e.lookY || 0, -1, 1) * 0.09;
  const S = CatRig.DIM.skull, A = sk.headAxes;
  const dx = Math.sin(az) * Math.cos(el), dy = Math.sin(el), dz = Math.cos(az) * Math.cos(el);
  const k = 1 / Math.sqrt((dx / S[0]) ** 2 + (dy / S[1]) ** 2 + (dz / S[2]) ** 2);
  const px2 = dx * k, py2 = dy * k, pz2 = dz * k;
  const nx = px2 / (S[0] ** 2), ny = py2 / (S[1] ** 2), nz = pz2 / (S[2] ** 2);
  const nl = Math.hypot(nx, ny, nz) || 1;
  const SE = Math.sin(CatRig.ELEVATION), CE = Math.cos(CatRig.ELEVATION);
  const wy2 = A.x.y * nx + A.y.y * ny + A.z.y * nz;
  const wz = A.x.z * nx + A.y.z * ny + A.z.z * nz;
  return (wy2 * SE + wz * CE) / nl / 0.8;
}

// Configure CatRig.DIM, CatRig.COLORS, and CatRig.COATS for a style (using CatRig's native 3D skull eye rings for ALL cats!)
function prepareRigForStyle(style, skForEyes, poseForEyes) {
  if (!style) {
    CatRig.DIM.skull = [...BASE_DIM.skull];
    CatRig.DIM.tailLen = BASE_DIM.tailLen;
    CatRig.DIM.tailR0 = BASE_DIM.tailR0;
    CatRig.DIM.tailR1 = BASE_DIM.tailR1;
    CatRig.DIM.outline = BASE_DIM.outline;
    CatRig.DIM.eyeR = BASE_DIM.eyeR;
    CatRig.DIM.eyeW = BASE_DIM.eyeW;
    CatRig.COLORS.sticker = BASE_COL.sticker;
    CatRig.COLORS.amber = BASE_COL.amber;
    return null;
  }
  const head = clamp(Number(style.head) || 1, 0.75, 1.35);
  const tail = clamp(Number(style.tail) || 1, 0.35, 1.45);
  const fluff = clamp(Number(style.fluff) || 1, 0.65, 2.6);
  const eyeSize = clamp(Number(style.eyeSize) || 1, 0.55, 1.5);
  const pupilSize = clamp(style.pupilSize == null ? 0.68 : Number(style.pupilSize), 0.25, 0.96);
  const edgeW = style.outlineWidth == null ? 1 : clamp(Number(style.outlineWidth), 0, 2.2);

  CatRig.DIM.skull = [BASE_DIM.skull[0] * head, BASE_DIM.skull[1] * head, BASE_DIM.skull[2] * head];
  CatRig.DIM.tailLen = BASE_DIM.tailLen * tail;
  CatRig.DIM.tailR0 = BASE_DIM.tailR0 * Math.pow(fluff, 0.85) * (1 + 0.35 * lens.puff);
  CatRig.DIM.tailR1 = BASE_DIM.tailR1 * fluff * (1 + 1.9 * lens.puff);
  CatRig.DIM.outline = Math.max(0.1, BASE_DIM.outline * edgeW);
  CatRig.DIM.eyeR = BASE_DIM.eyeR * eyeSize;
  // Authentic 3D iris ring width: smaller pupilSize -> thicker colored iris ring; larger pupilSize -> wider dark pupil center!
  const pupilT = clamp((pupilSize - 0.30) / 0.65, 0, 1);
  CatRig.DIM.eyeW = BASE_DIM.eyeW * Math.pow(eyeSize, 0.8) * mix(2.25, 0.85, pupilT);

  const fur = normHex(style.fur, '#050505');
  const fur2 = normHex(style.fur2, '#2A2A2A');
  const eyeL = normHex(style.eye, '#EAB73C');
  const eyeR = normHex(style.eyeRight || style.eye, eyeL);
  const pupil = normHex(style.pupil, '#050505');
  const outline = normHex(style.outline, '#F6F6F3');
  const accent = normHex(style.accent, '#EAB73C');
  const pattern = style.pattern || 'solid';

  CatRig.COLORS.sticker = outline;
  CatRig.COLORS.amber = accent;

  if (isOriginalMarmaladePalette(fur, fur2, eyeL, eyeR, pupil, pattern, pupilSize) && Math.abs(eyeSize - 1) < 0.02) {
    CatRig.DIM.eyeW = BASE_DIM.eyeW;
    return 'orange';
  }
  if (isOriginalMidnightPalette(fur, eyeL, eyeR, pupil, pattern, pupilSize) && Math.abs(eyeSize - 1) < 0.02) {
    CatRig.DIM.eyeW = BASE_DIM.eyeW;
    return 'black';
  }

  // Queue per-eye colors in CatRig's exact drawFace loop order: side = +1 (Left eye), then side = -1 (Right eye)
  const eyeQueue = [];
  const lidQueue = [];
  const darkCoat = luma(fur) < 0.22;
  const lidL = darkCoat ? eyeL : shadeHex(fur, -0.48);
  const lidR = darkCoat ? eyeR : shadeHex(fur, -0.48);
  if (skForEyes) {
    if (computeEyeFacing(skForEyes, poseForEyes, 1) > 0.08) { eyeQueue.push(eyeL); lidQueue.push(lidL); }
    if (computeEyeFacing(skForEyes, poseForEyes, -1) > 0.08) { eyeQueue.push(eyeR); lidQueue.push(lidR); }
  }
  if (!eyeQueue.length) { eyeQueue.push(eyeL, eyeR); lidQueue.push(lidL, lidR); }

  const hollowMatch = luma(fur) < 0.08 && luma(pupil) < 0.08 && pattern === 'solid';

  CatRig.COATS.custom = {
    label: style.name || 'Custom',
    fur,
    rim: rimForFur(fur),
    get eye() { return eyeQueue.length > 1 ? eyeQueue.shift() : eyeQueue[0]; },
    get lid() { return lidQueue.length > 1 ? lidQueue.shift() : lidQueue[0]; },
    pupil: hollowMatch ? null : pupil,
    spin: [[255, 255, 255], hexRgb(fur2)],
    stripe: pattern === 'tabby' ? fur2 : null,
    mouth: '#A32A38',
  };
  return 'custom';
}

function adjustPoseForStyle(pose, style) {
  if (!style) return pose;
  const p = clonePose(pose);
  const chub = clamp(Number(style.chub) || 1, 0.78, 1.4);
  if (Math.abs(chub - 1) > 0.01) {
    const sq = clamp(1 / Math.pow(chub, 1.15), 0.55, 1.45);
    p.root.squash = (p.root.squash == null ? 1 : p.root.squash) * sq;
    const liftComp = 1 / sq;
    p.pelvis.y *= mix(1, liftComp, 0.72);
    p.chest.y *= mix(1, liftComp, 0.72);
    p.head.y *= mix(1, liftComp, 0.68);
  }
  const ears = clamp(Number(style.ears) || 1, 0.5, 1.55);
  if (Math.abs(ears - 1) > 0.01) {
    const deltaSplay = (ears - 1) * 0.22;
    p.earL.splay = (p.earL.splay || 0) + deltaSplay;
    p.earR.splay = (p.earR.splay || 0) + deltaSplay;
  }
  return p;
}

function V3(x, y, z) { return { x, y, z }; }
function add3(a, b, k = 1) { return { x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k }; }
function sub3(a, b) { return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }; }
function dot3(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
function cross3(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}
function norm3(a, fb) {
  const l = Math.hypot(a.x, a.y, a.z);
  return l > 1e-6 ? { x: a.x / l, y: a.y / l, z: a.z / l } : (fb || V3(0, 1, 0));
}
function wrapAng(a) {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}
function lerp3(a, b, t) { return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t) }; }
function bez3(a, b, c, t) {
  const u = 1 - t, p = u * u, q = 2 * u * t, r = t * t;
  return {
    x: a.x * p + b.x * q + c.x * r,
    y: a.y * p + b.y * q + c.y * r,
    z: a.z * p + b.z * q + c.z * r,
  };
}
function skullPt(sk, lx, ly, lz) {
  const A = sk.headAxes;
  return {
    x: sk.head.x + A.x.x * lx + A.y.x * ly + A.z.x * lz,
    y: sk.head.y + A.x.y * lx + A.y.y * ly + A.z.y * lz,
    z: sk.head.z + A.x.z * lx + A.y.z * ly + A.z.z * lz,
  };
}
function camDepth(p) {
  const SE = Math.sin(CatRig.ELEVATION), CE = Math.cos(CatRig.ELEVATION);
  return p.z * CE + p.y * SE;
}
function dirCamFacing(d) {
  const SE = Math.sin(CatRig.ELEVATION), CE = Math.cos(CatRig.ELEVATION);
  const l = Math.hypot(d.x, d.y, d.z) || 1;
  return (d.y * SE + d.z * CE) / l;
}
function headForwardFacing(sk) {
  return dirCamFacing(sk.headAxes.z);
}
function torsoForwardDir(sk) {
  const d = sub3(sk.chest, sk.pelvis);
  const h = Math.hypot(d.x, d.z);
  return h > 0.01 ? V3(d.x / h, 0, d.z / h) : V3(0, 0, 1);
}

// ---------------------------------------------------------------- True Per-Pixel 3D Z-Buffered Coat Shader & Depth Field
// The coat is worked out dot by dot on a square sheet of COAT_N dots, as fine as the animal is large: a small one needs far fewer of them.
const coatSheets = new Map();
let COAT_N, coatCanvas, coatCtx, coatImg, coatZBuf, coatMask, coatMasks, coatDilateTmp;
const coatGrid = { u0: -90, v0: -115, gs: 1, ready: false };
function coatSheet(scale) {
  const n = clamp(20 * Math.ceil(9 * (scale || 1)), 60, 240); if (n === COAT_N) return;
  let q = coatSheets.get(n); if (!q) coatSheets.set(n, q = { z: new Float32Array(n * n), masks: [0, 1, 2].map(() => new Uint8Array(n * n)), tmp: new Uint8ClampedArray(n * n * 4), canvas: null, ctx: null, img: null });
  COAT_N = n; coatZBuf = q.z; coatMasks = q.masks; coatMask = q.masks[0]; coatDilateTmp = q.tmp; coatCanvas = q.canvas; coatCtx = q.ctx; coatImg = q.img; coatGrid.ready = false;
}
coatSheet(1.5);

function ensureCoatBuffer() {
  if (!coatCanvas && typeof document.createElement === 'function') {
    coatCanvas = document.createElement('canvas');
    coatCanvas.width = COAT_N;
    coatCanvas.height = COAT_N;
    coatCtx = coatCanvas.getContext('2d', globalThis.sheetKind);
    if (coatCtx && typeof coatCtx.createImageData === 'function') {
      coatImg = coatCtx.createImageData(COAT_N, COAT_N);
    }
    Object.assign(coatSheets.get(COAT_N), { canvas: coatCanvas, ctx: coatCtx, img: coatImg });
  }
  return coatCtx && coatImg ? coatCtx : null;
}

function sampleCatDepth(u, v) {
  if (kitDepth) return Kit.sampleDepth(u, v);
  if (!coatGrid.ready) return -1e9;
  const gx = Math.round((u - coatGrid.u0) / coatGrid.gs);
  const gy = Math.round((v - coatGrid.v0) / coatGrid.gs);
  let best = -1e9;
  for (let dy = -1; dy <= 1; dy++) {
    const y = gy + dy;
    if (y < 0 || y >= COAT_N) continue;
    const row = y * COAT_N;
    for (let dx = -1; dx <= 1; dx++) {
      const x = gx + dx;
      if (x < 0 || x >= COAT_N) continue;
      const z = coatZBuf[row + x];
      if (z > best) best = z;
    }
  }
  return best;
}

// Analytic per-pixel 3D Z-buffer & body-local surface texturing (0 banding, 360° surface-locked patterns like Tabby stripes!)
function buildCat3DSurface(sk, pose, style, shadeColors) {
  if (!sk) { coatGrid.ready = false; return false; }
  const oc = shadeColors ? ensureCoatBuffer() : null;
  const doPaint = Boolean(shadeColors && oc && coatImg);

  const SE = Math.sin(CatRig.ELEVATION), CE = Math.cos(CatRig.ELEVATION);
  const pat = style.pattern || 'solid';
  const furHex = normHex(style.fur, '#050505');
  const fur2Hex = normHex(style.fur2, '#4A382F');
  const innerHex = normHex(style.inner, furHex);
  const thirdHex = calicoThird(furHex, fur2Hex);
  const furRgb = hexRgb(furHex);
  const fur2Rgb = hexRgb(fur2Hex);
  const innerRgb = hexRgb(innerHex);
  const thirdRgb = hexRgb(thirdHex);
  const hasCustomInner = innerHex.toLowerCase() !== furHex.toLowerCase()
    && !(pat === 'points' && innerHex.toLowerCase() === fur2Hex.toLowerCase());

  const headS = clamp(Number(style.head) || 1, 0.75, 1.35);
  const earS = clamp(Number(style.ears) || 1, 0.5, 1.55);
  const K = sk._;
  const up = K ? K.up : 0;
  const sl = K ? K.sl : 28;
  const mid = K ? K.mid : lerp3(sk.pelvis, sk.chest, 0.5);
  const neckCtl = K ? K.neckCtl : lerp3(sk.chest, sk.head, 0.5);
  const sq = clamp((pose.root && pose.root.squash) == null ? 1 : pose.root.squash, 0.4, 2);
  const kx = 1 / Math.sqrt(sq);
  const fat = clamp(Math.pow(28 / Math.max(sl, 8), 0.25), 0.93, 1.13);
  const rp = mix(14.8, 19, up) * fat, rm = mix(14.4, 19, up) * fat, rc = mix(14.6, 16.4, up) * fat, rn = mix(10.6, 12.6, up);

  // Compute tight screen-space bounding box around the cat
  let minU = 1e9, maxU = -1e9, minV = 1e9, maxV = -1e9;
  const expand = (pt, pad) => {
    const q = CatRig.project(pt);
    if (q.x - pad < minU) minU = q.x - pad;
    if (q.x + pad > maxU) maxU = q.x + pad;
    if (q.y - pad < minV) minV = q.y - pad;
    if (q.y + pad > maxV) maxV = q.y + pad;
  };
  expand(sk.head, 28 * headS * kx);
  expand(sk.pelvis, 24 * kx);
  expand(sk.chest, 24 * kx);
  expand(sk.earL.tip, 14);
  expand(sk.earR.tip, 14);
  for (const nm of ['legFL', 'legFR', 'legBL', 'legBR']) {
    expand(sk[nm].paw, 14);
    expand(sk[nm].toe, 12);
  }
  for (let i = 0; i < sk.tail.length; i += 2) expand(sk.tail[i], 10);
  expand(sk.tail[sk.tail.length - 1], 10);

  const span = Math.max(76, maxU - minU, maxV - minV);
  const gs = Math.max(0.52, span / (COAT_N - 4));
  const u0 = (minU + maxU) * 0.5 - (COAT_N * 0.5) * gs;
  const v0 = (minV + maxV) * 0.5 - (COAT_N * 0.5) * gs;
  coatGrid.u0 = u0; coatGrid.v0 = v0; coatGrid.gs = gs; coatGrid.ready = true;

  coatZBuf.fill(-1e9);
  if (doPaint) coatMask.fill(0);
  const pxData = doPaint ? coatImg.data : null;

  const setPx = (idx, r, g, b) => {
    coatMask[idx] = 1;
    const o = idx << 2;
    pxData[o] = r; pxData[o + 1] = g; pxData[o + 2] = b; pxData[o + 3] = 255;
  };
  const setMix = (idx, rgbA, rgbB, t) => {
    const u = clamp(t, 0, 1);
    setPx(idx,
      rgbA[0] + (rgbB[0] - rgbA[0]) * u,
      rgbA[1] + (rgbB[1] - rgbA[1]) * u,
      rgbA[2] + (rgbB[2] - rgbA[2]) * u);
  };

  // Rasterize a 3D tapered capsule (A, rA) -> (B, rB) with exact continuous parameter t ∈ [t0, t1] and true 3D surface normal
  const drawCapsule = (A, rA, B, rB, t0, t1, shadeFn) => {
    const pA = CatRig.project(A), pB = CatRig.project(B);
    const maxR = Math.max(rA, rB) + 0.5;
    const x0 = Math.max(0, Math.floor((Math.min(pA.x, pB.x) - maxR - u0) / gs));
    const x1 = Math.min(COAT_N - 1, Math.ceil((Math.max(pA.x, pB.x) + maxR - u0) / gs));
    const y0 = Math.max(0, Math.floor((Math.min(pA.y, pB.y) - maxR - v0) / gs));
    const y1 = Math.min(COAT_N - 1, Math.ceil((Math.max(pA.y, pB.y) + maxR - v0) / gs));
    const duAB = pB.x - pA.x, dvAB = pB.y - pA.y, len2 = duAB * duAB + dvAB * dvAB;
    const invLen2 = len2 > 1e-4 ? 1 / len2 : 0;
    const dwAB = pB.depth - pA.depth;
    const drAB = rB - rA;
    const dAx = B.x - A.x, dAy = B.y - A.y, dAz = B.z - A.z;
    const dt = t1 - t0;

    for (let gy = y0; gy <= y1; gy++) {
      const v = v0 + gy * gs;
      const row = gy * COAT_N;
      const dv = v - pA.y;
      for (let gx = x0; gx <= x1; gx++) {
        const u = u0 + gx * gs;
        const du = u - pA.x;
        let s = invLen2 ? (du * duAB + dv * dvAB) * invLen2 : 0;
        if (s < 0) s = 0; else if (s > 1) s = 1;
        const r = rA + drAB * s;
        const dx = du - duAB * s, dy = dv - dvAB * s;
        const d2 = dx * dx + dy * dy;
        const r2 = r * r;
        if (d2 >= r2) continue;
        const w = pA.depth + dwAB * s + Math.sqrt(r2 - d2);
        const idx = row + gx;
        if (w <= coatZBuf[idx]) continue;
        coatZBuf[idx] = w;
        if (!doPaint) continue;
        if (!shadeFn) {
          setPx(idx, furRgb[0], furRgb[1], furRgb[2]);
        } else {
          const wx = u;
          const wy = w * SE - v * CE;
          const wz = w * CE + v * SE;
          const cx = A.x + dAx * s, cy = A.y + dAy * s, cz = A.z + dAz * s;
          const invR = 1 / (r || 1);
          shadeFn(idx, t0 + dt * s, (wx - cx) * invR, (wy - cy) * invR, (wz - cz) * invR, wx - cx, wy - cy, wz - cz, r);
        }
      }
    }
  };

  // Precompute body-local 3D spots (10 spots wrapped across spine, left flank, right flank, shoulders, rump)
  const bodySpots = [
    [0.14, 0.25, 0.14, 0.56],
    [0.24, -1.25, 0.15, 0.58],
    [0.34, 1.32, 0.15, 0.56],
    [0.48, -0.35, 0.14, 0.54],
    [0.56, 1.45, 0.15, 0.58],
    [0.64, -1.42, 0.15, 0.58],
    [0.74, 0.42, 0.13, 0.52],
    [0.84, -0.95, 0.13, 0.52],
    [0.28, 2.35, 0.15, 0.55],
    [0.68, -2.30, 0.14, 0.55],
  ];

  // 1. Torso 3D tapered capsule chain (exact 3D cylindrical UV: tFull along spine, theta around spine!)
  const torsoUpRef = K && K.back ? norm3(K.back, V3(0, 1, 0)) : V3(0, 1, 0);
  const nBody = 10;
  for (let i = 0; i < nBody; i++) {
    const t0 = i / nBody, t1 = (i + 1) / nBody;
    const A = bez3(sk.pelvis, mid, sk.chest, t0);
    const B = bez3(sk.pelvis, mid, sk.chest, t1);
    const rA = (((1 - t0) * (1 - t0) * rp + 2 * t0 * (1 - t0) * rm + t0 * t0 * rc) + 0.8) * kx;
    const rB = (((1 - t1) * (1 - t1) * rp + 2 * t1 * (1 - t1) * rm + t1 * t1 * rc) + 0.8) * kx;
    const fwdS = norm3(sub3(B, A), torsoForwardDir(sk));
    const upS = norm3(add3(torsoUpRef, fwdS, -dot3(torsoUpRef, fwdS)), V3(0, 1, 0));
    const leftS = norm3(cross3(upS, fwdS), V3(1, 0, 0));

    let bodyShader = null;
    if (doPaint && (pat === 'tuxedo' || pat === 'patches' || pat === 'spots')) {
      bodyShader = (idx, t, nx, ny, nz) => {
        const nUp = nx * upS.x + ny * upS.y + nz * upS.z;
        const nLeft = nx * leftS.x + ny * leftS.y + nz * leftS.z;
        const nFwd = nx * fwdS.x + ny * fwdS.y + nz * fwdS.z;
        if (pat === 'tuxedo') {
          const bib = Math.max(
            smooth(-nUp, 0.12, 0.24),
            smooth(t, 0.62, 0.74) * smooth(nFwd, 0.08, 0.24) * smooth(-nUp, -0.35, -0.18)
          );
          setMix(idx, furRgb, fur2Rgb, bib);
          return;
        }
        const theta = Math.atan2(nLeft, nUp); // 0 = spine, +PI/2 = left flank, -PI/2 = right flank, ±PI = belly
        if (pat === 'patches') {
          const d1 = ((t - 0.68) / 0.34) ** 2 + (wrapAng(theta - 0.56) / 1.28) ** 2;
          const d2 = ((t - 0.19) / 0.36) ** 2 + (wrapAng(theta + 0.76) / 1.38) ** 2;
          const d3 = ((t - 0.82) / 0.26) ** 2 + (wrapAng(theta + 1.38) / 0.92) ** 2;
          if (d2 < 1.0) {
            setMix(idx, thirdRgb, furRgb, smooth(d2, 0.80, 1.0));
          } else if (d1 < 1.0) {
            setMix(idx, fur2Rgb, furRgb, smooth(d1, 0.80, 1.0));
          } else if (d3 < 1.0) {
            setMix(idx, fur2Rgb, furRgb, smooth(d3, 0.80, 1.0));
          } else {
            setPx(idx, furRgb[0], furRgb[1], furRgb[2]);
          }
          return;
        }
        // spots
        let best = 2.0;
        for (let k = 0; k < bodySpots.length; k++) {
          const sp = bodySpots[k];
          const dt2 = (t - sp[0]) / sp[2];
          if (Math.abs(dt2) > 1.1) continue;
          const da = wrapAng(theta - sp[1]) / sp[3];
          const d2 = dt2 * dt2 + da * da;
          if (d2 < best) best = d2;
        }
        if (best < 1.0) setMix(idx, fur2Rgb, furRgb, smooth(best, 0.80, 1.0));
        else setPx(idx, furRgb[0], furRgb[1], furRgb[2]);
      };
    }
    drawCapsule(A, rA, B, rB, t0, t1, bodyShader);
  }

  // 2. Neck 3D tapered capsule chain
  const nNeck = 5;
  const torsoFwd = torsoForwardDir(sk);
  for (let i = 0; i < nNeck; i++) {
    const t0 = i / nNeck, t1 = (i + 1) / nNeck;
    const A = bez3(sk.chest, neckCtl, sk.head, t0);
    const B = bez3(sk.chest, neckCtl, sk.head, t1);
    const rA = (mix(rc, rn, Math.sqrt(t0)) + 0.6) * kx;
    const rB = (mix(rc, rn, Math.sqrt(t1)) + 0.6) * kx;
    const upN = norm3(sub3(B, A), V3(0, 1, 0));
    const fwdN = norm3(add3(torsoFwd, upN, -dot3(torsoFwd, upN)), V3(0, 0, 1));
    const leftN = norm3(cross3(upN, fwdN), V3(1, 0, 0));

    let neckShader = null;
    if (doPaint && (pat === 'tuxedo' || pat === 'patches')) {
      neckShader = (idx, t, nx, ny, nz) => {
        const nFwd = nx * fwdN.x + ny * fwdN.y + nz * fwdN.z;
        const nLeft = nx * leftN.x + ny * leftN.y + nz * leftN.z;
        if (pat === 'tuxedo') {
          setMix(idx, furRgb, fur2Rgb, smooth(nFwd, 0.14, 0.30) * (1 - smooth(Math.abs(nLeft), 0.72, 0.88)));
        } else {
          // patches: continue shoulder patch naturally up left side of neck
          const w = smooth(nLeft, 0.12, 0.28) * (1 - smooth(t, 0.45, 0.68));
          setMix(idx, furRgb, fur2Rgb, w);
        }
      };
    }
    drawCapsule(A, rA, B, rB, t0, t1, neckShader);
  }

  // 3. Four legs + feet (continuous per-pixel tFull -> ZERO banding rings!)
  for (const nm of ['legFL', 'legFR', 'legBL', 'legBR']) {
    const L = sk[nm];
    const top = lerp3(L.hip, L._front ? sk.chest : sk.pelvis, 0.22);
    const ctl = V3(
      L.knee.x * 1.7 - (L.hip.x + L.paw.x) * 0.35,
      L.knee.y * 1.7 - (L.hip.y + L.paw.y) * 0.35,
      L.knee.z * 1.7 - (L.hip.z + L.paw.z) * 0.35
    );
    const r0 = L._front ? 7.4 : mix(8.6, 12, up), r1 = L._front ? 6.4 : mix(7.2, 9.5, up), r2 = 5.5;
    const segs = 6;
    const legShader = doPaint ? (idx, t) => {
      if (pat === 'points') {
        setMix(idx, furRgb, fur2Rgb, smooth(t, 0.44, 0.90));
      } else if (pat === 'tuxedo') {
        setMix(idx, furRgb, fur2Rgb, smooth(t, 0.68, 0.76));
      } else if (pat === 'patches') {
        if (nm === 'legFL') setMix(idx, fur2Rgb, furRgb, smooth(t, 0.42, 0.54));
        else if (nm === 'legBR') setMix(idx, thirdRgb, furRgb, smooth(t, 0.48, 0.60));
        else setPx(idx, furRgb[0], furRgb[1], furRgb[2]);
      } else if (pat === 'spots' && (nm === 'legFL' || nm === 'legBR')) {
        const d = Math.abs(t - 0.42) / 0.14;
        if (d < 1.0) setMix(idx, fur2Rgb, furRgb, smooth(d, 0.72, 1.0));
        else setPx(idx, furRgb[0], furRgb[1], furRgb[2]);
      } else {
        setPx(idx, furRgb[0], furRgb[1], furRgb[2]);
      }
    } : null;

    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const A = bez3(top, ctl, L.paw, t0);
      const B = bez3(top, ctl, L.paw, t1);
      const rA = (((1 - t0) * (1 - t0) * r0 + 2 * t0 * (1 - t0) * r1 + t0 * t0 * r2) + 0.6) * kx;
      const rB = (((1 - t1) * (1 - t1) * r0 + 2 * t1 * (1 - t1) * r1 + t1 * t1 * r2) + 0.6) * kx;
      drawCapsule(A, rA, B, rB, t0, t1, legShader);
    }
    const footRgb = (pat === 'points' || pat === 'tuxedo') ? fur2Rgb : furRgb;
    drawCapsule(L.foot, 6.4 * kx, lerp3(L.foot, L.toe, 0.65), 5.8 * kx, 1, 1,
      doPaint ? (idx) => setPx(idx, footRgb[0], footRgb[1], footRgb[2]) : null);
  }

  // 4. Tail (continuous 3D capsule chain -> ZERO rings, 360° wrapping bands!)
  const tn = sk.tail.length - 1;
  const tailShader = doPaint ? (idx, t) => {
    if (pat === 'points') {
      setMix(idx, furRgb, fur2Rgb, smooth(t, 0.02, 0.28));
    } else if (pat === 'tuxedo') {
      setMix(idx, furRgb, fur2Rgb, smooth(t, 0.78, 0.85));
    } else if (pat === 'patches') {
      if (t > 0.64) setMix(idx, fur2Rgb, thirdRgb, smooth(t, 0.64, 0.72));
      else if (t > 0.26) setMix(idx, furRgb, fur2Rgb, smooth(t, 0.26, 0.34));
      else setPx(idx, furRgb[0], furRgb[1], furRgb[2]);
    } else if (pat === 'spots') {
      const band = Math.min(Math.abs(t - 0.24), Math.abs(t - 0.52), Math.abs(t - 0.80)) / 0.085;
      if (band < 1.0) setMix(idx, fur2Rgb, furRgb, smooth(band, 0.74, 1.0));
      else setPx(idx, furRgb[0], furRgb[1], furRgb[2]);
    } else {
      setPx(idx, furRgb[0], furRgb[1], furRgb[2]);
    }
  } : null;

  for (let i = 0; i < tn; i++) {
    const t0 = i / tn, t1 = (i + 1) / tn;
    const rA = (K ? K.tr(i) : mix(4.5, 1.7, t0)) + 0.8;
    const rB = (K ? K.tr(i + 1) : mix(4.5, 1.7, t1)) + 0.8;
    drawCapsule(sk.tail[i], rA, sk.tail[i + 1], rB, t0, t1, tailShader);
  }

  // 5. Skull: EXACT analytic ray-ellipsoid intersection in headAxes local 3D coordinates (lx, ly, lz)!
  {
    const S = CatRig.DIM.skull;
    const A = sk.headAxes;
    const ax = norm3(A.x, V3(1, 0, 0)), ay = norm3(A.y, V3(0, 1, 0)), az = norm3(A.z, V3(0, 0, 1));
    const sx = (S[0] * 0.8 + 0.8) * kx, sy = S[1] * 0.8 + 0.8, sz = S[2] * 0.8 + 0.8;
    const invSx = 1 / sx, invSy = 1 / sy, invSz = 1 / sz;
    const dx = (SE * ax.y + CE * ax.z) * invSx;
    const dy = (SE * ay.y + CE * ay.z) * invSy;
    const dz = (SE * az.y + CE * az.z) * invSz;
    const qa = dx * dx + dy * dy + dz * dz;
    const invQa = 1 / (qa || 1);

    const hP = CatRig.project(sk.head);
    const rBound = Math.max(sx, sy, sz) + 1.5;
    const x0 = Math.max(0, Math.floor((hP.x - rBound - u0) / gs));
    const x1 = Math.min(COAT_N - 1, Math.ceil((hP.x + rBound - u0) / gs));
    const y0 = Math.max(0, Math.floor((hP.y - rBound - v0) / gs));
    const y1 = Math.min(COAT_N - 1, Math.ceil((hP.y + rBound - v0) / gs));

    for (let gy = y0; gy <= y1; gy++) {
      const v = v0 + gy * gs;
      const row = gy * COAT_N;
      const ry0 = -v * CE - sk.head.y;
      const rz0 = v * SE - sk.head.z;
      for (let gx = x0; gx <= x1; gx++) {
        const u = u0 + gx * gs;
        const rx0 = u - sk.head.x;
        const ox = (rx0 * ax.x + ry0 * ax.y + rz0 * ax.z) * invSx;
        const oy = (rx0 * ay.x + ry0 * ay.y + rz0 * ay.z) * invSy;
        const oz = (rx0 * az.x + ry0 * az.y + rz0 * az.z) * invSz;
        const qb = ox * dx + oy * dy + oz * dz;
        const qc = ox * ox + oy * oy + oz * oz - 1;
        const disc = qb * qb - qa * qc;
        if (disc < 0) continue;
        const w = (-qb + Math.sqrt(disc)) * invQa;
        const idx = row + gx;
        if (w <= coatZBuf[idx]) continue;
        coatZBuf[idx] = w;
        if (!doPaint) continue;

        const lx = (ox + w * dx) * sx;
        const ly = (oy + w * dy) * sy;
        const lz = (oz + w * dz) * sz;

        if (pat === 'points') {
          const dm = Math.hypot(lx * 0.90, (ly + 2.2 * headS) * 1.06, (lz - sz * 0.96) * 0.80) / sx;
          setMix(idx, furRgb, fur2Rgb, 1 - smooth(dm, 0.56, 1.04));
        } else if (pat === 'tuxedo') {
          // Crisp 3D tuxedo inverted-V white muzzle & chin
          const noseBridge = Math.max(0, 1 - Math.abs(lx) / (7.5 * headS)) * 5.2 * headS;
          const m = smooth(lz, 3.2 * headS, 6.2 * headS) * smooth(-ly + (-1.2 * headS + noseBridge), 0, 2.2 * headS);
          setMix(idx, furRgb, fur2Rgb, m);
        } else if (pat === 'patches') {
          const pL = Math.hypot(lx - 11.5 * headS, ly - 10.5 * headS, lz - 1.0 * headS) / (16.8 * headS);
          const pR = Math.hypot(lx + 12.5 * headS, ly - 6.5 * headS, lz + 6.5 * headS) / (15.8 * headS);
          if (pL < 1.0) setMix(idx, fur2Rgb, furRgb, smooth(pL, 0.82, 1.0));
          else if (pR < 1.0) setMix(idx, thirdRgb, furRgb, smooth(pR, 0.82, 1.0));
          else setPx(idx, furRgb[0], furRgb[1], furRgb[2]);
        } else if (pat === 'spots') {
          const s1 = Math.hypot(lx - 7.5 * headS, ly - 11.5 * headS, lz - 9.0 * headS) / (5.2 * headS);
          const s2 = Math.hypot(lx + 12.0 * headS, ly - 4.5 * headS, lz - 4.0 * headS) / (4.8 * headS);
          const s3 = Math.hypot(lx - 2.0 * headS, ly - 7.5 * headS, lz + 14.0 * headS) / (5.6 * headS);
          const best = Math.min(s1, s2, s3);
          if (best < 1.0) setMix(idx, fur2Rgb, furRgb, smooth(best, 0.82, 1.0));
          else setPx(idx, furRgb[0], furRgb[1], furRgb[2]);
        } else {
          setPx(idx, furRgb[0], furRgb[1], furRgb[2]);
        }
      }
    }
  }

  // 6. Ears: continuous 3D tapered cones with true 3D front-facing inner ear shading (ZERO rings, hides cleanly from behind!)
  const headFwd = norm3(sk.headAxes.z, V3(0, 0, 1));
  const headLeft = norm3(sk.headAxes.x, V3(1, 0, 0));
  for (const [side, ear] of [[1, sk.earL], [-1, sk.earR]]) {
    const rBase = 9.8 * headS * mix(1, earS, 0.38);
    const rTip = 1.7 * headS;
    const earAxis = norm3(sub3(ear.tip, ear.base), V3(0, 1, 0));
    const earSide = norm3(cross3(earAxis, headFwd), headLeft);
    const earFront = norm3(cross3(earSide, earAxis), headFwd);
    // Ensure earFront points along +headFwd
    const fSign = dot3(earFront, headFwd) >= 0 ? 1 : -1;
    const ef = V3(earFront.x * fSign, earFront.y * fSign, earFront.z * fSign);

    const earShader = doPaint ? (idx, t, nx, ny, nz, dxC, dyC, dzC, rLocal) => {
      let baseR = furRgb[0], baseG = furRgb[1], baseB = furRgb[2];
      if (pat === 'points') {
        const m = smooth(t, 0.04, 0.54);
        baseR = furRgb[0] + (fur2Rgb[0] - furRgb[0]) * m;
        baseG = furRgb[1] + (fur2Rgb[1] - furRgb[1]) * m;
        baseB = furRgb[2] + (fur2Rgb[2] - furRgb[2]) * m;
      } else if (pat === 'patches') {
        const col = side > 0 ? fur2Rgb : thirdRgb;
        baseR = col[0]; baseG = col[1]; baseB = col[2];
      }
      if (hasCustomInner && t > 0.14 && t < 0.78) {
        const frontDot = nx * ef.x + ny * ef.y + nz * ef.z;
        const latAbs = Math.abs(dxC * earSide.x + dyC * earSide.y + dzC * earSide.z);
        const hollowW = smooth(frontDot, 0.36, 0.56) * (1 - smooth(latAbs, rLocal * 0.44, rLocal * 0.62))
          * smooth(t, 0.14, 0.24) * (1 - smooth(t, 0.68, 0.78));
        if (hollowW > 0.01) {
          setPx(idx,
            baseR + (innerRgb[0] - baseR) * hollowW,
            baseG + (innerRgb[1] - baseG) * hollowW,
            baseB + (innerRgb[2] - baseB) * hollowW);
          return;
        }
      }
      setPx(idx, baseR, baseG, baseB);
    } : null;

    drawCapsule(ear.base, rBase, ear.tip, rTip, 0, 1, earShader);
  }

  if (doPaint) {
    // 3-pass nearest-neighbor edge dilation fills metaball joint margins cleanly so ZERO silhouette pixels ever leak!
    let srcMask = coatMask;
    for (let pass = 0; pass < 4; pass++) {
      coatDilateTmp.set(pxData);
      const nextMask = coatMasks[1 + pass % 2]; nextMask.set(srcMask);
      for (let y = 1; y < COAT_N - 1; y++) {
        const row = y * COAT_N;
        for (let x = 1; x < COAT_N - 1; x++) {
          const idx = row + x;
          if (srcMask[idx]) continue;
          const nb = srcMask[idx - 1] ? idx - 1
            : srcMask[idx + 1] ? idx + 1
            : srcMask[idx - COAT_N] ? idx - COAT_N
            : srcMask[idx + COAT_N] ? idx + COAT_N : -1;
          if (nb >= 0) {
            const dst = idx << 2, s = nb << 2;
            coatDilateTmp[dst] = pxData[s];
            coatDilateTmp[dst + 1] = pxData[s + 1];
            coatDilateTmp[dst + 2] = pxData[s + 2];
            coatDilateTmp[dst + 3] = 255;
            nextMask[idx] = 1;
          }
        }
      }
      pxData.set(coatDilateTmp);
      srcMask = nextMask;
    }
    // Fill any remaining outer pixels with base fur color
    for (let idx = 0; idx < COAT_N * COAT_N; idx++) {
      if (!srcMask[idx]) {
        const o = idx << 2;
        pxData[o] = furRgb[0]; pxData[o + 1] = furRgb[1]; pxData[o + 2] = furRgb[2]; pxData[o + 3] = 255;
      }
    }
    oc.putImageData(coatImg, 0, 0);
  }
  return doPaint;
}

function blitCoatSurface(targetCtx) {
  if (!coatCanvas || !coatGrid.ready) return;
  const w = COAT_N * coatGrid.gs;
  targetCtx.save();
  targetCtx.imageSmoothingEnabled = true;
  targetCtx.drawImage(coatCanvas, coatGrid.u0, coatGrid.v0, w, w);
  targetCtx.restore();
}

// ---------------------------------------------------------------- True 3D Rotating Accessories (Santa Hat, Collar, Bow, Cape)
function getNeck3DFrame(sk, pose) {
  if (wearing) {
    const n = wearing.nodes, F = norm3(sk.headAxes.z, V3(0, 0, 1)), C = n ? n[2] : bez3(sk.chest, sk.neck, sk.head, wearing.at), T = norm3(n ? sub3(n[0], n[4]) : sub3(sk.head, sk.neck), V3(0, 1, 0));
    const f = norm3(add3(F, T, -dot3(F, T)), V3(0, -1, 0)), E_fwd = n && Math.abs(T.y) < 0.75 ? norm3(add3(V3(0, -1, 0), T, T.y), F) : f;
    return { C, T, E_fwd, E_left: norm3(cross3(T, E_fwd), V3(1, 0, 0)), R: wearing.R, kx: 1, k: clamp(wearing.R / 13, 0.62, 1.4) };
  }
  const K = sk._;
  const neckCtl = K ? K.neckCtl : lerp3(sk.chest, sk.head, 0.5);
  const sq = clamp((pose.root && pose.root.squash) == null ? 1 : pose.root.squash, 0.4, 2);
  const kx = 1 / Math.sqrt(sq);
  const C = bez3(sk.chest, neckCtl, sk.head, 0.34);
  const T = norm3(sub3(sk.head, sk.chest), V3(0, 1, 0));
  const fwdRaw = torsoForwardDir(sk);
  const E_fwd = norm3(add3(fwdRaw, T, -dot3(fwdRaw, T)), V3(0, 0, 1));
  const E_left = norm3(cross3(T, E_fwd), V3(1, 0, 0));
  const R = 13.0 * kx;
  return { C, T, E_fwd, E_left, R, kx, k: 1 };
}

function draw3DNeckBand(c, frame, colorHex, darkHex, lineW, pass) {
  const N = 36;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const dir = add3(V3(frame.E_fwd.x * ca, frame.E_fwd.y * ca, frame.E_fwd.z * ca), frame.E_left, sa);
    const p3 = add3(frame.C, dir, frame.R);
    const q = CatRig.project(p3);
    const catZ = sampleCatDepth(q.x, q.y);
    const facing = dirCamFacing(dir);
    const inFront = facing > -0.22 && q.depth >= catZ - 8.5;
    pts.push({ x: q.x, y: q.y, draw: pass === 'front' ? inFront : !inFront });
  }
  const strokeRuns = (col, lw) => {
    c.strokeStyle = col;
    c.lineWidth = lw;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    let pen = false;
    c.beginPath();
    for (let i = 0; i <= N; i++) {
      const p = pts[i];
      if (p.draw) {
        if (!pen) { c.moveTo(p.x, p.y); pen = true; }
        else c.lineTo(p.x, p.y);
      } else {
        pen = false;
      }
    }
    c.stroke();
  };
  strokeRuns(darkHex, lineW + 2.0);
  strokeRuns(colorHex, lineW);
}

// Fruit, friends, hats and glasses come from wardrobe.js; it only has to know the head they go on
function drawFromWardrobe(c, sk, pose, style, speedMag, pass) {
  const B = Kit && Kit.handles(style) ? Kit.specOf(style) : null, h = clamp(Number(style.head) || 1, 0.75, 1.35), D = CatRig.DIM, A = sk.headAxes;
  const car = B && B.kind === 'vehicle', skull = car ? [22, 0, 18] : wearing ? B.skull.map((v) => v * h) : B && B.kind === 'crab' ? [22, D.skull[1], 18] : D.skull;
  const eye = B && B.eye ? { az: B.eye.az, el: B.eye.el, r: B.eye.r * (Number(style.eyeSize) || 1) } : { az: D.eyeAz || BASE_DIM.eyeAz, el: D.eyeEl || BASE_DIM.eyeEl, r: (D.eyeR || 5.6) };
  Wardrobe.draw(c, style.accessory, { O: sk.head, X: A.x, Y: A.y, Z: A.z, skull, eye, col: normHex(style.accessoryColor, '#D8392F'), t: performance.now() / 1000, speed: speedMag, depth: sampleCatDepth,
    edge: { colour: normHex(style.outline, '#F6F6F3'), width: style.outlineWidth == null ? 1 : clamp(Number(style.outlineWidth), 0, 2.2) } }, pass);
}

// A scarf: a thick band round the neck and two ends that swing
function drawScarf(c, sk, pose, style, speedMag, pass) {
  const f = getNeck3DFrame(sk, pose), col = normHex(style.accessoryColor, '#D8392F'), dark = shadeHex(col, -0.34), pale = mixHex(col, '#FFFFFF', 0.55), t = performance.now() / 1000, lively = Math.min(1, (speedMag || 0) / 260), k = f.k;
  const away = V3(-f.E_fwd.x, 0, -f.E_fwd.z), from = add3(add3(f.C, f.E_fwd, f.R * 0.8), f.E_left, f.R * 0.62);
  for (const [i, long] of [[0, 21], [1, 16]].map(([i, l]) => [i, Math.min(l, Math.max(6, (from.y - 6) / k))])) {
    const pts = []; for (let n = 0; n <= 6; n++) { const u = n / 6; pts.push(add3(add3(add3(from, V3(0, -1, 0), long * k * u * (1 - 0.55 * lively)), away, 26 * k * u * lively), f.E_left, (3 * i + 2.2 * u + Math.sin(t * (2 + 9 * lively) - u * 3 + i) * (0.8 + 3 * lively) * u) * k)); }
    const q = pts.map((p) => CatRig.project(p)), m = q[3]; if ((m.depth >= sampleCatDepth(m.x, m.y) - 3) !== (pass === 'front')) continue;
    c.lineCap = 'butt'; c.lineJoin = 'round';
    for (const [w, ink] of [[9.4 * k, dark], [7.4 * k, col]]) { c.strokeStyle = ink; c.lineWidth = w; c.beginPath(); q.forEach((p, n) => (n ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.stroke(); }
    c.strokeStyle = pale; for (const n of [4, 5]) { const a = q[n], b = q[n + 1]; c.lineWidth = 7.4 * k; c.beginPath(); c.moveTo(mix(a.x, b.x, 0.25), mix(a.y, b.y, 0.25)); c.lineTo(mix(a.x, b.x, 0.62), mix(a.y, b.y, 0.62)); c.stroke(); }
  }
  c.lineCap = 'round'; draw3DNeckBand(c, f, col, dark, 8.4 * k, pass);
}

// Draws any accessory ('santa' | 'collar' | 'bow' | 'cape') in TRUE 3D with 'behind' and 'front' Z-tested passes!
function draw3DAccessory(c, sk, pose, style, speedMag, pass) {
  if (!style || !sk) return;
  const acc = style.accessory || 'none';
  if (acc === 'none') return;
  if (Wardrobe && Wardrobe.has(acc)) { drawFromWardrobe(c, sk, pose, style, speedMag, pass); return; }
  if (acc === 'scarf') { c.save(); drawScarf(c, sk, pose, style, speedMag, pass); c.restore(); return; }
  const accCol = normHex(style.accessoryColor, '#D8392F');
  const accDark = shadeHex(accCol, -0.34);
  const accHi = shadeHex(accCol, 0.22);
  const headS = clamp(Number(style.head) || 1, 0.75, 1.35) * (wearing ? wearing.hat : 1);

  c.save();

  if (acc === 'santa') {
    // True 3D Santa hat built in headAxes local space sitting cleanly ON TOP of the crown so brim, curved cone, and pom-pom rotate 360°!
    const S = CatRig.DIM.skull;
    const brimR = 15.2 * headS;
    const brimY = (wearing ? wearing.crown : S[1]) * 0.90;
    const parts = [];

    // 1. 3D White Fluffy Fur Brim Ring sitting cleanly on top of the skull between the ears
    const nBrim = 28;
    for (let i = 0; i < nBrim; i++) {
      const a = (i / nBrim) * Math.PI * 2;
      const lx = Math.sin(a) * brimR;
      const lz = Math.cos(a) * brimR * 0.92 - 0.5 * headS;
      // Slight cozy tilt back over crown
      const ly = brimY - Math.cos(a) * 1.8 * headS;
      const q = CatRig.project(skullPt(sk, lx, ly, lz));
      parts.push({ x: q.x, y: q.y, depth: q.depth, r: 4.1 * headS, fill: '#FFFFFF', stroke: '#C8C2BA', kind: 'brim' });
    }

    // 2. 3D Tall Curved Red Cone rising high above the crown and flopping to the cat's own right-back (-X, +Y, -Z)!
    const p0 = V3(0, brimY + 2.5 * headS, -0.5 * headS);
    const p1 = V3(-4.0 * headS, brimY + 34.0 * headS, -3.0 * headS);
    const p2 = V3(-23.0 * headS, brimY + 13.5 * headS, -11.5 * headS);
    const nCone = 22;
    for (let i = 0; i <= nCone; i++) {
      const t = i / nCone;
      const pt = bez3(p0, p1, p2, t);
      const q = CatRig.project(skullPt(sk, pt.x, pt.y, pt.z));
      const rad = mix(13.2, 2.8, Math.pow(t, 0.72)) * headS;
      parts.push({
        x: q.x, y: q.y, depth: q.depth, r: rad,
        fill: t > 0.65 ? accCol : mixHex(accCol, accHi, (1 - t) * 0.25),
        stroke: accDark, kind: 'cone',
      });
    }

    // 3. 3D Fluffy White Pom-Pom at exact 3D tip
    const pom = CatRig.project(skullPt(sk, -24.8 * headS, brimY + 11.2 * headS, -12.6 * headS));
    parts.push({ x: pom.x, y: pom.y, depth: pom.depth, r: 5.0 * headS, fill: '#FFFFFF', stroke: '#C2BBB2', kind: 'pom' });

    // Filter strictly into behind-cat (e.g. flopping tail behind ear) vs front-of-cat using exact 3D Z-buffer!
    const filtered = parts.filter((it) => {
      const catZ = sampleCatDepth(it.x, it.y);
      const tol = it.kind === 'pom' ? 2.0 : 5.5;
      const isFront = it.depth >= catZ - tol;
      return pass === 'front' ? isFront : !isFront;
    });

    if (filtered.length) {
      filtered.sort((a, b) => a.depth - b.depth);
      for (const it of filtered) {
        c.fillStyle = it.stroke;
        c.beginPath();
        c.arc(it.x, it.y, it.r + 1.35, 0, Math.PI * 2);
        c.fill();
      }
      for (const it of filtered) {
        c.fillStyle = it.fill;
        c.beginPath();
        c.arc(it.x, it.y, it.r, 0, Math.PI * 2);
        c.fill();
      }
    }
  } else if (acc === 'collar') {
    const frame = getNeck3DFrame(sk, pose);
    draw3DNeckBand(c, frame, accCol, accDark, 4.0, pass);

    // 3D Gold Bell hanging from front of collar (orbits cleanly around neck in 3D!)
    const bell3 = add3(add3(frame.C, frame.E_fwd, frame.R + 2.4), frame.T, -3.8 * frame.k);
    const qb = CatRig.project(bell3);
    const catZ = sampleCatDepth(qb.x, qb.y);
    const isFront = qb.depth >= catZ - 2.0;
    if ((pass === 'front') === isFront) {
      c.fillStyle = '#F5C842';
      c.strokeStyle = '#7A560C';
      c.lineWidth = 1.15;
      c.beginPath();
      c.arc(qb.x, qb.y, 4.4 * frame.k, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Keyhole rotates on the front of the 3D bell sphere
      if (dirCamFacing(frame.E_fwd) > 0.05) {
        const hole = CatRig.project(add3(bell3, frame.E_fwd, 3.6 * frame.k));
        const slotBot = CatRig.project(add3(add3(bell3, frame.E_fwd, 3.4 * frame.k), frame.T, -2.5 * frame.k));
        c.fillStyle = '#4A3205';
        c.beginPath();
        c.arc(hole.x, hole.y, 1.05, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = '#4A3205';
        c.lineWidth = 1.0;
        c.beginPath();
        c.moveTo(hole.x, hole.y);
        c.lineTo(slotBot.x, slotBot.y);
        c.stroke();
      }
    }
  } else if (acc === 'bow') {
    const frame = getNeck3DFrame(sk, pose);
    // Subtle matching 3D collar band around the whole neck so the bow looks worn in 360°!
    draw3DNeckBand(c, frame, accCol, accDark, 2.6, pass);

    // True 3D Bow Tie geometry curved around the front throat in (E_left, T, E_fwd)
    const anchor = add3(frame.C, frame.E_fwd, frame.R + 1.5);
    const bowPt = (lx, ly, lz) => add3(add3(add3(anchor, frame.E_left, lx * frame.k), frame.T, ly * frame.k), frame.E_fwd, lz * frame.k);
    const drawPoly = (pts3, fillCol) => {
      const proj = pts3.map((p) => CatRig.project(p));
      let avgX = 0, avgY = 0, avgD = 0;
      for (const q of proj) { avgX += q.x; avgY += q.y; avgD += q.depth; }
      avgX /= proj.length; avgY /= proj.length; avgD /= proj.length;
      return {
        depth: avgD,
        avgX,
        avgY,
        draw() {
          c.fillStyle = fillCol;
          c.strokeStyle = accDark;
          c.lineWidth = 1.25;
          c.lineJoin = 'round';
          c.beginPath();
          c.moveTo(proj[0].x, proj[0].y);
          for (let i = 1; i < proj.length; i++) c.lineTo(proj[i].x, proj[i].y);
          c.closePath();
          c.fill();
          c.stroke();
        },
      };
    };

    const pieces = [];
    for (const s of [-1, 1]) {
      pieces.push(drawPoly([
        bowPt(0, 1.2, 0.8),
        bowPt(s * 10.2, 6.0, -2.8),
        bowPt(s * 11.4, 0.0, -3.4),
        bowPt(s * 10.2, -6.0, -2.8),
        bowPt(0, -1.2, 0.8),
      ], accCol));
    }
    const knotQ = CatRig.project(bowPt(0, 0, 1.8));
    pieces.push({
      depth: knotQ.depth + 0.5,
      avgX: knotQ.x,
      avgY: knotQ.y,
      draw() {
        c.fillStyle = accHi;
        c.strokeStyle = accDark;
        c.lineWidth = 1.25;
        c.beginPath();
        c.arc(knotQ.x, knotQ.y, 3.3 * frame.k, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      },
    });

    const visible = pieces.filter((p) => {
      const catZ = sampleCatDepth(p.avgX, p.avgY);
      const isFront = p.depth >= catZ - 2.2;
      return pass === 'front' ? isFront : !isFront;
    });
    visible.sort((a, b) => a.depth - b.depth);
    for (const p of visible) p.draw();
  } else if (acc === 'cape') {
    const frame = getNeck3DFrame(sk, pose);
    const K = sk._;
    const mid = K ? K.mid : lerp3(sk.pelvis, sk.chest, 0.5);
    const upDir = K && K.back ? norm3(K.back, V3(0, 1, 0)) : V3(0, 1, 0);
    const fwd = torsoForwardDir(sk);
    const left = norm3(cross3(upDir, fwd), V3(1, 0, 0));
    const backDir = V3(-fwd.x, 0, -fwd.z);
    const flutterPhase = performance.now() * 0.011;
    const flutterAmp = 1.8 + Math.min(5.5, (speedMag || 0) * 0.035);

    // 3D Collar strap + front gold clasp
    draw3DNeckBand(c, frame, accCol, accDark, 2.8, pass);
    if (pass === 'front') {
      const clasp3 = add3(frame.C, frame.E_fwd, frame.R + 1.8);
      const qc = CatRig.project(clasp3);
      if (qc.depth >= sampleCatDepth(qc.x, qc.y) - 2.0) {
        c.fillStyle = '#F5C842';
        c.strokeStyle = '#7A560C';
        c.lineWidth = 1.1;
        c.beginPath();
        c.arc(qc.x, qc.y, 3.3, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
    }

    // True 3D Cape Cloth Mesh draped over neck -> spine -> flowing behind rump!
    const rows = 7, cols = 6, wide = wearing ? wearing.cape : 1, limp = Boolean(wearing && wearing.nodes);
    const grid = [];
    for (let r = 0; r <= rows; r++) {
      const u = r / rows; // 0 = neck collar, 1 = billowing tail hem
      let spineC;
      if (u <= 0.72) {
        const s = u / 0.72;
        spineC = bez3(sk.chest, mid, sk.pelvis, s);
      } else {
        const tailExt = (u - 0.72) / 0.28;
        spineC = add3(add3(sk.pelvis, backDir, 18 * tailExt), upDir, -3 * tailExt);
      }
      if (limp) spineC = add3(add3(frame.C, backDir, 34 * u), V3(0, 1, 0), -13 * u - 4); // no shoulders to lie on: it streams from the neck
      const lift = (mix(15.0, 17.5, Math.sin(u * Math.PI * 0.65)) - (u > 0.72 ? (u - 0.72) * 20 : 0)) * wide;
      const halfAngle = mix(1.05, 1.48, u);
      const rad = mix(13.5, 22.0, u) * wide;
      const rowPts = [];
      for (let j = 0; j <= cols; j++) {
        const v = (j / cols) * 2 - 1; // -1 (right) .. +1 (left)
        const ang = v * halfAngle;
        const wave = Math.sin(flutterPhase - u * 4.5 + v * 1.4) * flutterAmp * u * u;
        const p3 = add3(
          add3(
            add3(spineC, upDir, Math.cos(ang) * lift + wave * 0.45),
            left, Math.sin(ang) * rad + wave * 0.55
          ),
          backDir, u * 4.0 + Math.abs(v) * 2.0
        );
        const q = CatRig.project(p3);
        rowPts.push({ p3, q });
      }
      grid.push(rowPts);
    }

    const quads = [];
    for (let r = 0; r < rows; r++) {
      for (let j = 0; j < cols; j++) {
        const a = grid[r][j], b = grid[r][j + 1], d = grid[r + 1][j + 1], e = grid[r + 1][j];
        const avgX = (a.q.x + b.q.x + d.q.x + e.q.x) * 0.25;
        const avgY = (a.q.y + b.q.y + d.q.y + e.q.y) * 0.25;
        const avgD = (a.q.depth + b.q.depth + d.q.depth + e.q.depth) * 0.25;
        const catZ = sampleCatDepth(avgX, avgY);
        const isFront = avgD >= catZ - 1.5;
        if ((pass === 'front') !== isFront) continue;
        // Subtle 3D shading across folds
        const shadeT = (r / rows) * 0.22;
        quads.push({
          depth: avgD,
          pts: [a.q, b.q, d.q, e.q],
          fill: mixHex(accCol, accDark, shadeT),
          isHem: r === rows - 1,
          isEdgeL: j === 0,
          isEdgeR: j === cols - 1,
        });
      }
    }
    quads.sort((a, b) => a.depth - b.depth);
    for (const qd of quads) {
      c.fillStyle = qd.fill;
      c.strokeStyle = qd.fill;
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(qd.pts[0].x, qd.pts[0].y);
      c.lineTo(qd.pts[1].x, qd.pts[1].y);
      c.lineTo(qd.pts[2].x, qd.pts[2].y);
      c.lineTo(qd.pts[3].x, qd.pts[3].y);
      c.closePath();
      c.fill();
      c.stroke();
      // Crisp dark hem border along outer cape edges
      c.strokeStyle = accDark;
      c.lineWidth = 1.4;
      if (qd.isHem) {
        c.beginPath(); c.moveTo(qd.pts[2].x, qd.pts[2].y); c.lineTo(qd.pts[3].x, qd.pts[3].y); c.stroke();
      }
      if (qd.isEdgeL) {
        c.beginPath(); c.moveTo(qd.pts[0].x, qd.pts[0].y); c.lineTo(qd.pts[3].x, qd.pts[3].y); c.stroke();
      }
      if (qd.isEdgeR) {
        c.beginPath(); c.moveTo(qd.pts[1].x, qd.pts[1].y); c.lineTo(qd.pts[2].x, qd.pts[2].y); c.stroke();
      }
    }
  }

  c.restore();
}

// Drawn after CatRig finishes face & rims: 3D-culled nose + front pass of 3D accessories
function drawForegroundDetails(c, sk, pose, style, speedMag) {
  if (!style || !sk) return;
  const headS = clamp(Number(style.head) || 1, 0.75, 1.35);
  const headFront = headForwardFacing(sk);
  const fur = normHex(style.fur, '#050505');
  const inner = normHex(style.inner, fur);

  // Cute Nose (projected on exact front of 3D skull, strictly culled when turning away)
  if (style.nose && headFront > 0.22 && ((pose.mouth && pose.mouth.open) || 0) < 0.2) {
    const np = CatRig.project(skullPt(sk, 0, -2.4, 21.8));
    const noseCol = (inner.toLowerCase() !== fur.toLowerCase() && luma(inner) > 0.35) ? inner : '#E88B9C';
    c.save();
    c.globalAlpha *= clamp((headFront - 0.22) / 0.22, 0, 1);
    c.fillStyle = noseCol;
    c.strokeStyle = 'rgba(0,0,0,0.28)';
    c.lineWidth = 0.8;
    const nw = 2.6 * headS * clamp(0.5 + 0.5 * headFront, 0.5, 1), nh = 1.9 * headS;
    c.beginPath();
    c.moveTo(np.x - nw, np.y - nh * 0.55);
    c.quadraticCurveTo(np.x, np.y - nh * 0.9, np.x + nw, np.y - nh * 0.55);
    c.quadraticCurveTo(np.x + nw * 0.4, np.y + nh, np.x, np.y + nh);
    c.quadraticCurveTo(np.x - nw * 0.4, np.y + nh, np.x - nw, np.y - nh * 0.55);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }

  // a cat that washes itself: the tongue, see moves.js
  const lick = (pose.mouth && pose.mouth.lick) || 0;
  if (lick > 0.15 && headFront > 0.05) {
    const a = CatRig.project(skullPt(sk, 0, -6.2, 21)), b = CatRig.project(skullPt(sk, 0, -10 - 5.5 * lick, 22 + 2.5 * lick));
    c.save(); c.globalAlpha *= clamp(headFront / 0.2, 0, 1); c.lineCap = 'round';
    for (const [col, w] of [['#9C3A4C', 7], ['#F2878C', 5]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); }
    c.restore();
  }

  draw3DAccessory(c, sk, pose, style, speedMag, 'front');
}

// Custom speech bubble supporting arbitrary Unicode words
function drawCustomSpeechBubble(c, sk, meowStrength, loud, wordText) {
  if (!sk || meowStrength <= 0.02) return;
  const word = (wordText && String(wordText).trim()) || 'MEOW!';
  const e = clamp(meowStrength, 0, 1);
  const s = mix(0.76, 1, loud == null ? 1 : loud) * mix(0.45, 1, e);
  const hd = CatRig.project(sk.head);
  const fw = clamp(sk.headAxes.z.x * 1.6, -1, 1);

  c.save();
  c.globalAlpha *= clamp((e - 0.03) / 0.3, 0, 1);
  c.font = `900 ${Math.round(14 * s)}px "SF Pro Rounded", ui-rounded, system-ui, sans-serif`;
  const textW = Math.max(28 * s, c.measureText(word).width);
  const w = textW / 2 + 11 * s, h = 13.5 * s;
  const x = clamp(hd.x + fw * 24, -180 + w, 180 - w);
  const y = hd.y - 54 - (Wardrobe && activeWear ? Wardrobe.tall(activeWear) : 0);

  const drawPill = (cx, cy, rx, ry, lw) => {
    c.fillStyle = '#FFFFFF';
    c.strokeStyle = '#050505';
    c.lineWidth = lw;
    c.beginPath();
    c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  };
  const tx = hd.x + fw * 5;
  const bx = x + clamp((tx - x) * 0.55, -w * 0.6, w * 0.6);
  drawPill(bx + (tx - bx) * 0.35, y + h + 5 * s, 3.8 * s, 2.9 * s, 1.8 * s);
  drawPill(bx + (tx - bx) * 0.85, y + h + 11 * s, 2.2 * s, 1.8 * s, 1.5 * s);
  drawPill(x, y, w, h, 2.7 * s);

  c.fillStyle = '#050505';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(word, x, y + 0.8 * s);
  c.restore();
}

// Clean awake play poses built from IDLE stance (never from SLEEP, zero zzz!)
function buildAwakePlayPoseAndSpot(yaw, toy, t) {
  const p = CatClips.clips.idle.pose((t / 4.0) % 1);
  p.root.yaw = yaw;
  p.fx.zzz = 0;
  p.spinner.alpha = 0;
  p.eyes.open = 1 - (Math.abs(((t * 0.35) % 1) - 0.5) < 0.025 ? 0.9 : 0);
  p.eyes.dizzy = 0;
  p.eyes.happy = 0;

  if (toy === 'mouse') {
    const u = t % 5.2, g = (u / 2.6) * Math.PI * 2;
    const ty = u < 2.6 ? 20 * Math.sin(g) : Math.sin(t * 34) * 1.2;
    const tz = 42 + (u < 2.6 ? 6 * Math.sin(2 * g) : 0);
    p.pelvis.y = 28.5; p.chest.y = 18.5; p.head.y = 36.5;
    p.head.yaw = clamp(ty * 0.025, -0.5, 0.5);
    p.head.pitch = 0.2;
    p.pelvis.x = u < 2.6 ? Math.sin(t * 16) * 2.2 : 0;
    p.tail.lift = 0.9; p.tail.side = Math.sin(t * 9) * 0.45;
    if (u >= 2.6 && u < 4.1) {
      p.legFL = { x: 6, y: 2, z: 36, curl: 0.2 };
      p.legFR = { x: -6, y: 2, z: 36, curl: 0.2 };
      p.eyes.happy = 1;
    }
    return { pose: p, spot: { x: ty, y: 4, z: tz, rot: u < 2.6 && Math.cos(g) < 0 ? Math.PI : 0 } };
  }
  if (toy === 'feather') {
    const tx = 14 * Math.sin(t * 2.1), ty = 42 + 8 * Math.sin(t * 3.1);
    const c = (t / 0.75) % 1, left = tx >= 0;
    p.pelvis.y = 16; p.pelvis.z = -8;
    p.chest.y = 35; p.chest.z = 5;
    p.head.y = 60; p.head.z = 13;
    p.head.yaw = tx * 0.028; p.head.pitch = -0.18;
    p.legBL = { x: 14, y: 0, z: 6, curl: 0 };
    p.legBR = { x: -14, y: 0, z: 6, curl: 0 };
    const reach = c < 0.45
      ? { x: tx * 0.5 + (left ? 5 : -5), y: 28 + 10 * Math.sin((c / 0.45) * Math.PI), z: 24, curl: 0.15 }
      : { x: left ? 8 : -8, y: 12, z: 18, curl: 0.5 };
    if (left) { p.legFL = reach; p.legFR = { x: -8, y: 0, z: 18, curl: 0 }; }
    else { p.legFR = reach; p.legFL = { x: 8, y: 0, z: 18, curl: 0 }; }
    return { pose: p, spot: { x: tx, y: ty, z: 34, rot: 0.35 * Math.sin(t * 2.1) } };
  }
  if (toy === 'fish') {
    const u = (t / 0.8) % 1, left = Math.floor(t / 0.8) % 2 === 0;
    const hop = Math.sin(u * Math.PI);
    p.pelvis.y = 21; p.chest.y = 23; p.head.y = 43; p.head.pitch = 0.22 - hop * 0.14;
    const swat = { x: left ? 4 : -4, y: 3 + 9 * hop, z: 34, curl: 0.2 };
    if (left) p.legFL = swat; else p.legFR = swat;
    if (u > 0.3 && u < 0.7) p.eyes.happy = 0.8;
    return { pose: p, spot: { x: (left ? -5 : 5) * hop, y: 5 + 13 * hop, z: 38, rot: Math.sin(u * Math.PI * 2) * 0.45 } };
  }
  const cycle = t / 0.78, idx = Math.floor(cycle), q = cycle - idx;
  const side = idx % 2 === 0 ? 1 : -1;
  const high = idx % 5 === 4;
  const arc = 4 * q * (1 - q);
  const bx = side * 12 * (1 - 2 * q);
  const by = 7 + (high ? 26 : 5) * arc;
  p.pelvis.y = 21; p.chest.y = 23; p.head.y = 44;
  p.head.yaw = bx * 0.03; p.head.pitch = 0.2 - by * 0.01;
  p.tail.side = Math.sin(t * 5) * 0.45;
  if (q < 0.38) {
    const paw = { x: side * 5, y: 5, z: 34, curl: 0.15 };
    if (side > 0) p.legFL = paw; else p.legFR = paw;
  }
  return { pose: p, spot: { x: bx, y: by, z: 38, rot: -bx * 0.15 } };
}

// treats: [path, colour, line width when it is a line]
const DISC = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const TREATS = {
  cheese: [['M-11 3L7 -7Q12 -4 11 3Z', '#FFE08A'], ['M-11 3H11V9H-11Z', '#F6BE3B'], [DISC(-4, 6.4, 1.6), '#D99A1E'], [DISC(5, 5.6, 2), '#D99A1E'], [DISC(5, -1.6, 1.5), '#E9B94C']],
  seed: [['M0 -10C7 -3 7 7 0 9C-7 7 -7 -3 0 -10Z', '#3B3330'], ['M0 -7V7', '#EFE6D6', 1.5], ['M-3.4 -2C-4 2 -3.4 5 -2.4 6.4', '#EFE6D6', 1.2], ['M3.4 -2C4 2 3.4 5 2.4 6.4', '#EFE6D6', 1.2]],
  melon: [['M-12 -4A12 12 0 0 0 12 -4Z', '#3E9A4A'], ['M-10 -4A10 10 0 0 0 10 -4Z', '#F3F5D6'], ['M-8.8 -4A8.8 8.8 0 0 0 8.8 -4Z', '#EE5253'], [DISC(-4, -1, 0.9), '#2A1B18'], [DISC(0, 1.4, 0.9), '#2A1B18'], [DISC(4, -1, 0.9), '#2A1B18']],
  grass: [['M-2 8C-8 2 -11 -3 -12 -9C-6 -6 -3 -2 -1 2C-2 -4 -2 -9 1 -13C4 -8 4 -3 3 2C5 -2 8 -6 12 -8C11 -2 8 4 3 8Z', '#5DAE4B'], ['M0 7C-1 1 0 -5 1 -9', '#A9DB7C', 1.3], ['M-4 5H5V8.4H-4Z', '#E2B45C']],
  steak: [['M-11 1C-11 -7 -3 -9 3 -8C10 -7 13 -1 10 4C7 9 1 6 -3 8C-8 10 -11 6 -11 1Z', '#F7DCD0'], ['M-8.6 1C-8.6 -5 -2 -6.6 3 -5.8C8.4 -5 10 -0.6 8 2.8C5.6 6 0.6 3.6 -3.4 5.4C-6.6 6.6 -8.6 4 -8.6 1Z', '#D2473F'], [DISC(-2.4, -0.8, 2.3), '#FFF7EE']],
  egg: [['M0 -10C6 -10 8.6 0 8 3C7 9 -7 9 -8 3C-8.6 0 -6 -10 0 -10Z', '#F7EAD3'], ['M-3.4 -5C-5 -2 -5.4 0 -5.2 2', '#FFFFFF', 1.8]],
  carrot: [['M-3 -7C1 -9 6 -4 5 0C2 5 -5 9 -12 11C-9 4 -7 -4 -3 -7Z', '#F08A33'], ['M2 -5C3 -10 6 -12 9 -12C8 -9 12 -9 13 -7C10 -5 7 -3 4 -3Z', '#4FA548'], ['M-4 -2L-1 0M-7 3L-4 4', '#C9661B', 1.2]],
  banana: [['M-11 -3C-7 5 3 7 10 -2L12 -7L9 -8C5 -1 -3 1 -9 -5Z', '#F9D13F'], ['M-8 -1.4C-3 3 4 3 9 -4', '#D9A520', 1.2], ['M9 -8L12 -7L11.6 -10L9.6 -10.4Z', '#6B4A1E']],
  corn: [['M0 -11C5 -9 6 2 3 9H-3C-6 2 -5 -9 0 -11Z', '#FBD04A'], ['M-4 -5H4M-4.8 -1H4.8M-4.6 3H4.6M0 -10V8', '#DDA324', 1.1], ['M-1 10C-8 8 -9 1 -8 -4C-5 -1 -3 3 0 7C3 3 5 -1 8 -4C9 1 8 8 1 10Z', '#6DB04F']],
  apple: [['M0 -6C-4 -9 -10 -7 -10 0C-10 6 -5 10 0 8C5 10 10 6 10 0C10 -7 4 -9 0 -6Z', '#E0463C'], ['M0 -6C0 -9 1 -11 3 -12', '#6B4A2A', 1.8], ['M2 -9C5 -12 8 -11 9 -10C7 -7 4 -7 2 -9Z', '#62AE4C'], ['M-6.6 -2C-6.4 -4 -5 -5 -4 -5', '#FFC9BE', 1.8]],
  orange: [[DISC(0, 0, 8.6), '#F7A427'], ['M0 -8C2 -12 6 -12 8 -11C6 -7 3 -7 0 -8Z', '#57A44B'], ['M-5 -3C-4 -5 -3 -5.6 -1.6 -6', '#FFDC94', 1.8]],
  pearl: [[DISC(0, 0, 9), '#F3EFFF'], ['M-9 0A9 9 0 0 0 9 0C6 5 -5 5 -9 0Z', '#C9C2F0'], [DISC(-3, -3.4, 2.4), '#FFFFFF'], ['M4 -4C7 -1 6 3 3 5', '#FFD9EC', 1.8]],
};

function drawToyGraphic(c, pose, toy, spot, accentHex, alpha, species) {
  if (!spot || !toy || toy === 'none' || alpha <= 0.01) return;
  // everybody gets their own kind of ball and their own treat
  if (species) toy = toy === 'yarn' ? folkOf(species).ball : toy === 'fish' ? folkOf(species).food : toy;
  const yaw = poseYaw(pose);
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const wx = spot.x * cy + spot.z * sy;
  const wz = -spot.x * sy + spot.z * cy;
  const ground = CatRig.project({ x: wx, y: 0, z: wz });
  const pos = CatRig.project({ x: wx, y: spot.y, z: wz });
  const far = clamp(1 - spot.y / 95, 0.4, 1);

  c.save();
  c.globalAlpha *= clamp(alpha, 0, 1);
  if (!spot.held) {
    c.fillStyle = `rgba(0,0,0,${(0.15 * far).toFixed(3)})`;
    c.beginPath();
    c.ellipse(ground.x, ground.y + 1, 10 * far, 3.8 * far, 0, 0, Math.PI * 2);
    c.fill();
  }

  if (toy === 'feather') {
    c.strokeStyle = 'rgba(138,106,90,0.65)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(pos.x, pos.y);
    c.quadraticCurveTo(pos.x * 0.7, pos.y - 42, pos.x * 0.5, pos.y - 84);
    c.stroke();
  }

  c.translate(pos.x, pos.y);
  c.rotate(spot.rot || 0);
  c.lineJoin = 'round';
  c.lineCap = 'round';

  if (toy === 'tennis' || toy === 'beach') {
    const r = toy === 'beach' ? 9.6 : 7.4;
    c.strokeStyle = '#FAFAF7';
    c.lineWidth = 2.6;
    c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke();
    if (toy === 'tennis') {
      c.fillStyle = '#CBE24B'; c.fill();
      c.strokeStyle = '#FFFFFF'; c.lineWidth = 1.5;
      for (const k of [-1, 1]) { c.beginPath(); c.arc(k * 9.4, 0, 6.6, k > 0 ? Math.PI * 0.72 : -Math.PI * 0.28, k > 0 ? Math.PI * 1.28 : Math.PI * 0.28); c.stroke(); }
    } else {
      ['#E8504B', '#FFFFFF', '#3E9BD6', '#FFFFFF', '#F5C33B', '#FFFFFF'].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, i * Math.PI / 3, (i + 1) * Math.PI / 3 + 0.02); c.closePath(); c.fill(); });
      c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(0, 0, 2, 0, Math.PI * 2); c.fill();
    }
  } else if (toy === 'bone') {
    c.fillStyle = '#FFF6E2'; c.strokeStyle = '#C9A878'; c.lineWidth = 2;
    c.beginPath();
    for (const [x, y] of [[-9, -3], [-9, 3], [9, -3], [9, 3]]) { c.moveTo(x + 3.6, y); c.arc(x, y, 3.6, 0, Math.PI * 2); }
    c.rect(-9, -2.8, 18, 5.6);
    c.stroke(); c.fill();
  } else if (TREATS[toy]) {
    const P = (d, col, open) => { const p = new Path2D(d); if (open) { c.strokeStyle = col; c.lineWidth = open; c.stroke(p); return; } c.fillStyle = col; c.fill(p); };
    c.strokeStyle = '#FAFAF7'; c.lineWidth = 3.4; for (const [d, , open] of TREATS[toy]) if (!open || open > 2) c.stroke(new Path2D(d));
    for (const [d, col, open] of TREATS[toy]) P(d, col, open);
  } else if (toy === 'mouse') {
    c.strokeStyle = '#E58B98';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-9, 2);
    c.quadraticCurveTo(-16, -3, -20, 1);
    c.stroke();
    c.strokeStyle = '#D9A02B';
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(-2, -6); c.lineTo(-2, -11);
    c.stroke();
    c.beginPath();
    c.ellipse(-4.5, -12, 2.4, 1.8, 0, 0, Math.PI * 2);
    c.ellipse(0.5, -12, 2.4, 1.8, 0, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = '#9AA6B5';
    c.strokeStyle = '#FAFAF7';
    c.lineWidth = 2.6;
    c.beginPath();
    c.ellipse(0, 0, 11, 6.5, 0, 0, Math.PI * 2);
    c.stroke();
    c.fill();
    c.fillStyle = '#F0A9B4';
    c.beginPath(); c.arc(4, -5.5, 3.2, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#1D1D1F';
    c.beginPath(); c.arc(7, -1.2, 1.2, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#E58B98';
    c.beginPath(); c.arc(11, 0.8, 1.5, 0, Math.PI * 2); c.fill();
  } else if (toy === 'feather') {
    const plumes = [[-0.52, 13, '#37A6A0'], [0.52, 13, '#F0A33A'], [0, 16, '#E0567A']];
    for (const [ang, len, col] of plumes) {
      c.save();
      c.rotate(ang);
      c.fillStyle = col;
      c.strokeStyle = '#FAFAF7';
      c.lineWidth = 2.2;
      c.beginPath();
      c.ellipse(0, len * 0.5, 4.2, len * 0.5, 0, 0, Math.PI * 2);
      c.stroke();
      c.fill();
      c.restore();
    }
    c.fillStyle = '#7A4B2E';
    c.beginPath(); c.arc(0, 0, 2.6, 0, Math.PI * 2); c.fill();
  } else if (toy === 'fish') {
    c.fillStyle = '#F08A4B';
    c.strokeStyle = '#FAFAF7';
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(-8, 0); c.lineTo(-15, -5.5); c.lineTo(-15, 5.5); c.closePath();
    c.stroke(); c.fill();
    c.fillStyle = '#4FA9D8';
    c.beginPath();
    c.ellipse(1, 0, 11, 6.4, 0, 0, Math.PI * 2);
    c.stroke(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.8)';
    c.lineWidth = 1.2;
    for (const sx of [-3, 1, 5]) {
      c.beginPath(); c.moveTo(sx, -3.5); c.quadraticCurveTo(sx + 1.8, 0, sx, 3.5); c.stroke();
    }
    c.fillStyle = '#1D1D1F';
    c.beginPath(); c.arc(7.8, -1.2, 1.2, 0, Math.PI * 2); c.fill();
  } else {
    const col = normHex(accentHex, '#C23A54');
    c.strokeStyle = '#FAFAF7';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(5, 5); c.quadraticCurveTo(11, 9, 15, 5);
    c.stroke();
    c.strokeStyle = col;
    c.lineWidth = 1.6;
    c.stroke();
    c.fillStyle = col;
    c.strokeStyle = '#FAFAF7';
    c.lineWidth = 2.6;
    c.beginPath(); c.arc(0, 0, 8.2, 0, Math.PI * 2); c.stroke(); c.fill();
    c.save();
    c.beginPath(); c.arc(0, 0, 8.0, 0, Math.PI * 2); c.clip();
    c.strokeStyle = 'rgba(255,255,255,0.58)';
    c.lineWidth = 1.2;
    for (const yOff of [-3.5, 0.5, 4.2]) {
      c.beginPath(); c.moveTo(-8, yOff); c.quadraticCurveTo(1, yOff - 4, 8, yOff + 1); c.stroke();
    }
    c.restore();
  }
  c.restore();
}

// Unified styled cat draw wrapper
function drawStyledCat(targetCtx, rawPose, opts, style, extra) {
  const ex = extra || {};
  if (!style) {
    return CatRig.draw(targetCtx, rawPose, opts);
  }
  if (Kit && Kit.handles(style)) {
    prepareRigForStyle(null); // the kit sets its own proportions
    return drawCritter(targetCtx, rawPose, opts, style, ex);
  }
  const pose = adjustPoseForStyle(rawPose, style);
  const edgeW = style.outlineWidth == null ? 1 : clamp(Number(style.outlineWidth), 0, 2.2);

  // Set DIM first so CatRig.solve(pose) uses the exact scaled skull/tail dimensions!
  prepareRigForStyle(style, null, pose);
  const skPreview = CatRig.solve(pose);
  const coatKey = prepareRigForStyle(style, skPreview, pose);

  if (!targetCtx.save) {
    return CatRig.draw(targetCtx, pose, Object.assign({}, opts, {
      coat: coatKey,
      outline: edgeW > 0.03 && opts.outline !== false,
    }));
  }

  const customWord = style.word ? String(style.word).trim() : '';
  const hasCustomBubble = customWord && customWord !== 'MEOW!' && customWord !== 'MEOW' && ((pose.fx && pose.fx.meow) || 0) > 0.01;
  const savedMeow = hasCustomBubble ? pose.fx.meow : 0;
  const savedLoud = hasCustomBubble ? (pose.fx.loud == null ? 1 : pose.fx.loud) : 1;
  if (hasCustomBubble) pose.fx.meow = 0;

  const pat = style.pattern || 'solid';
  const fur = normHex(style.fur, '#050505');
  const inner = normHex(style.inner, fur);
  const hasCustomInner = inner.toLowerCase() !== fur.toLowerCase();
  const has3DAccessory = Boolean(style.accessory && style.accessory !== 'none');
  // Use true 3D Z-buffered surface shader for non-tabby patterns or custom inner ears
  const needDepthCoat = (pat === 'points' || pat === 'tuxedo' || pat === 'patches' || pat === 'spots') || (pat === 'solid' && hasCustomInner);
  coatSheet(opts && opts.scale);
  const paintedCoat = (needDepthCoat || has3DAccessory) ? buildCat3DSurface(skPreview, pose, style, needDepthCoat) : false;

  // Behind-cat pass of 3D accessories (e.g. flopped Santa hat tail, back of cape, far bow wing)
  if (has3DAccessory) {
    targetCtx.save();
    targetCtx.translate(opts.x || 0, opts.y || 0);
    targetCtx.scale(opts.scale || 1, opts.scale || 1);
    draw3DAccessory(targetCtx, skPreview, pose, style, ex.speedMag || 0, 'behind');
    targetCtx.restore();
  }

  const furHexLower = (CatRig.COATS[coatKey] || CatRig.COATS.black).fur.toLowerCase();
  const origFill = targetCtx.fill;
  let hookedOnce = false;
  if (paintedCoat) {
    targetCtx.fill = function (...args) {
      origFill.apply(this, args);
      if (!hookedOnce && typeof this.fillStyle === 'string' && this.fillStyle.toLowerCase() === furHexLower) {
        hookedOnce = true;
        this.save();
        this.clip();
        blitCoatSurface(this);
        this.restore();
      }
    };
  }

  let sk;
  try {
    sk = CatRig.draw(targetCtx, pose, Object.assign({}, opts, {
      coat: coatKey,
      outline: edgeW > 0.03 && opts.outline !== false,
    }));
  } finally {
    if (paintedCoat) targetCtx.fill = origFill;
  }

  if (sk) {
    targetCtx.save();
    targetCtx.translate(opts.x || 0, opts.y || 0);
    targetCtx.scale(opts.scale || 1, opts.scale || 1);
    // For tabby with custom inner ears, draw depth-culled inner ears cleanly on top without breaking tabby stripe clip
    if (pat === 'tabby' && hasCustomInner && headForwardFacing(sk) > 0.16) {
      const earS = clamp(Number(style.ears) || 1, 0.5, 1.55);
      targetCtx.fillStyle = inner;
      for (const [side, ear] of [[1, sk.earL], [-1, sk.earR]]) {
        const tip = CatRig.project(lerp3(ear.base, ear.tip, 0.78));
        const bIn = CatRig.project(skullPt(sk, side * 10.5, 15, 3.8));
        const bOut = CatRig.project(skullPt(sk, side * (17.2 + 2.0 * (earS - 1)), 12.2, 2.8));
        targetCtx.beginPath();
        targetCtx.moveTo(tip.x, tip.y);
        targetCtx.lineTo(bIn.x, bIn.y);
        targetCtx.lineTo(bOut.x, bOut.y);
        targetCtx.closePath();
        targetCtx.fill();
      }
    }
    drawForegroundDetails(targetCtx, sk, pose, style, ex.speedMag || 0);
    if (ex.toy && ex.toySpot) {
      drawToyGraphic(targetCtx, pose, ex.toy, ex.toySpot, style.accent || '#C23A54', ex.toyAlpha == null ? 1 : ex.toyAlpha);
    }
    if (hasCustomBubble) {
      drawCustomSpeechBubble(targetCtx, sk, savedMeow, savedLoud, customWord);
    }
    targetCtx.restore();
  }
  return sk || skPreview;
}

/* Round and round makes dizzy. The original recogniser only knows straight back-and-forth strokes, so circles are
 * counted here: how far the direction of travel has turned, one way, over the last seconds. */
const Whirl = {
  turns: 3.1, within: 4400, pause: 260, step: 12, oneWay: 0.8, radius: [12, 700], rest: 1200,
  marks: [], hand: null, at: null, dir: null, until: 0,
  clear() { this.marks = []; this.hand = this.at = this.dir = null; },
  add(x, y, t) {
    if (this.hand && t - this.hand.t > this.pause) this.clear();
    if (!this.at) { this.hand = { x, y, t }; this.at = { x, y }; return false; }
    // the tremor of a hand would drown the slow turn of a wide circle
    const h = this.hand, l = this.at, ease = 1 - Math.exp((h.t - t) / 40);
    x = h.x += (x - h.x) * ease; y = h.y += (y - h.y) * ease; h.t = t;
    const far = Math.hypot(x - l.x, y - l.y);
    if (far < this.step) return false;
    const dir = Math.atan2(y - l.y, x - l.x), turn = this.dir === null ? 0 : CatPose.wrap(dir - this.dir);
    this.at = { x, y }; this.dir = dir;
    this.marks.push({ t, far, turn });
    while (t - this.marks[0].t > this.within) this.marks.shift();
    // only the latest stretch that keeps turning the same way counts, so an earlier wander does not dilute it
    let net = 0, all = 0, path = 0, sharp = 0;
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const m = this.marks[i];
      net += m.turn; all += Math.abs(m.turn); path += m.far; sharp = Math.max(sharp, Math.abs(m.turn));
      const n = Math.abs(net);
      if (n >= this.turns * 2 * Math.PI) {
        const r = path / n;
        return t >= this.until && n >= this.oneWay * all && r >= this.radius[0] && r <= this.radius[1]
          && (sharp < 1.1 || r < 50); // corners in a wide path are errands from place to place, not a circle
      }
    }
    return false;
  },
};

// Up to NEAR the gap is only drawn: the animal lunges at the pointer to strike it, and is carried by it. A wider gap is
// a rod between the pointer and the spot the animal follows: it walks at that distance and strikes where it stands.
const NEAR = 30;
let rodX = 0.87, rodY = -0.5, room = 0; // room: how much further than 240 the canvas reaches each way

// At rest every animal turns its face to the viewer, mostly to the left. At a distance that is often away from the pointer,
// so there it turns round the spot it stands at until it faces the pointer's side, and head and eyes do the rest.
const Regard = {
  still: 0, w: 0, side: -1, yaw: null,
  turn(c, moved, dt) { // how far to turn, and how far the head has to go beyond that
    this.still = moved ? 0 : this.still + dt;
    const to = Math.atan2(-rodX, -rodY / Math.sin(CatRig.ELEVATION)), s = Math.sin(to), whirls = c.state === 'spinFall' || c.state === 'purr360' || c.state === 'roll';
    if (Math.abs(s) > 0.12) this.side = Math.sign(s);
    const want = this.side * Math.max(0.5, Math.min(1.35, this.side * to > 0 ? Math.abs(to) : 0)); // further round there is no face to see
    this.yaw = this.yaw === null ? want : this.yaw + (want - this.yaw) * (1 - Math.exp(-dt / 0.1));
    this.w = Math.max(0, Math.min(1, this.w + dt / (this.still > 0.12 && !whirls ? 0.35 : -0.25)));
    const k = smooth01(this.w);
    return { by: CatPose.wrap(this.yaw - poseYaw(c.pose)) * k, side: this.side * k, look: Math.max(-0.65, Math.min(0.65, CatPose.wrap(to - this.yaw))) * k, up: Math.max(-0.6, Math.min(0.6, rodY)) * k };
  },
};

function setRoom(more) {
  if (more === room) return;
  room = more;
  const side = 480 + 2 * room;
  canvas.style.width = canvas.style.height = side + 'px';
  canvas.width = canvas.height = side * 2; ctx.scale(2, 2);
}

/* What roam.js adds when the animal goes its own way; at rest none of it changes anything.
 * x, y: from the hotspot to where the animal is drawn. toy, awake, nap: what it is up to. pose: has the last word on the pose.
 * puff: how far a cat's fur stands on end. clip: the way into its house, all that is seen of it in there. over: effects that show outside as well. mark: [sign, how strongly] over its head */
const lens = { on: false, x: 0, y: 0, toy: 'none', awake: false, nap: false, pose: null, puff: 0, clip: null, over: null, mark: null, fly: null, held: null, rustle: null, under: null, prop: null, covers: null, drawn: true, lull: false, brisk: false };
let shown = null; // the last pose drawn and where, from the middle of the canvas

// A fresh animal at x, y. heading null: the way it always starts
function putDown(x, y, scale, heading, distance) {
  const below = cat && cat.below && (cat.species || null) === critterOf(activeStyle) ? cat.below : 0; // a ship that went down comes up at the new place
  cat = makeCompanion(x, y, scale, heading); if (below && cat.surface) cat.surface(below);
  catFrame = null; last = performance.now() - 16; dragging = false; pull = 0; gap = distance;
  idleTimer = 0; lastKeepAwakeAt = -10;
}

// Draws one pose, dx, dy from the middle, and notes where its paws came to be: the trail starts there
// Fur on end, all along the back and round the tail. The white edge goes in behind the cat, the hair on top, so that both join up
function bristle(sk, dx, dy, scale) {
  const style = activeStyle || {}, k = lens.puff, fur = normHex(style.fur, '#050505'), tail = style.pattern === 'points' ? normHex(style.fur2, fur) : fur, hairs = [];
  const on = (p) => CatRig.project(p), h = on(sk.head), P = on(sk.pelvis), C = on(sk.chest), M = on(sk.spine), long = Math.hypot(C.x - P.x, C.y - P.y);
  const hair = (x, y, nx, ny, r, out, lean, half, col, depth) => { // behind the head it is not to be seen
    if (depth < h.depth && Math.hypot(x + nx * r - h.x, (y + ny * r - h.y) * 1.15) < 21) return;
    const l = [x + nx * r * 0.8 - ny * half, y + ny * r * 0.8 + nx * half], m = [x + nx * r * 0.8 + ny * half, y + ny * r * 0.8 - nx * half]; hairs.push([col, l, [x + nx * (r + out) + lean[0], y + ny * (r + out) + lean[1]], m]);
  };
  for (let i = 1; i <= 6; i++) {
    const t = i / 6, u = 1 - t, x = u * u * P.x + 2 * u * t * M.x + t * t * C.x, y = u * u * P.y + 2 * u * t * M.y + t * t * C.y, tx = 2 * u * (M.x - P.x) + 2 * t * (C.x - M.x), ty = 2 * u * (M.y - P.y) + 2 * t * (C.y - M.y), s = tx < 0 ? -1 : 1;
    const a = (i - 3) * 0.35; let nx = ty * s + Math.sin(a) * 9, ny = -Math.abs(tx) - Math.cos(a) * 9; const l = Math.hypot(nx, ny); nx /= l; ny /= l; // seen from the end they fan out
    hair(x, y, nx, ny, 15.4, (i % 2 ? 7 : 10) * k, [(P.x - C.x) / (long || 1) * 4 * k, 0], 3.7, fur, u * P.depth + t * C.depth + 8);
  }
  for (let i = 3; i < sk.tail.length; i++) {
    const a = on(sk.tail[i - 1]), b = on(sk.tail[i]), l = Math.hypot(b.x - a.x, b.y - a.y); if (l < 1) continue; const dx2 = (b.x - a.x) / l, dy2 = (b.y - a.y) / l, f = i / (sk.tail.length - 1), r = mix(CatRig.DIM.tailR0, CatRig.DIM.tailR1, Math.pow(f, 0.9));
    for (const s of [-1, 1]) hair(b.x, b.y, -dy2 * s, dx2 * s, r, 4.6 * k, [dx2 * 3 * k, dy2 * 3 * k], 2.4, tail, b.depth);
  }
  ctx.save(); ctx.translate(240 + room + dx, 240 + room + dy); ctx.scale(scale, scale); ctx.lineJoin = 'round';
  const path = (q) => { ctx.beginPath(); ctx.moveTo(...q[1]); ctx.lineTo(...q[2]); ctx.lineTo(...q[3]); ctx.closePath(); };
  ctx.globalCompositeOperation = 'destination-over'; ctx.strokeStyle = ctx.fillStyle = normHex(style.outline, '#F6F6F3'); ctx.lineWidth = 2 * CatRig.DIM.outline; for (const q of hairs) { path(q); ctx.stroke(); }
  ctx.globalCompositeOperation = 'source-over'; for (const q of hairs) { ctx.fillStyle = q[0]; path(q); ctx.fill(); }
  ctx.restore();
}

// A butterfly. f: { x, y in cat units from the animal's spot on the floor, flap 0 .. 1 shut .. open, turn, alpha, hue }
function butterfly(c, f) {
  const [wing, edge, dot] = [['#7CC4EE', '#2F6E9E', '#EAF7FF'], ['#F8C64B', '#A8721B', '#FFF3CF'], ['#F29AB8', '#A94468', '#FFE6EE']][f.hue || 0], open = 0.16 + 0.84 * f.flap;
  const upper = (s) => { c.beginPath(); c.moveTo(0, -1); c.bezierCurveTo(s * 5 * open, -13, s * 15 * open, -12, s * 13.5 * open, -4); c.bezierCurveTo(s * 12.5 * open, 1, s * 4 * open, 1.5, 0, 0.5); c.closePath(); }, lower = (s) => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(s * 5 * open, 0.5, s * 10.5 * open, 2.5, s * 8.6 * open, 7.4); c.bezierCurveTo(s * 7 * open, 11, s * 1.6 * open, 8, 0, 2); c.closePath(); };
  c.save(); c.globalAlpha *= f.alpha; c.translate(f.x, f.y); c.rotate(f.turn || 0); c.lineJoin = c.lineCap = 'round';
  for (const pass of [0, 1]) for (const s of [-1, 1]) for (const w of [lower, upper]) { w(s); if (!pass) { c.strokeStyle = '#FAFAF7'; c.lineWidth = 4.6; c.stroke(); } else { c.fillStyle = wing; c.fill(); c.strokeStyle = edge; c.lineWidth = 1.2; c.stroke(); } }
  c.fillStyle = dot; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 8.6 * open, -6.4, 2.5 * open, 2.4, 0, 0, Math.PI * 2); c.ellipse(s * 5.4 * open, 5, 1.6 * open, 1.6, 0, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = '#4A3528'; c.beginPath(); c.ellipse(0, 0.6, 1.3, 5, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#4A3528'; c.lineWidth = 0.8; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, -4); c.quadraticCurveTo(s * 1.2, -8, s * 3.4, -9.4); c.stroke(); }
  c.restore();
}

// a ball, a bone or a disc between its teeth: before it, or behind it when it looks away. From a picture of its own, or its layers would be put behind one by one
const bite = { key: '', art: null };
function inItsMouth(sk, pose, dx, dy, scale) {
  const { kind, tint } = lens.held, T = CatHome.TOYS[kind], key = kind + tint + scale, at = CatRig.project(sk.mouthAt || sk.head), a = poseYaw(pose) + (pose.head.yaw || 0), s = Math.sin(a), c = Math.cos(a), cat = !sk.mouthAt, pitch = cat ? pose.head.pitch || 0 : 0, out = cat ? 16 * Math.cos(pitch) : kind === 'disc' ? 10 : kind === 'ball' ? 4 : 1; // the cat's rig knows no mouth: a hand's breadth before the middle of its head, and below it
  if (bite.key !== key) { bite.key = key; bite.art = document.createElement('canvas'); bite.art.width = bite.art.height = Math.ceil(T.side * scale * 2); const b = bite.art.getContext('2d'); b.scale(2 * scale, 2 * scale); b.translate(T.side / 2, T.side / 2); T.draw(b, normHex(tint, '#C23A54')); }
  ctx.save(); if (c < -0.3) ctx.globalCompositeOperation = 'destination-over'; ctx.translate(240 + room + dx + (at.x + s * out) * scale, 240 + room + dy + (at.y + c * out * 0.37 + (cat ? 7 + 15 * Math.sin(pitch) : 0.5)) * scale); ctx.scale(scale, scale);
  if (kind === 'bone') { ctx.rotate(-0.5 * s * c - (pose.head.roll || 0)); ctx.scale(0.62 + 0.38 * Math.abs(c), 1); } else if (kind === 'disc') ctx.rotate(0.22 * s - (pose.head.roll || 0));
  ctx.drawImage(bite.art, -T.side / 2, -T.side / 2, T.side, T.side); ctx.restore();
}

// Drawing is what costs, not deciding. On its own an animal lives on in every frame, but while it sits and breathes the last
// picture will do: until something has moved by STIR on the canvas,
// or the picture is too old for what else goes on in it. And thirty pictures a second are enough for all but the quick movements.
const COMMON = new Set(['root', 'pelvis', 'chest', 'spine', 'head', 'eyes', 'mouth', 'earL', 'earR', 'legFL', 'legFR', 'legBL', 'legBR', 'tail', 'fx', 'shadow', 'world']);
const STIR = 0.8, still = { marks: null, at: 0, style: null, scale: 0, canvas: 0 };
function sameAsShown(sk, pose, dx, dy, scale, covers) {
  const now = performance.now(), marks = [], put = (p) => { const q = CatRig.project(p); marks.push(dx + q.x * scale, dy + q.y * scale); };
  for (const n of ['pelvis', 'chest', 'head', 'nose']) if (sk[n]) put(sk[n]);
  for (const n of ['legFL', 'legFR', 'legBL', 'legBR']) if (sk[n]) put(sk[n].foot);
  if (Array.isArray(sk.tail) && sk.tail.length) { put(sk.tail[sk.tail.length >> 1]); put(sk.tail[sk.tail.length - 1]); }
  const e = pose.eyes || {}, h = pose.head || {}, m = pose.mouth; // what a face does, about as far as it shows
  marks.push((e.open ?? 1) * 6 * scale, (e.lookX || 0) * 3 * scale, (e.lookY || 0) * 3 * scale, (h.yaw || 0) * 14 * scale, (h.pitch || 0) * 14 * scale, (h.roll || 0) * 14 * scale, (typeof m === 'number' ? m : m && m.open || 0) * 6 * scale, (m && m.lick || 0) * 6 * scale, ((pose.root && pose.root.yaw) || 0) * 24 * scale);
  for (const n of ['earL', 'earR']) if (pose[n]) marks.push((pose[n].pitch || 0) * 12 * scale, (pose[n].splay || 0) * 12 * scale);
  // wings, coils, claws, wheels and whatever else only one kind has: nobody knows here how far an angle shows, so little is enough. Lists hold places
  const common = marks.length, own = (o, k) => { for (const n in o) { const v = o[n]; if (typeof v === 'number') marks.push(v * k * scale); else if (v && typeof v === 'object') own(v, Array.isArray(v) || ArrayBuffer.isView(v) ? 1 : k); } };
  for (const k in pose) if (!COMMON.has(k)) own({ v: pose[k] }, 20);
  for (const q of covers) marks.push(q[1], q[2], ...q.slice(3).map((v) => v * 20));
  const busy = lens.under || lens.clip || lens.held || lens.prop || lens.over || lens.mark || lens.fly || lens.rustle || lens.puff > 0.02 || pose.fx && Object.entries(pose.fx).some(([k, v]) => k !== 'zzz' && k !== 'phase' && typeof v === 'number' && v > 0.02);
  const dozing = !busy && pose.fx && pose.fx.zzz > 0.02, lull = lens.on ? lens.lull : true; // the letters over a sleeper drift slowly; and who stays where it is can do with fewer pictures
  const was = still.marks, same = was && was.length === marks.length && still.style === activeStyle && still.scale === scale && still.canvas === canvas.width && still.busy === !!busy && now - still.at < (busy ? 45 : dozing ? 90 : 160) && marks.every((v, i) => now - still.at < (lens.on && lens.brisk ? 0 : lull ? 58 : 25) ? i >= common || Math.abs(v - was[i]) < 3 * STIR : Math.abs(v - was[i]) < STIR);
  if (!same) Object.assign(still, { marks, at: now, style: activeStyle, scale, canvas: canvas.width, busy: !!busy });
  return same;
}

function render(pose, dx, dy, scale, orange, extra, species, middle, side, covers) {
  ctx.clearRect(0, 0, side, side);
  let sk = null;
  const beside = (f) => { ctx.save(); ctx.translate(middle + dx, middle + dy); ctx.scale(scale, scale); f(ctx); ctx.restore(); }; // part of a thing it uses, behind it and before it
  if (lens.under) beside(lens.under);
  if (lens.clip) { ctx.save(); lens.clip(ctx); ctx.clip(); }
  if (!activeStyle) {
    prepareRigForStyle(null);
    sk = CatRig.draw(ctx, pose, { x: middle + dx, y: middle + dy, scale, coat: orange ? 'orange' : 'black' });
  } else {
    sk = drawStyledCat(ctx, pose, { x: middle + dx, y: middle + dy, scale, view: [12, 12, side - 12, side - 12] }, activeStyle, extra);
  }
  if (lens.puff > 0.02 && !species && sk) bristle(sk, dx, dy, scale);
  if (lens.clip) ctx.restore();
  sk = sk || solveStyled(pose, activeStyle);
  if (lens.held && sk) inItsMouth(sk, pose, dx, dy, scale);
  if (lens.prop) beside(lens.prop);
  if (lens.over || lens.mark || lens.fly || lens.rustle) {
    ctx.save(); ctx.translate(middle + dx, middle + dy); ctx.scale(scale, scale);
    if (lens.over) CatRig.drawFx(ctx, { root: { y: 0 }, fx: lens.over }, { layer: 'front' }, sk);
    if (lens.mark) drawCustomSpeechBubble(ctx, sk, lens.mark[1], 0.8, lens.mark[0]);
    if (lens.fly) butterfly(ctx, lens.fly);
    if (lens.rustle) CatHome.rustle(ctx, lens.rustle);
    ctx.restore();
  }
  if (covers.length) { ctx.save(); ctx.translate(middle, middle); CatHome.hide(ctx, covers, scale); ctx.restore(); }
  return sk;
}

function show(pose, dx, dy, scale, orange, extra, trailing = 1) {
  const species = critterOf(activeStyle), middle = 240 + room, side = 2 * middle;
  const covers = lens.on && lens.covers ? lens.covers() : []; // what stands in front of it, from the middle of the canvas
  let sk = null;
  lens.drawn = true;
  if (extra.toy || !lens.on && extra.speedMag > 1) still.marks = null; // on its way with the pointer every picture counts
  else { sk = solveStyled(pose, activeStyle); if (sameAsShown(sk, pose, dx, dy, scale, covers)) lens.drawn = false; }
  if (lens.drawn) sk = render(pose, dx, dy, scale, orange, extra, species, middle, side, covers);
  // Record exact rendered CAT hind-paws & front-paws offsets (relative to the middle of the canvas) so trails attach to the CAT!
  const bl = CatRig.project(sk.legBL.foot), br = CatRig.project(sk.legBR.foot);
  const fl = CatRig.project(sk.legFL.foot), fr = CatRig.project(sk.legFR.foot);
  const back = species === 'crab' ? (trailing > 0 ? (bl.x < br.x ? bl : br) : (bl.x < br.x ? br : bl)) : { x: (bl.x + br.x) * 0.5, y: (bl.y + br.y) * 0.5 };
  globalThis._catTrailX = dx + back.x * scale;
  globalThis._catTrailY = dy + back.y * scale;
  globalThis._catPawX = dx + ((fl.x + fr.x) * 0.5) * scale;
  globalThis._catPawY = dy + ((fl.y + fr.y) * 0.5) * scale;
  shown = { pose, dx, dy, sk };
  return sk;
}

function paint(pointerX, pointerY, hit, reset, orange, scale, distance, drag, scrollX, scrollY, action, edge) {
  const far = distance > NEAR, rod = far ? distance : 0;
  setRoom(Math.max(0, Math.ceil(rod - 60)));
  if (far) { distance = 0; drag = false; }
  if (Number.isFinite(paint.pointerX) && !reset) { // the near end moves with the pointer, the far end is towed behind it
    const ox = rodX * paint.rod + paint.pointerX - pointerX, oy = rodY * paint.rod + paint.pointerY - pointerY, l = Math.hypot(ox, oy);
    if (far && l > 1) { rodX = ox / l; rodY = oy / l; }
  }
  paint.pointerX = pointerX; paint.pointerY = pointerY; paint.rod = rod;
  const x = pointerX + rodX * rod, y = pointerY + rodY * rod;
  const now = performance.now();
  const jump = Math.hypot(x - px, y - py) > 145;
  const species = critterOf(activeStyle);
  if (reset) cat = null;
  if (!cat || (jump && !dragging) || (cat.species || null) !== species) putDown(x, y, scale, null, distance);
  cat.setScale(scale);
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  if (drag && !dragging) {
    if (!pull) facing = catFrame ? poseYaw(catFrame.pose) : -Math.PI / 4;
    if (!cat.grab({ height: 2, dy: 0 })) {
      cat = makeCompanion(x, y, scale, facing);
      cat.grab({ height: 2, dy: 0 });
    }
  }
  if (!drag && dragging) cat.drop();
  dragging = drag;

  const moved = x !== px || y !== py;
  const moveDist = Number.isFinite(px) ? Math.hypot(x - px, y - py) : 0;
  if (moved) {
    cat.pointerMove(x, y, now);
    if (drag || reset || (catFrame && catFrame.state === 'spinFall')) {
      Whirl.clear(); Whirl.until = drag || reset ? 0 : now + Whirl.rest;
    } else if (!lens.on && Whirl.add(pointerX, pointerY, now)) { cat.trigger('spinFall'); Whirl.clear(); }
    if (moveDist > 2) {
      if (idleTimer >= PLAY_START_SEC) {
        chosenRandomToy = REAL_TOYS[Math.floor(Math.random() * REAL_TOYS.length)];
      }
      idleTimer = 0;
      lastKeepAwakeAt = -10;
    }
  } else if (!drag && !hit && !scrollX && !scrollY && !action) {
    idleTimer += dt;
  }
  px = x; py = y;

  if (!drag) {
    if (hit) { cat.press(['', 'left', 'right', 'both'][hit], x, y, now); idleTimer = 0; lastKeepAwakeAt = -10; }
    if (scrollX || scrollY) { cat.scroll(scrollX, scrollY, now); idleTimer = 0; lastKeepAwakeAt = -10; }
    if (action) { cat.trigger(action); if (action !== 'meow') { idleTimer = 0; lastKeepAwakeAt = -10; } }
  }

  const cfgToy = activeStyle && !isVehicle(species) ? (lens.on ? lens.toy : activeConfig.idleToy || 'none') : 'none'; // engines do not play
  const naps = lens.on ? lens.nap : activeConfig.allowNaps !== false;
  const prevState = catFrame ? catFrame.state : 'idle';
  const busyReaction = prevState.startsWith('paw') || prevState === 'roll' || prevState === 'spinFall' || prevState === 'purr360' || prevState === 'loading' || prevState === 'meow';

  // it needs a while to lie down, each kind its own
  const settles = species ? CompanionMind.clips(species).lieDown.duration + 0.1 : CAT_SETTLES_SEC;
  const playEnd = lens.on || !naps ? PLAY_END_SEC : ASLEEP_PLAYED_SEC - settles;
  const plays = cfgToy !== 'none';

  if (species) {
    if (!lens.on && naps && !drag && species !== 'titanic' && idleTimer > (plays ? playEnd : ASLEEP_SEC - settles) // the ship has a story of its own
      && !busyReaction && !['lieDown', 'sleep', 'wake', 'walk', 'run', 'stretch'].includes(prevState)) cat.trigger('lieDown');
    cat.setNaps(naps);
    cat.setAwake((lens.on && lens.awake) || (plays && idleTimer > 0.7 && idleTimer <= playEnd));
    if (cat.setStay) cat.setStay(lens.on); // engines never turn on the spot anyway
  } else if (activeStyle && !drag && !busyReaction && !lens.on) { // roam.js has a gentler way to keep a cat on its feet
    if (idleTimer > 0.7 && plays && idleTimer <= playEnd) {
      if (idleTimer - lastKeepAwakeAt >= 0.9 || prevState === 'sit' || prevState === 'lieDown' || prevState === 'sleep') {
        cat.trigger('idle');
        lastKeepAwakeAt = idleTimer;
      }
    } else if (!naps && idleTimer > 1.4) {
      if (idleTimer - lastKeepAwakeAt >= 1.2 || prevState === 'lieDown' || prevState === 'sleep') {
        cat.trigger('idle');
        lastKeepAwakeAt = idleTimer;
      }
    }
  }

  const c = catFrame = cat.update(dt, now);
  pull = motion.matches ? +drag : Math.max(0, Math.min(1, pull + dt * (drag ? 12 : -6)));
  const w = pull * pull * (3 - 2 * pull);
  const interaction = !far && (hit || c.state.startsWith('paw'));
  gap += ((interaction ? 0 : distance) - gap) * (1 - Math.exp(-dt / 0.065));
  const length = Math.hypot(c.x - x, c.y - y);
  let dx = c.x - x + gap * (length > 2 ? (c.x - x) / length : 1);
  let dy = c.y - y + gap * (length > 2 ? (c.y - y) / length : 0);
  let pose = c.pose;

  if (far && !isVehicle(species)) { // a car does not turn on the spot
    const r = Regard.turn(c, moved, dt), asleep = c.state === 'sleep' || c.state === 'lieDown';
    pose = clonePose(pose);
    if (pose.crab) { // always its face to the viewer: only the eyes go
      if (pose.crab.eyes) pose.crab.eyes = { ...pose.crab.eyes, lookX: (pose.crab.eyes.lookX || 0) * (1 - Math.abs(r.side)) + r.side };
    } else if (!pose.serp) {
      const e = Math.sin(CatRig.ELEVATION), co = Math.cos(r.by), si = Math.sin(r.by), z = dy / e;
      dy = (z * co - dx * si) * e; dx = dx * co + z * si;
      pose.root.yaw += r.by;
      if (!asleep && pose.head) pose.head.yaw = (pose.head.yaw || 0) + r.look;
      if (!asleep && pose.eyes) {
        pose.eyes.lookX = Math.max(-1, Math.min(1, (pose.eyes.lookX || 0) + r.look * 1.4));
        pose.eyes.lookY = Math.max(-1, Math.min(1, (pose.eyes.lookY || 0) + r.up));
      }
    }
  } else { Regard.w = 0; Regard.yaw = null; }

  if (w > 0 && species) { // carried in the mouth; the crab hangs on by a claw, an ape by a hand
    pose = clonePose(pose); if (c.pose.crab) pose.crab = c.pose.crab;
    if (species !== 'crab' && !pose.serp) {
      const yaw = pose.root.yaw, target = edge && edge * Math.sin(yaw) < 0.35 ? edge * 0.88 : yaw;
      facing += Math.max(-dt * 15, Math.min(dt * 15, CatPose.wrap(target - facing)));
      pose.root.yaw = yaw + CatPose.wrap(facing - yaw) * w;
    }
    const sk = Kit.solve(pose, activeStyle), l = CatRig.project(sk.legFL.foot), rr = CatRig.project(sk.legFR.foot);
    const hold = species === 'crab' ? (l.y < rr.y ? l : rr) : CatRig.project(sk.holdAt || sk.mouthAt);
    dx = dx * (1 - w) - hold.x * scale * w;
    dy = dy * (1 - w) - hold.y * scale * w;
  } else if (w > 0) {
    const reach = CatClips.stretchAt(0, 2);
    const yaw = pose.root.yaw;
    const target = edge && edge * Math.sin(yaw) < 0.35 ? edge * 0.88 : yaw;
    const turn = CatPose.wrap(target - facing);
    facing += Math.max(-dt * 17, Math.min(dt * 17, turn));
    pose = { ...pose, root: { ...pose.root, yaw: yaw + CatPose.wrap(facing - yaw) * w } };
    for (const key of ['legFL', 'legFR']) {
      const leg = { ...pose[key] };
      for (const axis of ['x', 'y', 'z', 'curl']) leg[axis] += (reach[key][axis] - leg[axis]) * w;
      pose[key] = leg;
    }
    const anchor = paws(pose);
    dx = dx * (1 - w) - anchor.x * scale * w;
    dy = dy * (1 - w) - anchor.y * scale * w;
  }

  dx += x - pointerX; dy += y - pointerY; // from here on relative to the pointer itself

  let activeToy = null, toySpot = null, toyAlpha = 0;
  if (activeStyle && cfgToy !== 'none' && !drag && !busyReaction && idleTimer >= PLAY_START_SEC && idleTimer <= playEnd + 0.5) {
    toyClock += dt;
    const fadeIn = smooth01((idleTimer - PLAY_START_SEC) / 0.4);
    const fadeOut = smooth01((playEnd + 0.5 - idleTimer) / 0.5);
    const weight = Math.min(fadeIn, fadeOut);
    if (weight > 0.01) {
      activeToy = cfgToy === 'any' ? chosenRandomToy : cfgToy;
      const played = species ? Mind.play(species, poseYaw(pose), activeToy, toyClock) : buildAwakePlayPoseAndSpot(pose.root.yaw, activeToy, toyClock);
      pose = weight >= 0.99 ? played.pose : (species ? Mind.blend : CatPose.lerp)(pose, played.pose, weight);
      pose.fx = Object.assign({}, pose.fx, { zzz: 0 });
      toySpot = played.spot;
      toyAlpha = weight;
    }
  }

  if (Math.abs(c.x - (paint.lastX ?? c.x)) > 0.4) crabTrack = c.x > paint.lastX ? 1 : -1;
  paint.lastX = c.x;
  if (lens.pose) pose = lens.pose(pose);
  show(pose, dx + lens.x, dy + lens.y, scale, orange, { speedMag: moveDist / dt, toy: activeToy, toySpot, toyAlpha }, crabTrack);

  return drag ? 'stretch' : (activeToy && toyAlpha > 0.25 ? 'play' : c.state);
}

function preview(orange, scale, distance, hideCursor = false) {
  const width = innerWidth, height = innerHeight;
  canvas.style.width = width + 'px'; canvas.style.height = height + 'px';
  canvas.width = width * 2; canvas.height = height * 2; ctx.scale(2, 2);
  const pose = turnPose(clipFor(activeStyle, 'idle').pose(0.12), -0.8);
  const x = width / 2 - 30 * scale - distance / 2, y = height / 2 + 38 * scale;
  if (activeStyle) {
    drawStyledCat(ctx, pose, { x: x + distance + 30 * scale, y: y - 10 * scale, scale }, activeStyle);
  } else {
    prepareRigForStyle(null);
    CatRig.draw(ctx, pose, { x: x + distance + 30 * scale, y: y - 10 * scale, scale, coat: orange ? 'orange' : 'black' });
  }
  if (hideCursor) return;
  ctx.translate(x, y); ctx.beginPath();
  for (const [a, b] of [[0, 0], [1, 21], [6, 16], [10, 24], [14, 22], [10, 14], [18, 14]]) ctx.lineTo(a, b);
  ctx.closePath(); ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = 'white'; ctx.stroke(); ctx.fillStyle = '#171717'; ctx.fill();
}

// ---------------------------------------------------------------- Interactive Customize Studio Stage & Cat-Anchored Trail
let stageState = { act: 'idle', t: 0, heading: -0.78, bones: false, toy: 'yarn', lastMs: 0 };
// the same engine draws the trail on the desktop: see trails.js
const stageTrail = globalThis.CatTrails ? globalThis.CatTrails.create() : null;
const trailOptions = (style, size) => ({ power: style.power, color: style.powerColor || '', size,
  width: clamp(Number(style.powerScale) || 1, 0.4, 2), length: clamp(Number(style.powerLength) || 1, 0.35, 2.2), density: clamp(Number(style.powerDensity) || 1, 0.2, 3),
  opacity: clamp(style.powerOpacity == null ? 0.85 : Number(style.powerOpacity), 0.08, 1) });

let pendingStageBurst = false;
function stageConfigure(opts) {
  if (!opts) return 'ok';
  if (opts.style !== undefined) {
    activeStyle = opts.style;
    if (stageTrail && (!activeStyle || !activeStyle.power || activeStyle.power === 'none')) stageTrail.clear();
  }
  if (opts.heading !== undefined) stageState.heading = Number(opts.heading);
  if (opts.bones !== undefined) stageState.bones = Boolean(opts.bones);
  if (opts.toy !== undefined) stageState.toy = opts.toy === 'any' ? 'yarn' : (opts.toy || 'yarn');
  if (opts.act && opts.act !== stageState.act) {
    stageState.act = opts.act;
    stageState.t = 0;
    if (['pawLeft', 'pawRight', 'pawBoth', 'spinFall', 'purr360'].includes(opts.act)) {
      pendingStageBurst = true;
    }
  } else if (opts.restart) {
    stageState.t = 0;
    if (['pawLeft', 'pawRight', 'pawBoth', 'spinFall', 'purr360'].includes(stageState.act)) {
      pendingStageBurst = true;
    }
  }
  return 'ok';
}

const stageHeading = (critter, heading) => heading + (critter === 'crab' ? 0.6 : 0); // the crab is at its best seen from the front

/* How the animal holds itself t seconds into an act. The clip is given for the acts that are one, to know when it ends. */
function actPose(act, t, heading, critter, toy) {
  if (act === 'play' && !isVehicle(critter)) {
    const toyName = !toy || toy === 'none' || toy === 'any' ? 'yarn' : toy;
    const played = critter ? Mind.play(critter, heading, toyName, t) : buildAwakePlayPoseAndSpot(heading, toyName, t);
    return { pose: played.pose, clip: null, toyName, toySpot: played.spot };
  }
  if (act === 'drag' && critter) {
    return { pose: turnPose(clipFor(activeStyle, critter === 'crab' ? 'stretch' : 'haul').at(t), heading), clip: null, toyName: null, toySpot: null };
  }
  if (act === 'drag') {
    const walkP = CatClips.clips.walk.pose((t / 0.72) % 1);
    const reach = CatClips.stretchAt((t / 2.8) % 1, 2);
    const pose = clonePose(walkP);
    pose.pelvis = Object.assign({}, reach.pelvis, { y: walkP.pelvis.y + 3 });
    pose.chest = Object.assign({}, reach.chest);
    pose.head = Object.assign({}, reach.head);
    pose.legFL = Object.assign({}, reach.legFL);
    pose.legFR = Object.assign({}, reach.legFR);
    pose.root.yaw = heading;
    return { pose, clip: null, toyName: null, toySpot: null };
  }
  const clip = clipFor(activeStyle, act), u = t / clip.duration;
  const phase = clip.loop ? (u % 1) : Math.min(1, u);
  // an animal's own clips run on without a seam; cut into laps they would hitch once a lap
  const pose = turnPose(critter && clip.loop && clip.at ? clip.at(t) : clip.pose(phase, heading), heading);
  return { pose, clip, toyName: null, toySpot: null };
}

function stageStep(forcedDt) {
  const width = (typeof innerWidth !== 'undefined' && innerWidth) || 420;
  const height = (typeof innerHeight !== 'undefined' && innerHeight) || 320;
  if (canvas.width !== width * 2 || canvas.height !== height * 2) {
    if (canvas.style) {
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
    }
    canvas.width = width * 2;
    canvas.height = height * 2;
    if (ctx.setTransform) ctx.setTransform(2, 0, 0, 2, 0, 0);
  }
  const now = performance.now();
  const dt = forcedDt ? Number(forcedDt) : (stageState.lastMs ? Math.min(0.05, Math.max(0.001, (now - stageState.lastMs) / 1000)) : 1 / 60);
  stageState.lastMs = now;
  stageState.t += dt;

  const act = stageState.act, critter = critterOf(activeStyle);
  const heading = stageHeading(critter, stageState.heading);
  const { pose, clip, toyName, toySpot } = actPose(act, stageState.t, heading, critter, stageState.toy);
  if (clip && !clip.loop && stageState.t / clip.duration >= 1.15) {
    stageState.act = clip.next || 'idle';
    stageState.t = 0;
  }

  ctx.clearRect(0, 0, width, height);
  const cx = width / 2, cy = height * 0.68;
  const fits = Math.min(1, width / 330, height / 290), stageScale = 1.75 * fits; // smaller on a small stage
  if (ctx.save) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.055)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 8 * fits, 128 * fits, 48 * fits, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Trail ONLY emits when the cat is actually moving (Walk, Run, Drag, Roll) and anchors directly to the cat's hind paws!
  if (stageTrail && activeStyle && activeStyle.power && activeStyle.power !== 'none') {
    const skStage = critter ? Kit.solve(pose, activeStyle) : solveStyled(adjustPoseForStyle(pose, activeStyle), activeStyle);
    const bl = CatRig.project(skStage.legBL.foot), br = CatRig.project(skStage.legBR.foot);
    const fl = CatRig.project(skStage.legFL.foot), fr = CatRig.project(skStage.legFR.foot);
    const rear = critter === 'crab' ? br : { x: (bl.x + br.x) * 0.5, y: (bl.y + br.y) * 0.5 };
    const rearX = cx + rear.x * stageScale;
    const rearY = cy + rear.y * stageScale;
    const pawX = cx + ((act === 'pawRight' ? fr.x : (act === 'pawLeft' ? fl.x : (fl.x + fr.x) * 0.5))) * stageScale;
    const pawY = cy + ((act === 'pawRight' ? fr.y : (act === 'pawLeft' ? fl.y : (fl.y + fr.y) * 0.5))) * stageScale;

    const SE = Math.sin(CatRig.ELEVATION);
    const backX = critter === 'crab' ? -Math.cos(heading) : -Math.sin(heading); // crabs leave their tracks sideways
    const backY = (critter === 'crab' ? Math.sin(heading) : -Math.cos(heading)) * SE;
    const bLen = Math.hypot(backX, backY) || 1;
    const ux = backX / bLen, uy = backY / bLen;
    const isMovingGait = act === 'run' || act === 'walk' || act === 'drag' || act === 'roll';
    const flowSpeed = act === 'run' ? 285 : (act === 'roll' ? 220 : (isMovingGait ? 155 : 0));
    stageTrail.step(rearX, rearY, dt, trailOptions(activeStyle, stageScale), pendingStageBurst ? [pawX, pawY] : null, ux * flowSpeed, uy * flowSpeed);
    pendingStageBurst = false;
    if (ctx.save) stageTrail.paint(ctx);
  }

  drawStyledCat(ctx, pose, {
    x: cx,
    y: cy,
    scale: stageScale,
    debug: stageState.bones,
    view: [10, 10, width - 10, height - 10],
  }, activeStyle, {
    speedMag: act === 'run' ? 420 : (act === 'walk' ? 120 : 0),
    toy: toyName,
    toySpot,
    toyAlpha: 1,
  });
  return stageState.act;
}

let stageLoopId = 0;
function startStageLoop() {
  if (stageLoopId) return 'running';
  const step = () => {
    stageStep();
    stageLoopId = requestAnimationFrame(step);
  };
  stageLoopId = requestAnimationFrame(step);
  return 'started';
}

// ---------------------------------------------------------------- All acts at once, small, in a grid
/* Working out one animal takes some milliseconds, too much for all of them all the time. So every act is a strip of film: its pictures are
   drawn a few at a time, first every eighth, then those between, and from then on they are only shown again. */
const FILM_FPS = 20, FILM_ROW = 10, FILM_BUDGET = 7;
const moves = { acts: [], cols: 6, gap: 6, label: 18, toy: 'yarn', key: '', films: [], todo: [], t: 0, shown: -1, lastMs: 0, id: 0 };

/* acts: their names in the order of the grid; cols, gap and label (the room for the name below each) as the studio lays its buttons out. */
function movesConfigure(opts) {
  // WebKit mixes up the colours when a sheet on the GPU is filled and copied many times for one picture.
  globalThis.sheetKind = { willReadFrequently: true };
  activeStyle = opts.style;
  Object.assign(moves, { acts: opts.acts, cols: opts.cols, gap: opts.gap, label: opts.label, toy: opts.toy });
  return 'ok';
}

function movesLayout() {
  const width = innerWidth, height = innerHeight, rows = Math.ceil(moves.acts.length / moves.cols);
  const w = Math.floor((width - moves.gap * (moves.cols - 1)) / moves.cols), h = Math.floor((height - moves.gap * (rows - 1)) / rows - moves.label);
  if (!(w > 4 && h > 4)) return null;
  const key = JSON.stringify([width, height, activeStyle, moves.acts, moves.toy]);
  if (key !== moves.key) {
    moves.key = key; moves.shown = -1;
    if (canvas.width !== width * 2 || canvas.height !== height * 2) {
      canvas.style.width = width + 'px'; canvas.style.height = height + 'px';
      canvas.width = width * 2; canvas.height = height * 2;
    }
    const critter = critterOf(activeStyle), before = moves.films;
    moves.films = moves.acts.map((act) => {
      const { clip } = actPose(act, 0, 0, critter, moves.toy);
      // what goes round is filmed for whole laps, what ends rests a moment before it starts again; four steps make 2.88 s of dragging
      const seconds = Math.min(5, !clip ? (act === 'play' ? 5 : 2.88) : clip.loop ? clip.duration * Math.max(1, Math.ceil(1.2 / clip.duration)) : clip.duration + 0.9);
      const count = Math.max(1, Math.round(seconds * FILM_FPS)), old = before.find((f) => f.act === act && f.w === w && f.h === h);
      // the last look of it stays until there is a picture of the new one
      return { act, seconds, count, w, h, done: new Uint8Array(count), strip: null, old: old && (old.strip ? { strip: old.strip, done: old.done, count: old.count, w, h } : old.old) };
    });
    moves.todo = [];
    for (const step of [8, 4, 2, 1]) {
      const longest = Math.max(...moves.films.map((f) => f.count));
      for (let n = 0; n < longest; n += step) if (step === 8 || n % (step * 2)) for (const film of moves.films) if (n < film.count) moves.todo.push([film, n]);
    }
  }
  return { colW: (width - moves.gap * (moves.cols - 1)) / moves.cols + moves.gap, rowH: (height + moves.gap) / rows };
}

function filmPicture(film, n) {
  const { w, h } = film, side = Math.min(w, h), critter = critterOf(activeStyle);
  if (!film.strip) {
    film.strip = document.createElement('canvas');
    film.strip.width = w * 2 * Math.min(FILM_ROW, film.count); film.strip.height = h * 2 * Math.ceil(film.count / FILM_ROW);
  }
  const g = film.strip.getContext('2d'), fit = FIT[critter || (activeStyle && activeStyle.species)] || [0.52, 0.77, 1];
  const { pose, toyName, toySpot } = actPose(film.act, n / film.count * film.seconds, stageHeading(critter, -0.78), critter, moves.toy);
  g.save();
  g.setTransform(2, 0, 0, 2, (n % FILM_ROW) * w * 2, Math.floor(n / FILM_ROW) * h * 2);
  g.beginPath(); g.rect(0, 0, w, h); g.clip();
  drawStyledCat(g, pose, { x: (w - side) / 2 + side * fit[0], y: (h - side) / 2 + side * (fit[1] + 0.03), scale: side / 122 * fit[2] * 0.96, view: [0, 0, w, h] },
    activeStyle, { speedMag: 0, toy: toyName, toySpot, toyAlpha: 1 });
  g.restore();
  film.done[n] = 1; film.old = null;
}

/* Returns how many pictures are still to be drawn. */
function movesStep(forcedDt) {
  const now = performance.now();
  moves.t += forcedDt || Math.min(0.1, (now - (moves.lastMs || now)) / 1000);
  moves.lastMs = now;
  const at = moves.acts.length ? movesLayout() : null, tick = Math.floor(moves.t * FILM_FPS);
  if (!at) return 0;
  let k = 0;
  while (k < moves.todo.length && performance.now() - now < FILM_BUDGET) filmPicture(...moves.todo[k++]);
  if (k) moves.todo.splice(0, k);
  if (tick === moves.shown) return moves.todo.length;
  moves.shown = tick;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  moves.films.forEach((film, i) => {
    const from = film.old || film; let n = (tick + i * 7) % from.count; // not all in step
    while (n > 0 && !from.done[n]) n--;
    if (!from.done[n]) return;
    const w = film.w * 2, h = film.h * 2;
    ctx.drawImage(from.strip, (n % FILM_ROW) * w, Math.floor(n / FILM_ROW) * h, w, h, Math.round((i % moves.cols) * at.colW * 2), Math.round(Math.floor(i / moves.cols) * at.rowH * 2), w, h);
  });
  return moves.todo.length;
}

function startMovesLoop() {
  if (moves.id) return 'running';
  const step = () => {
    movesStep();
    moves.id = requestAnimationFrame(step);
  };
  moves.id = requestAnimationFrame(step);
  return 'started';
}

// ---------------------------------------------------------------- High-DPI PNG Thumbnail & Status Bar Head Renderer
let thumbCanvas = null, thumbCtx = null;
// where an animal stands in its picture and how large, measured so that horns, tails and wheels all fit: [x, y, scale]
const FIT = {
  titanic: [0.5, 0.66, 0.72], pickup: [0.5, 0.69, 0.94], vf3: [0.5, 0.71, 1.06], phantom: [0.5, 0.66, 0.78], motorbike: [0.5, 0.69, 1.02], truck: [0.51, 0.7, 0.84], plane: [0.52, 0.65, 0.8], helicopter: [0.5, 0.76, 0.82], boat: [0.5, 0.64, 0.84], submarine: [0.53, 0.78, 0.88], octopus: [0.5, 0.7, 0.86],
  crab: [0.5, 0.68, 0.94], dachshund: [0.42, 0.72, 0.84], corgi: [0.47, 0.75, 0.98], husky: [0.47, 0.77, 0.9], poodle: [0.5, 0.78, 0.94], sphynx: [0.51, 0.78, 0.94],
  capybara: [0.57, 0.71, 1.1], hamster: [0.55, 0.69, 1.12], mouse: [0.41, 0.77, 1.02], buffalo: [0.48, 0.83, 1.05], cow: [0.48, 0.78, 1.08], dairycow: [0.48, 0.75, 1.08], gaur: [0.49, 0.78, 1.08], yak: [0.48, 0.79, 1.08],
  tiger: [0.48, 0.86, 1.05], panther: [0.48, 0.86, 1.05], cheetah: [0.47, 0.86, 0.98], jaguar: [0.5, 0.82, 1.08], leopard: [0.47, 0.86, 0.98], lion: [0.47, 0.86, 1], eurodragon: [0.45, 0.86, 0.94],
  horse: [0.48, 0.83, 1.06], unicorn: [0.51, 0.85, 1.02], goat: [0.55, 0.83, 1.1], sheep: [0.52, 0.75, 1.1], monkey: [0.52, 0.82, 1.1], chimp: [0.54, 0.78, 1.1], gorilla: [0.53, 0.78, 1.1], pig: [0.51, 0.72, 1.1], boar: [0.52, 0.75, 1.1],
  chick: [0.51, 0.73, 1.12], rooster: [0.43, 0.82, 1.08], hen: [0.48, 0.76, 1.1], turkey: [0.4, 0.84, 1.08], peacock: [0.34, 0.88, 1.04], ostrich: [0.48, 0.87, 1.04], snake: [0.55, 0.68, 1.12], asiandragon: [0.5, 0.67, 0.99],
};
function portraitPose(style, critter) {
  if (!critter) return turnPose(CatClips.clips.idle.pose(0.12), -0.76);
  const kind = Kit.kindOf(style), show = critter === 'peacock' || critter === 'turkey', act = kind === 'crab' || kind === 'soft' || kind === 'vehicle' || kind === 'bird' && !show || critter === 'snake' ? 'idle' : show ? 'show' : critter === 'asiandragon' ? 'sit' : 'walk', pose = clipFor(style, act).pose(show ? 0.5 : act === 'walk' || kind === 'crab' ? 0.05 : 0.012);
  if (show) pose.root.yaw = 0;
  return turnPose(pose, kind === 'crab' ? -0.16 : kind === 'soft' ? -0.5 : kind === 'vehicle' ? -0.86 : -0.76);
}
function renderThumbnail(style, sidePx) {
  const px = Math.max(48, Math.min(256, Number(sidePx) || 136));
  if (!thumbCanvas && typeof document.createElement === 'function') {
    thumbCanvas = document.createElement('canvas');
    thumbCtx = thumbCanvas.getContext('2d');
  }
  if (!thumbCanvas || !thumbCtx) return '';
  thumbCanvas.width = px * 2;
  thumbCanvas.height = px * 2;
  thumbCtx.setTransform(2, 0, 0, 2, 0, 0);
  thumbCtx.clearRect(0, 0, px, px);

  const critter = critterOf(style), pose = portraitPose(style, critter), fit = FIT[critter || (style && style.species)] || [0.52, 0.77, 1];
  const sc = px / 122 * fit[2];
  drawStyledCat(thumbCtx, pose, {
    x: px * fit[0],
    y: px * fit[1],
    scale: sc,
  }, style);
  return thumbCanvas.toDataURL('image/png');
}

// one effect as the paws leave it, for the effect picker
function renderPower(style, sidePx, power) {
  const px = Math.max(44, Math.min(176, Number(sidePx) || 88));
  if (!globalThis.CatTrails || typeof document.createElement !== 'function') return '';
  if (!thumbCanvas) { thumbCanvas = document.createElement('canvas'); thumbCtx = thumbCanvas.getContext('2d'); }
  thumbCanvas.width = px * 2; thumbCanvas.height = px * 2;
  thumbCtx.setTransform(2, 0, 0, 2, 0, 0); thumbCtx.clearRect(0, 0, px, px);
  const trail = globalThis.CatTrails.create(), o = Object.assign(trailOptions(style, 1), { power, width: 1, length: 1.6, opacity: 1, density: 1 });
  for (let i = 0; i <= 26; i++) trail.step(-31 + i * 2.4, 0, 1 / 60, o);
  const [x0, y0, x1, y1] = trail.box, k = px / Math.max(60, x1 - x0 + 5, y1 - y0 + 5);
  thumbCtx.save(); thumbCtx.translate(px / 2, px / 2); thumbCtx.scale(k, k); thumbCtx.translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
  trail.paint(thumbCtx); thumbCtx.restore();
  return thumbCanvas.toDataURL('image/png');
}

// the ball or the treat of one kind of animal, for the toy picker
function renderToy(style, sidePx, toy) {
  const px = Math.max(44, Math.min(176, Number(sidePx) || 88));
  if (!thumbCanvas && typeof document.createElement === 'function') { thumbCanvas = document.createElement('canvas'); thumbCtx = thumbCanvas.getContext('2d'); }
  if (!thumbCanvas || !thumbCtx) return '';
  thumbCanvas.width = px * 2; thumbCanvas.height = px * 2;
  thumbCtx.setTransform(2, 0, 0, 2, 0, 0); thumbCtx.clearRect(0, 0, px, px);
  const k = px / 34; thumbCtx.save(); thumbCtx.translate(px / 2, px / 2); thumbCtx.scale(k, k);
  drawToyGraphic(thumbCtx, { root: { yaw: 0 } }, toy, { x: 0, y: 0, z: 0, rot: 0, held: true }, style.accent || '#C23A54', 1, critterOf(style));
  thumbCtx.restore();
  return thumbCanvas.toDataURL('image/png');
}

// menu bar heads: [size, height]; long ears and wide horns need room
const HEAD = { poodle: [0.88, 0.6], mouse: [0.86, 0.66], hamster: [0.98, 0.58], capybara: [0.98, 0.52], buffalo: [0.74, 0.64], cow: [0.9, 0.58], dairycow: [0.9, 0.58], gaur: [0.8, 0.62], yak: [0.74, 0.64], lion: [0.82, 0.54], eurodragon: [0.86, 0.64], horse: [0.9, 0.62], unicorn: [0.8, 0.7], goat: [0.8, 0.68], sheep: [0.92, 0.56], monkey: [0.92, 0.55], chimp: [0.9, 0.53], gorilla: [1, 0.56] };
function renderStatusHeadIcon(style, sidePx) {
  const px = Math.max(44, Math.min(176, Number(sidePx) || 88));
  if (!thumbCanvas && typeof document.createElement === 'function') {
    thumbCanvas = document.createElement('canvas');
    thumbCtx = thumbCanvas.getContext('2d');
  }
  if (!thumbCanvas || !thumbCtx) return '';
  thumbCanvas.width = px * 2;
  thumbCanvas.height = px * 2;
  thumbCtx.setTransform(2, 0, 0, 2, 0, 0);
  thumbCtx.clearRect(0, 0, px, px);

  if (critterOf(style) === 'crab') { // no head to speak of: the whole crab, claws up
    const crab = clipFor(style, 'meow').pose(0.4);
    crab.fx.meow = 0; crab.mouth.open = 0;
    drawStyledCat(thumbCtx, crab, { x: px * 0.5, y: px * 0.74, scale: px / 116, shadow: false, fx: false }, style);
    return thumbCanvas.toDataURL('image/png');
  }
  const kind = critterOf(style) ? Kit.kindOf(style) : 'cat';
  if (kind === 'vehicle') { // the whole of it
    const q = turnPose(clipFor(style, 'idle').pose(0.012), -0.86), k = px / 128; q.veh.smoke = q.veh.lamp = 0;
    drawStyledCat(thumbCtx, q, { x: px * 0.5, y: px * 0.72, scale: k, shadow: false, fx: false }, style);
    return thumbCanvas.toDataURL('image/png');
  }
  if (kind === 'soft') { // all head already
    const q = turnPose(clipFor(style, 'idle').pose(0.012), -0.3), k = px / 88, h = CatRig.project(Kit.solve(q, style).head);
    drawStyledCat(thumbCtx, q, { x: px * 0.5 - h.x * k, y: px * 0.5 - h.y * k, scale: k, shadow: false, fx: false }, style);
    return thumbCanvas.toDataURL('image/png');
  }
  if (kind === 'serpent' || kind === 'bird') { // the long ones curled up whole, birds down to the shoulders
    const long = kind === 'serpent', q = turnPose(clipFor(style, long ? 'sit' : 'idle').pose(0.012), long ? -0.3 : -0.5), hs = clamp(Number(style.head) || 1, 0.8, 1.25);
    if (long) q.serp.cloud = 0; else { q.bird.hyaw = q.bird.hroll = q.bird.hpitch = 0; }
    const k = long ? px / (style.species === 'snake' ? 84 : 92) : px * 0.4 / (Kit.specOf(style).skull[0] * 1.6 * hs), h = CatRig.project(Kit.solve(q, style).head), at = { rooster: 0.6, peacock: 0.62, chick: 0.52 }[style.species] || 0.5;
    thumbCtx.save(); thumbCtx.beginPath(); thumbCtx.rect(0, 0, px, px * 0.96); thumbCtx.clip();
    drawStyledCat(thumbCtx, q, { x: px * (long ? 0.5 : 0.46) - (long ? 0 : h.x * k), y: px * (long ? style.species === 'snake' ? 0.4 : 0.44 : at) - h.y * k, scale: k, shadow: false, fx: false }, style);
    thumbCtx.restore();
    return thumbCanvas.toDataURL('image/png');
  }
  const pose = CatClips.clips.idle.pose(0.08);
  pose.root.yaw = -0.10;
  pose.head.yaw = 0.03;
  pose.head.roll = 0.05;
  pose.head.pitch = -0.04;
  pose.pelvis.y = 4;
  pose.pelvis.z = -28;
  pose.chest.y = 14;
  pose.legFL.y = -24; pose.legFR.y = -24;
  pose.legBL.y = -24; pose.legBR.y = -24;
  pose.tail.lift = -0.35;
  pose.tail.curlUp = 0;
  pose.tail.side = 0;
  pose.tail.curlSide = 0;
  pose.tail.ground = 0;

  const headScale = clamp(Number(style && style.head) || 1, 0.8, 1.25);
  const sc = (px * 0.66) / (56 * headScale);
  const cropBottom = px * 0.92;

  thumbCtx.save();
  thumbCtx.beginPath();
  thumbCtx.rect(0, 0, px, cropBottom);
  thumbCtx.clip();
  if (critterOf(style)) { // centre a dog on its muzzle, whatever its build
    const own = HEAD[style.species] || [0.88, 0.58], k = sc * own[0], h = CatRig.project(Kit.solve(pose, style).head);
    drawStyledCat(thumbCtx, pose, { x: px * 0.5 - h.x * k, y: px * own[1] - h.y * k, scale: k, shadow: false, fx: false, rim: false }, style);
    thumbCtx.restore();
    return thumbCanvas.toDataURL('image/png');
  }

  drawStyledCat(thumbCtx, pose, {
    x: px * 0.50,
    y: cropBottom + 21 * sc,
    scale: sc,
    shadow: false,
    fx: false,
    rim: false,
  }, style);

  thumbCtx.restore();
  return thumbCanvas.toDataURL('image/png');
}
