"""The phone app's page, with a ride that has to be downloaded first: what the rider sees while it comes, when it fails and when
they cancel, and that a road on the screen is never swapped for one that isn't there. The app's side is stood in for. Needs playwright."""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../android/assets/world")); threading.Thread(target=srv.serve_forever, daemon=True).start()
# champlain is in the app; every other ride stands as __dl says until the test changes it
PHONE = """window.__hold=1;window.__a={riding:false,ready:true,pals:[],me:{kg:75,bike:8,ftp:200}};window.__dl={};window.__log=[];window.__have={champlain:1,velodrome:1,athens:1};
const app={state:()=>JSON.stringify(__a),saved:()=>0,press:w=>__log.push('press '+w),route:j=>__log.push('route '+JSON.parse(j).key),
 need:(k,start)=>{if(start)__log.push('need '+k);if(__have[k])return'ready';const s=__dl[k]||'loading 0 10000000';if(s==='ready')__have[k]=1;return s},
 stopDownload:()=>__log.push('stop'),missed:()=>__log.push('missed'),toDownload:()=>JSON.stringify(Object.fromEntries(['frank-kenny','parkway','tremblant'].filter(k=>!__have[k]).map(k=>[k,k==='tremblant'?12:3])))};
window.App=new Proxy(app,{get:(t,k)=>k in t?t[k]:k==='before'?undefined:()=>{}})"""
n = 0
def check(what, ok, more=""):
    global n; n += 1; assert ok, "%s %s" % (what, more)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    g = b.new_page(viewport={"width": 390, "height": 844}); bad = []; g.on("pageerror", lambda e: bad.append(str(e))); g.add_init_script(PHONE)
    g.goto("http://127.0.0.1:%d/index.html" % srv.server_port)
    built = lambda k: g.wait_for_function("k=>window.rideWorld&&rideWorld.R&&rideWorld.app.key().startsWith(k)&&document.getElementById('msg').hidden", arg=k, timeout=180000)
    msg = lambda t: g.wait_for_function("t=>!document.getElementById('msg').hidden&&document.getElementById('msg').textContent.includes(t)", arg=t, timeout=60000)
    pick = lambda k: g.evaluate("k=>{const q=document.getElementById('pick');q.value=k;q.dispatchEvent(new Event('change'))}", k)
    ev = lambda s: g.evaluate(s)
    built("champlain"); check("the ride in the app opens", True)
    ev("__a.choose=1"); g.wait_for_selector("#worlds:not([hidden])"); check("the list says what is still to download, and how much", ev("[...document.querySelectorAll('#worlds .get')].map(e=>e.closest('button').dataset.k+' '+e.textContent).sort().join()") == "frank-kenny Download once: 3 MB,parkway Download once: 3 MB,tremblant Download once: 12 MB")
    ev("document.querySelector('#worlds [data-k=frank-kenny]').click()"); msg("Downloading the ride… 0.0 of 10.0 MB"); ev("__dl['frank-kenny']='loading 4200000 10000000'"); msg("4.2 of 10.0 MB"); check("shows how far the download is", True)
    check("the road on the screen stays meanwhile", ev("rideWorld.R.name") == "Champlain Lookout Climb" or ev("rideWorld.app.key()").startswith("champlain"))
    ev("__dl['frank-kenny']='ready'"); built("frank-kenny"); check("then the ride opens", ev("__log.filter(x=>x.startsWith('route ')).pop()").startswith("route frank-kenny"))
    # no internet
    ev("__log.length=0;__dl.tremblant='offline'"); pick("tremblant"); msg("Check that the phone is online"); check("no internet is said plainly", True)
    check("the road that was there stays, and is not sent again", ev("rideWorld.app.key()").startswith("frank-kenny") and ev("document.getElementById('pick').value") == "frank-kenny" and not ev("__log.some(x=>x.startsWith('route '))"), ev("__log.join()"))
    check("the app is told, so Try it doesn't start on the wrong road", ev("__log.includes('missed')"))
    g.click("#msg >> text=Choose another"); g.wait_for_selector("#worlds:not([hidden])"); check("offers another ride", True); ev("document.querySelector('#worlds [data-k=frank-kenny]').click()")
    ev("__dl.tremblant='space'"); pick("tremblant"); msg("not enough free space"); check("no room is said plainly", True)
    ev("__dl.tremblant='ready'"); g.click("#msg >> text=Try again"); built("tremblant"); check("try again works", True)
    # cancel, and Start pressed while it loads must not start the old road later
    ev("__log.length=0"); pick("parkway"); msg("Downloading the ride"); ev("document.querySelector('[data-p=start]').click()"); g.click("#msg >> text=Cancel"); g.wait_for_timeout(2500)
    check("cancel stops the download and keeps the road", ev("__log.includes('stop')") and ev("rideWorld.app.key()").startswith("tremblant") and ev("document.getElementById('msg').hidden"), ev("__log.join()"))
    check("a Start pressed meanwhile is dropped", "press start" not in ev("__log"), ev("__log.join()"))
    # another choice while one downloads
    pick("parkway"); msg("Downloading the ride"); pick("champlain"); built("champlain"); check("another choice takes over", ev("document.getElementById('pick').value") == "champlain")
    check("no page errors", not bad, bad)
print("Rides on the phone: %d checks passed" % n)
