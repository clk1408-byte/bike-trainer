"""Where the sun stands on the middle day of the month (worked out here; needs no download)."""
import datetime, math
NAME, CREDIT = "sun", ""

def position(lat, lon, month, utc_hour, year=2026):
    n = datetime.date(year, month, 15).timetuple().tm_yday; g = 2 * math.pi / 365 * (n - 1 + (utc_hour - 12) / 24)
    eq = 229.18 * (.000075 + .001868 * math.cos(g) - .032077 * math.sin(g) - .014615 * math.cos(2 * g) - .040849 * math.sin(2 * g))
    dec = .006918 - .399912 * math.cos(g) + .070257 * math.sin(g) - .006758 * math.cos(2 * g) + .000907 * math.sin(2 * g) - .002697 * math.cos(3 * g) + .00148 * math.sin(3 * g)
    ha = math.radians(((utc_hour * 60 + eq + 4 * lon) / 4) - 180); p = math.radians(lat)
    up = math.asin(math.sin(p) * math.sin(dec) + math.cos(p) * math.cos(dec) * math.cos(ha))
    az = math.atan2(math.sin(ha), math.cos(ha) * math.sin(p) - math.tan(dec) * math.cos(p))
    return math.degrees(up), (math.degrees(az) + 180) % 360

def fetch(ctx):
    lat, lon = ctx.frame.ll(*ctx.route.C[0]); noon = 12 - lon / 15
    out = {name: dict(zip(("height_deg", "from_deg"), [round(v) for v in position(lat, lon, ctx.month, (noon + off) % 24)])) for name, off in (("morning_9h", -3), ("noon", 0), ("afternoon_15h", 3))}
    ctx.data[NAME] = out
    return "at noon %d degrees up" % out["noon"]["height_deg"]
