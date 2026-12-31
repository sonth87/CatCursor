'use strict';
/* CatShelf: life on the upper edge of the Dock or the taskbar, instead of all over the desktop. There is no floor there that goes up the
 * screen, only a ledge as deep as a paw or two: one walks along it, and what is let go falls down onto it. roam.js asks here wherever
 * that makes a difference, and only while it is told `shelf`. Where the things stand and fall is in Shelf.swift and in things.js. What an animal does all over the desktop is not touched by any of this.
 *
 *   edges   the ledge, instead of the floor          fall    let go above it: how it flies
 *   weigh   what needs a floor is not even wished    pointer where the pointer is for somebody who cannot leave the ledge
 *   row     several after the same thing             wild    how the dogs let off steam without a floor to run rings on
 */
(function (g) {
  const { min, max, sqrt } = Math, LANE = 14, REACH = 230; // units: how deep it is, and how far above it the pointer is still worth a run
  /* Rings, eights and weaving about need a floor. So does driving a flock, and two dogs going round each other */
  const FLAT = ['slalom', 'herd'], GAMES = { circle: 1 };
  // rather up and down the ledge than sitting about: it is long, and there is nothing else to see
  const MORE = { stroll: 1.25, trot: 1.3, inspect: 1.4 };
  g.CatShelf = {
    LANE,
    edges(box, scale) { box.b += 8 * scale; box.t = box.b - LANE * scale; box.up = 56 * scale; box.down = 28 * scale; return box; } /* up, down: that much farther, to get into a thing or round it; nobody strolls there */,
    weigh(W) { for (const n of FLAT) if (W[n]) W[n] = 0; for (const n in MORE) if (W[n]) W[n] *= MORE[n]; return W; },
    allows: (game) => !GAMES[game],
    /* v: how fast the hand was, y downwards; high: how high the feet are above the ledge; room: how far up it may go from there
       -> how it flies off: across the screen, and up or down, but never along the depth of the ledge */
    fall(v, k, high, room, gravity) { return { x: v.x * k * 0.85, y: 0, z: max(-900, min(-v.y * k * 0.7, sqrt(2 * gravity * max(0, room)))) }; },
    // high above, it is somewhere else altogether; low enough it is right over the ledge, and one can run along below it
    pointer(w) { const high = (w.box.t - w.y) / w.scale; return { x: w.x, y: high > REACH ? w.y - 4000 : min(w.box.b, max(w.box.t, w.y)) }; },
    row(k, P, scale) { return { x: P.x + [0, 1, -1, 2, -2, 3][k] * 50 * scale, y: P.y }; },
    wild: ({ once, dash, pause, some, few, dice }) => [once('bow', 1.5), ...some(few(3, 5), () => [dash(260, 1100, 420, 500), pause(0.15 + 0.3 * dice())]), once('bow', 0.9), once(dice() < 0.5 ? 'splootAct' : 'shake', 2.6)],
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
