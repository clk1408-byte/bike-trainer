"""Which houses can be seen from the route, and the shape of each: eaves and ridge from the laser scan, age and use from the land register.
python3 houses.py            needs nl.py's folders and ground.py's downloads. Writes houses.pkl"""
from nl import *
from nl import _B
import pyarrow.parquet as pq
from multiprocessing import Pool
A = RAW + "ahn/"

def table():
    """every building within 2.5 km: outline in the ride's metres, ground, top, year, what it is used for"""
    t = pq.read_table(RAW + "pand.parquet", columns=["identificatie", "geom", "b3_h_maaiveld", "b3_h_nok", "b3_dak_type", "oorspronkelijkbouwjaar", "bbox"]); b = t["bbox"].combine_chunks(); x, z = from_rd((b.field("xmin").to_numpy() + b.field("xmax").to_numpy()) / 2, (b.field("ymin").to_numpy() + b.field("ymax").to_numpy()) / 2)
    d = cKDTree(C[::2]).query(np.c_[x, z])[0]; k = np.where(d < 2500)[0]; t = t.take(k); d = d[k]
    g = flip(shapely.transform(shapely.force_2d(shapely.from_wkb(t["geom"].to_pylist())), lambda p: np.c_[_B.transform(p[:, 0], p[:, 1])])); g = np.array([max(p.geoms, key=lambda q: q.area) if p.geom_type == "MultiPolygon" else p for p in g])
    ids = [i.split(".")[-1] for i in t["identificatie"].to_pylist()]; f = lambda n: np.array([v if v is not None else np.nan for v in t[n].to_pylist()], float)
    p = pq.read_table(RAW + "lod13.parquet", columns=["identificatie", "height", "base_height", "gebruiksdoel", "geom"]); want = {i: n for n, i in enumerate(ids)}; pi = [i.split(".")[-1] for i in p["identificatie"].to_pylist()]; q = np.array([n for n, i in enumerate(pi) if i in want]); p = p.take(q); pn = np.array([want[pi[n]] for n in q])
    use = [""] * len(ids); hi = np.full(len(ids), np.nan); base = np.full(len(ids), np.nan); ph = np.array(p["height"].to_pylist(), float); pb = np.array([v if v is not None else np.nan for v in p["base_height"].to_pylist()], float)
    for n, u in zip(pn, p["gebruiksdoel"].to_pylist()): use[n] = str(u or "")
    np.fmax.at(hi, pn, ph); np.fmin.at(base, pn, pb)
    return dict(id=ids, g=g, d=d, ground=f("b3_h_maaiveld"), nok=f("b3_h_nok"), roof=t["b3_dak_type"].to_pylist(), year=f("oorspronkelijkbouwjaar"), use=use, hi=hi, base=base, parts=(pn, ph, pb, [bytes(v) for v in p["geom"].to_pylist()]))

def seen(args):
    """rays over the roofs from spots along the route: the farthest spot each building is seen from"""
    X, Z, far, H, I, x0, z0 = args[0], args[1], args[2], *GRID; r = [2.]
    while r[-1] < far: r.append(r[-1] + max(2.5, r[-1] * .012))
    r = np.array(r); a = np.arange(0, 2 * np.pi, .008); dx, dz = np.cos(a)[:, None] * r, np.sin(a)[:, None] * r; best = {}
    for x, z, y in zip(X, Z, args[3]):
        u, v = ((x + dx - x0) / 3).astype(int), ((z + dz - z0) / 3).astype(int); np.clip(u, 0, H.shape[1] - 1, out=u); np.clip(v, 0, H.shape[0] - 1, out=v); s = (H[v, u] - y) / r; m = np.maximum.accumulate(s, 1); k = s >= np.c_[np.full((len(a), 1), -9.), m[:, :-1]] + np.minimum(.004, .15 / r); i = I[v, u]; k &= i > 0; ii = i[k]; rr = np.broadcast_to(r, i.shape)[k]
        o = np.argsort(rr); 
        for n, e in zip(ii[o], rr[o]):
            if best.get(n, 0) < e: best[n] = e
    return best

if __name__ == "__main__":
    t0 = time.time(); T = table(); g = T["g"]; print("buildings", len(g), round(time.time() - t0), flush=True)
    top = np.fmax(T["hi"], T["nok"]); top = np.where(np.isfinite(top), top, T["ground"] + 5); T["top"] = top; x0, z0 = C.min(0) - 2600; w, h = ((C.max(0) + 2600 - [x0, z0]) / 3).astype(int); tf = rasterio.Affine(3, 0, x0, 0, 3, z0); o = np.argsort(np.nan_to_num(top))
    I = features.rasterize([(g[n], n + 1) for n in o], out_shape=(h, w), transform=tf, dtype="int32"); H = np.r_[-1.5, np.nan_to_num(top, nan=3)].astype("f4")[I]; GRID = (H, I, x0, z0); print("raster", H.shape, round(time.time() - t0), flush=True)
    gd = np.r_[-1.5, np.nan_to_num(T["ground"])]; k = cKDTree(shapely.get_coordinates(shapely.centroid(g))); eye = np.nan_to_num(T["ground"])[k.query(C)[1]]; J = np.arange(0, len(C), 4); jobs = [(C[j, 0], C[j, 1], 1800., eye[j] + 3.) for j in np.array_split(J, 120)]
    with Pool(4) as p: R = p.map(seen, jobs, chunksize=1)
    far = np.zeros(len(g) + 1)
    for b in R:
        for n, e in b.items(): far[n] = max(far[n], e)
    T["seen"] = far[1:]; pickle.dump(T, open(OUT + "houses.pkl", "wb"), 4); print("seen", [(m, int((far > m).sum())) for m in (0, 100, 200, 400, 800, 1500)], "near 200 m:", int((T["d"] < 200).sum()), round(time.time() - t0), "s")
