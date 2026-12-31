"""The leaderboard: each rider's best whole lap of each route, kept per group in one small file.
Beside it, a summary of every finished lap (class Laps)."""
import json
import math
import os
import re
import threading
import time

CODES, KEYS, RIDERS, TOP = 20, 60, 60, 10  # KEYS: courses per group; every new version of a course counts as one more
KEY = re.compile(r"[a-z0-9][a-z0-9.-]{1,39}")


class Laps:
    """Every finished lap, one line of JSON each, for rankings to come. Nothing can read it over the internet,
    and it takes no heart rate or weights: those never leave the rider's own device."""
    DAY, FILE = 500, 5_000_000  # most laps a day; a full file is put aside and the one before it is dropped

    def __init__(self, path=None):
        self.path, self.lock, self.day, self.n = path, threading.Lock(), "", 0

    @classmethod
    def load(cls):
        d = os.environ.get("STATE_DIRECTORY", "").split(":")[0]
        return cls(os.path.join(d, "laps.log") if d else None)

    def add(self, code, r, key, j, today=None):
        """r: the cleaned rider. False when today's room is used up."""
        num = lambda k, hi: max(0, min(hi, int(j[k]))) if isinstance(j.get(k), (int, float)) and math.isfinite(j[k]) else None
        text = lambda k, n: "".join(c for c in str(j.get(k, "")) if c.isprintable())[:n]
        length, secs = num("len", 10**7), num("secs", 10**7)
        if not KEY.fullmatch(key) or length is None or secs is None or not 1000 <= length <= 400000 or not 60 <= secs <= 360000 or length / secs > 25: raise ValueError("lap")
        lap = {"group": code, "id": r["id"], "name": r["name"], "kit": r["kit"], "key": key, "len": length, "secs": secs, "moving": num("moving", 360000),
               "kmh": round(length / secs * 3.6, 2), "w": r["w"], "w5": num("w5", 3000), "w20": num("w20", 3000), "cad": num("cad", 300),
               "trainer": text("trainer", 40), "app": text("app", 16), "at": num("at", 4 * 10**9)}
        line = json.dumps({k: v for k, v in lap.items() if v not in (None, "")}, ensure_ascii=False) + "\n"
        today = today or time.strftime("%Y-%m-%d")
        with self.lock:
            if today != self.day: self.day, self.n = today, 0
            if self.n >= self.DAY or not self.path: return False
            if os.path.exists(self.path) and os.path.getsize(self.path) >= self.FILE: os.replace(self.path, self.path + ".old")
            with open(self.path, "a", encoding="utf-8") as f: f.write(line)
            self.n += 1
        return True


def forget_lines(laps, who):
    """Takes one rider's lap summaries out of both files."""
    with laps.lock:
        for p in (laps.path, laps.path + ".old") if laps.path else ():
            try:
                with open(p, encoding="utf-8") as f: lines = f.readlines()
            except FileNotFoundError: continue
            kept = []
            for l in lines:
                try:
                    if json.loads(l).get("id") == who: continue
                except (ValueError, AttributeError): pass
                kept.append(l)
            if len(kept) != len(lines):
                with open(p + ".new", "w", encoding="utf-8") as f: f.writelines(kept)
                os.replace(p + ".new", p)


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

    def forget(self, who):
        """Takes one rider off every group's board."""
        with self.lock:
            mine = [riders for routes in self.all.values() for riders in routes.values() if who in riders]
            for riders in mine: del riders[who]
            if mine: self.store()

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
