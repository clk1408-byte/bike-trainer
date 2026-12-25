#!/usr/bin/env python3
"""What stands beside Frank Kenny Road, from Christian's reference pictures. Run once after the map is made:
it adds building colours, crops, trees, fences and signs to frank-kenny-map.json and road lines to frank-kenny.json.
d: metres from the start on the way out. o: metres from the middle of the road, right +, left -."""
import json, math, os
import numpy as np
W = os.path.dirname(os.path.abspath(__file__)) + "/../android/assets/world/"
m = json.load(open(W + "frank-kenny-map.json")); r = json.load(open(W + "frank-kenny.json"))
m["build"] = [b[:3] for b in m["build"] if len(b) < 5]  # a re-run starts clean
XY = np.array(r["pts"])[:, :2]; D = np.r_[0, np.cumsum(np.hypot(*np.diff(XY, axis=0).T))]
END = r["turn"][0]; n = int(np.searchsorted(D, END)) + 1; O = XY[:n]; DO = D[:n]

def pt(d, o):
    f = lambda q: np.array([np.interp(q, DO, O[:, 0]), np.interp(q, DO, O[:, 1])])
    t = f(min(d + 6, END)) - f(max(d - 6, 0)); t /= np.hypot(*t)
    return f(d) + np.array([-t[1], t[0]]) * o
def loc(x, z):
    q = O - [x, z]; i = int((q ** 2).sum(1).argmin()); a, b = max(0, i - 1), min(n - 1, i + 1)
    t = O[b] - O[a]; t /= np.hypot(*t); e = np.array([x, z]) - O[i]
    return DO[i] + e @ t, -e[0] * t[1] + e[1] * t[0]
# The places below were measured along the first drawing of the road, which wandered a little; this turns them into metres on the straightened one.
OLD = [[0, 0.0], [1000, 995.5], [2000, 1995.5], [3000, 2995.5], [4000, 3995.5], [5000, 4995.5], [6000, 5995.5], [7000, 6991.5], [8000, 7991.5], [9000, 8991.5], [10000, 9991.5], [11000, 10991.5], [12000, 11991.4], [13000, 12991.4], [14000, 13991.4], [15000, 14991.4], [16000, 15993.2], [17000, 17000.9]]
new = lambda d: float(np.interp(d, [a for a, _ in OLD], [b for _, b in OLD])) if 0 <= d <= OLD[-1][0] else d if d < 0 else d + OLD[-1][1] - OLD[-1][0]
nd = lambda d: round(new(d), 1)
B = [(*loc(*np.array(b[2]).reshape(-1, 2).mean(0)), b) for b in m["build"]]
def style(d, o, kind=None, **s):
    """the mapped building nearest to this place gets these colours"""
    d = new(d)
    q = min(B, key=lambda b: math.hypot(b[0] - d, b[1] - o)); e = math.hypot(q[0] - d, q[1] - o)
    if e > 12: raise SystemExit("No building at %s, %s (nearest %.0f m)" % (d, o, e))
    del q[2][3:]; q[2].append(s)
    if kind: q[2][0] = kind
hide = lambda d, o: style(d, o, hide=1)
def add(kind, d, o, along, out, **s):
    """a building the map lacks"""
    d = new(d)
    p = [pt(d + a * along / 2, o + b * out / 2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    m["build"].append([kind, "", [round(float(v), 1) for q in p for v in q], s, 1])

items, trees, crops, mown = [], [], [], []
TWO = ('fence', 'seeds', 'dash', 'lot')
I = lambda k, d, *a: items.append([k, nd(d), nd(a[0]), *a[1:]] if k in TWO else [k, nd(d), *a]); L, R = -1, 1
crop = lambda a, b, s, c, far=None: crops.append([nd(a), nd(b), s, c] + ([far] if far else []))
t = lambda d, o, k, h, c=None: trees.append(["t", nd(d), o, k, h] + ([c] if c else []))
row = lambda a, b, o, k, h, st, j=.6, c=None: trees.append(["row", nd(a), nd(b), o, k, h, st, j] + ([c] if c else []))
grove = lambda a, b, o0, o1, ks, h, dens: trees.append(["grove", nd(a), nd(b), o0, o1, ks, h, dens])
MAPLE, WIDE, THIN, SPRUCE, DEAD, BUSH, POPLAR, CEDAR = range(8)
MIX = [MAPLE, WIDE, THIN, THIN, SPRUCE]
RED = "#55262b"; GOLD = "#b5a63e"

# ---- 0 to 2.7 km: the bend after Innes, the yard, French Hill ----
I("sign", 20, 7.4, "right", 1, 0)
crop(40, 320, L, "hay"); crop(20, 320, R, "brown"); grove(190, 300, -26, -44, [SPRUCE, CEDAR], 10, .8)
crop(330, 1340, L, "soy"); crop(330, 1360, R, "hay"); crop(1360, 1800, R, "corn"); crop(1540, 1800, L, "corn")
crop(-205, 0, L, "dry", 90); crop(-205, 0, R, "dry", 90); grove(-150, -30, 34, 60, [BUSH, WIDE, THIN], 7, .5); grove(-140, -20, -40, -70, [BUSH, THIN, WIDE], 8, .4); row(-95, -40, 17, BUSH, 1.8, 8, 2)
# the real footprints across Innes Road (City of Ottawa open data): four brick rows and the houses behind them
def brick(p, **k): m["build"].append(["detached", "", [round(float(v), 1) for q in p for v in q], dict(w="#8f5f4c", t="#5b4a44", h=6.6, **k), 1])
for p in [[[-215.0, -202.4], [-198.7, -207.5], [-206.7, -235.4], [-223.6, -230.5]], [[-222.2, -241.9], [-212.0, -252.2], [-227.2, -271.5], [-238.3, -260.2]], [[-243.7, -260.1], [-235.0, -273.6], [-265.7, -292.9], [-273.9, -280.1]], [[-276.4, -282.4], [-269.9, -296.0], [-338.5, -328.9], [-344.7, -315.4]]]: brick(p)
u, v = np.array([.96, -.28]), np.array([.28, .96])
for c in ([[-255.0, -217.7], [-264.8, -214.7], [-276.2, -209.8], [-285.7, -208.4], [-297.4, -205.0], [-307.1, -202.2], [-318.7, -198.9], [-328.2, -195.9], [-339.9, -192.2], [-349.7, -189.4], [-361.2, -186.2]]): brick([np.array(c) + u * a * 4.4 + v * b * 6.4 for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
I("sign", 420, -7.5, "v80", -1); I("street", 312, -8.5, "Cox Country Rd")
style(1469, -49, w="#eef0ee", t="#d9dcdc", h=5, flat=1); style(1376, -39, w="#f1f1ec", t="#7d8488", h=3.2); style(1408, -48, w="#c4b295", t="#8a7f70", h=3.6, g=["#e9e4d8", 2]); hide(1443, -62)
I("dome", 1440, -58, 14, 11, 5.4, "#eff0ec", 90); I("fence", 1490, 1532, -15, "chain")
for d, o, a, c, k in ((1395, -25, 80, "#f0f1f1", 2), (1401, -26, 85, "#3a3f45", 2), (1424, -28, 80, "#dfe2e2", 1), (1452, -26, 10, "#a8323a", 2)): I("car", d, o, a, c, k)
for d in range(1372, 1500, 9): I("rock", d, -12.6, .45)
t(1362, -17, WIDE, 4.5); mown.append([1360, 1500, L])
style(1871, -29, w="#7d4536", t="#5d4636", h=2.9); style(1833, -52, w="#d9d4c5"); style(1839, -82, w="#8d8276", t="#7d8082")
t(1855, -21, WIDE, 11); t(1894, -26, MAPLE, 9); row(1850, 1890, -15, BUSH, 1.5, 6); I("car", 1884, -22, 95, "#f0f1f1", 0); I("car", 1888, -22, 95, "#f0f1f1", 1); I("mast", 1880, -35, 11); mown.append([1830, 1910, L])
I("street", 1800, -8.6, "French Hill Rd"); crop(1800, 2700, R, "soy"); crop(1910, 2250, L, "soy"); crop(2280, 2420, L, "hay"); crop(2470, 2820, L, "corn")
I("street", 2716, 8.8, "Wall Rd"); crop(2740, 3035, R, "corn"); crop(3180, 3900, R, "corn")

# ---- 2.8 to 4.6 km: the dairy farm, Régimbald, white fences ----
I("silo", 2842, -88, 3.6, 21, "#34507c", "#c9ced0"); I("silo", 2850, -96, 3.4, 19, "#a7a59d", "#c6cbcc"); I("silo", 2860, -80, 1.4, 6, "#c8cccd", "#c8cccd"); I("silo", 2864, -80, 1.4, 6, "#c8cccd", "#c8cccd")
style(2901, -146, w="#74261f", t="#e4e6e4", h=4.6, op=1, gc="#efefea"); style(2952, -214, w="#74261f", t="#dfe2e1", h=4.4); style(2999, -105, w="#74261f", t="#e9eae7", h=4.4); I("dome", 3012, -62, 20, 15, 6.6, "#eeefeb", 90, "#74261f")
style(2957, -36, "detached", w="#9a978f", t="#7a2a25", h=5.8, b=[2.9, "#74503f"]); I("fence", 2822, 2930, -14, "wire")
crop(2825, 2935, L, "hay", 60); I("box", 2978, -17, 3.4, 2.8, 2.2, "#8f9193", 0, 0, "#7a2a25", .9); I("mail", 2972, -8.2, "#b0302a"); I("lot", 2966, 2996, -8, -30, "#8c8a86")
t(2944, -22, SPRUCE, 14); t(2968, -46, WIDE, 13); t(3004, -26, WIDE, 13); t(3014, -34, MAPLE, 12); row(3012, 3034, -16, SPRUCE, 4.5, 5); mown.append([2935, 3036, L])
I("sign", 3024, -11, "farm", 1); I("street", 3032, -8.8, "Régimbald Rd"); I("box", 3056, 9.5, 1.5, .6, 1.4, "#24272a")
add("detached", 3130, 46, 14, 13, w="#a2a8aa", t="#757c80", h=4, g=["#f0f0ec", 2]); I("lot", 3098, 3160, 8, 38, "#a39b8c"); I("sign", 3096, 12, "bill", 1)
for d, o, a, c in ((3110, 24, 20, "#f0efe9"), (3118, 30, 12, "#dcdfe0"), (3152, 28, -15, "#3a5b86")): I("box", d, o, 6.2, 2.2, 1.5, c, a, .7)
I("car", 3144, 20, 90, "#3a3f45", 2); I("fence", 3098, 3122, 12, "chain"); t(3092, 20, WIDE, 7, RED); t(3166, 26, WIDE, 9)
crop(3045, 3930, L, "corn"); t(3300, -11.5, WIDE, 7)
grove(3935, 3965, 13, 30, [MAPLE, THIN], 7, 1); crop(3975, 4070, R, "hay"); crop(3975, 4265, L, "corn")
I("fence", 4070, 4330, 13.2, "white3"); row(4085, 4255, 28, POPLAR, 17, 14, 1); t(4120, 30, DEAD, 13); mown.append([4070, 4330, R]); crop(4070, 4330, R, "hay", 95)
style(4145, 105, w="#cfd2cf", t="#54585c"); style(4189, 107, w="#8f9598", t="#4c5054"); I("street", 4266, -8.8, "Giroux Rd")
style(4464, 47, w="#d9d6cb", t="#7a8184"); crop(4290, 4870, L, "corn"); crop(4335, 4440, R, "hay"); crop(4500, 4620, R, "hay")

# ---- 4.9 to 6.1 km: the woods, the bus yard, the works, Colonial ----
crop(5385, 6095, L, "soy"); I("mast", 5700, -520, 75, 1)
row(5312, 5378, 21, SPRUCE, 14, 5.5); I("mail", 5388, 8.2, "#1f2123"); style(5403, 46, w="#d6cfbf", t="#4f4a47"); mown += [[5300, 5470, R], [5470, 5780, R]]
style(5487, 76, "industrial", w="#8f969a", t="#6f767a", h=7, b=[3.6, "#8f969a"], u="#2f63ab"); style(5460, 124, w="#9aa0a3", h=5); style(5635, 121, w="#9aa0a3", h=6)
I("fence", 5470, 5610, 27, "chain"); [I("car", d, 32, 90, c, k) for d, c, k in zip(range(5476, 5560, 5), ["#f0f1f1", "#3a3f45", "#a8323a", "#8a8f93", "#3f5468", "#dfe2e2"] * 3, [0, 1, 2, 1, 0, 0] * 3)]
for d in range(5566, 5608, 5): I("bus", d, 40, 90)
t(5455, 26, WIDE, 13); t(5468, 22, SPRUCE, 13); t(5560, 20, MAPLE, 11); I("mast", 5530, 96, 24)
style(5712, 62, w="#d3d6d4", t="#aeb4b6", h=8.2, flat=1); I("box", 5706, 36, 46, 9, 4.2, "#c4c8c7", 0, 0, "#9fa6a8"); I("fence", 5640, 5668, 30, "screen"); row(5650, 5776, 17, WIDE, 4.2, 22, .5)
for a, b in ((5688, 5692), (5700, 5704), (5712, 5716), (5722, 5726)): I("box", (a + b) / 2, 31.4, 4, .1, 1.5, "#2e3b46", 0, 1.3)
crop(5790, 6030, R, "corn"); I("sign", 5890, 9.5, "stopahead", 1); I("sign", 5975, 10.5, "dest", 1); I("fence", 5900, 6040, -13.5, "hay"); t(6030, -20, WIDE, 8)
I("dash", 5985, 6040, 3.45); I("bar", 6108, .3, 3.4); I("bar", 6132, -3.4, -.3); I("stop", 6107, 8.2, 1, 0); I("stop", 6133, -8.2, -1, 0)
I("street", 6109, 9.6, "Colonial Rd")
for d, o in ((6040, 9.6), (6102, 10.8), (6100, -12), (6138, 12), (6142, -11), (6196, -9.6)): I("lamp", d, o)

# ---- 6.2 to 9.2 km: forest edge, trail, riding school, the long hill down, Huismans, McFadden ----
crop(6150, 6450, L, "soy"); crop(6190, 6445, R, "corn"); row(6455, 6560, -20, SPRUCE, 13, 7); grove(6440, 6975, 14, 40, MIX + [THIN], 13, 2.1)
style(6655, -57, w="#dfe6ea", t="#5d6469", h=5.6); style(6729, -56, w="#b98579", t="#5a4d48", g=["#d9a49a", 2]); style(6764, -57, w="#b9bdb9"); row(6632, 6700, -17, CEDAR, 2, 1.5, .2); I("mail", 6660, -8.3, "#e08a2c"); mown.append([6630, 6790, L])
grove(6800, 6975, -14, -38, MIX, 12, 2.1); grove(6570, 6630, -16, -40, MIX, 11, 1.6)
I("sign", 6925, 8.4, "trail", 1); I("sign", 6925, 8.4, "cross", 1); I("sign", 7060, -8.4, "trail", -1); I("sign", 7060, -8.4, "cross", -1); I("fence", 6990, 6999, -13, "white3"); grove(7006, 7036, -14, -30, MIX, 9, 2)
I("fence", 7040, 7215, -13.4, "split"); row(7045, 7205, -19, CEDAR, 8.5, 4.5, 1.4); style(7069, -64, w="#c9b79a"); style(7150, -126, w="#7a5a45", t="#8d9698"); I("fence", 7105, 7112, 13, "wood")
crop(7010, 7100, R, "soy"); crop(7115, 7385, R, "grain"); crop(7225, 7690, L, "corn")
add("detached", 7440, 37, 9, 7.5, w="#8f8c86", t="#6d6a66", h=4.6); t(7424, 31, POPLAR, 17); grove(7405, 7480, 44, 60, MIX, 9, 2.4); t(7456, 28, MAPLE, 9); t(7466, 33, WIDE, 9)
crop(7500, 7960, R, "corn"); crop(7720, 7960, L, "corn"); add("detached", 7698, 292, 18, 11, w="#eceae2", t="#565b5f", h=5.6); grove(7660, 7740, 262, 276, MIX, 10, 1.2); grove(7665, 7735, 306, 330, MIX, 12, 1.6)
add("barn", 8036, -158, 27, 190, w="#e9eae6", t="#8396a3", h=4.2, op=1, gc="#eceeea", dc="#2b2d2f"); I("street", 7965, -8.8, "Huismans Rd"); crop(8085, 8560, L, "corn"); crop(7990, 8580, R, "corn")
I("silo", 8066, -92, 2.6, 13, "#b4b6b2", "#d2d5d4")
I("street", 8590, 8.8, "McFadden Rd"); I("lamp", 8611, 10.4); I("mail", 8630, -8.2, "#1f2123"); grove(8630, 8700, -16, -34, [WIDE, WIDE, MAPLE], 13, .9); row(8572, 8600, -14, BUSH, 2.2, 3, .8, "#5f2e26")
crop(8612, 8860, R, "grain"); crop(8720, 9100, L, "corn"); crop(8880, 9080, R, "corn"); I("fence", 9035, 9205, 8.4, "cable"); I("fence", 9110, 9215, -8.4, "cable")
for a, b, o in ((9085, 9150, 14), (9176, 9230, 14), (9085, 9145, -14), (9178, 9220, -14)): row(a, b, o, BUSH, 2.6, 4, 1.5)

# ---- 9.2 to 12.3 km: hedges, two woods, houses, the striped buildings, Russell ----
crop(9235, 9420, L, "corn"); crop(9235, 9850, R, "corn"); row(9430, 9500, -15, CEDAR, 5.2, 1.7, .3); row(9506, 9640, -18, SPRUCE, 12, 6.5); mown.append([9430, 9640, L]); style(9512, -100, w="#d3cdbf")
crop(9650, 9740, L, "hay"); row(9745, 9765, -14, THIN, 10, 5); row(9752, 9772, -15.5, BUSH, 3, 2.5); row(9784, 9835, -15, CEDAR, 4.6, 1.8, .4); I("fence", 9768, 9774, -11.6, "white3"); style(9774, -89, w="#c9bfa9")
grove(9862, 10370, 14, 36, [MAPLE, MAPLE, WIDE, THIN], 14, 2.0); crop(9845, 10600, L, "corn"); grove(10480, 10610, 15, 38, MIX, 13, 2)
crop(10625, 11050, R, "corn"); crop(10640, 11050, L, "corn"); t(10800, 11.5, DEAD, 5); grove(11060, 11745, -14, -38, [THIN, THIN, MAPLE, POPLAR, SPRUCE], 14, 2.1)
style(11170, 56, w="#7d5f4c", t="#4c3a30", h=2.9, g=["#f0eee8", 2]); style(11092, 43, w="#a89f90", t="#6f6a63"); style(11062, 86, w="#c7c1b2"); I("dome", 11132, 48, 9, 6, 3.6, "#cdbf9d", 90); I("dome", 11141, 48, 9, 6, 3.6, "#cdbf9d", 90); I("box", 11194, 38, 6.5, 2.4, 2.2, "#eeece4", 20, .6); I("car", 11152, 34, 90, "#3a3f45", 2); I("car", 11157, 34, 90, "#a8323a", 2); mown.append([11080, 11290, R])
t(11110, 26, WIDE, 10); t(11240, 24, SPRUCE, 13); t(11290, 28, MAPLE, 12); crop(11310, 11520, R, "hay")
style(11616, 39, w="#8f6845", t="#5b4537", h=3, b=[1.1, "#c9b48c"]); mown.append([11570, 11680, R]); row(11636, 11680, 24, SPRUCE, 14, 6); row(11640, 11690, 15, CEDAR, 4, 1.8, .3); t(11596, 24, MAPLE, 9)
crop(11700, 12030, R, "soy"); I("seeds", 11800, 11990, 12.6)
style(11759, -130, w="#f0f1ec", s="#2e7a4b", t="#e6e8e5", h=6.5); style(11794, -47, "industrial", w="#f0f1ec", s="#2e7a4b", t="#8c9396", h=6.2); style(11935, -55, w="#b9bcb6"); style(11852, -121, w="#cfc9bb")
mown.append([11745, 11960, L]); I("lot", 11826, 11842, -8, -40, "#8c8a86"); [I("silo", d, -13, .45, 1.1, "#eceae4", "#eceae4", "#eceae4") for d in (11824, 11844)]; [I("box", d, -20, 1.8, .9, .9, "#b9b7af") for d in (11815, 11818, 11850)]
for d, k, h, c in ((11762, SPRUCE, 10, None), (11778, SPRUCE, 8, None), (11812, WIDE, 9, GOLD), (11856, CEDAR, 7, "#8c9440"), (11862, SPRUCE, 11, None), (11868, SPRUCE, 12, None), (11912, WIDE, 11, None)): t(d, -17, k, h, c)
row(11872, 11905, -16, CEDAR, 5, 2, .4); I("mail", 11908, -8.3, "#1f3329"); grove(11955, 12215, -14, -36, [THIN, THIN, POPLAR, MAPLE, SPRUCE], 13, 1.9); I("lot", 11906, 11916, -8, -34, "#8c8a86")
I("sign", 12040, 8.6, "stopahead", 1); crop(12045, 12150, R, "corn"); I("sign", 12120, 13, "bill", 1)
style(12256, 32, w="#efeee8", t="#46494c", h=3); I("fence", 12172, 12236, 11.8, "board"); row(12168, 12236, 19, SPRUCE, 11, 9, 1.5); t(12240, 20, WIDE, 11); I("car", 12243, 21, 70, "#3a3f45", 1); I("car", 12247, 21, 70, "#dfe2e2", 0)
t(12266, 14, WIDE, 7, RED); t(12272, 24, WIDE, 6.5, RED); I("box", 12262, 24, 6.1, 2.4, 2.6, "#a8362c", 5); I("fence", 12244, 12268, 11.6, "lattice"); mown.append([12160, 12275, R])
I("bar", 12276, .3, 3.4); I("bar", 12297, -3.4, -.3); I("stop", 12275, 8.2, 1, 1); I("stop", 12298, -8.2, -1, 1); I("street", 12278, 9.8, "Russell Rd")
[I("lamp", d, o) for d, o in ((12215, -10), (12270, -11.5), (12268, 10.6), (12302, 10.6), (12304, -10.4))]; I("dash", 12215, 12268, -3.45)

# ---- 12.3 to 14.8 km: Shaws Creek, the old farm, spruce row, woods and railway ----
I("fence", 12328, 12432, 7.6, "beam"); I("fence", 12328, 12432, -7.6, "beam"); [row(a, b, o, BUSH, 2.4, 4, 1.4) for a, b, o in ((12335, 12372, 13), (12390, 12430, 13), (12335, 12430, -14))]
I("silo", 12462, 52, 3.1, 17, "#b3b0a6", "#eef0ee"); I("silo", 12474, 57, 3.3, 18, "#aba79b", None); I("silo", 12474.6, 53.72, .28, 15, "#8a4c33", None, "#8a4c33")
for d, o in ((12382, 113), (12507, 153), (12521, 115)): style(d, o, w="#7d766c", t="#8b8985", h=3.8)
style(12368, 76, w="#a5a49d", t="#55585a", h=5); style(12441, 102, w="#918b80", t="#77787a"); style(12484, 115, w="#857d72", t="#7f7f7d"); style(12486, 83, w="#a9a69c", t="#5b5e60", h=4.6)
t(12498, 40, DEAD, 13); t(12506, 44, DEAD, 12); t(12448, 34, WIDE, 11); t(12412, 40, MAPLE, 12); t(12520, 34, WIDE, 10); I("sign", 12445, -7.8, "v80", -1)
crop(12310, 12900, L, "soy"); add("industrial", 12560, -190, 60, 14, w="#5a5e60", t="#dfe1df", h=3.6); add("barn", 12720, -200, 40, 14, w="#6b5a49", t="#7b5a45", h=3.6); I("mast", 12790, -330, 95, 1)
row(12580, 12890, 21, SPRUCE, 13.5, 4.2, .9); row(12582, 12890, 24.5, SPRUCE, 14, 5, .9)
add("detached", 12985, 58, 15, 10, w="#c6c8c5", t="#7a2a25", h=5.2); mown.append([12900, 13080, R]); t(12945, 26, SPRUCE, 11); t(12958, 34, SPRUCE, 9); t(13012, 25, WIDE, 8, GOLD); t(13035, 40, SPRUCE, 12); I("mast", 12968, 40, 7)
crop(12915, 13390, L, "soy"); t(13010, -40, WIDE, 9); t(13065, -55, WIDE, 10); crop(13110, 13390, R, "grain")
grove(13396, 14130, 13.5, 34, [SPRUCE, SPRUCE, CEDAR, THIN, MAPLE], 15, 2.3); grove(13396, 14130, -13.5, -34, [MAPLE, THIN, POPLAR, WIDE, THIN], 14, 2.1); style(14137, 44, w="#8b857a", t="#5d5f5f"); grove(14156, 14250, -14, -34, [SPRUCE, CEDAR, WIDE, THIN], 12, 2.6); grove(14160, 14300, 13.5, 40, [CEDAR, SPRUCE, THIN, MAPLE], 13, 2.6); grove(14252, 14750, 14, 34, MIX, 14, 2.1); grove(14262, 14750, -14, -34, MIX, 13, 2.1)
rail = np.array(m["rail"]).reshape(-1, 2); X = None
for a, b in zip(rail, rail[1:]):
    for f in np.linspace(0, 1, 400):
        d, o = loc(*(a + (b - a) * f))
        if X is None or abs(o) < abs(X[1]): X = (d, o)
X = round(X[0], 1); print("railway at", X); X = float(np.interp(X, [b for _, b in OLD], [a for a, _ in OLD]))
I("gate", X, 0); [I("sign", X - s * a, s * 8.6, k, s) for s in (1, -1) for a, k in ((255, "train"), (130, "track"))]; [I("X", X - s * 105, s * 1.75) for s in (1, -1)]
I("bar", X - 9, .3, 3.4); I("bar", X + 9, -3.4, -.3); I("sign", X - 42, 9, "note", 1); I("box", X + 12, 15, 3.4, 2.6, 2.7, "#b4babc", 0, 0, "#a2a8aa"); I("box", X - 26, 12.5, 1.3, .8, 1.5, "#a7adaf")
I("fence", X - 30, X - 7, -12.5, "chain"); [I("silo", X - 6 + i * 5, -9.6, .07, 1.1, c, None, c) for i, c in enumerate(("#e0762a", "#efefea"))]

# ---- 14.8 km to the turn: big fields, Devine, the long bend, the last straight ----
crop(14790, 15300, L, "corn"); crop(14790, 15280, R, "corn"); t(14870, 12.4, BUSH, 3); t(14850, 13.5, WIDE, 5.5); t(15000, 12, POPLAR, 14); t(15010, 12.5, BUSH, 2.4); t(14990, 15, DEAD, 4.5); t(14985, -12, WIDE, 5); row(14800, 14960, -12, BUSH, 1.7, 16, 1)
style(15187, -205, w="#cfd3d2", t="#e8eae8", h=5); style(15272, -196, w="#c3c8c8", t="#dfe2e1", h=5); [add("barn", d, -170 - i * 22, 46, 15, w="#d5d8d6", t="#eceeec", h=4.4) for i, d in enumerate((15105, 15125))]; I("silo", 15225, -172, 2.6, 14, "#b9bcba", "#d2d5d4"); I("silo", 15232, -172, 2.6, 12, "#b9bcba", "#d2d5d4")
style(15305, 36, w="#8f8a80", t="#5d6062"); style(15324, 67, w="#c7c2b4"); I("lot", 15280, 15322, 5.9, 25, "#8b8983"); I("car", 15298, 17, 90, "#a8242a", 0); I("car", 15304, 17, 90, "#b9bdbf", 0)
grove(15276, 15340, 26, 33, [WIDE, MAPLE], 12, 2.2); t(15276, 13, WIDE, 11); t(15328, 15, WIDE, 11); row(15324, 15342, 12.5, BUSH, 2.4, 3); I("sign", 15120, 8.6, "stopahead", 1)
I("bar", 15348, .3, 3.4); I("bar", 15369, -3.4, -.3); I("stop", 15347, 8.2, 1, 1); I("stop", 15370, -8.2, -1, 1); I("street", 15349, -9.8, "Devine Rd"); I("lamp", 15346, -10.6); I("lamp", 15374, 10.6)
crop(15375, 15630, L, "hay"); I("fence", 15376, 15380, -60, "wood"); crop(15378, 15650, R, "corn"); I("sign", 15620, 8.6, "curve", 1); I("sign", 15620, 8.6, "k70", 1);
grove(15555, 15660, 16, 34, [MAPLE, THIN, WIDE], 12, .7); style(15697, 55, w="#4d5154", t="#33373a", h=3.1, b=[1.2, "#8d867b"]); mown.append([15665, 15735, R]); I("fence", 15672, 15690, 24, "wood"); I("lot", 15690, 15700, 6.5, 44, "#aaa394"); I("car", 15704, 40, 60, "#3a3f45", 2); t(15676, 30, WIDE, 12); t(15726, 34, WIDE, 11)
grove(15638, 15765, -13.6, -40, [CEDAR, CEDAR, SPRUCE, SPRUCE], 14, 3.2); row(15638, 15765, -13, CEDAR, 12, 3.6, .8); I("mail", 15768, -8.3, "#1f3329"); mown.append([15766, 15860, L]); row(15775, 15860, -19, SPRUCE, 14, 11, 3); row(15770, 15862, -34, SPRUCE, 14, 9, 4); t(15790, -15, WIDE, 11)
I("lot", 15800, 15806, -7, -40, "#a39b8c"); grove(15738, 15925, 13.5, 38, [MAPLE, THIN, THIN, WIDE], 13, 2.3)
I("lot", 15872, 15880, -7, -26, "#a39b8c"); [I("box", d, -11.5, .3, .3, 1.3, "#8d8578") for d in (15869, 15883)]; t(15900, -15, WIDE, 9); I("fence", 15884, 15920, -12.5, "wood"); crop(15885, 16010, L, "hay", 95); trees.append(["grove", 15890, 16010, -45, -90, [BUSH, BUSH, CEDAR], 3.4, .8])
I("stop", 15943, 12.6, 1, 0); I("street", 15925, 9.6, "Hughson Pl"); row(15955, 16110, 14, BUSH, 3.2, 4, 1.6); row(15960, 16110, 20, WIDE, 8, 12, 3); row(15965, 16060, 16, BUSH, 2.6, 7, 1.2, "#5f2e26")
grove(16015, 16060, -14, -32, [WIDE, WIDE, MAPLE], 8, 1.6); crop(16066, 16420, L, "corn"); crop(16120, 16420, R, "corn"); t(16085, -12.2, POPLAR, 11); t(16140, 12.4, POPLAR, 12); t(16146, 13.4, WIDE, 6)
crop(16430, 16590, L, "corn"); crop(16440, 16680, R, "corn"); row(16490, 16600, -48, WIDE, 15, 10, 4); t(16500, 13.5, WIDE, 12); t(16508, 15, BUSH, 4)
grove(16592, 16625, -14, -40, [WIDE, WIDE, MAPLE], 15, 1.4); t(16630, -14, DEAD, 12); grove(16612, 16645, 13, 22, [THIN, WIDE], 8, 1.8); [I("rock", 16648 + i * 1.3, 13 + (i % 3), .7, "#9d968b") for i in range(7)]
crop(16632, 16975, L, "hay"); crop(16690, 17040, R, "soy"); add("barn", 16900, 175, 26, 13, w="#8d8a84", t="#a5a29b", h=5)
I("sign", 16800, 8.8, "notruck", 1, 0); I("sign", 16850, 8.8, "stopahead", 1); I("sign", 16920, 9, "detour", 1); t(16860, 12, THIN, 7); t(16848, 13, DEAD, 5)
crop(17090, 17255, L, "hay"); crop(17090, 17170, R, "soy")
row(16985, 17050, -14, BUSH, 3, 4, 1.5); row(16985, 17060, -20, POPLAR, 15, 9, 3); row(16990, 17060, -28, CEDAR, 8, 6, 2)

for b in m["build"]:
    if "Fire Station" in b[1]: b[3:] = [dict(w="#d5d2c9", t="#f0f1ef", h=6.2, flat=1)]
grove(17190, 17255, -15, -32, [MAPLE, SPRUCE, WIDE, CEDAR], 11, 2.2); grove(17085, 17185, -15, -30, [WIDE, MAPLE, BUSH, THIN], 9, 2)
for a, b in ((6040, 6190), (12200, 12330), (15310, 15400)):
    for s in (L, R): crop(a, b, s, "hay")

lines = {"edge": [[0, 6180, "one"], [6180, 7500, "two"], [7500, 9820, "rumble"], [9820, 10600, "two"], [10600, 11050, "rumble"], [11050, 12245, "two"], [12245, 17330, "one"]],
  "centre": [[0, 470, "double"], [470, 1700, "dash"], [1700, 1840, "solid"], [1840, 5700, "dash"], [5700, 5960, "mixed"], [5960, 6330, "double"], [6330, 9240, "dash"], [9240, 9560, "mixed"], [9560, 11900, "dash"], [11900, 12440, "double"], [12440, 13950, "dash"], [13950, X - 60, "mixed"], [X - 60, X + 60, "double"], [X + 60, 15100, "dash"], [15100, 15250, "mixed"], [15250, 15440, "double"], [15440, 15560, "mixed"], [15560, 16460, "double"], [16460, 16930, "dash"], [16930, 17330, "double"]],
  "gaps": [[6111, 6129, 0], [12279, 12294, 0], [15351, 15366, 0]]}
for d, s in ((324, L), (1810, L), (2726, R), (3041, L), (4277, L), (7975, L), (8600, R), (15932, R)): lines["gaps"].append([d - 8, d + 8, s])
for a, b, s in ((5985, 6111, R), (6129, 6170, L), (12225, 12279, L)): lines["gaps"].append([a, b, s])
r["road"] = lines
b0 = r["turn"][1]
for k in ("edge", "centre"):
    for e in lines[k]: e[:2] = nd(e[0]), nd(e[1])
lines["gaps"] = [[nd(a), nd(b), c] for a, b, c in lines["gaps"]] + [[END - 7, END + 50, 0]]
lines["centre"][0][0] = lines["edge"][0][0] = -900
P = [[0, 2731, -1], [2736, 6069, 1], [6150, 8315, -1], [8320, 8570, 1], [8575, 9526, -1], [9531, 9951, 1], [9956, 10476, -1], [10481, 11727, 1], [11732, 11981, -1], [11986, 12255, 1], [12310, 13100, 1], [13105, X - 40, -1], [X + 40, 15330, -1], [15385, 15925, 1], [15985, 16150, 1]]
P = [[round(new(a)), round(new(b)), c] for a, b, c in P]
m["poles"] = P + [[round(b0 + END - b), round(b0 + END - a), -s] for a, b, s in P[::-1]]
m["nodes"] = [q for q in m["nodes"] if q[0] not in ("tower",) and not (q[0] == "stop" and abs(loc(*q[1:3])[0] - 15935) < 6)]
m["water"] = [w for w in m["water"] if not (abs(loc(*w[1][:2])[0] - 16437) < 8 and w[0] < 5 and loc(*w[1][-2:])[1] > 200)]  # a ditch along the road, hidden by the grass
m["scene"] = {"items": items, "trees": trees, "crops": crops, "mown": mown}
json.dump(m, open(W + "frank-kenny-map.json", "w"), ensure_ascii=False, separators=(",", ":")); json.dump(r, open(W + "frank-kenny.json", "w"), ensure_ascii=False, separators=(",", ":"))
print(len(items), "things,", len(trees), "tree groups,", len(crops), "fields")
