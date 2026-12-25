"""Place cards on Death Road: each comes once when you ride past, both ways, goes by itself, stays away after a jump and when switched off, and never covers the ride menu, the map or the figures. Needs playwright."""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1] if len(sys.argv) > 1 else "/tmp"; n = 0
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
def check(what, ok, more=""):
    global n; n += 1
    assert ok, "%s %s" % (what, more)
# rides from a to b in steps of 2 m without drawing; gives the cards that came
RIDE = """([a,b])=>{const W=rideWorld,B=document.getElementById('card'),r=[];W.st.on=false;W.seek(a);for(let d=a;d<=b;d+=2){W.st.d=d;W.place(.2);const t=B.classList.contains('on')?B.querySelector('b').textContent:'';if(t&&r[r.length-1]!==t)r.push(t);if(!t&&r[r.length-1]!=='')r.push('')}return r.filter(Boolean)}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for ride in ("bolivia", "bolivia-up"):
        g = b.new_page(viewport={"width": 900, "height": 412}); bad = []; g.on("pageerror", lambda e: bad.append(str(e)))
        g.add_init_script("window.__hold=1;localStorage['biketrainer.settings']=JSON.stringify({key:'%s'});localStorage['gpxride.state']=JSON.stringify({pick:'%s'})" % (ride, ride)); g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld&&rideWorld.R", timeout=180000); g.evaluate("document.querySelector('#s-close')?.click()")
        S = g.evaluate("rideWorld.R.len"); up = ride.endswith("up"); at = [0, 31380, 34548, 39167, 42400, 61208]; at = [S - d for d in at][::-1] if up else at; names = []
        for d in at:
            r = g.evaluate(RIDE, [max(0, d - 120), min(S - 1, max(0, d - 120) + 130)]); check("one card at %d" % d, len(r) == 1, r); names += r
            if d in (at[0], at[3]):
                g.evaluate(RIDE, [0, 10] if d < 100 else [d - 60, d - 10]); g.evaluate("rideWorld.render()"); g.wait_for_timeout(900); g.screenshot(path=out + "/card-%s-%d.jpg" % (ride, d), type="jpeg", quality=80)
                o = g.evaluate("""()=>{const q=e=>{const r=e.getBoundingClientRect();return[r.left,r.top,r.right,r.bottom]},c=q(document.getElementById('card'));return[...document.querySelectorAll('#pick,#dash,#map,#mini,canvas.map')].filter(e=>e.offsetParent!==null).map(e=>[e.id,q(e)]).filter(([i,r])=>r[0]<c[2]&&r[2]>c[0]&&r[1]<c[3]&&r[3]>c[1])}"""); check("covers nothing", not o, o)
        check("six cards, in order", len(set(names)) == 6 and (names[0].startswith("Yolosa") if up else names[0].startswith("La Cumbre")), names)
        d = at[2]; check("goes by itself", not g.evaluate("d=>{const W=rideWorld;W.seek(d);W.st.d=d+1;for(let i=0;i<60;i++){W.st.d+=1;W.place(.2)}return document.getElementById('card').classList.contains('on')}", d))
        check("no card after a jump", not g.evaluate("d=>{const W=rideWorld;W.seek(1000);W.place(.2);W.seek(d+5);W.place(.2);return document.getElementById('card').classList.contains('on')}", at[4]))
        g.evaluate("document.getElementById('placecards').click()"); check("switched off", g.evaluate(RIDE, [at[3] - 100, at[3] + 20]) == [] and "off" in g.inner_text("#placecards", timeout=3000) if g.is_visible("#placecards") else g.evaluate(RIDE, [at[3] - 100, at[3] + 20]) == []); g.evaluate("document.getElementById('placecards').click()")
        check("no errors", not bad, bad); g.close()
    b.close()
print("Place cards: %d checks passed" % n)
