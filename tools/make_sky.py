"""Draw ProFolio's original sky and cloud artwork (no photos, no third-party images).

Writes:
  frontend/src/assets/sky.webp         dreamy day sky with distant clouds (opaque)
  frontend/src/assets/cloudbank.webp   foreground cloud bank with transparency

How the clouds are made: many soft puffs build a density field, fractal noise
roughens its edges, and the whole cloud is shaded as one body: light from the
upper right brightens the tops, the undersides take a cotton-candy pink, and the
thickest parts sink to lilac. Blurs are premultiplied so edges never go grey.
Run:  backend\\.venv\\Scripts\\python tools\\make_sky.py
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "frontend" / "src" / "assets"
OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(20261220)  # fixed seed: the same artwork every run
W, H = 2400, 1500


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def _box(a, r, axis):
    """Box blur of radius r along one axis (edge-padded), via cumulative sums."""
    if r < 1:
        return a
    pad = [(0, 0), (0, 0)]
    pad[axis] = (r + 1, r)
    p = np.pad(a, pad, mode="edge")
    c = np.cumsum(p, axis=axis, dtype=np.float64)
    n = a.shape[axis]
    hi = np.take(c, np.arange(2 * r + 1, 2 * r + 1 + n), axis=axis)
    lo = np.take(c, np.arange(0, n), axis=axis)
    return ((hi - lo) / (2 * r + 1)).astype(np.float32)


def blur(a, sigma):
    """Gaussian-like blur: three box passes per axis (sigma in pixels)."""
    r = int(round(np.sqrt(12 * sigma * sigma / 3 + 1) / 2))
    for _ in range(3):
        a = _box(_box(a, r, 0), r, 1)
    return a


def fractal_noise(h, w, scales=(6, 14, 32, 70), weights=(0.15, 0.25, 0.3, 0.3)):
    out = np.zeros((h, w), np.float32)
    for s, wt in zip(scales, weights):
        n = rng.random((h // 4 + 2, w // 4 + 2)).astype(np.float32)
        n = np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255
        out += blur(n, s / 4) * wt
    out = (out - out.min()) / (out.max() - out.min())
    return out


LIGHT = np.array([0.45, -0.62, 0.64], np.float32)  # from the upper right, toward the viewer
LIGHT /= np.linalg.norm(LIGHT)


def paint_puffs(rgb, alpha, puffs, noise, light, pink, lilac, cloud_top, cloud_bottom, haze=0.0):
    """Paint puffs back to front onto rgb/alpha (float arrays), each shaded as a soft sphere."""
    h, w = alpha.shape
    light = np.array(light, np.float32)
    pink = np.array(pink, np.float32)
    lilac = np.array(lilac, np.float32)
    for (cx, cy, r) in puffs:
        x0, x1 = int(max(0, cx - 1.3 * r)), int(min(w, cx + 1.3 * r))
        y0, y1 = int(max(0, cy - 1.3 * r)), int(min(h, cy + 1.3 * r))
        if x0 >= x1 or y0 >= y1:
            continue
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        nx, ny = (xx - cx) / r, (yy - cy) / r
        d = np.sqrt(nx * nx + ny * ny)
        n = noise[y0:y1, x0:x1]
        dd = d + (n - 0.5) * 0.55  # fluffy, irregular edge
        a = smooth((1.02 - dd) / 0.22)
        nz = np.sqrt(np.clip(1 - np.minimum(d, 1) ** 2, 0, 1))
        lam = np.clip(nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2], 0, 1)
        lam = lam * (0.8 + 0.4 * n)  # surface texture
        # height in the whole cloud: lower parts are pinker
        t = smooth((yy - cloud_top) / max(1.0, cloud_bottom - cloud_top))[..., None]
        shadow = pink * (1 - t * 0.6) + lilac * (t * 0.6)
        col = shadow + (light - shadow) * smooth(lam * 1.15)[..., None]
        if haze:
            col = col * (1 - haze) + light * haze
        a3 = a[..., None]
        rgb[y0:y1, x0:x1] = rgb[y0:y1, x0:x1] * (1 - a3) + col * a3
        alpha[y0:y1, x0:x1] = alpha[y0:y1, x0:x1] * (1 - a) + a


def over(dst_rgb, src_rgb, src_a):
    a = src_a[..., None]
    return dst_rgb * (1 - a) + src_rgb * a


def cumulus(cx, cy, width, height, count, rmin, rmax):
    """Puff centres for one cumulus, sorted back (top) to front (bottom)."""
    pts = []
    for _ in range(count):
        u = rng.uniform(-1, 1)
        dome = np.sqrt(max(0.0, 1 - u * u))
        x = cx + u * width / 2
        y = cy - rng.uniform(0.05, 1) ** 0.8 * dome * height
        r = rng.uniform(rmin, rmax) * (0.6 + 0.5 * dome)
        pts.append((x, y, r))
    return sorted(pts, key=lambda p: p[1])


# ---------------------------------------------------------------- sky
yy = np.linspace(0, 1, H, dtype=np.float32)[:, None]
stops = [(0.0, (40, 118, 214)), (0.42, (104, 170, 236)), (0.74, (182, 208, 244)), (1.0, (244, 200, 226))]
sky = np.zeros((H, W, 3), np.float32)
for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
    m = (yy >= t0) & (yy <= t1)
    t = smooth((yy - t0) / (t1 - t0))
    for i in range(3):
        sky[..., i] = np.where(m, c0[i] + (c1[i] - c0[i]) * t, sky[..., i])
# warm sun glow, upper right
gy, gx = np.mgrid[0:H, 0:W].astype(np.float32)
g = np.exp(-(((gx - W * 0.86) / (W * 0.33)) ** 2 + ((gy + H * 0.05) / (H * 0.42)) ** 2))
sky = over(sky, np.array([255, 246, 250], np.float32), g * 0.75)

# distant clouds: small, cool, hazy
noise = fractal_noise(H, W)
rgb = sky.copy()
acc = np.zeros((H, W), np.float32)
for (cx, cy, w, h) in [(320, 330, 520, 130), (1760, 250, 640, 160), (2260, 560, 420, 110), (1000, 540, 360, 90)]:
    paint_puffs(rgb, acc, cumulus(cx, cy, w, h, 40, 26, 58), noise, light=(252, 252, 255), pink=(226, 220, 246),
                lilac=(204, 198, 236), cloud_top=cy - h, cloud_bottom=cy + 30, haze=0.15)
sky = rgb

# horizon bank, pinker, behind the foreground bank
for i in range(12):
    cx = -120 + i * 230 + rng.uniform(-40, 40)
    paint_puffs(sky, acc, cumulus(cx, 1250 + rng.uniform(-20, 20), 460, 200, 34, 44, 96), noise,
                light=(255, 246, 252), pink=(244, 198, 226), lilac=(224, 176, 216), cloud_top=1050, cloud_bottom=1300, haze=0.1)
Image.fromarray(np.clip(sky, 0, 255).astype(np.uint8)).save(OUT / "sky.webp", "WEBP", quality=84, method=6)

# ---------------------------------------------------------------- foreground bank (transparent)
BW, BH = 2400, 640
bn = fractal_noise(BH, BW)
brgb = np.zeros((BH, BW, 3), np.float32)
ba = np.zeros((BH, BW), np.float32)
rows = [(BH * 0.42, 70, 120, 34), (BH * 0.62, 95, 160, 26), (BH * 0.85, 130, 210, 20), (BH * 1.05, 170, 260, 16)]
for (y, rmin, rmax, n) in rows:  # far rows first; nearer rows are bigger and overlap them
    pts = []
    for _ in range(n):
        pts.append((rng.uniform(-150, BW + 150), y + rng.uniform(-40, 40), rng.uniform(rmin, rmax)))
    for p in sorted(pts, key=lambda q: q[1]):
        paint_puffs(brgb, ba, [p], bn, light=(255, 251, 253), pink=(250, 192, 224), lilac=(228, 162, 210),
                    cloud_top=BH * 0.25, cloud_bottom=BH * 1.1)
# puffs were composited premultiplied (onto transparent black): divide alpha back out
straight = brgb / np.maximum(ba, 1e-4)[..., None]
rgba = np.dstack([np.clip(straight, 0, 255), np.clip(ba * 255, 0, 255)]).astype(np.uint8)
Image.fromarray(rgba, "RGBA").save(OUT / "cloudbank.webp", "WEBP", quality=82, method=6)

for f in ("sky.webp", "cloudbank.webp"):
    print(f, (OUT / f).stat().st_size // 1024, "KB")
