package ca.clk.biketrainer;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * The ride record the ride server keeps under a rider's Strava ID, for riders who connected Strava and said yes
 * (server/ride_history.py). It is filled from the rides saved on this phone, never from Strava: the day, world,
 * whether the world was finished, distance, climbing, riding time, and ride or run. Nothing else leaves.
 */
final class RideRecord {
    private RideRecord() { }

    private static final int MOST = 2000;
    private static boolean busy, again;

    /** "yes", "no", or "" when not asked yet. */
    static String choice(Context c) { return Store.prefs(c).getString("record", ""); }

    /** The rider's own answer. Turning it off after a yes also deletes what the server keeps. */
    static void choose(Context c, boolean yes) {
        boolean was = "yes".equals(choice(c));
        SharedPreferences.Editor e = Store.prefs(c).edit().putString("record", yes ? "yes" : "no");
        if (yes) e.remove("record_off");
        else if (was) e.putBoolean("record_off", true);
        e.apply();
    }

    /** Whether to ask someone who was already connected: only once the server can keep a record. */
    static boolean ask(Context c) {
        return !Strava.server(c).isEmpty() && Store.prefs(c).getBoolean("record_ready", false) && choice(c).isEmpty();
    }

    static void clear(Context c) { Store.prefs(c).edit().remove("record").remove("record_off").apply(); }

    /**
     * Sends the server what it hasn't had; sending the same rides again adds nothing there. Quiet on failure:
     * it is tried again at the next opening or ride.
     * @param ready run (on a background thread) when the server is first found able to keep a record
     */
    static synchronized void sync(Context any, Runnable ready) {
        if (Strava.server(any).isEmpty()) return;
        if (busy) { again = true; return; }
        busy = true;
        final Context c = any.getApplicationContext();
        new Thread(() -> {
            try {
                do {
                    once(c, ready);
                } while (more());
            } catch (Exception e) {
                DiagLog.add("Ride record: " + e);
                synchronized (RideRecord.class) { busy = again = false; }
            }
        }, "ride-record").start();
    }

    private static synchronized boolean more() {
        if (again) { again = false; return true; }
        busy = false;
        return false;
    }

    private static void once(Context c, Runnable ready) throws IOException, JSONException {
        SharedPreferences p = Store.prefs(c);
        if (!p.getBoolean("record_ready", false)) {
            if (!Strava.record(c, new JSONObject().put("do", "info")).optBoolean("history")) return;
            p.edit().putBoolean("record_ready", true).apply();
            if (ready != null) ready.run();
        }
        if (p.getBoolean("record_off", false)) {
            Strava.record(c, new JSONObject().put("do", "history_off"));
            p.edit().remove("record_off").apply();
        }
        if (!"yes".equals(choice(c))) return;
        JSONArray rides = rides(c, null);
        if (rides.length() > 0 && "yes".equals(choice(c))) Strava.record(c, new JSONObject().put("do", "history").put("rides", rides));
    }

    /**
     * The saved rides as the badges count them (tools/world_badges.js), the same lines as the ride record; nothing
     * is sent. {@code fresh}: the file of the ride just finished, marked so its new badges can be shown.
     */
    static String forBadges(Context c, String fresh) {
        try { return rides(c, fresh).toString(); }
        catch (JSONException e) { DiagLog.add("Badges: " + e); return "[]"; }
    }

    /** Every saved ride as the server takes it. Each is read once and then remembered in record.json. */
    private static final Object READING = new Object(); // one reader at a time, without holding up sync()

    private static JSONArray rides(Context c, String fresh) throws JSONException {
        synchronized (READING) { return read(c, fresh); }
    }

    private static JSONArray read(Context c, String fresh) throws JSONException {
        File file = new File(c.getFilesDir(), "record.json");
        JSONObject seen = new JSONObject(), keep = new JSONObject();
        try { if (file.exists()) seen = new JSONObject(read(file)); }
        catch (IOException | JSONException e) { DiagLog.add("Ride record: " + e); }
        List<Long> laps = lapTimes(c);
        JSONArray all = new JSONArray();
        List<File> saved = Store.rides(c);
        for (File f : saved.subList(0, Math.min(MOST, saved.size()))) {
            JSONObject one = seen.optJSONObject(f.getName());
            if (one == null) {
                Ride r;
                try { r = Ride.load(f); } catch (IOException e) { DiagLog.add("Ride record: " + e); continue; }
                if (r.samples.isEmpty()) continue;
                one = new JSONObject().put("date", new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(r.startMs)))
                        .put("done", r.finishedALap(laps)).put("m", Math.round(r.distM)).put("up", Math.round(r.ascentM))
                        .put("secs", r.movingS).put("run", r.run);
                if (r.course != null) one.put("course", r.course);
                else if (r.route != null) one.put("name", r.route); // saved before rides noted the world's id
            }
            keep.put(f.getName(), one);
            if (f.getName().equals(fresh)) one = new JSONObject(one.toString()).put("fresh", true);
            all.put(one);
        }
        try (FileOutputStream o = new FileOutputStream(file)) { o.write(keep.toString().getBytes(StandardCharsets.UTF_8)); }
        catch (IOException e) { DiagLog.add("Ride record: " + e); }
        return all;
    }

    /** When laps were finished, in seconds: from the lap summaries, and from the best laps for those before them. */
    private static List<Long> lapTimes(Context c) {
        List<Long> at = new ArrayList<>();
        File file = new File(c.getFilesDir(), "laps.jsonl");
        if (file.exists()) {
            try {
                for (String l : read(file).split("\n")) {
                    try { at.add(new JSONObject(l).optLong("at")); } catch (JSONException ignored) { }
                }
            } catch (IOException e) { DiagLog.add("Ride record: " + e); }
        }
        for (Map.Entry<String, ?> e : Store.prefs(c).getAll().entrySet()) {
            if (!e.getKey().startsWith("laps_")) continue;
            try {
                JSONArray a = new JSONArray(String.valueOf(e.getValue()));
                for (int i = 0; i < a.length(); i++) at.add(a.getJSONObject(i).optLong("at"));
            } catch (JSONException x) { DiagLog.add("Ride record: " + x); }
        }
        return at;
    }

    private static String read(File f) throws IOException {
        StringBuilder s = new StringBuilder();
        try (BufferedReader r = new BufferedReader(new InputStreamReader(new FileInputStream(f), StandardCharsets.UTF_8))) {
            for (String l; (l = r.readLine()) != null; ) s.append(l).append('\n');
        }
        return s.toString();
    }
}
