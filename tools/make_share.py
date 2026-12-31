#!/usr/bin/env python3
"""tools/share.jpg, the picture shown when someone shares the link: four of the app's own ride pictures and the name. Run by hand
when it should change (needs Pillow and the DejaVu fonts); tools/make_web.py copies it to docs/."""
import os
from PIL import Image, ImageDraw, ImageFont
R = os.path.dirname(os.path.abspath(__file__)) + "/../"
W, H = 1200, 630
page = Image.new("RGB", (W, H), "white")
for i, ride in enumerate(("amsterdam", "pollenca", "moraine", "bolivia-up")):
    im = Image.open(R + "android/assets/world/pic-%s.jpg" % ride).convert("RGB").resize((600, 338), Image.LANCZOS)
    page.paste(im.crop((0, 12, 600, 327)), (i % 2 * 600, i // 2 * 315))
d = ImageDraw.Draw(page)
d.line((600, 0, 600, H), fill="white", width=6); d.line((0, 315, W, 315), fill="white", width=6)
font = lambda n: ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", n)
d.rounded_rectangle((180, 228, 1020, 402), 18, fill="#174a8c", outline="white", width=5)
d.text((600, 290), "GPX Ride World", font=font(68), fill="white", anchor="mm")
d.text((600, 360), "Free indoor cycling and running on real routes", font=font(28), fill="white", anchor="mm")
page.save(R + "tools/share.jpg", quality=86, optimize=True, progressive=True)
