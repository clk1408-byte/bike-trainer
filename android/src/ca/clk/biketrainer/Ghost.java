package ca.clk.biketrainer;

import java.util.function.DoubleSupplier;

/**
 * The ghost rider: now and then it comes up from behind and rides a little harder than your average so far,
 * for a minute or two. Plain Java, one step a second. It gives no shelter from the wind.
 */
final class Ghost {
    static final int REST = 0, COMING = 1, RACE = 2, LEAVING = 3;
    private static final double HOUR = 3600;     // about one visit an hour

    private final DoubleSupplier dice;           // 0 to 1
    private double clock, work, wait;            // seconds and joules of the whole ride; seconds until the next one
    private World rider;
    int state, watts;                            // watts: what the ghost pushes
    double left;                                 // seconds left of this part
    boolean won;                                 // you were ahead at the end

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
    }

    /** After {@link World#ride}. Returns "coming", "race", "won" or "lost" when that begins, otherwise "". */
    String step(World w, double seconds, int power, double kg, boolean allowed) {
        clock += seconds;
        work += Math.max(0, power) * seconds;
        wait -= seconds;
        if (!allowed || w.finished() || state != REST && Math.abs(w.d - rider.d) > 400) { cancel(); return ""; }
        if (state == REST) {
            double average = work / clock;
            // Not near the start or finish (on Tremblant the crowds there leave no room to draw one more rider), not down a hill, and not while you are taking it easy
            if (wait > 0 || w.d < 1500 || w.length - w.d < 3500 || w.height(w.d + 1000) < w.height() - 10 || w.v < 2 || average < 50 || power < average * .6) return "";
            state = COMING;
            watts = (int) Math.round(average + 20 + 10 * dice.getAsDouble());
            left = Math.round(60 + 60 * dice.getAsDouble());
            rider = w.twin();
            rider.d = w.d - 30;
            return "coming";
        }
        if (state == COMING) {
            rider.v = w.v + Math.max(1, Math.min(3, (w.d - rider.d) * .25));
            rider.d += rider.v * seconds;
            if (rider.d < w.d - 1) return "";
            rider.d = w.d;
            rider.v = w.v;
            state = RACE;
            return "race";
        }
        left -= seconds;
        if (state == RACE) {
            rider.ride(seconds, watts, kg);
            double ahead = w.d - rider.d;
            if (left > 0 && ahead < 40 && ahead > -60) return "";
            won = ahead >= 0;
            state = LEAVING;
            left = won ? 10 : 40;
            wait = HOUR + 600 * dice.getAsDouble();
            return won ? "won" : "lost";
        }
        // Beaten, it drops back. Otherwise it speeds up, until it rides 6 m/s faster than you, and is gone in the distance
        rider.v = won ? Math.max(0, w.v - 3) : Math.min(w.v + 6, Math.max(w.v, rider.v) + .5 * seconds);
        rider.d = Math.max(0, Math.min(rider.length, rider.d + rider.v * seconds));
        if (left <= 0) cancel();
        return "";
    }

    /** What the screen says, in two parts; empty when there is no ghost, and when it won: then it just rides away. */
    String[] text(World w) {
        if (state == COMING) return new String[]{"Silvio is behind you", "Get ready: " + watts + " W for " + Ride.hms((int) left)};
        if (state == RACE) {
            int gap = (int) Math.round(w.d - rider.d);
            return new String[]{"Beat Silvio", watts + " W \u00b7 " + Ride.hms((int) Math.ceil(left)) + " left \u00b7 " + (gap == 0 ? "side by side" : gap > 0 ? "you lead by " + gap + " m" : -gap + " m behind")};
        }
        if (state == LEAVING && won) return new String[]{"You beat Silvio!", "Silvio will be back."};
        return new String[]{"", ""};
    }
}
