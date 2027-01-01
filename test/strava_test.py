"""Checks the Pi's Strava part against a stand-in for Strava."""
import base64, http.client, json, os, stat, subprocess, sys, tempfile, time
here = os.path.dirname(os.path.abspath(__file__)); T = tempfile.mkdtemp(); n = 0; F, P = 18097, 18098
os.makedirs(T + "/c"); os.makedirs(T + "/s"); json.dump({"id": "123", "secret": "s3cret" * 5, "group": "GOODGROUP2"}, open(T + "/c/strava", "w"))
fake = subprocess.Popen([sys.executable, here + "/fake_strava.py", str(F)])
def start(**e):
    p = subprocess.Popen([sys.executable, here + "/../server/ride_server.py", str(P)], stdout=subprocess.PIPE, env=dict(os.environ, STRAVA_SITE="http://127.0.0.1:%d" % F, NO_PROXY="127.0.0.1", no_proxy="127.0.0.1", **e)); p.stdout.readline(); return p
def post(body, code="GOODGROUP2"):  # None: no group code, as apps send now
    c = http.client.HTTPConnection("127.0.0.1", P, timeout=30); c.request("POST", "/strava/" + code if code else "/strava", body if isinstance(body, bytes) else json.dumps(body)); r = c.getresponse(); assert r.getheader("Access-Control-Allow-Origin") == "*"; return r.status, json.loads(r.read())
def get(path): c = http.client.HTTPConnection("127.0.0.1", F, timeout=5); c.request("GET", path); return json.loads(c.getresponse().read())
def check(what, ok, more=""):
    global n; n += 1; assert ok, "%s %s" % (what, more)
S = dict(CREDENTIALS_DIRECTORY=T + "/c", STATE_DIRECTORY=T + "/s"); A, B = "a" * 32, "b" * 32; fit = base64.b64encode(b"\x0e\x20\x54\x08\x20\x00\x00\x00.FIT\x00\x00" + b"\xff\x00\r\n" * 12).decode(); time.sleep(.6)
try:
    p = start(); check("not set up", post({"do": "info", "rider": A})[0] == 404); p.kill(); p.wait(); p = start(**S)
    check("other group", post({"do": "info", "rider": A}, "OTHERGROUP")[0] == 403); check("info", post({"do": "info", "rider": A}) == (200, {"client": "123", "connected": False, "name": "", "history": True}))
    check("no group needed", post({"do": "info", "rider": A}, None) == (200, {"client": "123", "connected": False, "name": "", "history": True}))
    for bad in (b"{", b"[]", {"do": "info"}, {"do": "info", "rider": "x"}, {"do": "dance", "rider": A}, {"do": "check", "rider": A, "upload": "../x"}): check("refuses %r" % bad, post(bad)[0] == 400)
    s, j = post({"do": "upload", "rider": A, "start": 1, "name": "x", "fit": fit}); check("connect first", s == 502 and "Connect Strava" in j["error"], j)
    check("wrong code", post({"do": "connect", "rider": A, "code": "bad"})[0] == 502); check("connects", post({"do": "connect", "rider": A, "code": "good"}) == (200, {"connected": True, "name": "Ann"}))
    f = T + "/s/strava.json"; check("private file", stat.S_IMODE(os.stat(f).st_mode) == 0o600); check("no rider secret on disk", A not in open(f).read()); check("Bob isn't Ann", not post({"do": "info", "rider": B})[1]["connected"])
    check("same sign-in without the code", post({"do": "info", "rider": A}, None)[1]["connected"]); check("others don't reach it", not post({"do": "info", "rider": B}, None)[1]["connected"] and "Connect Strava" in post({"do": "upload", "rider": B, "start": 1, "name": "x", "fit": fit}, None)[1]["error"])
    check("not a ride", post({"do": "upload", "rider": A, "start": 1, "name": "x", "fit": base64.b64encode(b"x" * 50).decode()})[0] == 400)
    check("uploads", post({"do": "upload", "rider": A, "start": 1790000000123, "name": 'Tour "é"\r\nX: y', "fit": fit}) == (200, {"upload": "9007199254740993"}))
    u = get("/seen"); b = u["uploads"][0].encode("latin1"); check("file arrives whole", base64.b64decode(fit) in b); check("fields", b'name="trainer"\r\n\r\n1\r\n' in b and b"bike-1790000000123.fit" in b and 'Tour "é"X: y'.encode() in b); check("renewed its pass", u["tokens"][-1]["grant_type"] == "refresh_token" and "again2" in open(f).read())
    check("waits", post({"do": "check", "rider": A, "upload": "9007199254740993"}) == (200, {"upload": "9007199254740993"})); check("done", post({"do": "check", "rider": A, "upload": "9007199254740993"}) == (200, {"activity": "16000000001"}))
    get("/mode?upload=duplicate"); check("already there", post({"do": "upload", "rider": A, "start": 1, "name": "x", "fit": fit}) == (200, {"activity": "21234316"}))
    get("/mode?upload=bad"); s, j = post({"do": "upload", "rider": A, "start": 1, "name": "x", "fit": fit}); check("says why", s == 502 and j["error"] == "Strava: The file is malformed", j)
    p.kill(); p.wait(); p = start(**S); check("remembers after a restart", post({"do": "info", "rider": A})[1]["connected"])
    c = http.client.HTTPConnection("127.0.0.1", P, timeout=5); c.putrequest("POST", "/strava/GOODGROUP2"); c.putheader("Content-Length", "9000000"); c.endheaders(); check("too large", c.getresponse().status == 413)
    j = json.load(open(f)); k = list(j)[0]; j[k]["expires"] = 0; j[k]["refresh"] = "old"; p.kill(); p.wait(); json.dump(j, open(f, "w")); p = start(**S); s, r = post({"do": "check", "rider": A, "upload": "5"}); check("permission ended", s == 502 and "again" in r["error"] and not post({"do": "info", "rider": A})[1]["connected"], r)
    post({"do": "connect", "rider": A, "code": "good"}); check("delete my data ends it at Strava", post({"do": "forget", "rider": A}) == (200, {"connected": False}) and json.load(open(f)) == {})
    post({"do": "connect", "rider": A, "code": "good"}); check("no Strava name on the Pi", "Ann" not in open(f).read())
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + "/../server"); import ride_strava, ride_forget, tempfile, time as tm
    ride_strava.SITE = "http://127.0.0.1:%d" % F
    d = tempfile.mkdtemp(); s = ride_strava.Strava({"id": "1", "secret": "s3cret" * 5, "group": "G"}, d)
    s.riders = {"k": {"access": "a", "refresh": "gone", "expires": 0, "athlete": "7"}}
    try: s.token("k")
    except ride_strava.Problem as e: check("refused in normal use: forgotten", "ended" in str(e) and s.riders == {})
    with open(d + "/world.json", "w") as w: json.dump({"courses": {"c": {"x": {"name": "Sam"}, "y": {"name": "Kim"}}}}, w)
    with open(d + "/laps.log", "w") as w: w.write('{"id": "1", "name": "Sam"}\n{"id": "2", "name": "Kim"}\n')
    check("deleted by name on request", len(ride_forget.forget("sam", d, None, lambda q: True)) == 2 and "Sam" not in open(d + "/world.json").read() + open(d + "/laps.log").read() and "Kim" in open(d + "/laps.log").read())
    post({"do": "connect", "rider": A, "code": "good"}); check("disconnects", post({"do": "disconnect", "rider": A}) == (200, {"connected": False}) and json.load(open(f)) == {})
    # the ride record: only for a device signed in to that Strava account, and only what it says
    h = T + "/s/history.json"; R = lambda **o: dict({"date": "2026-12-01", "name": "Champlain Lookout", "done": False, "m": 20245, "up": 300, "secs": 3600, "run": False}, **o)
    keep = lambda who, rides, do="history": post({"do": do, "rider": who, "rides": rides}, None)
    kept = lambda: json.load(open(h)) if os.path.exists(h) else {}
    check("connect first for a record", keep(A, [R()])[0] == 502 and not kept())
    post({"do": "connect", "rider": A, "code": "good"}); check("no record without a yes", not kept() and "athlete" in open(f).read())
    mine = [R(done=True, hr=150, w=200, at=1790000000), R(name="", course="parkway.2", date="2026-12-02", m=1000), R(name="My street, Ottawa", m=2000), R(name="", m=3000), R(name="x", course="own", m=4000), R(date="2026-13-01"), R(m="1"), "junk"]
    check("saves", keep(A, mine) == (200, {"saved": 5}), kept()); k = kept()
    check("under the Strava ID, only the agreed facts", list(k) == ["42"] and k["42"][0] == ["2026-12-01", "champlain", 1, 20245, 300, 3600, 0], k)
    check("own routes are not named", [r[1] for r in k["42"]] == ["champlain", "other", "", "other", "parkway"] and "Ottawa" not in open(h).read(), k)
    check("private record", stat.S_IMODE(os.stat(h).st_mode) == 0o600); check("sent again adds nothing", keep(A, mine) == (200, {"saved": 5}) and kept() == k)
    post({"do": "connect", "rider": B, "code": "good"}); check("a second device adds only what is new", keep(B, [R(date="2026-12-02"), R(date="2026-12-09")]) == (200, {"saved": 6}), kept())
    check("two like rides on one device both count", keep(B, [R(m=5000), R(m=5000)]) == (200, {"saved": 8}) and keep(B, [R(m=5000), R(m=5000)]) == (200, {"saved": 8}))
    check("a stranger reaches nothing", keep("c" * 32, mine)[0] == 502 and keep("c" * 32, [], "history_off")[0] == 502 and list(kept()) == ["42"])
    check("no record to read", "champlain" not in json.dumps(post({"do": "info", "rider": A}, None)))
    check("off deletes it", keep(A, [], "history_off") == (200, {"saved": 0}) and kept() == {})
    keep(A, mine); keep(B, mine); post({"do": "disconnect", "rider": A}); post({"do": "disconnect", "rider": B}); check("disconnecting keeps the record", list(kept()) == ["42"] and len(kept()["42"]) == 5)
    check("a disconnected device can't use it", not post({"do": "info", "rider": A})[1]["connected"] and "Connect Strava" in keep(A, [R(m=7)])[1]["error"] and keep(A, [], "history_off")[0] == 502 and "Connect Strava" in post({"do": "upload", "rider": A, "start": 1, "name": "x", "fit": fit})[1]["error"] and len(kept()["42"]) == 5)
    post({"do": "connect", "rider": B, "code": "good"}); check("it is waiting on connecting again", keep(B, []) == (200, {"saved": 5}))
    post({"do": "disconnect", "rider": B}); check("delete my data works after disconnecting", post({"do": "forget", "rider": A})[0] == 200 and kept() == {} and json.load(open(f)) == {})
    post({"do": "connect", "rider": A, "code": "good"}); post({"do": "connect", "rider": B, "code": "good"}); keep(A, mine); keep(B, mine)
    check("delete my data removes the record and the account's sign-ins", post({"do": "forget", "rider": A}) == (200, {"connected": False}) and kept() == {} and json.load(open(f)) == {})
    get("/mode?athlete=43"); post({"do": "connect", "rider": A, "code": "good"}); keep(A, mine); check("another account, another record", list(kept()) == ["43"])
    get("/mode?athlete=42"); post({"do": "connect", "rider": A, "code": "good"}); check("the device moved accounts: the old record waits", list(kept()) == ["43"] and "kept-43" in open(f).read())
    get("/mode?athlete=43"); post({"do": "connect", "rider": B, "code": "good"}); check("and its rider finds it again", keep(B, []) == (200, {"saved": 5}) and "kept-43" not in open(f).read())
    post({"do": "forget", "rider": B}); post({"do": "disconnect", "rider": A}); get("/mode?athlete=42"); check("nothing left", kept() == {} and json.load(open(f)) == {})
    # Strava's notice, confirmed by one renewal
    def hook(method, path="/strava-hook", body=None):
        c = http.client.HTTPConnection("127.0.0.1", P, timeout=5); c.request(method, path, None if body is None else json.dumps(body)); r = c.getresponse(); return r.status, json.loads(r.read())
    gone = {"object_type": "athlete", "aspect_type": "update", "updates": {"authorized": "false"}, "owner_id": 42, "object_id": 42, "subscription_id": 1}
    until = lambda f: any(f() or tm.sleep(.1) for _ in range(50))
    token = ride_strava.hook_token("s3cret" * 5)
    check("answers Strava's proof", hook("GET", "/strava-hook?hub.mode=subscribe&hub.challenge=abc&hub.verify_token=" + token) == (200, {"hub.challenge": "abc"}))
    check("not a stranger's", hook("GET", "/strava-hook?hub.mode=subscribe&hub.challenge=abc&hub.verify_token=guess")[0] == 403)
    url = "http://127.0.0.1:%d/strava-hook" % P; conf = {"id": "123", "secret": "s3cret" * 5}
    check("registers", "will send" in ride_strava.register(conf, url)); check("once", "already" in ride_strava.register(conf, url))
    check("replaces another address", "will send" in ride_strava.register(conf, url.replace("127.0.0.1", "localhost")) and [x["callback_url"] for x in get("/seen")["subs"]] == [url.replace("127.0.0.1", "localhost")])
    def signed_in():
        post({"do": "connect", "rider": A, "code": "good"}); post({"do": "connect", "rider": B, "code": "good"}); keep(A, mine); post({"do": "disconnect", "rider": A})
    signed_in(); n0 = len(get("/seen")["tokens"]); check("activity news is ignored", hook("POST", body=dict(gone, object_type="activity")) == (200, {}))
    check("a made-up notice is answered", hook("POST", body=gone) == (200, {})); until(lambda: len(get("/seen")["tokens"]) > n0); tm.sleep(.3)
    check("but one renewal shows it is false: nothing deleted", len(get("/seen")["tokens"]) == n0 + 1 and list(kept()) == ["42"] and len(json.load(open(f))) == 2)
    p.kill(); p.wait(); p = start(**S); get("/mode?refresh=fail"); hook("POST", body=gone)
    check("removed in Strava: every sign-in and the record go", until(lambda: kept() == {} and json.load(open(f)) == {}), (kept(), open(f).read()))
    get("/mode?refresh=ok"); signed_in(); hook("POST", body=dict(gone, owner_id=999)); tm.sleep(.3); check("someone else's notice", list(kept()) == ["42"])
    post({"do": "forget", "rider": A})
    d2 = tempfile.mkdtemp(); s2 = ride_strava.Strava({"id": "123", "secret": "s3cret" * 5, "group": "G"}, d2)
    s2.riders = {"k": {"access": "a", "refresh": "gone", "expires": 0, "athlete": "7"}}; s2.history.add("7", [R()])
    ride_strava.SITE = "http://127.0.0.1:1"; s2.notice(dict(gone, owner_id=7)); s2.process(); check("Strava can't be reached: nothing deleted, the notice waits", s2.history.has("7") and s2.notices == {"7"})
    s3 = ride_strava.Strava(s2.config, d2); check("and survives a restart", s3.notices == {"7"}); ride_strava.SITE = "http://127.0.0.1:%d" % F
    s3.riders = s2.riders; s3.process(); check("then it is settled", not s3.history.has("7") and s3.riders == {} and s3.notices == set())
    s3.riders = {"old": {"access": "pass2", "refresh": "again2", "expires": 4000000000}}; s3.process(); check("a sign-in from an older version gets its Strava ID noted", s3.riders["old"]["athlete"] == "42")
    for _ in range(31): s, j = post({"do": "connect", "rider": B, "code": "bad"}, None)
    check("too many sign-ins", "Too many" in j["error"], j)
    check("group rides still work", (lambda c: (c.request("POST", "/r/ABCDEFGH23", json.dumps({"id": "aaaaaaaa"})), c.getresponse().status)[1])(http.client.HTTPConnection("127.0.0.1", P, timeout=5)) == 200)
    print("Strava on the Pi: %d checks passed" % n)
finally: p.kill(); fake.kill()
