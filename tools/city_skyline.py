"""Downtown Montreal as seen from Île Notre-Dame, from the open map: towers with their real places, outlines and heights,
Habitat 67, and a carpet of low blocks wherever the city is land, so no tower stands in a field.
python3 tools/city_skyline.py OVERTURE.pkl
OVERTURE.pkl: {'building': [...], 'water': [...]}, Overture Maps rows with a shapely 'geom' in longitude/latitude
(buildings at least 30 m or 10 floors in -73.62,45.47,-73.535,45.545; water in -73.62,45.46,-73.49,45.56). Needs shapely."""
import json, math, pickle, sys, zlib
import shapely
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union

O = pickle.load(open(sys.argv[1], "rb"))
path = "android/assets/world/villeneuve.json"
ride = json.load(open(path))
# the ride's metres: x east, z south, fixed by the words "Salut Gilles" painted at this spot of the real track
K = 111320 * math.cos(math.radians(45.500082))
def xz(lon, lat): return 495 + (lon + 73.522709) * K, 572 - (lat - 45.500082) * 110960
def flat(g): return shapely.transform(g, lambda c: [xz(a, b) for a, b in c[:, :2]])
water = unary_union([flat(r["geom"]) for r in O["water"] if r["geom"].geom_type.endswith("Polygon")])
shapely.prepare(water)
def parts(g): return list(g.geoms) if hasattr(g, "geoms") else [g]

towers = []
for r in O["building"]:
    h = r.get("height") or (r.get("num_floors") or 0) * 3.3
    g = flat(r["geom"]); c = g.centroid
    if not (-4300 < c.x < -1300 and -1800 < c.y < 1900) or h < 45 or (h < 60 and g.area < 500): continue
    p = max(parts(g), key=lambda q: q.area).simplify(7)
    if len(p.exterior.coords) > 8: p = p.minimum_rotated_rectangle
    if p.geom_type != "Polygon" or p.area < 80: continue
    ring = list(shapely.geometry.polygon.orient(p, 1).exterior.coords)[:-1]
    name = ((r.get("names") or {}) or {}).get("primary") or ""
    roof = 1 if "Gauchetière" in name and h > 150 else 2 if name.startswith("1250") or "IBM" in name else 0   # the two tops one knows it by
    q = zlib.crc32(r["id"].encode())
    colour = q % 4 if h > 100 else 4 + q % 3
    towers.append((h, [round(h), colour, roof] + [round(v) for xy in ring for v in xy]))
towers.sort(key=lambda t: -t[0])

# low blocks on a 90 m grid over the built-up land, clear of the water and of the mountain's park
blocks = []
def h2(i, j, s): return zlib.crc32(("%d,%d,%d" % (i, j, s)).encode()) % 1000 / 1000
for i in range(34):
    for j in range(40):
        x, z = -4300 + i * 90 + h2(i, j, 1) * 30, -1800 + j * 90 + h2(i, j, 2) * 30
        if ((x + 4750) / 850) ** 2 + ((z - 100) / 1350) ** 2 < 1: continue
        if x > -1300 or h2(i, j, 3) < .12 or water.intersects(Point(x, z).buffer(55)): continue
        blocks.append([round(x), round(z), round(9 + h2(i, j, 4) ** 2 * 22), round(55 + h2(i, j, 5) * 40), int(h2(i, j, 6) * 5)])
ride["circuit"]["city"] = {"towers": [t[1] for t in towers[:260]], "blocks": blocks}
json.dump(ride, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("towers", len(towers), "kept", len(towers[:260]), "tallest", [t[1][0] for t in towers[:6]], "blocks", len(blocks))
hab = [xz(-73.5438, 45.4999)]; print("habitat at", [round(v) for v in hab[0]], "on land", not water.contains(Point(*hab[0])))
