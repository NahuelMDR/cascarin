#!/usr/bin/env python3
"""Genera el arte PNG original de Cascarín (decoración y accesorios).

Todo el dibujo es código propio con PIL: formas planas y redondeadas,
colores suaves y contorno amable. No se descarga ni se copia ninguna
imagen. Se dibuja a 4x y se reduce a 384x384 para bordes suaves.

Uso:
    python3 tools/generate-assets.py              # genera los 27 PNG
    python3 tools/generate-assets.py --verify     # genera y comprueba
    python3 tools/generate-assets.py --contact-sheet RUTA.png
"""
import argparse
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFont

SS = 4                 # supermuestreo
SIZE = 384             # lienzo final
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# --- Paleta suave de Cascarín -------------------------------------------
INK = (74, 58, 72, 255)          # contorno amable, ciruela oscuro suave
CREAM = (255, 246, 224, 255)
PAPER = (255, 251, 240, 255)
WOOD = (232, 195, 154, 255)
WOOD_D = (201, 138, 90, 255)
WOOD_DD = (160, 102, 62, 255)
MENTA = (127, 224, 178, 255)
MENTA_D = (47, 158, 110, 255)
CIELO = (143, 208, 255, 255)
CIELO_D = (59, 130, 196, 255)
ROSA = (255, 179, 217, 255)
ROSA_D = (217, 93, 158, 255)
SOL = (255, 214, 110, 255)
SOL_D = (217, 154, 22, 255)
UVA = (196, 167, 255, 255)
UVA_D = (124, 92, 191, 255)
CORAL = (255, 171, 145, 255)
CORAL_D = (217, 106, 74, 255)
TERRA = (224, 138, 100, 255)
TERRA_D = (184, 96, 62, 255)
LEAF = (110, 199, 130, 255)
LEAF_D = (62, 143, 84, 255)
SAGE = (158, 190, 150, 255)
SAGE_D = (104, 142, 104, 255)
NAVY = (45, 54, 96, 255)
NAVY_D = (29, 35, 64, 255)
WHITE = (255, 255, 255, 255)
W = 7  # grosor de contorno en unidades de 384


def rgba(c, a):
    return (c[0], c[1], c[2], a)


class C:
    """Lienzo con primitivas redondeadas en coordenadas de 384."""

    def __init__(self, img=None):
        self.img = img if img is not None else Image.new(
            "RGBA", (SIZE * SS, SIZE * SS), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.img, "RGBA")

    def layer(self):
        return C()

    def composite(self, other):
        self.img.alpha_composite(other.img)
        self.d = ImageDraw.Draw(self.img, "RGBA")

    def paste_clipped(self, other, box, radius):
        mask = Image.new("L", self.img.size, 0)
        md = ImageDraw.Draw(mask)
        md.rounded_rectangle([v * SS for v in box], radius=radius * SS, fill=255)
        clipped = Image.new("RGBA", self.img.size, (0, 0, 0, 0))
        clipped.paste(other.img, (0, 0), mask)
        self.composite(C(clipped))

    # -- primitivas -------------------------------------------------------
    def rr(self, box, r, fill, outline=INK, w=W):
        self.d.rounded_rectangle([v * SS for v in box], radius=r * SS,
                                 fill=fill, outline=outline,
                                 width=int(w * SS) if outline else 1)

    def ell(self, box, fill, outline=INK, w=W):
        self.d.ellipse([v * SS for v in box], fill=fill, outline=outline,
                       width=int(w * SS) if outline else 1)

    def circ(self, cx, cy, r, fill, outline=INK, w=W):
        self.ell([cx - r, cy - r, cx + r, cy + r], fill, outline, w)

    def line(self, pts, fill, w=6, caps=True):
        p = [(x * SS, y * SS) for x, y in pts]
        self.d.line(p, fill=fill, width=int(w * SS), joint="curve")
        if caps:
            for x, y in (pts[0], pts[-1]):
                r = w / 2
                self.d.ellipse([(x - r) * SS, (y - r) * SS,
                                (x + r) * SS, (y + r) * SS], fill=fill)

    def poly(self, pts, fill, outline=INK, w=W):
        if fill is not None:
            self.d.polygon([(x * SS, y * SS) for x, y in pts], fill=fill)
        if outline:
            self.line(list(pts) + [pts[0]], outline, w)

    def smooth(self, pts, fill, outline=INK, w=W):
        """Polígono cerrado suavizado (Catmull-Rom) por los puntos dados."""
        self.poly(catmull(pts, closed=True), fill, outline, w)

    def arc(self, box, start, end, fill, w=6):
        self.d.arc([v * SS for v in box], start, end, fill=fill,
                   width=int(w * SS))

    def pieslice(self, box, start, end, fill, outline=None, w=W):
        self.d.pieslice([v * SS for v in box], start, end, fill=fill,
                        outline=outline, width=int(w * SS) if outline else 1)

    def gradient(self, box, top, bottom, radius=0):
        """Degradado vertical recortado a un rectángulo redondeado."""
        x0, y0, x1, y1 = [int(v * SS) for v in box]
        h = max(1, y1 - y0)
        grad = Image.new("RGBA", (x1 - x0, h))
        gd = ImageDraw.Draw(grad)
        for i in range(h):
            t = i / h
            gd.line([(0, i), (x1 - x0, i)], fill=tuple(
                int(top[j] + (bottom[j] - top[j]) * t) for j in range(3)) + (255,))
        if radius:
            mask = Image.new("L", grad.size, 0)
            ImageDraw.Draw(mask).rounded_rectangle(
                [0, 0, grad.size[0] - 1, grad.size[1] - 1],
                radius=radius * SS, fill=255)
            grad.putalpha(mask)
        self.img.alpha_composite(grad, (x0, y0))
        self.d = ImageDraw.Draw(self.img, "RGBA")

    def glow(self, cx, cy, r, color, alpha=70):
        lay = self.layer()
        steps = 16
        for i in range(steps, 0, -1):
            rr = r * i / steps
            lay.ell([cx - rr, cy - rr, cx + rr, cy + rr],
                    rgba(color, max(2, alpha // 6)), outline=None)
        self.composite(lay)

    # -- formas compuestas ------------------------------------------------
    def leaf(self, cx, cy, length, width, angle_deg, fill, vein=True,
             outline=INK, w=6):
        """Hoja apuntada: base en (cx,cy), punta según ángulo (0 = arriba)."""
        a = math.radians(angle_deg)
        dx, dy = math.sin(a), -math.cos(a)      # dirección de la hoja
        px, py = math.cos(a), math.sin(a)       # perpendicular
        tip = (cx + dx * length, cy + dy * length)
        mid = (cx + dx * length * 0.45, cy + dy * length * 0.45)
        left = (mid[0] + px * width / 2, mid[1] + py * width / 2)
        right = (mid[0] - px * width / 2, mid[1] - py * width / 2)
        pts = quad((cx, cy), left, tip) + quad(tip, right, (cx, cy))[1:]
        self.poly(pts, fill, outline, w)
        if vein:
            self.line([(cx + dx * 6, cy + dy * 6),
                       (tip[0] - dx * 10, tip[1] - dy * 10)],
                      rgba(INK, 90), 4)

    def star(self, cx, cy, r, fill, points=5, inner=0.48, rot=-90, outline=INK, w=5):
        pts = []
        for i in range(points * 2):
            ang = math.radians(rot + i * 180 / points)
            rad = r if i % 2 == 0 else r * inner
            pts.append((cx + rad * math.cos(ang), cy + rad * math.sin(ang)))
        self.poly(pts, fill, outline, w)

    def sparkle(self, cx, cy, r, fill):
        """Destello de cuatro puntas."""
        pts = []
        for i in range(8):
            ang = math.radians(-90 + i * 45)
            rad = r if i % 2 == 0 else r * 0.32
            pts.append((cx + rad * math.cos(ang), cy + rad * math.sin(ang)))
        self.poly(pts, fill, outline=None)

    def flower(self, cx, cy, r, petal, center, n=5, rot=-90, dots=True):
        for i in range(n):
            ang = math.radians(rot + i * 360 / n)
            px, py = cx + r * 0.62 * math.cos(ang), cy + r * 0.62 * math.sin(ang)
            self.circ(px, py, r * 0.52, petal, INK, 5)
        self.circ(cx, cy, r * 0.42, center, INK, 5)
        for dx, dy in (((-0.14, -0.1), (0.15, 0.05), (-0.02, 0.17))
                       if dots else ()):
            self.circ(cx + dx * r, cy + dy * r, r * 0.07, rgba(INK, 110), None)

    def flame(self, cx, cy, wdt, hgt, outer=(255, 150, 70, 255),
              inner=(255, 214, 110, 255)):
        tip = (cx, cy - hgt)
        base_l, base_r = (cx - wdt / 2, cy), (cx + wdt / 2, cy)
        pts = (bez(base_l, (cx - wdt * 0.62, cy - hgt * 0.45),
                   (cx - wdt * 0.18, cy - hgt * 0.72), tip)
               + bez(tip, (cx + wdt * 0.30, cy - hgt * 0.66),
                     (cx + wdt * 0.62, cy - hgt * 0.40), base_r)
               + quad(base_r, (cx, cy + hgt * 0.16), base_l)[1:])
        self.poly(pts, outer, INK, 6)
        iw, ih = wdt * 0.52, hgt * 0.58
        tip2 = (cx, cy - ih)
        pts2 = (bez((cx - iw / 2, cy), (cx - iw * 0.6, cy - ih * 0.45),
                    (cx - iw * 0.15, cy - ih * 0.7), tip2)
                + bez(tip2, (cx + iw * 0.3, cy - ih * 0.65),
                      (cx + iw * 0.6, cy - ih * 0.4), (cx + iw / 2, cy))
                + quad((cx + iw / 2, cy), (cx, cy + ih * 0.14),
                       (cx - iw / 2, cy))[1:])
        self.poly(pts2, inner, outline=None)

    def crescent(self, cx, cy, r, fill, outline=INK, w=6, cut_dx=0.42):
        lay = self.layer()
        lay.circ(cx, cy, r, fill, outline, w)
        mask = Image.new("L", lay.img.size, 0)
        md = ImageDraw.Draw(mask)
        md.ellipse([(cx + r * cut_dx - r * 0.86) * SS, (cy - r * 0.86) * SS,
                    (cx + r * cut_dx + r * 0.86) * SS, (cy + r * 0.86) * SS],
                   fill=255)
        alpha = lay.img.getchannel("A")
        alpha = Image.composite(Image.new("L", lay.img.size, 0), alpha, mask)
        lay.img.putalpha(alpha)
        self.composite(lay)
        # reborde interior de la luna
        self.arc([cx + r * cut_dx - r * 0.86, cy - r * 0.86,
                  cx + r * cut_dx + r * 0.86, cy + r * 0.86],
                 100, 260, outline, w - 1)

    def pot(self, cx, top, wdt, hgt, fill, rim):
        """Maceta trapezoidal redondeada con borde."""
        hw = wdt / 2
        self.poly([(cx - hw + 8, top + 22), (cx + hw - 8, top + 22),
                   (cx + hw - 26, top + hgt), (cx - hw + 26, top + hgt)],
                  fill, INK, W)
        self.rr([cx - hw, top, cx + hw, top + 34], 14, rim, INK, W)
        self.ell([cx - hw + 14, top + 6, cx + hw - 14, top + 28],
                 (120, 82, 58, 255), outline=None)


def quad(p0, p1, p2, n=24):
    pts = []
    for i in range(n + 1):
        t = i / n
        pts.append(((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
                    (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]))
    return pts


def bez(p0, p1, p2, p3, n=28):
    pts = []
    for i in range(n + 1):
        t = i / n
        u = 1 - t
        pts.append((u ** 3 * p0[0] + 3 * u * u * t * p1[0]
                    + 3 * u * t * t * p2[0] + t ** 3 * p3[0],
                    u ** 3 * p0[1] + 3 * u * u * t * p1[1]
                    + 3 * u * t * t * p2[1] + t ** 3 * p3[1]))
    return pts


def catmull(pts, closed=False, n=14):
    out = []
    m = len(pts)
    rng = range(m) if closed else range(m - 1)
    for i in rng:
        p0 = pts[(i - 1) % m] if closed else pts[max(0, i - 1)]
        p1, p2 = pts[i % m], pts[(i + 1) % m]
        p3 = pts[(i + 2) % m] if closed else pts[min(m - 1, i + 2)]
        for j in range(n):
            t = j / n
            out.append(tuple(
                0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t
                       + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t
                       + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t ** 3)
                for k in (0, 1)))
    if not closed:
        out.append(pts[-1])
    return out


def rot_rect(cx, cy, wdt, hgt, angle_deg):
    a = math.radians(angle_deg)
    pts = []
    for dx, dy in ((-wdt / 2, -hgt / 2), (wdt / 2, -hgt / 2),
                   (wdt / 2, hgt / 2), (-wdt / 2, hgt / 2)):
        pts.append((cx + dx * math.cos(a) - dy * math.sin(a),
                    cy + dx * math.sin(a) + dy * math.cos(a)))
    return pts


# =======================================================================
# DECORACIÓN · MUEBLES
# =======================================================================
def mueble_banquito(c):
    # respaldo: postes y dos listones
    for x in (92, 292):
        c.rr([x - 13, 58, x + 13, 250], 12, WOOD_D)
    c.rr([79, 66, 305, 104], 18, WOOD)
    c.rr([79, 122, 305, 158], 18, WOOD)
    for x in (130, 192, 254):  # vetas
        c.line([(x - 18, 85), (x + 18, 85)], rgba(WOOD_DD, 120), 5)
    # asiento con cojín menta
    c.rr([64, 196, 320, 232], 16, WOOD_D)
    c.rr([78, 176, 306, 212], 17, MENTA)
    c.line([(104, 194), (280, 194)], rgba(MENTA_D, 130), 5)
    # patas y travesaño
    for x in (92, 292):
        c.poly([(x - 14, 228), (x + 14, 228), (x + 10, 332), (x - 10, 332)], WOOD_D)
    c.rr([92, 282, 292, 306], 11, WOOD)


def mueble_sillon(c):
    # patas
    for x in (104, 280):
        c.poly([(x - 12, 300), (x + 12, 300), (x + 8, 342), (x - 8, 342)], WOOD_DD)
    # respaldo
    c.rr([84, 56, 300, 262], 58, CORAL)
    c.rr([108, 82, 276, 238], 44, rgba(CORAL, 255), outline=None)
    c.rr([108, 82, 276, 238], 44, (255, 196, 172, 255), outline=None)
    for x, y in ((150, 130), (192, 118), (234, 130), (150, 178), (234, 178)):
        c.circ(x, y, 7, rgba(CORAL_D, 170), None)
    # brazos
    c.rr([52, 168, 128, 312], 36, CORAL)
    c.rr([256, 168, 332, 312], 36, CORAL)
    c.ell([62, 176, 118, 216], (255, 196, 172, 255), None)
    c.ell([266, 176, 322, 216], (255, 196, 172, 255), None)
    # asiento y cojín
    c.rr([112, 232, 272, 312], 26, (255, 196, 172, 255))
    c.rr([126, 224, 258, 272], 22, CREAM)
    # cojín blandito de lados curvados hacia dentro
    c.smooth([(152, 156), (192, 168), (232, 156), (224, 194), (234, 230),
              (192, 220), (150, 230), (160, 194)], MENTA)
    c.star(192, 194, 16, CREAM, outline=None)


def mueble_estanteria(c):
    # marco
    c.rr([72, 44, 312, 340], 18, WOOD_D)
    c.rr([92, 64, 292, 320], 10, (255, 240, 214, 255))
    shelves = [150, 234, 320]
    books = [
        [(104, 30, 62, ROSA_D), (138, 24, 76, CIELO_D), (166, 30, 56, SOL_D),
         (200, 24, 70, MENTA_D), (228, 30, 60, UVA_D)],
        [(104, 26, 68, CIELO_D), (134, 32, 54, CORAL_D), (170, 24, 74, UVA_D),
         (198, 30, 58, ROSA_D), (232, 26, 66, MENTA_D)],
        [(104, 30, 60, SOL_D), (138, 24, 72, MENTA_D), (166, 30, 56, ROSA_D),
         (200, 26, 68, CIELO_D), (230, 30, 58, CORAL_D)],
    ]
    for shelf_y, row in zip(shelves, books):
        for x, wdt, hgt, col in row:
            c.rr([x, shelf_y - hgt, x + wdt, shelf_y], 6, col, INK, 5)
            c.line([(x + 7, shelf_y - hgt + 14), (x + wdt - 7, shelf_y - hgt + 14)],
                   rgba(WHITE, 170), 5)
        c.rr([92, shelf_y, 292, shelf_y + 14], 6, WOOD, INK, 5)
    # jarroncito en el hueco de la balda de arriba
    c.smooth([(262, 150), (258, 128), (266, 112), (278, 112), (286, 128),
              (282, 150)], UVA)
    c.flower(272, 100, 15, ROSA, SOL, dots=False)


def mueble_escritorio(c):
    # patas inclinadas
    c.line([(118, 238), (96, 338)], WOOD_DD, 20)
    c.line([(266, 238), (288, 338)], WOOD_DD, 20)
    c.line([(192, 252), (192, 338)], WOOD_D, 18)
    # tablero redondo (elipse con canto)
    c.ell([48, 196, 336, 268], WOOD_D)
    c.ell([48, 184, 336, 256], WOOD)
    c.arc([78, 196, 306, 246], 15, 165, rgba(WOOD_DD, 110), 5)
    # portátil abierto
    c.rr([128, 66, 256, 196], 14, CIELO_D)
    c.rr([141, 79, 243, 184], 8, (224, 244, 255, 255), outline=None)
    c.circ(192, 122, 19, SOL, INK, 5)
    c.poly([(141, 184), (182, 140), (210, 166), (243, 144), (243, 184)],
           MENTA, outline=None)
    c.poly([(118, 196), (266, 196), (284, 220), (100, 220)], (190, 205, 220, 255))
    c.line([(146, 208), (238, 208)], rgba(INK, 90), 5)
    # taza y libro sobre la mesa
    c.rr([276, 160, 314, 202], 10, ROSA)
    c.arc([306, 166, 334, 196], -80, 80, ROSA_D, 8)
    c.line([(288, 146), (284, 130)], rgba(INK, 80), 5)
    c.line([(302, 146), (306, 130)], rgba(INK, 80), 5)
    c.poly(rot_rect(96, 206, 62, 16, -8), MENTA_D)
    c.poly(rot_rect(96, 200, 56, 12, -8), PAPER, INK, 5)


# =======================================================================
# DECORACIÓN · LUCES
# =======================================================================
def luz_velita(c):
    c.glow(192, 128, 118, SOL, 64)
    # platito
    c.ell([96, 300, 288, 340], MENTA)
    c.ell([126, 306, 258, 330], rgba(MENTA_D, 90), None)
    # vela
    c.rr([140, 168, 244, 316], 22, CREAM)
    c.ell([140, 156, 244, 192], (255, 238, 200, 255))
    # cera derretida
    c.smooth([(152, 178), (176, 172), (180, 214), (164, 226), (150, 208)],
             (255, 226, 170, 255), outline=None)
    c.smooth([(214, 176), (234, 182), (232, 216), (218, 222), (210, 198)],
             (255, 226, 170, 255), outline=None)
    c.line([(192, 168), (192, 146)], INK, 6)
    c.flame(192, 150, 52, 88)
    c.sparkle(104, 108, 15, SOL)
    c.sparkle(284, 84, 12, CORAL)
    c.sparkle(300, 168, 10, SOL)


def luz_lampara_papel(c):
    c.glow(192, 196, 140, (255, 190, 120, 255), 58)
    c.line([(192, 34), (192, 84)], INK, 6)
    c.circ(192, 34, 9, WOOD_D)
    # globo de papel
    c.ell([82, 84, 302, 308], (255, 224, 178, 255))
    c.ell([112, 104, 272, 288], (255, 236, 198, 255), None)
    # costillas curvas
    for t in (-0.72, -0.38, 0.0, 0.38, 0.72):
        x_top = 192 + t * 62
        x_mid = 192 + t * 108
        pts = bez((x_top, 92), (x_mid, 150), (x_mid, 242), (x_top, 300))
        c.line(pts, rgba(CORAL_D, 150), 5)
    # tapa y base de madera
    c.rr([156, 74, 228, 102], 12, WOOD_D)
    c.rr([156, 290, 228, 318], 12, WOOD_D)
    # borla
    c.line([(192, 318), (192, 336)], CORAL_D, 6)
    for dx in (-14, -7, 0, 7, 14):
        c.line([(192, 334), (192 + dx, 356)], CORAL, 6)


def luz_guirnalda(c):
    colors = [ROSA, SOL, MENTA, CIELO, UVA, CORAL]
    swags = [((36, 84), (192, 196), (348, 84)),
             ((36, 196), (192, 300), (348, 196))]
    idx = 0
    for p0, pc, p2 in swags:
        pts = quad(p0, pc, p2, 48)
        c.line(pts, INK, 6)
        for t in (0.10, 0.26, 0.42, 0.58, 0.74, 0.90):
            x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * pc[0] + t * t * p2[0]
            y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * pc[1] + t * t * p2[1]
            col = colors[idx % len(colors)]
            idx += 1
            c.glow(x, y + 34, 34, col, 66)
            c.line([(x, y), (x, y + 14)], INK, 6)
            c.rr([x - 8, y + 10, x + 8, y + 24], 5, WOOD_DD, INK, 4)
            c.circ(x, y + 42, 19, col, INK, 6)
            c.circ(x - 6, y + 35, 5, rgba(WHITE, 200), None)


def luz_farolito_luna(c):
    c.glow(192, 206, 128, SOL, 52)
    # asa
    c.arc([152, 40, 232, 120], 180, 360, INK, 9)
    c.circ(192, 42, 10, SOL_D)
    # tejadillo y base
    c.poly([(104, 128), (192, 78), (280, 128), (262, 146), (122, 146)], NAVY)
    c.star(192, 112, 13, SOL, outline=INK, w=4)
    c.rr([108, 300, 276, 336], 14, NAVY)
    c.circ(192, 318, 9, SOL, INK, 4)
    # cristal cálido
    c.rr([118, 140, 266, 306], 18, (255, 232, 190, 255))
    c.gradient([126, 148, 258, 298], (255, 240, 205), (255, 205, 150), radius=14)
    c.rr([118, 140, 266, 306], 18, None, INK, W)
    # luna y estrellas dentro
    c.crescent(186, 222, 52, SOL)
    c.star(238, 182, 14, CORAL, outline=INK, w=4)
    c.star(140, 272, 11, UVA_D, outline=INK, w=4)
    c.sparkle(246, 258, 12, SOL_D)
    # montantes
    c.line([(118, 168), (266, 168)], rgba(NAVY, 160), 6)


def lampara_pie(c):
    """Lámpara de pie normal: pantalla cálida, mástil y base redonda."""
    c.glow(192, 114, 100, SOL, 62)
    # mástil y base (detrás de la pantalla)
    c.line([(192, 160), (192, 324)], WOOD_DD, 20)
    c.line([(186, 188), (186, 312)], rgba(WOOD, 170), 6)
    c.ell([108, 304, 276, 350], WOOD_D)
    c.ell([132, 310, 252, 338], WOOD, outline=None)
    c.ell([172, 300, 212, 326], WOOD_DD)
    # remate superior y cuello
    c.line([(192, 54), (192, 36)], INK, 8)
    c.circ(192, 32, 11, CORAL)
    c.circ(188, 28, 4, rgba(WHITE, 210), None)
    # pantalla trapezoidal redondeada, bien grande para leerse en pequeño
    c.smooth([(132, 52), (252, 52), (288, 172), (96, 172)],
             (255, 205, 105, 255))
    # franja luminosa central y pliegues suaves de la pantalla
    c.smooth([(160, 60), (224, 60), (244, 164), (140, 164)],
             rgba((255, 232, 170, 255), 235), outline=None)
    for x_top, x_bot in ((142, 122), (192, 192), (242, 262)):
        c.line([(x_top, 64), (x_bot, 162)], rgba(SOL_D, 130), 6)
    c.smooth([(132, 52), (252, 52), (288, 172), (96, 172)],
             None, INK, W)
    # borde inferior de la pantalla y bombilla asomando
    c.line([(104, 170), (280, 170)], SOL_D, 10)
    c.ell([166, 166, 218, 202], (255, 244, 196, 255))
    c.arc([166, 166, 218, 202], 0, 180, INK, 6)
    # cordón de encendido con bolita coral
    c.line([(264, 174), (264, 218)], INK, 6)
    c.circ(264, 230, 13, CORAL)
    c.circ(260, 226, 4, rgba(WHITE, 210), None)
    c.sparkle(76, 84, 13, SOL_D)
    c.sparkle(312, 104, 11, CORAL)


# =======================================================================
# DECORACIÓN · PLANTAS
# =======================================================================
def planta_brote(c):
    # tallo y hojas del brote
    c.line(catmull([(192, 216), (188, 168), (192, 128)]), LEAF_D, 10)
    c.leaf(190, 140, 92, 58, -42, LEAF)
    c.leaf(194, 140, 92, 58, 42, MENTA)
    c.leaf(192, 126, 62, 40, 0, LEAF_D)
    c.sparkle(102, 96, 13, SOL)
    c.sparkle(288, 120, 11, MENTA_D)
    c.pot(192, 208, 184, 126, TERRA, TERRA_D)
    c.line([(148, 288), (236, 288)], rgba(CREAM, 200), 8)


def planta_helecho(c):
    # frondas arqueadas con hojitas
    base = (192, 224)
    for ang, length, col in ((-66, 128, LEAF_D), (-44, 152, LEAF),
                             (-22, 166, LEAF_D), (0, 172, LEAF),
                             (22, 166, LEAF_D), (44, 152, LEAF),
                             (66, 128, LEAF_D)):
        a = math.radians(ang)
        tip = (base[0] + math.sin(a) * length,
               base[1] - math.cos(a) * length + abs(ang) * 0.5)
        ctrl = (base[0] + math.sin(a) * length * 0.55,
                base[1] - math.cos(a) * length * 0.78)
        stem = quad(base, ctrl, tip, 30)
        c.line(stem, LEAF_D, 6)
        for i in range(5, 28, 4):
            x, y = stem[i]
            t = i / 30
            size = 42 * (1 - t * 0.5)
            c.leaf(x, y, size, size * 0.52, ang - 56, col, vein=False,
                   outline=LEAF_D, w=4)
            c.leaf(x, y, size, size * 0.52, ang + 56, col, vein=False,
                   outline=LEAF_D, w=4)
        c.leaf(tip[0], tip[1], 34, 18, ang + (16 if ang > 0 else -16), col,
               vein=False, outline=LEAF_D, w=4)
    c.pot(192, 216, 172, 120, CIELO, CIELO_D)
    c.line([(146, 292), (238, 292)], rgba(WHITE, 190), 7)


def planta_flores(c):
    stems = [((192, 224), (128, 150)), ((192, 224), (192, 108)),
             ((192, 224), (258, 146)), ((192, 224), (152, 186)),
             ((192, 224), (238, 192))]
    for p0, p1 in stems:
        mid = ((p0[0] + p1[0]) / 2 + (p1[0] - 192) * 0.08,
               (p0[1] + p1[1]) / 2)
        c.line(quad(p0, mid, p1), LEAF_D, 8)
    c.leaf(168, 196, 58, 34, -64, LEAF)
    c.leaf(216, 200, 58, 34, 64, LEAF_D)
    c.flower(126, 138, 46, ROSA, SOL)
    c.flower(192, 94, 52, UVA, CREAM)
    c.flower(260, 134, 46, CORAL, SOL)
    c.flower(150, 182, 34, SOL, CORAL_D)
    c.flower(240, 186, 34, CIELO, CREAM)
    c.pot(192, 216, 168, 120, ROSA_D, ROSA)
    for x in (150, 192, 234):
        c.circ(x, 284, 9, rgba(CREAM, 230), None)


def planta_olivo(c):
    # tronco retorcido y ramas
    c.line(catmull([(192, 232), (178, 196), (196, 164), (188, 132)]),
           (150, 108, 76, 255), 22)
    c.line([(190, 150), (138, 116)], (150, 108, 76, 255), 13)
    c.line([(192, 142), (248, 108)], (150, 108, 76, 255), 13)
    c.line([(188, 132), (192, 96)], (150, 108, 76, 255), 12)
    # copa: hojas alargadas color salvia
    import random
    rng = random.Random(7)  # semilla fija: dibujo reproducible
    for _ in range(78):
        ang = rng.uniform(0, 2 * math.pi)
        rad = rng.uniform(0, 1) ** 0.6
        x = 192 + math.cos(ang) * rad * 112
        y = 120 + math.sin(ang) * rad * 64
        c.leaf(x, y, rng.uniform(40, 58), rng.uniform(19, 26),
               rng.uniform(-80, 80),
               SAGE if rng.random() < 0.65 else (132, 172, 128, 255),
               vein=False, outline=SAGE_D, w=4)
    # aceitunas
    for x, y in ((128, 104), (168, 76), (222, 82), (258, 118), (196, 132),
                 (146, 148), (244, 152)):
        c.circ(x, y, 11, (92, 122, 72, 255), INK, 5)
        c.circ(x - 3, y - 3, 3, rgba(WHITE, 190), None)
    c.pot(192, 222, 156, 114, (238, 220, 192, 255), WOOD_D)
    c.line([(150, 288), (234, 288)], rgba(WOOD_D, 170), 7)


# =======================================================================
# DECORACIÓN · CUADROS
# =======================================================================
def _frame(c):
    c.rr([52, 40, 332, 344], 20, WOOD_D)
    c.rr([70, 58, 314, 326], 12, CREAM)
    return [86, 74, 298, 310]  # hueco de la lámina


def cuadro_hoja(c):
    box = _frame(c)
    lay = c.layer()
    lay.rr(box, 8, (216, 245, 226, 255), outline=None)
    lay.circ(244, 122, 30, rgba(SOL, 160), None)
    lay.leaf(138, 288, 216, 132, 34, LEAF)
    lay.leaf(148, 278, 166, 96, 34, MENTA)
    for x, y in ((126, 118), (148, 100), (258, 262)):
        lay.circ(x, y, 7, rgba(MENTA_D, 150), None)
    c.paste_clipped(lay, box, 8)
    c.rr(box, 8, None, INK, 6)


def cuadro_sol(c):
    box = _frame(c)
    lay = c.layer()
    lay.gradient(box, (255, 196, 150), (255, 240, 200), radius=8)
    # rayos
    for ang in range(-70, 71, 28):
        a = math.radians(ang)
        lay.line([(192 + math.sin(a) * 66, 216 - math.cos(a) * 66),
                  (192 + math.sin(a) * 88, 216 - math.cos(a) * 88)],
                 SOL_D, 9)
    lay.circ(192, 216, 56, SOL)
    lay.circ(174, 200, 9, rgba(WHITE, 170), None)
    # colinas
    lay.ell([70, 238, 240, 330], LEAF, outline=None)
    lay.ell([168, 252, 322, 336], LEAF_D, outline=None)
    lay.arc([70, 238, 240, 330], 180, 330, INK, 6)
    lay.arc([168, 252, 322, 336], 190, 340, INK, 6)
    for x, y in ((138, 130), (248, 112)):
        lay.arc([x - 18, y - 10, x + 2, y + 12], 200, 340, INK, 5)
        lay.arc([x - 2, y - 10, x + 18, y + 12], 200, 340, INK, 5)
    c.paste_clipped(lay, box, 8)
    c.rr(box, 8, None, INK, 6)


def cuadro_rio(c):
    box = _frame(c)
    lay = c.layer()
    lay.rr(box, 8, (250, 238, 205, 255), outline=None)
    # colinas suaves de fondo
    lay.ell([84, 92, 196, 190], rgba(SAGE, 150), None)
    lay.ell([196, 196, 312, 300], rgba(SAGE, 130), None)
    # río serpenteante
    river = catmull([(238, 84), (206, 138), (240, 186), (176, 232),
                     (150, 300)], n=20)
    lay.line(river, CIELO_D, 40)
    lay.line(river, CIELO, 30)
    lay.line(river[8:26], rgba(WHITE, 150), 7)
    lay.line(river[40:58], rgba(WHITE, 150), 7)
    # camino de puntos
    path = catmull([(112, 292), (150, 244), (128, 196), (158, 140),
                    (128, 96)], n=16)
    for i in range(0, len(path), 5):
        lay.circ(path[i][0], path[i][1], 5, WOOD_DD, None)
    # arbolitos
    for x, y, r in ((132, 150, 20), (258, 248, 22), (262, 128, 16),
                    (120, 252, 15)):
        lay.line([(x, y + r), (x, y + r + 14)], WOOD_DD, 8)
        lay.circ(x, y, r, LEAF)
        lay.circ(x - r * 0.35, y - r * 0.3, r * 0.28, rgba(WHITE, 120), None)
    lay.star(256, 104, 15, SOL_D, points=4, inner=0.36, outline=None)
    c.paste_clipped(lay, box, 8)
    c.rr(box, 8, None, INK, 6)


def cuadro_cometa(c):
    box = _frame(c)
    lay = c.layer()
    lay.gradient(box, NAVY, (84, 76, 140), radius=8)
    for x, y, r in ((128, 118, 5), (168, 100, 4), (252, 110, 5),
                    (140, 210, 4), (262, 196, 4), (222, 262, 5),
                    (124, 268, 4)):
        lay.circ(x, y, r, rgba(CREAM, 230), None)
    lay.sparkle(146, 156, 13, SOL)
    lay.sparkle(262, 240, 11, CREAM)
    # cola del cometa: tres cintas
    lay.smooth([(196, 158), (128, 226), (108, 282), (150, 252),
                (206, 192)], rgba(CIELO, 210), outline=None)
    lay.smooth([(210, 146), (146, 208), (124, 262), (168, 240),
                (220, 180)], rgba(ROSA, 220), outline=None)
    lay.smooth([(222, 140), (172, 192), (152, 238), (188, 222),
                (230, 168)], rgba(SOL, 235), outline=None)
    # cabeza brillante
    lay.glow(232, 140, 50, SOL, 80)
    lay.circ(232, 140, 24, (255, 232, 170, 255))
    lay.circ(225, 133, 8, rgba(WHITE, 220), None)
    lay.crescent(132, 104, 17, SOL, outline=None, w=0)
    # colina inferior
    lay.ell([76, 272, 308, 348], (62, 92, 84, 255), outline=None)
    lay.arc([76, 272, 308, 348], 185, 355, INK, 6)
    c.paste_clipped(lay, box, 8)
    c.rr(box, 8, None, INK, 6)


# =======================================================================
# DECORACIÓN · ALFOMBRAS (anchas y bajas, centradas)
# =======================================================================
def _rug_base(c, fill, border):
    c.rr([42, 122, 342, 262], 52, fill)
    c.rr([60, 138, 324, 246], 40, None, border, 7)


def alfombra_lana(c):
    # flecos laterales
    for y in range(142, 250, 18):
        c.line([(44, y), (24, y + 4)], TERRA, 7)
        c.line([(340, y), (360, y + 4)], TERRA, 7)
    # base arena tostada sólida: la crema anterior se perdía en suelo claro
    _rug_base(c, (240, 196, 150, 255), TERRA_D)
    # franjas tejidas
    lay = c.layer()
    for x, col in ((96, TERRA_D), (126, MENTA_D), (258, MENTA_D),
                   (288, TERRA_D)):
        lay.line([(x, 130), (x, 254)], rgba(col, 235), 12)
    c.paste_clipped(lay, [50, 130, 334, 254], 46)
    c.rr([42, 122, 342, 262], 52, None, INK, W)
    # rombo central
    c.poly([(192, 146), (240, 192), (192, 238), (144, 192)], TERRA)
    c.poly([(192, 166), (220, 192), (192, 218), (164, 192)], CREAM, INK, 5)
    c.circ(192, 192, 9, MENTA_D, None)


def alfombra_olas(c):
    # base cielo sólida, no azul casi blanco, para contrastar en suelo claro
    _rug_base(c, (126, 199, 242, 255), CIELO_D)
    lay = c.layer()
    rows = [(158, (92, 176, 232, 255)), (192, (70, 158, 220, 255)),
            (226, CIELO_D)]
    for y, col in rows:
        pts = []
        for x in range(30, 355, 6):
            pts.append((x, y + 13 * math.sin((x - 30) / 52 * math.pi)))
        lay.line(pts, col, 30)
        crest = [(x, yy - 13) for x, yy in pts]
        lay.line(crest, rgba(WHITE, 220), 7)
    c.paste_clipped(lay, [50, 130, 334, 254], 46)
    c.rr([42, 122, 342, 262], 52, None, INK, W)
    c.rr([60, 138, 324, 246], 40, None, rgba(WHITE, 200), 6)


def alfombra_flores(c):
    # base verde hierba suave sólida: la anterior era casi blanca
    _rug_base(c, (166, 219, 160, 255), LEAF_D)
    spots = [(104, 172, ROSA, SOL, 26), (168, 150, SOL, CORAL_D, 22),
             (238, 166, UVA, CREAM, 26), (296, 150, CORAL, SOL, 20),
             (130, 222, CIELO, CREAM, 22), (202, 214, ROSA, SOL, 28),
             (272, 222, SOL, CORAL_D, 22)]
    for x, y, petal, center, r in spots:
        c.flower(x, y, r, petal, center)
    for x, y, ang in ((140, 192, -50), (222, 190, 55), (300, 196, -40),
                      (92, 210, 45)):
        c.leaf(x, y, 30, 17, ang, LEAF, vein=False)


def alfombra_arcoiris(c):
    # semicírculo de bandas con base plana
    bands = [(CORAL_D, 150), ((245, 190, 70, 255), 126),
             ((92, 205, 158, 255), 102), ((105, 190, 242, 255), 78),
             ((176, 143, 242, 255), 54)]
    for col, r in bands:
        c.pieslice([192 - r, 252 - r, 192 + r, 252 + r], 180, 360, col)
    c.arc([42, 102, 342, 402], 180, 360, INK, W)
    c.line([(42, 252), (342, 252)], INK, W)
    # nubecitas en los extremos (blanco azulado, no blanco puro, para
    # que no se fundan con un suelo claro)
    for cx in (66, 318):
        for dx, dy, r in ((-26, 4, 22), (0, -10, 28), (26, 4, 22)):
            c.circ(cx + dx, 252 + dy, r, (226, 238, 252, 255), INK, 6)
        c.rr([cx - 44, 246, cx + 44, 278], 14, (226, 238, 252, 255),
             outline=None)
        c.line([(cx - 40, 276), (cx + 40, 276)], INK, 6)
    c.sparkle(192, 128, 14, SOL_D)


# =======================================================================
# ACCESORIOS
# =======================================================================
def acc_lazo(c):
    # cintas colgando
    c.smooth([(176, 206), (128, 252), (118, 318), (152, 300), (172, 322),
              (186, 252)], ROSA_D)
    c.smooth([(208, 206), (256, 252), (266, 318), (232, 300), (212, 322),
              (198, 252)], ROSA_D)
    # lazadas
    c.smooth([(186, 178), (118, 104), (62, 108), (54, 168), (88, 224),
              (160, 222), (188, 200)], ROSA)
    c.smooth([(198, 178), (266, 104), (322, 108), (330, 168), (296, 224),
              (224, 222), (196, 200)], ROSA)
    # pliegues
    c.line(catmull([(182, 188), (128, 152), (92, 150)]), rgba(ROSA_D, 170), 7)
    c.line(catmull([(202, 188), (256, 152), (292, 150)]), rgba(ROSA_D, 170), 7)
    for x, y in ((104, 128), (280, 128), (96, 196), (288, 196)):
        c.circ(x, y, 8, rgba(WHITE, 190), None)
    # nudo central
    c.rr([164, 152, 220, 222], 24, ROSA_D)
    c.circ(192, 187, 11, SOL, INK, 5)


def acc_gorra(c):
    # gorra de perfil: copa a la izquierda y visera hacia la derecha
    dome = [(178 + 118 * math.cos(math.radians(a)),
             246 - 142 * math.sin(math.radians(a)))
            for a in range(180, -1, -6)]
    c.poly(dome + [(296, 246), (60, 246)], CIELO)
    # costuras desde el botón
    for t in (-0.62, -0.2, 0.35):
        pts = bez((178, 108), (178 + t * 96, 136), (178 + t * 120, 190),
                  (178 + t * 122, 244))
        c.line(pts, rgba(CIELO_D, 170), 6)
    # banda inferior
    c.rr([60, 222, 296, 252], 14, CIELO_D)
    # visera ancha
    c.smooth([(256, 224), (326, 228), (358, 250), (338, 280),
              (262, 274), (248, 248)], CIELO_D)
    c.line(catmull([(272, 248), (318, 252), (342, 260)]),
           rgba(WHITE, 150), 6)
    c.circ(178, 104, 16, SOL)
    # parche de estrella
    c.circ(150, 182, 34, CREAM)
    c.star(150, 182, 22, SOL_D, outline=None)


def acc_gafas(c):
    # patillas cortas hacia los lados
    c.line([(62, 158), (38, 146)], INK, 15)
    c.line([(322, 158), (346, 146)], INK, 15)
    # montura
    c.rr([52, 132, 182, 256], 44, CORAL_D)
    c.rr([202, 132, 332, 256], 44, CORAL_D)
    # cristales oscuros
    c.rr([68, 148, 166, 240], 34, (52, 58, 84, 255), outline=None)
    c.rr([218, 148, 316, 240], 34, (52, 58, 84, 255), outline=None)
    # brillos
    for x in (92, 242):
        c.line([(x, 226), (x + 34, 162)], rgba(WHITE, 190), 13)
        c.line([(x + 34, 228), (x + 56, 186)], rgba(CIELO, 170), 9)
    # puente
    c.arc([168, 140, 216, 196], 200, 340, INK, 13)
    c.circ(192, 146, 9, SOL, INK, 4)


def acc_bufanda(c):
    # colas colgando (detrás del aro)
    for cx, ang in ((140, 6), (246, -6)):
        tail = rot_rect(cx, 256, 74, 138, ang)
        c.poly(tail, MENTA)
        for i, dy in enumerate((-38, -6, 26)):
            a = math.radians(ang)
            p0 = (cx - 34 * math.cos(a) - dy * math.sin(a),
                  256 - 34 * math.sin(a) + dy * math.cos(a))
            p1 = (cx + 34 * math.cos(a) - dy * math.sin(a),
                  256 + 34 * math.sin(a) + dy * math.cos(a))
            c.line([p0, p1], CREAM if i % 2 == 0 else MENTA_D, 13)
        # flecos
        for dx in (-26, -9, 9, 26):
            a = math.radians(ang)
            bx = cx + dx * math.cos(a) - 69 * math.sin(a)
            by = 256 + dx * math.sin(a) + 69 * math.cos(a)
            c.line([(bx, by), (bx, by + 24)], MENTA_D, 8)
    # aro del cuello (elipse con hueco)
    lay = c.layer()
    lay.ell([62, 66, 322, 226], MENTA)
    mask = Image.new("L", lay.img.size, 0)
    ImageDraw.Draw(mask).ellipse(
        [112 * SS, 104 * SS, 272 * SS, 188 * SS], fill=255)
    alpha = Image.composite(Image.new("L", lay.img.size, 0),
                            lay.img.getchannel("A"), mask)
    lay.img.putalpha(alpha)
    c.composite(lay)
    c.ell([62, 66, 322, 226], None, INK, W)
    c.ell([112, 104, 272, 188], None, INK, 6)
    # rayas del aro
    for x in (96, 288):
        c.line([(x, 96), (x - 8, 196)], rgba(CREAM, 220), 14)
    c.line([(150, 76), (146, 104)], rgba(CREAM, 220), 14)
    c.line([(238, 76), (242, 104)], rgba(CREAM, 220), 14)
    c.ell([62, 66, 322, 226], None, INK, W)
    c.ell([112, 104, 272, 188], None, INK, 6)


def acc_corona(c):
    # puntas
    body = [(76, 292), (66, 138), (140, 208), (192, 104), (244, 208),
            (318, 138), (308, 292)]
    c.poly(body, SOL)
    # sombreado suave
    c.poly([(76, 292), (66, 138), (140, 208), (150, 292)],
           rgba(SOL_D, 70), outline=None)
    c.poly(body, None, INK, W)
    # bolitas de las puntas
    for x, y in ((66, 128), (192, 92), (318, 128)):
        c.circ(x, y, 19, SOL)
        c.circ(x - 6, y - 6, 6, rgba(WHITE, 200), None)
    # joyas
    c.smooth([(192, 176), (218, 210), (192, 246), (166, 210)], ROSA_D)
    c.circ(192, 211, 9, rgba(WHITE, 200), None)
    c.circ(116, 238, 16, CIELO_D)
    c.circ(268, 238, 16, MENTA_D)
    # banda inferior
    c.rr([68, 276, 316, 326], 20, SOL_D)
    for x in (116, 154, 192, 230, 268):
        c.circ(x, 301, 10, CREAM, INK, 4)
    c.sparkle(96, 84, 13, SOL_D)
    c.sparkle(292, 76, 11, SOL_D)


def acc_flor(c):
    # hojas traseras asomando por abajo
    c.leaf(198, 252, 132, 68, 122, LEAF)
    c.leaf(186, 258, 118, 60, -122, LEAF_D)
    # pétalos grandes
    c.flower(192, 172, 120, ROSA, SOL, n=6, dots=False)
    # pétalos interiores
    c.flower(192, 172, 68, (255, 205, 230, 255), SOL, n=6, rot=-60,
             dots=False)
    for x, y in ((174, 160), (206, 154), (192, 188)):
        c.circ(x, y, 6, rgba(SOL_D, 200), None)


DECOR = [
    ("mueble-banquito", "Banquito de madera", mueble_banquito),
    ("mueble-sillon", "Sillón de lectura", mueble_sillon),
    ("mueble-estanteria", "Estantería de cuentos", mueble_estanteria),
    ("mueble-escritorio", "Escritorio redondo", mueble_escritorio),
    ("luz-velita", "Velita tranquila", luz_velita),
    ("luz-lampara-papel", "Lámpara de papel", luz_lampara_papel),
    ("luz-guirnalda", "Guirnalda de luces", luz_guirnalda),
    ("luz-farolito-luna", "Farolito de luna", luz_farolito_luna),
    ("lampara-pie", "Lámpara de pie", lampara_pie),
    ("planta-brote", "Brote en maceta", planta_brote),
    ("planta-helecho", "Helecho frondoso", planta_helecho),
    ("planta-flores", "Maceta de flores", planta_flores),
    ("planta-olivo", "Olivo en miniatura", planta_olivo),
    ("cuadro-hoja", "Cuadro de una hoja", cuadro_hoja),
    ("cuadro-sol", "Cuadro del sol naciente", cuadro_sol),
    ("cuadro-rio", "Mapa del río", cuadro_rio),
    ("cuadro-cometa", "Cuadro del cometa", cuadro_cometa),
    ("alfombra-lana", "Alfombra de lana", alfombra_lana),
    ("alfombra-olas", "Alfombra de olas", alfombra_olas),
    ("alfombra-flores", "Alfombra de flores", alfombra_flores),
    ("alfombra-arcoiris", "Alfombra arcoíris", alfombra_arcoiris),
]
ACCESSORIES = [
    ("lazo", "Lazo", acc_lazo),
    ("gorra", "Gorra", acc_gorra),
    ("gafas", "Gafas de sol", acc_gafas),
    ("bufanda", "Bufanda", acc_bufanda),
    ("corona", "Corona", acc_corona),
    ("flor", "Flor", acc_flor),
]


def render(fn):
    c = C()
    fn(c)
    return c.img.resize((SIZE, SIZE), Image.LANCZOS)


def generate():
    written = []
    for folder, items in (("assets/decor", DECOR),
                          ("assets/accesorios", ACCESSORIES)):
        out_dir = os.path.join(ROOT, folder)
        os.makedirs(out_dir, exist_ok=True)
        for item_id, _name, fn in items:
            path = os.path.join(out_dir, item_id + ".png")
            render(fn).save(path, optimize=True)
            written.append(path)
    return written


def verify():
    problems = []
    total = 0
    rows = []
    for folder, items in (("assets/decor", DECOR),
                          ("assets/accesorios", ACCESSORIES)):
        for item_id, _name, _fn in items:
            path = os.path.join(ROOT, folder, item_id + ".png")
            if not os.path.isfile(path):
                problems.append(f"falta {path}")
                continue
            size = os.path.getsize(path)
            total += size
            img = Image.open(path)
            if img.size != (SIZE, SIZE):
                problems.append(f"{item_id}: tamaño {img.size}")
            if img.mode != "RGBA" or "A" not in img.getbands():
                problems.append(f"{item_id}: sin canal alfa ({img.mode})")
                continue
            alpha = img.getchannel("A")
            corners = [alpha.getpixel(p) for p in
                       ((0, 0), (SIZE - 1, 0), (0, SIZE - 1),
                        (SIZE - 1, SIZE - 1))]
            if any(a != 0 for a in corners):
                problems.append(f"{item_id}: esquinas no transparentes {corners}")
            bbox = alpha.point(lambda a: 255 if a > 10 else 0).getbbox()
            if bbox is None:
                problems.append(f"{item_id}: imagen vacía")
                continue
            rows.append((item_id, size, bbox))
    for item_id, size, bbox in rows:
        print(f"{item_id:24s} {size / 1024:6.1f} KB  caja={bbox} "
              f"ancho={100 * (bbox[2] - bbox[0]) / SIZE:.0f}% "
              f"alto={100 * (bbox[3] - bbox[1]) / SIZE:.0f}%")
    print(f"Total: {len(rows)} PNG, {total / 1024:.1f} KB "
          f"({total / 1024 / 1024:.2f} MB)")
    if total > 1_500_000:
        problems.append("peso total por encima de 1,5 MB")
    if problems:
        print("PROBLEMAS:")
        for p in problems:
            print(" -", p)
        return 1
    print(f"Verificación correcta: {len(rows)} PNG 384x384 con alfa y "
          "esquinas transparentes.")
    return 0


def contact_sheet(path):
    items = [(os.path.join(ROOT, "assets/decor", i + ".png"), name)
             for i, name, _ in DECOR]
    items += [(os.path.join(ROOT, "assets/accesorios", i + ".png"), name)
              for i, name, _ in ACCESSORIES]
    cols, cell_w, cell_h, header = 5, 264, 292, 76
    rows = math.ceil(len(items) / cols)
    sheet = Image.new("RGB", (cols * cell_w, header + rows * cell_h),
                      (250, 246, 238))
    d = ImageDraw.Draw(sheet)
    font_paths = ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
                  "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]
    font_path = next((p for p in font_paths if os.path.isfile(p)), None)

    def font(size):
        return (ImageFont.truetype(font_path, size) if font_path
                else ImageFont.load_default())

    d.text((24, 16), "Cascarín · Hoja de contacto del arte PNG",
           font=font(30), fill=(74, 58, 72))
    d.text((24, 50), f"{len(DECOR)} piezas de decoración y "
           f"{len(ACCESSORIES)} accesorios, "
           "sobre fondo claro y oscuro alterno",
           font=font(17), fill=(120, 105, 118))
    for idx, (img_path, name) in enumerate(items):
        r, col = divmod(idx, cols)
        x, y = col * cell_w, header + r * cell_h
        dark = (r + col) % 2 == 1
        d.rectangle([x, y, x + cell_w - 1, y + cell_h - 1],
                    fill=(46, 52, 72) if dark else (255, 248, 236))
        art = Image.open(img_path).resize((216, 216), Image.LANCZOS)
        sheet.paste(art, (x + (cell_w - 216) // 2, y + 10), art)
        size = 20
        while size > 12 and d.textlength(name, font=font(size)) > cell_w - 18:
            size -= 1
        tw = d.textlength(name, font=font(size))
        d.text((x + (cell_w - tw) / 2, y + cell_h - 46), name,
               font=font(size),
               fill=(255, 246, 224) if dark else (74, 58, 72))
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    sheet.save(path, optimize=True)
    print(f"Hoja de contacto: {path} ({sheet.size[0]}x{sheet.size[1]})")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", action="store_true",
                        help="comprueba los PNG tras generarlos")
    parser.add_argument("--contact-sheet", metavar="RUTA",
                        help="genera además la hoja de contacto en RUTA")
    args = parser.parse_args(argv)
    written = generate()
    print(f"Generados {len(written)} PNG.")
    if args.contact_sheet:
        contact_sheet(args.contact_sheet)
    if args.verify:
        return verify()
    return 0


if __name__ == "__main__":
    sys.exit(main())
