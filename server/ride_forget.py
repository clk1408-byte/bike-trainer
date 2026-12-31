"""For the Pi's owner, when somebody asks by email to be deleted:

    sudo python3 /opt/ride-server/ride_forget.py "their rider name, or their name on Strava"

It shows what it found and asks before deleting. Covers both leaderboards, the lap summaries, the Strava sign-in and the ride record kept under it.
The Pi keeps no Strava names, so it asks Strava who each sign-in belongs to. The trainer list has no names."""
import json
import os
import subprocess
import sys

import ride_board
import ride_strava
import ride_world

STATE, CONFIG = "/var/lib/private/ride-server", "/etc/ride-server/strava.json"


def forget(who, state, strava, ask):
    """Returns what was deleted, in words to send to the person."""
    who, done = who.strip().casefold(), []
    same = lambda n: str(n).casefold() == who

    def load(name):
        try:
            with open(os.path.join(state, name), encoding="utf-8") as f: return json.load(f)
        except FileNotFoundError: return None

    world, board = load("world.json"), load("board.json")
    for label, data, boards in (("shared leaderboard", world, (world or {}).get("courses", {})),
                                ("group leaderboard", board, {k: v for c in (board or {}).values() for k, v in c.items()})):
        found = [(course, riders, i) for course, riders in boards.items() for i, r in riders.items() if same(r.get("name"))]
        if found and ask("%s: %d entries (%s). Delete?" % (label, len(found), ", ".join(sorted({c for c, _, _ in found})))):
            for _, riders, i in found: riders.pop(i, None)
            path = os.path.join(state, "world.json" if data is world else "board.json")
            with open(path, "w", encoding="utf-8") as f: json.dump(data, f, ensure_ascii=False)
            done.append("%d %s entries" % (len(found), label))
    laps = ride_board.Laps(os.path.join(state, "laps.log"))
    ids = {}
    for p in (laps.path, laps.path + ".old"):
        if os.path.exists(p):
            with open(p, encoding="utf-8") as f:
                for l in f:
                    j = json.loads(l)
                    if same(j.get("name")): ids[j["id"]] = ids.get(j["id"], 0) + 1
    if ids and ask("lap summaries: %d from %d device(s). Delete?" % (sum(ids.values()), len(ids))):
        for i in ids: ride_board.forget_lines(laps, i)
        done.append("%d lap summaries" % sum(ids.values()))
    for key in list(strava.riders if strava else ()):
        try:
            h = strava.token(key)
            status, a = strava.call("/api/v3/athlete", None, h)
        except ride_strava.Problem as e:
            print("A Strava sign-in couldn't be checked:", e); continue
        first, full = str(a.get("firstname", "")), ("%s %s" % (a.get("firstname", ""), a.get("lastname", ""))).strip()
        if status == 200 and (same(first) or same(full)) and ask("Strava sign-in of %s. Delete?" % full):
            strava.call("/oauth/deauthorize", b"", h)
            strava.history.remove(str(a.get("id")))
            strava.riders.pop(key, None); strava.save()
            done.append("the Strava sign-in and ride record")
    return done


def main():
    if len(sys.argv) != 2: return print(__doc__)
    strava = None
    subprocess.run(["systemctl", "stop", "ride-server"], check=True)  # it holds these files in memory
    try:
        if os.path.exists(CONFIG):
            with open(CONFIG) as f: strava = ride_strava.Strava({k: str(v) for k, v in json.load(f).items()}, STATE)
        done = forget(sys.argv[1], STATE, strava, lambda q: input(q + " [y/N] ").strip().lower() == "y")
        print("Deleted: " + ", ".join(done) + "." if done else "Nothing was deleted.")
    finally:
        owner = os.stat(STATE)
        for n in os.listdir(STATE): os.chown(os.path.join(STATE, n), owner.st_uid, owner.st_gid)  # written as root above
        subprocess.run(["systemctl", "start", "ride-server"], check=True)


if __name__ == "__main__":
    main()
