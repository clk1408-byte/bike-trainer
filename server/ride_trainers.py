"""Which trainers people have ridden with: one readable line per ride, or per connection that failed. Never who:
no name, no group, no address. The app writes here; nothing can be read over the internet."""
import json
import os
import re
import threading
import time

PATH, BODY, DAY, FILE = "/trainer", 800, 300, 2_000_000   # longest report, most lines a day, biggest file
FAILED = {"no-bluetooth": "this browser can't use Bluetooth", "bluetooth-off": "Bluetooth was off or not allowed", "not-picked": "no trainer was picked",
          "connect-failed": "a trainer was picked, but the connection failed", "no-control": "connected, but the app can't control it", "no-watts": "connected, but no watts arrived"}
RESISTANCE = {"confirmed": "trainer confirmed", "sent": "sent, no answer", "refused": "trainer refused"}


def word(v, n):
    """plain text only, and no separators"""
    return "".join(c for c in str(v or "") if c.isprintable() and c != "|")[:n].strip()


def model(v):
    """the name the trainer sends, without its owner's name or its serial number"""
    s = re.sub(r"\S+['’]s\b\s*", "", word(v, 60))
    return re.sub(r"[ _#:-]+(?=[0-9A-Fa-f]*[0-9])[0-9A-Fa-f]{3,}(?![0-9A-Za-z])", "", s)[:40].strip()


def number(v, hi):
    return max(0, min(hi, int(v))) if isinstance(v, (int, float)) and v == v else 0


def line(j, today):
    if not isinstance(j, dict) or j.get("result") not in {"rode", *FAILED}: raise ValueError("report")
    yes = lambda k: "yes" if j.get(k) else "no"
    name = model(j.get("model")) or "no trainer"
    kind = j.get("kind") if j.get("kind") in ("Tacx", "FTMS", "Wahoo") else ""
    parts = [today, "rode %d min" % number(j.get("mins"), 1000) if j["result"] == "rode" else "FAILED: " + FAILED[j["result"]], name + (" (%s)" % kind if kind else "")]
    if j["result"] == "rode":
        parts += ["watts %s, cadence %s, speed %s, resistance %s" % (yes("watts"), yes("cadence"), yes("speed"), RESISTANCE.get(j.get("resistance"), "not used")), "dropouts %d" % number(j.get("drops"), 999)]
    parts += [", ".join(x for x in (word(j.get("device"), 10), word(j.get("system"), 30)) if x), "app " + (word(j.get("app"), 24) or "?")]
    return " | ".join(parts)


class Log:
    def __init__(self, path=None):
        self.path, self.lock, self.day, self.n = path, threading.Lock(), "", 0

    @classmethod
    def load(cls):
        d = os.environ.get("STATE_DIRECTORY", "").split(":")[0]
        return cls(os.path.join(d, "trainers.log") if d else None)

    def add(self, body, today=None):
        """False when today's or the file's room is used up."""
        today = today or time.strftime("%Y-%m-%d")
        text = line(json.loads(body), today)
        with self.lock:
            if today != self.day: self.day, self.n = today, 0
            if self.n >= DAY or not self.path or (os.path.exists(self.path) and os.path.getsize(self.path) >= FILE): return False
            with open(self.path, "a", encoding="utf-8") as f: f.write(text + "\n")
            self.n += 1
        return True
