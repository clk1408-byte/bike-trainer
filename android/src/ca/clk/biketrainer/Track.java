package ca.clk.biketrainer;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.function.DoubleSupplier;

/**
 * The velodrome: how a banked wooden track rides, and a race of 30 laps against seven rivals who are as strong as your FTP says you are.
 * Plain Java, one step a second. web/core.js holds the same in JavaScript; test/run.sh checks that both agree.
 */
final class Track {
    static final double LAP = 250;               // metres on the black line: two straights and two bends of 22 m radius
    private static final double G = 9.81, BOARDS = .002, TALL = 1.1, WALK = 1.2, WHEEL = 2.3; // rolling resistance of the floor; height of the rider's weight; metres from bike to bike in the line
    static final int ROLLING = 0, RACING = 1, DONE = 2;
    private static final String[] FIELD = {"Kenji", "Lucia", "Jonas", "Priya", "Tomas", "Ingrid", "Mateo"};
    private static final double[] FORM = {1.04, 1, .97, .94, .91, .88, .84};

    static boolean here(String key) { return key.equals("velodrome") || key.startsWith("velodrome."); }

    /** Anything that rolls on the track. */
    static class Body {
        double d, v, shelter, lane;              // lane: metres up from the black line, the longer way round
    }

    static final class Rival extends Body {
        String name;
        int id;
        double form, kick, watts, at = -1;       // share of your FTP; metres before the finish where the sprint begins; when it finished
        boolean swing;                           // it did its turn at the front and drops back, higher up
    }

    /** 1 / radius of the bend at this place. */
    static double bend(double d) {
        double m = (d % 125 + 125) % 125;
        return Math.max(0, Math.min(1, (11 * Math.PI + 7.5 - Math.abs(m - 62.5)) / 15)) / 22;
    }

    /** Leaning into a bend: the weight takes a shorter way than the wheels, sits lower, and presses harder on the floor. {short, high, press, bend} */
    private static double[] lean(double d, double v) {
        double b = bend(d), t = v * v * b / G, c = 1 / Math.sqrt(1 + t * t);
        return new double[]{1 - b * TALL * t * c, TALL * c, 1 / c, b};
    }

    private static double drag(Body o, double[] a, double kg, double wind) {
        double u = o.v * a[0];
        return kg * G * BOARDS * a[2] + .5 * wind * u * u * (1 - o.shelter);
    }

    static void roll(Body o, double dt, double watts, double kg, double wind) {
        double[] a = lean(o.d, o.v);
        double u = o.v * a[0], to = o.d + o.v * dt / (1 + a[3] * o.lane);
        double[] b = lean(to, o.v);
        double w = u + (Math.max(0, watts) * .975 / Math.max(u, WALK) - drag(o, a, kg, wind)) / kg * dt - G * (b[1] - a[1]) / Math.max(u, 3);
        o.v = clamp(w / b[0], 0, 25);
        o.d = to;
    }

    private final double ftp;
    private final DoubleSupplier dice;
    private double clock, was, seen, turn, gap;
    private int lap = -1;
    private double[] surges = {};
    int state = ROLLING, place;
    boolean surge;
    List<Rival> field = new ArrayList<>();

    Track(double ftp, DoubleSupplier dice) { this.ftp = ftp; this.dice = dice; }

    /** The seven around you, three ahead and four behind; also after a crash, in the middle of a race. */
    private void line(World w) {
        lap = w.laps; was = w.d; seen = w.clock; clock = 0; turn = 0; w.lane = 0; place = 0; surge = false;
        state = w.d < LAP ? ROLLING : w.finished() ? DONE : RACING;
        List<double[]> order = new ArrayList<>();
        for (int i = 0; i < FORM.length; i++) order.add(new double[]{dice.getAsDouble(), i});
        order.sort((a, b) -> a[0] != b[0] ? Double.compare(a[0], b[0]) : Double.compare(a[1], b[1]));
        field = new ArrayList<>();
        for (int k = 0; k < order.size(); k++) {
            int i = (int) order.get(k)[1];
            Rival r = new Rival();
            r.name = FIELD[i];
            r.id = i;
            r.form = FORM[i] * (.98 + .04 * dice.getAsDouble());
            r.kick = 170 + 90 * dice.getAsDouble();
            r.d = w.d + WHEEL * (k < 3 ? 3 - k : 2 - k);
            r.v = w.v;
            field.add(r);
        }
        surges = new double[]{(6 + 4 * dice.getAsDouble()) * LAP, (12 + 4 * dice.getAsDouble()) * LAP, (18 + 4 * dice.getAsDouble()) * LAP};
    }

    /** Metres to the wheel ahead of you, 0 when there is none. */
    double ahead(World w) {
        double g = 0;
        for (Rival r : field) { double e = r.d - w.d; if (e > .5 && e < 60 && (g == 0 || e < g)) g = e; }
        return g;
    }

    void stop() { for (Rival r : field) r.v = r.watts = 0; }

    /** Once a second, after your own second. racing: false in a workout, then they only ride along. Tells what begins: gun, surge, bell, won, done or nothing. */
    String step(World w, double sec, double kg, boolean racing, boolean drafting) {
        if (lap != w.laps || Math.abs(w.d - was) > 60 || field.isEmpty()) line(w);
        double from = was, used = Math.max(.05, w.clock - seen);
        was = w.d;
        seen = w.clock;
        String news = "";
        for (int i = 0, n = (int) Math.round(sec * 10); i < n; i++) move(w, from + (w.d - from) * Math.min(1, (i + 1) * .1 / used), kg, racing, drafting);
        if (!racing) { state = ROLLING; surge = false; return ""; }
        if (state == ROLLING && w.d >= LAP) { state = RACING; news = "gun"; }
        if (state == RACING) {
            double lead = w.d;
            for (Rival r : field) lead = Math.max(lead, r.d);
            boolean s = false;
            for (double x : surges) s |= lead > x && lead < x + 330;
            if (s && !surge) news = "surge";
            surge = s;
            if (from < w.length - LAP && w.length - w.d <= LAP) news = "bell";
            place = 1;
            for (Rival r : field) if (r.d > w.d) place++;
            if (w.finished()) {
                double mine = clock - Math.round(sec * 10) / 10.0 + Math.min(used, sec), first = 1e9, next = 0;
                place = 1;
                for (Rival r : field) {
                    if (r.at >= 0 && r.at < mine) place++;
                    first = Math.min(first, r.at < 0 ? 1e9 : r.at);
                    next = Math.max(next, Math.min(r.d, w.length));
                }
                gap = place > 1 ? mine - first : w.length - next;
                state = DONE;
                news = place == 1 ? "won" : "done";
            }
        }
        return news;
    }

    private static String nth(int n) { return n + (n == 1 ? "st" : n == 2 ? "nd" : n == 3 ? "rd" : "th"); }

    /** Two lines for the screen. */
    String[] text(World w) {
        int n = (int) Math.ceil((w.length - w.d) / LAP);
        if (state == ROLLING) return new String[]{"Rolling lap", "The race starts when you pass the line"};
        if (state == DONE) return place == 1 ? new String[]{"You won the race!", gap < .1 ? "By the width of a tyre" : "By " + String.format(Locale.US, "%.1f", gap) + " m"}
                : new String[]{"You came " + nth(place) + " of 8", String.format(Locale.US, "%.1f", gap) + " s behind the winner"};
        double far = 0, near = 1e9;
        for (Rival r : field) if (r.d > w.d) far = Math.max(far, r.d - w.d); else near = Math.min(near, w.d - r.d);
        String m = far > 0 ? Math.round(far) + " m to the front" : "You are on the front, in the wind: " + Math.round(near) + " m ahead";
        return new String[]{nth(Math.max(1, place)) + " of 8 · " + (n == 1 ? "last lap!" : n + " laps to go"), surge ? "The pace goes up. Stay on the wheel!" : m};
    }

    /** What the front of the race rides, as a share of FTP. Behind somebody you need about a quarter less. */
    private static double pace(double togo) { return togo < 2 * LAP ? 1.18 : togo < 5 * LAP ? 1.1 : 1.02; }

    private static double cruise(double watts, double kg, double wind) {
        double a = 0, b = 25;
        for (int i = 0; i < 24; i++) { double v = (a + b) / 2; if (watts * .975 > v * (kg * G * BOARDS + .5 * wind * v * v)) a = v; else b = v; }
        return a;
    }

    /** A tenth of a second for all seven; me: where you are by then. */
    private void move(World w, double me, double kg, boolean racing, boolean drafting) {
        double dt = .1, wind = w.wind(), less = drafting ? 1 : .8;
        boolean going = racing && state == RACING;
        Body you = new Body();
        you.d = me; you.v = w.v; you.lane = w.lane;
        List<Body> all = new ArrayList<>(field);
        all.add(you);
        clock += dt;
        turn += dt;
        double best = -1e9;
        Rival first = null;
        for (Rival r : field) { best = Math.max(best, r.d); if (!r.swing && (first == null || first.d <= r.d)) first = r; }
        double lead = Math.max(best, me), chase = lead - best > 8 ? 1.05 : 1, end = w.length - lead;
        double front = ftp * less * (surge ? Math.max(1.18, pace(end)) : pace(end)) * chase, base = cruise(front, kg, wind), slow = base - .7;
        // the one at the front takes a turn of about a lap, then swings up the banking and drops to the back
        if (going && turn > 24 && first != null && first.d > me && end > 5 * LAP) { first.swing = true; turn = 0; }
        for (Rival r : field) {
            double togo = w.length - r.d, near = 0;
            Body wheel = null;
            boolean last = true;
            for (Body o : all) {
                if (o == r) continue;
                double g = o.d - r.d;
                boolean off = o instanceof Rival && ((Rival) o).swing;
                if (g < -.5 && g > -14 && !off) last = false;
                if (g > .3 && g < 30 && !off && (!going || o.v > slow) && (wheel == null || o.d < wheel.d)) wheel = o;
                if (g > .5 && (near == 0 || g < near)) near = g;
            }
            if (r.swing && (last || end < 5 * LAP)) r.swing = false;
            r.shelter += ((r.v > 3 && !r.swing ? World.shelter(near) : 0) - r.shelter) * .05;
            double[] a = lean(r.d, r.v);
            double u = r.v * a[0], hold = drag(r, a, kg, wind) * u / .975, k = kg * Math.max(u, WALK) * 1.2, p;
            if (togo <= 0) p = ftp * .4;
            else if (going && togo < r.kick) p = ftp * less * r.form * 1.4;
            else if (!going) p = clamp(hold + k * ((wheel != null ? wheel.v + .5 * (wheel.d - r.d - WHEEL) : w.v + .4 * (me + 3 * WHEEL - r.d)) - r.v), 0, 900);
            else if (r.swing) p = clamp(hold + k * (base - 1.1 - r.v), 0, front);
            else if (wheel != null) p = clamp(hold + k * (wheel.v + .5 * (wheel.d - r.d - WHEEL) - r.v), 0, ftp * less * r.form * (togo < 2 * LAP ? 1.15 : togo < 5 * LAP ? 1.2 : 1.4));
            else p = Math.min(front, ftp * less * r.form * (lead - r.d > 30 ? 1 : 1.3));
            r.watts = p;
            double x = r.d;
            roll(r, dt, p, kg, wind);
            if (x < w.length && r.d >= w.length) r.at = clock - dt * (r.d - w.length) / Math.max(.1, r.d - x);
        }
        lanes(all, dt);
        w.lane = you.lane;
    }

    /** Nobody rides through anybody: whoever is down on the black line stays there, and the others go round higher up. */
    private static void lanes(List<Body> all, double dt) {
        List<Body> put = new ArrayList<>(all);
        put.sort((a, b) -> Double.compare(b.d + (b.lane < .45 ? 2.5 : 0), a.d + (a.lane < .45 ? 2.5 : 0)));
        double[] to = new double[put.size()];
        for (int i = 0; i < to.length; i++) {
            Body r = put.get(i);
            double l = r instanceof Rival && ((Rival) r).swing ? 1.8 : 0;
            while (l < 4.5) {
                boolean hit = false;
                for (int j = 0; j < i; j++) hit |= Math.abs(put.get(j).d - r.d) < 2 && Math.abs(to[j] - l) < .8;
                if (!hit) break;
                l += .9;
            }
            to[i] = l;
        }
        for (int i = 0; i < to.length; i++) { Body r = put.get(i); r.lane += clamp(to[i] - r.lane, -.8 * dt, 1.4 * dt); }
    }

    private static double clamp(double v, double a, double b) { return Math.max(a, Math.min(b, v)); }
}
