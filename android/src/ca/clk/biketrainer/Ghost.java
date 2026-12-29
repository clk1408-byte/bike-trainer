package ca.clk.biketrainer;

import java.util.function.DoubleSupplier;

/**
 * The ghost rider: now and then it comes up from behind and rides harder than your average so far,
 * about 50 W, for a minute or two, but never much over your FTP. Plain Java, one step a second. It gives no shelter from the wind.
 * In a group the app of one rider moves it ({@link #step}) and the others follow what that app sends ({@link #follow}), so everybody sees the same one.
 */
final class Ghost {
    static final int REST = 0, COMING = 1, RACE = 2, LEAVING = 3;
    private static final double HOUR = 3600;     // about one visit an hour

    private final DoubleSupplier dice;           // 0 to 1
    private double clock, work, wait;            // seconds and joules of the whole ride; seconds until the next one
    private World rider;
    int state, watts;                            // watts: what the ghost pushes
    int ftp;                                     // of the rider whose app moves it; 0: not known
    double left;                                 // seconds left of this part
    boolean won;                                 // you were ahead at the end
    boolean guest;                               // a friend's app moves it
    private boolean met, away;                   // you are in this challenge; it leaves forwards
    private double said;                         // seconds left of "You beat Silvio!"

    Ghost(DoubleSupplier dice, double warmUp) { this.dice = dice; wait = warmUp; }

    /** Seconds of riding before the first one: somewhere between 10 and 40 minutes. */
    static double first() { return 600 + 1800 * Math.random(); }

    double d() { return rider == null ? 0 : rider.d; }
    double v() { return rider == null ? 0 : rider.v; }

    /** You stopped, or it may not come now. A challenge that was under way doesn't count. */
    void cancel() {
        if (state == REST) return;
        if (state == RACE) wait = HOUR;
        if (state == COMING) wait = 600;
        state = REST;
        rider = null;
        guest = false;
    }

    /** Where the last rider of the bunch around you is. */
    private static double last(World w, double[][] others) {
        double d = w.d;
        for (double[] o : others) if (Math.abs(o[0] - w.d) < 100) d = Math.min(d, o[0]);
        return d;
    }

    /** Riding alone. */
    String step(World w, double seconds, int power, double kg, boolean allowed) { return step(w, seconds, power, kg, allowed, new double[0][]); }

    /** A friend's app has brought it: state, seconds left, metres, m/s and watts as sent. racing: false to only see it ride past. */
    String follow(World w, double seconds, int power, int now, double rest, double d, double v, int pushes, boolean racing) {
        clock += seconds;
        work += Math.max(0, power) * seconds;
        wait = HOUR;
        int was = guest ? state : REST;
        if (!guest) { guest = true; met = won = false; said = 0; rider = w.twin(); }
        state = now;
        left = rest;
        rider.d = d;
        rider.v = v;
        watts = pushes;
        if (state == COMING) {
            if (met || !racing || Math.abs(w.d - d) > 150) return "";
            met = true;
            return "coming";
        }
        if (state == RACE) return met && was == COMING ? "race" : "";
        said -= seconds;
        if (was != RACE || !met) return "";
        won = w.d >= d;
        said = 10;
        return won ? "won" : "lost";
    }

    /** The friend's app no longer sends it. */
    void unfollow() { if (guest) cancel(); }

    /** After {@link World#ride}. Returns "coming", "race", "won" or "lost" when that begins, otherwise "". others: metres and watts of your friends on this road. */
    String step(World w, double seconds, int power, double kg, boolean allowed, double[][] others) {
        clock += seconds;
        double all = Math.max(0, power);
        for (double[] o : others) all += o[1];
        work += all / (others.length + 1) * seconds; // the average of the group
        wait -= seconds;
        // out of reach behind you in a race is not gone: you are beating him
        if (!allowed || w.finished() || state != REST && Math.abs(w.d - rider.d) > 400 && !(state >= RACE && w.d > rider.d)) { cancel(); return ""; }
        if (state == REST) {
            double average = work / clock;
            // Not near the start or finish (on Tremblant the crowds there leave no room to draw one more rider), not down a hill, and not while you are taking it easy
            if (wait > 0 || w.d < 1500 || w.length - w.d < 3500 || w.height(w.d + 1000) < w.height() - 10 || w.v < 2 || average < 50 || power < average * .6) return "";
            state = COMING;
            double push = average + 45 + 10 * dice.getAsDouble();
            if (ftp > 0) push = Math.min(push, Math.max(average + 20, ftp * 1.15));
            watts = (int) Math.round(push);
            left = Math.round(60 + 60 * dice.getAsDouble());
            rider = w.twin();
            rider.d = last(w, others) - 30;
            met = true;
            return "coming";
        }
        if (state == COMING) {
            double to = last(w, others);
            rider.v = w.v + Math.max(1, Math.min(3, (to - rider.d) * .25));
            rider.d += rider.v * seconds;
            if (rider.d < to - 1) return "";
            if (rider.d < to + 5) rider.d = to;
            rider.v = w.v;
            state = RACE;
            return "race";
        }
        left -= seconds;
        if (state == RACE) {
            rider.ride(seconds, watts, kg);
            double ahead = w.d - rider.d;
            if (left > 0 && (others.length > 0 || ahead < 40 && ahead > -60)) return "";
            won = ahead >= 0;
            state = LEAVING;
            away = !won;
            for (double[] o : others) if (o[0] < rider.d && rider.d - o[0] < 500) away = true;
            left = away ? 40 : 25;
            said = 10;
            wait = HOUR + 600 * dice.getAsDouble();
            return won ? "won" : "lost";
        }
        said -= seconds;
        // Beaten by everybody, it drops back. Otherwise it speeds up, until it rides 6 m/s faster than you, and is gone in the distance
        rider.v = !away ? Math.max(0, w.v - 3) : Math.min(w.v + 6, Math.max(w.v, rider.v) + .5 * seconds);
        rider.d = Math.max(0, Math.min(rider.length, rider.d + rider.v * seconds));
        if (left <= 0) cancel();
        return "";
    }

    /** What the screen says, in two parts; empty when there is no ghost, and when it won: then it just rides away. */
    String[] text(World w) {
        if (!met) return new String[]{"", ""};
        if (state == COMING) return new String[]{"Silvio is behind you", "Get ready: " + watts + " W for " + Ride.hms((int) left)};
        if (state == RACE) {
            int gap = (int) Math.round(w.d - rider.d);
            return new String[]{"Beat Silvio", watts + " W \u00b7 " + Ride.hms((int) Math.ceil(left)) + " left \u00b7 " + (gap == 0 ? "side by side" : gap > 0 ? "you lead by " + gap + " m" : -gap + " m behind")};
        }
        if (state == LEAVING && won && said > 0) return new String[]{"You beat Silvio!", "Silvio will be back."};
        return new String[]{"", ""};
    }
}
