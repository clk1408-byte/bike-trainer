# Bike Trainer

A personal Android app for a Tacx Neo 2T. It talks to the trainer directly over Bluetooth, with no account and no internet permission.

**Now:** a connection test. It connects, shows power, cadence and speed, sets 100 W, and releases the resistance.
**Next:** workouts in ERG mode, heart rate, ride recording, Strava upload and an FTP test.

Install: open `apk/BikeTrainer.apk` on the phone and tap Download.

## How it works
- The trainer uses Tacx's "FE-C over BLE" service (`6e40fec1-…`): ANT+ fitness-equipment messages sent over Bluetooth. See `Fec.java`.
- Checksum: XOR of all the bytes before it. Tacx's guide says "sum", but the example in the same guide only works with XOR.
- `TrainerLink.java` tries three ways to connect and logs each one.
- GitHub Actions tests and builds the app without Gradle and commits it to `apk/`.
- The signing key in `android/` is a public throwaway key for personal installs. Keep it, or updates won't install over the app.
