package ca.clk.biketrainer;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * Which trainers people have ridden: one line per ride, finished or not, or per connection that failed, sent to the Pi
 * (server/ride_trainers.py). Never who: only the trainer's model, what it sent and the kind of device.
 * A report that can't be sent is kept and tried again. Settings can turn it off. Called on the main thread.
 */
final class TrainerLog {
    private TrainerLog() { }

    private static String model = "", kind = "", resistance = "";
    private static JSONObject ride;
    private static int secs;
    private static boolean sending;

    static boolean on(Context c) { return Store.prefs(c).getBoolean("tell", true); }

    static void turn(Context c, boolean yes) {
        Store.prefs(c).edit().putBoolean("tell", yes).apply();
        if (!yes) { ride = null; Store.prefs(c).edit().remove("tlog").remove("tout").apply(); }
    }

    /** The name a trainer sends, without an owner's name or a serial number. */
    static String model(String name) {
        String s = name.replaceAll("\\S+['’]s\\b\\s*", "").replaceAll("(?i)[ _#:-]+(?=[0-9A-F]*[0-9])[0-9A-F]{3,}(?![0-9A-Za-z])", "");
        return s.length() > 40 ? s.substring(0, 40) : s;
    }

    /** @param k how it takes commands (Smart.TACX...), or -1 when that isn't known */
    static void connected(String name, int k) {
        model = model(name);
        kind = k < 0 ? "" : new String[]{"Tacx", "FTMS", "Wahoo"}[k];
        resistance = "";
    }

    static void forget() { model = kind = resistance = ""; }

    static void resistance(boolean accepted) {
        if (!accepted || !resistance.equals("refused")) resistance = accepted ? "confirmed" : "refused";
    }

    /** A connection that didn't work: told once a day. */
    static void failed(Context c, String result) {
        SharedPreferences p = Store.prefs(c);
        String day = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date()), key = "tsaid_" + result + "_" + model;
        if (!on(c) || RideService.demo || day.equals(p.getString(key, ""))) return;
        p.edit().putString(key, day).apply();
        try {
            JSONObject o = new JSONObject().put("result", result);
            if (!model.isEmpty()) o.put("model", model).put("kind", kind);
            queue(c, o);
        } catch (JSONException ignored) { }
    }

    /** Once a second while riding; written down every ten, so a ride that is cut short is still told. */
    static void second(Context c, int watts, int cadence, double kmh, boolean commanded) {
        if (model.isEmpty() || !on(c) || RideService.demo) return;
        try {
            if (ride == null) ride = stored(c);
            if (ride != null && !model.equals(ride.optString("model"))) { end(c); ride = null; }
            if (ride == null) {
                ride = new JSONObject().put("result", "rode").put("model", model).put("kind", kind).put("drops", 0);
                secs = 0;
            }
            ride.put("secs", ++secs);
            if (watts > 0) ride.put("watts", true);
            if (cadence > 0) ride.put("cadence", true);
            if (kmh > 0) ride.put("speed", true);
            if (!resistance.isEmpty()) ride.put("resistance", resistance);
            else if (commanded && !ride.has("resistance")) ride.put("resistance", "sent");
            if (secs % 10 == 1) Store.prefs(c).edit().putString("tlog", ride.toString()).apply();
        } catch (JSONException ignored) { }
    }

    static void dropped() {
        if (ride != null) try { ride.put("drops", ride.optInt("drops") + 1); } catch (JSONException ignored) { }
    }

    private static JSONObject stored(Context c) {
        try {
            JSONObject o = new JSONObject(Store.prefs(c).getString("tlog", ""));
            secs = o.optInt("secs");
            return o;
        } catch (JSONException e) {
            return null;
        }
    }

    /** The ride is over, finished or not. */
    static void end(Context c) {
        JSONObject r = ride != null ? ride : stored(c);
        ride = null;
        Store.prefs(c).edit().remove("tlog").apply();
        if (r == null || r.optInt("secs") < 10 || !r.optBoolean("watts")) return;
        try {
            r.put("mins", Math.max(1, Math.round(r.optInt("secs") / 60f)));
            r.remove("secs");
            queue(c, r);
        } catch (JSONException ignored) { }
    }

    /** When the app opens: a ride that was cut short and is no longer waiting to be continued, and reports not yet sent. */
    static void tidy(Context c) {
        RideService s = RideService.instance;
        if (!Store.activeJournal(c).exists() && (s == null || s.phase == RideService.Phase.IDLE)) end(c);
        send(c);
    }

    private static synchronized JSONArray waiting(Context c) {
        try {
            return new JSONArray(Store.prefs(c).getString("tout", "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    private static synchronized void queue(Context c, JSONObject o) throws JSONException {
        if (!on(c)) return;
        String app = "?";
        try { app = c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName; } catch (Exception ignored) { }
        o.put("device", "phone").put("system", "Android " + Build.VERSION.RELEASE).put("app", app);
        JSONArray l = waiting(c).put(o);
        while (l.length() > 20) l.remove(0);
        Store.prefs(c).edit().putString("tout", l.toString()).apply();
        send(c);
    }

    private static synchronized void sent(Context c) {
        JSONArray l = waiting(c);
        l.remove(0);
        Store.prefs(c).edit().putString("tout", l.toString()).apply();
    }

    private static synchronized void send(Context any) {
        if (sending || !on(any) || waiting(any).length() == 0) return;
        sending = true;
        final Context c = any.getApplicationContext();
        new Thread(() -> {
            try {
                for (int i = 0; i < 20; i++) {
                    JSONArray l = waiting(c);
                    if (l.length() == 0) break;
                    HttpURLConnection h = (HttpURLConnection) new URL(c.getString(R.string.trainer_list)).openConnection();
                    int code;
                    try {
                        h.setConnectTimeout(8000);
                        h.setReadTimeout(8000);
                        h.setDoOutput(true);
                        h.setRequestProperty("Content-Type", "text/plain");
                        try (OutputStream out = h.getOutputStream()) { out.write(l.getJSONObject(0).toString().getBytes(StandardCharsets.UTF_8)); }
                        code = h.getResponseCode();
                    } finally { h.disconnect(); }
                    if (code != 200 && code != 400 && code != 413) break; // the Pi is full or not ready: another time
                    sent(c);
                }
            } catch (Exception e) {
                DiagLog.add("trainer list: " + e);
            } finally {
                sending = false;
            }
        }, "trainer-list").start();
    }
}
