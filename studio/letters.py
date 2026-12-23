"""
The page's own letters. Each is a slab with the outline of the phone, cut by narrow slots, so that a device can stand in
a word as its "I". Plain numbers only: x to the right, y up, and each corner with its rounding.
"""
import math

W = 1.0
# Height / width of the phone `android-round` around a capture of 1080 x 2400: see frontOf in packages/render/src/devices.ts.
H = (1 - 0.032 * 2) / 0.45 + 0.032 * 2
R = 0.135  # the phone's own corners
I = 0.05   # corners inside a cut
G = 0.13   # width of a cut


def _y(k):
    return k * H


# Outline first, then holes. A corner is (x, y, rounding).
GLYPHS = {
    'S': (1.0, [[(0, 0, R), (1, 0, R), (1, _y(.62), .1), (.38, _y(.62), I), (.38, _y(.62) + G, I), (1, _y(.62) + G, .06), (1, H, R), (0, H, R),
                 (0, _y(.38), .1), (.62, _y(.38), I), (.62, _y(.38) - G, I), (0, _y(.38) - G, .06)]]),
    'H': (1.0, [[(0, 0, R), (.5 - G / 2, 0, .06), (.5 - G / 2, _y(.41), I), (.5 + G / 2, _y(.41), I), (.5 + G / 2, 0, .06), (1, 0, R), (1, H, R),
                 (.5 + G / 2, H, .06), (.5 + G / 2, _y(.59), I), (.5 - G / 2, _y(.59), I), (.5 - G / 2, H, .06), (0, H, R)]]),
    'P': (1.0, [[(0, 0, R), (.5, 0, .1), (.5, _y(.33), I), (1, _y(.33), R), (1, H, R), (0, H, R)],
                [(.44, _y(.56), .06), (.44, _y(.8), .06), (.44 + G, _y(.8), .06), (.44 + G, _y(.56), .06)]]),
    'T': (1.0, [[(.25, 0, .1), (.75, 0, .1), (.75, _y(.7), I), (1, _y(.7), .1), (1, H, R), (0, H, R), (0, _y(.7), .1), (.25, _y(.7), I)]]),
    'K': (1.0, [[(0, 0, R), (.44, 0, .06), (.46, _y(.4), .04), (.66, 0, .07), (1, 0, R), (1, _y(.36), .14), (.76, _y(.5), .07), (1, _y(.64), .14), (1, H, R),
                 (.66, H, .07), (.46, _y(.6), .04), (.44, H, .06), (0, H, R)]]),
    'L': (1.0, [[(0, 0, R), (1, 0, R), (1, _y(.28), .1), (.5, _y(.28), I), (.5, H, .1), (0, H, R)]]),
    'F': (1.0, [[(0, 0, R), (.5, 0, .1), (.5, _y(.34), I), (.9, _y(.34), .1), (.9, _y(.62), .06), (.46, _y(.62), I), (.46, _y(.62) + G, I), (1, _y(.62) + G, .06),
                 (1, H, R), (0, H, R)]]),
    'M': (1.5, [[(0, 0, R), (.45, 0, .08), (.45, _y(.6), I), (.58, _y(.52), I), (.64, _y(.2), .08), (.86, _y(.2), .08), (.92, _y(.52), I), (1.05, _y(.6), I), (1.05, 0, .08),
                 (1.5, 0, R), (1.5, H, R), (.98, H, .08), (.75, _y(.7), .05), (.52, H, .08), (0, H, R)]]),
    'G': (1.0, [[(0, 0, R), (1, 0, R), (1, _y(.58), .08), (.43 + G, _y(.58), .05), (.43 + G, _y(.24), .06), (.43, _y(.24), .06), (.43, _y(.58) + G, I), (1, _y(.58) + G, .06),
                 (1, H, R), (0, H, R)]]),
}


def rounded(corners, steps=10):
    """The points of an outline with its corners rounded."""
    out = []
    n = len(corners)
    for i, (x, y, r) in enumerate(corners):
        px, py, _ = corners[i - 1]
        qx, qy, _ = corners[(i + 1) % n]
        ax, ay, bx, by = px - x, py - y, qx - x, qy - y
        la, lb = math.hypot(ax, ay), math.hypot(bx, by)
        ax, ay, bx, by = ax / la, ay / la, bx / lb, by / lb
        half = math.acos(max(-1, min(1, ax * bx + ay * by))) / 2
        d = min(r / math.tan(half), la * .49, lb * .49)
        r = d * math.tan(half)
        mx, my = ax + bx, ay + by
        lm = math.hypot(mx, my)
        k = r / math.sin(half)
        cx, cy = x + mx / lm * k, y + my / lm * k
        a0 = math.atan2(y + ay * d - cy, x + ax * d - cx)
        a1 = math.atan2(y + by * d - cy, x + bx * d - cx)
        turn = (a1 - a0 + math.pi) % (2 * math.pi) - math.pi
        for s in range(steps + 1):
            a = a0 + turn * s / steps
            out.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    return out


def outlines(letter):
    wide, shapes = GLYPHS[letter]
    return wide, [rounded(s) for s in shapes]


if __name__ == '__main__':
    x = .3
    parts = []
    for ch in 'SHIP IT KITS STILLS FILM LIGHT':
        if ch == ' ':
            x += .5
            continue
        if ch == 'I':
            parts.append(f'<rect x="{x}" y=".3" width="1" height="{H}" rx="{R}" fill="#2f6b4a"/>')
            x += 1.12
            continue
        wide, shapes = outlines(ch)
        d = ' '.join('M' + ' '.join(f'{x + a:.3f},{.3 + H - b:.3f}' for a, b in s) + 'Z' for s in shapes)
        parts.append(f'<path d="{d}" fill-rule="evenodd"/>')
        x += wide + .12
    print(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {x + .2:.2f} {H + .6:.2f}" width="2600" height="{2600 * (H + .6) / (x + .2):.0f}">{"".join(parts)}</svg>')
