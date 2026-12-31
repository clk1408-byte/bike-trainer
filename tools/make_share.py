#!/usr/bin/env python3
"""tools/share.jpg, the picture shown when someone shares the link: four of the app's own ride pictures, the name and its yellow bolt. Run by hand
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
# the banner and everything in it stay inside the middle square (x 285 to 915), which some apps crop to
d.rounded_rectangle((292, 204, 908, 426), 18, fill="#174a8c", outline="white", width=5)
# the bolt of the app's opening picture, after the name
bolt = Image.open(R + "web/art/splash-name.webp").convert("RGBA"); bolt = bolt.crop((0, 0, bolt.width, 225)); bolt = bolt.crop(bolt.getbbox())
bolt = bolt.resize((round(bolt.width * 62 / bolt.height), 62), Image.LANCZOS)
name = d.textlength("GPX Ride World", font=font(56)); x = round(600 - (name + 16 + bolt.width) / 2)
assert x >= 305, "the name is wider than the middle square"
d.text((x, 262), "GPX Ride World", font=font(56), fill="white", anchor="lm")
page.paste(bolt, (round(x + name + 16), 262 - 31), bolt)
for text, y in (("Free indoor cycling and running", 340), ("on real routes around the world", 380)):
    d.text((600, y), text, font=font(30), fill="white", anchor="mm")
page.save(R + "tools/share.jpg", quality=86, optimize=True, progressive=True)
