"""The laptop version and Strava: connect, automatic upload, by hand, disconnect. Uses made-up trainers and a stand-in for Strava."""
import json, os, subprocess, sys, tempfile, time, urllib.parse
here = os.path.dirname(os.path.abspath(__file__)); T = tempfile.mkdtemp(); os.makedirs(T + "/c"); os.makedirs(T + "/s"); json.dump({"id": "123", "secret": "s3cret" * 5, "group": "GOODGROUP2"}, open(T + "/c/strava", "w"))
fake = subprocess.Popen([sys.executable, here + "/fake_strava.py", "18097"]); os.environ.update(CREDENTIALS_DIRECTORY=T + "/c", STATE_DIRECTORY=T + "/s", STRAVA_SITE="http://127.0.0.1:18097", NO_PROXY="127.0.0.1", no_proxy="127.0.0.1")
src = open(here + "/web_page.py").read(); exec(src[:src.index("with sync_playwright")]); asked = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]); c = b.new_context(viewport={"width": 1280, "height": 900}); c.add_init_script(BLE % '"tacx"'); c.add_init_script("window.__hold=1")
        c.route("https://ride.example.ts.net/**", to_pi)
        def consent(r):
            q = dict(urllib.parse.parse_qsl(urllib.parse.urlparse(r.request.url).query)); asked.append(q); r.fulfill(status=302, headers={"Location": q["redirect_uri"] + "?" + urllib.parse.urlencode({"state": q["state"], "code": "good", "scope": "read,activity:write"})})
        c.route("https://www.strava.com/oauth/authorize**", consent); g = c.new_page(); errs = []; g.on("pageerror", lambda e: errs.append(str(e)))
        g.goto(URL); g.wait_for_selector("#s-sv"); check("group first", "group first" in g.inner_text("#s-sv")); check("no button yet", not g.is_visible("#s-sc")); g.fill("#s-link", "https://ride.example.ts.net/r/GOODGROUP2"); g.click("#s-join")
        g.wait_for_function("document.getElementById('s-sv').textContent==='Not connected'"); g.evaluate("setTimeout(()=>document.getElementById('s-sc').click(),50)"); g.wait_for_function("(document.getElementById('s-msg')||{}).textContent==='Strava is connected as Ann.'", timeout=60000)
        check("right request", asked[0]["client_id"] == "123" and asked[0]["redirect_uri"] == URL and asked[0]["scope"] == "read,activity:write", asked); check("code gone from the address", "?" not in g.url); check("shown", g.inner_text("#s-sv") == "Connected as Ann"); g.screenshot(path=out + "/web_strava.png", full_page=True)
        g.goto(URL + "?state=forged&code=good&scope=activity:write"); g.wait_for_selector("#s-sv"); g.wait_for_timeout(1500); check("ignores a forged return", not g.is_visible("#s-msg") and "?" not in g.url)
        g.wait_for_function("window.rideWorld&&rideWorld.scene&&document.getElementById('msg').hidden", timeout=180000); g.evaluate("window.__hold=1"); g.wait_for_function("document.getElementById('s-sv').textContent==='Connected as Ann'"); g.click("#s-tb"); until(g, "JSON.parse(App.state()).ready", "trainer"); g.click("#s-close"); g.click("[data-p=start]"); until(g, "JSON.parse(App.state()).time>=122", "two minutes", 260); g.click("[data-p=finish]")
        g.wait_for_function("document.getElementById('s-msg').textContent.includes('On Strava')", timeout=180000); check("link", g.get_attribute("#s-rides a", "href") == "https://www.strava.com/activities/16000000001"); import urllib.request; sent = json.load(urllib.request.build_opener(urllib.request.ProxyHandler({})).open("http://127.0.0.1:18097/seen"))["uploads"][0]; check("title", 'name="name"\r\n\r\nGPX Ride World - ' in sent, sent[:600]); check("no second send", not g.is_visible("text=Send to Strava"))
        g.click("#s-close"); g.click("[data-p=start]"); until(g, "JSON.parse(App.state()).time>=12", "short ride"); g.click("[data-p=finish]"); g.wait_for_selector("text=Send to Strava"); g.wait_for_timeout(1500); check("short one stays", g.locator("#s-rides a").count() == 1); g.click("text=Send to Strava"); g.wait_for_function("document.querySelectorAll('#s-rides a').length===2", timeout=60000)
        g.click("#s-sc"); g.wait_for_function("document.getElementById('s-sv').textContent==='Not connected'"); check("no errors", not errs, errs); b.close()
    print("Laptop and Strava: %d checks passed" % n)
finally: gs.kill(); fake.kill()
