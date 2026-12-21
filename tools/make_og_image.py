"""ProFolio social preview image (1200x630) and app icons, in the site's own world:
the original sky and cloud artwork from tools/make_sky.py, a floating resume page,
and Bricolage Grotesque (self-hosted, from frontend/node_modules).

Writes: frontend/public/og-image.png, favicon.ico, favicon.svg, icon-192.png, icon-512.png, apple-touch-icon.png
Run after make_sky.py:  backend\\.venv\\Scripts\\python tools\\make_og_image.py
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "frontend" / "src" / "assets"
PUB = ROOT / "frontend" / "public"
FONT = ROOT / "frontend/node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-opsz-normal.woff2"
W, H = 1200, 630
INK = (17, 29, 46)
WHITE = (255, 255, 255)


def font(size, weight=700):
    """Bricolage at its optical size for this pixel size (display cut for big type)."""
    f = ImageFont.truetype(str(FONT), size)
    axes = [a["name"] for a in f.get_variation_axes()]
    values = {b"Optical size": max(12, min(96, size)), b"Weight": weight}
    f.set_variation_by_axes([values.get(n, 400) for n in axes])
    return f


def cover(img, w, h, focus_y=0.5):
    s = max(w / img.width, h / img.height)
    img = img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS)
    x = (img.width - w) // 2
    y = int((img.height - h) * focus_y)
    return img.crop((x, y, x + w, y + h))


# sky + clouds
sky = cover(Image.open(ASSETS / "sky.webp").convert("RGBA"), W, H, 0.35)

# giant pale word behind the page
word = Image.new("RGBA", (W, H), (0, 0, 0, 0))
ImageDraw.Draw(word).text((W * 0.72, H * 0.42), "RESUME", font=font(230, 800), fill=(255, 255, 255, 190), anchor="mm")
sky.alpha_composite(word)

# the floating page: a simplified resume drawn as type and rules
PW, PH = 330, 466
page = Image.new("RGBA", (PW, PH), (255, 255, 255, 255))
d = ImageDraw.Draw(page)
accent = (31, 78, 121)
d.text((PW / 2, 34), "Riya Sharma", font=font(26, 700), fill=accent, anchor="mm")
d.text((PW / 2, 58), "Software Developer Intern", font=font(13, 450), fill=(70, 70, 70), anchor="mm")
d.line([(24, 76), (PW - 24, 76)], fill=accent, width=2)
y = 92
for head, lines in [("EDUCATION", [0.9, 0.6]), ("SKILLS", [0.85, 0.7, 0.5]), ("EXPERIENCE", [0.95, 0.8, 0.6]),
                    ("PROJECTS", [0.9, 0.85, 0.7, 0.9, 0.55]), ("ACHIEVEMENTS", [0.8, 0.6])]:
    d.text((24, y), head, font=font(12, 700), fill=accent)
    y += 18
    d.line([(24, y), (PW - 24, y)], fill=accent, width=1)
    y += 9
    for w in lines:
        d.rounded_rectangle([24, y, 24 + (PW - 48) * w, y + 5], radius=2, fill=(178, 182, 190))
        y += 13
    y += 8
page = page.rotate(6, resample=Image.BICUBIC, expand=True)
shadow = Image.new("RGBA", page.size, (0, 0, 0, 0))
shadow.paste((150, 60, 120, 55), mask=page.getchannel("A"))
shadow = shadow.filter(ImageFilter.GaussianBlur(34))
px, py = 640, 70
sky.alpha_composite(shadow, (px + 10, py + 30))
sky.alpha_composite(page, (px, py))

# cloud bank in front of the page's foot
bank = Image.open(ASSETS / "cloudbank.webp").convert("RGBA")
bank = bank.resize((W, round(bank.height * W / bank.width)), Image.LANCZOS)
sky.alpha_composite(bank, (0, H - bank.height + 40))

# brand + headline
d = ImageDraw.Draw(sky)
d.rounded_rectangle([60, 52, 104, 96], radius=12, fill=INK)
d.text((82, 74), "P", font=font(28, 800), fill=WHITE, anchor="mm")
d.text((118, 74), "ProFolio", font=font(32, 800), fill=INK, anchor="lm")
d.text((60, 170), "Your best work,", font=font(72, 750), fill=INK)
d.text((60, 250), "on one page", font=font(72, 750), fill=INK)
d.text((60, 352), "A free resume builder for students.", font=font(28, 500), fill=INK)
d.text((60, 390), "It never adds skills you don’t have.", font=font(28, 500), fill=INK)

out = PUB / "og-image.jpg"
sky.convert("RGB").save(out, "JPEG", quality=80, optimize=True, progressive=True, subsampling="4:2:0")
(PUB / "og-image.png").unlink(missing_ok=True)
print("wrote", out.name, out.stat().st_size // 1024, "KB")


# icons: ink rounded square with a white P
def icon(size, rounded=True):
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0) if rounded else INK + (255,))
    dd = ImageDraw.Draw(im)
    if rounded:
        dd.rounded_rectangle([0, 0, size - 1, size - 1], radius=size * 0.24, fill=INK)
    dd.text((size / 2, size * 0.5), "P", font=font(int(size * 0.62), 800), fill=WHITE, anchor="mm")
    return im


icon(512).save(PUB / "icon-512.png", optimize=True)
icon(192).save(PUB / "icon-192.png", optimize=True)
icon(180, rounded=False).convert("RGB").save(PUB / "apple-touch-icon.png", optimize=True)
icon(64).save(PUB / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
(PUB / "favicon.svg").write_text(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#111d2e"/>'
    '<path d="M11 8h6.2a5.4 5.4 0 0 1 0 10.8H14.6V24H11zm3.6 3.2v4.4h2.5a2.2 2.2 0 0 0 0-4.4z" fill="#fff"/></svg>\n',
    encoding="utf-8",
)
print("icons written")
