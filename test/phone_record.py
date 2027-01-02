"""The phone app's side of the shared history: the real RideRecord.java (with stand-ins for Android) on two "phones",
against the real ride server and the real Worker run here by wrangler."""
import json, os, signal, subprocess, sys, tempfile, time, urllib.request
here = os.path.dirname(os.path.abspath(__file__)); T = tempfile.mkdtemp(); n = 0; F, P, W = 18397, 18398, 18399
JAR = os.environ.get("ORG_JSON") or "/tmp/org-json-20240303.jar"
if not os.path.exists(JAR): urllib.request.urlretrieve("https://repo1.maven.org/maven2/org/json/json/20240303/json-20240303.jar", JAR)
src = open(here + "/../android/src/ca/clk/biketrainer/RideRecord.java", encoding="utf-8").read()
there = 'CLOUD = "https://live.gpxrideworld.com/account/"'; assert there in src
os.makedirs(T + "/src"); os.makedirs(T + "/classes"); open(T + "/src/RideRecord.java", "w", encoding="utf-8").write(src.replace(there, 'CLOUD = "http://127.0.0.1:%d/account/"' % W))
subprocess.run(["javac", "-encoding", "UTF-8", "-cp", JAR, "-d", T + "/classes", T + "/src/RideRecord.java"] + [here + "/phone/" + f for f in ("android/content/Context.java", "android/content/SharedPreferences.java", "ca/clk/biketrainer/Stand.java", "ca/clk/biketrainer/RecordTest.java")], check=True)
os.makedirs(T + "/c"); os.makedirs(T + "/s"); json.dump({"id": "123", "secret": "s3cret" * 5, "group": "GOODGROUP2"}, open(T + "/c/strava", "w"))
env = dict(os.environ, CREDENTIALS_DIRECTORY=T + "/c", STATE_DIRECTORY=T + "/s", STRAVA_SITE="http://127.0.0.1:%d" % F, CLOUD="http://127.0.0.1:%d" % W, NO_PROXY="127.0.0.1", no_proxy="127.0.0.1")
for k in ("HTTP_PROXY", "HTTPS_PROXY", "http_proxy", "https_proxy", "JAVA_TOOL_OPTIONS"): env.pop(k, None)
local = urllib.request.build_opener(urllib.request.ProxyHandler({}))
fake = subprocess.Popen([sys.executable, here + "/fake_strava.py", str(F)]); pi = w = java = None
def check(what, ok, more=""):
    global n; n += 1; assert ok, "%s %s" % (what, more)
try:
    w = subprocess.Popen(([os.environ["WRANGLER"]] if os.environ.get("WRANGLER") else ["npx", "--yes", "wrangler@4"]) + ["dev", "--port", str(W), "--ip", "127.0.0.1", "--persist-to", T + "/w", "--var", "PI:http://127.0.0.1:%d" % P], cwd=here + "/../live", stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    for _ in range(240):
        try: local.open("http://127.0.0.1:%d/" % W, timeout=3); break
        except OSError: time.sleep(.5)
    pi = subprocess.Popen([sys.executable, here + "/../server/ride_server.py", str(P)], stdout=subprocess.PIPE, env=env); pi.stdout.readline()
    A, B = "a" * 32, "b" * 32
    for who in (A, B): local.open("http://127.0.0.1:%d/strava" % P, json.dumps({"do": "connect", "rider": who, "code": "good"}).encode(), timeout=20)
    java = subprocess.Popen(["java", "-cp", JAR + os.pathsep + T + "/classes", "ca.clk.biketrainer.RecordTest", "http://127.0.0.1:%d/strava" % P, T, A, B], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, env=env)
    def do(line):
        java.stdin.write(line + "\n"); java.stdin.flush(); m, choice, key = java.stdout.readline().strip().split("|"); return json.loads(m), choice, key
    day = 1798800000000
    do("old 0"); do("ride 0 %d 5000 900" % day); check("an earlier yes is asked again, and nothing is shared", do("sync 0")[1:] == ("", ""))
    do("yes 0"); check("joins and keeps its ride", do("sync 0") == ([5000], "yes", "key"))
    do("ride 1 %d 7000 1200" % (day + 86400000)); do("yes 1"); check("the second phone sees both", do("sync 1") == ([5000, 7000], "yes", "key"))
    check("and the first", do("sync 0")[0] == [5000, 7000]); check("again changes nothing", do("sync 0")[0] == [5000, 7000] and do("sync 1")[0] == [5000, 7000])
    do("delete 1 %d" % (day + 86400000)); check("deleted where it was recorded", do("sync 1")[0] == [5000]); check("gone on the other", do("sync 0")[0] == [5000])
    pi.kill(); pi.wait(); do("ride 0 %d 8000 1500" % (day + 172800000)); do("sync 0"); check("syncs with the Pi off", do("sync 1")[0] == [5000, 8000])
    pi = subprocess.Popen([sys.executable, here + "/../server/ride_server.py", str(P)], stdout=subprocess.PIPE, env=env); pi.stdout.readline()
    do("no 0"); check("switched off: only its own rides", do("sync 0") == ([5000, 8000], "no", ""))
    for _ in range(60):
        if json.load(open(T + "/s/cloud.json"))["gone"] == []: break
        time.sleep(.25)
    check("the other is signed out and asks again, keeping its own rides only", do("sync 1") == ([], "", ""), do("sync 1"))
    check("nothing is put back", json.load(open(T + "/s/cloud.json")) == {"has": [], "gone": []}, open(T + "/s/cloud.json").read())
    print("phone ride record: %d checks passed" % n)
finally:
    for x in (java, pi, fake):
        if x: x.kill()
    if w: os.killpg(w.pid, signal.SIGTERM); w.wait()
