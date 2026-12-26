"""Life along a ride (tools/world_hills.js): cars, people, animals and the train. Rides the whole course at three speeds without drawing it and looks at everybody at every tenth of a second:
no car drives through the rider or through another car, the train is never on a level crossing while the rider is there, there is something to see in every part, and with the traffic off the road is empty.
The dice are the same in every run; SEED=2 throws others.
Needs playwright. test/web_hills.py [out folder, not used] [ride]"""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); RIDE = (sys.argv[2:] or ["rushmore"])[0]; n = 0
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
def check(what, ok, more=""):
    global n; n += 1
    assert ok, "%s %s" % (what, more)
RUN = """([v,step])=>{const W=rideWorld,H=W.hills,s=W.st,r={hit:[],bump:[],cross:[],met:{},herds:{},train:0,trains:0,most:0,late:0,bad:0,held:0};s.on=false;W.seek(0);H.show();let had=null,herd=null;const LEN={sedan:4.2,suv:4.6,pickup:5.4,rv:7.6,coach:12.4,moto:2.4,bike:1.8},WID={sedan:.9,suv:.92,pickup:.92,rv:1.2,coach:1.3,moto:.5,bike:.35};
  for(let d=0;d<W.R.len-1;d+=v*step){s.d=d;s.real=d;s.v=v;H.step(step);const l=H.list(),o=2;r.most=Math.max(r.most,l.cars.length);
    for(const c of l.cars){if(![c.d,c.o,c.v].every(Number.isFinite))r.bad++;const e=Math.abs(c.d-d)-LEN[c.k]/2-.9,w=Math.abs(c.o-o)-WID[c.k]-.3;if(e<0){r.met[c.k]=(r.met[c.k]||0)+(c.near?0:1);c.near=1;if(w<.25)r.hit.push([Math.round(d),c.k,c.dir,+c.o.toFixed(1),+c.v.toFixed(1)])}}
    for(let i=0;i<l.cars.length;i++)for(let j=0;j<i;j++){const a=l.cars[i],b=l.cars[j];if(Math.abs(a.d-b.d)<(LEN[a.k]+LEN[b.k])/2-.3&&Math.abs(a.o-b.o)<WID[a.k]+WID[b.k]-.1)r.bump.push([Math.round(d),a.k,b.k,a.dir,b.dir])}
    if(l.train&&l.train!==had){had=l.train;r.trains++}if(l.train){if(l.train.far<250)r.train+=step;for(const x of l.crossings){const g=(x.s-l.train.s)*l.train.dir;if(g<4&&g>-73){if(Math.abs(x.d-d)<8)r.cross.push([Math.round(d),+g.toFixed(0)]);for(const c of l.cars)if(Math.abs(c.d-x.d)<3)r.late++}}}
    if(l.herd.length&&l.herd[0]!==herd&&!l.herd.includes(herd)){herd=l.herd[0];r.herds[herd.k]=(r.herds[herd.k]||0)+1}}
  return r}"""
GUEST = """([v,step])=>{const W=rideWorld,H=W.hills,V=W.visitor,s=W.st,r={times:0,close:9,hit:0,first:0,last:0};s.on=false;W.seek(0);s.v=v;s.d=s.real=0;H.show();V.step(step);let had=null;const LEN={sedan:4.2,suv:4.6,pickup:5.4,rv:7.6,coach:12.4,moto:2.4,bike:1.8},WID={sedan:.9,suv:.92,pickup:.92,rv:1.2,coach:1.3,moto:.5,bike:.35};
  for(let d=0;d<W.R.len-1;d+=v*step){s.d=s.real=d;s.v=v;H.step(step);V.step(step);const g=V.list().g;if(!g){had=null;continue}if(g!==had){had=g;r.times++;r.first=Math.round(d)}r.last=Math.round(d);if(Math.abs(g.d-d)<2)r.close=Math.min(r.close,Math.abs(g.o-2));
    for(const c of H.list().cars)if(Math.abs(c.d-g.d)<LEN[c.k]/2+.9&&Math.abs(c.o-g.o)<WID[c.k]+.3)r.hit++}
  return r}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--mute-audio"])
    g = b.new_page(viewport={"width": 320, "height": 200}); bad = []; g.on("pageerror", lambda e: bad.append(str(e)))
    g.add_init_script("window.__hold=1;localStorage['biketrainer.settings']=JSON.stringify({key:'%s'});localStorage['gpxride.state']=JSON.stringify({pick:'%s'})" % (RIDE, RIDE)); g.add_init_script("{let a=%d;Math.random=()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}" % int(os.environ.get("SEED", 1))); g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld&&rideWorld.R", timeout=180000)
    check("the ride has life", g.evaluate("rideWorld.hills.on()"))
    for v in (5.5, 8.5, 13):
        r = g.evaluate(RUN, [v, .1]); print("  at %.1f m/s: beside the rider %s, herds %s, train near for %d s in %d visits, most cars at once %d" % (v, r["met"], r["herds"], r["train"], r["trains"], r["most"]))
        for k in ("hit", "bump", "cross"):
            if r[k]: print("   ", k, len(r[k]), r[k][:8])
        check("numbers", r["bad"] == 0); check("no car through the rider", not r["hit"], r["hit"][:3]); check("no car through a car", not r["bump"], r["bump"][:3]); check("no train at a crossing with the rider", not r["cross"], r["cross"][:3]); check("no car under the train", r["late"] == 0, r["late"])
        check("cars", sum(r["met"].values()) > 30); check("animals", sum(r["herds"].values()) > 3); check("the train", r["train"] > 20 and r["trains"] >= 2, r["train"])
    for v in (4, 8, 13):
        r = g.evaluate(GUEST, [v, .1]); print("  visitor at %d m/s: %s" % (v, r))
        check("the visitor comes once", r["times"] == 1, r); check("he keeps clear of the rider", r["close"] > 1, r); check("no car through him", not r["hit"], r); check("he is gone before the mountain", 3900 < r["first"] and r["last"] < 34500, r)
    g.evaluate("()=>{const t=document.querySelector('#traffic');t.value='off';t.onchange()}"); check("traffic off: an empty road", g.evaluate("()=>{const H=rideWorld.hills;H.step(.1);H.step(.1);return H.list().cars.length}") == 0)
    check("no errors on the page", not bad, bad[:2]); b.close()
print("web_hills: %d checks passed" % n)
