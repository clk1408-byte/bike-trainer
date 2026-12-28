"""One file per kind of data. Each has NAME, CREDIT and fetch(ctx), which puts what it found in ctx.data[NAME] and returns one line about it.
A source that fails or is left out never stops the build: the report says so, and the ride is made without it.
To add one: write the file and put its name in ORDER."""
ORDER = ["osm", "elevation", "landcover", "canopy", "buildings", "satellite", "population", "species", "weather", "sun", "landmarks"]
