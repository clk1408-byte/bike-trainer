# Data for a ride in the Netherlands

Folders come from the environment: `NL_RAW` (downloads), `NL_DATA` (satellite pictures), `NL_OUT` (the package). Run in this folder, in this order:

| Step | What it makes |
|---|---|
| `ground.py` | Ground in 1, 2 and 8 m squares, trees, far land |
| `houses.py` | Which houses can be seen from the route, their age, use and height |
| `town.py` | One block per square: streets, water, houses, bridges, quays, boats, parked cars, lampposts |
| `course.py` | The middle of the path, its width, surface and height, and where the rider keeps |
| `lanes.py` | The streets, rails and canals beside the path that cars, trams, trains and boats follow |

Then `tools/build_ride.py <ride> <folder>` and `tools/build.sh`. The build ends with `bed.py`, which notes how far the streets beside the path lie level with it (`dutch.bed` in the ride file); it can be run again on its own.

What `NL_RAW` holds: `line.pkl` (the course, a point every 5 m in EPSG:25831, and the OpenStreetMap way of each point), `osm.pkl`, `ahn/` (AHN ground and surface at 0.5, 4 and 20 m), `bgt_<kind>.pkl` (BGT shapes that are valid today: leave out what has an `eindRegistratie`, or old and new shapes lie on top of each other), `pand.parquet` and `lod13.parquet` (3DBAG). It is about 700 MB and not in the repository.
