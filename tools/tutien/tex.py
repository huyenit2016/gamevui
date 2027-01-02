# Sinh texture lặp liền mép cho games/tutien (đá, cỏ, ngói, gỗ, lát sân). Chạy: v/bin/python tools/tutien/tex.py   (cần numpy, pillow)
import numpy as np, os
from PIL import Image
OUT = os.path.join(os.path.dirname(__file__), '../../games/tutien/img'); N = 512; R = np.random.default_rng(5)
yy, xx = np.mgrid[0:N, 0:N] / N
def noise(fx, fy):  # nhiễu giá trị lặp liền mép
    g = R.random((fy, fx)); X = xx * fx; Y = yy * fy; i = X.astype(int); j = Y.astype(int); u = X - i; v = Y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v)
    a = g[j % fy, i % fx]; b = g[j % fy, (i + 1) % fx]; c = g[(j + 1) % fy, i % fx]; d = g[(j + 1) % fy, (i + 1) % fx]; return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v
def fbm(fx, fy, o=6, ridge=False):
    s = 0; a = .5; t = 0
    for k in range(o):
        n = noise(fx << k, fy << k); n = 1 - abs(2 * n - 1) if ridge else n; s = s + a * n; t += a; a *= .5
    return s / t
def save(n, h, lo, hi, depth, tint=None, mid=None):
    h = (h - h.min()) / (h.max() - h.min()); lo = np.array(lo); hi = np.array(hi); c = lo + (hi - lo) * h[..., None]
    if tint is not None: c = c * tint[..., None] if tint.ndim == 2 else c * tint
    Image.fromarray(np.clip(c, 0, 255).astype('uint8')).save(f'{OUT}/{n}-d.webp', quality=80, method=6)
    dx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * depth; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * depth; z = np.ones_like(h); l = np.sqrt(dx * dx + dy * dy + 1)
    Image.fromarray((np.stack([dx / l, dy / l, z / l], -1) * 127.5 + 127.5).astype('uint8')).save(f'{OUT}/{n}-n.webp', quality=82, method=6)
# đá: khe nứt dọc + phong hoá
r = fbm(5, 2, 7, True); w = fbm(3, 3, 5); h = r ** 1.6 * .7 + w * .5 + fbm(24, 24, 3) * .18
save('rock', h, (74, 76, 78), (214, 208, 196), 9, .86 + .28 * fbm(2, 5, 4))
# cỏ, rêu
h = fbm(20, 20, 5) * .6 + fbm(3, 3, 4) * .6; save('moss', h, (38, 58, 34), (134, 150, 78), 7)
# lát đá sân: phiến chữ nhật so le
def tiles(nx, ny, gap, off=.5):
    Y = yy * ny; j = Y.astype(int); X = xx * nx + (j % 2) * off; i = np.floor(X).astype(int) % nx; u = X - np.floor(X); v = Y - j
    e = np.minimum(np.minimum(u, 1 - u) / nx, np.minimum(v, 1 - v) / ny); return np.clip(e / gap, 0, 1), R.random((ny, nx))[j, i]
e, id = tiles(4, 8, .006); save('pave', e * .75 + fbm(16, 16, 5) * .3, (62, 64, 62), (190, 186, 174), 6, .8 + .3 * id)
# ngói âm dương: gân dọc, mép hàng
X = xx * 10; u = X - np.floor(X); rib = np.sqrt(np.clip(1 - ((u - .5) / .3) ** 2, 0, 1)); Y = yy * 8; v = Y - np.floor(Y); cid = R.random((8, 10))[Y.astype(int), X.astype(int)]
h = rib * .8 + .28 * v + .1 * fbm(20, 20, 3); save('tile', h, (70, 84, 92), (222, 232, 232), 7, .78 + .32 * cid)
# gỗ: thớ dọc
h = fbm(40, 2, 5) * .7 + fbm(3, 1, 3) * .4; save('wood', h, (92, 58, 40), (186, 128, 90), 4)
print({f: os.path.getsize(f'{OUT}/{f}') for f in sorted(os.listdir(OUT))})
