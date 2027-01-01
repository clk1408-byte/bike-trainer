#!/usr/bin/env python3
"""The figures on the world picker: distance, climbing, the shape of the hills, and riding time for a few total weights and powers.
Run after a ride's course changes (needs playwright, node, and a built android/assets/world):  python3 tools/picker_stats.py
-> tools/world_picker_data.js. The times come from web/core.js, the same physics a ride uses."""
import functools, http.server, json, os, subprocess, tempfile, threading
from playwright.sync_api import sync_playwright
R = os.path.dirname(os.path.abspath(__file__)) + "/../"
KEYS = ["parkway", "frank-kenny", "amsterdam", "velodrome", "bolivia", "champlain", "pollenca", "rushmore", "tremblant", "moraine", "bolivia-up", "villeneuve", "central-park", "mexico-city", "dubai", "paris"]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=R + "android/assets/world")); threading.Thread(target=srv.serve_forever, daemon=True).start()
APP = """window.__hold=1;localStorage['gpxride.state']=JSON.stringify({pick:'%s',season:'summer'});
window.App=new Proxy({},{get:(_,k)=>k==='before'?undefined:k==='state'?()=>'{"riding":false,"ready":true,"pals":[]}':k==='saved'?()=>0:k==='route'?t=>window.__route=t:()=>{}})"""
routes = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/opt/pw-browsers/chromium"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for k in KEYS:
        g = b.new_page(); g.add_init_script(APP % k); g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.__route", timeout=180000)
        routes[k] = json.loads(g.evaluate("window.__route")); routes[k]["up"] = g.evaluate("rideWorld.R.up"); assert routes[k]["key"].split(".")[0] == k, routes[k]["key"]; g.close()
    b.close()
JS = """const C=require(process.argv[1]),D=require(process.argv[2]),KG=[55,70,85,100,120,150],W=[60,90,120,150,200,250,300,400],out={};
for(const[k,r]of Object.entries(D)){const n=r.y.length,lo=Math.min(...r.y),span=Math.max(Math.max(...r.y)-lo,250),pts=[];
  for(let i=0;i<=60;i++)pts.push((i*5)+','+(38-(r.y[Math.round(i/60*(n-1))]-lo)/span*34).toFixed(1));
  out[k]={km:+((n-1)*5/1000).toFixed(1),up:Math.round(r.up),pts:pts.join(' '),min:KG.map(kg=>W.map(w=>Math.round(C.world(k,k,r.y,r.vmax,0).toFinish(w,kg)/60)))}}
console.log('/* made by tools/picker_stats.py: do not edit */\\nconst PICKER_DATA='+JSON.stringify({kg:KG,w:W,rides:out})+';')"""
t = tempfile.NamedTemporaryFile("w", suffix=".json", delete=False); json.dump(routes, t); t.close()
js = subprocess.check_output(["node", "-e", JS, "--", os.path.abspath(R + "web/core.js"), t.name], text=True); os.unlink(t.name)
open(R + "tools/world_picker_data.js", "w", encoding="utf-8").write(js); print(len(js), "bytes")
