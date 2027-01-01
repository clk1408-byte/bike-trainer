"""Death Road, down and up, on the laptop page with a made-up trainer: both courses open from the same files, the gradient the trainer gets is smooth over the join of the two roads,
you ride on the right on the highway and on the left on the old road, hairpins are slow, and a ride goes on after the page was closed. Needs playwright."""
import functools, http.server, json, os, re, sys, threading
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1] if len(sys.argv) > 1 else "/tmp"; n = 0; got = []
BLE = re.search(r'BLE = """(.*?)"""', open(here + "/web_page.py").read(), re.S).group(1).replace("\\n", "\n").replace("%%", "%")
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
    def do_GET(s): got.append(s.path); super().do_GET()
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
def check(what, ok, more=""):
    global n; n += 1
    assert ok, "%s %s" % (what, more)
state = lambda g: json.loads(g.evaluate("App.state()"))
COURSE = """()=>{const W=rideWorld,R=W.R,L=R.len,g=[],o={name:R.name,len:L,up:R.up,first:R.y[0],last:R.y[R.n-1],jump:0,top:0,at:0};let was=null;for(let d=0;d<=L;d+=5){const s=W.slope(d)*100;o.top=Math.max(o.top,Math.abs(s));if(was!==null&&Math.abs(s-was)>o.jump){o.jump=Math.abs(s-was);o.at=d}was=s}return o}"""
SIDE = "d=>{rideWorld.seek(d);for(let i=0;i<200;i++)rideWorld.place(.05);return rideWorld.app.where().o}"
def grades(g): return [int(w[20:22] + w[18:20], 16) * .01 - 200 for k, w in g.evaluate("__w") if w.startswith("a4094f0533")]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for ride, name, climb, join, hi, lo in (("bolivia", "Death Road, Bolivia", (60, 300), 31370, 4639, 1196), ("bolivia-up", "Death Road, uphill", (3300, 3800), 61201 - 31370, 1196, 4639)):
        c = b.new_context(viewport={"width": 1280, "height": 720}); c.add_init_script(BLE.replace("%s", '"tacx"', 1)); c.add_init_script("window.__hold=1"); g = c.new_page(); bad = []; g.on("pageerror", lambda e: bad.append(str(e))); g.on("dialog", lambda d: d.accept())
        ready = lambda: g.wait_for_function("window.rideWorld&&rideWorld.R&&document.getElementById('msg').hidden", timeout=180000)
        g.add_init_script("try{if(!localStorage['biketrainer.settings'])localStorage['biketrainer.settings']='{\"mine\":true,\"easy5k\":2100}'}catch(e){}")
        g.goto("http://127.0.0.1:%d/" % srv.server_port); ready(); g.click("#s-close"); got.clear(); g.eval_on_selector("#pick", "(s,k)=>{s.value=k;s.dispatchEvent(new Event('change'))}", ride); g.wait_for_function("n=>rideWorld.R.name===n&&document.getElementById('msg').hidden", arg=name, timeout=120000)
        r = g.evaluate(COURSE); check("length", abs(r["len"] - 61201) < 5, r); check("climbing", climb[0] < r["up"] < climb[1], r); check("start and finish", abs(r["first"] - hi) < 3 and abs(r["last"] - lo) < 3, r)
        check("smooth gradient", r["jump"] < 1 and r["top"] < 13, r); check("one set of files", sum("bolivia-scan" in f for f in got) == 1 and not any("up-scan" in f or "up-map" in f for f in got), got)
        first, second = (1, -1) if ride == "bolivia" else (-1, 1); a, z = g.evaluate(SIDE, join - 600), g.evaluate(SIDE, join + 600); check("right on the highway, left on the old road", a * first > .6 and z * second > .6, (a, z))
        v = g.evaluate("()=>{let r;const f=App.route;App.route=t=>{r=JSON.parse(t).vmax;f.call(App,t)};rideWorld.app.loaded();App.route=f;return[Math.min(...r),r.filter(v=>v<9).length,r.filter(v=>v>=20).length]}"); check("slow in hairpins, fast on the straights", 2.5 < v[0] <= 7 and v[1] > 40 and v[2] > 1000, v)
        # over the join with the trainer, and on again after the page was closed there
        g.evaluate("d=>rideWorld.seek(d)", join - 90); g.evaluate("window.__watts=%d" % (180 if ride == "bolivia" else 420)); g.evaluate("document.getElementById('s-tb').click()"); g.wait_for_function("JSON.parse(App.state()).ready", timeout=60000); g.click("[data-p=start]")
        g.wait_for_function("d=>JSON.parse(App.state()).d>d", arg=join + 60, timeout=120000); s = grades(g); check("gradients sent", len(s) > 8, s); check("no jump in what the trainer gets", max(abs(x - y) for x, y in zip(s[1:], s[2:])) < 2.5 and max(map(abs, s)) < 13, s)
        before = state(g); g.evaluate("window.onbeforeunload=null"); g.reload(); g.wait_for_selector("text=cut short", timeout=90000); ready(); check("opens on the same ride and place", g.evaluate("rideWorld.R.name") == name and 0 < before["d"] - g.evaluate("rideWorld.st.d") + 1 < 90, before)
        g.click("#s-tb"); g.wait_for_function("JSON.parse(App.state()).ready", timeout=60000); g.click("#s-bc"); g.wait_for_function("JSON.parse(App.state()).moving", timeout=60000); check("goes on after a crash", state(g)["d"] > before["d"] - 90)
        for d in (join - 40, 58000): g.evaluate("d=>{rideWorld.seek(d);for(let i=0;i<20;i++)rideWorld.place(.05);rideWorld.scan.flush();rideWorld.render()}", d)
        # light and air by height: never a step, different at the top and at the bottom. The camera leans over the edge at three places, unless that is switched off
        q = g.evaluate("""()=>{const W=rideWorld,o={jump:0};let was=null;W.st.on=false;const sun=W.scene.children.find(c=>c.isDirectionalLight),at=d=>{W.seek(d);W.place(0);const c=W.scene.fog.color;return[c.r,c.g,c.b,sun.intensity/3,sun.color.b]};for(let d=20000;d<20600;d+=20){const v=at(W.R.up>1000?W.R.len-d:d);if(was)v.forEach((x,i)=>o.jump=Math.max(o.jump,Math.abs(x-was[i])));was=v}const up=W.R.up>1000,DN=d=>up?W.R.len-d:d,top=at(DN(300)),low=at(DN(60500));o.top=top;o.low=low;const pitch=d=>{W.seek(DN(d));for(let i=0;i<30;i++)W.place(.05);const v=W.cam.getWorldDirection(W.cam.position.clone());return v.y},b=document.getElementById('edgeviews');o.on=[34420,36500,39170].map(pitch);o.near=pitch(39400);b.click();o.off=[34420,36500,39170].map(pitch);b.click();return o}""")
        # cloud: thick just before Postcard Corner, open at the corner, none on the highway; the light of the clear air comes back
        k = g.evaluate("""()=>{const W=rideWorld,up=W.R.up>1000,DN=d=>up?W.R.len-d:d,f=W.scene.fog,at=d=>{W.seek(DN(d));W.place(0);return[W.bolivia.info().mist,f.far]};return{high:at(9000),thick:at(38560),open:at(39170),low:at(57000)}}""")
        check("you ride through cloud, and it opens at Postcard Corner", k["thick"][0] > .8 and k["thick"][1] < 160 and k["open"][0] < .3 and k["open"][1] > 3000 and k["high"][0] == 0 == k["low"][0], k)
        check("the light changes slowly", q["jump"] < .03 and q["top"][2] > q["top"][0] and q["low"][0] > q["low"][2], q); check("the camera leans over the edge at three places", all(a < b - .12 for a, b in zip(q["on"], q["off"])), q)
        # once or twice in a ride a careless rider goes over the edge: planned on the old road, away from the stops, and gone a few seconds later
        for _ in range(4):
          q = g.evaluate("""()=>{const W=rideWorld,B=W.bolivia,up=W.R.up>1000,DN=d=>up?W.R.len-d:d,out=[];W.st.on=false;W.seek(30);W.st.real=undefined;W.place(.05);const plan=[...B.info().plan];for(const k of plan){const at=DN(k);W.seek(at-20);W.st.v=6;const n0=B.info().slips;let f=null,t=0;for(;t<9000&&(B.info().slips===n0||B.live().some(a=>a.off));t++){W.st.d+=.6;W.st.real=undefined;W.st.v=6;B.step(.1);const a=B.live().find(a=>a.off);if(a&&!f)f=[DN(a.d),a.d-W.st.d]}out.push([B.info().slips-n0,f,t/10])}W.st.v=0;return{plan,out,left:B.info().plan.length}}""")
          check("one or two careless riders", len(q["plan"]) in (1, 2) and all(34000 < k < 47000 for k in q["plan"]) and q["left"] == 0 and all(o[0] == 1 and 32500 < o[1][0] < 49000 and 10 < o[1][1] < 130 for o in q["out"]), q)
        # riders meet trucks and vans on the old road, with you between them: they go round, nobody goes through
        q = g.evaluate("""()=>{const W=rideWorld,B=W.bolivia,u=W.R.up>1000?-1:1,DN=d=>u<0?W.R.len-d:d,o={n:0,hit:0,stuck:0};W.st.on=false;for(const w of[32500,35500,37600,41000,44500,50000,56000])for(const[k,dir]of[['stake',-u],['van',-u],['stake',u]]){W.seek(DN(w));W.st.v=6;W.place(.05);B.live().length=0;const me=W.st.d,S=W.scan.half(me)-1.15,car=B.add(k,me+(dir>0?-60:100),-dir*Math.max(.55,S),{v:dir>0?7.5:4,dir,top:dir>0?7.5:4}),l=[0,1,2].map(j=>B.add('rider',u>0?me-14-9*j:me+30+9*j,0,{v:7.6,dir:u,top:7.6,lane:.3*j-.3,q:.5}));o.n++;
          for(let i=0;i<500;i++){W.st.d+=.3;W.place(.05);for(const b of l)if(!b.gone&&!car.gone){if(Math.abs(b.d-car.d)<3.4&&Math.abs(b.o-car.o)<1.3)o.hit++;if(b.v<.3)o.stuck++}}}B.live().length=0;return o}""")
        check("riders go round trucks", q["n"] == 21 and q["hit"] == 0 and q["stuck"] < 100, q)
        g.screenshot(path=out + "/%s.png" % ride); check("no errors", not bad, bad[:3]); c.close(); print("%s: %.1f km, %d m of climbing, gradient changes at most %.2f%% per 5 m, %d gradients sent over the join" % (name, r["len"] / 1000, r["up"], r["jump"], len(s)), flush=True)
    b.close()
print("Death Road both ways: %d checks passed" % n)
