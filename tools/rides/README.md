# The rides

One command builds a ride: `tools/build_ride.py <ride> <data folder>`, then `tools/ride_versions.py` and `tools/build.sh`.

| File | What |
|---|---|
| `<ride>.json` | What a person decided. The fields are explained in the research chat's R2 page; `tools/ride_settings.py` checks them |
| `lines/<ride>.json` | The course, a point about every 5 m. Replace it with `tools/set_line.py`, never by hand |
| `scenes/<ride>.json` | Everything placed along the course: signs, fences, crops, road lines, lookouts, spectators |

**No distances.** A place is `"lat,lon>heading"`: the spot, and the way the course goes there, so out and back are told apart. `#2` means the second time in that direction. `start` and `end+5` are what they say. When the line changes, everything lands on it again.

The scan data is not in the repository (about 100 MB): `<data folder>/<ride>/scan`, `add`, `cross` and `notes.json`.

## High mountains

`theme: "rockies"` with a block `rocky` in the scene's `ride` turns on `tools/world_rockies.js`: `lakes` (`[x, z, radius, colour, height]`), `hotels`, `lodges`, `piles` (boulders), `docks` (`out`: canoes on the water, `by`: `[x, z, radius]` where they are, `red`: all of them red; none in winter or spring), `folk`, `buses`, `cars`, `closed` (`[from, to, "bus"]`: only shuttle buses drive there) and `rail` (a point every 25 m). `build.tile_base` in the settings is taken off every height in the scan's squares: they only hold heights up to 1,638 m. Everything that reads them adds it again.

## The block `app` in the settings

| Field | What |
|---|---|
| `edge_m` | Half the width of the road, when it is the same everywhere |
| `widths: "measured"` | Take the width from the road's edges in the scan. Needs `hwy` in the scene and the centre lines `rev` and `oneway` |
| `widths: 4.7` | A number: half the width, the same everywhere. Where the pavement opens out, the scene says so in `apron`: its outline (`fill`), the islands left open in it (`holes`) the painted lines on it (`white`, `yellow`) and the circle in which only those lines are drawn (`own`: middle and radius), in metres |
| `widths: "steps"` | Half the width by stretch: `wide` in the scene, a list of `[from, to, metres]` |
| `both_ways: "find"` | Find the stretches ridden there and back; otherwise `back` in the scene says them |
| `out_and_back` | The ride comes back along the same road: photo notes of the second half are seen from the other side |
| `tree_clear` | `[a, b, c]`: no trees within `a` m of the road's edge, and none with a crown under `c` m within `b` m of its middle (posts and wires) |
| `trees: "pines"` | Pine country: trees of unknown kind are pines, far woods are dark, the grass is dry |
| `buildings` | `plain`, `farm` or `town`: which look a building gets when no photo shows it |
| `infill` | `[share, a, b]`: smaller trees between the tall ones, `a` to `b` m from the road. For tree heights with a few metres to a pixel, which only show the tallest |
| `roads: "scene"` | Side roads come from the scene instead of the map |
| `crops`, `power_lines`, `overpasses`, `parking: "map"` | Take these from the data |
