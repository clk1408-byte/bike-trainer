# Mount Rushmore loop, South Dakota

- **Ground and road heights:** U.S. Geological Survey, 3D Elevation Program, 1 m ground model from the 2023 laser scan (public domain).
- **Trees:** Meta and World Resources Institute, High Resolution Canopy Height Maps, version 2, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Changed: every tree top became one tree.
- **Tree kinds:** contains modified Copernicus Sentinel data 2024.
- **Map data:** © OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright).

## The mountain
Four friends take the presidents' places, all with their consent. The mountain stands where the real one does and has its shape, from the same laser scan, enlarged about twice so the faces can be made out from the road; the heads are a little over twice the real height. The heads are modelled in code (`tools/carving`), as stone sculptures that follow the proportions of each face. No photo and no face measurement is in this repository. The camera zooms in on the faces for a moment as you ride past. The two parking garages at its foot are left out, as they would hide it.

## Life along the road
All drawn in code (`tools/world_hills.js`), no photo or outside model is used. The railway lies where the map has it: it is the line of the Black Hills Central Railroad between Keystone and Hill City. The engine and coaches are a general old steam train, without anybody's name or colours. How busy the road is, who walks where, and where the animals show up are guesses; deer, mountain goats, wild turkeys and chipmunks do live there.

## Measured
The line and height of the road, the ground, where the buildings stand, and the names of roads, shops and sights. Speed limits are from the map.

## Guessed
- Height, walls and roofs of the buildings: no roof data was available, so they follow from the size of each building.
- Exact trees: the canopy map is an estimate from satellite pictures.
- Width of the road, by stretch, and where the centre line is dashed.
- Where exactly the signs stand and what they look like.
- Bridges at five short gaps where the ground model has the bridge taken out.
