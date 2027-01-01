package ca.clk.biketrainer;

import java.util.Locale;
import java.util.function.DoubleSupplier;

/**
 * The runner's challenger: Christian. About once an hour he comes up from behind and runs a little faster than you were running,
 * for a minute or two. The app never changes the belt: to stay ahead you press its buttons yourself. Plain Java, one step a second.
 * Kept as the metres between him and you, so that it works the same on a 400 m track as on a long road. web/core.js has the same.
 */
final class Chaser {
    static final int REST = 0, COMING = 1, RACE = 2, LEAVING = 3;

    private final DoubleSupplier dice;           // 0 to 1
    private double wait;                         // seconds until the next visit
    private double ran, recent;                  // metres of this run; your speed of late, m/s
    private double said;                         // seconds left of "You beat Christian!"
    int state;
    double kmh;                                  // the speed he holds while you race
    double gap;                                  // metres he is ahead of you; below nought: behind
    double v;                                    // his speed, m/s
    double left;                                 // seconds left of this part
    boolean won;                                 // you were ahead, or level, at the end

    Chaser(DoubleSupplier dice, double warmUp) { this.dice = dice; wait = warmUp; }

    /** You stopped, or he may not come now. A challenge that was under way doesn't count. */
    void cancel() {
        if (state == REST) return;
        if (state == RACE) wait = 3600;
        if (state == COMING) wait = 600;
        state = REST;
    }

    /** Where he is on the route, and how many laps ahead of yours that is. */
    double d(World w) { double at = w.d + gap; return w.loop ? at - Math.floor(at / w.length) * w.length : Math.max(0, Math.min(w.length, at)); }

    int laps(World w) { return w.loop ? (int) Math.floor((w.d + gap) / w.length) : 0; }

    /** After {@link World#run}. Returns "coming", "race", "won" or "lost" when that begins, otherwise "". */
    String step(World w, double seconds, boolean allowed) {
        double you = w.v;
        ran += you * seconds;
        if (you > 0) recent = recent == 0 ? you : recent + (you - recent) * Math.min(1, seconds / 20);
        wait -= seconds;
        if (!allowed || !w.loop && w.finished()) { cancel(); return ""; }
        if (state == REST) {
            // once you have warmed up, while you are jogging or faster and not slowing down, and with room to finish before the end
            if (wait > 0 || ran < 300 || recent < 1.9 || you < recent * .92 || !w.loop && (w.d < 50 || w.length - w.d < 700)) return "";
            state = COMING;
            kmh = Math.min(25, Math.round((recent * 3.6 + .4 + .4 * dice.getAsDouble()) * 10) / 10.0); // a button press or a few
            left = Math.round(60 + 60 * dice.getAsDouble());
            gap = -20;
            v = you;
            won = false;
            return "coming";
        }
        double pace = kmh / 3.6;
        if (state == COMING) {
            v = Math.max(you, pace) + Math.max(.4, Math.min(1.8, -gap * .15));
            gap += (v - you) * seconds;
            if (gap < -.5) return "";
            if (gap < 5) gap = 0;
            v = pace;
            state = RACE;
            return "race";
        }
        left -= seconds;
        if (state == RACE) {
            v = pace;
            gap += (v - you) * seconds;
            if (left > 0 && gap < 40 && gap > -60) return "";
            won = gap <= 1;
            state = LEAVING;
            left = won ? 25 : 60;
            said = 10;
            wait = 3600 + 600 * dice.getAsDouble(); // about one visit an hour
            return won ? "won" : "lost";
        }
        said -= seconds;
        // beaten, he drops back; otherwise he picks up speed and is gone in the distance
        v = won ? Math.max(0, you - .8) : Math.min(you + 2, Math.max(you, v) + .2 * seconds);
        gap += (v - you) * seconds;
        if (left <= 0) cancel();
        return "";
    }

    /** What the screen says, in two parts; empty when he isn't there, and when he won: then he just runs away. */
    String[] text() {
        String speed = String.format(Locale.US, "%.1f km/h", kmh);
        if (state == COMING) return new String[]{"Christian is behind you", "Get ready: " + speed + " for " + Ride.hms((int) left)};
        if (state == RACE) {
            int m = (int) Math.round(-gap);
            return new String[]{"Beat Christian", speed + " \u00b7 " + Ride.hms((int) Math.ceil(left)) + " left \u00b7 " + (m == 0 ? "side by side" : m > 0 ? "you lead by " + m + " m" : -m + " m behind")};
        }
        if (state == LEAVING && won && said > 0) return new String[]{"You beat Christian!", "Christian will be back."};
        return new String[]{"", ""};
    }
}
