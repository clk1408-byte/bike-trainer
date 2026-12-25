"""The sound of the place on Death Road: made without files, never too loud, different at the top, in the gravel, at the falls and low down, silent when switched off or hidden. Plays into a file, not a speaker. Needs playwright and numpy.
test/web_sound.py [out folder]   also writes a wav per place there."""
import base64, functools, http.server, os, sys, threading, wave
import numpy as np
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1] if len(sys.argv) > 1 else "/tmp"; n = 0
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=here + "/../docs")); threading.Thread(target=srv.serve_forever, daemon=True).start()
def check(what, ok, more=""):
    global n; n += 1
    assert ok, "%s %s" % (what, more)
PLAY = """async([y,v,d,ev])=>{const S=rideWorld.sound,c=new OfflineAudioContext(2,24000*8,24000),N=S.make(c),m=S.mixAt(y,v,d);N.out.gain.value=.8;N.wind.gain.value=m.wind*1.25;N.gust.frequency.value=m.gust;N.tyre.gain.value=m.tyre;N.hum.gain.value=m.hum;N.water.gain.value=m.water;N.bugs.gain.value=m.bugs;
if(ev){if(m.birds>.2){N.sing(1);N.sing(4)}if(m.drips>.2){N.drop(.5);N.drop(3);N.drop(6)}if(ev>1)N.honk(5,.12)}const b=await c.startRendering(),o=new Int16Array(b.length*2);for(let k=0;k<2;k++){const x=b.getChannelData(k);for(let i=0;i<x.length;i++)o[i*2+k]=Math.max(-1,Math.min(1,x[i]))*32767}const u=new Uint8Array(o.buffer);let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return[btoa(s),m]}"""
db = lambda x: 20 * np.log10(max(float(np.sqrt((x ** 2).mean())), 1e-6))
def band(x, a, b):
    F = np.abs(np.fft.rfft(x)) ** 2; f = np.fft.rfftfreq(len(x), 1 / 24000); return 10 * np.log10(F[(f >= a) & (f < b)].sum() / len(x) ** 2 + 1e-12)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--mute-audio"])
    g = b.new_page(viewport={"width": 900, "height": 412}); bad = []; g.on("pageerror", lambda e: bad.append(str(e)))
    g.add_init_script("window.__hold=1;localStorage['gpxride.placesound']??='true';localStorage['biketrainer.settings']=JSON.stringify({key:'bolivia'});localStorage['gpxride.state']=JSON.stringify({pick:'bolivia'})"); g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld&&rideWorld.R", timeout=180000)
    X = {}
    for name, y, v, d, ev in (("top", 4600, 10, 500, 0), ("top-still", 4600, 0, 500, 0), ("gravel", 2900, 8, 35000, 1), ("falls", 2300, 6, 42063, 1), ("low", 1300, 8, 58000, 1), ("horn", 2500, 7, 40000, 2)):
        s, m = g.evaluate(PLAY, [y, v, d, ev]); x = np.frombuffer(base64.b64decode(s), np.int16).reshape(-1, 2); w = wave.open("%s/sound-%s.wav" % (out, name), "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(24000); w.writeframes(x.tobytes()); w.close()
        x = x.astype(float) / 32768; X[name] = x; print("  %-10s %6.1f dB, peak %.2f" % (name, db(x), abs(x).max()), {k: round(v, 3) for k, v in m.items() if not isinstance(v, bool)}); check(name + ": never too loud", abs(x).max() < .9 and -62 < db(x) < -30, (db(x), abs(x).max()))
        j = np.abs(np.diff(x.mean(1))); check(name + ": no clicks", j.max() < .5, j.max())
    back = lambda k: db(X[k][-int(24000 * .8):])   # without a bird or a horn
    for k in ("top", "gravel", "low"): check(k + ": the background stays quiet", back(k) < -42, back(k))
    check("the horn stands out", db(X["horn"][int(24000 * 5.2):int(24000 * 6)]) > back("horn") + 10, (db(X["horn"][int(24000 * 5.2):int(24000 * 6)]), back("horn")))
    lo = lambda k: band(X[k].mean(1), 150, 900); hi = lambda k: band(X[k][-int(24000 * .8):].mean(1), 3800, 5600)   # without a bird
    check("wind at the top", lo("top-still") > band(X["low"].mean(1), 150, 900) - 6); check("water is louder than gravel alone", db(X["falls"]) > db(X["gravel"])); check("insects low down", hi("low") > hi("gravel"), (hi("low"), hi("gravel"))); check("fading water", g.evaluate("(()=>{const m=d=>rideWorld.sound.mixAt(2300,6,d).water;return m(42063)>m(42300)&&m(42300)>m(43500)&&m(43500)<.005})()"))
    # in the page: only after a touch, off with the switch, and nothing on another ride
    now = lambda: g.evaluate("rideWorld.sound.now()"); check("no sound before a touch", not now()["on"]); g.evaluate("document.querySelector('#s-close')?.click()"); g.mouse.click(450, 200); g.evaluate("()=>{for(let i=0;i<20;i++)rideWorld.place(.1)}"); check("sound after a touch", now()["on"] and now()["mix"]["wind"] > .02, now())
    g.evaluate("document.getElementById('placesound').click()"); check("switched off", not now()["on"]); g.evaluate("document.getElementById('placesound').click()"); check("and on again", now()["on"]); check("no errors", not bad, bad); b.close()
print("Sound of the place: %d checks passed" % n)
