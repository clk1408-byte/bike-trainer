#!/usr/bin/env python3
"""The park quartet's four songs: tunes long out of copyright, arranged here and played by the sampled instruments of the
FluidR3 sound bank (Frank Wen, MIT licence) through fluidsynth. Writes android/assets/world/central-park-music.json: {song: mp3 in base64}.
Usage: tools/park_quartet.py [folder to keep the mp3 files in]   (needs fluidsynth, fluid-soundfont-gm, ffmpeg)"""
import base64, json, os, random, struct, subprocess, sys, tempfile
TMP = tempfile.mkdtemp(); OUT = sys.argv[1] if len(sys.argv) > 1 else TMP
DEST = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "android", "assets", "world", "central-park-music.json"); SF = "/usr/share/sounds/sf2/FluidR3_GM.sf2"
N = dict(C=0, Cs=1, D=2, Ds=3, Eb=3, E=4, F=5, Fs=6, G=7, Gs=8, Ab=8, A=9, Bb=10, B=11)
def note(s):
    name, octv = s[:-1], int(s[-1]); return 12 * (octv + 1) + N[name]
CH = {"": (0, 4, 7), "m": (0, 3, 7), "7": (0, 4, 7, 10), "m7": (0, 3, 7, 10), "6": (0, 4, 7, 9), "dim": (0, 3, 6, 9)}
def chord(c):
    r = c[:2] if len(c) > 1 and c[1] in "sb" else c[0]; return N[r], CH[c[len(r):]]
def tune(s):   # "C4:1 E4:1 -:2" : note or rest, then length in beats
    return [(None if a == "-" else note(a), float(b)) for a, b in (x.split(":") for x in s.split())]

SONGS = {
 "saints": dict(bpm=152, beats=4, lead=3, chords="C C C C C C G7 G7 C C7 F F C G7 C C", melody=   # "lead": beats of pick-up before bar 1
   "C4:1 E4:1 F4:1  G4:5 C4:1 E4:1 F4:1  G4:5 C4:1 E4:1 F4:1  G4:2 E4:2 C4:2 E4:2 D4:5 E4:1 E4:1 D4:1  C4:3 C4:1 E4:2 G4:1 G4:1  G4:1 F4:4 E4:1 F4:1  G4:2 E4:2 C4:2 D4:2  C4:6"),
 "entertainer": dict(bpm=112, beats=4, lead=1, chords="C C F C C G7 C G7 C C F C C G7 C C", melody=
   "D4:.5 Ds4:.5  E4:.5 C5:1 E4:.5 C5:1 E4:.5 C5:2.5 C5:.5 D5:.5 Ds5:.5  E5:.5 C5:.5 D5:.5 E5:1 B4:.5 D5:1  C5:3 D4:.5 Ds4:.5  E4:.5 C5:1 E4:.5 C5:1 E4:.5 C5:2.5 A4:.5 G4:.5  Fs4:.5 A4:.5 C5:.5 E5:1 D5:.5 C5:.5 A4:.5  D5:3 D4:.5 Ds4:.5  E4:.5 C5:1 E4:.5 C5:1 E4:.5 C5:2.5 C5:.5 D5:.5 Ds5:.5  E5:.5 C5:.5 D5:.5 E5:1 B4:.5 D5:1  C5:2.5 C5:.5 D5:.5 E5:.5  C5:.5 D5:.5 E5:1 C5:.5 D5:.5 C5:.5 E5:.5 C5:.5  D5:.5 E5:1 C5:.5 D5:.5 C5:.5 E5:.5 C5:.5  D5:.5 E5:1 B4:.5 D5:1 C5:3"),
 "infirmary": dict(bpm=84, beats=4, lead=1, chords="Am E7 Am Am Am Am F7 E7 Am E7 Am Am F7 E7 Am Am", melody=
   "E4:1  A4:1 A4:1 A4:1 B4:1  C5:1.5 B4:.5 A4:2  E4:1 A4:1 A4:1 B4:1  C5:3 E4:1  A4:1 A4:1 C5:1 B4:1  A4:1.5 C5:.5 E5:2  Ds5:1 C5:1 A4:1 C5:1  B4:3 E4:1  A4:1 A4:1 A4:1 B4:1  C5:1.5 B4:.5 A4:2  E5:1 E5:1 D5:1 C5:1  A4:3 A4:1  C5:1 C5:1 A4:1 C5:1  B4:1 Gs4:1 E4:2  A4:6"),
 "greensleeves": dict(bpm=138, beats=3, lead=1, chords="Am Am G G Am Am E7 E7 Am Am G G Am E7 Am Am C C G G Am Am E7 E7 C C G G Am E7 Am Am", melody=
   "A4:1  C5:2 D5:1 E5:1.5 F5:.5 E5:1  D5:2 B4:1 G4:1.5 A4:.5 B4:1  C5:2 A4:1 A4:1.5 Gs4:.5 A4:1  B4:2 Gs4:1 E4:2 A4:1  C5:2 D5:1 E5:1.5 F5:.5 E5:1  D5:2 B4:1 G4:1.5 A4:.5 B4:1  C5:1.5 B4:.5 A4:1 Gs4:1.5 Fs4:.5 Gs4:1  A4:3 A4:3  G5:3 G5:1.5 F5:.5 E5:1  D5:2 B4:1 G4:1.5 A4:.5 B4:1  C5:2 A4:1 A4:1.5 Gs4:.5 A4:1  B4:2 Gs4:1 E4:3  G5:3 G5:1.5 F5:.5 E5:1  D5:2 B4:1 G4:1.5 A4:.5 B4:1  C5:1.5 B4:.5 A4:1 Gs4:1.5 Fs4:.5 Gs4:1  A4:6"),
}

def var(n):
    b = [n & 127]; n >>= 7
    while n: b.append(128 | n & 127); n >>= 7
    return bytes(reversed(b))

def build(name, S):
    rng = random.Random(name); T = 480; ev = []
    chords = S["chords"].split(); bb = S["beats"]; bars = len(chords)
    def swing(beat):
        f = beat % 1
        return beat + (.16 if abs(f - .5) < .01 else 0)
    def play(ch, pitch, at, length, vel):
        a = int(swing(at) * T) + rng.randint(0, 6); b = int(swing(at + length) * T) - 12
        ev.append((max(0, a), 1, bytes([0x90 | ch, pitch, max(1, min(127, vel + rng.randint(-6, 6)))]))); ev.append((max(a + 30, b), 0, bytes([0x80 | ch, pitch, 0])))
    for ch, prog, vol, pan in ((0, 66, 112, 64), (1, 0, 62, 38), (2, 32, 108, 78), (9, 40, 72, 64)):
        ev.append((0, 0, bytes([0xC0 | ch, prog]))); ev.append((0, 0, bytes([0xB0 | ch, 7, vol]))); ev.append((0, 0, bytes([0xB0 | ch, 10, pan]))); ev.append((0, 0, bytes([0xB0 | ch, 91, 46])))
    intro = 2; form = intro + bars * 2 + 1
    for bar in range(form):
        t0 = bar * bb; k = bar - intro; c = chords[k % bars] if 0 <= k < 2 * bars else (chords[-1] if k >= 0 else chords[-2 + bar])
        root, iv = chord(c); last = bar == form - 1
        if last:
            for i in iv: play(1, 60 + root + i, t0, bb, 62)
            play(2, 36 + root + (12 if root < 4 else 0), t0, bb, 92); play(9, 49, t0, bb, 62); play(0, 60 + root + iv[0] + (0 if root > 2 else 12), t0, bb, 84); continue
        # brushes and ride cymbal
        for b in range(bb):
            play(9, 51, t0 + b, .5, 58 if b % 2 else 70)
            if b % 2 == 1: play(9, 51, t0 + b + .5, .4, 42); play(9, 44, t0 + b, .3, 62); play(9, 38, t0 + b, .3, 34)
        play(9, 36, t0, .3, 36)
        # walking bass
        nxt = chord(chords[(k + 1) % bars] if k + 1 >= 0 else chords[0])[0]
        walk = [0, iv[1], iv[2], None][:bb] if bb == 4 else [0, iv[2], None]
        for b, s in enumerate(walk):
            p = 36 + root + (s if s is not None else ((nxt - root + 6) % 12 - 6) + rng.choice((-1, 1)))
            while p < 33: p += 12
            while p > 52: p -= 12
            play(2, p, t0 + b, .96, 94 if b == 0 else 82)
        # piano: short chords off the beat
        voicing = [55 + (root + i - 55) % 12 for i in iv]
        for at, ln, v in ([(0, .9, 56), (1.5, .5, 50)] if bar % 2 == 0 else [(.5, .5, 48), (2.5, .9, 54)]) if bb == 4 else [(1, .6, 50), (2, .6, 46)]:
            for p in voicing: play(1, p, t0 + at, ln, v)
    # sax: the tune once, then a chorus of its own on the same chords
    mel = tune(S["melody"]); at = intro * bb - S["lead"]
    for p, ln in mel:
        if p is not None: play(0, p, at, ln * (.96 if ln < 2 else .9), 92 if at % bb == 0 else 80)
        at += ln
    start = intro + bars; prev = 69
    for k in range(bars):
        root, iv = chord(chords[k]); t0 = (start + k) * bb
        if k == 0 and at > t0 + 1: continue
        pos = 0.
        cell = rng.choice([[1, .5, .5, 1, 1], [.5] * 6 + [1], [1.5, .5, 2], [.5, .5, 1, -1, 1], [2, 1, 1]])
        for ln in cell:
            if pos >= bb: break
            if ln < 0: pos += -ln; continue
            ln = min(ln, bb - pos)
            tones = [n for n in range(62, 79) if (n - root) % 12 in iv]
            if pos % 1: tones = [n for n in range(62, 79) if (n - root) % 12 in iv + (2, 9)]
            near = sorted(tones, key=lambda n: (abs(n - prev), rng.random()))
            prev = rng.choice(near[1:4] if len(near) > 3 else near)
            play(0, prev, t0 + pos, ln * .94, 82 + (6 if pos == 0 else 0)); pos += ln
    ev.sort(key=lambda e: (e[0], e[1]))
    trk = var(0) + b"\xff\x51\x03" + int(60e6 / S["bpm"]).to_bytes(3, "big"); prevt = 0
    for t, _, msg in ev: trk += var(t - prevt) + msg; prevt = t
    trk += var(T) + b"\xff\x2f\x00"
    mid = os.path.join(TMP, name + ".mid")
    open(mid, "wb").write(b"MThd" + struct.pack(">IHHH", 6, 0, 1, T) + b"MTrk" + struct.pack(">I", len(trk)) + trk)
    secs = form * bb * 60 / S["bpm"] + 1.5
    wav = mid[:-3] + "wav"
    subprocess.run(["fluidsynth", "-ni", "-q", "-g", "0.6", "-r", "32000", "-F", wav, SF, mid], check=True, stdout=subprocess.DEVNULL)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", wav, "-t", "%.2f" % secs, "-af", "loudnorm=I=-18:TP=-2,afade=t=in:d=0.3,afade=t=out:st=%.2f:d=2" % (secs - 2),
                    "-ac", "1", "-ar", "32000", "-b:a", "40k", os.path.join(OUT, name + ".mp3")], check=True)
    used = sum(l for _, l in mel)
    print("%-13s %.0f s, tune %.1f beats of %d" % (name, secs, used - S["lead"], bars * bb))

os.makedirs(OUT, exist_ok=True)
for n, s in SONGS.items(): build(n, s)
json.dump({n: base64.b64encode(open(os.path.join(OUT, n + ".mp3"), "rb").read()).decode() for n in SONGS}, open(DEST, "w"))
