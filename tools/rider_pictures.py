#!/usr/bin/env python3
"""Takes the pictures of each rider, on the bike and running (run-*.jpg), that the Choose Rider window shows. Run after make_world.py when a rider changes, then make_web.py. Needs playwright."""
import base64, functools, http.server, io, os, threading
from PIL import Image
from playwright.sync_api import sync_playwright
W = os.path.dirname(os.path.abspath(__file__)) + "/../android/assets/world"
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=W)); threading.Thread(target=srv.serve_forever, daemon=True).start()
JS = """()=>{const T=THREE,W=rideWorld,c=document.createElement('canvas'),r=new T.WebGLRenderer({canvas:c,antialias:true,preserveDrawingBuffer:true}),o={};r.setSize(720,720,false);r.outputEncoding=T.sRGBEncoding;
for(const k in W.RIDER.KITS){const s=new T.Scene();s.background=new T.Color('#cfe0f3');const m=W.RIDER.make(k);m.pose(1.05,.3);s.add(m.g);s.add(new T.HemisphereLight(0xf4f8ff,0x8f9aa8,.95));const d=new T.DirectionalLight(0xffffff,.95);d.position.set(2.2,3,2.6);s.add(d);
const cam=new T.PerspectiveCamera(29,1,.1,20);cam.position.set(2.5,1.6,2.75);cam.lookAt(.13,.79,.02);r.render(s,cam);o[k]=c.toDataURL('image/png');
s.remove(m.g);const q=W.runners.make(W.runners.look(k));for(let i=0;i<17;i++)q.run(1/24,3.3);q.g.rotation.y=.25;s.add(q.g);cam.position.set(2.35,1.35,2.35);cam.lookAt(0,.9,0);r.render(s,cam);o['run-'+k]=c.toDataURL('image/png')}return o}"""
os.makedirs(W + "/riders", exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]); g = b.new_page()
    g.add_init_script("window.App={state:()=>'{}',press(){},seek(){},saved:()=>0,route(){window.__r=1}};window.__hold=1"); g.goto("http://127.0.0.1:%d/index.html" % srv.server_port); g.wait_for_function("window.__r", timeout=180000)
    for k, u in g.evaluate(JS).items(): Image.open(io.BytesIO(base64.b64decode(u.split(",")[1]))).convert("RGB").resize((360, 360), Image.LANCZOS).save(W + "/riders/%s.jpg" % k, quality=86); print(k)
    b.close()
