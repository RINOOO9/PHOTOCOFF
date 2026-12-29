"""Gambar kecil tiap frame untuk kartu pilihan: public/thumbs/<nama frame>.webp.

Jalankan setelah make_frames.py atau setiap ada frame baru:
    python scripts/make_thumbs.py
"""
from pathlib import Path

from PIL import Image

PUBLIC = Path(__file__).resolve().parent.parent / "public"
OUT = PUBLIC / "thumbs"
OUT.mkdir(exist_ok=True)

for path in sorted(PUBLIC.glob("frame[34]_*.webp")):
    out = OUT / path.name
    Image.open(path).convert("RGBA").resize((440, 660), Image.LANCZOS).save(out, "WEBP", quality=78, alpha_quality=90, method=6)
    print(f"{out.name}: {out.stat().st_size // 1024} KB")
