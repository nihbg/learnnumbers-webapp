"""Generate PWA icons: black background, bright dots motif (spec §9).

Usage: python3 tools/generate-icons.py
Outputs icons/icon-192.png, icons/icon-512.png, icons/icon-maskable-512.png,
icons/apple-touch-icon.png
"""
import math
import pathlib
from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "icons"
OUT.mkdir(exist_ok=True)

# (hue, saturation-ish RGB) palette — bright, distinct
DOT_COLORS = [(255, 85, 85), (85, 220, 110), (80, 160, 255),
              (255, 215, 70), (220, 110, 255), (255, 150, 60)]

def make_icon(size, maskable=False):
    img = Image.new("RGB", (size, size), (0, 0, 0))
    draw = ImageDraw.Draw(img)
    # Keypad hint: a 3x4 grid of soft squares in the lower area (non-maskable only)
    if not maskable:
        cell = size * 0.14
        x0, y0 = size * 0.18, size * 0.62
        for row in range(2):
            for col in range(3):
                draw.rounded_rectangle(
                    [x0 + col * (cell + size * 0.04), y0 + row * (cell + size * 0.04),
                     x0 + col * (cell + size * 0.04) + cell,
                     y0 + row * (cell + size * 0.04) + cell],
                    radius=size * 0.03, fill=(245, 239, 224))
    # Dots: five bright circles in the upper 55%, fully inside, non-overlapping.
    # Positions are fixed fractions so they never overlap at any size.
    positions = [(0.30, 0.22), (0.62, 0.18), (0.48, 0.38),
                 (0.24, 0.44), (0.72, 0.40)]
    r = size * 0.085 if not maskable else size * 0.07
    for (fx, fy), color in zip(positions, DOT_COLORS):
        draw.ellipse([fx * size - r, fy * size - r, fx * size + r, fy * size + r],
                     fill=color, outline=tuple(max(0, c - 60) for c in color), width=max(2, size // 64))
    return img

for name, size, maskable in [
    ("icon-192.png", 192, False),
    ("icon-512.png", 512, False),
    ("icon-maskable-512.png", 512, True),
    ("apple-touch-icon.png", 180, False),
]:
    make_icon(size, maskable).save(OUT / name)
    print(f"wrote icons/{name}")
