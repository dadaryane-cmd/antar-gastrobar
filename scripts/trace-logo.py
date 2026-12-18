"""Trace the owner's raster logo into vector SVGs.

Run:  python3 scripts/trace-logo.py   (needs Pillow and the potrace CLI)
Input:  src/brand/antar-logo-source.png  (gold on forest green, 1080x1080)
Output: src/assets/brand/{logo,mark,wordmark,name}-{gold,forest,cream}.svg,
        logo-512.png (structured data) and apple-touch-icon.png
Replace the source PNG with the designer's own vector file when there is one.
"""
import re, subprocess, tempfile
from pathlib import Path
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src/brand/antar-logo-source.png"
OUT = ROOT / "src/assets/brand"
S = 4  # upscale before tracing for smoother curves
BG, GOLD = (9, 37, 23), (223, 183, 111)
COLORS = {"gold": "#E8CC6B", "forest": "#0A3D2A", "cream": "#F5E7D3"}
# Regions of the 1080px source: the three trees, ANTAR, and the GASTROBAR line.
REGIONS = {"trees": (300, 150, 780, 520), "antar": (90, 525, 990, 730), "gastro": (95, 750, 985, 845)}
VIEWS = {  # x, y, w, h in source pixels
    "logo": ((100, 160, 882, 680), ["trees", "antar", "gastro"]),
    "mark": ((318, 160, 446, 352), ["trees"]),
    "wordmark": ((100, 535, 882, 302), ["antar", "gastro"]),
    "name": ((100, 535, 882, 186), ["antar"]),
}

im = Image.open(SRC).convert("RGB")
den = sum((g - b) ** 2 for g, b in zip(GOLD, BG))
mask = Image.new("L", im.size)
mask.putdata([max(0, min(255, int(255 * sum((p[i] - BG[i]) * (GOLD[i] - BG[i]) for i in range(3)) / den)))
              for p in im.getdata()])

groups = {}
with tempfile.TemporaryDirectory() as tmp:
    for name, (x0, y0, x1, y1) in REGIONS.items():
        w, h = x1 - x0, y1 - y0
        crop = mask.crop((x0, y0, x1, y1)).resize((w * S, h * S), Image.BICUBIC).filter(ImageFilter.GaussianBlur(1.2))
        pbm = Path(tmp) / f"{name}.pbm"
        crop.point(lambda v: 0 if v > 128 else 255).convert("1").save(pbm)
        svg = subprocess.run(["potrace", str(pbm), "-b", "svg", "-t", "20", "-O", "0.4", "-a", "1.0", "-o", "-"],
                             capture_output=True, text=True, check=True).stdout
        paths = " ".join(re.sub(r"\s+", " ", d) for d in re.findall(r'<path d="([^"]+)"', svg))
        k = 0.1 / S  # potrace writes 10x units, flipped vertically
        groups[name] = f'<path transform="matrix({k} 0 0 {-k} {x0} {y1})" d="{paths}"/>'

for view, ((x, y, w, h), parts) in VIEWS.items():
    for cname, color in COLORS.items():
        body = "".join(groups[p] for p in parts)
        (OUT / f"{view}-{cname}.svg").write_text(
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x} {y} {w} {h}" fill="{color}">'
            f'<title>Antar Gastrobar</title>{body}</svg>\n')
# Raster copies: the full square logo for structured data, the trees for the iOS home screen.
src = Image.open(SRC).convert("RGB")
src.resize((512, 512), Image.LANCZOS).save(OUT / "logo-512.png", optimize=True)
x, y, w, h = VIEWS["mark"][0]
side = int(max(w, h) * 1.4)
icon = Image.new("RGB", (side, side), BG)  # flat background: the photo's own has a faint vignette
icon.paste(Image.new("RGB", (w, h), GOLD), ((side - w) // 2, (side - h) // 2), mask.crop((x, y, x + w, y + h)))
icon.resize((180, 180), Image.LANCZOS).save(OUT / "apple-touch-icon.png", optimize=True)
print("wrote", sorted(p.name for p in OUT.glob("*.svg")))
