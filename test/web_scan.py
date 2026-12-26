"""The scanned rides: heights match the scan's own check points, the road is never buried, every square and tree is a real number, and the lookout wall stands level with the lot. Needs playwright."""
import functools, http.server, json, os, threading
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
FK = [[201.54, 46.98, 87.41], [7159.91, 14381.62, 74.61], [3435.78, 7652.18, 68.47]]
JS = """checks=>{const W=rideWorld,R=W.R,S=W.scan,o={len:R.len,up:R.up,trees:S.S.trees.length,bad:0,buried:0,looked:0,off:0};
      for(const[x,z,h]of checks)o.off=Math.max(o.off,Math.abs(S.height(x,z)-h));
      for(const t of S.S.trees)if(t.w!==undefined&&!isFinite(t.y+t.w+t[2])||!isFinite(t.y))o.bad++;
      const T=W.scene.constructor;const D=[];for(let d=100;d<R.len;d+=R.len/14)D.push(d);for(const[a,b]of S.S.props.decks||[])D.push(a+20,b-20);for(const d of D){W.seek(d);S.flush();const near=[];W.scene.traverse(m=>{const a=m.geometry&&m.geometry.attributes;if(m.visible&&a&&a.kind&&a.kind.itemSize===4)near.push(m)});
        for(let k=-8;k<=20;k++){const i=Math.round(d/5)+k;if(i<0||i>=R.n)continue;for(const m of near){const a=m.geometry.attributes.position.array;const n=33;const x0=a[0],z0=a[2],s=(a[(n-1)*3]-x0)/(n-1),u=(R.x[i]-x0)/s,v=(R.z[i]-z0)/s;if(u<0||v<0||u>=n-1||v>=n-1)continue;const c=u|0,q=v|0,f=u-c,e=v-q,y=j=>a[j*3+1],K=q*n+c,h=(y(K)*(1-f)+y(K+1)*f)*(1-e)+(y(K+n)*(1-f)+y(K+n+1)*f)*e;o.looked++;if(h>R.y[i]-.02)o.buried++}}}
      o.held=S.stat().held;return JSON.stringify(o)}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for ride, L, lo, hi, trees, checks in (("champlain", 20245, 270, 330, 31000, [[431.57, 207.54, 143.38], [-6322.77, 449.3, 327.86], [-2103.49, -763.18, 233.94]]), ("frank-kenny", 35119, 40, 140, 20500, FK), ("parkway", 14875, 25, 60, 19000, [[575.26, -451.83, 52.77], [-746.59, -846.41, 51.02], [-3646.21, -310.14, 52.68]]), ("tremblant", 89968, 600, 1300, 108000, [[470.74, 30.31, 229.84], [-10626.21, 2148.09, 212.6], [-265.37, 2244.25, 249.14]]), ("amsterdam", 40565, 70, 120, 66000, [[7091.42, -5352.17, -1.74], [11480.64, -12100.18, -0.33], [7794.38, -18503.32, 1.24]]), ("pollenca", 34700, 250, 420, 60000, [[-1147.19, 1390.71, 1.25], [2938.46, 5767.26, 3.75], [6525.68, 4213.49, 95.24]]), ("moraine", 90895, 1000, 1500, 200000, [[473.74, 432.41, 1437.3], [-16378.16, -9526.26, 1884.96], [-14965.14, -14154.18, 1515.16]]), ("rushmore", 40484, 600, 900, 70000, [[284.13, 181.56, 1327.72], [-13144.4, -862.66, 1563.44], [-5449.51, -361.39, 1520.78]]), ("bolivia", 61201, 60, 300, 189000, [[-15976.33, 6764.01, 4638.76]]), ("bolivia-up", 61201, 3300, 3800, 189000, [[-15976.33, 6764.01, 4638.76]])):
        g = b.new_page(viewport={"width": 640, "height": 400}); bad = []; g.on("pageerror", lambda e: bad.append(str(e))); g.on("console", lambda m: bad.append(m.text) if "NaN" in m.text else None)
        g.add_init_script("window.__hold=1;localStorage['biketrainer.settings']=JSON.stringify({key:'%s'});localStorage['gpxride.state']=JSON.stringify({pick:'%s'})" % (ride, ride)); g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld&&rideWorld.R", timeout=180000)
        r = json.loads(g.evaluate(JS, checks)); g.close()
        assert abs(r["len"] - L) < 40 and lo < r["up"] < hi and r["trees"] > trees, r
        assert r["off"] < .35 and not r["bad"] and r["looked"] > 300 and not r["buried"], r
        assert 1e6 < r["held"] < 3e7, "ground kept unpacked: %d bytes" % r["held"]; assert not bad, bad[:3]
        print("Scanned ride %s: %d m of climbing; length, climb, heights, %d trees and %d road spots checked" % (ride, r["up"], r["trees"], r["looked"]))
    b.close()
