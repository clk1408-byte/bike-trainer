"""The shared history end to end: the real Worker (live/account.js, run here by wrangler), the real ride server and a stand-in for Strava."""
import http.client, json, os, signal, subprocess, sys, tempfile, time, urllib.error, urllib.request
here = os.path.dirname(os.path.abspath(__file__)); T = tempfile.mkdtemp(); n = 0; F, P, W = 18197, 18198, 18199
sys.path.insert(0, here + "/../server"); import ride_history
os.makedirs(T + "/c"); os.makedirs(T + "/s"); json.dump({"id": "123", "secret": "s3cret" * 5, "group": "GOODGROUP2"}, open(T + "/c/strava", "w"))
local = urllib.request.build_opener(urllib.request.ProxyHandler({}))
def post(port, path, body):
    try:
        with local.open(urllib.request.Request("http://127.0.0.1:%d%s" % (port, path), body if isinstance(body, bytes) else json.dumps(body).encode()), timeout=30) as r: return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b"null")
def pi(do, rider=None, **more): return post(P, "/strava", dict(more, do=do, **({"rider": rider} if rider else {})))
def cloud(what, **body): return post(W, "/account/" + what, body)
def check(what, ok, more=""):
    global n; n += 1; assert ok, "%s %s" % (what, more)
def start():
    p = subprocess.Popen([sys.executable, here + "/../server/ride_server.py", str(P)], stdout=subprocess.PIPE, env=dict(os.environ, CREDENTIALS_DIRECTORY=T + "/c", STATE_DIRECTORY=T + "/s",
        STRAVA_SITE="http://127.0.0.1:%d" % F, CLOUD="http://127.0.0.1:%d" % W, NO_PROXY="127.0.0.1", no_proxy="127.0.0.1")); p.stdout.readline(); return p
def kept(): return json.load(open(T + "/s/cloud.json"))
def R(date="2027-01-01", m=10000, **o): return dict({"date": date, "done": False, "m": m, "up": 50, "secs": 1800, "run": False, "course": "paris"}, **o)
A, B, C = "a" * 32, "b" * 32, "c" * 32
fake = subprocess.Popen([sys.executable, here + "/fake_strava.py", str(F)]); p = w = None
try:
    w = subprocess.Popen(([os.environ["WRANGLER"]] if os.environ.get("WRANGLER") else ["npx", "--yes", "wrangler@4"]) + ["dev", "--port", str(W), "--ip", "127.0.0.1", "--persist-to", T + "/w",
        "--var", "PI:http://127.0.0.1:%d" % P], cwd=here + "/../live", stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True,
        env=dict(os.environ, NO_PROXY="127.0.0.1", no_proxy="127.0.0.1"))
    for _ in range(240):
        try: post(W, "/account/sync", {}); break
        except OSError: time.sleep(.5)
    p = start()
    check("a pass needs Strava", pi("cloud_pass", A)[0] == 502)
    pi("connect", A, code="good"); pi("connect", B, code="good"); pi("history", A, rides=[R("2026-12-30", 5000)])
    s, j = pi("cloud_pass", A); check("a pass", s == 200 and len(j["pass"]) == 32, j)
    s, phone = cloud("join", **{"pass": j["pass"]}); check("joins, with what the Pi held", s == 200 and phone["key"].startswith("42.") and [r[3] for r in phone["rides"]] == [5000], phone)
    check("a pass works once", cloud("join", **{"pass": j["pass"]})[0] == 502); check("a made-up pass", cloud("join", **{"pass": "0" * 32})[0] == 502)
    laptop = cloud("join", **{"pass": pi("cloud_pass", B)[1]["pass"]})[1]; check("a second device, its own key", laptop["key"] != phone["key"])
    s, j = cloud("sync", key=phone["key"], add=[R(), R("2026-12-30", 5000), {"junk": 1}, R("2027-13-01")]); check("adds what is new", s == 200 and sorted(r[3] for r in j["rides"]) == [5000, 10000], j)
    s, j = cloud("sync", key=laptop["key"], add=[R("2027-01-02", done=True), R(m=7000, course="own3", name="My street"), R(m=8000, course=None, name="Frank Kenny Road")])
    check("the other device sees them, none twice", sorted(r[3] for r in j["rides"]) == [5000, 7000, 8000, 10000] and [r[2] for r in j["rides"] if r[3] == 10000] == [1], j)
    check("your own route is not named", [r[1] for r in j["rides"] if r[3] in (7000, 8000)] == ["other", "frank-kenny"] and "street" not in json.dumps(j))
    s, j = cloud("sync", key=phone["key"], remove=[R()]); check("removes a ride", sorted(r[3] for r in j["rides"]) == [5000, 7000, 8000] and len(j["removed"]) == 1, j)
    check("and it doesn't come back", sorted(r[3] for r in cloud("sync", key=laptop["key"], add=[R("2027-01-02")])[1]["rides"]) == [5000, 7000, 8000])
    for bad in ({}, {"key": "42"}, {"key": phone["key"], "add": 5}, {"key": phone["key"], "add": [R()] * 2001}): check("refuses %.60r" % bad, cloud("sync", **bad)[0] == 400)
    check("too large", post(W, "/account/sync", b" " * 500000)[0] == 413); check("no other key", cloud("sync", key="42." + "0" * 32)[0] == 401); check("another rider's number", cloud("sync", key="43." + phone["key"][3:])[0] == 401)
    check("the Pi has to agree to erase", cloud("gone", athlete="42") == (403, {"erased": False}))
    pi("disconnect", A); check("a disconnected device still counts", len(cloud("sync", key=laptop["key"])[1]["rides"]) == 3)
    check("leaving ends that key only", cloud("leave", key=phone["key"])[0] == 200 and cloud("sync", key=phone["key"])[0] == 401 and cloud("sync", key=laptop["key"])[0] == 200)
    pi("history_off", B)
    for _ in range(60):
        if cloud("sync", key=laptop["key"])[0] == 401: break
        time.sleep(.25)
    check("switched off on the Pi, erased in the shared history", cloud("sync", key=laptop["key"])[0] == 401 and kept() == {"has": [], "gone": []}, kept())
    j = cloud("join", **{"pass": pi("cloud_pass", B)[1]["pass"]})[1]; check("starts empty again", j["rides"] == [] and j["removed"] == [] and kept()["has"] == ["42"], j)
    cloud("sync", key=j["key"], add=[R()]); check("Delete my data", pi("forget", B)[0] == 200)
    for _ in range(60):
        if cloud("sync", key=j["key"])[0] == 401: break
        time.sleep(.25)
    check("erases there too", cloud("sync", key=j["key"])[0] == 401)
    pi("connect", C, code="good"); j = cloud("join", **{"pass": pi("cloud_pass", C)[1]["pass"]})[1]; pi("disconnect", C)
    check("with only a shared record, the sign-in is kept so it can be erased", len(json.load(open(T + "/s/strava.json"))) == 1)
    check("delete the record from a device", cloud("delete", key=j["key"]) == (200, {}) and cloud("sync", key=j["key"])[0] == 401)
    # the Worker and the Pi name worlds alike
    js = "import('data:text/javascript,'+encodeURIComponent(require('fs').readFileSync(process.argv[1],'utf8').replace(/^import .*$/m,'class DurableObject{}'))).then(m=>console.log(JSON.stringify(m.NAMES)))"
    check("same names of worlds", json.loads(subprocess.check_output(["node", "-e", js, here + "/../live/account.js"])) == ride_history.NAMES)
    print("account: %d checks passed" % n)
finally:
    for x in (p, fake):
        if x: x.kill()
    if w: os.killpg(w.pid, signal.SIGTERM); w.wait()
