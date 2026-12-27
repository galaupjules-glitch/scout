#!/usr/bin/env python3
"""Dessine l'icône de l'app Upscaler (inspirée du logo Vexa) : fond crème,
V bleu pétrole dont la branche droite devient une flèche montante
(= agrandir / améliorer), et des coins de cadre qui s'élargissent.
Usage : python3 icone.py sortie.png  (1024×1024)"""
import math
import sys
from PIL import Image, ImageDraw, ImageFilter

S = 4                      # sur-échantillonnage pour des bords nets
T = 1024 * S
CREME = (244, 241, 234, 255)
BLEU = (2, 63, 86, 255)
BLEU_DOUX = (2, 63, 86, 110)


def p(x, y):
    return (x * S, y * S)


def icone():
    img = Image.new("RGBA", (T, T), (0, 0, 0, 0))

    # ombre douce + carré arrondi façon macOS (824 px sur une grille de 1024)
    ombre = Image.new("RGBA", (T, T), (0, 0, 0, 0))
    ImageDraw.Draw(ombre).rounded_rectangle([*p(100, 112), *p(924, 936)], radius=185 * S, fill=(0, 0, 0, 90))
    img = Image.alpha_composite(img, ombre.filter(ImageFilter.GaussianBlur(14 * S)))
    fond = Image.new("RGBA", (T, T), (0, 0, 0, 0))
    ImageDraw.Draw(fond).rounded_rectangle([*p(100, 100), *p(924, 924)], radius=185 * S, fill=CREME)
    img = Image.alpha_composite(img, fond)

    d = ImageDraw.Draw(img)

    # coins de cadre (résolution qui s'agrandit)
    calque = Image.new("RGBA", (T, T), (0, 0, 0, 0))
    dc = ImageDraw.Draw(calque)
    m, l, e = 178, 92, 22      # marge, longueur, épaisseur
    for (x, y, sx, sy) in [(m, m, 1, 1), (1024 - m, m, -1, 1), (m, 1024 - m, 1, -1), (1024 - m, 1024 - m, -1, -1)]:
        dc.rectangle([*p(min(x, x + sx * l), min(y, y + sy * e)), *p(max(x, x + sx * l), max(y, y + sy * e))], fill=BLEU_DOUX)
        dc.rectangle([*p(min(x, x + sx * e), min(y, y + sy * l)), *p(max(x, x + sx * e), max(y, y + sy * l))], fill=BLEU_DOUX)
    img = Image.alpha_composite(img, calque)
    d = ImageDraw.Draw(img)

    # le V, repris des proportions du logo Vexa, réduit et centré
    k = 0.78
    ox, oy = 512 - 492 * k, 512 - 485 * k
    q = lambda x, y: p(ox + x * k, oy + y * k)
    d.polygon([q(145, 288), q(365, 288), q(603, 672), q(543, 778), q(445, 778)], fill=BLEU)

    # branche droite du logo, prolongée en flèche qui monte (= agrandir).
    # Le bas garde la coupe du logo (parallèle à la branche gauche, avec le
    # même espace crème entre les deux).
    ux, uy = 0.522, -0.853          # direction de la branche droite
    nx, ny = -uy, ux                # perpendiculaire
    cx, cy = 576.5, 541.5           # milieu de la coupe du bas
    hw, lb, hh, hl = 90, 235, 165, 175
    tx, ty = cx + ux * lb, cy + uy * lb
    d.polygon([q(523, 455), q(630, 628), q(tx + nx * hw, ty + ny * hw), q(tx - nx * hw, ty - ny * hw)], fill=BLEU)
    d.polygon([q(tx + nx * hh, ty + ny * hh), q(tx + ux * hl, ty + uy * hl), q(tx - nx * hh, ty - ny * hh)], fill=BLEU)

    return img.resize((1024, 1024), Image.LANCZOS)


if __name__ == "__main__":
    icone().save(sys.argv[1] if len(sys.argv) > 1 else "icone.png")
