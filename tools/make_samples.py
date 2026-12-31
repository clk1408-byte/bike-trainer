#!/usr/bin/env python3
"""Makes tools/world_samples.js and the table in credits/sounds.md: the real recordings in the app, cut short, mono, as small mp3s written into the page.
Usage: tools/make_samples.py <folder>     the folder holds the Freesound preview files named <sound number>.mp3; what is missing is fetched.
Needs ffmpeg and numpy."""
import base64, os, re, subprocess, sys, time, urllib.request
import numpy as np
R = 32000
D = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
# name: (sound number, preview path, recordist, licence, what for, how to cut, ...)
#   'loop', from second (None: the loudest part), seconds          goes round and round
#   'shot', from second (None: the loudest part), seconds          once
#   'pass', seconds                                                something going by, its loudest moment kept and noted
#   'by', from second, seconds, fade in, fade out                  the same, from a stretch picked by ear
#   'calls', low Hz, high Hz, longest call, how many               single calls cut out, what is behind them taken off
#   'clicks', low Hz, high Hz                                      a stork's bill: each click kept and nothing between
S = {
 'wheel1': (74792, '74/74792_7037', 'tim.kahn', 'CC BY 4.0', 'Freewheel, fast', 'loop', 9.5, 2.0),
 'wheel2': (324270, '324/324270_3722909', 'savvah', 'CC BY 4.0', 'Freewheel, fast', 'loop', 12.5, 2.0),
 'wheelSlow': (433861, '433/433861_7872308', 'jodybruchon', 'CC0', 'Freewheel, slow', 'loop', 3.0, 2.0),
 'bell': (688055, '688/688055_8202516', 'trpete', 'CC0', 'Bicycle bell', 'shot', 12.3, 2.5),
 'truck': (153407, '153/153407_1661766', 'felix.blume', 'CC0', 'Fast truck', 'pass', 7.0),
 'truckSlow': (577319, '577/577319_97550', 'TRP', 'CC0', 'Slow truck', 'pass', 7.0),
 'car': (425868, '425/425868_4421503', 'Soundholder', 'CC BY 3.0', 'Car', 'pass', 6.0),
 'van': (233469, '233/233469_4166234', 'Donmann', 'CC0', 'Van', 'pass', 6.0),
 'bus': (425850, '425/425850_4421503', 'Soundholder', 'CC BY 3.0', 'Bus', 'pass', 7.0),
 'moto': (405020, '405/405020_612689', 'kyles', 'CC0', 'Motorcycle', 'pass', 6.0),
 'tractor': (460442, '460/460442_8031303', 'SamuelGremaud', 'CC0', 'Tractor', 'pass', 7.0),
 'boat1': (348843, '348/348843_4415905', 'YleArkisto', 'CC BY 4.0', 'Boat', 'pass', 7.0),
 'boat2': (637743, '637/637743_612689', 'kyles', 'CC0', 'Boat', 'pass', 7.0),
 'horn': (131930, '131/131930_1542102', 'mcpable', 'CC0', 'Truck horn', 'shot', 0, 3.0),
 'tram': (543825, '543/543825_6667441', 'Profispiesser', 'CC0', 'Tram bell', 'shot', None, 3.0),
 'steam': (170847, '170/170847_1407', 'eliasheuninck', 'CC BY 4.0', 'Steam train whistle', 'shot', None, 6.0),
 'freight': (788420, '788/788420_15119557', 'WeenyBeany', 'CC BY 4.0', 'Freight train horn', 'shot', None, 6.0),
 'rails': (207134, '207/207134_2568776', 'ahill86', 'CC0', 'Train wheels', 'loop', None, 5.0),
 'feetDirt': (456038, '456/456038_6253486', 'florianreichelt', 'CC0', 'Runner off the pavement', 'loop', None, 4.0),
 'feetRoad': (519976, '519/519976_533534', 'adda_records', 'CC BY 4.0', 'Runner on pavement', 'loop', None, 4.0),
 'gravel': (144140, '144/144140_2041615', 'alukahn', 'CC BY 3.0', 'Gravel under the tyres', 'loop', 2.0, 5.0),
 'drip': (337638, '337/337638_3474310', 'ivolipa', 'CC0', 'Forest drips', 'shot', None, 1.5),
 'dog': (391314, '391/391314_7361768', 'Forpus_Prod', 'CC0', 'Dog', 'shot', None, 4.0),
 'duck1': (456770, '456/456770_9514571', 'WavJunction.com', 'CC0', 'Duck', 'shot', None, 3.0),
 'duck2': (788054, '788/788054_1648170', 'klankbeeld', 'CC BY 4.0', 'Ducks', 'shot', None, 4.0),
 'coot': (584423, '584/584423_1648170', 'klankbeeld', 'CC BY 4.0', 'Coot', 'calls', 900, 6000, .6, 3),
 'goose1': (149192, '149/149192_2688492', 'videog', 'CC0', 'Goose', 'calls', 350, 4500, .8, 3),
 'goose2': (204337, '204/204337_93137', 'wjoojoo', 'CC0', 'Goose', 'calls', 350, 4500, .8, 3),
 'stork1': (525217, '525/525217_8043', 'dobroide', 'CC BY 4.0', 'Stork', 'clicks', 700, 4500),
 'stork2': (153500, '153/153500_8043', 'dobroide', 'CC BY 4.0', 'Stork', 'clicks', 700, 4500),
 'raven': (716962, '716/716962_159528', 'fudgealtoid', 'CC0', 'Raven', 'calls', 300, 5000, .9, 2),
 'gull1': (73497, '73/73497_1088850', 'nigelcoop', 'CC0', 'Gull', 'shot', None, 4.0),
 'gull2': (538016, '538/538016_11982267', 'Canardo55', 'CC0', 'Gull', 'shot', None, 5.0),
 'goats': (140039, '140/140039_2545384', 'duckburg', 'CC0', 'Goat bells', 'shot', None, 4.0),
 'sheep': (210511, '210/210511_770707', 'Yuval', 'CC0', 'Sheep', 'shot', 1.4, 4.0),
 'bird1': (72947, '72/72947_634166', 'Benboncan', 'CC BY 4.0', 'Blackbird', 'shot', 20.1, 4.5),
 'bird2': (116791, '116/116791_1088850', 'nigelcoop', 'CC0', 'Blackbird', 'shot', 125.8, 4.5),
 'dutch1': (790456, '790/790456_1648170', 'klankbeeld', 'CC BY 4.0', 'Dutch birds', 'shot', None, 4.5),
 'dutch2': (623609, '623/623609_1648170', 'klankbeeld', 'CC BY 4.0', 'Dutch birds', 'shot', None, 4.5),
 'med1': (391338, '391/391338_8043', 'dobroide', 'CC BY 4.0', 'Mallorca birds', 'shot', None, 4.5),
 'med2': (185512, '185/185512_8043', 'dobroide', 'CC BY 4.0', 'Mallorca birds', 'shot', None, 4.5),
 'north1': (616963, '616/616963_97550', 'TRP', 'CC0', 'White-throated sparrow', 'shot', None, 4.5),
 'north2': (616954, '616/616954_97550', 'TRP', 'CC0', 'Chickadee', 'shot', None, 4.5),
 'north3': (519647, '519/519647_11423567', 'JustinAmolsch', 'CC BY 3.0', 'Chickadee', 'shot', None, 4.5),
 'andes1': (791284, '791/791284_16961272', 'Guillermo_de_La_Matera', 'CC BY 4.0', 'Death Road birds', 'calls', 2500, 9000, .8, 3),
 'andes2': (794905, '794/794905_16961272', 'Guillermo_de_La_Matera', 'CC BY 4.0', 'Death Road birds', 'calls', 1500, 9000, 3.0, 1),
 'cheer1': (198942, '198/198942_563844', 'jusufa', 'CC0', 'Roadside spectators', 'shot', None, 6.0),
 'cheer2': (752672, '752/752672_3010666', 'Eightmate', 'CC0', 'Roadside spectators', 'shot', None, 6.0),
 'cheer3': (411897, '411/411897_4884657', 'Makape', 'CC0', 'Roadside spectators', 'shot', None, 6.0),
 'cheer4': (65204, '65/65204_717853', 'uair01', 'CC BY 3.0', 'Roadside spectators', 'shot', None, 6.0),
 'cheerOnce': (235191, '235/235191_4157918', 'xtrgamr', 'CC BY 4.0', 'One spectator, once a ride', 'shot', 0, 6.0),
 'roar1': (829453, '829/829453_3625328', 'itmightgetloud', 'CC0', 'Velodrome crowd', 'shot', None, 6.0),
 'roar2': (130568, '130/130568_2024417', 'benfree', 'CC0', 'Velodrome crowd', 'shot', None, 6.0),
 'lastlap': (503134, '503/503134_8472935', 'se2001', 'CC0', 'Last-lap bell', 'shot', None, 3.0),
 'mtlRobin': (554596, '554/554596_11335579', 'freesound.org user 11335579', 'CC0', 'American robin', 'calls', 1800, 8000, 2.2, 3),
 'mtlBlackbird': (616947, '616/616947_97550', 'freesound.org user 97550', 'CC0', 'Red-winged blackbird', 'calls', 1800, 8000, 1.6, 1),
 'mtlSparrow': (574403, '574/574403_97550', 'freesound.org user 97550', 'CC0', 'Song sparrow', 'calls', 2000, 9000, 3.0, 2),
 'mtlGoldfinch': (616983, '616/616983_97550', 'freesound.org user 97550', 'CC0', 'American goldfinch', 'shot', None, 3.5),
 'mtlCardinal': (467956, '467/467956_9786444', 'freesound.org user 9786444', 'CC0', 'Cardinal', 'calls', 1500, 7500, 1.6, 3),
 'mtlCrows': (673545, '673/673545_11532701', 'freesound.org user 11532701', 'CC0', 'Crows', 'shot', 2.0, 3.5),
 'mtlCicada': (616601, '616/616601_97550', 'freesound.org user 97550', 'CC0', 'Cicada', 'pass', 10.0),
 'mtlBells': (802078, '802/802078_14408616', 'freesound.org user 14408616', 'CC0', 'Church bells, far off', 'pass', 8.0),
 'mtlShip': (636075, '636/636075_3320549', 'freesound.org user 3320549', 'CC0', 'Ship horn', 'shot', 0, 6.0),
 'mtlCoaster': (535910, '535/535910_2061858', 'freesound.org user 2061858', 'CC0', 'Roller coaster, far off', 'pass', 8.0),
 'mtlOars': (438846, '438/438846_2524442', 'freesound.org user 2524442', 'CC0', 'Oars', 'shot', 8.0, 5.0),
 'mtlWater': (318064, '318/318064_4457609', 'freesound.org user 4457609', 'CC0', 'Water on the bank', 'shot', None, 4.5),
 'f1By': (150337, '150/150337_2214631', 'Ears68', 'CC0', 'Racing car going by', 'by', 77.6, 8.4, .8, 2.0),
 'f1Brake': (44289, '44/44289_201367', 'rfhache', 'CC BY 4.0', 'Racing car braking', 'by', 1.0, 6.0, 1.2, 2.0),
}


def load(f, af=None):
    a = ['-af', af] if af else []
    return np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'quiet', '-i', f, *a, '-f', 's16le', '-ac', '1', '-ar', str(R), '-']), np.int16) / 32768


def loudest(x, sec):
    L = int(sec * R)
    if len(x) <= L:
        return 0
    e = np.convolve(x[::320] ** 2, np.ones(L // 320), 'valid')
    return int(e.argmax()) * 320


def fade(y, a, b):
    a, b = min(int(a * R), len(y) // 3), min(int(b * R), len(y) // 3)
    y[:a] *= np.linspace(0, 1, a)
    y[len(y) - b:] *= np.linspace(1, 0, b)
    return y


def clean(x, lo, hi):
    """what is there in the quiet moments is taken off everywhere"""
    N, H = 1024, 256
    w = np.hanning(N)
    x = np.concatenate([np.zeros(N), x, np.zeros(N)])
    F = np.array([np.fft.rfft(x[i:i + N] * w) for i in range(0, len(x) - N, H)])
    M = abs(F)
    g = np.clip((M - 2.6 * np.percentile(M, 35, axis=0)) / (M + 1e-9), .03, 1)
    g = np.array([np.convolve(r, np.ones(5) / 5, 'same') for r in g.T]).T
    f = np.fft.rfftfreq(N, 1 / R)
    g *= np.clip((f - lo * .7) / (lo * .3), 0, 1) * np.clip((hi * 1.3 - f) / (hi * .3), 0, 1)
    y = np.zeros(len(x))
    for k, i in enumerate(range(0, len(x) - N, H)):
        y[i:i + N] += np.fft.irfft(F[k] * g[k], N) * w
    return y[N:-N] / 1.5


def calls(y, n, longest):
    """the n strongest single calls"""
    s = R // 50
    e = np.sqrt((y[:len(y) // s * s].reshape(-1, s) ** 2).mean(1))
    used, out = np.zeros(len(e), bool), []
    for p in np.argsort(e)[::-1]:
        if used[max(0, p - 15):p + 15].any():
            continue
        a = b = p
        quiet = lambda i, d: all(e[j] < e[p] * .12 for j in range(i, i + d * 5, d) if 0 <= j < len(e))
        while a > 0 and (p - a) * .02 < longest / 2 and not quiet(a, -1):
            a -= 1
        while b < len(e) - 1 and (b - p) * .02 < longest * .7 and not quiet(b, 1):
            b += 1
        used[a:b + 1] = True
        out.append(fade(y[max(0, a - 2) * s:(b + 4) * s].copy(), .02, .02))
        if len(out) == n:
            break
    return out


def clicks(x):
    k = R // 200
    e = np.sqrt((x[:len(x) // k * k].reshape(-1, k) ** 2).mean(1))
    g, last = np.zeros(len(x)), -99
    for j in range(1, len(e)):
        if e[j] > max(2 * np.median(e[max(0, j - 30):j + 30]), .18 * np.percentile(e, 97)) and e[j] > 1.5 * e[j - 1] and j - last > 10:
            last, a = j, max(0, (j - 1) * k)
            L = min(int(R * .045), len(x) - a)
            env = np.minimum(1, np.arange(L) / 64) * np.exp(-np.maximum(0, np.arange(L) - R * .012) / (R * .01))
            g[a:a + L] = np.maximum(g[a:a + L], env)
    return x * g


out = []
for name, (n, path, who, lic, what, how, *p) in S.items():
    f = os.path.join(D, '%d.mp3' % n)
    if not os.path.exists(f):
        req = urllib.request.Request('https://cdn.freesound.org/previews/%s-lq.mp3' % path, headers={'User-Agent': 'gpx-ride-world-build/1.0'})
        data = urllib.request.urlopen(req, timeout=60).read()
        open(f, 'wb').write(data)
        time.sleep(.6)
    peak = 0
    if how in ('loop', 'shot'):
        x, sec = load(f), p[1]
        i = loudest(x, sec) if p[0] is None else int(p[0] * R)
        if how == 'loop':   # the end runs into the start, and a little of each side is added so the mp3's ragged ends are never played
            k, L = R // 10, min(int(sec * R), len(x) - i - R // 10)
            y, r = x[i:i + L + k].copy(), np.linspace(0, 1, k)
            y[:k] = y[:k] * r + y[L:L + k] * (1 - r)
            y = np.concatenate([y[L - 2 * k:L], y[:L], y[:2 * k]])
        else:
            y = fade(x[i:i + int(sec * R)].copy(), .03, .35)
    elif how == 'pass':
        x, sec = load(f), p[0]
        e = np.convolve(x[::320] ** 2, np.ones(R // 320), 'same')
        top = int(e.argmax()) * 320
        i = max(0, min(top - int(sec * R / 2), len(x) - int(sec * R)))
        y = fade(x[i:i + int(sec * R)].copy(), 1.2, 1.5)
        peak = (top - i) / R
    elif how == 'by':
        a, sec, fi, fo = p
        y = fade(load(f)[int(a * R):int((a + sec) * R)].copy(), fi, fo)
        peak = int(np.convolve(y[::320] ** 2, np.ones(50), 'same').argmax()) * 320 / R   # the loudest half second
    elif how == 'calls':
        lo, hi, longest, many = p
        gap = np.zeros(R // 2)
        y = np.concatenate([v for c in calls(clean(load(f), lo, hi), many, longest) for v in (c, gap)])
    else:
        lo, hi = p
        y = calls(clean(load(f, 'highpass=f=600,lowpass=f=5000'), lo, hi), 3, 2.5)
        y = clicks(max(y, key=len))
    y = y * (.9 / abs(y).max())
    s = R // 10
    rms = np.sqrt((y ** 2).mean()) if how == 'loop' else max(np.sqrt((y[j:j + s] ** 2).mean()) for j in range(0, max(1, len(y) - s), s))
    mp3 = subprocess.check_output(['ffmpeg', '-v', 'error', '-f', 's16le', '-ac', '1', '-ar', str(R), '-i', '-', '-b:a', '48k', '-f', 'mp3', '-'], input=(y * 32767).astype(np.int16).tobytes())
    out.append("  %s:[%.3f,%.2f,'%s']" % (name, rms, peak, base64.b64encode(mp3).decode()))
    print(name, len(y) / R, 's', len(mp3) // 1024, 'KB', 'peak %.1f' % peak if peak else '')

open(HERE + '/world_samples.js', 'w').write("""/* ---------- The real recordings, made by tools/make_samples.py (do not edit by hand). Who recorded them: credits/sounds.md.
   name: [how loud (loops on average, the others at their loudest tenth of a second), seconds to the loudest moment of something going by, mp3] ---------- */
const SAMPLES=(()=>{const src={
%s};
  const buf={},rms={},peak={},S={buf,rms,peak,done:false},O=window.OfflineAudioContext||window.webkitOfflineAudioContext,c=O&&new O(1,1,32000);
  S.ready=Promise.all(Object.entries(src).map(([k,[r,p,b]])=>{rms[k]=r;peak[k]=p;const u=Uint8Array.from(atob(b),x=>x.charCodeAt(0));return c&&new Promise(ok=>c.decodeAudioData(u.buffer,a=>{buf[k]=a;ok()},ok))})).then(()=>{S.done=true});
  return S})();
""" % ',\n'.join(out))

rows = ''.join('| %s | [%d](https://freesound.org/s/%d/) | %s | %s |\n' % (what, n, n, who, lic) for n, path, who, lic, what, *_ in S.values())
open(HERE + '/../credits/sounds.md', 'w').write("""# Recorded sounds

From freesound.org, picked by ear; cut short, made mono, some cleaned of background noise, loudness changed (tools/make_samples.py).

| Sound | Recording | By | Licence |
|---|---|---|---|
%s
CC BY 4.0: https://creativecommons.org/licenses/by/4.0/ . CC BY 3.0: https://creativecommons.org/licenses/by/3.0/ . Do not add NonCommercial recordings.
""" % rows)
print('credit:', ', '.join(sorted({v[2] for v in S.values() if v[3] != 'CC0'}, key=str.lower)))
