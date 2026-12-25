#!/usr/bin/env python3
"""Junction shapes in a small form. In <ride>-map.json the list "junctions" becomes the text "jx"; tools/world_joints.js opens it in the page, unpack() here. Same numbers out.
tools/joints.py <map.json> ...   packs a file in place, and checks it.

jx = base64 of gzip of: varint length of the outline, the outline (JSON; a list of whole numbers is replaced by {"$": k}), then the lists.
A list: varint 2n + (1 if pairs), then for pairs: per point 0 = new, or how many new points back it was seen; then the steps from each new point to the next, x and z.
Single lists: the steps between numbers. Steps are zigzag varints. All first parts stand together and all steps stand together, which packs better."""
import base64, gzip, json, sys
def vi(o, v):
    while v > 127: o.append(v & 127 | 128); v >>= 7
    o.append(v)
zz = lambda v: v << 1 if v >= 0 else (-v << 1) - 1
def pack(junctions):
    head, step, lists = bytearray(), bytearray(), []
    def walk(v):
        if isinstance(v, dict): return {k: walk(w) for k, w in v.items()}
        if not isinstance(v, list): return v
        if len(v) < 6 or not all(type(w) is int and abs(w) < 1 << 28 for w in v): return [walk(w) for w in v]
        lists.append(v); return {"$": len(lists) - 1}
    text = json.dumps(walk(junctions), ensure_ascii=False, separators=(",", ":")).encode()
    for l in lists:
        two = len(l) % 2 == 0; vi(head, len(l) * 2 + two)
        if two:
            seen, n, a, b = {}, 0, 0, 0
            for p in zip(l[::2], l[1::2]):
                if p in seen: vi(head, n - seen[p])
                else: head.append(0); vi(step, zz(p[0] - a)); vi(step, zz(p[1] - b)); a, b = p; seen[p] = n; n += 1
        else:
            a = 0
            for v in l: vi(step, zz(v - a)); a = v
    o = bytearray(); vi(o, len(text)); o += text; vi(o, len(lists)); vi(o, len(head)); o += head; o += step
    return base64.b64encode(gzip.compress(bytes(o), 9, mtime=0)).decode()
def unpack(jx):
    b = gzip.decompress(base64.b64decode(jx)); i = 0
    def rd():
        nonlocal i; v = s = 0
        while b[i] > 127: v |= (b[i] & 127) << s; s += 7; i += 1
        v |= b[i] << s; i += 1; return v
    n = rd(); tree = json.loads(b[i:i + n]); i += n; k = rd(); n = rd(); h, st = i, i + n; lists = []
    un = lambda v: v >> 1 if v & 1 == 0 else -(v + 1 >> 1)
    def at(p):
        nonlocal i; q, i = i, p; v = rd(); p, i = i, q; return v, p
    for _ in range(k):
        n, h = at(h); l = []
        if n & 1:
            new, x, z = [], 0, 0
            for _ in range(n >> 2):
                back, h = at(h)
                if not back: v, st = at(st); x += un(v); v, st = at(st); z += un(v); new.append((x, z)); l += (x, z)
                else: l += new[len(new) - back]
        else:
            x = 0
            for _ in range(n >> 1): v, st = at(st); x += un(v); l.append(x)
        lists.append(l)
    def walk(v):
        if isinstance(v, dict): return lists[v["$"]] if "$" in v else {a: walk(w) for a, w in v.items()}
        return [walk(w) for w in v] if isinstance(v, list) else v
    return walk(tree)
def small(M):
    """a map with its junctions packed"""
    if "junctions" not in M: return M
    M = dict(M); j = M.pop("junctions"); M["jx"] = pack(j); assert unpack(M["jx"]) == j; return M
def full(M):
    """a map with its junctions as lists"""
    if "jx" not in M: return M
    M = dict(M); M["junctions"] = unpack(M.pop("jx")); return M
if __name__ == "__main__":
    import os
    for f in sys.argv[1:]:
        a = os.path.getsize(f); M = small(json.load(open(f, encoding="utf-8"))); json.dump(M, open(f, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); print("%s: %d KB -> %d KB" % (os.path.basename(f), a // 1024, os.path.getsize(f) // 1024))
