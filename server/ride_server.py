#!/usr/bin/env python3
"""Group rides: passes riders' positions between phones and laptops. Positions are never written to disk.
Strava uploads, when set up, are in ride_strava.py (open to anyone with the app), the group leaderboard is in ride_board.py, the one everybody shares in ride_world.py (no group code),
POST /forget is the app's "Delete my data". The ride record of riders who said yes is in ride_history.py.
and the list of trainers people have ridden with is in ride_trainers.py (no group code, nothing about who).

Each phone sends its place once a second:  POST /r/<group code>  {"id","name","kit","key","d","v","lap","w","riding"}
and gets the others back:                  {"riders":[{... , "age": seconds}]}
Only someone who knows a group's code can see or join it. Python 3 standard library only.
Listens on this computer only; put it on the internet with "tailscale funnel --bg --https=8443 8097" (see README)."""
import hmac
import json
import math
import re
import sys
import threading
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import ride_board
import ride_strava
import ride_trainers
import ride_world

PORT, KEEP, RIDERS, GROUPS, BODY = 8097, 15, 10, 20, 1000
PATH = re.compile(r"/r/([A-Z0-9]{8,16})")
STRAVA = re.compile(r"/strava(?:/([A-Z0-9]{8,16}))?")  # no group code needed; older apps still send one
LAPS = re.compile(r"/board/([A-Z0-9]{8,16})")
board = ride_board.Board.load()
summaries = ride_board.Laps.load()
SUMMARY = re.compile(r"/lap/([A-Z0-9]{8,16})")
FORGET = "/forget"
HOOK = "/strava-hook"
trainers = ride_trainers.Log.load()
world = ride_world.World.load()
strava, uploads = ride_strava.Strava.load(), threading.BoundedSemaphore(4)


def course(key):
    """Is this one of the app's courses? The list is the leaderboard's, so a new course needs nothing done here."""
    try: return bool(world.course(key))
    except ride_world.Unknown: return False


if strava: strava.history.known = course
groups, lock = {}, threading.Lock()  # code -> {rider id: (time, rider)}


def number(v, lo, hi):
    v = float(v)
    if not math.isfinite(v): raise ValueError("number")
    return max(lo, min(hi, v))


def clean(j):
    if not isinstance(j, dict) or not re.fullmatch(r"[0-9a-f]{8,20}", str(j.get("id"))): raise ValueError("rider")
    text = lambda k, n: "".join(c for c in str(j.get(k, "")) if c.isprintable())[:n]
    return {"id": j["id"], "name": text("name", 20) or "Rider", "kit": text("kit", 12), "key": text("key", 80),
            "d": round(number(j.get("d", 0), 0, 1e6), 1), "v": round(number(j.get("v", 0), 0, 40), 2), "lap": int(number(j.get("lap", 0), 0, 999)),
            "w": int(number(j.get("w", 0), 0, 3000)), "riding": bool(j.get("riding"))}


def swap(code, me, now=None):
    """Stores one rider's place and returns the others'. None when full."""
    now = time.monotonic() if now is None else now
    with lock:
        for c in list(groups):
            g = groups[c]
            for i in [i for i, (t, _) in g.items() if now - t > KEEP]: del g[i]
            if not g: del groups[c]
        g = groups.get(code)
        if g is None:
            if len(groups) >= GROUPS: return None
            g = groups[code] = {}
        if me["id"] not in g and len(g) >= RIDERS: return None
        g[me["id"]] = (now, me)
        return [dict(r, age=round(now - t, 2)) for i, (t, r) in g.items() if i != me["id"]]


class Handler(BaseHTTPRequestHandler):
    server_version, sys_version, timeout, protocol_version = "ride", "", 10, "HTTP/1.1"

    def answer(self, status, body):
        b = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Access-Control-Allow-Origin", "*")  # the laptop version runs in a browser; the group code is what keeps others out
        if status != 200:
            self.send_header("Connection", "close")
            self.close_connection = True
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        url = urllib.parse.urlsplit(self.path)
        if url.path == HOOK: return self.hook_check(dict(urllib.parse.parse_qsl(url.query)))
        self.answer(200 if self.path == "/" else 404, {"ride server": "running"} if self.path == "/" else {"error": "not found"})

    def do_OPTIONS(self):
        """The browser asks first whether a page may use this server."""
        self.send_response(204)
        for k, v in (("Access-Control-Allow-Origin", "*"), ("Access-Control-Allow-Methods", "POST"), ("Access-Control-Allow-Headers", "Content-Type"),
                     ("Access-Control-Allow-Private-Network", "true"), ("Access-Control-Max-Age", "86400"), ("Content-Length", "0")): self.send_header(k, v)
        self.end_headers()

    def hook_check(self, q):
        """Strava proving the address is ours when the notices are registered."""
        if not strava or q.get("hub.mode") != "subscribe" or not hmac.compare_digest(q.get("hub.verify_token", ""), ride_strava.hook_token(strava.config["secret"])):
            return self.answer(403, {"error": "not allowed"})
        self.answer(200, {"hub.challenge": q.get("hub.challenge", "")})

    def hook(self):
        """Strava's notice. Answered at once; it is confirmed and acted on afterwards."""
        try:
            n = int(self.headers.get("Content-Length", ""))
            if not 0 < n <= 2000: return self.answer(413, {"error": "too large"})
            event = json.loads(self.rfile.read(n))
            if strava: strava.notice(event)
            self.answer(200, {})
        except (ValueError, TypeError, OverflowError, RecursionError): self.answer(400, {"error": "bad request"})
        except OSError: self.answer(500, {"error": "The Pi couldn't save it."})

    def do_POST(self):
        if self.path == HOOK: return self.hook()
        if self.path == ride_trainers.PATH: return self.trainer()
        if self.path == ride_world.PATH: return self.everybody()
        if self.path == FORGET: return self.forget()
        m = STRAVA.fullmatch(self.path)
        if m: return self.strava(m.group(1))
        m = LAPS.fullmatch(self.path)
        if m: return self.laps(m.group(1))
        m = SUMMARY.fullmatch(self.path)
        if m: return self.summary(m.group(1))
        m = PATH.fullmatch(self.path)
        if not m: return self.answer(404, {"error": "not found"})
        try:
            n = int(self.headers.get("Content-Length", ""))
            if not 0 < n <= BODY: return self.answer(413, {"error": "too large"})
            me = clean(json.loads(self.rfile.read(n)))
        except (ValueError, TypeError, OverflowError, RecursionError):
            return self.answer(400, {"error": "bad request"})
        others = swap(m.group(1), me)
        self.answer(*((503, {"error": "full"}) if others is None else (200, {"riders": others})))

    def trainer(self):
        try:
            n = int(self.headers.get("Content-Length", ""))
            if not 0 < n <= ride_trainers.BODY: return self.answer(413, {"error": "too large"})
            self.answer(*((200, {}) if trainers.add(self.rfile.read(n)) else (503, {"error": "full"})))
        except (ValueError, TypeError, OverflowError, RecursionError): self.answer(400, {"error": "bad request"})
        except OSError: self.answer(500, {"error": "The Pi couldn't save it."})

    def forget(self):
        """"Delete my data": {"id": the group id, "rider": the Strava secret, "world": the leaderboard secret}, each if the device has one."""
        try:
            n = int(self.headers.get("Content-Length", ""))
            if not 0 < n <= BODY: return self.answer(413, {"error": "too large"})
            j = json.loads(self.rfile.read(n))
            if not isinstance(j, dict): raise ValueError("forget")
            who = lambda k, p: str(j[k]) if k in j and re.fullmatch(p, str(j[k])) else None
            me, secret, rider = who("id", r"[0-9a-f]{8,20}"), who("world", r"[0-9a-f]{32}"), who("rider", r"[0-9a-f]{32}")
            if secret: world.handle({"id": secret, "remove": True})
            if me: ride_board.forget_lines(summaries, me); board.forget(me)
            if rider and strava: strava.handle({"rider": rider, "do": "forget"})
            self.answer(200, {})
        except ride_strava.Problem as e: self.answer(502, {"error": str(e)})
        except (ValueError, TypeError, OverflowError, RecursionError): self.answer(400, {"error": "bad request"})
        except OSError: self.answer(500, {"error": "The Pi couldn't save it."})

    def everybody(self):
        try:
            n = int(self.headers.get("Content-Length", ""))
            if not 0 < n <= ride_world.BODY: return self.answer(413, {"error": "too large"})
            r = world.handle(json.loads(self.rfile.read(n)))
            self.answer(*((503, {"error": "full"}) if r is None else (200, r)))
        except ride_world.Unknown: self.answer(409, {"error": "unknown course"})
        except (ValueError, TypeError, OverflowError, RecursionError): self.answer(400, {"error": "bad request"})
        except OSError: self.answer(500, {"error": "The Pi couldn't save it."})

    def laps(self, code):
        """{"id","name","kit","key"} asks for the top ten; with "secs", "len", "w" and "at" it also adds a finished lap."""
        try:
            n = int(self.headers.get("Content-Length", ""))
            if not 0 < n <= BODY: return self.answer(413, {"error": "too large"})
            j = json.loads(self.rfile.read(n)); me = clean(j)
            if "secs" in j:
                if strava and not strava.allowed(code): return self.answer(403, {"error": "This Pi keeps the leaderboard of a different group."})
                if not board.add(code, me, me["key"], number(j.get("len"), 0, 1e6), number(j["secs"], 0, 1e6), number(j.get("at", time.time()), 0, 4e9)): return self.answer(503, {"error": "full"})
            self.answer(200, {"top": board.top(code, me["key"], me["id"])})
        except (ValueError, TypeError, OverflowError, RecursionError): self.answer(400, {"error": "bad request"})
        except OSError: self.answer(500, {"error": "The Pi couldn't save it."})

    def summary(self, code):
        """One finished lap: {"id","name","kit","key","len","secs",...}. Saved, never given out."""
        try:
            n = int(self.headers.get("Content-Length", ""))
            if not 0 < n <= BODY: return self.answer(413, {"error": "too large"})
            j = json.loads(self.rfile.read(n)); me = clean(j)
            if strava and not strava.allowed(code): return self.answer(403, {"error": "This Pi keeps the laps of a different group."})
            self.answer(*((200, {}) if summaries.add(code, me, me["key"], j) else (503, {"error": "full"})))
        except (ValueError, TypeError, OverflowError, RecursionError): self.answer(400, {"error": "bad request"})
        except OSError: self.answer(500, {"error": "The Pi couldn't save it."})

    def strava(self, code):
        if not strava: return self.answer(404, {"error": "Strava isn't set up on the Pi yet."})
        if code and not strava.allowed(code): return self.answer(403, {"error": "Strava on the Pi is set up for a different group."})
        if not uploads.acquire(timeout=5): return self.answer(503, {"error": "The Pi is busy. Try again in a minute."})
        try:
            n = int(self.headers.get("Content-Length", ""))
            if not 0 < n <= ride_strava.BODY: return self.answer(413, {"error": "That ride is too large."})
            self.answer(200, strava.handle(json.loads(self.rfile.read(n))))
        except ride_strava.Problem as e: self.answer(502, {"error": str(e)})
        except (ValueError, TypeError, KeyError, OverflowError, RecursionError): self.answer(400, {"error": "bad request"})
        finally: uploads.release()

    def log_message(self, *a): pass  # group codes are secrets, so requests aren't logged


def settle_strava():
    """Acts on Strava's notices as they come; one Strava couldn't confirm is tried again."""
    while True:
        strava.wake.clear()
        try: strava.process()
        except Exception as e: print("Strava notice failed:", type(e).__name__, flush=True)
        strava.wake.wait(ride_strava.AGAIN)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else PORT
    s = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    s.daemon_threads = True
    if strava: threading.Thread(target=settle_strava, daemon=True).start()
    print("Ride server on port %d" % port, flush=True)
    s.serve_forever()
