package ca.clk.biketrainer;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * A recorded ride, read from its journal. Plain Java.
 * Journal (one line per second, written as you ride, so a crash loses at most a second):
 *   H,startMs,ftp,name|note|workout text
 *   S,timeMs,watts,cadence,km/h,metres,heartRate,targetWatts,workoutSecond[,altitude]    (-1 = no value)
 *   W,place on the route (see World.place), so a ride can go on after a crash
 *   R,name of the route              (written when the ride gets one)
 *   K,run                          (a run on a treadmill; without it, a ride)
 *   C,id of the route              (beside its name; rides saved by older versions have none)
 *   E,timeMs
 */
public final class Ride {
    public static final class Sample {
        public long t;
        public int watts, cadence, hr, target, pos;
        public double kmh, distM, alt = Double.NaN; // altitude only on virtual routes with hills
    }

    /** A longer gap between samples than this (seconds) is a pause. */
    public static final int GAP_S = 5;

    public long startMs, endMs;
    public int ftp;
    public Plan plan = Plan.freeRide();
    public boolean finished, run;
    static final String RUN = "K,run";
    public String route;             // name of the virtual route, or null
    public String place;             // last place on a virtual route, or null
    public String course;            // id of the virtual route, or null
    public final List<Sample> samples = new ArrayList<>();

    // Summary
    public int movingS, elapsedS, avgWatts, maxWatts, normWatts, kj, avgCadence = -1, maxCadence = -1, avgHr = -1, maxHr = -1;
    public double distM, maxKmh, ascentM;
    public boolean hills;

    public static String header(long startMs, int ftp, Plan p) {
        return "H," + startMs + "," + ftp + "," + (p.name.replace('|', ' ') + "|" + p.note.replace('|', ' ') + "|" + p.text).replace('\n', ' ');
    }

    public static String routeLine(String name) { return "R," + name.replace('\n', ' '); }

    public static String courseLine(String key) { return "C," + key.replace('\n', ' '); }

    /** Was a lap of the route completed during this ride? Lap times are in seconds. */
    public boolean finishedALap(Iterable<Long> lapTimes) {
        for (long at : lapTimes) if (at >= startMs / 1000 - 5 && at <= endMs / 1000 + 5) return true;
        return false;
    }

    /** The title on Strava: the route, and the workout if it was more than a free ride. */
    public String title() {
        String what = route == null || route.equals(plan.name) ? plan.name : plan.steps.size() == 1 ? route : route + ": " + plan.name;
        return "GPX Ride World - " + what;
    }

    public static String line(Sample s) {
        return String.format(Locale.US, "S,%d,%d,%d,%.2f,%.1f,%d,%d,%d", s.t, s.watts, s.cadence, s.kmh, s.distM, s.hr, s.target, s.pos)
                + (Double.isNaN(s.alt) ? "" : String.format(Locale.US, ",%.2f", s.alt));
    }

    public static Ride parse(List<String> lines) {
        Ride r = new Ride();
        for (String line : lines) {
            try {
                if (line.startsWith("H,")) {
                    String[] p = line.split(",", 4);
                    r.startMs = Long.parseLong(p[1]);
                    r.ftp = Integer.parseInt(p[2]);
                    String[] w = p[3].split("\\|", 3);
                    r.plan = new Plan(w[0], w[1], w[2]);
                } else if (line.startsWith("S,")) {
                    String[] p = line.split(",");
                    if (p.length != 9 && p.length != 10) continue; // half-written line after a crash
                    Sample s = new Sample();
                    s.t = Long.parseLong(p[1]);
                    s.watts = Integer.parseInt(p[2]);
                    s.cadence = Integer.parseInt(p[3]);
                    s.kmh = Double.parseDouble(p[4]);
                    s.distM = Double.parseDouble(p[5]);
                    s.hr = Integer.parseInt(p[6]);
                    s.target = Integer.parseInt(p[7]);
                    s.pos = Integer.parseInt(p[8].trim());
                    if (p.length == 10) s.alt = Double.parseDouble(p[9]);
                    r.samples.add(s);
                } else if (line.startsWith("W,")) {
                    if (line.split(",", 8).length == 8) r.place = line.substring(2);
                } else if (line.equals(RUN)) {
                    r.run = true;
                } else if (line.startsWith("R,")) {
                    if (line.length() > 2) r.route = line.substring(2);
                } else if (line.startsWith("C,")) {
                    if (line.length() > 2) r.course = line.substring(2);
                } else if (line.startsWith("E,")) {
                    r.endMs = Long.parseLong(line.substring(2).trim());
                    r.finished = true;
                }
            } catch (RuntimeException e) {
                // Skip a damaged line and keep going.
            }
        }
        if (r.startMs == 0 && !r.samples.isEmpty()) r.startMs = r.samples.get(0).t;
        r.compute();
        return r;
    }

    public static Ride load(File f) throws IOException {
        List<String> lines = new ArrayList<>();
        try (BufferedReader r = new BufferedReader(new InputStreamReader(new FileInputStream(f), StandardCharsets.UTF_8))) {
            String line;
            while ((line = r.readLine()) != null) lines.add(line);
        }
        return parse(lines);
    }

    private void compute() {
        if (samples.isEmpty()) return;
        Stats all = new Stats();
        for (Sample s : samples) all.add(s);
        movingS = samples.size();
        avgWatts = all.avgWatts(); maxWatts = all.maxWatts;
        avgCadence = all.avgCadence(); maxCadence = all.maxCadence;
        avgHr = all.avgHr(); maxHr = all.maxHr; maxKmh = all.maxKmh;
        kj = (int) Math.round(all.wattSum / 1000.0);
        distM = samples.get(samples.size() - 1).distM;
        long first = samples.get(0).t, last = samples.get(samples.size() - 1).t;
        elapsedS = (int) Math.max(movingS, (last - first) / 1000 + 1);
        if (endMs == 0) endMs = last;
        for (int i = 0; i < samples.size(); i++) {
            double h = samples.get(i).alt;
            if (Double.isNaN(h)) continue;
            hills = true;
            double before = i == 0 ? h : samples.get(i - 1).alt;
            // Back to the start of the route is no climb.
            if (h > before && h - before <= 3 + .4 * (samples.get(i).distM - samples.get(i - 1).distM)) ascentM += h - before;
        }
        // Normalized power: 30 s rolling average, 4th-power mean
        double window = 0, sum = 0; int n = 0;
        for (int i = 0; i < samples.size(); i++) {
            window += Math.max(0, samples.get(i).watts);
            if (i >= 30) window -= Math.max(0, samples.get(i - 30).watts);
            if (i >= 29) { sum += Math.pow(window / 30, 4); n++; }
        }
        normWatts = n == 0 ? avgWatts : (int) Math.round(Math.pow(sum / n, 0.25));
    }

    /** The most watts held for this many seconds without a pause, or -1. One sample is one second of riding. */
    public static int best(List<Sample> l, int seconds) {
        long sum = 0, most = -1;
        for (int i = 0, from = 0; i < l.size(); i++) {
            if (i > 0 && l.get(i).t - l.get(i - 1).t > GAP_S * 1000) { from = i; sum = 0; }
            sum += Math.max(0, l.get(i).watts);
            if (i - from >= seconds) sum -= Math.max(0, l.get(i - seconds).watts);
            if (i - from >= seconds - 1) most = Math.max(most, sum);
        }
        return most < 0 ? -1 : (int) Math.round((double) most / seconds);
    }

    /** What a lap that began at this moment adds up to: best 5 and 20 minute watts, heart rate and cadence; -1 when there is none. */
    public static int[] lapFigures(List<Sample> all, long began) {
        List<Sample> l = new ArrayList<>();
        Stats st = new Stats();
        for (Sample s : all) if (s.t > began) { l.add(s); st.add(s); }
        return new int[]{best(l, 300), best(l, 1200), st.avgHr(), st.avgCadence()};
    }

    /** Running totals for a ride or one step of it. */
    static final class Stats {
        int count, maxWatts, maxCadence = -1, maxHr = -1;
        long wattSum;
        double maxKmh;
        private long cadSum, hrSum;
        private int cadCount, hrCount;

        void add(Sample s) {
            count++;
            wattSum += Math.max(0, s.watts);
            maxWatts = Math.max(maxWatts, s.watts);
            maxKmh = Math.max(maxKmh, s.kmh);
            if (s.cadence > 0) { cadSum += s.cadence; cadCount++; maxCadence = Math.max(maxCadence, s.cadence); }
            if (s.hr > 0) { hrSum += s.hr; hrCount++; maxHr = Math.max(maxHr, s.hr); }
        }
        int avgWatts() { return count == 0 ? 0 : (int) Math.round((double) wattSum / count); }
        int avgCadence() { return cadCount == 0 ? -1 : (int) Math.round((double) cadSum / cadCount); }
        int avgHr() { return hrCount == 0 ? -1 : (int) Math.round((double) hrSum / hrCount); }
    }

    /** Average power of a completed FTP test effort, or -1. */
    public int testWatts() {
        for (int i = 0; i < plan.steps.size(); i++) {
            Plan.Step step = plan.steps.get(i);
            if (step.kind != Plan.TEST) continue;
            Stats st = new Stats();
            for (Sample s : samples) if (s.pos >= step.start && s.pos < step.start + step.seconds) st.add(s);
            if (st.count >= step.seconds - 5) return st.avgWatts();
        }
        return -1;
    }

    public static int ftpFrom(int testWatts) { return (int) Math.round(testWatts * 0.95); }

    public double avgKmh() { return movingS > 0 ? distM / movingS * 3.6 : 0; }

    public static String hms(int s) {
        if (s < 0) s = 0;
        int h = s / 3600, m = (s / 60) % 60, sec = s % 60;
        return h > 0 ? String.format(Locale.US, "%d:%02d:%02d", h, m, sec) : String.format(Locale.US, "%d:%02d", m, sec);
    }

    public static String km(double m) { return String.format(Locale.US, "%.1f", m / 1000.0); }
}
