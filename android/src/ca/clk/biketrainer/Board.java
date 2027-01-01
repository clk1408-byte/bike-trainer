package ca.clk.biketrainer;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * The leaderboard. Your ten best laps of each route are kept on the phone. Everybody's is on the Pi (server/ride_world.py):
 * every rider's best lap of every course goes there, the ones ridden before too, until they turn it off. What the Pi hasn't
 * had yet goes the next time, so nothing is lost while it is off.
 */
final class Board {
    static volatile JSONObject now, last; // what the 3D view shows; the lap just finished
    private static int asked;
    private static boolean sharing;

    private Board() {}

    /** Every course that comes with the app has a shared leaderboard. Imported routes stay on this phone. */
    private static boolean shared(String key) { return !key.equals("own") && !key.startsWith("pack-"); }

    private static boolean running; // runs have their own lists, never the group's

    private static String place(World w) { return "laps_" + (running ? "run-" : "") + ("own".equals(w.key) ? "own-" + Math.round(w.length) : w.key); }

    private static JSONArray mine(Context c, World w) {
        try { return new JSONArray(Store.prefs(c).getString(place(w), "[]")); } catch (JSONException e) { return new JSONArray(); }
    }

    private static String name(Context c) {
        String n = Store.prefs(c).getString("rider_name", "");
        return n.isEmpty() ? "Rider" : n;
    }

    /** The route was just finished. Counts only when it was ridden from the start line. */
    static void lap(Context c, World w, Ride.Sample end) {
        running = Store.running(c);
        last = null;
        if (!w.finished() || !w.whole || w.clock < 1 || RideService.demo) return;
        long began = w.began;
        try {
            int secs = w.lapSeconds(System.currentTimeMillis());
            JSONObject r = new JSONObject().put("name", name(c)).put("kit", Store.kit(c)).put("kmh", Math.round(w.length / secs * 360) / 100.0)
                    .put("secs", secs).put("moving", Math.round(w.clock)).put("len", w.length).put("w", w.lapWatts()).put("at", System.currentTimeMillis() / 1000);
            last = r;
            JSONArray old = mine(c, w), all = new JSONArray();
            List<JSONObject> l = new ArrayList<>();
            l.add(r);
            for (int i = 0; i < old.length(); i++) l.add(old.getJSONObject(i));
            l.sort((a, b) -> Double.compare(b.optDouble("kmh"), a.optDouble("kmh")));
            for (int i = 0; i < l.size() && i < 10; i++) all.put(l.get(i));
            Store.prefs(c).edit().putString(place(w), all.toString()).apply();
            List<Ride.Sample> ridden = new ArrayList<>();
            try { ridden.addAll(Ride.load(Store.activeJournal(c)).samples); } catch (IOException e) { DiagLog.add("Lap: " + e); }
            ridden.add(end);
            LapLog.add(c, place(w).substring(5), shared(w.key) && !running, running, r, Ride.lapFigures(ridden, began));
        } catch (JSONException e) { DiagLog.add("Lap: " + e); }
        look(c, w);
    }

    /** Everybody is on the shared board unless they turned it off. */
    static boolean on(Context c) { return !Store.prefs(c).getString("world", "").equals("no"); }

    /** The name on the shared board: the rider's own, or a made-up one like "Rider 482". */
    static String publicName(Context c) {
        String n = Store.prefs(c).getString("rider_name", "").trim();
        return n.isEmpty() ? "Rider " + (Integer.parseInt(secret(c).substring(0, 6), 16) % 900 + 100) : n;
    }

    /** The Parkway was changed once and only its start moved: laps saved on the first course count on the second. */
    private static synchronized void carryOver(Context c) {
        SharedPreferences p = Store.prefs(c);
        for (String k : new String[]{"laps_parkway", "laps_run-parkway"}) {
            if (!p.contains(k)) continue;
            try {
                List<JSONObject> l = new ArrayList<>();
                for (String from : new String[]{k, k + ".2"}) {
                    JSONArray a = new JSONArray(p.getString(from, "[]"));
                    for (int i = 0; i < a.length(); i++) l.add(a.getJSONObject(i));
                }
                l.sort((a, b) -> Double.compare(b.optDouble("kmh"), a.optDouble("kmh")));
                JSONArray all = new JSONArray();
                for (int i = 0; i < l.size() && i < 10; i++) all.put(l.get(i));
                p.edit().putString(k + ".2", all.toString()).remove(k).apply();
            } catch (JSONException e) { DiagLog.add("Board: " + e); }
        }
    }

    /** The best lap of every course ridden on this phone that has a shared board. */
    private static Map<String, JSONObject> best(Context c) {
        Map<String, JSONObject> l = new HashMap<>();
        for (Map.Entry<String, ?> e : Store.prefs(c).getAll().entrySet()) {
            String k = e.getKey();
            if (!k.startsWith("laps_") || k.startsWith("laps_run-") || !shared(k.substring(5))) continue;
            try {
                JSONObject lap = new JSONArray(String.valueOf(e.getValue())).optJSONObject(0);
                if (lap != null) l.put(k.substring(5), lap);
            } catch (JSONException x) { DiagLog.add("Board: " + x); }
        }
        return l;
    }

    /** A long random number that only this phone and the Pi see: it is what lets nobody else change your row. */
    private static synchronized String secret(Context c) {
        String s = Store.prefs(c).getString("world_id", "");
        if (s.isEmpty()) {
            byte[] b = new byte[16];
            new SecureRandom().nextBytes(b);
            StringBuilder t = new StringBuilder();
            for (byte x : b) t.append(String.format("%02x", x & 255));
            s = t.toString();
            Store.prefs(c).edit().putString("world_id", s).apply();
        }
        return s;
    }

    private static JSONObject lapFor(Context c, String key, JSONObject lap) throws JSONException {
        JSONObject b = new JSONObject().put("key", key).put("id", secret(c)).put("name", publicName(c));
        if (lap != null) for (String k : new String[]{"secs", "len", "w", "at"}) b.put(k, lap.get(k));
        return b;
    }

    /** Turning it on or off, from Settings or the leaderboard itself. */
    static void share(Context c, boolean yes) {
        SharedPreferences.Editor e = Store.prefs(c).edit().putString("world", yes ? "yes" : "no").remove("world_sent");
        if (yes) e.remove("world_leave");
        else if (Store.prefs(c).contains("world_id")) e.putBoolean("world_leave", true);
        e.apply();
        send(c);
    }

    /**
     * "Delete my data": the Pi forgets this phone, on the leaderboard, in the lap summaries and at Strava. The leaderboard
     * goes off first, so nothing is sent again meanwhile. Runs on a background thread.
     */
    static void forget(Context c) throws Exception {
        SharedPreferences p = Store.prefs(c);
        String was = p.getString("world", "");
        p.edit().putString("world", "no").remove("lapout").apply();
        try {
            JSONObject b = new JSONObject().put("id", GroupRide.id(c));
            if (p.contains("world_id")) b.put("world", secret(c));
            if (!p.getString("strava_rider", "").isEmpty()) b.put("rider", p.getString("strava_rider", ""));
            Set<String> to = new LinkedHashSet<>();
            to.add(c.getString(R.string.world_board).replaceAll("/world$", "/forget"));
            String group = p.getString("group", "");
            if (!group.isEmpty()) to.add(group.replaceAll("/r/.*$", "/forget"));
            for (String u : to) GroupRide.post(u, b.toString());
            Strava.forget(c);
            RideRecord.clear(c);
        } catch (Exception e) {
            p.edit().putString("world", was).apply();
            throw e;
        }
        p.edit().remove("world_leave").remove("world_sent").remove("strava_rider").apply();
    }

    /** Sends what the Pi hasn't had: a best lap or a new name, or that the rider wants to come off. */
    static void send(Context any) {
        final Context c = any.getApplicationContext();
        carryOver(c);
        synchronized (Board.class) {
            if (sharing) return;
            sharing = true;
        }
        new Thread(() -> {
            try {
                SharedPreferences p = Store.prefs(c);
                String to = c.getString(R.string.world_board);
                if (p.getBoolean("world_leave", false)) {
                    GroupRide.post(to, new JSONObject().put("id", secret(c)).put("remove", true).toString());
                    p.edit().remove("world_leave").apply();
                }
                if (!on(c)) return;
                for (Map.Entry<String, JSONObject> e : best(c).entrySet()) {
                    if (!on(c)) return;
                    String mark = e.getValue().optInt("secs") + " " + publicName(c);
                    if (mark.equals(new JSONObject(p.getString("world_sent", "{}")).optString(e.getKey()))) continue;
                    try {
                        GroupRide.post(to, lapFor(c, e.getKey(), e.getValue()).toString());
                    } catch (Exception x) {
                        // 400: it will never be taken. 409: an older course, or one the Pi hasn't heard of yet
                        String m = String.valueOf(x.getMessage());
                        if (m.endsWith("answered 409")) continue;
                        if (!m.endsWith("answered 400")) throw x;
                    }
                    p.edit().putString("world_sent", new JSONObject(p.getString("world_sent", "{}")).put(e.getKey(), mark).toString()).apply();
                }
            } catch (Exception e) {
                DiagLog.add("Board: " + e);
            } finally {
                sharing = false;
            }
        }, "world-board").start();
    }

    /** Fetches the list for this route. Call on the main thread; the answer appears in {@link #now}. */
    static void look(Context c, World w) {
        LapLog.send(c);
        send(c);
        running = Store.running(c);
        JSONArray mine = mine(c, w);
        String key = w.key;
        int n = ++asked;
        if (running) { now = list(key, false, mine, "Your ten best runs on this phone"); return; }
        if (!shared(key)) { now = list(key, false, mine, ""); return; }
        boolean yes = on(c);
        String as = publicName(c);
        now = list(key, true, new JSONArray(), "Loading…");
        JSONObject b = new JSONObject();
        try {
            if (yes) b = lapFor(c, key, mine.length() > 0 ? mine.getJSONObject(0) : null);
            else b.put("key", key);
        } catch (JSONException e) { DiagLog.add("Board: " + e); }
        String body = b.toString();
        new Thread(() -> {
            JSONObject r;
            try {
                String answer;
                try {
                    answer = GroupRide.post(c.getString(R.string.world_board), body);
                } catch (Exception e) {
                    if (!String.valueOf(e.getMessage()).endsWith("answered 400")) throw e;
                    answer = GroupRide.post(c.getString(R.string.world_board), new JSONObject().put("key", key).toString()); // a lap it won't take: still show the list
                }
                r = list(key, true, new JSONObject(answer).getJSONArray("top"), "");
            } catch (Exception e) {
                DiagLog.add("Board: " + e);
                r = list(key, false, mine, String.valueOf(e.getMessage()).endsWith("answered 404") ? "The Pi needs its newer server for the shared leaderboard. Your own best laps:"
                        : String.valueOf(e.getMessage()).endsWith("answered 409") ? "The Pi doesn't know this course yet. Your own best laps:"
                        : "Can't reach the shared leaderboard. Your own best laps:");
            }
            try { r.put("join", !yes).put("as", yes ? as : ""); } catch (JSONException ignored) { }
            if (n == asked) now = r;
        }, "board").start();
    }

    private static JSONObject list(String key, boolean shared, JSONArray top, String note) {
        try { return new JSONObject().put("key", key).put("shared", shared).put("top", top).put("note", note); } catch (JSONException e) { return new JSONObject(); }
    }
}
