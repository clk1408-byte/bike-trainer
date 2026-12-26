# Data for the ride in Mallorca

Folders come from the environment: `ML_RAW` (downloads) and `ML_OUT` (the package). Run in this folder, in this order:

| Step | What it makes | Time |
|---|---|---|
| `course.py` | The middle of the road, its width and height, turns, and which stretches are ridden both ways | seconds |
| `ground.py` | Ground in 1, 2 and 8 m squares, trees, palms, hills far away, how shallow the sea is | 4 minutes |
| `town.py` | One block per square: streets, houses, piers, boats, parked cars, walls, sunshades, café tables | 1 minute |
| `extra.py` | Names along the way, the delivery trucks that stand still, animals, kite surfers (it spoils where the odd trucks are) | seconds |

Then `tools/build_ride.py pollenca <folder>` and `tools/build.sh`. `ml.py` holds what they share, `land.py` the bare ground and the shore. `town.py` keeps `near.pkl` and `along.pkl` in `ML_OUT`: delete them when streets or walls should change.

What `ML_RAW` holds (about 20 MB, not in the repository): `route.gpx`, `match.pkl` (the OpenStreetMap way of each point), `osm.pkl` (nodes, ways, relations round the route), `building.parquet` and `place.parquet` (Overture), `chm_*.tif` (canopy height), `cop2.tif` and `cop3.tif` (Copernicus GLO-30), `wc0.tif` and `wc3.tif` (WorldCover).

How many trucks: `want` in `extra.py` is the distance between two that stand still, in town and outside; the ones that drive are in `traffic` in `tools/world_mallorca.js`. `test/web_mallorca.py` watches both ends: often enough, and never a crowd.
