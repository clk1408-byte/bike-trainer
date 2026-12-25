# Adding a new ride (Canada)

**S** = a script does it. **J** = needs a person or a chat to judge. No distances are typed in anywhere: places are lat/lon.

| # | Step | |
|---|---|---|
| 1 | **Check the .gpx.** Is it the real course, in the right direction, with every lap and turn? Compare it with the organiser's map | J |
| 2 | **Copy a settings file** in `rides/` to `rides/NAME.json`. Fill in name, `line.gpx`, `length_km` (measured or official). Leave `turnarounds`, `against_traffic` and `accepted` empty. Run `python ride_settings.py rides/NAME.json` | S + J |
| 3 | **Download the data** into `ride-data\NAME\`: map and photos with `pull_all.py`, laser scan, satellite and crops with `extras.py`. Both name the three first rides in a list (`RIDES` in `extras.py`; `TITLES`, the look-around places and the list in `main` in `pull_all.py`), so add the new one there first. Needs the owner's laptop and go-ahead; the laser scan takes hours | S |
| 4 | **Build:** `python make_package.py rides/NAME.json ride-data\NAME OUT` | S |
| 5 | **Read what the course step prints.** It lists U-turns found in the .gpx, stops where no legal way exists, and shows the length | J |
| 6 | **Fill in the settings:** real U-turns, roads closed on race day (`against_traffic`), a path at the very start or finish (`line.ends_on_path`). If the length must be exact, put `fit_length` on the turn that may move. Then `--from line` again | J |
| 7 | **Read `NAME-report.txt`.** Look at each fault in the scan or a photo. Fix the settings, or list the place under `accepted` with the reason. Never accept one without looking | J |
| 8 | **Photo notes:** signs, building colours, road surface, markings. No photo means no sign: leave it blank rather than invent | J |
| 9 | **Hand over** the three zips and the 2 km roads file. Raise `version` each time the course changes | S |
| 10 | **In the app:** pick theme and season, pack the ride, run the app's own tests, look at every turn, bridge and roundabout | J |

## What the build does
1. Follows the .gpx over the mapped roads, the right way round roundabouts and one-ways.
2. Finds the asphalt in the 1 m scan (it is far smoother than grass or gravel) and puts the line in its middle, even where the map is metres off.
3. Makes ground, buildings, trees, water, hills, road edges, streams, crossings and roundabouts.
4. Runs `check_course.py` and writes the zips and the report.

Time, not counting downloads: about 3 minutes for 21 km, 20 to 30 for 90 km.

## Where it does not work by itself
- **Outside Canada.** Ground, crops and heights come from Canadian files. Steps 1, 2 and 5 to 10 still hold; Bolivia shows the other way.
- **No 1 m scan.** The road can't be found in the ground, so the line stays on the map.
- **Wide asphalt:** parking lots, junctions, two carriageways side by side. The line is carried over from the road before and after. Look at these.
- **Bridges and tunnels.** Bridge decks are measured and smoothed; look at each one. Tunnels are not handled.
- **Changes since the scan or the map:** new roads, new roundabouts, roadworks.
