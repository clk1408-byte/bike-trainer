#!/usr/bin/env python3
"""The shared leaderboard: everybody using the app, each rider's best whole lap of each course. No group needed.
Anyone on the internet can write to it, so it takes only courses it knows (courses.json), only times a person could ride,
and only so many riders a course and new names a day. A rider is known by a long random number that their app keeps to
itself; it is stored hashed and never given out. It keeps no heart rate, weights or addresses.

On the Pi:  sudo python3 /opt/ride-server/ride_world.py list
            sudo python3 /opt/ride-server/ride_world.py remove "name"     (takes that rider off, for good)"""
import hashlib
import json
import math
import os
import re
import sys
import threading
import time
import urllib.request

PATH, BODY = "/world", 800
RIDERS, TOP, NEW_A_DAY, WRITES_A_DAY = 200, 10, 200, 3000
FILE = "/var/lib/private/ride-server/world.json"
HERE = os.path.dirname(os.path.abspath(__file__))
NEWER = "https://raw.githubusercontent.com/clk1408-byte/bike-trainer/main/server/courses.json"  # so a new course needs nothing done on the Pi


def courses(text):
    j = json.loads(text)
    return {k: (int(v[0]), int(v[1])) for k, v in j.items() if re.fullmatch(r"[a-z0-9][a-z0-9.-]{1,39}", k)}


def download():
    with urllib.request.urlopen(NEWER, timeout=5) as r: return r.read(20000).decode()


class Unknown(Exception):
    pass


class World:
    def __init__(self, path=None, known=None, fetch=None):
        self.path, self.lock, self.fetch, self.asked = path, threading.Lock(), fetch, -1e9
        self.known = known or {}
        self.data, self.stamp, self.day, self.new, self.writes = {"courses": {}, "blocked": []}, None, "", 0, 0
        self.read()

    @classmethod
    def load(cls):
        d = os.environ.get("STATE_DIRECTORY", "").split(":")[0]
        try:
            with open(os.path.join(HERE, "courses.json"), encoding="utf-8") as f: known = courses(f.read())
        except (OSError, ValueError, TypeError, IndexError, AttributeError): known = {}
        return cls(os.path.join(d, "world.json") if d else None, known, download)

    def read(self):
        """Also picks up what "remove" changed while the server was running."""
        try:
            s = os.stat(self.path).st_mtime_ns
            if s == self.stamp: return
            with open(self.path, encoding="utf-8") as f: self.data = json.load(f)
            self.stamp = s
        except (OSError, TypeError, ValueError): pass

    def store(self):
        if not self.path: return
        t = self.path + ".new"
        with open(t, "w", encoding="utf-8") as f:
            json.dump(self.data, f, ensure_ascii=False); f.flush(); os.fsync(f.fileno())
        os.replace(t, self.path)
        self.stamp = os.stat(self.path).st_mtime_ns

    def course(self, key):
        if key not in self.known and self.fetch and time.monotonic() - self.asked > 3600:
            self.asked = time.monotonic()
            try: self.known.update(courses(self.fetch()))
            except Exception: pass  # GitHub can't be reached or sent nonsense: try again in an hour
        if key not in self.known: raise Unknown(key)
        return self.known[key]

    def handle(self, j, now=None):
        """{"key"} looks. With "id" your own row is marked, with "secs", "len", "w", "at" a finished lap is added.
        {"id","remove":true} takes you off every course. Returns the answer, or None when there is no room."""
        now = time.time() if now is None else now
        if not isinstance(j, dict): raise ValueError("request")
        who = j.get("id")
        if who is not None and not re.fullmatch(r"[0-9a-f]{32}", str(who)): raise ValueError("rider")
        me = hashlib.sha256(who.encode()).hexdigest()[:16] if who else ""
        with self.lock:
            self.read()
            today = time.strftime("%Y-%m-%d", time.gmtime(now))
            if today != self.day: self.day, self.new, self.writes = today, 0, 0
            if j.get("remove"):
                if not me: raise ValueError("rider")
                mine = [r for r in self.data["courses"].values() if me in r]
                for r in mine: del r[me]
                if mine: self.store()
                return {}
            key = str(j.get("key", ""))
            length, fastest = self.course(key)
            if me and me not in self.data["blocked"] and "secs" in j:
                if not self.add(key, me, j, length, fastest, now): return None
            elif me and "name" in j: self.rename(me, name(j))
            return {"top": self.top(key, me)}

    def add(self, key, me, j, length, fastest, now):
        num = lambda k: float(j[k]) if type(j.get(k)) in (int, float) and math.isfinite(j[k]) else -1.0
        secs, far, w, at = num("secs"), num("len"), num("w"), num("at")
        if not (abs(far - length) <= max(50, length * .01) and fastest <= secs <= 360000 and 0 <= w <= (500 if secs > 1200 else 700) and 1.6e9 <= at <= now + 86400):
            raise ValueError("lap")
        who = name(j)
        if not who: raise ValueError("name")
        riders = self.data["courses"].setdefault(key, {})
        old = riders.get(me)
        new = {"name": who, "kmh": round(length / secs * 3.6, 2), "secs": int(secs), "w": int(w), "at": int(at)}
        if old and old["kmh"] >= new["kmh"]: new = dict(old, name=who)
        if new == old: return True
        if self.writes >= WRITES_A_DAY or not old and self.new >= NEW_A_DAY: return False
        if not old and len(riders) >= RIDERS:  # full: a faster rider takes the slowest one's place
            last = min(riders, key=lambda k: riders[k]["kmh"])
            if riders[last]["kmh"] >= new["kmh"]: return True
            del riders[last]
        self.writes += 1; self.new += not old
        riders[me] = new
        self.rename(me, who, store=False)
        self.store()
        return True

    def rename(self, me, who, store=True):
        rows = [r[me] for r in self.data["courses"].values() if me in r and r[me]["name"] != who]
        if not who or not rows: return
        for r in rows: r["name"] = who
        if store and self.writes < WRITES_A_DAY:
            self.writes += 1; self.store()

    def top(self, key, me):
        l = sorted(self.data["courses"].get(key, {}).items(), key=lambda q: (-q[1]["kmh"], q[1]["at"]))
        rows = [dict(r, place=i + 1, me=k == me) for i, (k, r) in enumerate(l)]
        return rows[:TOP] + [r for r in rows[TOP:] if r["me"]]

    def remove(self, who):
        """For the Pi's owner: everybody with that name comes off and can't come back."""
        self.read()
        gone = {k for r in self.data["courses"].values() for k, v in r.items() if v["name"].casefold() == who.casefold()}
        for r in self.data["courses"].values():
            for k in gone & set(r): del r[k]
        if gone:
            self.data["blocked"] = sorted(gone | set(self.data["blocked"]))
            owner = os.stat(self.path)
            self.store()
            if hasattr(os, "chown"): os.chown(self.path, owner.st_uid, owner.st_gid)
            os.chmod(self.path, owner.st_mode & 0o777)
        return len(gone)


def name(j):
    return " ".join("".join(c for c in str(j.get("name", "")) if c.isprintable()).split())[:20]


if __name__ == "__main__":
    w = World(FILE)
    if sys.argv[1:2] == ["remove"] and len(sys.argv) == 3: print("Removed %d rider(s)." % w.remove(sys.argv[2]))
    elif sys.argv[1:] == ["list"]:
        for key, riders in sorted(w.data["courses"].items()):
            for r in w.top(key, ""): print("%-18s %2d. %-20s %6.2f km/h %4d W" % (key, r["place"], r["name"], r["kmh"], r["w"]))
    else: print(__doc__)
