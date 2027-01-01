package ca.clk.biketrainer;

/**
 * Your position on a virtual route: watts and hills in, speed and distance out. Plain Java.
 * It runs in the ride service, so the ride goes on when the 3D view is closed or the screen is off.
 */
final class World {
    static final double STEP = 5; // metres between height points
    private static final double CRR = .004, CDA = .32, G = 9.81, WALK = 1.2;

    final String key, name;
    private final float[] height, limit; // metres; comfortable speed in the bends, m/s
    final double length;
    double d, v;
    double lane;                        // velodrome: metres up from the black line, set by the race
    private final boolean track;
    double shelter;                     // share of the air drag saved behind another rider, 0 to MAX_SHELTER
    double clock, work;                 // seconds moving and joules since the start line
    long began;                         // when this lap began, ms; pauses count towards the lap time
    boolean whole;                      // nothing was skipped since then
    int laps;                           // times the route was started again

    World(String key, String name, float[] height, float[] limit, double start) {
        if (height.length < 2 || limit.length != height.length) throw new IllegalArgumentException("Bad route");
        this.key = key;
        track = Track.here(key);
        this.name = name;
        this.height = height;
        this.limit = limit;
        length = (height.length - 1) * STEP;
        seek(start);
    }

    /** Another rider at the same place and speed on this road. */
    World twin() { World w = new World(key, name, height, limit, d); w.v = v; return w; }

    boolean loop;                            // ends where it starts: riding goes straight on into the next lap

    /** Back to the start for another lap, still rolling. */
    void again() { d = 0; v = 4; shelter = 0; laps++; clock = work = 0; began = 0; whole = true; }

    void seek(double to) { d = Math.max(0, Math.min(length, to)); v = 0; shelter = 0; clock = work = 0; began = 0; whole = d < 30; }

    /** Where the ride is, to go on after a crash. The key comes last: it may hold commas. */
    String place() { return d + "," + clock + "," + work + "," + began + "," + laps + "," + (whole ? 1 : 0) + "," + key; }

    /** Goes on from a place written by {@link #place}. False when it isn't on this route. */
    boolean restore(String place) {
        String[] p = place.split(",", 7);
        if (p.length != 7 || !p[6].equals(key)) return false;
        try {
            double to = Double.parseDouble(p[0]), c = Double.parseDouble(p[1]), j = Double.parseDouble(p[2]);
            long b = Long.parseLong(p[3]);
            int n = Integer.parseInt(p[4]);
            seek(to);
            clock = c; work = j; began = b; laps = n; whole = p[5].equals("1");
            return true;
        } catch (NumberFormatException e) { return false; }
    }

    /** Seconds since this lap began, pauses included. */
    int lapSeconds(long now) { return (int) Math.round(Math.max(clock, began == 0 ? 0 : (now - began) / 1000.0)); }

    /** Average watts of the lap so far. */
    int lapWatts() { return (int) Math.round(work / Math.max(1, clock)); }

    private static double at(float[] a, double d) {
        double f = Math.max(0, Math.min(a.length - 1.001, d / STEP));
        int i = (int) f;
        return a[i] + (a[i + 1] - a[i]) * (f - i);
    }

    double height() { return at(height, d); }

    /** Height at another place on the route. */
    double height(double d) { return at(height, d); }

    /** Air density, kg/m3: thinner the higher you are (the standard atmosphere). */
    static double air(double height) { return 1.225 * Math.pow(1 - 2.25577e-5 * Math.max(0, Math.min(6000, height)), 4.2559); }

    /** The wind the trainer should make here, in kg/m: air density times drag area, the same as this road uses. */
    double wind() { return air(height()) * CDA; }

    /** The same for a ride without a route: near sea level. */
    static final double WIND = air(0) * CDA;

    /** Gradient here, in %. */
    double slope() {
        double a = Math.max(0, d - 12), b = Math.min(length, d + 12);
        return 100 * (at(height, b) - at(height, a)) / (b - a);
    }

    static final double MAX_SHELTER = .3, ZONE = 12;

    /** Air drag saved at this distance (metres, bike to bike) behind a rider: most when close, nothing from 12 m. */
    static double shelter(double gap) {
        if (!(gap > .5) || gap >= ZONE) return 0;
        return gap <= 3 ? MAX_SHELTER : MAX_SHELTER * (ZONE - gap) / (ZONE - 3);
    }

    /**
     * Metres to a friend's wheel ahead of you, 0 when they aren't ahead. d and v are theirs, age is how old that is, mine how
     * long ago your own position was moved on (seconds): both are rolled on to the same moment, or the one in front looks behind.
     * It takes 2 m to get into a slipstream and half a metre to stay in it, so side by side it doesn't flicker.
     */
    double wheel(double theirD, double theirV, double age, double mine) {
        double gap = theirD + theirV * Math.max(0, Math.min(3, age)) - d - v * Math.max(0, Math.min(3, mine));
        return gap > (shelter > 0 ? .5 : 2) && gap < 60 ? gap : 0;
    }

    /** Eases into and out of the shelter over a few seconds; call once a second. */
    void follow(double gap) {
        double to = v > 3 ? shelter(gap) : 0;
        shelter += (to - shelter) * .5;
        if (shelter < .01) shelter = 0;
    }

    /** What the trainer should feel, in % slope: the hill, less the wind the rider ahead takes away. */
    double load(double kg) { return (track ? -.1 : slope()) /* a wooden floor rolls easier */ - 100 * .5 * wind() * v * v * shelter / (kg * G); }

    boolean finished() { return d >= length; }

    void ride(double seconds, int watts, double kg) {
        double dt = 0.1;
        for (int i = 0, n = (int) Math.round(seconds / dt); i < n && !finished(); i++) {
            roll(dt, watts, kg);
            clock += dt;
            work += Math.max(0, watts) * dt;
        }
        if (finished()) v = 0;
    }

    /** On a treadmill: the belt's speed moves you, whatever the hill. */
    void run(double seconds, double kmh) {
        v = Math.max(0, Math.min(25, kmh / 3.6));
        double t = finished() ? 0 : v > 0 ? Math.min(seconds, (length - d) / v) : seconds;
        d = Math.min(length, d + v * t);
        clock += t;
        if (finished()) v = 0;
    }

    private void roll(double dt, int watts, double kg) {
        if (track) {
            Track.Body b = new Track.Body();
            b.d = d; b.v = v; b.shelter = shelter; b.lane = lane;
            Track.roll(b, dt, watts, kg, wind());
            v = b.v;
            d = Math.min(length, b.d);
            return;
        }
        double power = Math.max(0, watts) * .975;
        double drag = kg * G * (CRR + Math.sin(Math.atan(slope() / 100))) + .5 * wind() * v * v * (1 - shelter);
        double to = v + (power / Math.max(v, WALK) - drag) / kg * dt;
        // Too steep for this power at walking pace: go on at the slower speed it can hold, instead of stopping for good.
        if (power < drag * WALK) to = Math.max(to, power / drag);
        v = Math.max(0, Math.min(25, to));
        double m = at(limit, d + v * 1.6);
        if (v > m) v = Math.max(m, v - 3 * dt);
        d = Math.min(length, d + v * dt);
    }

    /** Seconds from here to the finish at this power, riding alone; -1 when it would take longer than a day. */
    int toFinish(int watts, double kg) {
        World w = twin();
        for (int i = 0; i < 172800; i++) {
            if (w.finished()) return i / 2;
            w.roll(.5, watts, kg);
        }
        return -1;
    }

    /** Race mode is for the triathlon course. */
    static boolean race(String key) { return key.equals("tremblant") || key.startsWith("tremblant."); }
}
