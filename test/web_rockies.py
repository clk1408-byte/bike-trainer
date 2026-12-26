"""The Banff ride: one bear a ride runs across the road, at a place that differs; red canoes on Lake Louise in summer and autumn and none in winter; only buses and park trucks on the road closed to cars; other cyclists come by, but not in winter. Needs playwright."""
import functools, http.server, json, os, threading
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); n = 0
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
def check(what, ok, more=""):
    global n
    assert ok, "%s %s" % (what, more)
    n += 1
# a ride of 40 km at 8 m/s without drawing: how many bears, where, and did they get to the other side
BEARS = """rides=>{const w=rideWorld,o=[];for(let r=0;r<rides;r++){w.wild.clear();w.st.t=0;w.st.d=w.st.real=r%2?45000:200;w.st.v=8;w.wild.step(.1);const from=w.st.d,seen=[];let cur=null;
  for(let i=0;i<50000;i++){w.st.t+=.1;w.st.d=w.st.real=from+i*.8;w.wild.step(.1);const b=w.wild.live.find(q=>q.kind==='bear');if(b&&b!==cur){cur=b;seen.push({at:b.d-from,s:b.s,over:0})}if(b&&b.o*b.s<-3)seen[seen.length-1].over=1}o.push(seen)}w.wild.clear();return JSON.stringify(o)}"""
BIKES = """()=>{const w=rideWorld;let most=0,near=1e9;w.st.d=w.st.real=6000;w.st.v=8;w.rockies.step(.1);for(let i=0;i<6000;i++){w.st.d=w.st.real=6000+i*.8;w.rockies.step(.1);const b=w.rockies.bikes();most=Math.max(most,b.length);for(const q of b)near=Math.min(near,Math.abs(q.d-w.st.d))}return[most,near]}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for season in ("summer", "autumn", "winter"):
        g = b.new_page(viewport={"width": 640, "height": 400}); bad = []; g.on("pageerror", lambda e: bad.append(str(e)))
        g.add_init_script("window.__hold=1;localStorage['biketrainer.settings']=JSON.stringify({key:'moraine'});localStorage['gpxride.state']=JSON.stringify({pick:'moraine',season:'%s'})" % season); g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld&&rideWorld.R", timeout=180000)
        boats = g.evaluate("()=>{const w=rideWorld;w.seek(34960);w.scan.flush();for(let i=0;i<20;i++)w.place(.05);w.scan.flush();w.render();return w.rockies.boats()}"); check("canoes in " + season, boats == 0 if season == "winter" else boats >= 12, boats)
        most, near = g.evaluate(BIKES); check("cyclists in " + season, most == 0 if season == "winter" else most > 0 and near < 2, (most, near))
        if season == "summer":
            rides = json.loads(g.evaluate(BEARS, 8)); check("one bear a ride", all(len(r) == 1 for r in rides), rides); at = [r[0]["at"] for r in rides]; check("each time somewhere else", len({round(a / 300) for a in at}) > 4 and min(at) > 200, at); check("and it gets across", all(r[0]["over"] for r in rides), rides)
            kinds = g.evaluate("[...Array(200)].map((_,i)=>[rideWorld.rockies.pick(45000,i/200),rideWorld.rockies.pick(9000,i/200)])"); check("no cars on Moraine Lake Road", {k[0] for k in kinds} == {"shuttle", "park"}, kinds[:3]); check("much else on the parkway", len({k[1] for k in kinds}) >= 7)
        check("no page errors", not bad, bad); g.close()
    b.close()
print("Life on the Banff ride: %d checks passed" % n)
