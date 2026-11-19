"""Icon factory: draws 16x16 pixel-art icons with simple primitives, adds outlines,
and writes src/ui/pixel/iconData.ts (palette-letter strings) plus a preview sheet.
Usage: python3 scripts/icons.py src/ui/pixel/iconData.ts icons-preview.png   (needs Pillow)"""
import math, sys, json
from PIL import Image

PAL = {
    "k": "#1a1424", "w": "#f4f4f4", "g": "#b8bcc8", "G": "#6b7080", "D": "#3b3f4e",
    "y": "#ffd23f", "l": "#fff3a8", "o": "#f28c28", "r": "#e43b44", "R": "#9e2835",
    "b": "#3a8dde", "B": "#1f4e9a", "c": "#5fe1e6", "C": "#2a9d9f", "n": "#63c74d", "N": "#2e7d32",
    "p": "#a05ee0", "P": "#5b2a86", "m": "#8a5a35", "M": "#5a3820", "s": "#f2c09a", "t": "#e4b67a",
    "v": "#ff77a8", "V": "#c2457a", "e": "#2b2d42",
}
N = 16

class I:
    def __init__(s):
        s.a = [["." for _ in range(N)] for _ in range(N)]
    def px(s, x, y, c):
        if 0 <= x < N and 0 <= y < N: s.a[y][x] = c
    def get(s, x, y):
        return s.a[y][x] if 0 <= x < N and 0 <= y < N else "."
    def rect(s, x0, y0, x1, y1, c):  # inclusive
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1): s.px(x, y, c)
    def hline(s, x0, x1, y, c): s.rect(x0, y, x1, y, c)
    def vline(s, x, y0, y1, c): s.rect(x, y0, x, y1, c)
    def circle(s, cx, cy, r, c, fill=True):
        for y in range(N):
            for x in range(N):
                d = math.hypot(x - cx, y - cy)
                if (fill and d <= r) or (not fill and r - 0.5 <= d <= r + 0.5): s.px(x, y, c)
    def ellipse(s, cx, cy, rx, ry, c):
        for y in range(N):
            for x in range(N):
                if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1: s.px(x, y, c)
    def line(s, x0, y0, x1, y1, c):
        dx, dy = abs(x1 - x0), -abs(y1 - y0)
        sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
        err = dx + dy
        while True:
            s.px(x0, y0, c)
            if x0 == x1 and y0 == y1: break
            e2 = 2 * err
            if e2 >= dy: err += dy; x0 += sx
            if e2 <= dx: err += dx; y0 += sy
    def poly(s, pts, c):
        for y in range(N):
            for x in range(N):
                if inside(x + 0.5, y + 0.5, pts): s.px(x, y, c)
    def art(s, x0, y0, rows):
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                if ch != " ": s.px(x0 + i, y0 + j, ch)
    def outline(s, c="k"):
        add = []
        for y in range(N):
            for x in range(N):
                if s.a[y][x] != ".": continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    v = s.get(x + dx, y + dy)
                    if v not in (".", c): add.append((x, y)); break
        for x, y in add: s.a[y][x] = c
        return s
    def shade(s, src, dst):
        """darken pixels of colour src whose lower-right neighbour is outline/empty"""
        ch = []
        for y in range(N):
            for x in range(N):
                if s.a[y][x] == src and (s.get(x + 1, y) in ".k" or s.get(x, y + 1) in ".k"): ch.append((x, y))
        for x, y in ch: s.a[y][x] = dst
        return s
    def rows(s):
        return ["".join(r) for r in s.a]

def inside(x, y, pts):
    c = False
    j = len(pts) - 1
    for i in range(len(pts)):
        xi, yi = pts[i]; xj, yj = pts[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi + 1e-9) + xi: c = not c
        j = i
    return c

G5 = {  # 3x5 glyphs
    "$": [" x ", "xxx", "x  ", "xxx", "  x", "xxx", " x "],
    "?": ["xxx", "  x", " xx", "   ", " x "],
    "!": ["x", "x", "x", " ", "x"],
}
def glyph(im, ch, x0, y0, c):
    for j, row in enumerate(G5[ch]):
        for i, v in enumerate(row):
            if v == "x": im.px(x0 + i, y0 + j, c)

ICONS = {}
def icon(name):
    def deco(f):
        im = I(); f(im); ICONS[name] = im.rows(); return f
    return deco

# ---------------------------------------------------------------- navigation
@icon("globe")
def _(i):
    i.circle(7.5, 7.5, 6.6, "b")
    i.art(3, 3, ["  nn", " nnnn", "nnnn", " nnn   ", "  n"])
    i.art(9, 4, [" nn", "nnnn", " nnn", "  n"])
    i.art(6, 10, ["nnn", " nnnn", "  nn"])
    i.art(3, 3, ["c"]); i.art(4, 2, ["cc"])
    i.shade("b", "B"); i.outline()

@icon("campus")
def _(i):
    i.rect(3, 4, 12, 14, "g")
    for y in (6, 9):
        for x in (5, 9): i.rect(x, y, x + 1, y + 1, "c")
    i.rect(7, 12, 8, 14, "m")
    i.rect(2, 3, 13, 3, "G")
    i.vline(8, 0, 2, "G"); i.rect(9, 0, 10, 1, "r")
    i.hline(0, 15, 15, "n")
    i.shade("g", "G"); i.outline()

@icon("brain")
def _(i):
    i.ellipse(5.2, 7.5, 4.4, 5.6, "v"); i.ellipse(10.8, 7.5, 4.4, 5.6, "v")
    i.vline(8, 2, 13, "V")
    for x0, y0, x1, y1 in ((3, 5, 5, 6), (2, 9, 5, 10), (5, 3, 6, 5), (11, 4, 13, 6), (10, 9, 13, 9), (12, 11, 10, 12), (4, 12, 6, 11)):
        i.line(x0, y0, x1, y1, "V")
    i.art(4, 3, ["w"])
    i.outline()

@icon("gear")
def _(i):
    i.circle(7.5, 7.5, 5.2, "g")
    for a in range(8):
        ang = a * math.pi / 4
        cx, cy = 7.5 + math.cos(ang) * 6.3, 7.5 + math.sin(ang) * 6.3
        i.rect(round(cx - 1), round(cy - 1), round(cx), round(cy), "g")
    i.circle(7.5, 7.5, 2.2, ".")
    i.circle(7.5, 7.5, 3.0, "G", fill=False)
    i.shade("g", "G"); i.outline()

@icon("ops")
def _(i):  # control console with lever and buttons
    i.rect(1, 8, 14, 14, "G")
    i.rect(2, 9, 13, 10, "D")
    i.rect(3, 12, 4, 13, "r"); i.rect(6, 12, 7, 13, "y"); i.rect(9, 12, 10, 13, "n")
    i.rect(3, 9, 8, 9, "c")
    i.line(11, 9, 13, 3, "g"); i.circle(13, 2.5, 1.4, "r")
    i.art(12, 2, ["w"])
    i.outline()

# ---------------------------------------------------------------- money & stats
@icon("coin")
def _(i):
    i.circle(7.5, 7.5, 6.5, "y")
    i.circle(7.5, 7.5, 5.0, "o", fill=False)
    glyph(i, "$", 6, 4, "o")
    i.art(3, 4, ["l", "l"]); i.art(4, 3, ["l"])
    i.outline()

@icon("moneybag")
def _(i):
    i.ellipse(7.5, 10, 6.2, 5, "t")
    i.rect(6, 3, 9, 5, "t")
    i.hline(5, 10, 5, "M")
    i.art(4, 1, ["mm  mm", " mmmm "])
    glyph(i, "$", 6, 7, "M")
    i.art(3, 8, ["l", "l"])
    i.shade("t", "m"); i.outline()

@icon("chart")
def _(i):
    i.rect(1, 1, 14, 14, "w")
    i.rect(3, 10, 4, 13, "n"); i.rect(6, 8, 7, 13, "n"); i.rect(9, 6, 10, 13, "n"); i.rect(12, 3, 13, 13, "n")
    i.line(2, 8, 12, 2, "r"); i.art(10, 1, ["rrr", "  r"])
    i.outline()

@icon("chip")
def _(i):
    for k in range(4, 12, 2):
        i.vline(k, 1, 2, "g"); i.vline(k, 13, 14, "g"); i.hline(1, 2, k, "g"); i.hline(13, 14, k, "g")
    i.rect(3, 3, 12, 12, "D")
    i.rect(5, 5, 10, 10, "C"); i.rect(6, 6, 9, 9, "c"); i.art(7, 7, ["w"])
    i.outline()

@icon("people")
def _(i):
    i.circle(10.5, 4.5, 2.4, "s"); i.ellipse(10.5, 12.5, 4.3, 4, "b")
    i.circle(5, 5.5, 2.4, "s"); i.ellipse(5, 13.5, 4.3, 4, "n")
    i.rect(0, 15, 15, 15, ".")
    i.outline()

@icon("person")
def _(i):
    i.circle(7.5, 4.5, 3, "s"); i.art(5, 1, ["mmmmmm", "m    m"])
    i.ellipse(7.5, 14, 6, 5, "b"); i.rect(0, 15, 15, 15, ".")
    i.vline(7, 10, 14, "B")
    i.outline()

@icon("talent")
def _(i):
    i.circle(7.5, 6, 3, "s"); i.ellipse(7.5, 15, 6, 5, "p"); i.rect(0, 15, 15, 15, ".")
    i.art(4, 0, ["y y y", "yyyyyyy"[:7]])
    i.art(4, 2, ["yyyyyyy"[:7]])
    i.outline()

@icon("flag")
def _(i):
    i.vline(3, 1, 15, "G")
    i.poly([(4, 1.5), (14, 4.5), (4, 8.5)], "r")
    i.art(5, 3, ["vv", "v"])
    i.outline()

@icon("hourglass")
def _(i):
    i.rect(3, 1, 12, 2, "m"); i.rect(3, 13, 12, 14, "m")
    i.poly([(4, 3), (12, 3), (8.5, 8), (12, 13), (4, 13), (7.5, 8)], "c")
    i.poly([(5.5, 4), (10.5, 4), (8, 7)], "y")
    i.poly([(5, 13), (11, 13), (8, 10)], "y")
    i.vline(8, 8, 10, "y")
    i.outline()

@icon("heart")
def _(i):
    i.circle(5, 5.5, 3.6, "r"); i.circle(10.5, 5.5, 3.6, "r")
    i.poly([(1.6, 7), (14, 7), (7.8, 14)], "r")
    i.art(3, 4, ["ww", "w"])
    i.shade("r", "R"); i.outline()

@icon("trophy")
def _(i):
    i.poly([(3, 1), (13, 1), (12, 7), (8, 10), (4, 7)], "y")
    i.rect(7, 9, 8, 12, "o"); i.rect(4, 12, 11, 14, "m")
    i.art(1, 2, ["k  ", "k ", " k"]); i.art(13, 2, [" k", " k", "k"])
    i.art(5, 2, ["l", "l", "l"])
    i.shade("y", "o"); i.outline()

@icon("phone")
def _(i):
    i.rect(4, 1, 11, 14, "D"); i.rect(5, 3, 10, 11, "c"); i.rect(7, 12, 8, 12, "g")
    i.outline()

# ---------------------------------------------------------------- operations tiles
@icon("database")
def _(i):
    for top in (11, 7, 3):
        i.rect(2, top, 13, top + 3, "b"); i.ellipse(7.5, top + 3.2, 6, 1.6, "B")
    i.ellipse(7.5, 3, 6, 2, "c")
    i.art(4, 5, ["y"]); i.art(4, 9, ["n"]); i.art(4, 13, ["r"])
    i.outline()

@icon("megaphone")
def _(i):
    i.poly([(2, 6), (11, 1), (11, 14), (2, 10)], "r")
    i.rect(1, 6, 3, 10, "w")
    i.rect(4, 10, 6, 14, "G")
    i.rect(12, 5, 13, 10, "y")
    i.art(13, 3, ["  "]); i.px(14, 3, "y"); i.px(14, 12, "y")
    i.shade("r", "R"); i.outline()

@icon("spy")
def _(i):
    i.ellipse(7.5, 6, 7.2, 1.4, "D"); i.rect(4, 1, 11, 5, "D"); i.hline(4, 11, 4, "r")
    i.circle(7.5, 10, 4.5, "s")
    i.rect(3, 8, 6, 10, "e"); i.rect(9, 8, 12, 10, "e"); i.hline(6, 9, 8, "e")
    i.px(4, 8, "c"); i.px(10, 8, "c")
    i.rect(5, 13, 10, 15, "D")
    i.outline()

@icon("badge")
def _(i):
    i.poly([(2, 2), (13, 2), (13, 8), (7.5, 14.5), (2, 8)], "b")
    i.poly([(7.5, 3.5), (9, 6.5), (12, 6.6), (9.7, 8.6), (10.5, 11.6), (7.5, 10), (4.5, 11.6), (5.3, 8.6), (3, 6.6), (6, 6.5)], "y")
    i.shade("b", "B"); i.outline()

@icon("idcard")
def _(i):
    i.rect(0, 3, 15, 12, "w")
    i.rect(1, 3, 14, 4, "r")
    i.rect(2, 6, 5, 10, "s"); i.rect(2, 9, 5, 10, "b")
    i.hline(7, 13, 6, "G"); i.hline(7, 11, 8, "G"); i.hline(7, 12, 10, "y")
    i.outline()

@icon("magnifier")
def _(i):
    i.circle(6, 6, 4.8, "G"); i.circle(6, 6, 3.6, "c"); i.art(4, 4, ["ww", "w"])
    i.line(9, 10, 14, 15, "m"); i.line(10, 10, 15, 15, "m"); i.line(9, 9, 13, 13, "M")
    i.outline()

@icon("eye")
def _(i):
    i.ellipse(7.5, 7.5, 7.4, 4.2, "w")
    i.circle(7.5, 7.5, 3.2, "r"); i.circle(7.5, 7.5, 1.6, "e"); i.px(6, 6, "w")
    i.outline()

@icon("eye-good")
def _(i):
    i.ellipse(7.5, 7.5, 7.4, 4.2, "w")
    i.circle(7.5, 7.5, 3.2, "c"); i.circle(7.5, 7.5, 1.6, "e"); i.px(6, 6, "w")
    i.outline()

@icon("document")
def _(i):
    i.rect(2, 1, 11, 14, "w"); i.rect(9, 1, 11, 3, "g")
    for y in (4, 6, 8, 10): i.hline(4, 9, y, "G")
    i.line(14, 5, 8, 13, "y"); i.line(14, 6, 9, 13, "o"); i.px(8, 14, "e")
    i.outline()

@icon("rocket")
def _(i):
    i.poly([(11, 1), (14, 4), (7, 11), (4, 8)], "w")
    i.poly([(11, 1), (14.5, 0.5), (14, 4)], "r")
    i.circle(9.5, 5.5, 1.4, "c")
    i.poly([(4, 8), (2, 8), (5, 5), (7, 5)], "r"); i.poly([(7, 11), (7, 13), (10, 10), (10, 8)], "r")
    i.art(1, 11, ["  oy", " oy", "oy", "y"])
    i.outline()

@icon("train")
def _(i):  # a model being forged: chip with rising arrow
    i.rect(1, 6, 10, 14, "D"); i.rect(3, 8, 8, 12, "C"); i.rect(4, 9, 7, 11, "c")
    i.poly([(11, 1), (15, 5.5), (13, 5.5), (13, 11), (9, 11), (9, 5.5), (7, 5.5)], "n")
    i.outline()

@icon("book")
def _(i):
    i.rect(2, 2, 13, 14, "B"); i.rect(4, 2, 13, 13, "b"); i.rect(4, 13, 13, 13, "w")
    i.rect(6, 4, 11, 6, "w"); i.hline(6, 11, 8, "c")
    i.outline()

@icon("spider")
def _(i):  # web crawler: spider on a web
    for a in range(6):
        ang = a * math.pi / 3
        i.line(8, 8, round(8 + math.cos(ang) * 7), round(8 + math.sin(ang) * 7), "g")
    i.circle(8, 8, 4.5, "g", fill=False); i.circle(8, 8, 2.2, "g", fill=False)
    i.circle(10, 9, 2, "D"); i.circle(10, 6.5, 1.3, "D"); i.px(9, 6, "r"); i.px(11, 6, "r")
    for d in (-1, 1):
        i.line(10, 9, 10 + 3 * d, 7, "D"); i.line(10, 9, 10 + 3 * d, 12, "D")
    i.outline()

@icon("cart")
def _(i):
    i.line(0, 2, 3, 2, "G"); i.line(3, 2, 5, 10, "G")
    i.poly([(4, 4), (15, 4), (13, 10), (5, 10)], "b")
    i.rect(6, 5, 7, 6, "y"); i.rect(9, 5, 10, 6, "c"); i.rect(11, 6, 12, 7, "n")
    i.hline(5, 13, 11, "G")
    i.circle(6, 13.5, 1.3, "D"); i.circle(12, 13.5, 1.3, "D")
    i.outline()

@icon("flask")
def _(i):
    i.rect(6, 1, 9, 5, "w"); i.rect(5, 1, 10, 1, "g")
    i.poly([(6, 5), (10, 5), (14.5, 14.5), (1.5, 14.5)], "w")
    i.poly([(4.3, 10), (11.7, 10), (14.5, 14.5), (1.5, 14.5)], "n")
    i.px(6, 12, "l"); i.px(9, 11, "l"); i.px(8, 7, "c"); i.px(7, 8, "c")
    i.outline()

@icon("handshake")
def _(i):
    i.rect(0, 5, 3, 11, "b"); i.rect(12, 5, 15, 11, "o")
    i.poly([(3, 6), (8, 5), (12, 8), (10, 11), (3, 10)], "s")
    i.line(6, 7, 9, 9, "t"); i.line(6, 9, 8, 10, "t"); i.line(7, 6, 10, 8, "t")
    i.rect(0, 5, 0, 11, "."); i.rect(15, 5, 15, 11, ".")
    i.outline()

@icon("pickaxe")
def _(i):
    i.poly([(1, 4), (6, 1), (12, 1.5), (15, 5), (10, 3.5), (6, 4)], "g")
    i.line(7, 3, 2, 14, "m"); i.line(8, 3, 3, 14, "M")
    i.art(11, 9, [" c ", "ccc", " c "]); i.px(13, 13, "y")
    i.outline()

@icon("scroll")
def _(i):
    i.rect(3, 2, 12, 13, "t"); i.rect(2, 1, 13, 2, "m"); i.rect(2, 13, 13, 14, "m")
    for y in (4, 6, 8, 10): i.hline(5, 10, y, "M")
    i.px(10, 10, "r"); i.px(11, 11, "r")
    i.outline()

@icon("server")
def _(i):
    i.rect(2, 1, 13, 14, "D")
    for y in (2, 6, 10):
        i.rect(3, y, 12, y + 2, "G"); i.px(4, y + 1, "n"); i.px(6, y + 1, "y" if y == 6 else "n"); i.hline(8, 11, y + 1, "e")
    i.outline()

@icon("envelope")
def _(i):
    i.rect(1, 3, 14, 12, "w")
    i.line(1, 3, 7, 8, "g"); i.line(14, 3, 8, 8, "g")
    i.circle(7.5, 9, 1.6, "r")
    i.outline()

@icon("bomb")
def _(i):
    i.circle(6.5, 9.5, 5.2, "D"); i.rect(8, 3, 10, 5, "G")
    i.line(10, 3, 12, 1, "t"); i.art(12, 0, ["oy", "ry"])
    i.art(4, 7, ["ww", "w"])
    i.outline()

@icon("gpu")
def _(i):
    i.rect(0, 4, 15, 12, "G"); i.rect(1, 5, 14, 11, "D")
    i.circle(5, 8, 2.6, "g"); i.circle(5, 8, 1, "D"); i.circle(11, 8, 2.6, "g"); i.circle(11, 8, 1, "D")
    for x in range(2, 14, 2): i.px(x, 13, "y")
    i.px(14, 5, "n")
    i.outline()

@icon("disk")
def _(i):
    i.rect(1, 1, 14, 14, "b"); i.rect(4, 1, 11, 5, "g"); i.rect(8, 2, 9, 4, "D")
    i.rect(3, 8, 12, 14, "w"); i.hline(4, 11, 10, "G"); i.hline(4, 9, 12, "G")
    i.px(14, 1, "."); i.outline()

@icon("gavel")
def _(i):
    i.poly([(3, 4), (7, 0), (11, 4), (7, 8)], "m")
    i.line(3, 4, 7, 8, "M")
    i.line(8, 7, 13, 12, "t"); i.line(9, 7, 14, 12, "t")
    i.rect(1, 13, 10, 14, "M")
    i.outline()

@icon("magnet")
def _(i):
    i.circle(7.5, 7, 6, "r"); i.circle(7.5, 7, 2.6, ".")
    i.rect(1, 7, 4, 13, "r"); i.rect(11, 7, 14, 13, "r"); i.rect(5, 7, 10, 14, ".")
    i.rect(1, 12, 4, 13, "w"); i.rect(11, 12, 14, 13, "w")
    i.outline()

@icon("sparkle")
def _(i):
    i.poly([(7.5, 0.5), (9.2, 6), (14.5, 7.5), (9.2, 9), (7.5, 14.5), (5.8, 9), (0.5, 7.5), (5.8, 6)], "y")
    i.art(6, 6, [" l ", "lwl", " l "])
    i.art(12, 1, [" l", "ll"]); i.px(2, 12, "l")
    i.outline()

@icon("skull")
def _(i):
    i.circle(7.5, 6.5, 6, "w"); i.rect(4, 10, 11, 14, "w")
    i.rect(4, 6, 6, 8, "e"); i.rect(9, 6, 11, 8, "e"); i.px(7, 9, "e"); i.px(8, 9, "e")
    for x in (5, 7, 9): i.vline(x, 12, 14, "g")
    i.shade("w", "g"); i.outline()

@icon("party")
def _(i):
    i.poly([(1, 14.5), (5, 3), (12, 10)], "y")
    i.line(3, 10, 6, 12, "r"); i.line(4, 7, 8, 11, "p")
    i.px(9, 2, "c"); i.px(13, 4, "r"); i.px(11, 6, "n"); i.px(14, 8, "y"); i.px(7, 1, "v"); i.px(12, 1, "y")
    i.outline()

@icon("briefcase")
def _(i):
    i.rect(1, 5, 14, 14, "m"); i.rect(5, 2, 10, 3, "M"); i.vline(5, 2, 5, "M"); i.vline(10, 2, 5, "M")
    i.hline(1, 14, 9, "M"); i.rect(6, 8, 9, 10, "y")
    i.art(8, 11, []); i.outline()

@icon("loop")
def _(i):
    i.circle(7.5, 7.5, 6, "c"); i.circle(7.5, 7.5, 3.6, ".")
    i.rect(0, 6, 7, 9, ".")
    i.poly([(0, 6), (6, 6), (3, 10)], "c")
    i.art(9, 2, ["w"])
    i.outline()

@icon("shield")
def _(i):
    i.poly([(1.5, 1.5), (14, 1.5), (14, 8), (7.8, 14.8), (1.5, 8)], "C")
    i.poly([(7.8, 1.5), (14, 1.5), (14, 8), (7.8, 14.8)], "c")
    i.line(4, 7, 7, 10, "w"); i.line(4, 8, 7, 11, "w"); i.line(7, 10, 11, 4, "w"); i.line(7, 11, 11, 5, "w")
    i.outline()

@icon("robot")
def _(i):
    i.vline(7, 0, 2, "g"); i.px(7, 0, "y")
    i.rect(2, 3, 13, 11, "g"); i.rect(4, 5, 11, 8, "D")
    i.rect(5, 6, 6, 7, "c"); i.rect(9, 6, 10, 7, "c")
    i.hline(5, 10, 10, "G"); i.rect(0, 6, 1, 8, "G"); i.rect(14, 6, 15, 8, "G")
    i.rect(4, 12, 11, 15, "G")
    i.outline()

@icon("rogue")
def _(i):
    i.vline(7, 0, 2, "G"); i.px(7, 0, "r")
    i.rect(2, 3, 13, 11, "D"); i.rect(4, 5, 11, 8, "e")
    i.rect(9, 6, 10, 7, "r"); i.px(11, 6, "R"); i.px(8, 6, "R")
    i.rect(5, 6, 6, 7, "G")
    for x in range(4, 12, 2): i.px(x, 10, "r")
    i.rect(4, 12, 11, 15, "e")
    i.outline()

@icon("biohazard")
def _(i):
    i.circle(7.5, 7.5, 7, "y")
    for a in (90, 210, 330):
        r = math.radians(a)
        i.circle(7.5 + math.cos(r) * 3.4, 7.5 - math.sin(r) * 3.4, 2.5, "e")
    i.circle(7.5, 7.5, 1.6, "y"); i.circle(7.5, 7.5, 0.8, "e")
    i.outline()

@icon("cube")
def _(i):
    i.poly([(7.5, 0.5), (14.5, 4), (7.5, 7.5), (0.5, 4)], "c")
    i.poly([(0.5, 4), (7.5, 7.5), (7.5, 15), (0.5, 11.5)], "C")
    i.poly([(14.5, 4), (7.5, 7.5), (7.5, 15), (14.5, 11.5)], "B")
    i.art(3, 6, ["n", " n", "n"]); i.art(10, 8, ["nn", " n"])
    i.outline()

@icon("goo")
def _(i):
    i.ellipse(7.5, 10, 7, 4.5, "G"); i.circle(6, 6, 3.4, "G"); i.circle(10, 7, 2.6, "G")
    for x, y in ((3, 10), (6, 12), (9, 9), (12, 11), (5, 7), (8, 6), (11, 13)): i.px(x, y, "g")
    i.px(5, 5, "w")
    i.outline()

@icon("swords")
def _(i):
    i.line(2, 2, 12, 12, "g"); i.line(3, 2, 12, 11, "w")
    i.line(13, 2, 3, 12, "g"); i.line(12, 2, 3, 11, "w")
    i.line(10, 13, 13, 10, "y"); i.line(2, 10, 5, 13, "y")
    i.rect(13, 13, 14, 14, "m"); i.rect(1, 13, 2, 14, "m")
    i.outline()

@icon("bulb")
def _(i):
    i.circle(7.5, 6, 5, "y"); i.rect(5, 10, 10, 11, "y")
    i.rect(5, 12, 10, 14, "g"); i.hline(5, 10, 13, "G")
    i.art(5, 3, ["ll", "l"]); i.vline(7, 6, 10, "o"); i.vline(8, 6, 10, "o")
    i.outline()

@icon("warning")
def _(i):
    i.poly([(7.5, 0.5), (15, 14.5), (0, 14.5)], "y")
    i.rect(7, 5, 8, 10, "e"); i.rect(7, 12, 8, 13, "e")
    i.outline()

@icon("newspaper")
def _(i):
    i.rect(1, 2, 14, 13, "w"); i.rect(2, 3, 13, 5, "e")
    i.rect(2, 7, 6, 11, "g"); i.hline(8, 13, 7, "G"); i.hline(8, 13, 9, "G"); i.hline(8, 12, 11, "G")
    i.outline()

@icon("lock")
def _(i):
    i.circle(7.5, 6, 4, "g"); i.circle(7.5, 6, 2.4, ".")
    i.rect(2, 7, 13, 14, "y"); i.rect(7, 9, 8, 12, "M")
    i.shade("y", "o"); i.outline()

@icon("atom")
def _(i):
    for a in (0, 60, 120):
        r = math.radians(a)
        for t in range(0, 360, 3):
            u = math.radians(t)
            x, y = 6.8 * math.cos(u), 2.4 * math.sin(u)
            i.px(round(7.5 + x * math.cos(r) - y * math.sin(r)), round(7.5 + x * math.sin(r) + y * math.cos(r)), "c")
    i.circle(7.5, 7.5, 1.6, "r")
    i.outline()

@icon("crane")
def _(i):
    i.vline(4, 1, 14, "y"); i.vline(5, 1, 14, "o"); i.hline(1, 14, 2, "y")
    i.vline(12, 2, 7, "G"); i.rect(10, 8, 14, 10, "b")
    i.rect(1, 13, 8, 14, "G")
    for y in range(4, 13, 3): i.px(4, y, "o")
    i.outline()

@icon("capitol")
def _(i):
    i.ellipse(7.5, 5.5, 4, 3.5, "w"); i.rect(0, 5, 15, 5, "."); i.vline(7, 0, 2, "g"); i.vline(8, 0, 2, "g")
    i.rect(1, 6, 14, 7, "w")
    for x in (2, 5, 8, 11, 13): i.rect(x, 8, x, 12, "w")
    i.rect(0, 13, 15, 14, "g")
    i.outline()

@icon("lightning")
def _(i):
    i.poly([(9, 0.5), (2, 8.5), (7, 8.5), (5, 15.5), (13, 6.5), (8, 6.5), (11, 0.5)], "y")
    i.shade("y", "o"); i.outline()

@icon("fire")
def _(i):
    i.poly([(7.5, 0.5), (12, 6), (13.5, 10), (11, 14.5), (4, 14.5), (2, 10), (4, 5), (6, 8)], "r")
    i.poly([(7.5, 5), (10, 9), (10.5, 12), (8.5, 14.5), (6, 14.5), (5, 12), (6, 9)], "o")
    i.poly([(7.5, 9), (9, 12), (8, 14.5), (7, 14.5), (6.5, 12)], "y")
    i.outline()

@icon("sun")
def _(i):
    i.circle(7.5, 7.5, 3.6, "y")
    for a in range(8):
        r = a * math.pi / 4
        i.line(round(7.5 + math.cos(r) * 5), round(7.5 + math.sin(r) * 5), round(7.5 + math.cos(r) * 7), round(7.5 + math.sin(r) * 7), "o")
    i.art(6, 6, ["ll", "l"])
    i.outline()

@icon("dna")
def _(i):
    for y in range(16):
        x = 7.5 + math.sin(y / 2.4) * 5
        x2 = 7.5 - math.sin(y / 2.4) * 5
        if y % 3 == 0: i.hline(round(min(x, x2)), round(max(x, x2)), y, "g")
        i.px(round(x), y, "r"); i.px(round(x2), y, "b")
    i.outline()

@icon("star")
def _(i):
    i.poly([(7.5, 0.5), (9.6, 5.5), (15, 5.8), (10.8, 9.4), (12.2, 14.8), (7.5, 11.8), (2.8, 14.8), (4.2, 9.4), (0, 5.8), (5.4, 5.5)], "y")
    i.art(6, 4, ["l", "ll"]); i.shade("y", "o"); i.outline()

@icon("crossmark")
def _(i):
    i.line(2, 2, 13, 13, "r"); i.line(3, 2, 13, 12, "r"); i.line(2, 3, 12, 13, "r")
    i.line(13, 2, 2, 13, "r"); i.line(12, 2, 2, 12, "r"); i.line(13, 3, 3, 13, "r")
    i.outline()

@icon("hire")
def _(i):
    i.circle(6, 4.5, 3, "s"); i.ellipse(6, 14, 5.5, 5, "b"); i.rect(0, 15, 15, 15, ".")
    i.rect(12, 6, 13, 12, "n"); i.rect(10, 8, 15, 9, "n")
    i.outline()

@icon("factory")
def _(i):
    i.rect(1, 8, 14, 14, "G"); i.poly([(1, 8), (5, 4), (5, 8)], "G"); i.poly([(5, 8), (9, 4), (9, 8)], "G")
    i.rect(11, 1, 13, 8, "D"); i.px(12, 0, "g")
    for x in (3, 7, 11): i.rect(x, 10, x + 1, 11, "y")
    i.outline()

@icon("satellite")
def _(i):
    i.rect(6, 6, 9, 9, "g"); i.rect(0, 5, 4, 10, "b"); i.rect(11, 5, 15, 10, "b"); i.hline(4, 11, 7, "G")
    i.line(9, 6, 12, 2, "G"); i.px(12, 1, "r")
    i.outline()

@icon("tower")
def _(i):  # rival lab tower
    i.rect(5, 3, 10, 15, "G"); i.rect(4, 6, 11, 15, "D")
    for y in range(7, 15, 2):
        for x in (5, 7, 9): i.px(x, y, "y" if (x + y) % 3 else "G")
    i.vline(7, 0, 2, "g"); i.px(7, 0, "r")
    i.outline()

@icon("upload")
def _(i):
    i.poly([(7.5, 0.5), (14, 7), (10, 7), (10, 12), (5, 12), (5, 7), (1, 7)], "c")
    i.hline(1, 14, 14, "C")
    i.outline()

@icon("check")
def _(i):
    i.line(1, 8, 5, 12, "n"); i.line(1, 9, 5, 13, "n"); i.line(5, 12, 14, 3, "n"); i.line(5, 13, 14, 4, "n"); i.line(5, 11, 13, 3, "n")
    i.outline()

# ----------------------------------------------------------------
def write_ts(path):
    out = ["// Generated by tools/icons.py: 16x16 pixel-art icons as palette letters ('.' is transparent).", "",
           "export const PIXEL_PALETTE: Record<string, string> = " + json.dumps(PAL) + ";", "",
           "export const ICON_DATA = {"]
    for name, rows in ICONS.items():
        out.append(f'  "{name}": [')
        for r in rows: out.append(f'    "{r}",')
        out.append("  ],")
    out.append("} as const;")
    out.append("")
    out.append("export type IconName = keyof typeof ICON_DATA;")
    open(path, "w").write("\n".join(out) + "\n")

def sheet(path, scale=6, per=10):
    names = list(ICONS)
    rows = math.ceil(len(names) / per)
    im = Image.new("RGB", (per * (N * scale + 8), rows * (N * scale + 8)), "#e6d7b5")
    for k, n in enumerate(names):
        ox, oy = (k % per) * (N * scale + 8) + 4, (k // per) * (N * scale + 8) + 4
        for y, r in enumerate(ICONS[n]):
            for x, ch in enumerate(r):
                if ch == ".": continue
                col = PAL[ch]
                for dy in range(scale):
                    for dx in range(scale): im.putpixel((ox + x * scale + dx, oy + y * scale + dy), tuple(int(col[i:i + 2], 16) for i in (1, 3, 5)))
    im.save(path)
    print(len(names), "icons")

if __name__ == "__main__":
    write_ts(sys.argv[1])
    sheet(sys.argv[2])
    print(" ".join(ICONS))
