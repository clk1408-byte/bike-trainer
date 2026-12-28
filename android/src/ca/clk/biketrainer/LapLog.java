package ca.clk.biketrainer;

import android.content.Context;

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
import java.util.ArrayList;
import java.util.List;

/**
 * A summary of every finished lap, one line each in a file on the phone. The group's Pi gets a copy without heart rate
 * or weights (server/ride_board.py), and one it can't take yet waits for the next time.
 */
final class LapLog {
    private static final int KEPT = 1000, WAITING = 100;
    private static boolean sending;

    private LapLog() { }

    /** @param f best 5 and 20 minute watts, heart rate and cadence, from {@link Ride#lapFigures} */
    static void add(Context c, String key, boolean toGroup, boolean run, JSONObject lap, int[] f) throws JSONException {
        String app = "?";
        try { app = c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName; } catch (Exception ignored) { }
        JSONObject mine = new JSONObject(lap.toString()).put("key", key).put("app", app);
        if (!run) mine.put("trainer", TrainerLog.model(Store.prefs(c).getString("trainer_name", "")));
        else mine.put("run", true);
        if (f[0] >= 0 && !run) mine.put("w5", f[0]);
        if (f[1] >= 0 && !run) mine.put("w20", f[1]);
        if (f[3] >= 0) mine.put("cad", f[3]);
        JSONObject theirs = new JSONObject(mine.toString()).put("id", GroupRide.id(c)); // before heart rate and weights go in
        mine.put("kg", Store.riderKg(c)).put("bike", Math.round(Store.bikeKg(c) * 100) / 100.0);
        if (f[2] >= 0) mine.put("hr", f[2]);
        keep(c, mine);
        String link = Store.prefs(c).getString("group", "");
        if (toGroup && !link.isEmpty()) queue(c, link, theirs);
    }

    private static void keep(Context c, JSONObject lap) {
        File file = new File(c.getFilesDir(), "laps.jsonl"), next = new File(c.getFilesDir(), "laps.new");
        List<String> lines = new ArrayList<>();
        if (file.exists()) {
            try (BufferedReader r = new BufferedReader(new InputStreamReader(new FileInputStream(file), StandardCharsets.UTF_8))) {
                for (String l; (l = r.readLine()) != null; ) lines.add(l);
            } catch (IOException e) {
                DiagLog.add("Lap summary: " + e);
                return; // never write over what can't be read
            }
        }
        lines.add(lap.toString());
        try (FileOutputStream out = new FileOutputStream(next)) {
            for (String l : lines.subList(Math.max(0, lines.size() - KEPT), lines.size())) out.write((l + "\n").getBytes(StandardCharsets.UTF_8));
            out.getFD().sync();
        } catch (IOException e) {
            DiagLog.add("Lap summary: " + e);
            return;
        }
        if (!next.renameTo(file)) DiagLog.add("Lap summary: not saved");
    }

    private static synchronized JSONArray waiting(Context c) {
        try {
            return new JSONArray(Store.prefs(c).getString("lapout", "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    private static synchronized void queue(Context c, String link, JSONObject lap) throws JSONException {
        JSONArray old = waiting(c), l = new JSONArray();
        for (int i = 0; i < old.length(); i++) if (link.equals(old.getJSONObject(i).optString("to"))) l.put(old.get(i));
        l.put(new JSONObject().put("to", link).put("lap", lap));
        while (l.length() > WAITING) l.remove(0);
        Store.prefs(c).edit().putString("lapout", l.toString()).apply();
    }

    private static synchronized void sent(Context c) {
        JSONArray l = waiting(c);
        l.remove(0);
        Store.prefs(c).edit().putString("lapout", l.toString()).apply();
    }

    static synchronized void send(Context any) {
        if (sending || waiting(any).length() == 0) return;
        sending = true;
        final Context c = any.getApplicationContext();
        new Thread(() -> {
            try {
                for (int i = 0; i < WAITING; i++) {
                    JSONArray l = waiting(c);
                    if (l.length() == 0) break;
                    JSONObject o = l.getJSONObject(0);
                    try {
                        GroupRide.post(o.getString("to").replace("/r/", "/lap/"), o.getJSONObject("lap").toString());
                    } catch (Exception e) {
                        // 400, 403, 413: it will never be taken. Anything else (404: the Pi isn't updated yet): another time
                        if (!String.valueOf(e.getMessage()).matches(".*\\b(400|403|413)\\b.*")) throw e;
                    }
                    sent(c);
                }
            } catch (Exception e) {
                DiagLog.add("Lap summary: " + e);
            } finally {
                sending = false;
            }
        }, "lap-summaries").start();
    }
}
