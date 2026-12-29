#!/usr/bin/env python3
"""Makes tools/world_samples.js: the few real recordings in the app, cut short, mono, as small mp3s written into the page.
Usage: tools/make_samples.py <folder>     the folder holds the Freesound preview files named <sound number>.mp3; what is missing is fetched.
Needs ffmpeg and numpy. Who recorded them and on what terms: credits/sounds.md."""
import base64, os, subprocess, sys, urllib.request
import numpy as np
R = 32000
D = sys.argv[1]
# name: (sound number, uploader's folder, from second, seconds, loop?)
CUT = {'wheel1': (74792, '74/74792_7037', 9.5, 2.0, 1), 'wheel2': (324270, '324/324270_3722909', 12.5, 2.0, 1), 'wheelSlow': (433861, '433/433861_7872308', 3.0, 2.0, 1),
       'truck': (153407, '153/153407_1661766', None, 7.0, 0), 'bird1': (72947, '72/72947_634166', 20.1, 4.5, 0), 'bird2': (116791, '116/116791_1088850', 125.8, 4.5, 0),
       'bell': (688055, '688/688055_8202516', 12.3, 2.5, 0), 'sheep': (210511, '210/210511_770707', 1.4, 4.0, 0)}
out = []
for name, (n, path, at, sec, loop) in CUT.items():
    f = os.path.join(D, '%d.mp3' % n)
    if not os.path.exists(f):
        urllib.request.urlretrieve('https://cdn.freesound.org/previews/%s-lq.mp3' % path, f)
    x = np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'quiet', '-i', f, '-f', 's16le', '-ac', '1', '-ar', str(R), '-']), np.int16) / 32768
    if at is None:   # the loudest second of the pass goes in the middle
        e = np.convolve(x[::100] ** 2, np.ones(R // 100), 'valid'); at = max(0, (int(e.argmax()) * 100 + R // 2) / R - sec / 2)
    i, L = int(at * R), int(sec * R)
    if loop:   # the end runs into the start, and a little of each side is added so the mp3's ragged ends are never played
        k = R // 10; y = x[i:i + L + k].copy(); r = np.linspace(0, 1, k); y[:k] = y[:k] * r + y[L:L + k] * (1 - r); y = y[:L]; y = np.concatenate([y[-k * 2:], y, y[:k * 2]])
    else:
        y = x[i:i + L].copy(); a = int(R * (1.2 if name == 'truck' else .03)); b = int(R * (1.5 if name == 'truck' else .35)); y[:a] *= np.linspace(0, 1, a); y[-b:] *= np.linspace(1, 0, b)
    y *= .9 / abs(y).max()
    s = R // 10; rms = np.sqrt((y ** 2).mean()) if loop else max(np.sqrt((y[j:j + s] ** 2).mean()) for j in range(0, len(y) - s, s))   # loops by their average: they sound on and on
    mp3 = subprocess.check_output(['ffmpeg', '-v', 'error', '-f', 's16le', '-ac', '1', '-ar', str(R), '-i', '-', '-b:a', '56k', '-f', 'mp3', '-'], input=(y * 32767).astype(np.int16).tobytes())
    out.append("  %s:[%.3f,'%s']" % (name, rms, base64.b64encode(mp3).decode()))
    print(name, 'from %.1f s' % at, len(mp3) // 1024, 'KB')
js = """/* ---------- The real recordings, made by tools/make_samples.py (do not edit by hand). Who recorded them: credits/sounds.md. name: [how loud (loops on average, the others at their loudest tenth of a second), mp3] ---------- */
const SAMPLES=(()=>{const src={
%s};
  const buf={},rms={},S={buf,rms,done:false},O=window.OfflineAudioContext||window.webkitOfflineAudioContext,c=O&&new O(1,1,32000);
  S.ready=Promise.all(Object.entries(src).map(([k,[r,b]])=>{rms[k]=r;const u=Uint8Array.from(atob(b),x=>x.charCodeAt(0));return c&&new Promise(ok=>c.decodeAudioData(u.buffer,a=>{buf[k]=a;ok()},ok))})).then(()=>{S.done=true});
  return S})();
""" % ',\n'.join(out)
open(os.path.dirname(os.path.abspath(__file__)) + '/world_samples.js', 'w').write(js)
