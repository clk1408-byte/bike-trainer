"""Strava uploads for phones and laptops: keeps the Strava app's key on this Pi, so nobody else needs it.

Set up with "sudo bash install.sh strava". Anyone with the app may sign in; Strava itself limits how many people.
POST /strava  {"do": "info" | "connect" | "upload" | "check" | "disconnect" | "history" | "history_off", "rider": <the device's own random secret>, ...}
A device reaches only the sign-in saved under its own secret, and Strava's passes never leave the Pi.
Older apps send /strava/<group code>, which only takes the group given at setup.
Kept on disk: each rider's Strava permission and Strava ID number. A ride sent to Strava only passes through.
For a rider who says yes, also a short record of their rides (ride_history.py), deleted on "history_off", on "Delete my data",
and when Strava lets us know the app was removed there. Disconnecting keeps the record for next time: the sign-in is then
marked "off", which no upload or record request can use. It stays so "Delete my data" still works.

Strava lets us know in two ways, and the Pi doesn't ask it otherwise:
- its notice (a webhook), registered by install.sh: python3 ride_strava.py register <config> https://live.gpxrideworld.com/strava-hook
  Strava refuses an address on port 8443 ("PushSubscription, bad, request"), so the Worker there passes it on to /strava-hook here.
  The notice isn't signed, so one renewal of the rider's pass confirms it before anything is deleted (confirm);
- a refusal of the rider's pass during normal use, such as an upload."""
import base64
import binascii
import hashlib
import hmac
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

import ride_history

BODY, RIDERS = 4_000_000, 100  # devices; Strava counts the people
AGAIN = 600  # seconds between tries to confirm a notice about one rider, so made-up notices cost Strava little
TRIES = 30  # sign-ins in 15 minutes, so nobody can use up Strava's allowance with made-up ones
PASSES, PASS = 200, 300  # one-time passes waiting for the shared history, and the seconds each is good for
CLOUD = os.environ.get("CLOUD", "https://live.gpxrideworld.com")  # the shared history (live/account.js); changed only by the tests
SITE = os.environ.get("STRAVA_SITE", "https://www.strava.com")  # changed only by the tests


class Problem(Exception): pass


class Strava:
    def __init__(self, config, state):
        self.config, self.path, self.lock = config, os.path.join(state, "strava.json"), threading.RLock()
        self.tries, self.wake, self.asked = [], threading.Event(), {}
        self.waiting = os.path.join(state, "notices.json")  # notices not yet settled, so a restart loses none
        try:
            with open(self.waiting) as f: self.notices = set(json.load(f))
        except (OSError, ValueError, TypeError): self.notices = set()
        self.history = ride_history.History(state)
        # The shared history in Cloudflare (live/account.js): who has one, and whose must still be erased there
        self.shared, self.passes = os.path.join(state, "cloud.json"), {}
        try:
            with open(self.shared) as f: c = json.load(f)
        except FileNotFoundError: c = {}
        self.cloud, self.gone = set(c.get("has", [])), set(c.get("gone", []))
        self.history.removed = self.erase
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
        if who is not None: who["name"], who["id"] = str((j.get("athlete") or {}).get("firstname", ""))[:40], str((j.get("athlete") or {}).get("id") or "")
        return {"access": str(j["access_token"]), "refresh": str(j["refresh_token"]), "expires": int(j.get("expires_at", 0)), "checked": int(time.time())}

    def keep_cloud(self):
        with open(os.open(self.shared + ".new", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as f:
            json.dump({"has": sorted(self.cloud), "gone": sorted(self.gone)}, f)
        os.replace(self.shared + ".new", self.shared)

    def holds(self, a):
        """Is anything kept about rider a, here or in the shared history? Then a sign-in is kept, so that their record can be deleted."""
        return a in self.cloud or self.history.has(a)

    def erase(self, a):
        """Whatever deletes a rider's record here deletes the shared one too: noted, and passed on by process()."""
        with self.lock:
            if a not in self.cloud: return
            self.cloud.discard(a); self.gone.add(a); self.keep_cloud(); self.asked.pop("gone " + a, None)  # told at once
        self.wake.set()

    def tell(self, a):
        """Asks the shared history to erase rider a. It checks back with "cloud_gone" before it does."""
        r = urllib.request.Request(CLOUD + "/account/gone", json.dumps({"athlete": a}).encode(), {"Content-Type": "text/plain", "User-Agent": "ride-server"})
        try:
            with urllib.request.urlopen(r, timeout=40) as f: done = json.load(f).get("erased") is True
        except (OSError, ValueError, AttributeError): return False
        if done:
            with self.lock: self.gone.discard(a); self.keep_cloud()
        return done

    def token(self, key):
        with self.lock:
            r = self.riders.get(key)
            if not r: raise Problem("Connect Strava first.")
            if r["expires"] < time.time() + 300:
                g = self.grant(grant_type="refresh_token", refresh_token=r["refresh"])
                if not g:  # Strava letting us know
                    a = r.get("athlete")
                    self.drop(key)
                    if a: self.confirm(a)  # the rider's other devices too
                    raise Problem("Strava's permission has ended. Connect Strava again.")
                self.renew(key, g)
                r = self.riders[key]
            return {"Authorization": "Bearer " + r["access"]}

    def renew(self, key, g):
        """A new pass for the same rider."""
        old = self.riders[key]
        self.riders[key] = dict(g, **{k: old[k] for k in ("athlete", "off") if k in old})
        self.save()

    def drop(self, key):
        """For a sign-in Strava has ended. With the last one of a rider goes their ride record."""
        with self.lock:
            r = self.riders.get(key)
            if r is None: return
            a = r.get("athlete")
            if a and not any(o.get("athlete") == a for k, o in self.riders.items() if k != key): self.history.remove(a)
            del self.riders[key]; self.save()

    def disconnect(self, key):
        """The rider stops this device. A ride record waits for them; without one, nothing is kept."""
        with self.lock:
            r = self.riders.get(key)
            if r is None: return
            if "athlete" in r and self.holds(r["athlete"]): r["off"] = True
            else: del self.riders[key]
            self.save()

    def athlete(self, key):
        """The Strava ID behind a sign-in: the proof that a device may touch that rider's record."""
        with self.lock:
            r = self.riders.get(key)
            if not r: raise Problem("Connect Strava first.")
            if "athlete" not in r:
                status, a = self.call("/api/v3/athlete", None, self.token(key))
                if status == 401: self.riders[key]["expires"] = 0; self.save()
                if status != 200 or not a.get("id"): raise Problem("Strava isn't answering properly. Try again later.")
                self.riders[key]["athlete"] = str(a["id"]); self.save()
            return self.riders[key]["athlete"]

    def confirm(self, a):
        """Strava said, or showed, that rider a ended the permission: renewing a pass tells. If none of their passes renews,
        their sign-ins and ride record are deleted. False when Strava can't say just now."""
        with self.lock:
            mine = sorted((k for k, r in self.riders.items() if r.get("athlete") == a), key=lambda k: -self.riders[k].get("checked", 0))
            for k in mine:
                try: g = self.grant(grant_type="refresh_token", refresh_token=self.riders[k]["refresh"])
                except Problem as e:
                    print("Strava notice put off:", e, flush=True); return False
                if g:  # still allowed: a made-up or outdated notice
                    self.renew(k, g); return True
            if mine:
                self.history.remove(a)
                for k in mine: del self.riders[k]
                self.save()
            return True

    def notice(self, event):
        """Strava's webhook. Only "this rider removed the app" matters; news of activities is ignored and not kept."""
        if not isinstance(event, dict) or event.get("object_type") != "athlete": return
        if not isinstance(event.get("updates"), dict) or str(event["updates"].get("authorized")).lower() != "false": return
        a = str(event.get("owner_id"))
        with self.lock:
            if not any(r.get("athlete") in (a, None) for r in self.riders.values()): return  # nobody we hold
            self.notices.add(a); self.keep_notices()
        self.wake.set()

    def keep_notices(self):
        with open(os.open(self.waiting, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as f: json.dump(sorted(self.notices), f)

    def process(self, now=None):
        """Notes the Strava ID of sign-ins from older versions (a notice names only that), then settles waiting notices."""
        now = time.monotonic() if now is None else now
        for key in list(self.riders):
            if "athlete" not in self.riders.get(key, {"athlete": 0}):
                try: self.athlete(key)
                except Problem as e: print("Strava ID not noted yet:", e, flush=True)
        for a in list(self.gone):
            if now - self.asked.get("gone " + a, -AGAIN) < AGAIN: continue
            self.asked["gone " + a] = now
            self.tell(a)
        for a in list(self.notices):
            if now - self.asked.get(a, -AGAIN) < AGAIN: continue
            held = [r.get("athlete") for r in self.riders.values()]
            if a not in held and None in held: continue  # it may be one whose ID isn't noted yet
            self.asked[a] = now
            if self.confirm(a):
                with self.lock: self.notices.discard(a); self.keep_notices()

    def cloud_asks(self, j):
        """What the shared history asks: whose one-time pass this is, and whether a record really is to be erased."""
        with self.lock:
            if j.get("do") == "cloud_gone": return {"gone": str(j.get("athlete")) in self.gone}
            a, until = self.passes.pop(str(j.get("pass")), (None, 0))
            if not a or until < time.monotonic(): raise Problem("That pass has run out.")
            erase = a in self.gone  # deleted since, and not yet erased there: it is erased first
            self.gone.discard(a); self.cloud.add(a); self.keep_cloud()
            return {"athlete": a, "erase": erase, "rides": self.history.read().get(a, [])}

    def handle(self, j):
        if isinstance(j, dict) and j.get("do") in ("cloud_who", "cloud_gone"): return self.cloud_asks(j)  # from the shared history, not a device
        if not isinstance(j, dict) or not re.fullmatch(r"[0-9a-f]{32}", str(j.get("rider"))): raise ValueError("rider")
        key, do = hashlib.sha256(j["rider"].encode()).hexdigest(), j.get("do")
        off = self.riders.get(key, {}).get("off", False)
        if off and do in ("upload", "check", "history", "history_off", "cloud_pass"): raise Problem("Connect Strava first.")
        if do == "info": return {"client": self.config["id"], "connected": key in self.riders and not off, "name": "", "history": True}
        if do == "connect":
            with self.lock:
                if key not in self.riders and len(self.riders) >= RIDERS: raise Problem("The Pi has no room for another sign-in.")
                now = time.monotonic(); self.tries = [t for t in self.tries if now - t < 900]
                if len(self.tries) >= TRIES: raise Problem("Too many sign-ins just now. Try again in 15 minutes.")
                self.tries.append(now)
            who = {}
            g = self.grant(who, grant_type="authorization_code", code=str(j.get("code"))[:200])
            if not g: raise Problem("Strava didn't accept the sign-in. Try Connect again. If it keeps failing, check the Client ID and Secret on the Pi.")
            with self.lock:
                a = who.get("id")
                if a: g["athlete"] = a
                old = self.riders.get(key, {})
                was = old.get("athlete")
                if was not in (None, a) and self.holds(was) and not any(r.get("athlete") == was for k, r in self.riders.items() if k != key):
                    self.riders["kept-" + was] = dict(old, off=True)  # this device moved to another account: the old record waits too
                self.riders.pop("kept-" + a, None) if a else None
                self.riders[key] = g; self.save()
            return {"connected": True, "name": who.get("name", "")}  # the device may show it; the Pi doesn't keep it
        if do == "forget":  # "Delete my data": Strava is told to end the permission too, not only forgotten here
            with self.lock:
                if key in self.riders:
                    a = None
                    try:
                        a = self.athlete(key)
                        if self.call("/oauth/deauthorize", b"", self.token(key))[0] not in (200, 401): raise Problem("Strava isn't answering properly. Try again later.")
                    except Problem:
                        if key in self.riders: raise  # Strava or the network is down: try again later
                    if a:  # asked for: the record goes, and Strava has ended every device's sign-in for this account
                        self.history.remove(a)
                        for k in [k for k, r in self.riders.items() if r.get("athlete") == a]: del self.riders[k]
                    self.riders.pop(key, None); self.save()
            return {"connected": False}
        if do == "disconnect":
            self.disconnect(key)
            return {"connected": False}
        if do == "history": return {"saved": self.history.add(self.athlete(key), j.get("rides"))}
        if do == "cloud_pass":  # proof for the shared history that this device is signed in to this Strava account
            a = self.athlete(key)
            with self.lock:
                now = time.monotonic()
                self.passes = {k: v for k, v in self.passes.items() if v[1] > now}
                if len(self.passes) >= PASSES: raise Problem("The Pi is busy. Try again in a few minutes.")
                p = os.urandom(16).hex(); self.passes[p] = (a, now + PASS)
            return {"pass": p}
        if do == "history_off":
            with self.lock:
                a = self.athlete(key)
                self.history.remove(a)
            return {"saved": 0}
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
                if key in self.riders:
                    self.riders[key]["expires"] = 0; self.save()
                    self.token(key)  # renewing now tells whether the permission has ended, and says so if it has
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


def register(config, url):
    """Asks Strava to send its notices to url. An app has one address, so another one is replaced. Returns what happened."""
    s = Strava.__new__(Strava)  # only for talking to Strava: no files are touched
    key = {"client_id": config["id"], "client_secret": config["secret"]}
    token = hook_token(config["secret"])
    def refused(what, status, said):  # all of Strava's answer, with our secrets taken out in case it repeats them
        return Problem("%s (%d): %s" % (what, status, json.dumps(said, ensure_ascii=False).replace(config["secret"], "<secret>").replace(token, "<token>")[:2000]))
    status, got = s.call("/api/v3/push_subscriptions?" + urllib.parse.urlencode(key))
    if status != 200: raise refused("Strava didn't show the notice address", status, got)
    for old in got if isinstance(got, list) else []:
        if old.get("callback_url") == url: return "Strava already sends its notices here."
        r = urllib.request.Request(SITE + "/api/v3/push_subscriptions/%d?%s" % (int(old["id"]), urllib.parse.urlencode(key)), method="DELETE")
        try: urllib.request.urlopen(r, timeout=40).close()
        except urllib.error.HTTPError as e: raise refused("The old notice address couldn't be removed", e.code, e.read(5000).decode("utf-8", "replace"))
        except OSError: raise Problem("The old notice address couldn't be removed.")
    status, got = s.call("/api/v3/push_subscriptions", urllib.parse.urlencode(dict(key, callback_url=url, verify_token=token)).encode())
    if status not in (200, 201): raise refused("Strava didn't accept the notice address", status, got)
    return "Strava will send its notices to " + url


def hook_token(secret): return hmac.new(secret.encode(), b"strava-hook", hashlib.sha256).hexdigest()[:32]


if __name__ == "__main__":
    if len(sys.argv) != 4 or sys.argv[1] != "register": sys.exit("Use: ride_strava.py register <config file> <https address>")
    with open(sys.argv[2]) as f: c = json.load(f)
    try: print(register(c, sys.argv[3]))
    except Problem as e: sys.exit(str(e))
