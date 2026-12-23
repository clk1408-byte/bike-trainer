# Bike Trainer

A personal Android app for a Tacx Neo 2T. It talks to the trainer directly over Bluetooth. No account; the internet is used only for Strava, when you ask.

ERG workouts in % of FTP, a 20-minute FTP test, free ride, heart-rate strap, crash-safe recording, Strava upload.

Install: open `apk/BikeTrainer.apk` on the phone and tap Download.

## How it works
- The trainer uses Tacx's "FE-C over BLE" service (`6e40fec1-…`): ANT+ fitness-equipment messages sent over Bluetooth. See `Fec.java`.
- Checksum: XOR of all the bytes before it. Tacx's guide says "sum", but the example in the same guide only works with XOR.
- `Plan.java`: workouts, written like `10:00@50-70 4x(8:00@85 3:00@48) 5:00@50` (% of FTP).
- `Erg.java`: eases the load in after a start or pause, and backs off if cadence collapses.
- `RideService.java`: connections, workout clock and recording, one line per second.
- `World.java`: speed and position on a virtual route, from watts and hills. It runs in the service, so a ride goes on with the screen off.
- `WorldView.java` + `assets/world/`: the 3D view (three.js, no internet). It draws; the service decides. `tools/make_world.py` builds the page from the "GPX Ride World" prototype; `tools/world_look.js` holds the textures (all drawn in code), trees, roadside and the lookout.
- Your own routes (.gpx, or a private .json ride pack with its map) are imported on the phone and stay there.
- `test/screens.sh` rides a simulated trainer in an emulator; pictures go to the `screens` branch.
- GitHub Actions tests and builds the app without Gradle and commits it to `apk/`.
- The signing key in `android/` is a public throwaway key for personal installs. Keep it, or updates won't install over the app.

## Credits
- Map data © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright) (`assets/world/champlain-map.json`).
- [three.js](https://threejs.org) r128, MIT licence.
