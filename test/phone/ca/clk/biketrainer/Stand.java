package ca.clk.biketrainer;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONObject;

import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

/* Stand-ins for the parts of the app the ride record leans on. A saved ride here is a file: start metres seconds. */
class Store {
    static SharedPreferences prefs(Context c) { return c.prefs; }
    static List<File> rides(Context c) {
        File[] f = new File(c.getFilesDir(), "rides").listFiles();
        List<File> l = new ArrayList<>(f == null ? Collections.emptyList() : Arrays.asList(f));
        l.sort(Collections.reverseOrder());
        return l;
    }
}

class Ride {
    long startMs; double distM; int ascentM, movingS; boolean run; String course = "paris", route; List<Integer> samples = Collections.singletonList(1);
    boolean finishedALap(List<Long> laps) { return false; }
    static Ride load(File f) throws IOException {
        String[] p = new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8).trim().split(" ");
        Ride r = new Ride(); r.startMs = Long.parseLong(p[0]); r.distM = Integer.parseInt(p[1]); r.movingS = Integer.parseInt(p[2]); return r;
    }
}

class DiagLog { static void add(String s) { System.err.println(s); } }

class Strava {
    static String pi = "";
    static String server(Context c) { return pi; }
    static JSONObject record(Context c, JSONObject what) throws IOException {
        try {
            what.put("rider", c.prefs.getString("strava_rider", ""));
            HttpURLConnection h = (HttpURLConnection) new URL(pi).openConnection();
            h.setDoOutput(true);
            try (OutputStream o = h.getOutputStream()) { o.write(what.toString().getBytes(StandardCharsets.UTF_8)); }
            if (h.getResponseCode() != 200) throw new IOException("ride server answered " + h.getResponseCode());
            return new JSONObject(new String(h.getInputStream().readAllBytes(), StandardCharsets.UTF_8));
        } catch (org.json.JSONException e) { throw new IOException(e); }
    }
}
