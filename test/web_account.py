"""One history on two laptops: each connects Strava, says yes, and sees the other's rides. The real page, ride server and
Worker (run here by wrangler), with made-up trainers and a stand-in for Strava."""
import json, os, signal, subprocess, sys, tempfile, time, urllib.parse
here = os.path.dirname(os.path.abspath(__file__)); T = tempfile.mkdtemp(); os.makedirs(T + "/c"); os.makedirs(T + "/s"); json.dump({"id": "123", "secret": "s3cret" * 5, "group": "GOODGROUP2"}, open(T + "/c/strava", "w"))
fake = subprocess.Popen([sys.executable, here + "/fake_strava.py", "18097"]); os.environ.update(CREDENTIALS_DIRECTORY=T + "/c", STATE_DIRECTORY=T + "/s", STRAVA_SITE="http://127.0.0.1:18097", CLOUD="http://127.0.0.1:18299", NO_PROXY="127.0.0.1", no_proxy="127.0.0.1")
src = open(here + "/web_page.py").read(); exec(src[:src.index("with sync_playwright")])
w = subprocess.Popen(([os.environ["WRANGLER"]] if os.environ.get("WRANGLER") else ["npx", "--yes", "wrangler@4"]) + ["dev", "--port", "18299", "--ip", "127.0.0.1", "--persist-to", T + "/w", "--var", "PI:http://127.0.0.1:18096"], cwd=here + "/../live", stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
def to_cloud(r):
    try: r.fulfill(response=r.fetch(url=r.request.url.replace("https://cloud.example.net", "http://127.0.0.1:18299")))
    except Exception:
        try: r.abort()
        except Exception: pass
try:
    import urllib.request
    local = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    for _ in range(240):
        try: local.open("http://127.0.0.1:18299/", timeout=3); break
        except OSError: time.sleep(.5)
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        errs = []
        def laptop():
            c = b.new_context(viewport={"width": 1280, "height": 900}); c.add_init_script(BLE % '"tacx"')
            c.add_init_script("window.__hold=1; window.__strava='https://ride.example.ts.net/strava'; window.__cloud='https://cloud.example.net/account'; try{if(!localStorage['biketrainer.settings'])localStorage['biketrainer.settings']='{\"mine\":true}'}catch(e){}")
            c.route("https://ride.example.ts.net/**", to_pi); c.route("https://cloud.example.net/**", to_cloud)
            def consent(r):
                q = dict(urllib.parse.parse_qsl(urllib.parse.urlparse(r.request.url).query)); r.fulfill(status=302, headers={"Location": q["redirect_uri"] + "?" + urllib.parse.urlencode({"state": q["state"], "code": "good", "scope": "read,activity:write"})})
            c.route("https://www.strava.com/oauth/authorize**", consent); g = c.new_page(); g.on("pageerror", lambda e: errs.append(str(e)))
            g.goto(URL); g.wait_for_function("(document.getElementById('s-sv')||{}).textContent==='Not connected'", timeout=120000)
            return g
        def connect(g):
            g.evaluate("setTimeout(()=>document.getElementById('s-sc').click(),50)"); g.wait_for_selector("#recq"); check("says where it is kept", "Cloudflare" in g.inner_text("#recq")); g.click("#rq-yes")
            g.wait_for_function("(document.getElementById('s-msg')||{}).textContent==='Strava is connected as Ann.'", timeout=120000)
        def ride(g, secs):
            g.wait_for_function("window.rideWorld&&rideWorld.scene&&document.getElementById('msg').hidden", timeout=180000); g.click("#s-tb"); until(g, "JSON.parse(App.state()).ready", "trainer"); g.click("#s-close"); g.click("[data-p=start]"); until(g, "JSON.parse(App.state()).time>=%d" % secs, "rides", 200); g.click("[data-p=finish]"); g.wait_for_selector("#s-rides li span")
        lines = lambda g: g.eval_on_selector_all("#s-rides li span", "e=>e.map(x=>x.textContent)")
        def see(g, what, want):
            for _ in range(150):
                l = lines(g)
                if want(l): check(what, True); return l
                g.wait_for_timeout(200)
            check(what, False, l)
        a = laptop(); connect(a); ride(a, 15)
        two = laptop(); connect(two)
        see(two, "the second laptop shows the first one's ride", lambda l: len(l) == 1 and "from another device" in l[0])
        ride(two, 30); see(two, "its own and the other", lambda l: len(l) == 2 and sum("from another device" in x for x in l) == 1)
        a.reload(); a.wait_for_selector("#s-rides li span", timeout=120000)
        see(a, "and the first sees both", lambda l: len(l) == 2 and sum("from another device" in x for x in l) == 1)
        badges = lambda g: sorted((r["m"], r["secs"]) for r in json.loads(g.evaluate("App.rides()")))
        check("badges count the same rides", badges(a) == badges(two) and len(badges(a)) == 2, (badges(a), badges(two)))
        a.screenshot(path=out + "/web_account.png", full_page=True)
        row = a.locator("#s-rides li", has_text="from another device"); row.locator("button").click(); row.locator("button").click(); see(a, "deleted here", lambda l: len(l) == 1)
        two.reload(); two.wait_for_selector("#s-rides li span", timeout=120000); see(two, "and gone from the laptop that recorded it", lambda l: len(l) == 1)
        a.click("#s-set"); a.click("#s-rc")
        for _ in range(100):
            if json.load(open(T + "/s/cloud.json"))["has"] == [] and json.load(open(T + "/s/cloud.json"))["gone"] == []: break
            a.wait_for_timeout(200)
        check("switched off: erased", json.load(open(T + "/s/cloud.json")) == {"has": [], "gone": []})
        two.reload(); two.wait_for_selector("#s-set", timeout=120000); two.click("#s-set"); two.wait_for_selector("#s-ask", state="visible", timeout=120000); check("the other one asks again, and puts nothing back", json.load(open(T + "/s/cloud.json"))["has"] == [])
        check("no page errors", not errs, errs)
    print("two laptops: %d checks passed" % n)
finally:
    fake.kill(); os.killpg(w.pid, signal.SIGTERM); w.wait()
