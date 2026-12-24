# R3: one command from .gpx to a finished Canadian ride

    python make_package.py rides/champlain.json ride-data\champlain out

Needs `numpy scipy shapely rasterio pyproj scikit-image`. Downloads nothing and writes only in the out folder. `--from STAGE` carries on after a change; `--from check` only runs the checker and makes the zips.

**In the out folder:** `RIDE-scan.zip`, `RIDE-additions.zip`, `RIDE-streams-crossings.zip`, `RIDE-roads-2km.json`, `RIDE-course.gpx`, `RIDE-report.txt`. Same formats as before.

**Where it starts.** From the app's own line (`line.file`) when that file sits beside the settings, otherwise from `line.gpx`. Only the scan package is made here; the app's `tools/build_ride.py` turns it into a ride.

**No distances are typed in.** Everything a person decided is in `ride.json`, as lat/lon. New optional fields:
| Field | What |
|---|---|
| `turnarounds[].fit_length` | this turn may slide along its road so that the total is `length_km` |
| `turnarounds[].join_m` | how far apart the two roads of a U-turn may be (45) |
| `line.ends_on_path` | the ride starts or stops on a path or in a parking lot |
| `build.flat_land` | no rock or bare slope in the far view (Frank Kenny) |
| `build.satellite_dates` | dates of the two pictures, for the credits |

**How the line is made.** The .gpx is matched to the mapped road network with one-way streets and roundabouts respected. Then the asphalt is found in the 1 m scan: it is several times smoother than grass or gravel. The line goes to its middle. `firm_width_m` in `course.json` is now the measured smooth width, so it is narrower than before where shoulders are gravel.
