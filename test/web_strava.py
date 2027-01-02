"""The laptop version and Strava: connect, automatic upload, by hand, disconnect. Uses made-up trainers and a stand-in for Strava."""
import json, os, subprocess, sys, tempfile, time, urllib.parse
here = os.path.dirname(os.path.abspath(__file__)); T = tempfile.mkdtemp(); os.makedirs(T + "/c"); os.makedirs(T + "/s"); json.dump({"id": "123", "secret": "s3cret" * 5, "group": "GOODGROUP2"}, open(T + "/c/strava", "w"))
fake = subprocess.Popen([sys.executable, here + "/fake_strava.py", "18097"]); os.environ.update(CREDENTIALS_DIRECTORY=T + "/c", STATE_DIRECTORY=T + "/s", STRAVA_SITE="http://127.0.0.1:18097", NO_PROXY="127.0.0.1", no_proxy="127.0.0.1")
src = open(here + "/web_page.py").read(); exec(src[:src.index("with sync_playwright")]); asked = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]); c = b.new_context(viewport={"width": 1280, "height": 900}); c.add_init_script(BLE % '"tacx"'); c.add_init_script("window.__hold=1; window.__strava='https://ride.example.ts.net/strava'")
        c.route("https://ride.example.ts.net/**", to_pi)
        def consent(r):
            q = dict(urllib.parse.parse_qsl(urllib.parse.urlparse(r.request.url).query)); asked.append(q); r.fulfill(status=302, headers={"Location": q["redirect_uri"] + "?" + urllib.parse.urlencode({"state": q["state"], "code": "good", "scope": "read,activity:write"})})
        c.route("https://www.strava.com/oauth/authorize**", consent); c.add_init_script("try{if(!localStorage['biketrainer.settings'])localStorage['biketrainer.settings']='{\"mine\":true}'}catch(e){}"); g = c.new_page(); errs = []; g.on("pageerror", lambda e: errs.append(str(e)))
        g.goto(URL); g.wait_for_selector("#s-sv"); g.wait_for_function("document.getElementById('s-sv').textContent==='Not connected'"); check("no group needed", g.is_visible("#s-sc"))
        check("Strava's own button, 48 px high", g.evaluate("(()=>{const i=document.querySelector('#s-sc img');return i.complete&&i.naturalWidth===237&&i.getBoundingClientRect().height===48&&i.alt==='Connect with Strava'})()")); g.locator("#s-sc").locator("xpath=ancestor::section[1]").screenshot(path=out + "/web_strava_button.png")
        check("no record switch or question before connecting", not g.is_visible("#s-rc") and not g.is_visible("#s-ask"))
        g.evaluate("setTimeout(()=>document.getElementById('s-sc').click(),50)"); g.wait_for_selector("#recq"); check("the record is explained before connecting", "Never heart rate" in g.inner_text("#recq") and not asked); g.click("#rq-yes"); g.wait_for_function("(document.getElementById('s-msg')||{}).textContent==='Strava is connected as Ann.'", timeout=60000)
        check("right request", asked[0]["client_id"] == "123" and asked[0]["redirect_uri"] == URL and asked[0]["scope"] == "read,activity:write", asked); check("code gone from the address", "?" not in g.url); check("shown", g.inner_text("#s-sv") == "Connected", g.inner_text("#s-sv")); g.screenshot(path=out + "/web_strava.png", full_page=True)
        g.goto(URL + "?state=forged&code=good&scope=activity:write"); g.wait_for_selector("#s-sv"); g.wait_for_timeout(1500); check("ignores a forged return", not g.is_visible("#s-msg") and "?" not in g.url)
        g.wait_for_function("window.rideWorld&&rideWorld.scene&&document.getElementById('msg').hidden", timeout=180000); g.evaluate("window.__hold=1"); g.wait_for_function("document.getElementById('s-sv').textContent==='Connected'"); g.click("#s-tb"); until(g, "JSON.parse(App.state()).ready", "trainer"); g.click("#s-close"); g.click("[data-p=start]"); until(g, "JSON.parse(App.state()).time>=122", "two minutes", 260); g.click("[data-p=finish]")
        g.wait_for_function("document.getElementById('s-msg').textContent.includes('On Strava')", timeout=180000); check("link", g.get_attribute("#s-rides a", "href") == "https://www.strava.com/activities/16000000001"); check("link wording", g.inner_text("#s-rides a") == "View on Strava" and g.evaluate("getComputedStyle(document.querySelector('#s-rides a')).color") == "rgb(252, 82, 0)"); import urllib.request; sent = json.load(urllib.request.build_opener(urllib.request.ProxyHandler({})).open("http://127.0.0.1:18097/seen"))["uploads"][0]; check("title", 'name="name"\r\n\r\nGPX Ride World - ' in sent, sent[:600]); check("no second send", not g.is_visible("text=Send to Strava"))
        g.click("#s-close"); g.click("[data-p=start]"); until(g, "JSON.parse(App.state()).time>=12", "short ride"); g.click("[data-p=finish]"); g.wait_for_selector("text=Send to Strava"); g.wait_for_timeout(1500); check("short one stays", g.locator("#s-rides a").count() == 1); g.click("text=Send to Strava"); g.wait_for_function("document.querySelectorAll('#s-rides a').length===2", timeout=60000)
        def record(want):
            for _ in range(100):
                l = json.load(open(T + "/s/history.json")).get("42", []) if os.path.exists(T + "/s/history.json") else []
                if len(l) == want: return l
                g.wait_for_timeout(200)
            check("record holds %d" % want, False, l)
        l = record(2); check("both rides in the record, with the world and no more", all(r[1] == "champlain" and len(r) == 7 for r in l), l)
        g.click("#s-set"); g.click("#s-rc"); record(0); check("switched off: deleted", not g.is_checked("#s-rc"))
        g.evaluate("const s=JSON.parse(localStorage.getItem('biketrainer.settings'));delete s.history;localStorage.setItem('biketrainer.settings',JSON.stringify(s))"); g.reload(); g.wait_for_selector("#s-set", timeout=120000); g.click("#s-set"); g.wait_for_selector("#s-ask", state="visible", timeout=120000); g.wait_for_timeout(1000); check("someone already connected is asked first", not record(0)); g.locator("#s-ask").screenshot(path=out + "/web_record_ask.png")
        g.click("#s-an"); g.wait_for_timeout(1000); check("no thanks: nothing sent", not g.is_visible("#s-ask") and not record(0))
        g.evaluate("const s=JSON.parse(localStorage.getItem('biketrainer.settings'));delete s.history;localStorage.setItem('biketrainer.settings',JSON.stringify(s))"); g.reload(); g.wait_for_selector("#s-set", timeout=120000); g.click("#s-set"); g.wait_for_selector("#s-ask", state="visible", timeout=120000); g.click("#s-ay"); record(2); check("yes: earlier rides are added", g.is_checked("#s-rc")); g.click("#s-back2")
        g.click("#s-sc"); g.wait_for_function("document.getElementById('s-sv').textContent==='Not connected'"); record(2); check("disconnecting keeps the record, and says so", "is kept" in g.inner_text("#s-msg")); check("no errors", not errs, errs); b.close()
    print("Laptop and Strava: %d checks passed" % n)
finally: gs.kill(); fake.kill()
