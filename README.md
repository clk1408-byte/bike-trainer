# GPX Ride World

A free, open-source app for riding and running real roads indoors, on a smart trainer or treadmill, on an Android phone or a laptop. It is free to use, with no ads and no account. It talks to the trainer directly over Bluetooth. What leaves your device, and how to delete it, is on the app's [About page](https://gpxrideworld.com/about.html).

Trainers: Tacx (tested on a Neo 2T), and trainers with standard Bluetooth control (FTMS) or Wahoo's older control, such as the KICKR (tried on a real one). What else should work is on the About page.

ERG workouts in % of FTP, a 20-minute FTP test, free ride, heart-rate strap, crash-safe recording, Strava upload.

Install: open [the website](https://gpxrideworld.com/) on the phone and tap Get the Android app.

Update: when there is a new version, the home screen shows an Update button (also in Settings, "Check for updates"). It installs over the old one: never uninstall first, because that deletes your rides and settings. On the laptop the page renews itself when you open it, and Setup has the same button. `Updater.java` reads `apk/version.json`, which `android/build.sh` writes; `test/update.sh` tries a whole update in an emulator.

## Laptop version
https://gpxrideworld.com/ in Chrome or Edge on a computer with Bluetooth (Safari and Firefox can't reach a trainer). The same roads, workouts and group rides. Roads, settings and rides stay on the laptop, and it opens without internet after the first visit. Rides are saved as .fit files; with a Pi set up for it, they go to Strava by themselves (see Group rides).

- `web/core.js`: the Android classes again in JavaScript; `test/web_core.js` checks that both give the same answers.
- `web/ride.js`: Bluetooth, recording and the setup screen. It gives the 3D page the same `App` object as Android does.
- `tools/make_web.py` builds `docs/` from these and the app's 3D page (`tools/build.sh` runs both in order). GitHub Pages serves the repository; `index.html` in the root forwards to `docs/`.
- `test/web_extras.py` checks the title, the ride photos and the leaderboard.
- `test/web_page.py` rides it in Chrome with made-up trainers and two riders.

## How it works
- The trainer uses Tacx's "FE-C over BLE" service (`6e40fec1-…`): ANT+ fitness-equipment messages sent over Bluetooth. See `Fec.java`.
- Checksum: XOR of all the bytes before it. Tacx's guide says "sum", but the example in the same guide only works with XOR.
- `Plan.java`: workouts, written like `10:00@50-70 4x(8:00@85 3:00@48) 5:00@50` (% of FTP).
- `Erg.java`: eases the load in after a start or pause, and backs off if cadence collapses.
- `RideService.java`: connections, workout clock and recording, one line per second.
- `World.java`: speed and position on a virtual route, from watts and hills. It runs in the service, so a ride goes on with the screen off.
- `Roads.java`: the app carries one ride; the others are downloaded when first chosen, checked against the list `android/pack_rides.py` writes at build time, and kept in `files/roads`.
- `WorldView.java` + `assets/world/`: the 3D view (three.js, no internet). It draws; the service decides. `tools/make_world.py` puts the page together from `tools/world_page.html` and the parts it names (`tools/world_*.js`), without changing them; `tools/world_look.js` holds the textures (all drawn in code), trees, roadside and the lookout.
- `tools/world_airfield.js`: the aviation museum, the airfield and biplanes past the far turning place of the parkway.
- `tools/world_places.js`: the lookouts, rock cut, railway crossing and the riders' outfits.
- `tools/world_farm.js`: open farm roads: paved shoulders, standing crops, ditches, fences, signs, the level crossing. What stands where is in `tools/rides/scenes/`.
- `tools/world_ends.js`: the road and painted lines behind the start line and beyond the finish, so they don't stop at the rider. Drawn only: courses, lengths and leaderboards are unchanged.
- `tools/world_traffic.js`: cars and trucks on Frank Kenny Road.
- Mont-Tremblant triathlon course (`tremblant.json`, `tremblant-map.json`): the 2026 course, about 89 km, with two turnarounds (`turns`) and stretches ridden both ways (`back`). `dem` holds real ground heights every 120 m, `levels` the height of each piece of water, `runs` the ski runs (invented lines down the real slope). Hydro poles, building colours, signs and guardrails are guesses.
- Mont-Tremblant, Route 117 (`km` 13.8 to 18.1 and back at 49.8 to 54.0): two carriageways, rock cuts, guardrails, the exit and signs, from a scenery note (see `credits/tremblant.md`). `cliff` is a rock face, `barrier` a concrete wall; `fine` in the map file holds finer ground heights there.
- Ride photos: `photo()` in `tools/world_app.js`. The app takes a few by itself and there is a Photo button. The laptop keeps them with the ride; the phone puts them in the gallery (Pictures/GPX Ride World). Strava doesn't let small apps upload photos, so adding them there is done by hand.
- After a crash: the place on the route is written down with the ride (every second on the phone, every five on the laptop). Next time the app offers to continue there. A ride that was finished opens at the start line again.
- Drafting: a rider less than 12 m behind another saves up to 30% of the air drag, on the road (`World.ride`) and in the slope sent to the trainer (`World.load`). Off in the Options menu.
- Weight and air: your weight plus the bike's (18 lbs unless you change it in Settings, or on the laptop's home page). The air gets thinner with height (`World.air`), and the trainer is told the same air resistance as the road on the screen uses (`World.wind`). Too steep for your power at walking pace? You go on slower instead of stopping.
- Guided runs (`Plan.runLibrary`, the same in `web/core.js`): seven workouts whose speeds come from your 5 km time or a comfortable speed. The screen shows the speed and incline to set beside your own, with a 10 second warning before each change. You set the treadmill; the app only reads it.
- `Ghost.java`: the ghost rider. Riders only ever see the name Silvio. He is drawn like the other riders, with looks of his own (`KITS.ghost` in `tools/world_places.js`). On a free ride it comes up from behind after 10 to 40 minutes and rides 20 to 30 W above your average for one to two minutes; the next one comes at least an hour later. Beat it and the screen says so; otherwise nothing is said and it speeds up and rides out of sight. No shelter behind it. In a group everybody on the road sees the same one: the app of the first rider whose time has come moves it and sends it along as one more rider (id starting with 5117, outfit `ghost.<state>.<seconds left>`), so the server needs no change; it takes one of the 10 places, and doesn't come to a group of ten. Its watts follow the group's average, and whoever is ahead of it at the end has beaten it. On the laptop, `?ghost` at the end of the address brings the first one after 20 seconds. `tools/world_rival.js` shows it.
- Race mode, Mont-Tremblant only (Options): no drafting, no ghost, and a predicted finish time from your average watts so far (`World.toFinish`).
- `tools/world_crowd.js`: spectators on the Tremblant course: signs with the names of whoever is riding (from the app, never in this repository), cheering and cowbells made in the page. `lane` in a route file puts riders in the lane instead of on the shoulder.
- Velodrome race (`Track.java`, the same in `web/core.js`; drawn by `tools/world_velodrome.js`): a 250 m banked track made in code, 30 laps against seven riders as strong as your FTP. The crowd cheers at the start, the surges, the bell and the finish only.
- Sir George-Étienne Cartier Parkway, Ottawa (`parkway.json`): 14.9 km, out and back, as on a summer weekend when it is closed to cars. `tools/world_weekend.js` draws the cyclists, families, walkers, runners and inline skaters (they never slow the ride), and at both ends the sawhorses, signs and volunteers. A wide turn is `"w"` in `fine`; `apron` is the open pavement at the ends. What is measured and what is guessed: `credits/parkway.md`.
- Amsterdam, Edam, Purmerend (`amsterdam.json`): 40.6 km through the canals, over the IJ, the Waterland meadows, the Markermeer dike, Volendam and Edam. `tools/world_dutch.js` draws it, `tools/world_dutch_life.js` its traffic and animals; `tools/netherlands/` makes its data, and `tools/dutch_kit.py` packs it. The scan file has one more block per square (`d`: streets, water, houses, bridges, boats). What is measured and what is guessed: `credits/amsterdam.md`.
- Port de Pollença, Mallorca (`pollenca.json`): 34.7 km along the bay, through Alcúdia, up to the hermitage of La Victòria and back. `tools/world_mallorca.js` gives the town engine of `tools/world_dutch.js` its Mediterranean look (`dutch.med` in the ride file), the sea, the traffic and the plain brown delivery trucks this ride is about; `tools/mallorca/` makes its data. What is measured and what is guessed: `credits/pollenca.md`.
- Panathenaic Stadium, Athens: a flat 400 m track for running (`tools/world_stadium.js`). The Acropolis, Philopappos hill and Lycabettus beyond it are made from map and height data by `tools/make_athens.py` (`tools/world_athens.js`).
- Moraine Lake, Banff (`moraine.json`): 91 km from Castle Junction by the Bow Valley Parkway, the ski hill road, Lake Louise and Moraine Lake, and back. There is no laser scan of Banff: heights come from a 30 m model, trees from a canopy map. `tools/world_rockies.js` draws rock, snow, the blue lakes, the hotel and the canoes, a freight train by the river, and which vehicles drive where (only buses on Moraine Lake Road, as in real life). Its places are in `rocky` in the scene. What is measured and what is guessed: `credits/moraine.md`.
- Mount Rushmore loop, South Dakota (`rushmore.json`): 40.5 km from Keystone by Hill City and Highway 244. `tools/world_rushmore.js` shows the carved mountain (`tools/rides/carvings/rushmore.json`, made by `tools/carving`) and turns the camera to it where it comes into view. `tools/usa/fetch_convert.py` turns the open US files into what `make_package.py` reads. Measured and guessed: `credits/rushmore.md`.
- `tools/world_app.js`: the Options menu, the drafting sign, and riders going round each other.
- `tools/world_sound.js`: the sound of the place on every ride (engines, bikes, trams, trains, runners, animals, birds; on Death Road also drips, a waterfall and the odd stone under the tyres), nearly all real recordings (`tools/world_samples.js`, written by `tools/make_samples.py`; `credits/sounds.md`). `tools/world_hear.js` lists who is near enough to be heard; a new ride that uses the existing traffic, cyclists or people needs nothing more. Options, "Sound of the place" silences them. `test/web_sound.py` checks them.
- `tools/world_hills.js`: life along a ride through the hills (now Mount Rushmore): traffic in both directions that gives the rider room, people in the towns and at the viewpoints, a steam train on the railway beside the road, and animals. Where they may be is the `life` block of the ride's scene file. `test/web_hills.py` rides the course at three speeds and checks that nobody drives through anybody.
- `tools/world_surprise.js`: rare surprises during a ride. Reading it spoils them. Their sounds are made in the page; Options, "Extra sounds" silences them. `test/web_surprise.py` checks them without naming them.
- `Smart.java`: FTMS and Wahoo commands. FTMS is used when the trainer has it.
- Your own routes (.gpx, or a private .json ride pack with its map) are imported on the phone and stay there.
- `test/screens.sh` rides a simulated trainer in an emulator; pictures go to the `screens` branch.
- GitHub Actions tests and builds the app without Gradle and commits it to `apk/`.
- The app is signed with a private key kept in the GitHub secrets of the `release` environment (main only). Without it `android/build.sh` stops. Losing it ends updates, so the owner keeps a backup (`tools/make-signing-key.ps1` made both). `android/bike-trainer-sideload.p12` is the retired public key: keep it, phones with an older app need it to move to the new one.

## Open roads

Everyone riding the same route sees each other, on the road and on the map, with no group: friends pick a route and a time, and "Start together" counts down for those waiting at the start. Only between Start and Finish, on a real trainer, on a built-in route (never your own), and after the rider has been told once. It sends the name, outfit, route, position, speed and whether the pedals turn; no watts. Each rider can turn it off. The home page shows how many are riding or running now.

The server is `live/worker.js`, a Cloudflare Worker of its own (`gpxrideworld-live`, at live.gpxrideworld.com), apart from the website's. Deploy it from the `live` folder with `npx wrangler deploy`. Nothing is stored or logged. To switch it off for everyone, add the variable `LIVE` = `off` to the Worker in the Cloudflare dashboard: apps then ride as before. Groups joined earlier are the stand-in whenever it is off or can't be reached.

## Group rides
Phones and laptops send their place on the route to a small server once a second and get the others' back. It sees the name you typed, outfit, route, position, speed and watts; never heart rate. Positions stay in memory for 15 seconds and are never written to disk. Anyone with a group's invite link can join it. Up to 10 riders in a group, you included: as many as the Strava app may have.

On a Raspberry Pi that already runs Tailscale:
```
curl -fsSLO https://raw.githubusercontent.com/clk1408-byte/bike-trainer/main/server/install.sh
sudo bash install.sh
sudo tailscale funnel --bg --https=8443 8097
```
The last command prints the public address (`https://….ts.net:8443`). In the app: Ride with friends, Join, enter that address, Join, then Send invite. Friends paste the link; they don't need Tailscale.

### Leaderboard

`server/ride_world.py` keeps one top ten per built-in course for everybody using the app, on phone and laptop, with no group needed. Every rider is on it by default, under their name in the app or a made-up one like "Rider 482"; Settings (phone) or You (laptop) changes the name or turns it off, which takes them off. Laps ridden before that are sent too: the best of each course saved on the device. It shows name, speed, time, average watts and date, never heart rate or weight. The Pi takes only courses listed in `server/courses.json` (made by `tools/board_courses.py`; a Pi fetches the newer list from here by itself), only times a person could ride, at most 200 riders a course and 200 new rows a day. Speeds come from each app's own watts, weight and drafting, and anybody can write to the Pi, so it is a friendly contest and not a judged one. To take somebody off for good:
```
sudo python3 /opt/ride-server/ride_world.py list
sudo python3 /opt/ride-server/ride_world.py remove "their name"
```

A lap counts when the route was ridden from start to finish without skipping. The clock runs from the start line, pauses included. When the Pi is off, the app shows your own ten best laps. The apps also save a summary of every such lap (average, best 5 and 20 minute watts, cadence, trainer model, app version, and on your own device heart rate and weights). Riders in a group send the Pi a copy without heart rate or weights, in a file that nothing can read over the internet: `sudo cat /var/lib/private/ride-server/laps.log`.

An older Pi needs the newer server: run the first two commands above again. Strava settings are kept.

To take it off the internet: `sudo tailscale funnel --https=8443 off`. To remove it: `sudo systemctl disable --now ride-server`.

### Strava uploads
A web page or a public app can't keep a Strava app's secret, so the Pi keeps it and passes each ride on (`server/ride_strava.py`). On strava.com/settings/api, set the Authorization Callback Domain to the site's domain (`gpxrideworld.com`). Then, on the Pi: `sudo bash install.sh strava` and answer three questions. After that, anyone with the app connects by signing in to Strava: on the phone Settings, Connect with Strava; on the laptop Setup, Strava, Connect with Strava. No group and no key to type. The Pi has to be on when someone connects or uploads. It keeps each rider's permission and first name; rides are not kept. Strava limits how many people can connect. A phone can use its own Strava app instead ("Use my own Strava key instead").

## Trainer list
When a ride ends, finished or not, the app sends one anonymous line to the Pi: trainer model (serial number and owner's name removed), what it sent (watts, cadence, speed), whether it took resistance, minutes, dropouts, kind of device and app version. A connection that fails is reported too, with the step that failed. No names, and riders can turn it off in Settings. It works without joining a group. Read it on the Pi with `sudo cat /var/lib/private/ride-server/trainers.log`.

## Licence
The code is under the [GNU AGPL 3.0](LICENSE): use it and change it, and keep any version you share or run as a service open in the same way. It covers the code only. Sounds, map and height data, pictures and the likenesses of real people keep their own terms (see `credits/`). The "Connect with Strava" button is Strava's own artwork and trademark, used under its [brand guidelines](https://developers.strava.com/guidelines/).

## Credits
- Map data © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright) (`assets/world/*-map.json`).
- Mont-Tremblant highway scenery: notes made from street photos on [Mapillary](https://www.mapillary.com), CC BY-SA 4.0, listed in `credits/tremblant.md`. No photo is in this repository.
- [three.js](https://threejs.org) r128, MIT licence.
- Ground heights for Mont-Tremblant: [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Mapzen; Canadian data from Natural Resources Canada).
