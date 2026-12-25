package ca.clk.biketrainer;

import java.util.function.DoubleSupplier;

/**
 * The ghost rider: now and then it comes up from behind and rides a little harder than your average so far,
 * for a minute or two. Plain Java, one step a second. It gives no shelter from the wind.
 */
final class Ghost {
    static final int REST = 0, COMING = 1, RACE = 2, LEAVING = 3;
    static final double WARM_UP = 600;           // seconds of riding before the first one

    private final DoubleSupplier dice;           // 0 to 1
    private double clock, work, wait;            // seconds and joules of the whole ride; seconds until the next one
    private World rider;
    int state, watts;                            // watts: what the ghost pushes
    double left;                                 // seconds left of this part
    boolean won;                                 // you were ahead at the end

    Ghost(DoubleSupplier dice, double warmUp) { this.dice = dice; wait = warmUp; }

    double d() { return rider == null ? 0 : rider.d; }
    double v() { return rider == null ? 0 : rider.v; }

    /** You stopped, or it may not come now. A challenge that was under way doesn't count. */
    void cancel() {
        if (state == REST) return;
        if (state != LEAVING) wait = 180;
        state = REST;
        rider = null;
    }

    /** After {@link World#ride}. Returns "coming", "race", "won" or "lost" when that begins, otherwise "". */
    String step(World w, double seconds, int power, double kg, boolean allowed) {
        clock += seconds;
        work += Math.max(0, power) * seconds;
        wait -= seconds;
        if (!allowed || w.finished() || state != REST && Math.abs(w.d - rider.d) > 200) { cancel(); return ""; }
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
            left = 10;
            wait = 480 + 420 * dice.getAsDouble();
            return won ? "won" : "lost";
        }
        rider.v = Math.max(0, w.v + (won ? -3 : 3));
        rider.d = Math.max(0, Math.min(rider.length, rider.d + rider.v * seconds));
        if (left <= 0) cancel();
        return "";
    }

    /** What the screen says, in two parts; empty when there is no ghost. */
    String[] text(World w) {
        if (state == COMING) return new String[]{"Ghost rider behind you", "Get ready: " + watts + " W for " + Ride.hms((int) left)};
        if (state == RACE) {
            int gap = (int) Math.round(w.d - rider.d);
            return new String[]{"Beat the ghost", watts + " W \u00b7 " + Ride.hms((int) Math.ceil(left)) + " left \u00b7 " + (gap == 0 ? "side by side" : gap > 0 ? "you lead by " + gap + " m" : -gap + " m behind")};
        }
        if (state == LEAVING) return won ? new String[]{"You beat the ghost!", "It will be back."} : new String[]{"The ghost got away", "It will be back."};
        return new String[]{"", ""};
    }
}
