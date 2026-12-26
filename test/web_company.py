"""The other people on the road at Champlain, Frank Kenny and Tremblant: about as many as there should be, nobody rides through the rider or off the road, none in winter except in the race, off when switched off; and more cars between Lake Louise and the village. Needs playwright."""
import functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); n = 0; out = sys.argv[1] if len(sys.argv) > 1 and os.path.isdir(sys.argv[1]) else None
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
def check(what, ok, more=""):
    global n
    assert ok, "%s %s" % (what, more)
    n += 1
# the whole ride at 28 km/h without drawing: who goes past, how close, and how far from the middle of the road they get
RIDE = """()=>{const w=rideWorld,C=w.company,L=w.R.len,seen={},last=new Map();let hit=0,wide=0,most=0;w.st.v=7.8;for(let d=5;d<L-5;d+=.78){w.st.d=w.st.real=d;C.step(.1);const my=w.app.where().o,l=C.list();most=Math.max(most,l.length);
  for(const p of l){const e=p.d-d,q=last.get(p);last.set(p,e);if(Math.abs(e)<1&&p.dir>0&&Math.abs(p.o-my)<.6)hit++;wide=Math.max(wide,p.o);if(q!==undefined&&q*e<=0){const k=(p.foot?'foot':'bike')+(p.dir>0?' same':' other');seen[k]=(seen[k]||0)+1}}}return{seen,hit,wide,most}}"""
CARS = """a=>{const w=rideWorld,s=new Set();w.st.v=6;w.traffic.clear();for(let d=a;d<a+3200;d+=.6){w.st.d=w.st.real=d;w.traffic.step(.1);for(const c of w.traffic.list())if(Math.abs(c.d-d)<3)s.add(c)}return s.size}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    def open_(ride, season="summer"):
        g = b.new_page(viewport={"width": 960, "height": 540}); g.bad = []; g.on("pageerror", lambda e: g.bad.append(str(e)))
        g.add_init_script("window.__hold=1;localStorage['biketrainer.settings']=JSON.stringify({key:'%s'});localStorage['gpxride.state']=JSON.stringify({pick:'%s',season:'%s'})" % (ride, ride, season)); g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld&&rideWorld.R&&document.getElementById('msg').hidden", timeout=180000); g.evaluate("document.querySelector('#s-close')?.click()"); return g
    for ride, lo, hi, spot in (("champlain", 20, 160, 6000), ("frank-kenny", 1, 60, 3000), ("tremblant", 150, 900, 8000)):
        g = open_(ride); r = g.evaluate(RIDE); total = sum(r["seen"].values()); print(ride, r)
        check("how many on " + ride, lo <= total <= hi, r); check("nobody through the rider on " + ride, r["hit"] == 0, r); check("nobody off the road on " + ride, r["wide"] < 6.1, r)
        if ride == "tremblant": check("the race goes one way", r["seen"].get("bike same", 0) > 60, r)
        else: check("both ways on " + ride, r["seen"].get("bike other", 0) > r["seen"].get("bike same", 0), r)
        tri = g.evaluate("d=>{const w=rideWorld;w.st.v=0;w.seek(d);w.place(.05);w.company.call(24);for(let i=0;i<14;i++)w.place(.05);w.scan.flush();w.render();w.place(.05);w.render();return[w.info().triangles,w.info().calls,w.company.drawn()]}", spot); print("  drawn", tri); check("people are drawn on " + ride, tri[2] > 0, tri)
        if out: g.screenshot(path=out + "/company-%s.jpg" % ride, type="jpeg", quality=85)
        check("the switch is there", not g.evaluate("rideWorld.company.sel.hidden")); g.evaluate("()=>{const s=rideWorld.company.sel;s.value='off';s.onchange();rideWorld.place(.05)}"); check("switched off", g.evaluate("rideWorld.company.list().length") == 0); check("no page errors", not g.bad, g.bad); g.close()
    g = open_("champlain", "winter"); g.evaluate("()=>{for(let i=0;i<50;i++)rideWorld.place(.05)}"); check("nobody in winter", g.evaluate("rideWorld.company.list().length") == 0); g.close()
    g = open_("moraine"); calm, busy = g.evaluate(CARS, 12000), g.evaluate(CARS, 31500); print("cars on 3.2 km: parkway %d, Lake Louise Drive %d" % (calm, busy)); check("more cars near Lake Louise", busy > calm * 2 and busy > 20, (calm, busy)); check("nobody else is added there", g.evaluate("rideWorld.company.sel.hidden")); g.close(); b.close()
print("Others on the road: %d checks passed" % n)
