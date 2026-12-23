"""Checks the group ride server over real HTTP."""
import http.client, json, os, subprocess, sys, time
here = os.path.dirname(os.path.abspath(__file__)); port = 18095
p = subprocess.Popen([sys.executable, here + "/../server/ride_server.py", str(port)], stdout=subprocess.PIPE); p.stdout.readline(); n = 0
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
    for i in range(6): check("room", post("/r/ABCDEFGH23", dict(A, id="d%07d" % i))[0] == 200)
    c = http.client.HTTPConnection("127.0.0.1", port, timeout=5); c.request("POST", "/r/BROWSER2", json.dumps(A), {"Content-Type": "text/plain", "Origin": "https://example.org"}); q = c.getresponse(); check("browsers may read it", q.status == 200 and q.getheader("Access-Control-Allow-Origin") == "*" and q.read())
    c.request("OPTIONS", "/r/BROWSER2"); q = c.getresponse(); q.read(); check("browser asks first", q.status == 204 and q.getheader("Access-Control-Allow-Methods") == "POST")
    check("full", post("/r/ABCDEFGH23", dict(A, id="eeeeeeee"))[0] == 503)
    sys.path.insert(0, here + "/../server"); import ride_server as m
    m.swap("AAAAAAAA", A, 0); check("still there", len(m.swap("AAAAAAAA", B, 14)) == 1); check("gone after 15 s", m.swap("AAAAAAAA", B, 16) == [])
    for i in range(19): m.swap("G%07d" % i, A, 16)
    check("group limit", m.swap("HHHHHHHH", A, 16) is None and m.swap("HHHHHHHH", A, 40) == [])
    print("Group ride server: %d checks passed" % n)
finally: p.kill()
