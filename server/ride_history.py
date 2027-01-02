"""The ride record: for riders who connected Strava and said yes, what they have ridden, kept under their Strava ID.

A ride is its day, world, whether the world was finished, distance, climbing, riding time, and ride or run.
Nothing else is taken: no heart rate, weight, power, location, time of day or the rider's own route names.
The rides come from the app's own saved history, never from Strava. Nothing here is shown to anyone;
ride_strava.py decides who may add to or delete a record (only a device signed in to that Strava account)."""
import datetime
import json
import os
import re
import threading

RIDES, BATCH = 5000, 2000  # most rides kept for one rider, and most taken at once
# the app's worlds, by the names rides were saved under before the app sent the world's own id
NAMES = {
    "Amsterdam, Edam, Purmerend": "amsterdam", "Death Road, Bolivia": "bolivia", "Death Road, uphill": "bolivia-up",
    "Champlain Lookout": "champlain", "Frank Kenny Road": "frank-kenny", "Moraine Lake, Banff": "moraine",
    "Sir George-Étienne Cartier Parkway": "parkway", "Port de Pollença, Mallorca": "pollenca",
    "Mount Rushmore loop, South Dakota": "rushmore", "Mont-Tremblant triathlon course": "tremblant", "Mont-Tremblant 70.3": "tremblant",
    "Circuit Gilles Villeneuve": "villeneuve", "Velodrome race": "velodrome", "Panathenaic Stadium, Athens": "athens",
}


def world(ride, known):
    """The id of the world ridden; "other" for an imported route, "" for none. known(id): is it one of the app's courses."""
    key = re.sub(r"\.\d+$", "", str(ride.get("course") or ""))
    if key in NAMES.values() or re.fullmatch(r"[a-z][a-z0-9-]{1,30}", key) and not key.startswith(("own", "pack")) and known(key): return key
    name = str(ride.get("name") or "")
    return NAMES.get(name, "other" if name or key else "")


def clean(ride, known):
    """[day, world, finished, metres, metres climbed, seconds, run], or None for what isn't a ride."""
    if not isinstance(ride, dict): return None
    whole = lambda k, lo, hi: ride[k] if type(ride.get(k)) is int and lo <= ride[k] <= hi else None
    day, m, up, secs = str(ride.get("date")), whole("m", 0, 1_000_000), whole("up", 0, 30_000), whole("secs", 1, 360_000)
    try: datetime.date.fromisoformat(day)
    except ValueError: return None
    if not re.fullmatch(r"20\d\d-\d\d-\d\d", day) or m is None or up is None or secs is None: return None
    return [day, world(ride, known), int(ride.get("done") is True), m, up, secs, int(ride.get("run") is True)]


def merge(kept, new):
    """Adds the rides not there yet. The same history sent again, or from a second device, adds nothing:
    a ride is the same when world, distance, time and sport are, and the day is at most one apart (time zones)."""
    days = lambda r: datetime.date.fromisoformat(r[0]).toordinal()
    free = {}
    for r in kept: free.setdefault((r[3], r[5], r[6]), []).append(r)
    for r in sorted(new, key=lambda r: r[0]):
        near = [o for o in free.get((r[3], r[5], r[6]), []) if abs(days(o) - days(r)) <= 1 and (o[1] == r[1] or "other" in (o[1], r[1]))]
        if near:  # each kept ride answers for one sent ride, so two like rides on one device both stay
            o = min(near, key=lambda o: abs(days(o) - days(r)))
            free[(r[3], r[5], r[6])].remove(o)
            o[2], o[4] = max(o[2], r[2]), max(o[4], r[4])
            if o[1] == "other": o[1] = r[1]
        elif len(kept) < RIDES: kept.append(r)
    return kept


class History:
    def __init__(self, state, known=lambda key: False):
        self.path, self.lock, self.known = os.path.join(state, "history.json"), threading.Lock(), known
        self.removed = lambda athlete: None  # told of every record deleted, so that it goes elsewhere too

    def read(self):
        try:
            with open(self.path, encoding="utf-8") as f: return json.load(f)
        except FileNotFoundError: return {}  # a file that can't be read is never written over

    def write(self, data):
        t = self.path + ".new"
        with open(os.open(t, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w", encoding="utf-8") as f:
            json.dump(data, f, separators=(",", ":")); f.flush(); os.fsync(f.fileno())
        os.replace(t, self.path)

    def has(self, athlete):
        with self.lock: return athlete in self.read()

    def add(self, athlete, rides):
        """Returns how many rides the record holds now."""
        if not isinstance(rides, list) or len(rides) > BATCH: raise ValueError("rides")
        new = [c for c in (clean(r, self.known) for r in rides) if c]
        with self.lock:
            data = self.read()
            before = json.dumps(data.get(athlete))
            mine = merge(data.get(athlete, []), new)
            if mine and json.dumps(mine) != before:
                data[athlete] = mine; self.write(data)
            return len(mine)

    def remove(self, athlete):
        with self.lock:
            data = self.read()
            if data.pop(athlete, None) is not None: self.write(data)
        self.removed(athlete)
