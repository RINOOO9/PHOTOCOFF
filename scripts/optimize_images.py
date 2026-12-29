"""Buat versi WebP ringan dari gambar asli di public/.

Jalankan ulang setelah menambah/mengganti gambar (butuh: pip install pillow numpy):
    python scripts/optimize_images.py

- frame*_*.png      -> area hijau dibuat transparan di sini, bukan lagi di browser
- bghomepage_*      -> diperkecil sesuai ukuran kotak di landing
- bg_landingpage    -> versi biasa + versi "soft" (sudah dicampur dengan warna silk)
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

PUBLIC = Path(__file__).resolve().parent.parent / "public"
SILK = np.array([0xF8, 0xE5, 0xD7]) / 255


def load(path, mode="RGB"):
    return ImageOps.exif_transpose(Image.open(path)).convert(mode)


def save(img, name, **options):
    out = PUBLIC / f"{name}.webp"
    img.save(out, "WEBP", method=6, **options)
    print(f"{out.name}: {img.size[0]}x{img.size[1]}, {out.stat().st_size // 1024} KB")


for path in sorted(PUBLIC.glob("frame[0-9]*_*.png")):
    px = np.asarray(load(path, "RGBA")).astype(float)
    r, g, b = px[..., 0], px[..., 1], px[..., 2]
    green = (g > 100) & (g > r * 1.1) & (g > b + 15)
    greenness = np.minimum(1, (g - np.maximum(r, b)) / 80)
    px[..., 3] = np.where(green, np.round(px[..., 3] * (1 - greenness)), px[..., 3])
    save(Image.fromarray(px.astype(np.uint8), "RGBA"), path.stem, quality=92, alpha_quality=100)

for path in sorted(PUBLIC.glob("bghomepage_*.jpeg")):
    img = load(path)
    img.thumbnail((480, 720), Image.LANCZOS)
    save(img, path.stem, quality=80)

background = load(PUBLIC / "bg_landingpage.png")
background.thumbnail((1920, 1920), Image.LANCZOS)
save(background, "bg_landingpage", quality=82)

# Sama dengan CSS "opacity-40 mix-blend-overlay" di atas bg-silk (semua kanal silk > 0.5)
overlay = 1 - 2 * (1 - SILK) * (1 - np.asarray(background) / 255)
soft = SILK * 0.6 + overlay * 0.4
save(Image.fromarray(np.round(soft * 255).astype(np.uint8)), "bg_soft", quality=85)


# Potongan dari bg_landingpage untuk layar HP dan hiasan kartu
source = load(PUBLIC / "bg_landingpage.png")
source = source.resize((1920, round(source.height * 1920 / source.width)), Image.LANCZOS)


def paste_soft(canvas, box, scale, corner, fade):
    """Tempel potongan kain; sisi yang disebut di `fade` memudar ke kertas."""
    piece = source.crop(box)
    piece = piece.resize((round(piece.width * scale), round(piece.height * scale)), Image.LANCZOS)
    w, h = piece.size
    x, y = np.arange(w), np.arange(h)
    edge = 36
    mx = np.ones(w)
    my = np.ones(h)
    if "l" in fade: mx = np.minimum(mx, x / edge)
    if "r" in fade: mx = np.minimum(mx, (w - 1 - x) / edge)
    if "t" in fade: my = np.minimum(my, y / edge)
    if "b" in fade: my = np.minimum(my, (h - 1 - y) / edge)
    mask = Image.fromarray((np.clip(np.outer(my, mx), 0, 1) * 255).astype(np.uint8))
    left = corner[0] if corner[0] >= 0 else canvas.width - w
    top = corner[1] if corner[1] >= 0 else canvas.height - h
    canvas.paste(piece, (left, top), mask)


mobile = source.crop((700, 200, 1234, 1150)).resize((1080, 1920), Image.LANCZOS)
paste_soft(mobile, (975, 0, 1920, 720), 0.62, (-1, 0), "lb")
paste_soft(mobile, (0, 625, 960, 1357), 0.62, (0, -1), "tr")
paste_soft(mobile, (20, 45, 380, 200), 1.15, (24, 40), "lrtb")
save(mobile, "bg_landingpage_mobile", quality=80)

save(source.crop((514, 1236, 771, 1357)), "plaid_band", quality=82)
