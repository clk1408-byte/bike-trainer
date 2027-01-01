"""Mexico City preview, one km by the Angel: draft pack + open-map data -> the app's ride files.
python preview_km.py DRAFT.json BUILDINGS.pkl MAP.json OUT_DIR
BUILDINGS.pkl: (Overture buildings and parts, line, E0, N0). MAP.json: statues, eastbound lanes and cross streets, in the draft's metres."""
import base64, json, math, pickle, sys, zlib
import numpy as np
draft, ovf, mapf, out = sys.argv[1:5]
p = json.load(open(draft)); r, m = p["route"], p["map"]
ov, _, E0, N0 = pickle.load(open(ovf, "rb")); X = json.load(open(mapf))
shift = np.array([E0 - X["E0"], X["N0"] - N0], float)
line = np.array([q[:2] for q in r["pts"]], float)
STONE = [0xd8dadc, 0xe6e4de, 0xc9bfae, 0xb9a58c, 0xd6cfc0, 0xa89c8c, 0xc8a98a, 0xb7b4ad, 0xe0d8c8, 0x9c8f86, 0xbfa58f, 0xcfc4ae]
GLASS = [0x8fb4d2, 0x5d6f80, 0x9fc0d8, 0x4a3f3c, 0x6e98b0, 0x394654, 0xb4c8d4]
# the towers people know by sight: colour and whether it reads as glass. No names or logos are drawn
NAMED = {"Torre Mayor": (0x6e8f9e, 1), "Torre BBVA": (0xb47a52, 1), "Torre Reforma": (0x8d8578, 0), "Chapultepec Uno": (0x7f93a6, 1),
         "Torre Libertad": (0x93a8b8, 1), "HSBC": (0x6d7f8c, 1), "Bolsa Mexicana de Valores": (0x5e7f92, 1), "Estela de Luz": (0xd9d4c4, 0)}
rows, parents = [], {t["building_id"] for t in ov["building_part"] if t.get("building_id")}
named_at = []
for b in ov["building"]:
    if b["name"] in NAMED: named_at.append((b["rings"][0].mean(0), NAMED[b["name"]]))
for kind in ("building", "building_part"):
    for b in ov[kind]:
        if kind == "building" and b["id"] in parents: continue
        h = b.get("height") or (b.get("num_floors") or 0) * 3.4
        seed = zlib.crc32(b["id"].encode())
        for ring in b["rings"][:1]:
            q = ring + shift
            if np.allclose(q[0], q[-1]): q = q[:-1]
            if len(q) < 3: continue
            c = q.mean(0); d = float(np.hypot(*(line - c).T).min())
            hh = h or 7 + seed % 4 * 3.2
            if not (d < 170 or d < 420 and hh >= 30 or d < 1700 and hh >= 90): continue
            if len(q) > 24: q = q[:: len(q) // 24 + 1]
            if d < 9: continue
            if any(np.hypot(*(c - np.array(X[k]))) < r_ for k, r_ in (('angel', 45), ('diana', 18))): continue   # the monuments are drawn by hand
            look = next((v for at, v in named_at if np.hypot(*(ring.mean(0) - at)) < 45 and hh > 40), NAMED.get(b["name"]))
            glass = look[1] if look else int(hh > 55 or (hh > 25 and seed % 3 == 0))
            col = look[0] if look else (GLASS if glass else STONE)[seed % (len(GLASS) if glass else len(STONE))]
            if np.hypot(*(c - [-370, 625])) < 40 and hh > 12: glass, col = 1, 0x2f7d68
            rows.append([round(hh, 1), round(float(b.get("min_height") or 0), 1), col, glass, 0, 0, "1" * len(q), 1] + [round(float(v), 1) for v in q.ravel()])
print("buildings", len(rows))
m["build"] = []; m.pop("life", None); m["water"] = []   # no cars: the avenue is closed to them
L = float(np.r_[0, np.cumsum(np.hypot(*np.diff(line, axis=0).T))][-1])
r["name"] = "Mexico City (preview)"; r["season"] = "summer"; r["props"]["rails"] = []
r["road"] = {"edge": [[0, round(L, 1), "one"]], "centre": [[0, round(L, 1), "none"]], "gaps": []}
r["weekend"] = {"ends": []}
r["fine"] = [[round(L - 0.1, 1), round(L - 0.1, 1)], [round(L - 4, 1), round(L, 1)]]   # where the people on the road turn round
r["mex"] = {"blocks": rows, "statues": X["statues"], "other": X["other"], "cross": X["cross"], "angel": X["angel"], "diana": X["diana"]}
m["credit"] = ("Map data: OpenStreetMap contributors, ODbL. Heights: Copernicus DEM GLO-30, ESA. Land cover: ESA WorldCover 2021, CC BY 4.0. "
               "Trees: Meta and World Resources Institute canopy height, CC BY 4.0. Buildings: Overture Maps Foundation, ODbL.")
open(out + "/mexico-city-scan.bin", "wb").write(base64.b64decode(r["scan"].split(",", 1)[1])); r["scan"] = "mexico-city-scan.bin"
for name, o in (("mexico-city.json", r), ("mexico-city-map.json", m)):
    open(out + "/" + name, "w").write(json.dumps(o, ensure_ascii=False, separators=(",", ":")))
print("length %.0f m" % L)
