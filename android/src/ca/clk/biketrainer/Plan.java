package ca.clk.biketrainer;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * A workout made of timed steps, with targets in % of FTP so they follow your FTP. Plain Java.
 *
 * Text form:  10:00@50-70 4x(8:00@85 3:00@48) 5:00@50
 *   m:ss@percent, m:ss@from-to (ramp), m:ss@free (no ERG), m:ss@test (all-out FTP test, no ERG), Nx(...) repeats
 */
public final class Plan {
    public static final int ERG = 0, FREE = 1, TEST = 2;

    public static final class Step {
        public int seconds, start, kind;
        public double from, to; // % of FTP
        public String label = "";
        public boolean erg() { return kind == ERG; }
    }

    public final String name, note, text;
    public final List<Step> steps = new ArrayList<>();
    public int total;

    private static final Pattern ITEM = Pattern.compile("(\\d+)x\\(([^()]*)\\)|(\\d+):(\\d\\d)@(free|test|(\\d+(?:\\.\\d+)?)(?:-(\\d+(?:\\.\\d+)?))?)");

    public Plan(String name, String note, String text) {
        this.name = name;
        this.note = note;
        this.text = text.trim();
        add(this.text, true);
        if (steps.isEmpty()) throw new IllegalArgumentException("Empty workout");
        for (int i = 0; i < steps.size(); i++) {
            Step s = steps.get(i);
            s.start = total;
            total += s.seconds;
            s.label = label(s, i == 0, i == steps.size() - 1);
        }
        if (total > 8 * 3600) throw new IllegalArgumentException("Workout too long");
    }

    private void add(String t, boolean repeats) {
        Matcher m = ITEM.matcher(t);
        int pos = 0;
        while (m.find()) {
            if (!t.substring(pos, m.start()).trim().isEmpty()) throw new IllegalArgumentException("Can't read: " + t.substring(pos, m.start()));
            pos = m.end();
            if (m.group(1) != null) {
                int n = Integer.parseInt(m.group(1));
                if (!repeats || n < 1 || n > 60) throw new IllegalArgumentException("Bad repeat");
                for (int i = 0; i < n; i++) add(m.group(2), false);
            } else {
                Step s = new Step();
                s.seconds = Integer.parseInt(m.group(3)) * 60 + Integer.parseInt(m.group(4));
                if (s.seconds < 5) throw new IllegalArgumentException("Step too short");
                if (m.group(5).equals("free")) s.kind = FREE;
                else if (m.group(5).equals("test")) s.kind = TEST;
                else {
                    s.from = Double.parseDouble(m.group(6));
                    s.to = m.group(7) == null ? s.from : Double.parseDouble(m.group(7));
                    if (Math.min(s.from, s.to) < 20 || Math.max(s.from, s.to) > 250) throw new IllegalArgumentException("Target out of range");
                }
                steps.add(s);
            }
        }
        if (!t.substring(pos).trim().isEmpty()) throw new IllegalArgumentException("Can't read: " + t.substring(pos));
    }

    private static String label(Step s, boolean first, boolean last) {
        if (s.kind == TEST) return "FTP test";
        if (s.kind == FREE) return first && last ? "Free ride" : "Hard effort";
        double p = Math.max(s.from, s.to);
        if (first && !last && p < 76) return "Warm-up";
        if (last && !first && p <= 60) return "Cool-down";
        if (p < 56) return "Recovery";
        if (p < 76) return "Endurance";
        if (p < 88) return "Tempo";
        if (p < 95) return "Sweet spot";
        if (p < 106) return "Threshold";
        if (p < 121) return "VO2 max";
        return "Sprint";
    }

    /** Step number at a time in the workout, or -1 when it's over. */
    public int indexAt(int second) {
        for (int i = 0; i < steps.size(); i++) if (second < steps.get(i).start + steps.get(i).seconds) return i;
        return -1;
    }

    /** % of FTP at a time in the workout (0 when there's no ERG target). */
    public double percentAt(int second) {
        int i = indexAt(second);
        if (i < 0) return 0;
        Step s = steps.get(i);
        if (!s.erg()) return 0;
        double f = s.seconds <= 1 ? 0 : (double) (second - s.start) / (s.seconds - 1);
        return s.from + (s.to - s.from) * f;
    }

    public static List<Plan> library() {
        List<Plan> l = new ArrayList<>();
        l.add(new Plan("Easy spin 45 min", "Recovery. Light pressure, smooth cadence.", "5:00@45-55 35:00@55 5:00@50"));
        l.add(new Plan("Endurance 60 min", "Steady zone 2. You should be able to talk.", "10:00@50-65 45:00@65 5:00@50"));
        l.add(new Plan("Endurance 90 min", "Steady zone 2. You should be able to talk.", "10:00@50-65 75:00@65 5:00@50"));
        l.add(new Plan("Endurance 2 h", "Long zone 2 ride. Eat and drink as you would outside.", "10:00@50-65 105:00@65 5:00@50"));
        l.add(new Plan("Tempo 3 x 10 min", "Comfortably hard, with 3 min easy between.", "10:00@50-70 3x(10:00@85 3:00@48) 5:00@50"));
        l.add(new Plan("Tempo 4 x 8 min", "Comfortably hard, with 3 min easy between.", "10:00@50-70 4x(8:00@85 3:00@48) 5:00@50"));
        l.add(new Plan("Sweet spot 3 x 12 min", "Just under threshold, with 4 min easy between.", "10:00@50-70 3x(12:00@90 4:00@50) 5:00@50"));
        l.add(new Plan("Threshold 4 x 8 min", "At your FTP, with 4 min easy between.", "12:00@50-75 4x(8:00@100 4:00@50) 6:00@50"));
        l.add(new Plan("Over-unders 3 x 9 min", "Alternates just under and just over FTP.", "12:00@50-75 3x(2:00@95 1:00@105 2:00@95 1:00@105 2:00@95 1:00@105 5:00@50) 5:00@50"));
        l.add(new Plan("VO2 max 5 x 3 min", "Very hard, with 3 min easy between.", "12:00@50-75 5x(3:00@115 3:00@50) 8:00@50"));
        l.add(new Plan("Speed play 6 x 1 min", "Short and controlled. A light session.", "10:00@50-70 6x(1:00@98 2:00@48) 10:00@50"));
        l.add(new Plan("Sprints 8 x 15 s", "Short bursts, full recovery.", "15:00@50-75 8x(0:15@150 2:45@50) 6:00@50"));
        return Collections.unmodifiableList(l);
    }

    public static Plan ftpTest() {
        return new Plan("FTP test 20 min", "Do it on fresh legs. ERG is off for the two hard efforts, so use your gears. "
                + "In the 20 minutes, start at a pace you can hold and empty the tank in the last 5. FTP = 95% of that average.",
                "15:00@50-65 3x(1:00@88 1:00@48) 5:00@48 5:00@free 10:00@48 20:00@test 10:00@50");
    }

    public static Plan freeRun() {
        return new Plan("Free run", "The app records your run. Set speed and incline on the treadmill itself.", "180:00@free");
    }

    public static Plan freeRide() {
        return new Plan("Free ride", "No targets. Feels like a road; use your gears.", "180:00@free");
    }
}
