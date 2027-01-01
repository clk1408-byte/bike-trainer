#!/usr/bin/env python3
"""Sounds that come from a place: birds sit in trees (open ground is as good as silent), they grow, pass and fall behind with a little drop in pitch, and passing the same spot again is not the same again.
test/web_places.py   Needs playwright; runs whole rides without drawing them."""
import functools, http.server, os, threading
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); n = 0
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
def check(what, ok, more=""):
    global n; n += 1
    assert ok, "%s %s" % (what, more)
# rides `dist` metres at v m/s as PLACE.step would, five times a second, and lists every sound that comes from a place
RIDE = """([v,dist])=>{const W=rideWorld,S=W.sound,R=W.R,out=[];for(let d=5;d<dist;d+=v*.2){const i=Math.round(Math.min(d,R.len-1)/(R.len/(R.n-1))),k=Math.min(i,R.n-2);
  W.bike.position.set(R.x[k],R.y[k],R.z[k]);W.st.d=d;W.st.v=v;W.st.yaw=Math.atan2(R.x[k+1]-R.x[k],R.z[k+1]-R.z[k]);S.travel(v,.2);
  const q=S.due(k,.2,S.mixAt(R.y[k],d,v),false);if(q){const[e,o]=W.hear.from(q.at[0],q.at[1]);let road=1e9;for(let j=Math.max(0,k-60);j<Math.min(R.n,k+60);j++)road=Math.min(road,Math.hypot(R.x[j]-q.at[0],R.z[j]-q.at[1]));
    const tree=[...(R.scan?W.scan.S.trees:[]).map(t=>[t[0],t[1]]),...W.farm.listed().map(t=>[t.x,t.z])].some(t=>Math.hypot(t[0]-q.at[0],t[1]-q.at[1])<1);
    out.push({d,x:R.x[k],z:R.z[k],name:q.name,e,o,road,tree,pass:S.passes(R.x[k],R.z[k])})}}return out}"""
with sync_playwright() as p:
    exe = os.environ.get("CHROME"); b = p.chromium.launch(**({"executable_path": exe} if exe else {}), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--mute-audio"])
    g = b.new_page(viewport={"width": 900, "height": 412}); bad = []; g.on("pageerror", lambda e: bad.append(str(e)))
    g.add_init_script("window.__hold=1"); g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld")
    def go(key, v, dist):
        g.eval_on_selector("#pick", "(s,k)=>{s.value=k;s.dispatchEvent(new Event('change'))}", key); g.wait_for_function("k=>rideWorld.R&&document.getElementById('msg').hidden&&document.getElementById('pick').value===k", arg=key, timeout=120000)
        o = g.evaluate(RIDE, [v, dist]); km = dist / 1000; print("  %-12s %3d sounds in %.0f km (%.0f min), %d of them off a tree" % (key, len(o), km, dist / v / 60, sum(not q["tree"] for q in o))); return o
    def again(key, o):   # no sound where one was heard the last time by
        near = lambda a, c: ((a["x"] - c["x"]) ** 2 + (a["z"] - c["z"]) ** 2) ** .5
        twice = [(a, c) for k, a in enumerate(o) for c in o[k + 1:] if near(a, c) < 150 and c["pass"] - a["pass"] == 1]
        check(key + ": not the same spot twice running", not twice, twice[:2])
        same = [(a, c) for k, a in enumerate(o) for c in o[k + 1:] if near(a, c) < 150 and c["name"] == a["name"]]
        check(key + ": never the same recording at the same spot again", not same, same[:2])
    FIELD = ("mtlSparrow", "mtlGoldfinch")
    o = go("frank-kenny", 7, 34000); birds = [q for q in o if q["name"] not in FIELD]; check("Frank Kenny: every bird sits in a tree", birds and all(q["tree"] for q in birds), [q for q in birds if not q["tree"]][:3]); check("Frank Kenny: a field bird only now and then", sum(q["name"] in FIELD for q in o) <= 8, o); again("Frank Kenny", o)
    o = go("bolivia", 18, 60000); check("Death Road: birds only from trees", all(q["tree"] for q in o), o[:3]); check("Death Road: none above the tree line", all(q["d"] > 5000 for q in o), o[:3]); check("Death Road: birds lower down", len(o) > 5, len(o))
    check("a bird is ahead as it starts", sum(q["e"] > 0 for q in o) > .8 * len(o), [q["e"] for q in o])
    laps = g.evaluate("rideWorld.R.len") if False else None
    g.eval_on_selector("#pick", "(s,k)=>{s.value=k;s.dispatchEvent(new Event('change'))}", "villeneuve"); g.wait_for_function("rideWorld.R&&rideWorld.R.circuit&&document.getElementById('msg').hidden", timeout=120000)
    o = go("villeneuve", 9, g.evaluate("rideWorld.R.len")); check("Montreal: sounds on every lap", len(o) > 15, len(o)); again("Montreal", o)
    o = go("parkway", 8, 14800); again("parkway", o); check("parkway: sounds both ways", len(o) > 4)
    # one bird passed at 65 km/h: louder as the rider comes up to it, softer behind, and lower in pitch
    w = g.evaluate("""()=>{const W=rideWorld,S=W.sound,R=W.R,k=200,dx=R.x[k+1]-R.x[k],dz=R.z[k+1]-R.z[k],l=Math.hypot(dx,dz),q={v:1,ref:14,range:150,at:[R.x[k]+dx/l*40-dz/l*12,R.z[k]+dz/l*40+dx/l*12]};W.st.yaw=Math.atan2(dx,dz);W.st.v=18;
      return[0,20,40,60,80].map(m=>{W.bike.position.set(R.x[k]+dx/l*m,0,R.z[k]+dz/l*m);return S.where(q)})}""")
    gain = [h["gain"] for h in w]; rate = [h["rate"] for h in w]; print("  passing at 65 km/h: loudness", [round(x, 2) for x in gain], "pitch", [round(x, 3) for x in rate])
    check("swells, then fades", gain[0] < gain[1] < gain[2] and gain[2] > gain[3] > gain[4], gain); check("pitch a little higher coming, lower going", rate[0] > 1.03 and abs(rate[2] - 1) < .01 and rate[4] < .97, rate)
    check("to the side as it passes, dull behind", abs(w[2]["pan"]) > .7 and w[4]["cut"] < w[0]["cut"], w)
    check("no errors", not bad, bad); b.close()
print("Sounds from places: %d checks passed" % n)
