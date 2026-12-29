package ca.clk.biketrainer;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.SharedPreferences;
import android.text.InputFilter;
import android.text.InputType;
import android.widget.EditText;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * The leaderboard. Your ten best laps of each route are kept on the phone. Everybody's is on the Pi (server/ride_world.py):
 * a rider who says yes has the best lap of every course sent there, the ones ridden before that too. What the Pi hasn't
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

    /** "yes", "no", or "" before the rider was asked. */
    static String answer(Context c) { return Store.prefs(c).getString("world", ""); }

    /** True when there are laps to put on the shared board and nobody has asked about it yet. */
    static boolean toAsk(Context c) { return answer(c).isEmpty() && !best(c).isEmpty(); }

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
        JSONObject b = new JSONObject().put("key", key).put("id", secret(c)).put("name", name(c));
        if (lap != null) for (String k : new String[]{"secs", "len", "w", "at"}) b.put(k, lap.get(k));
        return b;
    }

    /** Joining or leaving, from the question below or from Settings. */
    static void share(Context c, boolean yes) {
        SharedPreferences.Editor e = Store.prefs(c).edit().putString("world", yes ? "yes" : "no").remove("world_sent");
        if (yes) e.remove("world_leave");
        else if (Store.prefs(c).contains("world_id")) e.putBoolean("world_leave", true);
        e.apply();
        send(c);
    }

    /** Sends what the Pi hasn't had: a best lap or a new name, or that the rider wants to come off. */
    static void send(Context any) {
        final Context c = any.getApplicationContext();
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
                if (!answer(c).equals("yes")) return;
                for (Map.Entry<String, JSONObject> e : best(c).entrySet()) {
                    if (!answer(c).equals("yes")) return;
                    String mark = e.getValue().optInt("secs") + " " + name(c);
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

    /** Asks whether to put your laps on everybody's board, and under which name. */
    static void ask(Activity a, Runnable after) {
        EditText name = new EditText(a);
        name.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_WORDS);
        name.setFilters(new InputFilter[]{new InputFilter.LengthFilter(20)});
        name.setHint("Your name on the leaderboard");
        name.setText(Store.prefs(a).getString("rider_name", ""));
        AlertDialog d = new AlertDialog.Builder(a).setTitle("Join the leaderboard?")
                .setMessage("Everybody using the app sees it: your name, speed, time, watts and date. Never your heart rate or weight. Laps you have already ridden on this phone go on it too.")
                .setView(name).setNegativeButton("Not now", (x, w) -> { share(a, false); after.run(); }).setPositiveButton("Join", null).show();
        d.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v -> {
            String n = name.getText().toString().trim();
            if (n.isEmpty()) { name.setError("Type a name first"); return; }
            Store.prefs(a).edit().putString("rider_name", n).apply();
            share(a, true);
            d.dismiss();
            after.run();
        });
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
        boolean yes = answer(c).equals("yes");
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
            try { r.put("join", !yes); } catch (JSONException ignored) { }
            if (n == asked) now = r;
        }, "board").start();
    }

    private static JSONObject list(String key, boolean shared, JSONArray top, String note) {
        try { return new JSONObject().put("key", key).put("shared", shared).put("top", top).put("note", note); } catch (JSONException e) { return new JSONObject(); }
    }
}
