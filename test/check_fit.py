"""Decodes the sample ride with an independent FIT decoder and checks what Strava will read."""
import sys
import fitdecode

msgs = {}
with fitdecode.FitReader(sys.argv[1], check_crc=fitdecode.CrcCheck.ENABLED) as fit:
    for f in fit:
        if isinstance(f, fitdecode.FitDataMessage):
            msgs.setdefault(f.name, []).append(f)

def val(f, *names):
    for n in names:
        if f.has_field(n) and f.get_value(n) is not None:
            return f.get_value(n)

fails = 0
def check(what, got, ok):
    global fails
    fails += not ok
    if not ok: print("FAIL", what, "got", got)

s = msgs["session"][0]
T = 1680
check("sport", val(s, "sport"), val(s, "sport") == "cycling")
check("sub sport", val(s, "sub_sport"), val(s, "sub_sport") == "indoor_cycling")
check("moving", val(s, "total_timer_time"), val(s, "total_timer_time") == T)
check("elapsed", val(s, "total_elapsed_time"), val(s, "total_elapsed_time") == T + 60)
check("distance", val(s, "total_distance"), abs(val(s, "total_distance") - T * 30 / 3.6) < 1)
check("max power", val(s, "max_power"), val(s, "max_power") == 240)
check("avg power", val(s, "avg_power"), 220 < val(s, "avg_power") < 240)
check("np", val(s, "normalized_power"), val(s, "normalized_power") >= val(s, "avg_power") - 1)
check("ftp", val(s, "threshold_power"), val(s, "threshold_power") == 250)
check("cadence", val(s, "avg_cadence"), val(s, "avg_cadence") == 85)
check("hr", val(s, "avg_heart_rate"), val(s, "avg_heart_rate") == 130)
check("work", val(s, "total_work"), abs(val(s, "total_work") - val(s, "avg_power") * T) < 2000)
check("laps in session", val(s, "num_laps"), val(s, "num_laps") == 7)
laps = msgs["lap"]
check("laps", len(laps), len(laps) == 7)
check("lap time", sum(val(l, "total_timer_time") for l in laps), sum(val(l, "total_timer_time") for l in laps) == T)
check("test lap", val(laps[5], "avg_power"), val(laps[5], "avg_power") == 240 and val(laps[5], "total_timer_time") == 1200)
r = msgs["record"]
check("records", len(r), len(r) == T)
check("record power", val(r[70], "power"), val(r[70], "power") == 225)
check("record cadence", val(r[70], "cadence"), val(r[70], "cadence") == 85)
check("missing hr", val(r[7], "heart_rate"), val(r[7], "heart_rate") is None)
ev = [(val(e, "event"), val(e, "event_type")) for e in msgs["event"]]
check("pause", ev, ev.count(("timer", "stop_all")) == 2 and ev.count(("timer", "start")) == 2)
print("Strava file: all checks passed" if not fails else "%d failed" % fails)
sys.exit(bool(fails))
