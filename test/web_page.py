"""Rides the laptop version in Chrome with made-up Bluetooth trainers and two riders on a real group server. Needs playwright."""
import atexit, functools, http.server, json, os, subprocess, sys, threading, time
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1] if len(sys.argv) > 1 else "/tmp"
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
gs = subprocess.Popen([sys.executable, here + "/../server/ride_server.py", "18096"], stdout=subprocess.PIPE); atexit.register(gs.kill); gs.stdout.readline()
URL = "http://127.0.0.1:%d/" % srv.server_port
BLE = """(()=>{const K=%s;const U=v=>typeof v==='number'?'0000'+v.toString(16).padStart(4,'0')+'-0000-1000-8000-00805f9b34fb':v;window.__w=[];window.__open=[];
const T5=n=>'6e40fec'+n+'-b5a3-f393-e0a9-e50e24dcca9e',TREE={tacx:{[T5(1)]:[T5(2),T5(3)],[U(0x1818)]:[U(0x2A63)]},ftms:{[U(0x1826)]:[U(0x2AD2),U(0x2AD9)],[U(0x1818)]:[U(0x2A63),'a026e005-0a7d-4ab3-97fa-f1500f9feb8b']},wahoo:{[U(0x1818)]:[U(0x2A63),'a026e005-0a7d-4ab3-97fa-f1500f9feb8b']},strap:{[U(0x180D)]:[U(0x2A37)]},mill:{[U(0x1826)]:[U(0x2ACD)]},pod:{[U(0x1814)]:[U(0x2A53)]},lamp:{}};
function device(kind,name){const d=new EventTarget();d.name=name;let up=false,timer,chars={},busy=false,n=0;const fire=(c,b)=>{c.value=new DataView(Uint8Array.from(b,x=>x&255).buffer);c.dispatchEvent(new Event('characteristicvaluechanged'))};
 const nf=m=>Object.assign(Error(m),{name:'NotFoundError'});
 d.gatt={get connected(){return up},async connect(){up=true;chars={};clearInterval(timer);timer=setInterval(beat,250);return d.gatt},disconnect(){if(!up)return;up=false;clearInterval(timer);d.dispatchEvent(new Event('gattserverdisconnected'))},async getPrimaryService(s){const t=TREE[kind][U(s)];if(!t)throw nf('no service');return{async getCharacteristic(c){c=U(c);if(!t.includes(c))throw nf('no char');if(chars[c])return chars[c];const x=new EventTarget();x.properties={write:c!==T5(3),writeWithoutResponse:true};x.startNotifications=async()=>{x.on=true;return x};
  x.writeValueWithResponse=x.writeValueWithoutResponse=async v=>{if(busy)throw Object.assign(Error('GATT operation already in progress.'),{name:'NetworkError'});busy=true;await new Promise(r=>setTimeout(r,20));busy=false;__w.push([kind,Array.from(new Uint8Array(v.buffer||v)).map(b=>b.toString(16).padStart(2,'0')).join('')])};return chars[c]=x}}}};
 function beat(){n++;const W=window.__watts??180;for(const c in chars){const x=chars[c];if(!x.on)continue;if(c===T5(2)){const m=n%%2?[0x19,n,85,0,0,W&255,W>>8,0]:[0x10,0x19,0,0,0x40,0x1f,0,0],b=[0xA4,9,0x4E,5,...m];b.push(b.reduce((a,v)=>a^v,0));fire(x,b)}else if(c===U(0x2AD2))fire(x,[0x44,0,0xb8,0x0b,170,0,W&255,W>>8]);else if(c===U(0x2A63))fire(x,[0,0,W&255,W>>8]);else if(c===U(0x2A37))fire(x,[0x16,131]);else if(c===U(0x2ACD)){const v=Math.round((window.__belt??10)*100);fire(x,[0,0,v&255,v>>8])}else if(c===U(0x2A53)){const v=Math.round((window.__belt??10)/3.6*256);fire(x,[0,v&255,v>>8,80])}}}
 return d}
window.__dev={};window.BluetoothUUID={canonicalUUID:U};Object.defineProperty(navigator,'bluetooth',{value:{getAvailability:async()=>true,async requestDevice(o){__open.push(JSON.stringify(o));const hr=JSON.stringify(o).includes(U(0x180D))||(o.optionalServices||[]).includes(0x180D),k=hr?'strap':K;return __dev[k]=device(k,hr?'HRM-Dual':k==='tacx'?'Tacx Neo 2T':k==='mill'?'HZ_Treadmill':k==='pod'?'Stryd':'KICKR 1234')}}})})()"""
n = 0
def to_pi(r):   # a request that is cut off when a page closes is no fault
    try: r.fulfill(response=r.fetch(url=r.request.url.replace("https://ride.example.ts.net", "http://127.0.0.1:18096")))
    except Exception:
        try: r.abort()
        except Exception: pass
def check(what, ok, more=""):
    global n; n += 1
    assert ok, "%s %s" % (what, more)
def draw(g): g.evaluate("()=>{for(let i=0;i<20;i++)rideWorld.place(.05);rideWorld.render()}")
def state(g): return json.loads(g.evaluate("App.state()"))
def until(g, js, what, t=60):
    try: g.wait_for_function(js, timeout=t * 1000)
    except Exception: print("LOG", g.evaluate("App.log()")[-12:], state(g)); raise AssertionError(what)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
    errors = []; lost = []; miss = lambda r: lost.append(r.url) if r.status == 404 and "/strava/" not in r.url else None  # a group server without Strava answers 404 there, and the page copes
    def page(kind, url=URL, **kw):
        c = b.new_context(viewport={"width": 1280, "height": 720}, accept_downloads=True, **kw); c.add_init_script(BLE % json.dumps(kind)) if kind else None
        c.route("https://ride.example.ts.net/**", to_pi)
        c.add_init_script("window.__hold=1")   # loads the last world at once, and draws only when asked: slow without a graphics card
        g = c.new_page(); g.on("response", miss); g.on("pageerror", lambda e: errors.append(str(e))); g.on("console", lambda m: errors.append(m.text) if m.type == "error" else None); g.goto(url); g.wait_for_function("window.rideWorld&&rideWorld.scene&&document.getElementById('msg').hidden", timeout=180000); g.evaluate("window.__hold=1"); return g # drawing stops: slow without a graphics card
    # each kind of trainer: connects, follows hills, and rides a workout
    for kind in ("tacx", "ftms", "wahoo"):
        print(kind, n, flush=True)
        g = page(kind); g.click("#s-tb"); until(g, "JSON.parse(App.state()).ready", kind + " connects"); g.click("#s-hb"); until(g, "JSON.parse(App.state()).hr===131", "heart rate"); check("trainer name shown", "connected" in g.inner_text("#s-t"))
        if kind == "tacx": g.screenshot(path=out + "/web_setup.png", full_page=True)
        g.click("#s-close"); g.click("[data-p=start]"); until(g, "JSON.parse(App.state()).d>12", kind + " moves"); s = state(g); check("riding", s["moving"] and s["hills"] and s["watts"] == 180, s)
        sent = [w for k, w in g.evaluate("__w")]; want = {"tacx": ("a4094f0533", "a4094f0537", "a4094f0532"), "ftms": ("00", "07", "11"), "wahoo": ("20eefc", "43", "46")}[kind]
        for w in want: check(kind + " command " + w, any(x.startswith(w) for x in sent), sent)
        g.click("#keys button.go[data-p=numbers]", force=True); check("home during a ride: the same page, with the ride in it", g.is_visible("#s-now") and g.is_visible("#s-up") and not g.is_visible("#s-worlds")); g.click("#s-go"); check("back to the ride", not g.is_visible("#setup") and state(g)["riding"])
        check("no refused writes", not [l for l in g.evaluate("App.log()") if "send:" in l], g.evaluate("App.log()"))
        g.evaluate("window.__watts=0"); until(g, "JSON.parse(App.state()).message.startsWith('Paused')", "pauses by itself", 90); g.evaluate("window.__watts=190"); until(g, "JSON.parse(App.state()).moving", "carries on")
        g.evaluate("__dev[%s].gatt.disconnect()" % json.dumps(kind)); until(g, "JSON.parse(App.state()).message.includes('disconnected')", "says so"); until(g, "JSON.parse(App.state()).ready", "reconnects")
        g.keyboard.press("ArrowDown"); check("easier", state(g)["level"] == "Hills 90%", state(g)["level"]); g.keyboard.press("Space"); check("space pauses", state(g)["paused"]); g.keyboard.press("Space"); until(g, "JSON.parse(App.state()).moving", "resumes")
        until(g, "JSON.parse(App.state()).time>12", "long enough"); g.click("[data-p=finish]"); g.wait_for_selector("#s-rides button"); check("saved", "Ride saved" in g.inner_text("#s-msg"))
        if kind == "tacx":
            with g.expect_download() as d: g.click("#s-rides button")
            d.value.save_as(out + "/web.fit"); check("file name", d.value.suggested_filename.startswith("Champlain") and d.value.suggested_filename.endswith(".fit"), d.value.suggested_filename)
        g.click('#s-wl button[data-plan="8"]'); g.click("#wk-world"); g.keyboard.press("Escape"); g.evaluate("window.__w=[]"); g.click("[data-p=start]"); until(g, "JSON.parse(App.state()).time>12", "workout"); erg = {"tacx": "a4094f0531", "ftms": "05", "wahoo": "42"}[kind]; check(kind + " ERG", any(w.startswith(erg) for k, w in g.evaluate("__w")), g.evaluate("__w")); check("step", state(g)["step"] == "Warm-up")
        # a page closed in the middle of a ride keeps it
        if kind == "tacx": g.evaluate("window.onbeforeunload=null"); g.on("dialog", lambda d: d.accept()); before = state(g); g.reload(); g.wait_for_selector("text=cut short", timeout=90000); g.wait_for_function("window.rideWorld&&rideWorld.R&&document.getElementById('msg').hidden", timeout=180000); g.evaluate("window.__hold=1"); check("opens where it stopped", 0 < before["d"] - g.evaluate("rideWorld.st.d") + 1 < 70, before); g.click("#s-bc"); check("needs the trainer", "Connect your trainer first" in g.inner_text("#s-msg")); g.click("#s-tb"); until(g, "JSON.parse(App.state()).ready", "connects again"); g.click("#s-bc"); until(g, "JSON.parse(App.state()).moving", "goes on after the crash"); s = state(g); check("same place and ride", s["d"] > before["d"] - 70 and s["time"] >= before["time"] - 7 and s["step"] == "Warm-up", (before, s)); g.click("[data-p=finish]"); g.wait_for_function("document.querySelectorAll('#s-rides li').length===2", timeout=20000); check("offer gone", not g.is_visible("#s-back")); g.wait_for_timeout(600); check("back at the start line", g.evaluate("rideWorld.st.d") == 0)
        # a workout on its own, with no world: the numbers, the recording and its summary
        if state(g)["riding"]: g.click("[data-p=finish]")
        g.wait_for_selector("#setup", state="visible"); g.click('#s-wl button[data-plan="5"]'); check("workout steps", "3 x" in g.inner_text("#workout ul")); g.evaluate("window.__w=[];window.__watts=180"); g.click("#wk-go"); until(g, "document.getElementById('l-state').textContent.includes('RECORDING')&&document.getElementById('l-time').textContent>'0:11'", kind + " without a world")
        s = state(g); check("the 3D page stays out of it", not s["riding"] and s["setup"], s); check(kind + " ERG without a world", any(w.startswith(erg) for k, w in g.evaluate("__w")), g.evaluate("__w")); check("numbers", g.inner_text("#l-step") == "Warm-up" and g.inner_text("#l-w") == "180" and (float(g.inner_text("#l-dist")) > 0 or kind == "wahoo" and g.inner_text("#l-dist") == "0.00") # a power meter sends no speed, as on the phone
              , [g.inner_text("#l-%s" % i) for i in ("step", "w", "dist", "time")])
        g.keyboard.press("Space"); g.wait_for_function("document.getElementById('l-state').textContent==='PAUSED'"); g.keyboard.press("Space"); g.click("#live [data-p=finish]"); g.click("#live [data-p=finish]"); g.wait_for_selector("#s-sum", state="visible"); check("summary", "Tempo 3 x 10 min" in g.inner_text("#s-sum") and "180" in g.inner_text("#s-sum"), g.inner_text("#s-sum"))
        g.context.close()
    # a problem report: a choice of where to write from, the report in the message, the address nowhere in the page's source
    g = page("tacx"); g.evaluate("window.__open=[];window.open=u=>{__open.push(u)};window.__links=[];HTMLAnchorElement.prototype.click=function(){__links.push(this.href)};Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.__copied=t}}})")
    g.click("#s-log"); check("says where to write", "hello" + "@gpxrideworld.com" in g.inner_text("#report"))
    for kind, start in (("gmail", "https://mail.google.com/mail/?view=cm"), ("outlook", "https://outlook.live.com/mail/0/deeplink/compose?"), ("yahoo", "https://compose.mail.yahoo.com/?")):
        g.click("#report [data-web=%s]" % kind); u = g.evaluate("__open").pop(); check(kind, u.startswith(start) and "hello%40gpxrideworld.com" in u and "Mozilla" in u, u)
    g.click("#report [data-app]"); mail = g.evaluate("__links").pop(); check("email app", mail.startswith("mailto:hello" + "@gpxrideworld.com?subject=") and "Mozilla" in mail and len(mail) <= 1900, mail)
    g.click("#report [data-copy]"); until(g, "window.__copied&&window.__copied.includes('Mozilla')", "copied"); g.click("#report [data-x]"); g.wait_for_selector("#report", state="detached")
    check("address not in the page", "hello" + "@gpxrideworld" not in open("docs/index.html", encoding="utf-8").read()); g.context.close()
    g = page("tacx"); g.click("#s-close"); g.click("[data-p=start]"); g.wait_for_selector("#join"); check("nothing connected: a box, not the home page", not g.is_visible("#setup") and g.is_disabled("#jn-go"))
    g.click("#join [data-k=t] button"); g.wait_for_function("!document.getElementById('jn-go').disabled", timeout=60000); g.click("#jn-go"); until(g, "JSON.parse(App.state()).d>5", "starts from the box"); check("a real ride", not state(g)["demo"]); g.context.close()
    g = page("tacx"); g.click("#s-close"); g.click("[data-p=start]"); g.click("#jn-try"); until(g, "JSON.parse(App.state()).d>5", "try it from the box"); check("a practice ride", state(g)["demo"]); g.context.close()
    # running: a treadmill, and a foot pod. The app only listens, never writes
    for kind in ("mill", "pod"):
        print(kind, n, flush=True)
        g = page(kind); g.click("#s-run"); check("only the free run", g.locator("#s-wl button").count() == 1 and not g.is_visible("#s-tb") and not g.is_visible("#s-w") and not g.is_visible("#s-gs"))
        g.click("#s-mb"); until(g, "JSON.parse(App.state()).ready", kind + " connects"); check("calibration only for a pod", g.is_visible("#s-faster") == (kind == "pod")); g.screenshot(path=out + "/web_run_home.png")
        g.click('#s-wl button[data-plan="0"]'); g.click("#wk-go"); until(g, "document.getElementById('l-state').textContent.includes('RECORDING')&&document.getElementById('l-time').textContent>'0:11'", kind + " running"); check("pace", g.inner_text("#l-w") == "6:00" and float(g.inner_text("#l-dist")) > .02 and not g.is_visible("#l-level") and not g.is_visible("#l-cad"), [g.inner_text("#live")]); g.screenshot(path=out + "/web_run_live.png")
        g.evaluate("window.__belt=0"); g.wait_for_function("document.getElementById('l-state').textContent.startsWith('PAUSED')", timeout=60000); g.evaluate("window.__belt=10"); g.wait_for_function("document.getElementById('l-state').textContent.includes('RECORDING')", timeout=60000)
        g.click("#live [data-p=finish]"); g.click("#live [data-p=finish]"); g.wait_for_selector("#s-sum", state="visible"); check("run summary", "Average pace" in g.inner_text("#s-sum") and "power" not in g.inner_text("#s-sum"), g.inner_text("#s-sum")); check("history pace", "/km" in g.inner_text("#s-rides"))
        d = g.locator("#s-rides button", has_text="Details").first; d.scroll_into_view_if_needed(); at = "[document.getElementById('setup').scrollTop,scrollY,document.getElementById('s-sum').hidden]"; before = g.evaluate(at); d.click()
        check("details in a window over the page", g.is_visible("#ride") and "Average pace" in g.inner_text("#ride") and g.evaluate(at) == before, [before, g.evaluate(at)]); g.screenshot(path=out + "/web_details.png")
        g.click("#ride button"); g.wait_for_selector("#ride", state="detached"); check("page where it was", g.evaluate(at) == before, [before, g.evaluate(at)])
        with g.expect_download() as d: g.click("#s-rides button")
        d.value.save_as(out + "/run.fit"); import fitdecode; m = {x.name: x for x in fitdecode.FitReader(out + "/run.fit") if isinstance(x, fitdecode.FitDataMessage)}; check("a run on Strava and Garmin", m["session"].get_value("sport") == "running" and m["session"].get_value("sub_sport") == "treadmill" and m["lap"].get_value("sport") == "running" and m["session"].get_value("avg_power") is None, m["session"].get_value("sport"))
        if kind == "mill":
            g.click("#s-worlds"); g.wait_for_selector("#worlds", state="visible"); cards = g.eval_on_selector_all("#worlds .card", "a=>a.map(c=>c.dataset.k)"); check("no velodrome on foot", "velodrome" not in cards and "athens" in cards, cards); g.click('#worlds .card[data-k="athens"]'); g.wait_for_function("rideWorld.app.key().startsWith('athens')&&document.getElementById('msg').hidden", timeout=180000); check("start says run", g.inner_text("#keys [data-p=start]") == "Start run")
            g.click("[data-p=start]"); until(g, "JSON.parse(App.state()).d>20&&JSON.parse(App.state()).run", "runs the track"); g.evaluate("()=>{for(let i=0;i<80;i++){rideWorld.app.step(.05);rideWorld.place(.05)}rideWorld.render()}"); g.screenshot(path=out + "/web_run_track.png"); check("the belt's speed on the road", abs(state(g)["v"] - 10 / 3.6) < .1 and "/km" in g.inner_text("#dash"), [state(g)["v"], g.inner_text("#dash")])
            g.evaluate("document.querySelector('#keys .go[data-p=finish]').click()"); g.wait_for_selector("#s-sum", state="visible")
        check("nothing sent to the machine", g.evaluate("__w.length") == 0, g.evaluate("__w")); g.click("#s-ride"); check("back to cycling", g.is_visible("#s-tb") and g.locator("#s-wl button").count() > 10 and not g.is_visible("#s-mb")); g.context.close()
    # two riders in two browsers
    A = page("tacx"); A.fill("#s-name", "Ann"); A.fill("#s-link", "ride.example"); A.click("#s-join"); check("bad link", "isn't a group link" in A.inner_text("#s-msg")); A.fill("#s-link", "https://ride.example.ts.net"); A.click("#s-join"); until(A, "JSON.parse(App.state()).group.startsWith('Connected')", "group")
    link = URL + "#join=" + A.evaluate("JSON.parse(localStorage['biketrainer.settings']).group"); B = page("ftms", link); check("joined by link", "You joined" in B.inner_text("#s-msg")); check("secret gone from the address", "#" not in B.url); check("other rider", B.inner_text("#s-kitn") == "Grey"); B.fill("#s-name", "Bob <b>"); B.press("#s-name", "Tab")
    for g in (A, B): g.click("#s-tb"); until(g, "JSON.parse(App.state()).ready", "connects"); g.click("#s-close"); g.eval_on_selector("#pick", "(s,k)=>{s.value=k;s.dispatchEvent(new Event('change'))}", "frank-kenny"); g.wait_for_function("document.getElementById('msg').hidden&&document.getElementById('pick').value==='frank-kenny'", timeout=120000); g.wait_for_timeout(1500); g.evaluate("rideWorld.seek(%d)" % (2760 if g is A else 2800)); g.evaluate("window.__watts=%d" % (270 if g is A else 150)); g.click("[data-p=start]")
    until(A, "JSON.parse(App.state()).pals.some(p=>p.riding&&p.d>2805)", "sees Bob"); print('two riders', flush=True)
    # Ann holds herself 4 to 8 m behind Bob, so a slow computer has time to look
    A.evaluate("()=>{window.__hold2=setInterval(()=>{const s=JSON.parse(App.state()),b=s.pals.find(p=>p.riding);if(b){const g=b.d+b.v*b.age/1000-s.d;window.__watts=g>25?400:g>8?270:g>4?150:40}},300)}")
    draw(A); draw(B); names = "()=>{const l=[],c=CanvasRenderingContext2D.prototype,f=c.fillText;c.fillText=function(t){l.push(t);return f.apply(this,arguments)};rideWorld.place(.05);rideWorld.render();c.fillText=f;return l}"; check("Ann on the profile", "Ann" in B.evaluate(names)); check("Bob on the profile", "Bob <b>" in A.evaluate(names)); check("no messages about riders", not A.is_visible("#pals")); until(A, "JSON.parse(App.state()).shelter>.1", "drafting behind Bob"); A.wait_for_timeout(300); check("drafting sign", A.is_visible("#zone.in"), A.inner_text("#zone")); check("menu closed", not A.is_visible("#traffic")); A.click("#opt"); check("traffic choice", A.is_visible("#traffic")); A.click("#draft"); check("drafting off", A.inner_text("#draft") == "Drafting: off"); until(A, "JSON.parse(App.state()).shelter<.02", "no more shelter"); A.evaluate("clearInterval(window.__hold2);window.__watts=270"); A.click("#draft"); A.keyboard.press("Escape"); check("menu closes", not A.is_visible("#menu"))
    A.evaluate("()=>{rideWorld.traffic.add(1,2800);rideWorld.traffic.add(-1,2880)}"); draw(A); A.screenshot(path=out + "/web_ride.png"); A.click("[data-p=finish]"); A.click("#s-close"); A.eval_on_selector("#pick", "(s,k)=>{s.value=k;s.dispatchEvent(new Event('change'))}", "tremblant"); A.wait_for_function("document.getElementById('msg').hidden&&rideWorld.R.name.includes('Tremblant')", timeout=120000); A.evaluate("rideWorld.seek(60)"); draw(A); draw(A); check("crowd at the start", A.evaluate("rideWorld.crowd.groups.size") > 5); check("no cars in the race", A.evaluate("document.getElementById('traffic').hidden")); check("in the lane", abs(A.evaluate("rideWorld.app.where().o") - 2) < .3); A.screenshot(path=out + "/web_trem.png"); A.context.close(); B.context.close()
    # without internet, and without a trainer
    g = page("tacx"); g.wait_for_function("navigator.serviceWorker.ready.then(()=>caches.open('world-files')).then(c=>c.match(new URL('set-champlain',location.href))).then(r=>!!r)", timeout=60000); g.wait_for_timeout(500); srv.shutdown(); srv.server_close(); g.reload(); g.wait_for_function("window.rideWorld&&document.getElementById('msg').hidden", timeout=120000); g.evaluate("window.__hold=1"); g.click("#s-demo"); g.click('#worlds [aria-current="true"]'); until(g, "JSON.parse(App.state()).d>5", "practice ride offline"); g.click("[data-p=finish]"); check("not kept", "not saved" in g.inner_text("#s-msg")); g.context.close()
    bad = [e for e in errors if "ERR_" not in e and "404" not in e] + lost; check("no page errors", not bad, bad[:5]); b.close()
gs.kill(); print("Laptop page: %d checks passed" % n)
