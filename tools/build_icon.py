#!/usr/bin/env python3
"""由 16×16 像素圖產生網站圖示。需要 Pillow。用法：python3 tools/build_icon.py"""
from pathlib import Path
from PIL import Image

ART = """
....dddddddd....
..ddhHhhhHhhdd..
.dhhHHhhHHmhhhd.
.dhHHhhHHhmhHhd.
dhhHhhHHhhhmhHhd
dhHHhhHHhhmsmhhd
dhHhhhHhhhmsshhd
dhHhhHHhhmeeeehd
dhhhhHhhhmwbehhd
dhhmhhhmhswbshhd
dhmssssssssssmhd
dhmsrsskkssrsmhd
hhdmssssssssmdhh
mhd.dlgyyglld.hm
.d.nlllgglllnnd.
..nnnll..llnnn..
""".split()
COLOR = {"d": "1f5a78", "m": "3a93b1", "h": "63c3d6", "H": "a5e8ec", "s": "fde5d8", "r": "f2a09c", "k": "a8485a",
         "e": "152a45", "b": "2f7fae", "w": "fbf8f7", "l": "bccb3a", "g": "b9862f", "y": "f3cf68", "n": "34435f"}
OUT = Path(__file__).resolve().parent.parent / "assets" / "img"

assert len(ART) == 16 and all(len(r) == 16 for r in ART), "圖必須是 16×16"
img = Image.new("RGBA", (16, 16))
for y, row in enumerate(ART):
    for x, c in enumerate(row):
        if c != ".":
            img.putpixel((x, y), tuple(bytes.fromhex(COLOR[c])) + (255,))
for n in (16, 32, 48):
    img.resize((n, n), Image.NEAREST).save(OUT / f"favicon-{n}.png", optimize=True)
big = Image.new("RGBA", (180, 180), "#14181d")  # 主畫面圖示不支援透明
art = img.resize((160, 160), Image.NEAREST)
big.paste(art, (10, 10), art)
big.convert("RGB").save(OUT / "favicon-180.png", optimize=True)
