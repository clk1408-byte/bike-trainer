"""Checks a virtual ride with hills in an independent FIT decoder."""
import sys
import fitdecode
s, r = None, []
with fitdecode.FitReader(sys.argv[1], check_crc=fitdecode.CrcCheck.ENABLED) as fit:
    for f in fit:
        if isinstance(f, fitdecode.FitDataMessage):
            if f.name == "session": s = f
            if f.name == "record": r.append(f)
alt = lambda f: f.get_value("enhanced_altitude") if f.has_field("enhanced_altitude") else f.get_value("altitude")
assert s.get_value("sub_sport") == "virtual_activity", s.get_value("sub_sport")
assert abs(s.get_value("total_ascent") - 100) <= 1, s.get_value("total_ascent")
assert abs(s.get_value("total_distance") - 2000) < 1
assert abs(alt(r[-1]) - 200) < .5 and alt(r[0]) < 101
print("Virtual ride file: all checks passed")
