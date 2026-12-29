"""Gambar frame khas PHOTOCOFF: denim, kotak-kotak (gingham), dan bintang.

Tiap motif dibuat untuk 3 foto dan 4 foto (kotak dan oval), 1200x1800 px, dua strip.
Jalankan ulang setelah mengubah desain (butuh: npm install, pip install pillow numpy scipy):
    python scripts/make_frames.py [folder tujuan]

LAYOUT harus sama dengan STRIP_LAYOUTS di src/utils/frameUtils.js.
"""
import io
import math
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont
from scipy.ndimage import gaussian_filter

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "public"
FONT = (ROOT / "node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2").read_bytes()

S = 2  # digambar 2x lebih besar lalu diperkecil supaya tepinya halus
W, H, STRIP = 1200, 1800, 600
LAYOUT = {
    3: {"width": 480, "ratio": (33.75 * 1200) / (19.67 * 1800), "top": 204, "gap": 52},
    4: {"width": 496, "ratio": (42.17 * 1200) / (16.28 * 1800), "top": 214, "gap": 58},
}

STAR = (156, 18, 48)
DENIM = (52, 66, 118)
FLAX = (233, 218, 189)
CREAM = (250, 243, 230)
GOLD = (226, 160, 74)
rng = np.random.default_rng(7)


# --- Kain -------------------------------------------------------------------
def noise(w, h, sigma):
    n = gaussian_filter(rng.standard_normal((h, w)), sigma, mode="wrap")
    return n / n.std()


def blotch(w, h, sigma):
    """Noda warna yang lebar; dihitung kecil lalu diperbesar supaya cepat."""
    small = Image.fromarray(noise(w // 16, h // 16, sigma / 16).astype(np.float32))
    return np.asarray(small.resize((w, h), Image.BICUBIC))


def cloth(color, w=W * S, h=H * S, weave=5, fuzz=4, wash=5):
    """Kain polos: benang tegak dan mendatar, serat halus, dan warna tidak rata."""
    y, x = np.mgrid[0:h, 0:w]
    shade = weave * np.where((x // 3 + y // 3) % 2, 1, -1) * 0.5
    shade = shade + fuzz * noise(w, h, (0.5, 5)) * 0.5 + fuzz * noise(w, h, (5, 0.5)) * 0.5 + wash * blotch(w, h, 90)
    return np.asarray(color, float) + shade[..., None]


def denim_cloth(color=DENIM):
    """Denim: garis miring khas twill dengan bintik benang putih."""
    w, h = W * S, H * S
    y, x = np.mgrid[0:h, 0:w]
    twill = np.sin((x + y) * 2 * np.pi / 9)
    shade = 11 * twill + 9 * noise(w, h, (7, 0.6)) + 5 * noise(w, h, (0.6, 4)) + 9 * blotch(w, h, 130)
    flecks = np.clip(noise(w, h, (3, 0.7)) - 1.5, 0, 1.5) * 26
    return np.asarray(color, float) + (shade + flecks)[..., None]


def gingham_cloth(color=STAR, base=CREAM, cell=50):
    """Kotak-kotak: garis tegak dan mendatar yang menggelap di persilangannya."""
    w, h, c = W * S, H * S, cell * S
    y, x = np.mgrid[0:h, 0:w]
    amount = ((x + c // 2) // c % 2 * 0.5 + (y + c // 2) // c % 2 * 0.5)
    # Persilangan setengah warna ditenun miring, seperti gingham asli
    amount = amount + np.where(amount == 0.5, 0.07 * np.sign(np.sin((x + y) * 2 * np.pi / 8)), 0)
    amount = np.clip(amount, 0, 1)[..., None]
    return cloth((0, 0, 0), wash=3) + np.asarray(base, float) * (1 - amount) + np.asarray(color, float) * amount


def to_image(arr):
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB")


# --- Bentuk (titik-titik garis luar, satuan piksel cetakan) -----------------
def rect_path(x, y, w, h, r):
    pts = []
    for cx, cy, start in ((x + w - r, y + r, -90), (x + w - r, y + h - r, 0), (x + r, y + h - r, 90), (x + r, y + r, 180)):
        pts += [(cx + r * math.cos(math.radians(start + a)), cy + r * math.sin(math.radians(start + a))) for a in range(0, 91, 6)]
    return pts


def oval_path(x, y, w, h):
    return [(x + w / 2 + w / 2 * math.cos(t), y + h / 2 + h / 2 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 181)[:-1]]


def star_path(cx, cy, r, turn=0, inner=0.5):
    """Bintang bersudut tumpul, seperti bintang kain di landing page."""
    corners = []
    for i in range(10):
        a = math.radians(turn - 90 + i * 36)
        rad = r if i % 2 == 0 else r * inner
        corners.append((cx + rad * math.cos(a), cy + rad * math.sin(a)))
    pts = []
    for i, p in enumerate(corners):
        before, after = corners[i - 1], corners[(i + 1) % 10]
        k = 0.13 if i % 2 == 0 else 0.06
        a = [p[j] + (before[j] - p[j]) * k for j in (0, 1)]
        b = [p[j] + (after[j] - p[j]) * k for j in (0, 1)]
        for t in np.linspace(0, 1, 7):
            pts.append(tuple((1 - t) ** 2 * a[j] + 2 * t * (1 - t) * p[j] + t * t * b[j] for j in (0, 1)))
    return pts


def region(path, margin=34):
    """Kotak di sekitar bentuk, supaya hanya bagian itu yang digambar."""
    xs, ys = zip(*path)
    return (max(0, int((min(xs) - margin) * S)), max(0, int((min(ys) - margin) * S)),
            min(W * S, int((max(xs) + margin) * S)), min(H * S, int((max(ys) + margin) * S)))


def mask_of(path, box):
    mask = Image.new("L", (box[2] - box[0], box[3] - box[1]))
    ImageDraw.Draw(mask).polygon([(x * S - box[0], y * S - box[1]) for x, y in path], fill=255)
    return mask


# --- Menempel dan menjahit --------------------------------------------------
def shift(mask, dx, dy, blur):
    return ImageChops.offset(mask, round(dx * S), round(dy * S)).filter(ImageFilter.GaussianBlur(blur * S))


def patch(img, texture, path, lift=5):
    """Tempel potongan kain: ada bayangan di bawahnya dan tepi yang sedikit menebal."""
    box = region(path)
    mask = mask_of(path, box)
    target, img = img, img.crop(box)
    img.paste((18, 10, 20), (0, 0), shift(mask, 0, lift, lift * 1.1).point(lambda v: v * 0.55))
    img.paste(texture.crop(box), (0, 0), mask)
    soft = shift(mask, 0, 0, 2.2)
    rim = ImageChops.multiply(ImageChops.invert(soft), mask)
    img.paste((255, 255, 255), (0, 0), ImageChops.multiply(rim, shift(mask, 0, 5, 1).point(lambda v: 255 - v)).point(lambda v: min(255, v * 2) * 0.5))
    img.paste((0, 0, 0), (0, 0), rim.point(lambda v: v * 0.5))
    target.paste(img, box[:2])


def stitch(img, path, color, width=4, dash=17, gap=10, closed=True):
    """Jahitan putus-putus; tiap tusukan punya bayangan dan kilap benang."""
    pts = np.array(path + path[:1] if closed else path, float)
    seg = np.hypot(*np.diff(pts, axis=0).T)
    at = np.concatenate([[0], np.cumsum(seg)])
    count = max(1, round(at[-1] / (dash + gap)))
    step = at[-1] / count
    point = lambda d: (np.interp(d, at, pts[:, 0]), np.interp(d, at, pts[:, 1]))
    draw = ImageDraw.Draw(img, "RGBA")

    def line(d0, d1, dx, dy, w, fill):
        steps = [point(d) for d in np.linspace(d0, d1, 6)]
        steps = [((x + dx) * S, (y + dy) * S) for x, y in steps]
        draw.line(steps, fill=fill, width=round(w * S), joint="curve")
        r = w * S / 2
        for x, y in (steps[0], steps[-1]):
            draw.ellipse((x - r, y - r, x + r, y + r), fill=fill)

    light = tuple(min(255, c + 34) for c in color)
    for i in range(count):
        a, b = i * step + gap / 2, (i + 1) * step - gap / 2
        line(a, b, 0.8, 2.2, width, (12, 8, 20, 110))
        line(a, b, 0, 0, width, color + (255,))
        line(a + 2, b - 2, -0.4, -0.8, width * 0.35, light + (190,))


def title(img, cx, cy, size, fill, outline=None, text="PhotoCoff"):
    font = ImageFont.truetype(io.BytesIO(FONT), size * S)
    draw = ImageDraw.Draw(img)
    if outline:
        draw.text((cx * S, (cy + 4) * S), text, font=font, anchor="mm", fill=(30, 10, 20), stroke_width=7 * S, stroke_fill=(30, 10, 20))
        draw.text((cx * S, cy * S), text, font=font, anchor="mm", fill=fill, stroke_width=7 * S, stroke_fill=outline)
    else:
        draw.text((cx * S, cy * S), text, font=font, anchor="mm", fill=fill)


def rivet(img, cx, cy, r=9):
    draw = ImageDraw.Draw(img)
    for dy, rad, fill in ((2.5, r + 1, (16, 18, 40)), (0, r, (150, 92, 44)), (-0.8, r * 0.82, (214, 150, 84)), (-1.2, r * 0.45, (150, 92, 44)), (-2.4, r * 0.24, (255, 226, 176))):
        draw.ellipse([(cx - rad) * S, (cy + dy - rad) * S, (cx + rad) * S, (cy + dy + rad) * S], fill=fill)


# --- Jendela foto -----------------------------------------------------------
def slots(count):
    c = LAYOUT[count]
    h = c["width"] / c["ratio"]
    return [((STRIP - c["width"]) / 2, c["top"] + i * (h + c["gap"]), c["width"], h) for i in range(count)]


def window_path(slot, oval, grow):
    x, y, w, h = slot
    box = (x - grow, y - grow, w + 2 * grow, h + 2 * grow)
    return oval_path(*box) if oval else rect_path(*box, max(4, 16 + grow))


def both(path):
    return [[(x + dx, y) for x, y in path] for dx in (0, STRIP)]


def star_patch(img, star, fabric, thread):
    patch(img, fabric, star_path(*star))
    x, y, r, turn = star
    stitch(img, star_path(x, y, r * 0.77, turn), thread, width=2.8, dash=10, gap=7)


def denim(count, oval):
    img = to_image(denim_cloth())
    dark = to_image(denim_cloth((36, 46, 88)))
    cream = to_image(cloth(CREAM))
    red = to_image(cloth(STAR, weave=8, fuzz=7))
    end = slots(count)[-1][1] + slots(count)[-1][3]
    for dx in (0, STRIP):
        move = lambda path: [(x + dx, y) for x, y in path]
        stitch(img, move(rect_path(17, 17, 566, 1766, 14)), GOLD)
        stitch(img, move(rect_path(27, 27, 546, 1746, 9)), GOLD)
        # Label kain di atas
        patch(img, cream, move(rect_path(112, 58, 376, 104, 12)))
        stitch(img, move(rect_path(121, 67, 358, 86, 7)), STAR, width=3, dash=12, gap=8)
        title(img, 300 + dx, 109, 62, STAR)
        for s in slots(count):
            patch(img, dark, move(window_path(s, oval, 13)), lift=3)
            stitch(img, move(window_path(s, oval, 7)), GOLD, width=3.4, dash=14, gap=9)
        # Saku jeans di bawah: jahitan lengkung ganda, paku keling, dan bintang
        top = end + 34
        arc = lambda o: [(x, top + o + 26 * math.sin((x - 48) / 504 * math.pi)) for x in np.linspace(48, 552, 60)]
        for o in (0, 11):
            stitch(img, move(arc(o)), GOLD, closed=False)
        rivet(img, 50 + dx, top - 3)
        rivet(img, 550 + dx, top - 3)
        star_patch(img, (68 + dx, 1800 - 66, 33, -14), red, CREAM)
        star_patch(img, (530 + dx, 1800 - 68, 36, 12), cream, STAR)
    return img


def gingham(count, oval):
    img = to_image(gingham_cloth())
    cream = to_image(cloth(CREAM))
    red = to_image(cloth(STAR, weave=8, fuzz=7))
    blue = to_image(denim_cloth())
    end = slots(count)[-1][1] + slots(count)[-1][3]
    for dx in (0, STRIP):
        move = lambda path: [(x + dx, y) for x, y in path]
        # Papan nama merah di atas
        patch(img, red, move(rect_path(74, 48, 452, 118, 59)))
        stitch(img, move(rect_path(84, 58, 432, 98, 49)), CREAM, width=3.4, dash=14, gap=9)
        title(img, 300 + dx, 106, 72, CREAM)
        for s in slots(count):
            patch(img, cream, move(window_path(s, oval, 17)))
            stitch(img, move(window_path(s, oval, 9)), STAR, width=3.4, dash=14, gap=9)
        # Label denim untuk tulisan
        patch(img, blue, move(rect_path(62, end + 74, 476, 92, 16)))
        stitch(img, move(rect_path(71, end + 83, 458, 74, 10)), CREAM, width=3, dash=12, gap=8)
        star_patch(img, (68 + dx, end + 74, 42, -16), cream, STAR)
        star_patch(img, (532 + dx, end + 164, 46, 14), cream, STAR)
    return img


def stars(count, oval):
    img = to_image(cloth(FLAX, weave=9, fuzz=7))
    cream = to_image(cloth(CREAM))
    red = (to_image(cloth(STAR, weave=8, fuzz=7)), CREAM)
    blue = (to_image(denim_cloth()), GOLD)
    plaid = (to_image(gingham_cloth(DENIM, CREAM, 15)), STAR)
    photos = slots(count)
    end = photos[-1][1] + photos[-1][3]

    scatter = [((76, 104, 58, -16), red), ((526, 100, 54, 14), blue)]
    # Bintang di sela foto menutupi sedikit pojok foto, seperti ditempel di atasnya
    pairs = [(plaid, red), (red, blue), (blue, plaid)]
    for i, (above, below) in enumerate(zip(photos, photos[1:])):
        y = (above[1] + above[3] + below[1]) / 2
        left, right = pairs[i]
        scatter += [((62, y - 4, 50, -12 + i * 11), left), ((538, y + 6, 54, 15 - i * 10), right)]
    scatter += [((66, end + 78, 48, 12), blue), ((536, end + 160, 52, -10), plaid)]

    front = []
    for dx in (0, STRIP):
        move = lambda path: [(x + dx, y) for x, y in path]
        title(img, 300 + dx, 106, 72, STAR, outline=CREAM)
        for s in photos:
            patch(img, cream, move(window_path(s, oval, 15)))
            stitch(img, move(window_path(s, oval, 8)), STAR, width=3.4, dash=14, gap=9)
        patch(img, red[0], move(rect_path(60, end + 74, 480, 92, 46)))
        stitch(img, move(rect_path(69, end + 83, 462, 74, 37)), CREAM, width=3, dash=12, gap=8)
        for (x, y, r, turn), (fabric, thread) in scatter:
            star_patch(img, (x + dx, y, r, turn), fabric, thread)
            front.append(star_path(x + dx, y, r, turn))
    return img, front


def make_frame(name, count, oval=False):
    global rng
    rng = np.random.default_rng(7)
    made = {"denim": denim, "gingham": gingham, "stars": stars}[name](count, oval)
    img, front = made if isinstance(made, tuple) else (made, [])
    fabric = img.copy()
    alpha = Image.new("L", img.size, 255)
    for s in slots(count):
        for path in both(window_path(s, oval, -2)):  # sedikit lebih kecil dari foto
            box = region(path)
            hole = mask_of(path, box)
            # Bayangan tipis di tepi foto: foto terlihat berada di balik kain
            inner = ImageChops.multiply(ImageChops.invert(shift(hole, 0, 5, 5)), hole).point(lambda v: v * 0.6)
            alpha.paste(inner, box[:2], hole)
            img.paste((24, 12, 20), box, hole)
    for path in front:
        box = region(path)
        shape = mask_of(path, box)
        shade = Image.new("L", shape.size)
        shade.paste(255, (0, 0), shift(shape, 0, 5, 5).point(lambda v: v * 0.5))
        alpha.paste(ImageChops.lighter(alpha.crop(box), shade), box[:2])
        alpha.paste(255, box, shape)
        img.paste(fabric.crop(box), box[:2], shape)
    img.putalpha(alpha)
    out = OUT / f"frame{count}_{name}{'_oval' if oval else ''}.webp"
    img.resize((W, H), Image.LANCZOS).save(out, "WEBP", quality=84, alpha_quality=100, method=5)
    return f"{out.name}: {out.stat().st_size // 1024} KB"


if __name__ == "__main__":
    with ProcessPoolExecutor(3) as pool:
        jobs = [pool.submit(make_frame, name, *kind) for name in ("denim", "gingham", "stars") for kind in ((3,), (4,), (4, True))]
        for job in jobs:
            print(job.result())
