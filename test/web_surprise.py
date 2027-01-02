"""The surprises, without saying what they are (tools/world_surprise.js does: spoilers). Rare and without a pattern, each one comes, goes and leaves nothing behind, stays inside the performance limits on every ride,
never on the old part of Death Road, and each has a sound that is neither silent nor too loud. Needs playwright and numpy.
test/web_surprise.py [out folder, not used] [ride ...]"""
import base64, functools, http.server, os, sys, threading
import numpy as np
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); n = 0; RIDES = sys.argv[2:] or ["champlain", "frank-kenny", "tremblant", "parkway", "moraine", "bolivia", "amsterdam", "pollenca", "villeneuve", "central-park"]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
def check(what, ok, more=""):
    global n; n += 1
    assert ok, "%s %s" % (what, more)
# a thousand rides of an hour: minutes at which something happened
TIMES = "()=>{const S=rideWorld.surprise,all=[];for(let r=0;r<1000;r++){S.wait(300);const l=[];for(let t=0;t<3600;t+=.25)if(S.chance(.25)){l.push(t/60);S.wait(480)}all.push(l)}S.wait(300);return all}"
# one surprise from beginning to end, in steps of a tenth of a second
PLAY = """async([k,d,v])=>{const W=rideWorld,S=W.surprise,m0=[];W.st.on=false;W.seek(d);W.st.v=v;for(let i=0;i<8;i++)W.place(.05);W.scan.flush();W.render();const base=W.info();if(!S.start(k,v))return null;const q=S.now;while(q.todo.length)W.place(.01);m0.push(q.g,q.extra);for(let i=0;i<400&&!q.ready;i++)await new Promise(r=>setTimeout(r,20));
  let s=0,tri=0,calls=0,vol=0,seen=0,bad=0,apart=0;W.cam.updateMatrixWorld();while(S.now&&s<1800){W.st.d+=v*.1;W.st.v=v;W.place(.1);s++;const g=S.now&&S.now.g;if(g){if(q.apart)apart=Math.max(apart,q.apart());vol=Math.max(vol,q.vol);if(![g.position.x,g.position.y,g.position.z,q.vol,q.side].every(Number.isFinite))bad++;if(s%60===20){W.scan.flush();W.render();const i=W.info();tri=Math.max(tri,i.triangles);calls=Math.max(calls,i.calls)}}}
  return{s:s/10,tri,calls,vol,bad,apart,sound:!!q.sound,left:m0.filter(o=>o&&o.parent).length,base:[base.triangles,base.calls]}}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--mute-audio"])
    for ride in RIDES:
        g = b.new_page(viewport={"width": 320, "height": 200}); bad = []; g.on("pageerror", lambda e: bad.append(str(e)))
        g.add_init_script("window.__hold=1;localStorage['biketrainer.settings']=JSON.stringify({key:'%s'});localStorage['gpxride.state']=JSON.stringify({pick:'%s'})" % (ride, ride)); g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld&&rideWorld.R", timeout=180000); g.evaluate("document.querySelector('#s-close')?.click()"); g.mouse.click(160, 60)
        L = g.evaluate("rideWorld.R.len"); kinds = g.evaluate("rideWorld.surprise.kinds")
        if ride == RIDES[0]:
            T = g.evaluate(TIMES); m = [len(t) for t in T]; first = [t[0] for t in T if t]; gaps = [y - x for t in T for x, y in zip(t, t[1:])]; print("  in an hour: %.1f on average, none in %d%% of rides, first after %d to %d minutes" % (np.mean(m), 100 * m.count(0) / len(m), min(first), max(first)))
            check("rare", 1 < np.mean(m) < 2.5 and max(m) <= 7, np.mean(m)); check("not at the start", min(first) >= 4.9); check("never close together", min(gaps) > 7.99); check("no pattern", np.std(first) > 9 and np.std(gaps) > 6, (np.std(first), np.std(gaps)))
            for i, k in enumerate(kinds):
                x = np.frombuffer(base64.b64decode(g.evaluate("async k=>{const x=(await rideWorld.surprise.cook(k)).getChannelData(0),u=new Uint8Array(x.buffer,x.byteOffset,x.byteLength);let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)}", k)), np.float32)
                db = 20 * np.log10(np.sqrt((x ** 2).mean())); check("sound %d" % i, np.isfinite(x).all() and .8 < abs(x).max() < .9 and -30 < db < -9, (abs(x).max(), db)); check("sound %d is heard within a second" % i, abs(x[:24000]).max() > .15, abs(x[:24000]).max())
            g.evaluate("document.getElementById('extrasound').click()"); check("switch says off", "off" in g.evaluate("document.getElementById('extrasound').textContent")); r = g.evaluate(PLAY, [kinds[1], L * .1, 7]); check("silent when switched off", r and not r["sound"], r); g.evaluate("document.getElementById('extrasound').click()")
        if ride == "bolivia":
            ok = "d=>{rideWorld.st.d=d;return rideWorld.surprise.allowed().length}"; check("Death Road: only on the new highway", g.evaluate(ok, 10000) > 0 and all(g.evaluate(ok, d) == 0 for d in (29600, 34548, 45000, 61000)))
            kinds = g.evaluate("(rideWorld.st.d=10000,rideWorld.surprise.allowed())")
        for i, k in enumerate(kinds):
            r = None
            for f in (.31, .12, .22, .41, .06):   # a place that suits it
                r = g.evaluate(PLAY, [k, L * f, 8])
                if r and r["base"][0] <= 315000 and r["base"][1] <= 225: break
                r = None
            check("%s, number %d: finds a place" % (ride, i), r); print("  %-12s %d  %5.1f s, %7d triangles, %d calls" % (ride, i, r["s"], r["tri"], r["calls"]))
            check("%s, number %d" % (ride, i), 10 < r["s"] < 150 and r["sound"] and r["vol"] > .5 and not r["bad"], r); check("what is held stays held", r["apart"] < .05, r); check("leaves nothing behind", r["left"] == 0, r); check("inside the limits", r["tri"] <= 350000 and r["calls"] <= 260, r)
        if ride == RIDES[0]:   # by itself, in a ride with the made-up trainer: nothing before the ride, then something when its time has come
            NOW = "()=>{const S=rideWorld.surprise,r=Math.random;S.wait(0);Math.random=()=>1e-9;try{rideWorld.app.step(.05);rideWorld.place(.05)}finally{Math.random=r}for(let i=0;i<40&&!S.busy();i++){rideWorld.app.step(.1);rideWorld.place(.5)}return S.busy()}"
            g.evaluate("d=>{rideWorld.surprise.clear();rideWorld.seek(d);rideWorld.render()}", L * .12); check("nothing before the ride", not g.evaluate(NOW)); g.evaluate("document.querySelector('#s-worlds').click();document.querySelector('#w-try').click();document.querySelector('#worlds [aria-current=true]').click()"); g.wait_for_function("JSON.parse(App.state()).moving", timeout=20000); g.wait_for_function("(rideWorld.app.step(.1),rideWorld.st.v>3)", timeout=60000)
            check("none in Try it", not g.evaluate(NOW))
            g.goto(g.url.split("?")[0] + "?demo"); g.wait_for_function("window.rideWorld&&rideWorld.R&&document.getElementById('msg').hidden", timeout=180000); g.click("#s-close"); g.evaluate("d=>{rideWorld.surprise.clear();rideWorld.seek(d);rideWorld.render()}", L * .12); g.click("[data-p=start]"); g.wait_for_function("JSON.parse(App.state()).moving", timeout=20000); g.wait_for_function("(rideWorld.app.step(.1),rideWorld.st.v>3)", timeout=60000)
            check("comes by itself in a ride", g.evaluate(NOW), g.evaluate("[rideWorld.st.d,rideWorld.st.v,rideWorld.info().triangles]"))
        check("no errors", not bad, bad); g.close()
    b.close()
print("Surprises: %d checks passed" % n)
