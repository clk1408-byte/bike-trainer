package ca.clk.biketrainer;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

/**
 * The leaderboard. Your ten best laps of each route are kept on the phone; the group's are on its server.
 * Your best lap is sent again each time you look, which does no harm, so nothing is lost while the server is off.
 */
final class Board {
    static volatile JSONObject now, last; // what the 3D view shows; the lap just finished
    private static int asked;

    private Board() {}

    /** Every course that comes with the app has a group leaderboard. Imported routes stay on this phone. */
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

    /** Fetches the list for this route. Call on the main thread; the answer appears in {@link #now}. */
    static void look(Context c, World w) {
        LapLog.send(c);
        running = Store.running(c);
        JSONArray mine = mine(c, w);
        String link = Store.prefs(c).getString("group", ""), key = w.key;
        int n = ++asked;
        if (running) { now = list(key, false, mine, "Your ten best runs on this phone"); return; }
        if (link.isEmpty() || !shared(key)) { now = list(key, false, mine, ""); return; }
        now = list(key, true, new JSONArray(), "Loading…");
        JSONObject b = new JSONObject();
        try {
            b.put("id", GroupRide.id(c)).put("name", name(c)).put("kit", Store.kit(c)).put("key", key);
            if (mine.length() > 0) for (String k : new String[]{"secs", "len", "w", "at"}) b.put(k, mine.getJSONObject(0).get(k));
        } catch (JSONException e) { DiagLog.add("Board: " + e); }
        new Thread(() -> {
            JSONObject r;
            try {
                r = list(key, true, new JSONObject(GroupRide.post(link.replace("/r/", "/board/"), b.toString())).getJSONArray("top"), "");
            } catch (Exception e) {
                DiagLog.add("Board: " + e);
                r = list(key, false, mine, String.valueOf(e.getMessage()).contains("404") ? "The Pi needs its newer server for the group leaderboard. Your own best laps:"
                        : "Can't reach the group server. Your own best laps:");
            }
            if (n == asked) now = r;
        }, "board").start();
    }

    private static JSONObject list(String key, boolean shared, JSONArray top, String note) {
        try { return new JSONObject().put("key", key).put("shared", shared).put("top", top).put("note", note); } catch (JSONException e) { return new JSONObject(); }
    }
}
