#!/usr/bin/env python3
"""Draws the pointers that Cat Cursor has of its own, Kitty, Toe Beans and Boop, and puts them first in Resources/Pointers.

    scripts/dev/cats.py

pointers.py runs it too, since that starts from an empty folder. The files are made the same way.
"""
import json, lzma, math, pathlib, zlib

out = pathlib.Path(__file__).resolve().parents[2] / 'Resources/Pointers'
INK, EDGE, GOLD, PINK, PUPIL = '#1E1D22', '#FFFFFF', '#F2B632', '#F59BB0', '#050505'
YARN, YARN_DARK, YARN_LIGHT = '#E4506F', '#B5304F', '#F68FA4'


def n(x): return f'{x:.2f}'.rstrip('0').rstrip('.')
def svg(w, h, body): return f'<svg xmlns="http://www.w3.org/2000/svg" width="{n(w)}" height="{n(h)}" viewBox="0 0 {n(w)} {n(h)}">{body}</svg>'
def group(how, *body): return f'<g transform="{how}">{"".join(body)}</g>'
def fill(d, color=INK, more=''): return f'<path d="{d}" fill="{color}"{more}/>'
def line(d, color, width, more=''):
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{n(width)}" stroke-linecap="round" stroke-linejoin="round"{more}/>'
def oval(x, y, rx, ry=None, color=INK, turn=0):
    how = f' transform="rotate({n(turn)} {n(x)} {n(y)})"' if turn else ''
    return f'<ellipse cx="{n(x)}" cy="{n(y)}" rx="{n(rx)}" ry="{n(ry or rx)}" fill="{color}"{how}/>'
def edged(d, width): return fill(d, EDGE) + line(d, EDGE, width)
def circle(x, y, r): return f'M{n(x - r)} {n(y)}A{n(r)} {n(r)} 0 1 1 {n(x + r)} {n(y)}A{n(r)} {n(r)} 0 1 1 {n(x - r)} {n(y)}Z'


# The cat of the app, whose long ear is the tip of the arrow. On a field of 64.
HEAD = ('M9 6C8 5 6 6 6 8L9 41C10 50 18 54 27 53L38 52C47 51 52 44 51 33L52 17C52 14 49 13 47 15L37 24C34 23 31 23 28 24Z')
K = 0.53
TIP = [round(7.2 * K + 0.7, 2), round(6 * K + 0.6, 2)]


def cat(open_eyes=1.0, tail=0.0, with_tail=True, look=(0, 0)):
    def at(x, y, more=1.0):
        a = math.radians(tail * more)
        return f'{n(42 + (x - 42) * math.cos(a) - (y - 48) * math.sin(a))} {n(48 + (x - 42) * math.sin(a) + (y - 48) * math.cos(a))}'
    curve = f'M42 48C{at(45, 57, .5)} {at(56, 60)} {at(57.5, 51, 1.4)}'
    parts = [line(curve, EDGE, 14.5)] if with_tail else []
    parts.append(edged(HEAD, 7.5))
    if with_tail:
        parts.append(line(curve, INK, 7))
    parts.append(fill(HEAD))
    parts.append(fill('M10.8 14.5L12 28.5C13.5 26.5 16 24.8 19.5 23.6Z', PINK) + fill('M48 21L42 26.2C44.4 27 46.4 28.2 47.6 29.8Z', PINK))
    for x, y in ((20.5, 37), (38.5, 36.2)):
        if open_eyes < 0.25:
            parts.append(line(f'M{n(x - 5)} {n(y)}C{n(x - 2.5)} {n(y + 3)} {n(x + 2.5)} {n(y + 3)} {n(x + 5)} {n(y)}', GOLD, 2.6))
        else:
            # the dark rim shows only on a cat of a lighter colour
            parts.append(oval(x, y, 7.4, 7.4 * open_eyes, PUPIL) + oval(x, y, 6.3, 6.3 * open_eyes, GOLD) + oval(x + look[0], y + look[1], 2.9, 4.2 * open_eyes, PUPIL))
            parts.append(oval(x + 1.5 + look[0], y - 2, 1.2, color='#FFFFFF') if open_eyes > 0.7 else '')
    parts.append(fill('M27.2 43.4C28.6 42.8 31.2 42.7 32.6 43.2C32.4 45 30.9 46.2 30 46.2C29 46.2 27.5 45 27.2 43.4Z', PINK))
    return group(f'translate(0.7 0.6) scale({K})', *parts)


def badge(x, y, color, inner, r=6.6): return fill(circle(x, y, r + 1.5), EDGE) + fill(circle(x, y, r), color) + inner


def ball(x, y, r, turn):
    """A ball of yarn, wound three ways."""
    k = r / 10
    wound = [line(f'M-9 -4C-5 {a} 5 {a} 9 -4', YARN_DARK, 1.3) for a in (-10, -6, -2)]
    wound += [group('rotate(118)', *(line(f'M-9 -4C-5 {a} 5 {a} 9 -4', YARN_LIGHT, 1.3) for a in (-10, -6, -2)))]
    wound += [group('rotate(238)', *(line(f'M-9 -4C-5 {a} 5 {a} 9 -4', YARN_DARK, 1.3) for a in (-10, -6, -2)))]
    return group(f'translate({n(x)} {n(y)}) scale({n(k)}) rotate({n(turn)})', fill(circle(0, 0, 10), YARN), *wound)


# Toes and arm of a paw from below, with its pads. The middle of the big pad is the origin.
TOES = [(-7.6, -3.6, 3.1, 4, -24), (-2.9, -8.2, 3.2, 4.3, -8), (2.9, -8.2, 3.2, 4.3, 8), (7.6, -3.6, 3.1, 4, 24)]
PALM = 'M0 -5.6C5 -5.6 8.6 -1.8 8.6 2.4C8.6 6.6 5 8.6 0 8.6C-5 8.6 -8.6 6.6 -8.6 2.4C-8.6 -1.8 -5 -5.6 0 -5.6Z'
PAD = 'M0 -2.4C2.6 -2.4 5 0.8 5 3C5 5.2 2.8 5.4 0 4.9C-2.8 5.4 -5 5.2 -5 3C-5 0.8 -2.6 -2.4 0 -2.4Z'


def paw(arm='', spread=1.0):
    toes = [(x * spread, y * spread, a, b, t) for x, y, a, b, t in TOES]
    white = ''.join(oval(x, y, a + 1.9, b + 1.9, EDGE, t) for x, y, a, b, t in toes)
    dark = ''.join(oval(x, y, a, b, INK, t) for x, y, a, b, t in toes)
    pads = ''.join(oval(x, y - 0.3, a * 0.56, b * 0.6, PINK, t) for x, y, a, b, t in toes)
    return ((edged(arm, 3.8) if arm else '') + white + edged(PALM, 3.8) + (fill(arm) if arm else '') + dark + fill(PALM) + pads + fill(PAD, PINK))


def fist():
    """A paw that holds on, from above: the toes are drawn in."""
    d = 'M-8.6 -2C-9.2 -6 -5.6 -7.6 -4 -6.4C-3 -8.6 3 -8.6 4 -6.4C5.6 -7.6 9.2 -6 8.6 -2C9.6 4.5 6 8.4 0 8.4C-6 8.4 -9.6 4.5 -8.6 -2Z'
    lines = ''.join(line(p, '#8D8A96', 1.1) for p in ('M-4.4 -4.6L-4.7 -1.4', 'M0 -5.4L0 -1.8', 'M4.4 -4.6L4.7 -1.4'))
    return edged(d, 3.8) + fill(d) + lines


# An ear as the head of an arrow, pointing right with its tip at the origin.
EAR = 'M-0.6 -1.1L-7.6 -6.3C-8.6 -7 -9.8 -6.4 -9.7 -5.2C-9.3 -1.8 -9.3 1.8 -9.7 5.2C-9.8 6.4 -8.6 7 -7.6 6.3L-0.6 1.1C0.1 0.5 0.1 -0.5 -0.6 -1.1Z'
EAR_IN = 'M-2.9 0L-7.4 3.2C-7.1 1.1 -7.1 -1.1 -7.4 -3.2Z'


def ears(size, turns, reach=13.0, stem=3.4, more=''):
    m = size / 2
    spokes = [f'M0 0L{n((reach - 7) * math.cos(math.radians(a)))} {n((reach - 7) * math.sin(math.radians(a)))}' for a in turns]
    at = [f'rotate({a}) translate({n(reach)} 0)' for a in turns]
    return svg(size, size, group(
        f'translate({n(m)} {n(m)})', more, *(line(s, EDGE, stem + 3.4) for s in spokes), *(group(h, edged(EAR, 3.4)) for h in at),
        *(line(s, INK, stem) for s in spokes), *(group(h, fill(EAR), fill(EAR_IN, PINK)) for h in at)))


def beam():
    """A cat that stretches as long as a line of text is high."""
    stem = 'M0 -6L0 9'
    head = 'M-4.6 -13.2C-4.6 -14 -3.8 -14.2 -3.3 -13.7L-1.7 -12.1C-0.6 -12.4 0.6 -12.4 1.7 -12.1L3.3 -13.7C3.8 -14.2 4.6 -14 4.6 -13.2L4.6 -9C4.6 -6.6 2.6 -5.4 0 -5.4C-2.6 -5.4 -4.6 -6.6 -4.6 -9Z'
    feet = 'M0 9.4C-0.8 11.6 -2 12 -4 12M0 9.4C0.8 11.6 2 12 4 12'
    return (line(stem, EDGE, 5) + line(feet, EDGE, 5) + edged(head, 2.8) + line(stem, INK, 2.2) + line(feet, INK, 2.4) + fill(head)
            + oval(-2, -9.2, 1.15, 1.3, GOLD) + oval(2, -9.2, 1.15, 1.3, GOLD))


def lens(sign):
    ring, ear = circle(14.5, 16, 9), 'M7.2 10.6L6.6 3.4C6.5 2.3 7.6 1.9 8.4 2.5L13 6.4ZM21.8 10.6L22.4 3.4C22.5 2.3 21.4 1.9 20.6 2.5L16 6.4Z'
    tail = 'M21.4 22.8C24 25.6 25.2 29.4 28.4 29.2C31 29 31.2 26.2 29.6 25.2'
    return svg(35, 35, line(tail, EDGE, 7.4) + edged(ear, 3.4) + line(ring, EDGE, 6.4) + line(tail, INK, 3.8) + fill(ear) + fill(ring, '#FFE38F')
               + line(ring, INK, 3) + line(sign, PUPIL, 2.4))


sign_x = line('M-2.6 -2.6L2.6 2.6M2.6 -2.6L-2.6 2.6', '#FFFFFF', 2)

BX, BY = 26.5, 27
AT = f'translate({BX} {BY})'
badges = {
    'copy': badge(BX, BY, '#34B35A', group(AT, line('M-3.2 0L3.2 0M0 -3.2L0 3.2', '#FFFFFF', 2))),
    'alias': badge(BX, BY, '#3E8BEA', group(AT, line('M-2.6 3.2C-2.8 0 -0.8 -1.4 2.6 -1.3M0.6 -3.7L3 -1.3L0.6 1.1', '#FFFFFF', 1.8))),
    'not-allowed': badge(BX, BY, '#E5484D', group(AT, line(circle(0, 0, 3.6) + 'M-2.5 -2.5L2.5 2.5', '#FFFFFF', 1.7))),
    'remove': badge(BX, BY, '#E5484D', group(AT, sign_x)),
    'help': badge(BX, BY, GOLD, group(AT, line('M-2.1 -1.9C-1.9 -4.3 2.2 -4.3 2.2 -1.7C2.2 0.1 0 0 0 1.7', PUPIL, 1.8), oval(0, 4.1, 1.05, color=PUPIL))),
    'context-menu': edged('M21 20.5L32 20.5L32 33.5L21 33.5Z', 4.6) + fill('M21 20.5L32 20.5L32 33.5L21 33.5Z', '#FFFFFF')
        + line('M20.6 20.1L32.4 20.1L32.4 33.9L20.6 33.9Z', INK, 1.3) + line('M23 23.4L30 23.4M23 30.4L28.4 30.4', '#A9A6B2', 1.6) + line('M23 26.9L30 26.9', PINK, 2),
}

still, waiting = {}, {}


def add(role, frames, size, hotspot, duration=0):
    (waiting if role in ('busy', 'wait') else still)[role] = {
        'frames': frames if isinstance(frames, list) else [frames], 'duration': duration, 'size': size, 'hotspot': hotspot}


# It sits still for a while, blinks, and flicks its tail.
moments = [cat()] * 9 + [cat(0.55), cat(0), cat(0), cat(0.55)] + [cat()] * 6 + [cat(tail=t) for t in (-7, -16, -22, -16, -4, 6, 3)] + [cat()] * 6
add('arrow', [svg(37, 37, m) for m in moments], [37, 37], TIP, 0.1)
for role, mark in badges.items():
    add(role, svg(38, 39, cat(with_tail=False) + mark), [38, 39], TIP)
arm = 'M-5.6 4C-5.4 9 -5.2 13 -5.6 17C-5.6 18.6 5.6 18.6 5.6 17C5.2 13 5.4 9 5.6 4Z'
add('link', svg(28, 38, group('translate(14 15.6)', paw(arm))), [28, 38], [14, 3.4])
add('grab', svg(32, 32, group('translate(16 18.5) scale(1.06)', paw(spread=1.12))), [32, 32], [16, 16])
add('grabbing', svg(28, 28, group('translate(14 14)', fist())), [28, 28], [14, 14])
add('text', svg(18, 32, group('translate(9 16.6)', beam())), [18, 32], [9, 16])
add('vertical-text', svg(32, 18, group('translate(15.4 9) rotate(90)', beam())), [32, 18], [16, 9])
cross = 'M0 -13L0 -5M0 13L0 5M-13 0L-5 0M13 0L5 0'
add('crosshair', svg(32, 32, group('translate(16 16)', line(cross, EDGE, 4.6), oval(0, 0, 2.6, color=EDGE), line(cross, INK, 1.9), oval(0, 0, 1.5, color=PINK))), [32, 32], [16, 16])
plus = 'M0 -8L0 8M-8 0L8 0'
add('cell', svg(28, 28, group('translate(14 14)', line(plus, EDGE, 10), line(plus, INK, 6.4), oval(0, 0, 2.3, color=PINK))), [28, 28], [14, 14])
for role, turn in (('resize-x', 0), ('resize-nwse', 45), ('resize-y', 90), ('resize-nesw', 135)):
    add(role, ears(32, (turn, turn + 180)), [32, 32], [16, 16])
add('move', ears(36, (0, 90, 180, 270), reach=16, stem=3, more=fill(circle(0, 0, 9.5), EDGE)), [38, 38], [19, 19])
add('zoom-in', lens('M10.5 16L18.5 16M14.5 12L14.5 20'), [35, 35], [14.5, 16])
add('zoom-out', lens('M10.5 16L18.5 16'), [35, 35], [14.5, 16])

thread = 'M18 27.6C24 28.6 27 27 29.6 28.6C31.4 29.8 33.4 28.6 32.6 26.6'
rolling = [15 * i for i in range(24)]
add('wait', [svg(38, 35, line(thread, EDGE, 5) + fill(circle(16, 16, 13.3), EDGE) + line(thread, YARN, 1.9) + ball(16, 16, 11.6, a)) for a in rolling], [38, 35], [16, 16], 0.05)
add('busy', [svg(38, 39, cat(with_tail=False, look=(1.6, 1.4)) + fill(circle(BX, BY, 8.3), EDGE) + ball(BX, BY, 6.9, a)) for a in rolling], [38, 39], TIP, 0.05)
kitty = (still, waiting)

# ---- Toe Beans: a cream paw with a dark outline, that points, holds and walks. Only the paw, no leg.

FUR, RIM, BEAN, STRIPE = '#F7D7AC', '#4B2E2A', '#F0869E', '#E2A566'
still, waiting = {}, {}


def outlined(d, width=2.6, color=None): return line(d, RIM, width) + fill(d, color or FUR)


def print_of(k=1.0):
    """Only the pads, as a paw leaves them on the ground."""
    pads = [(-5.4, -2.6, 2.1, 2.8, -24), (-1.9, -6, 2.1, 3, -8), (1.9, -6, 2.1, 3, 8), (5.4, -2.6, 2.1, 2.8, 24)]
    return group(f'scale({n(k)})', *(oval(x, y, a + 1.5, b + 1.5, RIM, t) for x, y, a, b, t in pads), line(PAD, RIM, 3),
                 *(oval(x, y, a, b, BEAN, t) for x, y, a, b, t in pads), fill(PAD, BEAN))


CLAW = 'M-1.5 -3.2C-1.4 -5 -0.6 -6.4 0 -7C0.6 -6.4 1.4 -5 1.5 -3.2Z'


JOINED = False  # whether the toes grow out of the paw, or lie around it


def bean_paw(spread=1.0, wiggle=0.0, claw=False, rim=1.3, claws=False):
    toes = [(x * spread, y * spread - (wiggle if i in (0, 3) else 0), a, b, t) for i, (x, y, a, b, t) in enumerate(TOES)]
    back = ''
    if claws:
        back += ''.join(group(f'translate({n(x)} {n(y)}) rotate({n(t)})', outlined(CLAW, 1.8, '#FFFFFF')) for x, y, a, b, t in toes)
    if claw:  # out of the toe that points
        back += group('translate(-2.9 -8.2) rotate(-19.5)', outlined(CLAW, 2, '#FFFFFF'))
    roots = [(f'M{n(x)} {n(y)}L{n(x * 0.45)} {n(y * 0.2 + 1)}', a * 1.8) for x, y, a, b, t in toes] if JOINED else []
    back += ''.join(line(d, RIM, w + rim * 2) for d, w in roots)
    back += ''.join(oval(x, y, a + rim, b + rim, RIM, t) for x, y, a, b, t in toes) + line(PALM, RIM, rim * 2)
    front = ''.join(oval(x, y, a, b, FUR, t) for x, y, a, b, t in toes) + fill(PALM, FUR) + ''.join(line(d, FUR, w) for d, w in roots)
    front += ''.join(oval(x, y - 0.4, a * 0.6, b * 0.62, BEAN, t) for x, y, a, b, t in toes) + fill(PAD, BEAN)
    return back + front + oval(-1.6, 0.6, 1, 0.7, '#FBC3CF', -25)


# Turned so that the second toe points up and to the left, as an arrow does. Its claw is the tip.
LEAN, SIZE = -25.5, 1.08
reach = (8.7 + 6.6) * SIZE
MIDDLE = (reach * math.sin(math.radians(45)) + 3.4, reach * math.cos(math.radians(45)) + 5)
POINT = [round(MIDDLE[0] - (reach - 0.6) * math.sin(math.radians(45)), 2), round(MIDDLE[1] - (reach - 0.6) * math.cos(math.radians(45)), 2)]


def pointing(wiggle=0.0): return group(f'translate({n(MIDDLE[0])} {n(MIDDLE[1])}) rotate({LEAN}) scale({SIZE})', bean_paw(wiggle=wiggle, claw=True))


rest = [pointing()]
add('arrow', [svg(34, 34, p) for p in rest * 16 + [pointing(w) for w in (0.7, 1.5, 0.7, 0, 0.7, 1.5, 0.7)] + rest * 7], [34, 34], POINT, 0.1)
add('link', svg(28, 28, group('translate(14 15.6)', bean_paw())), [28, 28], [14, 3.4])


def the_others(claws=False):
    """What a paw needs besides the arrow and the hand, in the colours that are set."""
    for role, mark in badges.items():
        add(role, svg(38, 39, pointing() + mark.replace(PINK, BEAN).replace(INK, RIM).replace(GOLD, '#8E6BD6').replace(PUPIL, '#FFFFFF').replace('#FFFFFF', WHITE)), [38, 39], POINT)
    add('grab', svg(34, 34, group('translate(17 20.4) scale(1.1)', bean_paw(spread=1.12 if JOINED else 1.2, claws=claws))), [34, 34], [17, 18])
    HOLD = 'M-8.6 -2C-9.2 -6 -5.6 -7.6 -4 -6.4C-3 -8.6 3 -8.6 4 -6.4C5.6 -7.6 9.2 -6 8.6 -2C9.6 4.5 6 8.4 0 8.4C-6 8.4 -9.6 4.5 -8.6 -2Z'
    add('grabbing', svg(28, 28, group('translate(14 14)', outlined(HOLD), *(line(d, RIM, 1.2) for d in ('M-4.4 -5L-4.7 -1.6', 'M0 -5.8L0 -2', 'M4.4 -5L4.7 -1.6')),
        line('M-4.6 4.2C-2 5.4 2 5.4 4.6 4.2', STRIPE, 1.8))), [28, 28], [14, 14])

    TRIANGLE = 'M0 -4.4L4.4 1.2C4.8 1.8 4.5 2.4 3.8 2.4L-3.8 2.4C-4.5 2.4 -4.8 1.8 -4.4 1.2Z'

    def towards(size, turns, at, k):
        """A small paw, and where it may go."""
        heads = ''.join(group(f'rotate({t}) translate(0 {n(-at)})', outlined(TRIANGLE, 2.6, BEAN)) for t in turns)
        return svg(size, size, group(f'translate({n(size / 2)} {n(size / 2)})', heads, group(f'translate(0 {n(1.6 * k)}) scale({k})', bean_paw(rim=1.25 / k))))

    for role, turn in (('resize-y', 0), ('resize-nesw', 45), ('resize-x', 90), ('resize-nwse', 135)):
        add(role, towards(36, (turn, turn + 180), 12, 0.58), [36, 36], [18, 18])
    add('move', towards(38, (0, 90, 180, 270), 12.6, 0.58), [38, 38], [19, 19])

    BAR = 'M0 -10.5L0 10.5M-4 -12.6C-2 -12.6 -0.4 -12 0 -10.4C0.4 -12 2 -12.6 4 -12.6M-4 12.6C-2 12.6 -0.4 12 0 10.4C0.4 12 2 12.6 4 12.6'
    bar = line(BAR, RIM, 4.8) + line(BAR, FUR, 2.2)
    small = bean_paw(rim=3)
    add('text', svg(26, 34, group('translate(9 17)', bar, group('translate(9.6 7) scale(0.42)', small))), [26, 34], [9, 17])
    add('vertical-text', svg(34, 26, group('translate(17 9)', group('rotate(90)', bar), group('translate(7 10) scale(0.42)', small))), [34, 26], [17, 9])
    add('crosshair', svg(32, 32, group('translate(16 16)', line(cross, RIM, 4.6), line(cross, FUR, 2.1), oval(0, 0, 2.3, color=RIM), oval(0, 0, 1.3, color=BEAN))), [32, 32], [16, 16])
    add('cell', svg(28, 28, group('translate(14 14)', line(plus, RIM, 9.6), line(plus, FUR, 7), group('scale(0.62) translate(0 -1.6)', fill(PAD, BEAN)))), [28, 28], [14, 14])

    def bean_lens(sign):
        ring, arm = circle(14, 14, 9), 'M21.4 21.4L29 29'
        return svg(36, 36, line(arm, RIM, 7.4) + line(arm, BEAN, 4.8) + line(ring, RIM, 6.2) + fill(ring, '#DDF1FA')
                   + line(ring, FUR, 3.4) + line('M9.4 11.4C10.2 9.8 11.4 8.9 13 8.6', '#FFFFFF', 1.5) + line(sign, RIM, 2.4))

    add('zoom-in', bean_lens('M10 14L18 14M14 10L14 18'), [36, 36], [14, 14])
    add('zoom-out', bean_lens('M10 14L18 14'), [36, 36], [14, 14])

    def walk(step):
        """Prints that go round in a circle, the last one the clearest."""
        body = ''
        for i in range(6):
            age = (step / 4 - i) % 6
            body += f'<g opacity="{n(max(0.12, 1 - age / 5.2))}">' + group(f'rotate({60 * i}) translate({n(-11.4 if i % 2 else -9.4)} 0)', print_of(0.62)) + '</g>'
        return svg(36, 36, group('translate(18 18)', body))

    add('wait', [walk(i) for i in range(24)], [36, 36], [18, 18], 0.05)

    def spinner(turn):
        dots = ''.join(oval(3.5 * math.cos(math.radians(a + turn)), 3.5 * math.sin(math.radians(a + turn)), r, color=BEAN) for a, r in ((0, 1.9), (-80, 1.5), (-150, 1.1)))
        return fill(circle(BX, BY, 7.6), RIM) + fill(circle(BX, BY, 6.3), '#FFF6EA') + group(AT, dots)

    add('busy', [svg(38, 39, pointing() + spinner(a)) for a in rolling], [38, 39], POINT, 0.05)


WHITE = '#FFFFFF'
the_others()
beans = (still, waiting)

# ---- Boop: a white paw that points with one toe. The end of its claw is the tip.

FUR, RIM, BEAN, STRIPE = '#FFFFFF', '#6A4A44', '#EC959D', '#E3CFC9'
JOINED = True
WHITE = '#E8E8EE'  # not the white of the fur, which can be another colour
still, waiting = {}, {}

# Along the line on which it points, with the tip up: turned to the left for the arrow.
BACK = 'M-5 2C-8.2 4.6 -9.4 9 -8.4 13.4C-7.2 18.4 -3.6 20.6 0.6 20.6C5.4 20.6 9 17.8 9.6 12.6C10 8.4 8.4 4.4 5 2Z'
TOE = 'M0 -7C3.4 -7 5.5 -4.6 5.5 -1.6L5.2 5L-5.2 5L-5.5 -1.6C-5.5 -4.6 -3.4 -7 0 -7Z'
SHORT = 'M0 -5.4C2.8 -5.4 4.5 -3.3 4.5 -0.6L4.3 5L-4.3 5L-4.5 -0.6C-4.5 -3.3 -2.8 -5.4 0 -5.4Z'
NAIL = 'M-1.8 -8.6C-1.6 -11 -0.8 -12.8 0 -14C0.8 -12.8 1.6 -11 1.8 -8.6Z'
NAIL_IN = 'M0 -1.3L3.8 0.4L0 1.9Z'
CURLED = [(-6.2, 7, 5.2, 3.9, -6), (-5.2, 14, 5.4, 4, 5)]


def boop(second=60.0):
    """The first toe out, the second one to the side, and the other two folded over the pad."""
    other = f'translate(8.8 6.4) rotate({n(second)})'
    parts = [group('translate(0 2.6)', outlined(NAIL, 2)), group(other + ' translate(0 2.4) scale(0.7)', outlined(NAIL, 2.7)),
             line(BACK, RIM, 2.8), line(TOE, RIM, 2.8), group(other, line(SHORT, RIM, 2.8)),
             fill(BACK, FUR), fill(TOE, FUR), oval(0, -1.6, 2.9, 3.1, BEAN), group(other, fill(SHORT, FUR), oval(0, -0.8, 2.4, 2.6, BEAN)),
             oval(1.6, 11, 5.8, 5.6, BEAN), oval(3.4, 8.4, 1.4, 0.9, '#F9C6CB', 20)]
    for x, y, a, b, t in CURLED:
        parts += [group(f'translate({n(x + a - 0.4)} {n(y + 1.2)}) rotate({t})', outlined(NAIL_IN, 1.6)), oval(x, y, a + 1.3, b + 1.3, RIM, t), oval(x, y, a, b, FUR, t)]
    return ''.join(parts)


def tip(turn, size, at): return f'translate({n(at[0])} {n(at[1])}) rotate({turn}) scale({size}) translate(0 11.4)'


POINT = [2.4, 3.4]


def pointing(second=60.0): return group(tip(-42, 1.06, POINT), boop(second))


rest = [pointing()]
add('arrow', [svg(36, 38, p) for p in rest * 16 + [pointing(a) for a in (64, 70, 64, 60, 64, 70, 64)] + rest * 7], [36, 38], POINT, 0.1)
add('link', svg(34, 38, group(tip(0, 1.04, (15, 2.4)), boop())), [34, 38], [15, 2.4])
the_others(claws=True)
boops = (still, waiting)


def packed(value): return json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode()


index = [p for p in json.loads((out / 'index.json').read_text()) if p['id'] not in ('kitty', 'toe-beans', 'boop')]
for id, name, color, (still, waiting) in (('boop', 'Boop', FUR, boops), ('toe-beans', 'Toe Beans', '#F7D7AC', beans), ('kitty', 'Kitty', INK, kitty)):
    deflate = zlib.compressobj(9, zlib.DEFLATED, -15)
    (out / f'{id}.deflate').write_bytes(deflate.compress(packed({'shadow': {'y': 1, 'blur': 2, 'opacity': 0.3}, 'cursors': still})) + deflate.flush())
    (out / f'{id}.xz').write_bytes(lzma.compress(packed(waiting), preset=9))
    index.insert(0, {'id': id, 'name': name, 'category': 'playful', 'author': 'Cat Cursor', 'license': 'MIT', 'color': color})
(out / 'index.json').write_text(json.dumps(index, ensure_ascii=False, indent=1) + '\n')
note = 'Kitty, Toe Beans and Boop are drawn for Cat Cursor, by scripts/dev/cats.py, and have the licence of the app. All the others are from Fletch.\n\n'
notices = (out / 'NOTICES.txt').read_text()
(out / 'NOTICES.txt').write_text(note + notices[notices.index('Pointer packs from Fletch'):])
