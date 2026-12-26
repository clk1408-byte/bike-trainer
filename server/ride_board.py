"""The leaderboard: each rider's best whole lap of each route, kept per group in one small file."""
import json
import os
import re
import threading
import time

CODES, KEYS, RIDERS, TOP = 20, 60, 60, 10  # KEYS: courses per group; every new version of a course counts as one more
KEY = re.compile(r"[a-z0-9][a-z0-9.-]{1,39}")


class Board:
    def __init__(self, path=None):
        self.path, self.lock, self.all = path, threading.Lock(), {}
        try:
            with open(path, encoding="utf-8") as f: self.all = json.load(f)
        except (OSError, TypeError, ValueError): pass

    @classmethod
    def load(cls):
        d = os.environ.get("STATE_DIRECTORY", "").split(":")[0]
        return cls(os.path.join(d, "board.json") if d else None)

    def add(self, code, r, key, length, secs, when):
        """Keeps this lap if it beats the rider's own best. False when there is no room."""
        if not KEY.fullmatch(key) or not 1000 <= length <= 400000 or not 60 <= secs <= 360000 or length / secs > 25: raise ValueError("lap")
        with self.lock:
            if code not in self.all and len(self.all) >= CODES: return False
            routes = self.all.setdefault(code, {})
            if key not in routes and len(routes) >= KEYS: return False
            riders = routes.setdefault(key, {})
            if r["id"] not in riders and len(riders) >= RIDERS: return False
            old = riders.get(r["id"]); new = {"name": r["name"], "kit": r["kit"], "kmh": round(length / secs * 3.6, 2), "secs": int(secs), "w": r["w"], "at": int(when)}
            if old and old["kmh"] >= new["kmh"]: new = dict(old, name=r["name"], kit=r["kit"])  # the lap stays, the name may have changed
            if new != old:
                riders[r["id"]] = new
                self.store()
            return True

    def top(self, code, key, me):
        with self.lock: l = sorted(self.all.get(code, {}).get(key, {}).items(), key=lambda q: -q[1]["kmh"])
        rows, names = [], {}
        for k, r in l:
            n = r["name"].casefold()
            if n in names and n != "rider":  # the same person on a phone and on a laptop: the better lap counts
                names[n]["me"] |= k == me
                continue
            names[n] = dict(r, place=len(rows) + 1, me=k == me)
            rows.append(names[n])
        return rows[:TOP] + [r for r in rows[TOP:] if r["me"]]

    def store(self):
        if not self.path: return
        t = self.path + ".new"
        with open(t, "w", encoding="utf-8") as f:
            json.dump(self.all, f, ensure_ascii=False); f.flush(); os.fsync(f.fileno())
        os.replace(t, self.path)
