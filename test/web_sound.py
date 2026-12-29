"""The sound of the place, Death Road first and then the other rides: never too loud, no hiss, stones under the tyres only off the pavement, water only near the falls, silent when switched off or hidden. Plays into a file, not a speaker. Needs playwright and numpy.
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
PLAY = """async([y,d,ev,v])=>{await rideWorld.samples.ready;const S=rideWorld.sound,c=new OfflineAudioContext(2,24000*8,24000),N=S.make(c),m=S.mixAt(y,d,v||0);N.out.gain.value=.8;N.water.gain.value=m.water;N.tyre.gain.value=m.tyre;
if(ev){if(m.birds>.2){N.sing(.5);N.sing(1.5)}if(m.drips>.2){N.drop(.5);N.drop(3);N.drop(5)}if(ev>1)N.honk(4,.12)}const b=await c.startRendering(),o=new Int16Array(b.length*2);for(let k=0;k<2;k++){const x=b.getChannelData(k);for(let i=0;i<x.length;i++)o[i*2+k]=Math.max(-1,Math.min(1,x[i]))*32767}const u=new Uint8Array(o.buffer);let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return[btoa(s),m]}"""
db = lambda x: 20 * np.log10(max(float(np.sqrt((x ** 2).mean())), 1e-6))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--mute-audio"])
    g = b.new_page(viewport={"width": 900, "height": 412}); bad = []; g.on("pageerror", lambda e: bad.append(str(e)))
    g.add_init_script("window.__hold=1;localStorage['biketrainer.settings']=JSON.stringify({key:'bolivia'});localStorage['gpxride.state']=JSON.stringify({pick:'bolivia'})"); g.goto("http://127.0.0.1:%d/" % srv.server_port); g.wait_for_function("window.rideWorld&&rideWorld.R", timeout=180000)
    check("every recording unpacks", g.evaluate("async()=>{await rideWorld.samples.ready;return Object.keys(rideWorld.samples.rms).every(k=>rideWorld.samples.buf[k]&&rideWorld.samples.buf[k].duration>1)}"))
    X = {}
    for name, y, d, ev in (("top", 4600, 500, 1), ("gravel", 2900, 35000, 1), ("falls", 2300, 42063, 1), ("low", 1300, 58000, 1), ("horn", 2500, 40000, 2)):
        s, m = g.evaluate(PLAY, [y, d, ev]); x = np.frombuffer(base64.b64decode(s), np.int16).reshape(-1, 2); w = wave.open("%s/sound-%s.wav" % (out, name), "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(24000); w.writeframes(x.tobytes()); w.close()
        x = x.astype(float) / 32768; X[name] = x; print("  %-10s %6.1f dB, peak %.2f" % (name, db(x), abs(x).max()), {k: round(v, 3) for k, v in m.items() if not isinstance(v, bool)}); check(name + ": never too loud", abs(x).max() < .9 and db(x) < -30, (db(x), abs(x).max()))
        j = np.abs(np.diff(x.mean(1))); check(name + ": no clicks", j.max() < .5, j.max())
    back = lambda k: db(X[k][-int(24000 * .8):])   # without a bird or a horn
    for k in ("top", "gravel", "low", "horn"): check(k + ": nothing sounds all the time", back(k) < -90, back(k))
    check("birds", db(X["gravel"][24000:48000]) > -60, db(X["gravel"][24000:48000])); check("the water is there, softly", -60 < back("falls") < -44, back("falls")); check("the horn stands out", db(X["horn"][int(24000 * 4.2):int(24000 * 5)]) > back("falls") + 10)
    # stones under the tyres: only on gravel, only when riding, very soft, and single stones instead of a hiss (a hiss has a kurtosis of 3)
    raw, m = g.evaluate(PLAY, [2900, 35000, 0, 8]); x = np.frombuffer(base64.b64decode(raw), np.int16).reshape(-1, 2).astype(float) / 32768; k = float((x[:, 0] ** 4).mean() / (x[:, 0] ** 2).mean() ** 2); print("  tyre       %6.1f dB, peak %.3f, kurtosis %.0f" % (db(x), abs(x).max(), k))
    check("gravel: very soft", -64 < db(x) < -50, db(x)); check("gravel: crunching, not hiss (a hiss is 3; this is a recording)", k > 6, k); check("only on gravel, only when riding", g.evaluate("[[500,8],[22000,8],[35000,0]].every(([d,v])=>rideWorld.sound.mixAt(2900,d,v).tyre===0)"))
    # who passes: nothing from far away, a truck well above the stones, a bike softly; and the yell dies away
    VOICE = """async([k,a])=>{const S=rideWorld.sound,c=new OfflineAudioContext(2,24000*5,24000),N=S.make(c);N.out.gain.value=.8;if(k==='yell')N.yell(.2);else{const q=S.pass([{a:{},car:k!=='bike',big:k==='truck',bike:k==='bike',e:a,o:2,v:7}]);N.engine.gain.value=q.engine;N.motor.playbackRate.value=q.turn;N.free.gain.value=q.free}
    const b=await c.startRendering(),x=b.getChannelData(0),o=[];for(let i=0;i<10;i++){let e=0,m=0;for(let j=i*12000;j<(i+1)*12000;j++){e+=x[j]*x[j];m=Math.max(m,Math.abs(x[j]))}o.push([10*Math.log10(e/12000+1e-12),m])}return o}"""
    lv = {k: g.evaluate(VOICE, [k[0], k[1]]) for k in (("truck", 2), ("truck", 40), ("truck", 95), ("car", 2), ("bike", 1), ("bike", 20), ("yell", 0))}; mid = lambda *k: lv[k][4][0]; print("  passing   ", {"%s %d m" % k: round(v[4][0]) for k, v in lv.items() if k[0] != "yell"}, "yell", [round(x[0]) for x in lv["yell", 0]])
    check("a truck is heard coming", mid("truck", 95) < -100 and mid("truck", 2) > mid("truck", 40) + 8 and -36 < mid("truck", 2) < -16, lv); check("a car too, softer", -44 < mid("car", 2) < mid("truck", 2)); check("a bike ticks softly", -62 < mid("bike", 1) < -40 and mid("bike", 20) < -100); y = [x[0] for x in lv["yell", 0]]; check("the yell dies away", max(y[:2]) > -34 and y[4] < max(y) - 9 and y[7] < max(y) - 24 and y[9] < -60, y); check("nothing distorts", max(m for v in lv.values() for _, m in v) < .9)
    check("water only near the falls", g.evaluate("(()=>{const m=d=>rideWorld.sound.mixAt(2300,d).water; return[m(42063)>.008&&m(42063)>m(42093)&&m(42300)===0]})()")[0]); print("  water can be heard on %.0f%% of the road" % (100 * g.evaluate("(()=>{const R=rideWorld.R;let n=0,k=0;for(let d=0;d<R.len;d+=10){n++;if(rideWorld.sound.mixAt(2300,d).water>0)k++}return k/n})()")))
    # in the page: only after a touch, off with the switch, and nothing on another ride
    now = lambda: g.evaluate("rideWorld.sound.now()"); check("no sound before a touch", not now()["on"]); g.evaluate("document.querySelector('#s-close')?.click()"); g.mouse.click(450, 200); g.evaluate("()=>{for(let i=0;i<20;i++)rideWorld.place(.1)}"); check("sound after a touch", now()["on"] and now()["mix"]["birds"] >= 0, now())
    g.evaluate("document.getElementById('placesound').click()"); check("switched off", not now()["on"]); g.evaluate("document.getElementById('placesound').click()"); check("and on again", now()["on"]); shown = lambda: g.evaluate("()=>{for(let i=0;i<4;i++)rideWorld.place(.1);return document.getElementById('placesound').style.display!=='none'}"); check("the switch is in Options", shown())
    T = g.evaluate("""()=>{const S=rideWorld.sound,run=(k,v,closing)=>{const got=[],N={pass:(n,t,k,p,skip)=>got.push([n,skip]),calls:{},bell(){}},a={};let heard=0;for(let i=0;i<90;i++){const x={a,k,car:true,big:true,e:closing?100-closing*.2*i:10,o:3,v};S.greet([x],.2,i*.2,true,N);if(i)heard=Math.max(heard,S.pass([x]).engine)}return[got,heard]};return[run('truck',20,20),run('truck',8,8),run('car',7,0),run('boat',6,6),run('boat',2,6)]}""")
    check("a fast truck and a slow one each have their recording, once", [x[0] for x in T[0][0]] == ["truck"] and [x[0] for x in T[1][0]] == ["truckSlow"] and T[0][1] == 0 and T[1][1] == 0, T)
    check("a fast boat and a slow one have their own", [x[0] for x in T[3][0]] == ["boat1"] and [x[0] for x in T[4][0]] == ["boat2"], T)
    check("a car that keeps level with you has its engine", T[2][0] == [] and T[2][1] > 0, T)
    fw = g.evaluate("[9,5].map(v=>rideWorld.sound.pass([{a:{},bike:true,e:1,o:1,v}]).which)"); check("fast bikes and slow ones have their own freewheel", fw[0] in (0, 1) and fw[1] == 2, fw)
# the other rides: who passes there is heard, and in between it is quiet. ride() rides on for some seconds and gives the levels five times a second, and what sounded once
    RIDE = """([sec,v])=>{const W=rideWorld,ev=[],rec=n=>()=>ev.push(n),N={clang:rec('clang'),bell:rec('bell'),whistle:rec('whistle'),calls:Object.fromEntries('duck hen coot goose stork gull raven goats sheep dog'.split(' ').map(k=>[k,rec(k)]))},o=[];W.st.on=false;W.st.v=v;N.wheel=()=>{};N.pass=n=>ev.push('pass '+n);for(let i=0;i<sec*20;i++){W.st.d+=v*.05;W.st.v=v;W.place(.05);if(i%4===0){const l=W.hear.around(),q=W.sound.pass(l);W.sound.greet(l,.2,0,true,N);o.push([q.engine,q.free,q.run,q.train,l.filter(x=>x.car).length])}}return[o,ev]}"""
    g.evaluate("document.getElementById('placesound').click()")   # the page itself keeps quiet, so that nothing sounds before it is counted here
    def go(key, at, sec, prep="0"):
        g.eval_on_selector("#pick", "(s,k)=>{s.value=k;s.dispatchEvent(new Event('change'))}", key); g.wait_for_function("k=>rideWorld.R&&document.getElementById('msg').hidden&&document.getElementById('pick').value===k", arg=key, timeout=120000); check(key + ": the switch is there", shown())
        g.evaluate("([d,p])=>{rideWorld.st.on=false;rideWorld.seek(d);rideWorld.place(.05);(0,eval)(p)}", [at, prep]); o, ev = g.evaluate(RIDE, [sec, 7]); o = np.array(o); print("  %-12s engine up to %.3f and heard %.0f%% of the time, freewheel %.0f%%, runner %.0f%%, train %.0f%%" % ((key, o[:, 0].max()) + tuple(100 * (o[:, k] > .003).mean() for k in range(4))), ev); return o, ev
    o, ev = go("frank-kenny", 3000, 45, "rideWorld.traffic.clear();rideWorld.traffic.add(-1,rideWorld.st.d+500)"); check("a car on the farm road is heard coming by", "pass car" in ev and (o[:, 0] < .003).mean() > .3, (ev, o[:, 0]))
    o, ev = go("parkway", 3000, 150); check("no engine on the car-free parkway", o[:, 0].max() == 0 and o[:, 4].max() == 0); heard = ((o[:, 1] > .003) | (o[:, 2] > .003)).mean(); check("its people are heard, and not all the time", 0 < heard < .5, heard)   # bikes or runners: the crowd is drawn by chance
    o, ev = go("moraine", 20000, 30, "rideWorld.rockies.start(1)"); check("the train is heard on its rails, and its horn once", .01 < o[:, 3].max() <= .11 and ev.count("whistle") == 1, (o[:, 3].max(), ev))
    o, ev = go("amsterdam", 1500, 40); check("bikes are heard, and not all the time", 0 < (o[:, 1] > .003).mean() < .5, (o[:, 1] > .003).mean()); o, ev = go("champlain", 5000, 10); check("nothing drives at Champlain: no engine", o[:, 0].max() == 0)
    # each voice by itself: soft enough, and over within a few seconds
    V = g.evaluate("""async()=>{await rideWorld.samples.ready;const S=rideWorld.sound,r={},one=async(n,f)=>{const c=new OfflineAudioContext(2,24000*11,24000),N=S.make(c);N.out.gain.value=.8;f(N);const b=await c.startRendering(),x=b.getChannelData(0),y=b.getChannelData(1);let m=0,e=0,z=0;for(let i=0;i<x.length;i++){const a=Math.max(Math.abs(x[i]),Math.abs(y[i]));m=Math.max(m,a);if(i>24000*9.5)z=Math.max(z,a)}r[n]=[m,z]};
      for(const k of['bell','clang','whistle'])await one(k,N=>N[k](.1,k==='whistle'?.035:.05,0));const c0=S.make(new OfflineAudioContext(2,24000,24000));for(const k in c0.calls)await one(k,N=>N.calls[k](.1,.055,0));for(const w of['north','dutch','med'])await one('bird '+w,N=>N.sing(.1,w));
      for(const k of['car','van','bus','moto','tractor','truck','truckSlow','boat1','boat2'])await one(k,N=>N.pass(k,.1,1,0,0));await one('horn',N=>N.honk(.1,.12));await one('drop',N=>N.drop(.1));await one('steam',N=>N.play('steam',.1,.044,0));await one('freewheel',N=>{N.free.gain.setValueAtTime(.035,0);N.free.gain.setValueAtTime(0,5)});
      for(const[k,a]of[['run',.05],['train',.11]])await one(k,N=>{N[k].gain.setValueAtTime(a,0);N[k].gain.setValueAtTime(0,5)});return r}"""); print("  voices      ", {k: round(v[0], 3) for k, v in V.items()})
    check("every voice is heard, softly, and stops", all(.008 < m < .4 and z < .001 for m, z in V.values()), V); check("no errors", not bad, bad); b.close()
print("Sound of the place: %d checks passed" % n)
