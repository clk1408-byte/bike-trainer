package ca.clk.biketrainer;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** Settings and saved rides (all on the phone, nothing leaves it except what Settings says, such as rides sent to a connected Strava). */
final class Store {
    private Store() {}

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("bike", Context.MODE_PRIVATE);
    }

    /** The ride being recorded right now (crash-safe journal). */
    static File activeJournal(Context c) { return new File(c.getFilesDir(), "active.csv"); }

    static File ridesDir(Context c) {
        File d = new File(c.getFilesDir(), "rides");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    /** Saved rides, newest first. */
    static List<File> rides(Context c) {
        File[] files = ridesDir(c).listFiles();
        List<File> list = new ArrayList<>();
        if (files != null) {
            for (File f : files) if (f.getName().endsWith(".csv")) list.add(f);
        }
        Collections.sort(list, (a, b) -> b.getName().compareTo(a.getName()));
        return list;
    }

    static File metaFile(File ride) {
        return new File(ride.getParentFile(), ride.getName().replace(".csv", ".json"));
    }

    static JSONObject meta(File ride) {
        try {
            File m = metaFile(ride);
            if (!m.exists()) return new JSONObject();
            byte[] b = new byte[(int) m.length()];
            try (RandomAccessFile r = new RandomAccessFile(m, "r")) { r.readFully(b); }
            return new JSONObject(new String(b, StandardCharsets.UTF_8));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    static void saveMeta(File ride, JSONObject meta) {
        try (FileOutputStream o = new FileOutputStream(metaFile(ride))) {
            o.write(meta.toString().getBytes(StandardCharsets.UTF_8));
        } catch (IOException ignored) { }
    }

    /**
     * Turns the active journal into a saved ride. Returns the saved file, or null if nothing was
     * recorded (the journal is then deleted).
     */
    static File finishJournal(Context c) {
        File j = activeJournal(c);
        if (!j.exists()) return null;
        try {
            Ride w = Ride.load(j);
            if (w.samples.size() < 10) { j.delete(); return null; } // under 10 seconds: not a ride
            if (!w.finished) {
                try (FileOutputStream o = new FileOutputStream(j, true)) {
                    long end = w.samples.get(w.samples.size() - 1).t;
                    o.write(("\nE," + end + "\n").getBytes(StandardCharsets.UTF_8));
                }
            }
            File dest = new File(ridesDir(c), w.startMs + ".csv");
            if (!j.renameTo(dest)) return null;
            return dest;
        } catch (IOException e) {
            return null;
        }
    }

    static void delete(File ride) {
        metaFile(ride).delete();
        ride.delete();
    }

    /** Running on a treadmill instead of riding a bike trainer. */
    static boolean running(Context c) { return "run".equals(prefs(c).getString("sport", "ride")); }

    /** The runner's machine turned out to be a foot pod or watch, not a treadmill. */
    static boolean pod(Context c) { return prefs(c).getBoolean("pod", false); }

    /** The runner's correction of the pod's speed, in percent. */
    static int podPercent(Context c) { return prefs(c).getInt("pod_percent", 100); }

    /** Where the chosen machine's address is kept. */
    static String machine(Context c) { return running(c) ? "treadmill" : "trainer"; }

    static int ftp(Context c) { return prefs(c).getInt("ftp", 0); }

    /** Your outfit in the 3D view; see RIDER in tools/world_places.js. */
    static String kit(Context c) { return prefs(c).getString("kit", "navy"); }

    static int riderKg(Context c) { return prefs(c).getInt("weight", 75); }

    static final float BIKE_KG = 8.165f; // 18 lb

    static final int EASY_5K = 2100; // 35 minutes

    /** A comfortable 5 km, in seconds: said in Settings, or what follows from the pace for the guided runs, or 35 minutes. */
    static int easy5k(Context c) {
        int s = prefs(c).getInt("easy5k", 0);
        float v = prefs(c).getFloat("run5k", 0);
        return s > 0 ? s : v > 0 ? (int) Math.round(18000 / (v * .79)) : EASY_5K;
    }

    static float bikeKg(Context c) { return prefs(c).getFloat("bike_kg", BIKE_KG); }

    static double totalKg(Context c) { return riderKg(c) + bikeKg(c); }
}
