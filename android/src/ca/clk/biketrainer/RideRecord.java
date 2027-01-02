package ca.clk.biketrainer;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Set;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * The ride record the ride server keeps under a rider's Strava ID, for riders who connected Strava and said yes
 * (server/ride_history.py). It is filled from the rides saved on this phone, never from Strava: the day, world,
 * whether the world was finished, distance, climbing, riding time, and ride or run. Nothing else leaves.
 * The same lines are shared with the rider's other devices through Cloudflare (live/account.js), so that each shows them all.
 */
final class RideRecord {
    private RideRecord() { }

    private static final int MOST = 2000;
    private static boolean busy, again;
    private static final String CLOUD = "https://live.gpxrideworld.com/account/";

    /** "yes", "no", or "" when not asked yet. */
    static String choice(Context c) {
        SharedPreferences p = Store.prefs(c);
        String said = p.getString("record", "");
        return said.equals("yes") && p.getInt("record_v", 0) != 2 ? "" : said; // a yes given before devices shared it is asked again
    }

    /** The rider's own answer. Turning it off after a yes also deletes what the server keeps. */
    static void choose(Context c, boolean yes) {
        boolean was = "yes".equals(Store.prefs(c).getString("record", ""));
        if (!yes) tell(c, "delete");
        SharedPreferences.Editor e = Store.prefs(c).edit().putString("record", yes ? "yes" : "no").putInt("record_v", 2);
        if (yes) e.remove("record_off");
        else if (was) e.putBoolean("record_off", true);
        e.apply();
    }

    /** Whether to ask someone who was already connected: only once the server can keep a record. */
    static boolean ask(Context c) {
        return !Strava.server(c).isEmpty() && Store.prefs(c).getBoolean("record_ready", false) && choice(c).isEmpty();
    }

    static void clear(Context c) {
        forget(c);
        Store.prefs(c).edit().remove("record").remove("record_off").remove("record_v").apply();
    }

    /** This phone stops sharing ("leave", the record stays) or has it erased ("delete"). Sent in the background. */
    static void tell(Context any, String what) {
        final String key = Store.prefs(any).getString("cloud", "");
        forget(any);
        if (key.isEmpty()) return;
        new Thread(() -> {
            try { post(what, new JSONObject().put("key", key)); }
            catch (IOException | JSONException e) { DiagLog.add("Shared history: " + e); }
        }, "shared-history").start();
    }

    private static void forget(Context c) {
        Store.prefs(c).edit().remove("cloud").remove("cloud_drop").apply();
        new File(c.getFilesDir(), "cloud.json").delete();
    }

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
        try { toPi(c, p, ready); }
        catch (IOException e) {
            if (p.getString("cloud", "").isEmpty()) throw e;
            DiagLog.add("Ride record: " + e); // the shared history doesn't need the Pi once this phone has its key
        }
        share(c, p);
    }

    private static void toPi(Context c, SharedPreferences p, Runnable ready) throws IOException, JSONException {
        if (!p.getBoolean("record_ready", false)) {
            if (!Strava.record(c, new JSONObject().put("do", "info")).optBoolean("history")) return;
            p.edit().putBoolean("record_ready", true).apply();
            if (ready != null) ready.run();
        }
        if (p.getBoolean("record_off", false)) {
            Strava.record(c, new JSONObject().put("do", "history_off"));
            p.edit().remove("record_off").apply();
        }
        if (!"yes".equals(p.getString("record", ""))) return;
        JSONArray rides = new JSONArray();
        for (JSONObject one : rides(c, null).values()) rides.put(one);
        if (rides.length() > 0 && "yes".equals(p.getString("record", ""))) Strava.record(c, new JSONObject().put("do", "history").put("rides", rides));
    }

    /** One history for all the rider's devices. The first time, the Pi vouches for this phone; after that it isn't needed. */
    private static void share(Context c, SharedPreferences p) throws IOException, JSONException {
        if (!"yes".equals(choice(c))) return;
        String key = p.getString("cloud", "");
        if (key.isEmpty()) {
            String pass = Strava.record(c, new JSONObject().put("do", "cloud_pass")).getString("pass");
            key = post("join", new JSONObject().put("pass", pass)).getString("key");
            p.edit().putString("cloud", key).apply();
        }
        Combined all = combined(c, null);
        JSONArray add = new JSONArray(), drop = dropped(c);
        for (Map.Entry<String, JSONObject> mine : all.mine.entrySet()) if (!all.gone.contains(mine.getKey())) add.put(mine.getValue());
        JSONObject said;
        try { said = post("sync", new JSONObject().put("key", key).put("add", add).put("remove", drop)); }
        catch (SignedOut e) { // erased from another device: ask again, never put it back unasked
            forget(c);
            p.edit().remove("record_v").apply();
            throw e;
        }
        if (!key.equals(p.getString("cloud", ""))) return; // answered otherwise meanwhile
        try (FileOutputStream o = new FileOutputStream(new File(c.getFilesDir(), "cloud.json"))) {
            o.write(said.toString().getBytes(StandardCharsets.UTF_8));
        }
        synchronized (RideRecord.class) { // rides deleted while we were asking wait for the next time
            JSONArray now = dropped(c), rest = new JSONArray();
            for (int i = drop.length(); i < now.length(); i++) rest.put(now.get(i));
            p.edit().putString("cloud_drop", rest.toString()).apply();
        }
    }

    private static final class SignedOut extends IOException { SignedOut() { super("signed out"); } }

    private static JSONObject post(String what, JSONObject body) throws IOException, JSONException {
        HttpURLConnection h = (HttpURLConnection) new URL(CLOUD + what).openConnection();
        try {
            h.setConnectTimeout(20000);
            h.setReadTimeout(20000);
            h.setDoOutput(true);
            h.setRequestProperty("Content-Type", "text/plain");
            h.setRequestProperty("User-Agent", "GPXRideWorld");
            try (OutputStream o = h.getOutputStream()) { o.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
            int code = h.getResponseCode();
            if (code == 401) throw new SignedOut();
            if (code != 200) throw new IOException("Shared history answered " + code);
            StringBuilder s = new StringBuilder();
            try (BufferedReader r = new BufferedReader(new InputStreamReader(h.getInputStream(), StandardCharsets.UTF_8))) {
                for (String l; (l = r.readLine()) != null; ) s.append(l);
            }
            return new JSONObject(s.toString());
        } finally { h.disconnect(); }
    }

    private static JSONArray dropped(Context c) {
        try { return new JSONArray(Store.prefs(c).getString("cloud_drop", "[]")); }
        catch (JSONException e) { return new JSONArray(); }
    }

    /** The saved ride in this file, or a ride from another device, is being deleted: its line goes everywhere. */
    static synchronized void deleted(Context c, String file, JSONObject other) {
        if (!"yes".equals(choice(c))) return;
        try {
            JSONObject line = other != null ? other : rides(c, null).get(file);
            if (line != null) Store.prefs(c).edit().putString("cloud_drop", dropped(c).put(line).toString()).apply();
        } catch (JSONException e) { DiagLog.add("Shared history: " + e); }
    }

    /** This phone's rides and what the shared history adds or takes away (as shared() in web/core.js). */
    static final class Combined {
        Map<String, JSONObject> mine; // by file name, newest first
        final Set<String> gone = new HashSet<>(); // files whose ride was removed on another device
        final List<JSONObject> others = new ArrayList<>(); // rides only other devices have
    }

    static Combined combined(Context c, String fresh) throws JSONException {
        Combined all = new Combined();
        all.mine = rides(c, fresh);
        File file = new File(c.getFilesDir(), "cloud.json");
        if (!file.exists()) return all;
        List<JSONArray> kept = new ArrayList<>(), removed = new ArrayList<>();
        try {
            JSONObject said = new JSONObject(read(file));
            for (int i = 0; i < said.getJSONArray("rides").length(); i++) kept.add(said.getJSONArray("rides").getJSONArray(i));
            for (int i = 0; i < said.getJSONArray("removed").length(); i++) removed.add(said.getJSONArray("removed").getJSONArray(i));
        } catch (IOException e) { DiagLog.add("Shared history: " + e); }
        for (Map.Entry<String, JSONObject> m : all.mine.entrySet())
            if (!take(kept, m.getValue()) && take(removed, m.getValue())) all.gone.add(m.getKey());
        JSONArray drop = dropped(c);
        for (int i = 0; i < drop.length(); i++) take(kept, drop.getJSONObject(i)); // deleted here, not yet sent
        for (JSONArray l : kept) {
            all.others.add(new JSONObject().put("date", l.getString(0)).put("course", l.getString(1).equals("other") ? "own" : l.getString(1))
                    .put("done", l.getInt(2) == 1).put("m", l.getInt(3)).put("up", l.getInt(4)).put("secs", l.getInt(5)).put("run", l.getInt(6) == 1));
        }
        return all;
    }

    /** Takes out the line that is this ride: same distance, time and sport, the day at most one apart (time zones). */
    private static boolean take(List<JSONArray> lines, JSONObject o) throws JSONException {
        for (int i = 0; i < lines.size(); i++) {
            JSONArray l = lines.get(i);
            if (l.getInt(3) == o.getInt("m") && l.getInt(5) == o.getInt("secs") && (l.getInt(6) == 1) == o.getBoolean("run")
                    && Math.abs(LocalDate.parse(l.getString(0)).toEpochDay() - LocalDate.parse(o.getString("date")).toEpochDay()) <= 1) {
                lines.remove(i);
                return true;
            }
        }
        return false;
    }

    /** What a route is called, for a ride known only by its line. */
    static String worldName(String course, boolean run) {
        switch (course) {
            case "parkway": return "Cartier Parkway";
            case "villeneuve": return "Circuit Gilles Villeneuve";
            case "paris": return "Paris along the Seine";
            case "central-park": return "Central Park";
            case "frank-kenny": return "Frank Kenny Road";
            case "amsterdam": return "Amsterdam, Edam, Purmerend";
            case "velodrome": return "Velodrome race";
            case "bolivia": return "Death Road";
            case "champlain": return "Champlain Lookout";
            case "dubai": return "The Palm";
            case "mexico-city": return "Mexico City";
            case "pollenca": return "Port de Pollença";
            case "rushmore": return "Mount Rushmore loop";
            case "tremblant": return "Mont-Tremblant triathlon course";
            case "moraine": return "Moraine Lake";
            case "bolivia-up": return "Death Road, uphill";
            case "athens": return "Panathenaic Stadium";
            default: return run ? "Run" : "Ride";
        }
    }

    /**
     * The saved rides as the badges count them (tools/world_badges.js), the same lines as the ride record; nothing
     * is sent. {@code fresh}: the file of the ride just finished, marked so its new badges can be shown.
     */
    static String forBadges(Context c, String fresh) {
        try {
            Combined all = combined(c, fresh);
            JSONArray a = new JSONArray();
            for (Map.Entry<String, JSONObject> m : all.mine.entrySet()) if (!all.gone.contains(m.getKey())) a.put(m.getValue());
            for (JSONObject o : all.others) a.put(o);
            return a.toString();
        }
        catch (JSONException e) { DiagLog.add("Badges: " + e); return "[]"; }
    }

    /** Every saved ride as the server takes it. Each is read once and then remembered in record.json. */
    private static final Object READING = new Object(); // one reader at a time, without holding up sync()

    private static Map<String, JSONObject> rides(Context c, String fresh) throws JSONException {
        synchronized (READING) { return read(c, fresh); }
    }

    private static Map<String, JSONObject> read(Context c, String fresh) throws JSONException {
        File file = new File(c.getFilesDir(), "record.json");
        JSONObject seen = new JSONObject(), keep = new JSONObject();
        try { if (file.exists()) seen = new JSONObject(read(file)); }
        catch (IOException | JSONException e) { DiagLog.add("Ride record: " + e); }
        List<Long> laps = lapTimes(c);
        Map<String, JSONObject> all = new LinkedHashMap<>();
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
            all.put(f.getName(), one);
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
