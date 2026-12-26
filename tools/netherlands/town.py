"""What a person made along a ride in the Netherlands, square by square, for tools/world_dutch.js: street surfaces, water, houses with their roofs,
bridge decks, quay walls, boats, lampposts, bicycle racks, parked cars. All of it measured: BGT and BAG (land register), 3DBAG, AHN (laser scan).
python3 town.py [ix,iz ...]          after ground.py and houses.py. Writes d/<ix>_<iz>.bin and town.json"""
from nl import *
from nl import _B
from ground import window, half, fill, dist
from multiprocessing import Pool
from shapely.affinity import rotate
NOWMAX = 1900   # squares farther than this from the route hold nothing
R10 = lambda v: np.round(np.asarray(v) * 10).astype(int)
def rings(g, ox, oz, tol, small=3.):
    """outlines in decimetres from the square's corner, each point as the step from the one before"""
    r = []
    for p in (g.geoms if hasattr(g, "geoms") else [g]):
        if p.geom_type != "Polygon" or p.area < small: continue
        p = shapely.simplify(p, tol)
        if p.is_empty or p.geom_type != "Polygon": continue
        r.append([[int(v) for v in np.diff(R10(np.array(o.coords)[:-1] - [ox, oz]), axis=0, prepend=[[0, 0]]).ravel()] for o in [p.exterior] + [i for i in p.interiors if Polygon(i).area > small]])
    return r
# ---- what lies on the ground: 1 asphalt 2 red asphalt 3 brick road 4 tiles 5 parking 6 tram 7 old brick 8 yard 9 lawn 10 shrubs 11 meadow 12 arable 13 reed 14 gravel, sand 15 concrete
def surface(kind, p):
    f, v, w = p.get("bgt-functie", ""), p.get("bgt-fysiekVoorkomen", ""), p.get("plus-fysiekVoorkomen", "") or ""; old = "gebakken" in w
    if kind == "wegdeel":
        if f == "fietspad": return 2 if v.startswith("gesloten") else 7 if old else 3
        if f == "OV-baan" or f == "spoorbaan": return 6
        if f == "parkeervlak": return 5
        if f in ("voetpad", "voetgangersgebied", "voetpad op trap"): return 1 if "asfalt" in w else 7 if old else 4 if v.startswith("open") else 15 if v.startswith("gesloten") else 14
        return (7 if old else 3) if v.startswith("open") else 14 if v in ("onverhard", "half verhard") else 1
    if v in ("groenvoorziening", "grasland overig"): return 10 if re.search("heester|bospl|struik|plant", w) else 9
    if v == "grasland agrarisch": return 11
    if v == "bouwland": return 12
    if v in ("rietland", "moeras"): return 13
    if re.search("bos|struiken|houtwal", v): return 10
    if v == "erf": return 8
    if v == "zand" or v in ("onverhard", "half verhard"): return 14
    if v.startswith("open"): return 7 if old else 4 if "tegel" in w else 3
    if v.startswith("gesloten"): return 15
    return 0
RANK = {11: 0, 12: 0, 9: 1, 13: 1, 10: 2, 8: 2, 14: 3, 15: 3}

def fit(x, z, h, g):
    """a roof with one ridge over an outline, or a flat one: (eave, ridge, direction, a spot on the ridge, share of the bumps it explains)"""
    r = np.array(shapely.minimum_rotated_rectangle(g).exterior.coords); a, b = r[1] - r[0], r[2] - r[1]; best = None; hm = np.median(h); lo, hi = np.percentile(h, [3, 97]); h = np.clip(h, hm - 7, hm + 7); flat = np.sqrt(np.mean((h - hm) ** 2)); P = np.array(g.exterior.coords)
    for d in (a, b):
        l = np.hypot(*d)
        if l < 1: continue
        d = d / l; n = np.array([-d[1], d[0]]); u = x * n[0] + z * n[1]; e = P @ n; w0, w1 = e.min(), e.max()
        for c in np.linspace(w0 + .3 * (w1 - w0), w1 - .3 * (w1 - w0), 7):
            t = np.abs(u - c); tm = t.mean(); s = -((t - tm) * (h - hm)).sum() / max(((t - tm) ** 2).sum(), 1e-6); q = h.mean() + s * tm
            if s <= .12: continue
            s = min(s, 2.2); q = np.median(h + s * t); e_ = np.sqrt(np.mean(np.minimum(np.abs(h - q + s * t), 3) ** 2))
            if best is None or e_ < best[0]: best = (e_, q - s * max(w1 - c, c - w0), q, np.arctan2(d[1], d[0]), n * c + d * ((x * d[0] + z * d[1]).mean()))
    if best is None or best[0] > .72 * flat or best[2] - best[1] < 1: return float(np.percentile(h, 60)), float(np.percentile(h, 60)), 0., (0, 0), 0
    return float(best[1]), float(min(best[2], hi + .3)), float(best[3]), best[4], 1 - best[0] / max(flat, .01)

OLD = {"Volendam", "Edam", "Monnickendam"}
def style(year, use, area, h, d0, wood, glass):
    """1 canal brick 2 1850 to 1915 3 between the wars 4 1946 to 1975 5 1976 to 2000 6 new 7 painted wood 8 dark shed or barn 9 hall 10 church 11 glasshouse 12 tall flats"""
    if glass: return 11
    u = use.lower(); live = "woon" in u; big = area > 500
    if "industrie" in u and not live and big: return 9
    if "bijeenkomst" in u and h > 11 and year < 1940 and area > 180: return 10
    if not use or use in ("[]", "None", "nan") or (not live and area < 60):
        if area < 70: return 8
        if area > 350: return 9 if year > 1960 else 8
        return 8 if wood else 5
    if wood and year < 1930 and area < 190 and h < 11: return 7
    if h > 24 and year > 1945: return 12 if year < 1995 else 6
    return 1 if year < 1851 else 2 if year < 1916 else 3 if year < 1946 else 4 if year < 1976 else 5 if year < 2001 else 6

def load():
    """the shapes near the route; kept in near.pkl, so that a second run starts at once"""
    global H, HT, HK, ROADT, PV, DK, DKT, QW, QT, OBJ
    if not os.path.exists(OUT + "near.pkl"): pickle.dump(gather(), open(OUT + "near.pkl", "wb"), 4)
    H, PV, DK, QW, OBJ = pickle.load(open(OUT + "near.pkl", "rb")); HT = shapely.STRtree(H["g"]); HK = cKDTree(shapely.get_coordinates(shapely.centroid(H["g"]))); ROADT = shapely.STRtree([p[0] for p in PV if p[4] >= 5 and p[1] < 8]); DKT = shapely.STRtree([g for g, _ in DK]); QT = shapely.STRtree([g for g, _ in QW])
def gather():
    T = pickle.load(open(OUT + "houses.pkl", "rb")); keep = (T["d"] < 190) | (T["seen"] > 0); keep &= shapely.area(T["g"]) > 7; H = T; H["keep"] = keep
    PV = []; L = shapely.simplify(LineString(C), .5); shapely.prepare(L)
    for kind in ("begroeidterreindeel", "onbegroeidterreindeel", "ondersteunendwegdeel", "wegdeel"):
        b = bgt(kind); g = np.array([q for q, _ in b]); d = np.full(len(g), 1e9); c = shapely.get_coordinates(shapely.centroid(g)); k = np.where(cKDTree(C[::4]).query(c)[0] < 700)[0]; d[k] = shapely.distance(g[k], L)
        for i in np.where(d < 130)[0]:
            p = b[i][1]; s = surface(kind, p); up = int(p.get("relatieveHoogteligging", "0") or 0)
            if s and up >= 0: PV.append((g[i], s, up, d[i], RANK.get(s, 5) + 10 * up + (kind == "wegdeel")))
    b = bgt("overbruggingsdeel"); DK = [(g, p) for g, p in b if p.get("relatieveHoogteligging", "0") != "0" and p.get("typeOverbruggingsdeel", "dek") == "dek"]; d = shapely.distance(np.array([g for g, _ in DK]), L); DK = [k for k, e in zip(DK, d) if e < 330]
    QW = [(g, p.get("bgt-type") or p.get("plus-type") or "") for g, p in bgt("scheiding")]; d = shapely.distance(np.array([g for g, _ in QW]), L); QW = [k for k, e in zip(QW, d) if e < 170]
    OBJ = {}
    for kind, sub, far, name in (("paal", "lichtmast", 150, "lamp"), ("paal", "afsluitpaal", 70, "bollard"), ("straatmeubilair", "fietsenrek", 80, "rack"), ("straatmeubilair", "bank", 80, "bench"), ("straatmeubilair", "abri", 140, "abri"), ("bord", "straatnaambord", 60, "name"), ("bord", "wegwijzer", 60, "guide"), ("bord", "plaatsnaambord", 60, "place"), ("bak", "afval", 70, "bin"), ("kunstwerkdeel", "hoogspanningsmast", 1500, "pylon")):
        l = [g for g, p in bgt(kind) if sub in " ".join(str(v) for v in p.values())]
        if not l: print("none:", sub); continue
        q = shapely.get_coordinates(shapely.centroid(l)); d, n = cKDTree(C).query(q); k = d < far; ang = np.zeros(len(l))
        for i, g in enumerate(l):
            if g.geom_type != "Point" and k[i]: r = np.array(shapely.minimum_rotated_rectangle(g).exterior.coords) if g.geom_type == "Polygon" else np.array(g.coords if g.geom_type == "LineString" else g.geoms[0].coords)[[0, -1, 0]]; e = np.diff(r, axis=0)[:2]; e = max(e, key=lambda v: np.hypot(*v)); ang[i] = np.arctan2(e[1], e[0]); 
        t = C[np.minimum(n + 1, len(C) - 1)] - C[np.maximum(n - 1, 0)]; side = np.arctan2(C[n][:, 1] - q[:, 1], C[n][:, 0] - q[:, 0]); lg = np.array([g.length / (2 if g.geom_type == "Polygon" else 1) if g.geom_type != "Point" else 0 for g in l]); OBJ[name] = np.c_[q, np.where(np.array([g.geom_type == "Point" for g in l]), side, ang), lg][k]
    HG = [g for g, p in bgt("vegetatieobject") if g.geom_type != "Point"]; d = shapely.distance(np.array(HG), L); OBJ["hedge"] = [g for g, e in zip(HG, d) if e < 80]; return H, PV, DK, QW, OBJ

def boats(m, up, W, X0, Y1):
    """what stands out of the water, cut into single boats: a lump without the shape of one boat is worn down cell by cell until it falls apart"""
    out = []; todo = [(nd.binary_opening(m, np.ones((2, 2))), 0, 0, 0)]; cross = nd.generate_binary_structure(2, 1)
    while todo:
        M, r0, c0, worn = todo.pop(); lab, _ = nd.label(M)
        for i, sl in enumerate(nd.find_objects(lab)):
            q = lab[sl] == i + 1; k = q.sum() / 4; at = (slice(r0 + sl[0].start, r0 + sl[0].stop), slice(c0 + sl[1].start, c0 + sl[1].stop))
            if k < (5, 3, 1.5, 1)[worn]: continue
            v, u = np.nonzero(q); x, z = from_rd(X0 + (u + at[1].start + .5) / 2, Y1 - (v + at[0].start + .5) / 2); r = shapely.minimum_rotated_rectangle(shapely.multipoints(np.c_[x, z])); ok = r.geom_type == "Polygon"
            if ok:
                r = np.array(r.exterior.coords); e1, e2 = r[1] - r[0], r[2] - r[1]; l1, l2 = np.hypot(*e1) + .5, np.hypot(*e2) + .5; e1, l1, l2 = (e1, l1, l2) if l1 > l2 else (e2, l2, l1); full = k / (l1 * l2); l1 += worn; l2 += worn; cen = r[:4].mean(0)
                ok = full > (.6 if worn else .52) and l1 > 3.4 and l1 / l2 > 1.7 and l1 < 45 and l2 < 7.5
            if ok: out.append([*cen, int(round(np.degrees(np.arctan2(e1[1], e1[0])))), int(l1 * 10), int(l2 * 10), int(np.percentile(up[at][q], 80) * 10), int(round(float(np.median(W[at][q])) * 100))])
            elif worn < 3 and k < 4000: todo.append((nd.binary_erosion(np.pad(q, 1), cross)[1:-1, 1:-1], at[0].start, at[1].start, worn + 1))
    return out

def one(t):
    ix, iz = t; x0, z0 = ix * 512, iz * 512; bx = box(x0, z0, x0 + 512, z0 + 512); D = {}; inn = lambda q: (np.floor(q[:, 0] / 512) == ix) & (np.floor(q[:, 1] / 512) == iz); rng = np.random.default_rng(abs(ix * 7919 + iz)); stat = collections.Counter()
    dm = max(float(cKDTree(C).query([x0 + 256, z0 + 256])[0]) - 362, 0); near = dm < 330
    # ---- street surfaces
    l = []
    for n in PVT.query(bx):
        g, s, up, d, rk = PV[n]; c = CPV[n]
        if int(c[0] // 512) != ix or int(c[1] // 512) != iz: continue
        for r in rings(g, x0, z0, .12 if d < 45 else .35): l.append([rk, s, up, r])
    l.sort(key=lambda e: e[0]); D["p"] = [[s + 20 * (up > 0), *r] for _, s, up, r in l]
    # ---- water, all of it near the route and the wide waters farther off
    w = []
    for n in WATER.query(bx):
        g = WATER.geometries[n]; q = CWA[n]
        if int(q[0] // 512) != ix or int(q[1] // 512) != iz: continue
        d = DWA[n]
        if d > 420 and g.area < 4000 or d > 1500 and g.area < 60000: continue
        for r in rings(g, x0, z0, .15 if d < 60 else .5 if d < 300 else 2, 12): w.append([int(round(WLEV[n] * 100)), *r])
    if w: D["w"] = w
    # ---- the scan's heights over this square, for roofs, decks and boats
    ks = [n for n in HK.query_ball_point([x0 + 256, z0 + 256], 370) if H["keep"][n]]; ks = [n for n in ks if inn(HK.data[n][None])[0]]
    if ks or near:
        cx, cy = to_rd([x0 - 30, x0 + 542, x0 - 30, x0 + 542], [z0 - 30, z0 - 30, z0 + 542, z0 + 542]); X0, Y0, X1, Y1 = np.floor(min(cx)), np.floor(min(cy)), np.ceil(max(cx)), np.ceil(max(cy)); s5 = window(X0, Y0, X1, Y1, "dsm"); tf = from_origin(X0, Y1, .5, .5)
        def at(F, x, z, st=.5, o=1): e, y = to_rd(x, z); return nd.map_coordinates(F, [(Y1 - y) / st - .5, (e - X0) / st - .5], order=o, mode="nearest")
        g1 = fill(half(window(X0, Y0, X1, Y1, "dtm"))) if near else None
    # ---- houses
    hs = []
    if ks:
        G = H["g"][ks]; inner = rd([shapely.buffer(g, -.45) for g in G]); inner = [(p, n + 1) for n, p in enumerate(inner) if not p.is_empty]; I = features.rasterize(inner, out_shape=s5.shape, transform=tf, dtype="int32") if inner else np.zeros(s5.shape, "int32"); v, u = np.nonzero((I > 0) & np.isfinite(s5)); idx = I[v, u]; o = np.argsort(idx, kind="stable"); v, u, idx = v[o], u[o], idx[o]; px, pz = from_rd(X0 + (u + .5) / 2, Y1 - (v + .5) / 2); ph = s5[v, u]; cut = np.searchsorted(idx, np.arange(1, len(ks) + 2)); pn, pt, pb, pg = H["parts"]
        for m, n in enumerate(ks):
            g = shapely.simplify(H["g"][n], .25); g = g if g.geom_type == "Polygon" and not g.is_empty else H["g"][n]; g = shapely.geometry.polygon.orient(Polygon(g.exterior), 1.); ar = g.area; y0 = H["ground"][n]; top = H["top"][n]; yr = H["year"][n]; yr = yr if np.isfinite(yr) and yr > 1100 else 1700; k = slice(cut[m], cut[m + 1]); x, z, h = px[k], pz[k], ph[k]
            if not np.isfinite(y0): y0 = H["base"][n] if np.isfinite(H["base"][n]) else (np.percentile(h, 2) - 3 if len(h) else 0)
            if len(h) < 6:
                e = r = top; th, sp, q = 0., (0, 0), 0
            else: e, r, th, sp, q = fit(x, z, h, g)
            if r - y0 < 1.9: continue
            e = max(e, y0 + 1.7); r = max(r, e); km = float(CKM.query(HK.data[n])[1] * 5 / 1000); wood = 11 < km < 31 and rng.random() < (.8 if yr < 1930 else .15); reach = min(max(H["seen"][n], 0), 95 * (r - y0)); st = style(yr, H["use"][n], ar, r - y0, km, wood, H["use"][n].find("kas") >= 0)
            # a big building with parts of very different heights is drawn as those parts
            parts = np.where(pn == n)[0]; blocks = [(g, y0, e, r, th, sp, st)]
            if len(parts) > 1 and (ar > 260 or st == 10) and (q < .45) and len(h) > 30 and np.percentile(h, 97) - np.percentile(h, 10) > 3.5:
                blocks = []
                for j in parts:
                    p = shapely.force_2d(shapely.from_wkb(pg[j])); p = flip(shapely.transform(p, lambda c: np.c_[_B.transform(c[:, 0], c[:, 1])])); p = max(p.geoms, key=lambda c: c.area) if p.geom_type == "MultiPolygon" else p
                    p = shapely.simplify(p, .3)
                    if p.geom_type != "Polygon" or p.area < 9: continue
                    p = shapely.geometry.polygon.orient(Polygon(p.exterior), 1.); m2 = shapely.contains_xy(p, x, z); hh = h[m2]; e2, r2, t2, s2 = pt[j], pt[j], 0., (0, 0)
                    if len(hh) > 12: e2, r2, t2, s2, _ = fit(x[m2], z[m2], hh, p)
                    if st == 10 and len(hh) > 8 and np.percentile(hh, 99) - e2 > 5 and p.area < 160: r2 = float(np.percentile(hh, 99.5)); e2 = min(e2, r2 - 5); t2 = 9.   # a spire
                    if r2 - y0 > 2: blocks.append((p, y0, max(e2, y0 + 1.7), max(r2, e2), t2, s2, st))
                if len(blocks) > 60: blocks = sorted(blocks, key=lambda b: -b[0].area)[:60]
            for g_, y_, e_, r_, th_, sp_, st_ in blocks:
                P = np.array(g_.exterior.coords)[:-1]; Q = np.roll(P, -1, 0); L = np.hypot(*(Q - P).T); N = np.c_[(Q - P)[:, 1], -(Q - P)[:, 0]] / np.maximum(L, .01)[:, None]; code = [1] * len(P)
                if len(blocks) == 1:
                    o1 = [P + (Q - P) * f + N * .35 for f in (.25, .5, .75)]; nb = [HT.query(shapely.points(o), predicate="within") for o in o1]; hit = np.zeros((3, len(P)))
                    for f, (i1, i2) in enumerate(nb): hit[f, i1] = np.where(i2 == n, 0, H["top"][i2])
                    for i in np.where((hit > e_ - .7).all(0))[0]: code[i] = 0
                if DHO[n] < 260 and near:
                    q2 = np.vstack([P + (Q - P) * .5 + N * 2.2, P + (Q - P) * .5 + N * 5.]); f = np.zeros(len(q2), bool); f[ROADT.query(shapely.points(q2), predicate="within")[0]] = True; f = f[:len(P)] | f[len(P):]
                    for i in np.where(f)[0]:
                        if code[i] and L[i] > 2.2: code[i] = 3 if "winkel" in H["use"][n] and L[i] > 3 else 2
                    if st_ in (1, 2) and yr < 1890 and len(blocks) == 1:
                        for i in range(len(P)):
                            dd = (Q[i] - P[i]) / max(L[i], .01)
                            if code[i] in (2, 3) and 3.8 < L[i] < 10.5 and (r_ - e_ < 1 or abs(dd[0] * np.cos(th_) + dd[1] * np.sin(th_)) < .35): code[i] += 4   # the gable of a canal house stands on this wall
                spd = R10(np.array(sp_) - [x0, z0]) if r_ > e_ + .3 else (0, 0); rc = 9 if r_ - e_ > .3 and th_ == 9. else 0
                hs.append([st_, int(round(y_ * 10)), int(round(e_ * 10)), int(round(r_ * 10)), 999 if rc else int(round(np.degrees(th_))), int(spd[0]), int(spd[1]), int(reach // 10), int(min(max(yr, 1500), 2025)), "".join(map(str, code)), [int(q) for q in np.diff(R10(P - [x0, z0]), axis=0, prepend=[[0, 0]]).ravel()]]); stat["house"] += 1; stat["corner"] += len(P)
    if hs: D["h"] = hs
    if near:
        # ---- decks: outline with the height at every corner; 1 where a railing stands
        dk = []; s1 = nd.generic_filter if 0 else None; S1 = np.where(np.isfinite(s5), s5, np.nan)
        for n in DKT.query(bx):
            g = DK[n][0]; c = np.array(g.representative_point().coords)[0]
            if not inn(c[None])[0] or g.geom_type != "Polygon": continue
            P = shapely.simplify(Polygon(g.exterior), .12); P = np.array(shapely.segmentize(shapely.geometry.polygon.orient(P, 1.), 4.).exterior.coords)[:-1]; ins = shapely.buffer(g, -.7); core = shapely.buffer(g, -1.2); core = ins if core.is_empty else core; core = g if core.is_empty else core
            gx, gy = np.meshgrid(np.arange(-6, 6.1, 1.), np.arange(-6, 6.1, 1.)); q = np.unique(np.round((P[:, None] + np.c_[gx.ravel(), gy.ravel()][None]).reshape(-1, 2)), axis=0); q = q[shapely.contains_xy(core, q[:, 0], q[:, 1])]
            if len(q) < 4: q = c[None]
            y = at(np.nan_to_num(S1, nan=-99), q[:, 0], q[:, 1], o=0); ok = y > -50; q, y = q[ok], y[ok]
            if not len(y): continue
            kt = cKDTree(q); hh = np.array([np.percentile(y[kt.query(p, k=min(14, len(q)))[1]], 30) for p in P]); hh = nd.gaussian_filter1d(hh, 1.2, mode="wrap"); N = np.roll(P, -1, 0) - P; ll = np.maximum(np.hypot(*N.T), .01); mid = P + N / 2 + np.c_[N[:, 1], -N[:, 0]] / ll[:, None] * .8; pts = shapely.points(mid); bad = np.zeros(len(P), bool)
            for tr in (ROADT, DKT): bad[tr.query(pts, predicate="within")[0]] = True
            wat = np.zeros(len(P), bool); wat[WATER.query(pts, predicate="within")[0]] = True; low = at(g1, *mid.T, st=1.) < hh - 1.; rail = ~bad & (wat | low)
            dk.append([[int(v) for v in np.diff(np.c_[R10(P - [x0, z0]), R10(hh)], axis=0, prepend=[[0, 0, 0]]).ravel()], "".join("01"[int(v)] for v in rail)])
        if dk: D["k"] = dk
        # ---- quays
        qs = []
        for n in QT.query(bx):
            g, ty = QW[n]
            if not any(v in ty for v in ("kademuur", "damwand", "walbescherming", "muur")): continue
            for p in (g.geoms if hasattr(g, "geoms") else [g]):
                if p.geom_type == "Polygon":
                    r = np.array(shapely.minimum_rotated_rectangle(p).exterior.coords); p = p.exterior if p.area > .3 else LineString([r[0], r[2]])
                p = shapely.simplify(LineString(p.coords), .15); P = np.array(shapely.segmentize(p, 12).coords); c = P[len(P) // 2]
                if len(P) < 2 or p.length < 2 or not inn(c[None])[0]: continue
                i1 = WATER.query(shapely.points(c), predicate="dwithin", distance=2.5)
                if not len(i1): continue
                lv = WLEV[i1[0]]; v = P[1:] - P[:-1]; nn = np.c_[v[:, 1], -v[:, 0]] / np.maximum(np.hypot(*v.T), .01)[:, None]; m = (P[1:] + P[:-1]) / 2; wa, wb = [near_poly(WATER, m + nn * s * 1.2, 0) for s in (1, -1)]
                if wa.sum() == wb.sum(): continue
                sg = -1 if wa.sum() > wb.sum() else 1; nv = np.vstack([nn, nn[-1:]]); y = at(g1, *(P + nv * sg * 1.6).T, st=1.); y = np.clip(y, lv + .15, lv + 4.5); y = np.minimum(y, np.median(y) + .5)
                qs.append([2 if "damwand" in ty else 3 if "wal" in ty else 1, int(round(lv * 100)), -sg, [int(v) for v in np.diff(np.c_[R10(P - [x0, z0]), R10(y)], axis=0, prepend=[[0, 0, 0]]).ravel()]])
        if qs: D["q"] = qs
        # ---- boats: what stands out of the water in the scan
        ww = [(shapely.buffer(WRD[i], -.5), WLEV[i]) for i in WTREE.query(box(X0, Y0, X1, Y1)) if WRD[i].area > 60]; ww = [q for q in ww if not q[0].is_empty]; bo = []
        if ww:
            W = features.rasterize(ww, out_shape=s5.shape, transform=tf, fill=-99., dtype="float32"); dkm = features.rasterize([(p.buffer(1.5), 1) for p in rd([DK[n][0] for n in DKT.query(shapely.buffer(bx, 40))])], out_shape=s5.shape, transform=tf) if len(DKT.query(shapely.buffer(bx, 40))) else np.zeros(s5.shape, "u1"); up = np.nan_to_num(s5 - W); m = (W > -90) & (dkm == 0) & (up > .45) & (up < 6)
            for b in boats(m, up, W, X0, Y1):
                if inn(np.array([b[:2]]))[0] and dist(b[0], b[1]) <= 330: bo.append([*map(int, R10(np.array(b[:2]) - [x0, z0])), *b[2:]])
        if bo: D["b"] = bo; stat["boat"] += len(bo)
        # ---- parked cars, in the bays the town drew for them
        cs = []
        for n in PVT.query(bx):
            g, s, up, d_, _ = PV[n]
            if s != 5 or d_ > 110 or g.geom_type != "Polygon" or int(CPV[n][0] // 512) != ix or int(CPV[n][1] // 512) != iz: continue
            r = np.array(shapely.minimum_rotated_rectangle(g).exterior.coords); e1, e2 = r[1] - r[0], r[2] - r[1]; e1, e2 = (e1, e2) if np.hypot(*e1) > np.hypot(*e2) else (e2, e1); L1, L2 = np.hypot(*e1), np.hypot(*e2)
            if L2 < 1.6: continue
            e1, e2 = e1 / L1, e2 / L2; c = r[:4].mean(0); par = L2 < 3.6; st = 5.9 if par else 2.5; rows = [0.] if L2 < 8.5 else [-L2 / 2 + 2.6, L2 / 2 - 2.6]
            for o in rows:
                for f in np.arange(-L1 / 2 + st / 2, L1 / 2 - st / 2 + .3, st):
                    p = c + e1 * f + e2 * o
                    if rng.random() < .24 or not g.contains(Point(p)): continue
                    v = e1 if par else e2; v = v if rng.random() < .5 else -v; cs.append([*map(int, R10(p - [x0, z0])), int(round(np.degrees(np.arctan2(v[1], v[0])) + rng.normal(0, 1.2)))])
        if cs: D["c"] = cs; stat["car"] += len(cs)
        for name, q in OBJ.items():
            if name == "hedge":
                l = []
                for g in q:
                    c = np.array(g.centroid.coords)[0]
                    if inn(c[None])[0]:
                        for r in rings(g, x0, z0, .3, 1.): l.append(r[0])
                        if g.geom_type == "LineString": 
                            for r in rings(g.buffer(.4, cap_style="flat"), x0, z0, .2, .5): l.append(r[0])
                if l: D["hedge"] = l
                continue
            k = inn(q[:, :2])
            if k.any(): D[name] = [[*map(int, R10(p[:2] - [x0, z0])), int(round(np.degrees(p[2]))), int(p[3] * 10)] for p in q[k]]
    if not any(D.values()): return ix, iz, 0, stat
    b = gzip.compress(json.dumps(D, separators=(",", ":")).encode(), 9, mtime=0); open(OUT + "d/%d_%d.bin" % (ix, iz), "wb").write(b)
    for k, v in D.items(): stat["z_" + k] += len(gzip.compress(json.dumps(v, separators=(",", ":")).encode()))
    return ix, iz, len(b), stat

if __name__ == "__main__":
    t0 = time.time(); L = shapely.simplify(LineString(C), 1); shapely.prepare(L); load(); PVT = shapely.STRtree([p[0] for p in PV]); CKM = cKDTree(C); DHO = CKM.query(HK.data)[0]
    # each shape belongs to the square of its spot nearest the route, so that it is there when the rider is
    def home(gs):
        gs = np.array(gs); s = shapely.shortest_line(gs, L); return shapely.get_coordinates(shapely.get_point(s, 0))
    wg = np.array(WATER.geometries); f = OUT + "homes.pkl"
    if not os.path.exists(f): pickle.dump((home([p[0] for p in PV]), home(wg), shapely.distance(wg, L)), open(f, "wb"))
    CPV, CWA, DWA = pickle.load(open(f, "rb")); print("ready", len(PV), round(time.time() - t0), flush=True)
    os.makedirs(OUT + "d", exist_ok=True); J = sorted({(int(a // 512), int(b // 512)) for q in (CPV, HK.data[H["keep"]], CWA[(DWA < 420) | (np.array([g.area for g in wg]) > 60000)]) for a, b in q}); J = [j for j in J if max(CKM.query([j[0] * 512 + 256, j[1] * 512 + 256])[0] - 362, 0) < NOWMAX]
    if len(sys.argv) > 1: J = [j for j in J if "%d,%d" % j in sys.argv[1:]]
    tot = collections.Counter(); n = 0
    with Pool(4) as p:
        for ix, iz, b, s in p.imap_unordered(one, J, chunksize=2): tot.update(s); tot["bytes"] += b; n += b > 0
    print("squares", n, dict(tot), round(time.time() - t0), "s")
