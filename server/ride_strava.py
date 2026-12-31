"""Strava uploads for phones and laptops: keeps the Strava app's key on this Pi, so nobody else needs it.

Set up with "sudo bash install.sh strava". Anyone with the app may sign in; Strava itself limits how many people.
POST /strava  {"do": "info" | "connect" | "upload" | "check" | "disconnect", "rider": <the device's own random secret>, ...}
A device reaches only the sign-in saved under its own secret, and Strava's passes never leave the Pi.
Older apps send /strava/<group code>, which only takes the group given at setup.
Kept on disk: each rider's Strava permission, nothing else about them. A ride only passes through.
Once a week each permission is tried, and one the rider has taken away inside Strava is deleted (sweep)."""
import base64
import binascii
import hashlib
import hmac
import json
import os
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

BODY, RIDERS = 4_000_000, 100  # devices; Strava counts the people
WEEK = 7 * 86400
TRIES = 30  # sign-ins in 15 minutes, so nobody can use up Strava's allowance with made-up ones
SITE = os.environ.get("STRAVA_SITE", "https://www.strava.com")  # changed only by the tests


class Problem(Exception): pass


class Strava:
    def __init__(self, config, state):
        self.config, self.path, self.lock = config, os.path.join(state, "strava.json"), threading.RLock()
        self.tries = []
        try:
            with open(self.path) as f: self.riders = json.load(f)
        except FileNotFoundError: self.riders = {}
        named = [r for r in self.riders.values() if r.pop("name", None) is not None]  # kept by older versions
        if named: self.save()

    @staticmethod
    def load():
        """None when it hasn't been set up."""
        try:
            with open(os.path.join(os.environ["CREDENTIALS_DIRECTORY"], "strava")) as f: c = json.load(f)
            return Strava({k: str(c[k]) for k in ("id", "secret", "group")}, os.environ["STATE_DIRECTORY"].split(":")[0])
        except (KeyError, OSError, ValueError) as e:
            if not isinstance(e, (KeyError, FileNotFoundError)): print("Strava setup can't be read:", type(e).__name__, flush=True)
            return None

    def allowed(self, code): return hmac.compare_digest(code, self.config["group"])

    def save(self):
        t = self.path + ".new"
        with open(os.open(t, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as f: json.dump(self.riders, f); f.flush(); os.fsync(f.fileno())
        os.replace(t, self.path)

    def call(self, path, data=None, headers=None):
        r = urllib.request.Request(SITE + path, data, headers or {})
        try:
            with urllib.request.urlopen(r, timeout=40) as a: return a.status, json.loads(a.read(1_000_000) or b"{}")
        except urllib.error.HTTPError as e:
            try: j = json.loads(e.read(100_000) or b"{}")
            except ValueError: j = {}
            return e.code, j if isinstance(j, dict) else {}
        except (OSError, ValueError): raise Problem("The Pi can't reach Strava right now.")

    def grant(self, who=None, **more):
        s, j = self.call("/api/v3/oauth/token", urllib.parse.urlencode({"client_id": self.config["id"], "client_secret": self.config["secret"], **more}).encode())
        if s == 429: raise Problem("Strava is busy. Try again in 15 minutes.")
        if s >= 500: raise Problem("Strava isn't answering properly. Try again later.")
        # a wrong Client ID or Secret refuses everybody: that must never look like riders taking their permission away
        if any(isinstance(e, dict) and e.get("resource") == "Application" for e in j.get("errors") or []): raise Problem("Strava didn't accept the app's key. Check the Client ID and Secret on the Pi.")
        if s not in (200, 400, 401): raise Problem("Strava isn't answering properly. Try again later.")
        if s != 200 or not j.get("access_token") or not j.get("refresh_token"): return None
        if who is not None: who["name"] = str((j.get("athlete") or {}).get("firstname", ""))[:40]
        return {"access": str(j["access_token"]), "refresh": str(j["refresh_token"]), "expires": int(j.get("expires_at", 0)), "checked": int(time.time())}

    def token(self, key):
        with self.lock:
            r = self.riders.get(key)
            if not r: raise Problem("Connect Strava first.")
            if r["expires"] < time.time() + 300:
                g = self.grant(grant_type="refresh_token", refresh_token=r["refresh"])
                if not g:
                    del self.riders[key]; self.save()
                    raise Problem("Strava's permission has ended. Connect Strava again.")
                self.riders[key] = r = g; self.save()
            return {"Authorization": "Bearer " + r["access"]}

    def sweep(self, now=None):
        """Strava wants a rider who removed the app there deleted within 30 days: renewing the pass shows who did."""
        now = time.time() if now is None else now
        for key in list(self.riders):
            with self.lock:
                r = self.riders.get(key)
                if not r or r.get("checked", 0) > now - WEEK: continue
                try: g = self.grant(grant_type="refresh_token", refresh_token=r["refresh"])
                except Problem as e:
                    print("Strava check put off:", e, flush=True); return
                if g: self.riders[key] = dict(g, checked=int(now))
                else: del self.riders[key]
                self.save()

    def handle(self, j):
        if not isinstance(j, dict) or not re.fullmatch(r"[0-9a-f]{32}", str(j.get("rider"))): raise ValueError("rider")
        key, do = hashlib.sha256(j["rider"].encode()).hexdigest(), j.get("do")
        if do == "info": return {"client": self.config["id"], "connected": key in self.riders, "name": ""}
        if do == "connect":
            with self.lock:
                if key not in self.riders and len(self.riders) >= RIDERS: raise Problem("The Pi has no room for another sign-in.")
                now = time.monotonic(); self.tries = [t for t in self.tries if now - t < 900]
                if len(self.tries) >= TRIES: raise Problem("Too many sign-ins just now. Try again in 15 minutes.")
                self.tries.append(now)
            who = {}
            g = self.grant(who, grant_type="authorization_code", code=str(j.get("code"))[:200])
            if not g: raise Problem("Strava didn't accept the sign-in. Try Connect again. If it keeps failing, check the Client ID and Secret on the Pi.")
            with self.lock: self.riders[key] = g; self.save()
            return {"connected": True, "name": who.get("name", "")}  # the device may show it; the Pi doesn't keep it
        if do == "forget":  # "Delete my data": Strava is told to end the permission too, not only forgotten here
            with self.lock:
                if key in self.riders:
                    try:
                        if self.call("/oauth/deauthorize", b"", self.token(key))[0] not in (200, 401): raise Problem("Strava isn't answering properly. Try again later.")
                    except Problem as e:
                        if key in self.riders: raise  # Strava or the network is down: try again later
                    self.riders.pop(key, None); self.save()
            return {"connected": False}
        if do == "disconnect":
            with self.lock:
                if self.riders.pop(key, None): self.save()
            return {"connected": False}
        if do == "upload":
            try: fit = base64.b64decode(str(j.get("fit")), validate=True)
            except binascii.Error: raise ValueError("fit")
            if len(fit) < 30 or fit[8:12] != b".FIT": raise ValueError("fit")
            name, start = "".join(c for c in str(j.get("name", "")) if c.isprintable())[:100] or "Indoor ride", int(j["start"])
            b, h, q = "bike" + os.urandom(12).hex(), self.token(key), []
            for k, v in (("data_type", "fit"), ("name", name), ("trainer", "1"), ("external_id", "bike-%d.fit" % start)):
                q.append(('--%s\r\nContent-Disposition: form-data; name="%s"\r\n\r\n%s\r\n' % (b, k, v)).encode())
            q.append(('--%s\r\nContent-Disposition: form-data; name="file"; filename="bike-%d.fit"\r\nContent-Type: application/octet-stream\r\n\r\n' % (b, start)).encode() + fit + ("\r\n--%s--\r\n" % b).encode())
            return self.result(key, *self.call("/api/v3/uploads", b"".join(q), {**h, "Content-Type": "multipart/form-data; boundary=" + b}))
        if do == "check": return self.result(key, *self.call("/api/v3/uploads/%d" % int(j["upload"]), None, self.token(key)))
        raise ValueError("do")

    def result(self, key, status, j):
        if status == 401:
            with self.lock:
                if key in self.riders: self.riders[key]["expires"] = 0; self.save()  # ask for a new pass next time
            raise Problem("Strava refused the sign-in. Try again, or connect Strava again.")
        if status == 429: raise Problem("Strava is busy. Try again in 15 minutes.")
        if j.get("activity_id"): return {"activity": str(j["activity_id"])}
        e = j.get("error")
        if e:
            m = re.search(r"duplicate of.*?(\d{6,})", str(e))
            if m: return {"activity": m.group(1)}  # it was there already
            raise Problem("Strava: " + re.sub(r"<[^>]+>", "", str(e))[:200])
        if status >= 400 or not (j.get("id_str") or j.get("id")): raise Problem("Strava refused the ride (%d)." % status)
        return {"upload": str(j.get("id_str") or j["id"])}
