# Draft rides

One command turns a route into a ride you can try: ground, road, trees, water, buildings, traffic, people, animals, season, and a report. It needs no Claude. Nothing in the app or its rides is changed.

## On a Windows PC
1. Install Python 3 from python.org (tick "Add to PATH"), and download this repository (Code, Download ZIP) and unpack it.
2. Drag a `.gpx` onto `tools\draft\draft.cmd`, or double-click it and type the name of a track.
3. Drag the new folder `drafts\NAME` onto `tools\draft\ride.cmd`. It opens in your browser; in Chrome or Edge you can connect the trainer and ride it.

The first run installs what it needs. A 20 km ride takes about 5 minutes; later runs are quicker, because downloads are kept in `drafts\.cache`.

## Command line
```
python tools/draft/draft.py ride.gpx --laps 2 --month autumn
python tools/draft/draft.py --track "Circuit Gilles Villeneuve" --near 45.505,-73.526 --laps 5
python tools/draft/draft.py --via "40.768,-73.981;40.797,-73.949;40.768,-73.981" --name "Central Park"
python tools/draft/preview.py drafts/NAME --pictures
```
Also `--reverse`, `--skip species,weather`, `--trees 80000` (if the drawing check says the ride is too heavy).

## What it writes
| File | What |
|---|---|
| `NAME-ride.json` | The ride, as the app's own ride pack |
| `report.md` | What is real, what is guessed, what is missing, landmarks worth building by hand |
| `scene.json` | Everything found, and where each thing came from |

## Sources
Each is its own file in `sources/`. One that fails or is skipped is named in the report and the ride is built without it. To add one, write the file and add its name to `sources/__init__.py`.

| File | From | For |
|---|---|---|
| `osm` | OpenStreetMap | roads, buildings, water, paths, bridges, power lines, guard rails, sights |
| `elevation` | Canada's 1 m laser scan; elsewhere Copernicus 30 m | ground and tree heights |
| `landcover` | ESA WorldCover | water, woods, far hills |
| `canopy` | Meta and WRI | tree heights where there is no scan |
| `buildings` | Overture Maps | buildings the map lacks |
| `satellite` | Sentinel-2 | how green the month is (report) |
| `population` | Meta settlement layer | how much traffic |
| `species` | iNaturalist, GBIF | animals beside the road, share of conifers |
| `weather` | Open-Meteo | usual sky, rain, snow (report; never wind) |
| `sun` | worked out here | height of the sun (report) |
| `landmarks` | OpenStreetMap, Wikidata | what to build by hand |

## Limits
- A draft rides on the laptop only; the app on the phone has no button for opening one. Making it one of the app's rides is separate work.
- Outside Canada the heights are coarse (30 m, roofs and tree tops count as ground), so climbs in towns and woods can be off.
- Tunnels are flattened, not drawn. Kerbs, real signs, painted markings and building looks are not made.
- `test_draft.py` checks the builder without downloading anything.
