"""Génère les fichiers du logo Aulora (SVG, PNG, favicon, icônes d'application).
Usage : python3 tools/generate_brand.py  (depuis le dossier Aulora)"""
import math, os, io
import cairosvg
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BR = os.path.join(ROOT, "branding")
PUB = os.path.join(ROOT, "application", "public")
APP = os.path.join(ROOT, "application", "app")

DARK_BLUE, ORANGE, SKY, GREY, BLACK = "#223D4D", "#FF7F2D", "#55C5F0", "#EBECF0", "#000000"

def arc(cx, cy, r, a0, a1):
    x0, y0 = cx + r*math.cos(math.radians(a0)), cy + r*math.sin(math.radians(a0))
    x1, y1 = cx + r*math.cos(math.radians(a1)), cy + r*math.sin(math.radians(a1))
    return f"M{x0:.2f} {y0:.2f}A{r} {r} 0 0 1 {x1:.2f} {y1:.2f}"

def mark(inner, outer, sun=ORANGE):
    # Deux gradins (la classe, l'amphithéâtre) et un soleil levant (l'aube, l'idée qui émerge).
    cx, cy = 32, 28
    return "\n  ".join([
        f'<path d="{arc(cx, cy, 24, 18, 162)}" fill="none" stroke="{outer}" stroke-width="6" stroke-linecap="round"/>',
        f'<path d="{arc(cx, cy, 15, 18, 162)}" fill="none" stroke="{inner}" stroke-width="6" stroke-linecap="round"/>',
        f'<circle cx="{cx}" cy="{cy-2}" r="8.5" fill="{sun}"/>',
    ])

def svg(inner, bg=None, rx=14, view="0 0 64 64"):
    b = f'<rect width="64" height="64" rx="{rx}" fill="{bg}"/>\n  ' if bg else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view}" role="img" aria-label="Aulora">\n  {b}{inner}\n</svg>\n'

LIGHT = svg(mark(SKY, DARK_BLUE))            # sur fond clair
DARK = svg(mark(GREY, SKY))                  # sur fond sombre
ICON = svg(mark(GREY, SKY), bg=DARK_BLUE)    # icône d'application
ICON_SQUARE = svg(mark(GREY, SKY), bg=DARK_BLUE, rx=0)  # pour iOS (coins arrondis par le système)
# Icône "maskable" : marque réduite dans la zone de sécurité (80 %).
MASKABLE = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="%s"/>'
            '<g transform="translate(6.4 6.4) scale(0.8)">%s</g></svg>') % (DARK_BLUE, mark(GREY, SKY))

def png(svg_text, size):
    return Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg_text.encode(), output_width=size, output_height=size))).convert("RGBA")

def save(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    mode = "wb" if isinstance(data, bytes) else "w"
    with open(path, mode) as f:
        f.write(data)

def main():
    save(f"{BR}/logo.svg", LIGHT)
    save(f"{BR}/logo-dark.svg", DARK)
    save(f"{BR}/app-icon.svg", ICON)
    png(LIGHT, 1024).save(f"{BR}/logo.png")
    png(DARK, 1024).save(f"{BR}/logo-dark.png")
    png(ICON, 1024).save(f"{BR}/app-icon-1024.png")
    fav = f"{BR}/favicon"
    save(f"{fav}/favicon.svg", ICON)
    for s in (16, 32, 48):
        png(ICON, s).save(f"{fav}/favicon-{s}.png")
    png(ICON, 256).save(f"{fav}/favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    png(ICON_SQUARE, 180).save(f"{fav}/apple-touch-icon.png")
    png(ICON, 192).save(f"{fav}/icon-192.png")
    png(ICON, 512).save(f"{fav}/icon-512.png")
    png(MASKABLE, 512).save(f"{fav}/icon-maskable-512.png")

    # Copie dans l'application Next.js
    save(f"{PUB}/brand/logo.svg", LIGHT)
    save(f"{PUB}/brand/logo-dark.svg", DARK)
    png(LIGHT, 256).save(f"{PUB}/brand/logo-mark.png")
    png(DARK, 256).save(f"{PUB}/brand/logo-mark-dark.png")  # en-tête sombre des PDF
    for name in ("icon-192.png", "icon-512.png", "icon-maskable-512.png"):
        with open(f"{fav}/{name}", "rb") as f:
            save(f"{PUB}/{name}", f.read())
    with open(f"{fav}/favicon.ico", "rb") as f:
        save(f"{APP}/favicon.ico", f.read())
    save(f"{APP}/icon.svg", ICON)
    with open(f"{fav}/apple-touch-icon.png", "rb") as f:
        save(f"{APP}/apple-icon.png", f.read())
    print("Fichiers de marque générés.")

if __name__ == "__main__":
    main()
