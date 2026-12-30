"""Checks the group ride server over real HTTP."""
import http.client, json, os, subprocess, sys, tempfile, time
here = os.path.dirname(os.path.abspath(__file__)); port = 18095
p = subprocess.Popen([sys.executable, here + "/../server/ride_server.py", str(port)], stdout=subprocess.PIPE, env=dict(os.environ, STATE_DIRECTORY=(state := tempfile.mkdtemp()))); p.stdout.readline(); n = 0
def post(path, body):
    c = http.client.HTTPConnection("127.0.0.1", port, timeout=5); c.request("POST", path, body if isinstance(body, bytes) else json.dumps(body))
    r = c.getresponse(); return r.status, json.loads(r.read())
def check(what, ok):
    global n; n += 1; assert ok, what
try:
    A = {"id": "aaaaaaaa", "name": "Ann", "kit": "navy", "key": "champlain", "d": 100, "v": 8, "lap": 0, "w": 180, "riding": True}; B = dict(A, id="bbbbbbbb", name="Bob", d=140.26)
    check("alone", post("/r/ABCDEFGH23", A) == (200, {"riders": []}))
    s, r = post("/r/ABCDEFGH23", B); check("sees Ann", s == 200 and [x["name"] for x in r["riders"]] == ["Ann"] and r["riders"][0]["age"] < 1)
    s, r = post("/r/ABCDEFGH23", A); check("sees Bob", r["riders"][0]["d"] == 140.3 and r["riders"][0]["w"] == 180)
    check("other group is separate", post("/r/ZZZZZZZZ", dict(A, id="cccccccc")) == (200, {"riders": []}))
    check("bad code", post("/r/abc", A)[0] == 404); check("bad path", post("/", A)[0] == 404)
    for bad in (b"{", b"[]", b"null", {"id": "x"}, dict(A, d="far"), dict(A, v=float("nan")), dict(A, d=None)): check("refuses %r" % bad, post("/r/ABCDEFGH23", bad)[0] == 400)
    check("too large", post("/r/ABCDEFGH23", dict(A, name="x" * 2000))[0] == 413)
    s, r = post("/r/ABCDEFGH23", dict(A, name="N\n" * 40, d=1e99)); s, r = post("/r/ABCDEFGH23", B); check("trimmed", len(r["riders"][0]["name"]) == 20 and r["riders"][0]["d"] == 1e6)
    for i in range(8): check("room", post("/r/ABCDEFGH23", dict(A, id="d%07d" % i))[0] == 200)
    c = http.client.HTTPConnection("127.0.0.1", port, timeout=5); c.request("POST", "/r/BROWSER2", json.dumps(A), {"Content-Type": "text/plain", "Origin": "https://example.org"}); q = c.getresponse(); check("browsers may read it", q.status == 200 and q.getheader("Access-Control-Allow-Origin") == "*" and q.read())
    c.request("OPTIONS", "/r/BROWSER2"); q = c.getresponse(); q.read(); check("browser asks first", q.status == 204 and q.getheader("Access-Control-Allow-Methods") == "POST")
    check("full", post("/r/ABCDEFGH23", dict(A, id="eeeeeeee"))[0] == 503)
    sys.path.insert(0, here + "/../server"); import ride_server as m
    m.swap("AAAAAAAA", A, 0); check("still there", len(m.swap("AAAAAAAA", B, 14)) == 1); check("gone after 15 s", m.swap("AAAAAAAA", B, 16) == [])
    X = [dict(A, id="f%07d" % i) for i in range(11)]; check("ten riders", all(m.swap("TTTTTTTT", x, 1) is not None for x in X[:10]) and len(m.swap("TTTTTTTT", X[0], 2)) == 9); check("not the 11th", m.swap("TTTTTTTT", X[10], 2) is None)
    for x in X[:9]: m.swap("TTTTTTTT", x, 12)
    check("a place is free when somebody left", len(m.swap("TTTTTTTT", X[10], 16.5)) == 9 and m.swap("TTTTTTTT", X[9], 16.5) is None); m.groups.pop("TTTTTTTT")
    for i in range(19): m.swap("G%07d" % i, A, 16)
    check("group limit", m.swap("HHHHHHHH", A, 16) is None and m.swap("HHHHHHHH", A, 40) == [])
    # the leaderboard
    L = dict(A, key="tremblant", len=88900, secs=9000, at=1.7e9); s, r = post("/board/ABCDEFGH23", L); check("first lap", s == 200 and [(x["name"], x["place"], x["me"], x["kmh"]) for x in r["top"]] == [("Ann", 1, True, 35.56)])
    s, r = post("/board/ABCDEFGH23", dict(L, id="bbbbbbbb", name="Bob", secs=8500)); check("faster goes first", [x["name"] for x in r["top"]] == ["Bob", "Ann"])
    s, r = post("/board/ABCDEFGH23", dict(L, secs=9900, name="Anna")); check("a slower lap changes nothing", [(x["name"], x["secs"]) for x in r["top"]] == [("Bob", 8500), ("Anna", 9000)])
    s, r = post("/board/ABCDEFGH23", dict(A, key="tremblant")); check("only looking", len(r["top"]) == 2); check("other group, other board", post("/board/ZZZZZZZZ", dict(A, key="tremblant"))[1] == {"top": []})
    for i in range(12): post("/board/ABCDEFGH23", dict(L, id="c%07d" % i, name="R%d" % i, secs=9100 + i))
    s, r = post("/board/ABCDEFGH23", dict(L, id="c0000011", secs=9999)); check("top ten and yourself", len(r["top"]) == 11 and r["top"][-1]["place"] == 14 and r["top"][-1]["me"])
    for bad in (dict(L, secs=10), dict(L, len=5), dict(L, key="../x"), dict(L, secs="fast"), dict(L, secs=2000)): check("refuses lap %r" % bad, post("/board/ABCDEFGH23", bad)[0] == 400)
    s, r = post("/board/ABCDEFGH23", dict(L, key="tremblant.2", secs=9500)); check("a new version of a course has its own board", s == 200 and [x["name"] for x in r["top"]] == ["Ann"])
    for i in range(30): check("room for many courses", post("/board/ABCDEFGH23", dict(L, key="course-%d" % i))[0] == 200)
    import ride_board; f = tempfile.mkdtemp() + "/board.json"; b1 = ride_board.Board(f); b1.add("AAAAAAAA", dict(A), "tremblant", 88900, 9000, 5); check("kept on disk", ride_board.Board(f).top("AAAAAAAA", "tremblant", "x")[0]["secs"] == 9000)
    # a summary of every lap: saved, never given out, and nothing private kept
    S = dict(L, w5=210, w20=190, cad=88, moving=8900, trainer="Tacx Neo 2T", app="1.214", hr=150, kg=80, bike=8.2)
    check("saves a lap summary", post("/lap/ABCDEFGH23", S) == (200, {})); check("and a slower one", post("/lap/ABCDEFGH23", dict(S, secs=9900)) == (200, {}))
    kept = [json.loads(x) for x in open(state + "/laps.log")]; check("both on disk", [(x["secs"], x["w"], x["w5"], x["w20"], x["cad"], x["trainer"]) for x in kept] == [(9000, 180, 210, 190, 88, "Tacx Neo 2T"), (9900, 180, 210, 190, 88, "Tacx Neo 2T")])
    check("no heart rate, no weights", not any(k in x for x in kept for k in ("hr", "kg", "bike")))
    for bad in (b"{", dict(S, len=5), dict(S, secs="fast"), dict(S, key="../x")): check("refuses summary %r" % bad, post("/lap/ABCDEFGH23", bad)[0] == 400)
    c = http.client.HTTPConnection("127.0.0.1", port, timeout=5); c.request("GET", "/lap/ABCDEFGH23"); q = c.getresponse(); q.read(); check("can't be read", q.status == 404)
    check("the leaderboard gives nothing more", set(post("/board/ABCDEFGH23", dict(A, key="tremblant"))[1]["top"][0]) == {"name", "kit", "kmh", "secs", "w", "at", "place", "me"})
    # which trainers were ridden: no group needed, nothing about who
    T = {"result": "rode", "model": "Ann's Tacx Neo 2T 23456", "kind": "Tacx", "watts": True, "cadence": True, "speed": False, "resistance": "confirmed", "mins": 42, "drops": 1, "device": "phone", "system": "Android 15", "app": "1.206", "name": "Ann", "id": "aaaaaaaa"}
    check("takes a trainer report", post("/trainer", T) == (200, {})); check("and a failure", post("/trainer", {"result": "no-bluetooth", "device": "laptop", "system": "Mac, Safari", "app": "web"})[0] == 200)
    for bad in (b"{", b"[]", {"result": "other"}, {}): check("refuses report %r" % bad, post("/trainer", bad)[0] == 400)
    check("long report", post("/trainer", dict(T, system="x" * 900))[0] == 413)
    import ride_trainers as rt
    l = rt.line(dict(T, model="KICKR CORE 1A2B", system="a|b\nc"), "2027-01-02"); check("one plain line", l == "2027-01-02 | rode 42 min | KICKR CORE (Tacx) | watts yes, cadence yes, speed no, resistance trainer confirmed | dropouts 1 | phone, abc | app 1.206")
    check("no owner, no serial number", rt.model(T["model"]) == "Tacx Neo 2T" and rt.model("Wahoo KICKR SNAP 5F3A") == "Wahoo KICKR SNAP" and rt.model("Elite T300") == "Elite T300")
    f = tempfile.mkdtemp() + "/trainers.log"; t = rt.Log(f); check("a line in the file", t.add(json.dumps(T), "2027-01-02") and "Ann" not in open(f).read() and "aaaaaaaa" not in open(f).read())
    for i in range(rt.DAY - 1): t.add(json.dumps(T), "2027-01-02")
    check("a day has a limit", not t.add(json.dumps(T), "2027-01-02") and t.add(json.dumps(T), "2027-01-03"))
    # everybody's leaderboard: no group, only known courses, only times a person could ride
    who = lambda n: "%032x" % n
    W = {"id": who(1), "name": "Ann", "key": "champlain.2", "len": 20245, "secs": 2400, "w": 230, "at": 1.79e9}
    s, r = post("/world", W); check("on everybody's board", s == 200 and [(x["name"], x["place"], x["me"], x["kmh"]) for x in r["top"]] == [("Ann", 1, True, 30.37)])
    check("anybody can look", post("/world", {"key": "champlain.2"}) == (200, {"top": [dict(r["top"][0], me=False)]}))
    check("never gives out who", set(r["top"][0]) == {"name", "kmh", "secs", "w", "at", "place", "me"})
    s, r = post("/world", dict(W, id=who(2), secs=2200)); check("two Anns stay two riders", [(x["place"], x["me"]) for x in r["top"]] == [(1, True), (2, False)])
    s, r = post("/world", dict(W, secs=3000, name="Annie")); check("a slower lap only renames", [(x["name"], x["secs"]) for x in r["top"]] == [("Ann", 2200), ("Annie", 2400)])
    s, r = post("/world", {"id": who(1), "key": "champlain.2", "name": "An"}); check("new name without a lap", r["top"][1]["name"] == "An")
    for bad in (dict(W, secs=1200), dict(W, len=30000), dict(W, secs="2400"), dict(W, w=900), dict(W, w=520), dict(W, at=4e9), dict(W, name=" \n "), dict(W, id="aaaaaaaa"), {"remove": True}, b"[]"): check("refuses %r" % bad, post("/world", bad)[0] == 400)
    check("unknown course", post("/world", dict(W, key="champlain"))[0] == 409)
    check("take me off", post("/world", {"id": who(1), "remove": True}) == (200, {}) and [x["name"] for x in post("/world", {"key": "champlain.2"})[1]["top"]] == ["Ann"])
    check("saved on disk, ids hashed", who(2) not in open(state + "/world.json").read())
    sam = dict(A, id="abcdef01", name="Sam", key="tremblant", len=90000, secs=9000, w=200, at=1.8e9)
    post("/lap/ABCDEFGH23", sam); post("/lap/ABCDEFGH23", dict(sam, id="abcdef02", name="Kim")); post("/board/ABCDEFGH23", sam)
    check("delete my data", post("/forget", {"id": "abcdef01", "world": who(2)}) == (200, {}))
    check("lap summaries gone, others kept", '"abcdef01"' not in open(state + "/laps.log").read() and '"abcdef02"' in open(state + "/laps.log").read())
    check("off the group's board and everybody's", "Sam" not in [x["name"] for x in post("/board/ABCDEFGH23", {"id": "abcdef02", "name": "Kim", "key": "tremblant"})[1]["top"]] and post("/world", {"key": "champlain.2"})[1]["top"] == [])
    check("delete refuses junk", post("/forget", b"[]")[0] == 400)
    check("the group's board is untouched", post("/board/ABCDEFGH23", dict(A, key="tremblant"))[1]["top"][0]["name"] == "Bob")
    import ride_world as rw
    import glob
    known = json.load(open(here + "/../server/courses.json"))
    for f in glob.glob(here + "/../tools/rides/*.json"):
        ride = os.path.basename(f)[:-5]; v = json.load(open(f, encoding="utf-8"))["version"]; k = ride + (".%d" % v if v > 1 else "")
        check("tools/board_courses.py was run for " + k, k in known)
    f = tempfile.mkdtemp() + "/world.json"; asked = []
    w = rw.World(f, {}, lambda: asked.append(1) or '{"new-road": [20245, 1000]}'); check("learns a new course", w.handle({"key": "new-road"}) == {"top": []} and asked == [1])
    T0 = 1.8e9; N = dict(W, key="new-road")
    for i in range(rw.NEW_A_DAY): assert w.handle(dict(N, id=who(100 + i), name="R%d" % i, secs=3000 + i), T0)
    check("a day has a limit for new riders", w.handle(dict(N, id=who(999)), T0) is None and w.handle(dict(N, id=who(999)), T0 + 86400))
    t = w.handle({"key": "new-road", "id": who(100 + rw.NEW_A_DAY - 1)}, T0)["top"]; check("full: the slowest made room", len(t) == 10 and len(w.data["courses"]["new-road"]) == rw.RIDERS)
    other = rw.World(f); check("the owner removes by name", other.remove("ann") == 1)
    time.sleep(.05); check("and the server sees it", "Ann" not in [x["name"] for x in w.handle({"key": "new-road"}, T0)["top"]])
    w.handle(dict(N, id=who(999)), T0 + 86400); check("for good", "Ann" not in [x["name"] for x in w.handle({"key": "new-road"}, T0)["top"]])
    print("Group ride server: %d checks passed" % n)
finally: p.kill()
