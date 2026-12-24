#!/usr/bin/env python3
"""Cuts Christian's icon and opening picture (tools/art) into the sizes the phone, the browser and the laptop page need."""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
R = os.path.dirname(os.path.abspath(__file__)) + "/../"; W = R + "web/art/"; A = R + "android/res/"
src = Image.open(R + "tools/art/icon.jpg").convert("RGB"); N = src.width; BLUE = (17, 56, 135); CX, CY, RAD = N * .5, N * .5, N * .3755
def disc(n, r, ss=4):
    m = Image.new("L", (n * ss, n * ss)); ImageDraw.Draw(m).ellipse([(n / 2 - r) * ss, (n / 2 - r) * ss, (n / 2 + r) * ss, (n / 2 + r) * ss], fill=255); return m.resize((n, n), Image.LANCZOS)
clean = Image.composite(src, Image.new("RGB", src.size, BLUE), disc(N, RAD + 3, 1))        # one even blue round the white disc
# phone: the whole drawing sits in 80 of the icon's 108 units, so a round mask keeps a blue ring
n = 432; k = round(n * 80 / 108); fg = Image.new("RGBA", (n, n)); s = clean.resize((k, k), Image.LANCZOS).convert("RGBA"); s.putalpha(disc(k, k * .3755 + .5)); fg.paste(s, ((n - k) // 2,) * 2); fg.save(A + "drawable-nodpi/ic_fg.png")
g = np.asarray(clean.resize((k, k), Image.LANCZOS)).astype(float); ink = np.clip((170 - g[..., 0]) / 120, 0, 1) * (np.asarray(disc(k, k * .372)) / 255); mono = np.zeros((n, n, 4), np.uint8); o = (n - k) // 2; mono[o:o + k, o:o + k, 3] = ink * 255; mono[..., :3] = 255; Image.fromarray(mono).save(A + "drawable-nodpi/ic_mono.png")
# browser: closer crop, because tabs and bookmarks are tiny
def crop(share): r = RAD * share; return clean.crop([round(CX - r), round(CY - r), round(CX + r), round(CY + r)])
def rounded(im, n, c):
    im = im.resize((n, n), Image.LANCZOS).convert("RGBA"); m = Image.new("L", (n * 4, n * 4)); ImageDraw.Draw(m).rounded_rectangle([0, 0, n * 4 - 1, n * 4 - 1], c * n * 4, fill=255); im.putalpha(m.resize((n, n), Image.LANCZOS)); return im
tab = crop(1.03); small = lambda n: rounded(tab.filter(ImageFilter.GaussianBlur(.2)), n, .2)
for n in (32, 48, 96): small(n).save(W + "tab-%d.png" % n)
small(48).save(W + "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)], append_images=[small(16), small(32)])
for n in (192, 512): rounded(crop(1.12), n, .2).save(W + "ride-%d.png" % n)
clean.resize((512, 512), Image.LANCZOS).save(W + "ride-mask-512.png"); crop(1.15).resize((180, 180), Image.LANCZOS).save(W + "ride-touch-180.png")
# opening picture, and its bolt and name alone for wide screens
sp = Image.open(R + "tools/art/splash.jpg").convert("RGB"); sp.save(A + "drawable-nodpi/splash.webp", quality=92, method=6); sp.resize((1080, 1920), Image.LANCZOS).save(W + "splash.webp", quality=88, method=6)
b = (262, 680, 1190, 1060); q = np.asarray(sp.crop(b)).astype(float); al = np.clip((q[..., 0] - 58) / 180, 0, 1); out = np.zeros(q.shape[:2] + (4,), np.uint8); out[..., :3] = 255; out[:225, :, :3] = (255, 214, 0); out[..., 3] = al * 255; Image.fromarray(out).save(W + "splash-name.webp", lossless=True)
for d in (W, A + "drawable-nodpi/"): print(d.split("/../")[1], {f: os.path.getsize(d + f) // 1024 for f in sorted(os.listdir(d))})
