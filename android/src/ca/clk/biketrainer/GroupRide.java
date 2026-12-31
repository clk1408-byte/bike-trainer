package ca.clk.biketrainer;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * The others on the road. Open roads (live/worker.js): between Start and Finish, once a second, your place goes to a small server and everybody
 * on the same route comes back. Only the name and outfit you chose, route, position and speed are sent, never your watts.
 * When that is off or can't be reached, a group joined earlier still works through its own server (see /server), which also gets watts.
 */
final class GroupRide {
    private static final String LIVE = "wss://live.gpxrideworld.com/live", COUNT = "https://live.gpxrideworld.com/online";

    static final class Pal {
        String id, name, kit, key;
        double d, v;
        int lap, watts;
        boolean riding, open; // open: seen on open roads, where nobody's watts are known
        int state, left; // only for the ghost, which travels as one more rider with these two in the outfit: ghost.2.85
        long at; // when this position was true, on this phone's clock
    }

    /** Filled in by RideService on the main thread, read by the network thread. */
    volatile JSONObject mine;
    volatile long mineAt;        // when the position in it was last moved on
    private long trip;           // how long the last exchange took, there and back, in milliseconds
    volatile List<Pal> pals = Collections.emptyList();
    volatile JSONObject myGhost; // the ghost, when this app moves it for the group
    volatile Pal ghost;          // the ghost that a friend's app moves, or null
    volatile String status = "";
    volatile JSONObject open;    // for open roads: the whole place, or just {"here":true} to be counted, or null for nothing at all
    volatile boolean together;   // "Start together" was pressed
    volatile boolean live;       // open roads is delivering
    volatile List<Double> dots = Collections.emptyList(); // riders further off than the nearest ten, metres along the route
    volatile long goAt;          // when the countdown at the start ends, or 0
    static volatile int online;  // riding or running now, anywhere
    private static volatile long counted;
    final String link;           // the group joined earlier, or ""
    private volatile boolean stop;

    private GroupRide(String link) { this.link = link; }

    /** Pass the running one to keep it when nothing changed. */
    static GroupRide of(Context c, GroupRide now) {
        String link = Store.prefs(c).getString("group", "");
        if (now != null && now.link.equals(link)) return now;
        if (now != null) now.stop = true;
        GroupRide g = new GroupRide(link);
        new Thread(g::run, "group").start();
        return g;
    }

    void close() { stop = true; }

    /** A random name for this phone, so the server can tell riders apart. */
    static String id(Context c) {
        SharedPreferences p = Store.prefs(c);
        String id = p.getString("rider_id", "");
        if (id.isEmpty()) {
            id = Long.toHexString(new SecureRandom().nextLong() | 1L << 62);
            p.edit().putString("rider_id", id).apply();
        }
        return id;
    }

    /** The ghost's own id on the server; one for each app that brings one. */
    static String ghostId(String id) { return "5117" + id.substring(0, Math.min(12, id.length())); }

    private void run() {
        int failed = 0;
        LiveSocket socket = null;
        long down = 0, pinged = 0;
        while (!stop) {
            JSONObject o = open;
            long now = System.currentTimeMillis();
            boolean full = o != null && o.has("key");
            if (o != null && now >= down) {
                try {
                    if (socket == null) socket = new LiveSocket(LIVE);
                    if (full) {
                        long sent = System.currentTimeMillis();
                        JSONObject place = new JSONObject(onTheWay(o, sent));
                        if (together) { together = false; place.put("go", true); }
                        JSONObject j = new JSONObject(socket.ask(place.toString()));
                        trip = System.currentTimeMillis() - sent;
                        if (j.optBoolean("off")) { down = now + 300000; socket.close(); socket = null; }
                        else if (!j.optBoolean("slow")) { seen(j, sent + trip / 2); live = true; status = ""; }
                        pinged = 0;
                    } else if (now - pinged >= 8000) {
                        if (new JSONObject(socket.ask(o.toString())).optBoolean("off")) { down = now + 300000; socket.close(); socket = null; }
                        pinged = now;
                    }
                } catch (Exception e) {
                    if (live) DiagLog.add("Open roads: " + e);
                    if (socket != null) socket.close();
                    socket = null;
                    down = now + 30000;
                }
            } else if (socket != null) { socket.close(); socket = null; }
            if (live && (!full || socket == null)) forget();
            JSONObject me = mine;
            if (!live && me != null && !link.isEmpty()) { // the group's own server
                try {
                    long sent = System.currentTimeMillis();
                    String answer = exchange(onTheWay(me, sent));
                    trip = System.currentTimeMillis() - sent;
                    pals = parse(answer, ghostId(me.getString("id")), sent + trip / 2);
                    failed = 0;
                    JSONObject g = myGhost;
                    if (g != null) try { exchange(g.toString()); } catch (Exception e) { DiagLog.add("Group: Silvio " + e); }
                    status = pals.isEmpty() ? "Connected. Nobody else is here yet." : "Connected";
                } catch (Exception e) {
                    if (++failed == 1) DiagLog.add("Group: " + e);
                    boolean packed = String.valueOf(e.getMessage()).endsWith("answered 503");
                    if (packed || failed >= 3) { status = packed ? "This group is full (10 riders)" : "Can't reach the group server"; pals = Collections.emptyList(); }
                }
            } else if (!live && !pals.isEmpty()) forget();
            try { Thread.sleep(failed > 5 ? 5000 : me == null && o == null ? 200 : 1000); } catch (InterruptedException e) { break; }
        }
        if (socket != null) socket.close();
    }

    private void forget() {
        live = false;
        pals = Collections.emptyList();
        dots = Collections.emptyList();
        ghost = null;
        goAt = 0;
        together = false;
    }

    /** What open roads answered. then: when the server worked out the ages. */
    private void seen(JSONObject j, long then) throws Exception {
        JSONArray a = j.getJSONArray("riders");
        List<Pal> l = new ArrayList<>();
        for (int i = 0; i < a.length() && i < 10; i++) {
            Pal p = pal(a.getJSONObject(i), then);
            p.open = true;
            if (!Double.isNaN(p.d) && !Double.isNaN(p.v)) l.add(p);
        }
        JSONArray far = j.optJSONArray("dots");
        List<Double> d = new ArrayList<>();
        for (int i = 0; far != null && i < far.length() && i < 100; i++) d.add(far.optDouble(i, 0));
        JSONObject g = j.optJSONObject("ghost");
        Pal s = null;
        if (g != null) {
            s = pal(g, then);
            s.state = g.optInt("state", 0);
            s.left = g.optInt("left", 0);
        }
        pals = l;
        dots = d;
        ghost = s;
        goAt = j.has("go") ? then + Math.round(j.optDouble("go", 0) * 1000) : 0;
    }

    private static Pal pal(JSONObject j, long then) throws Exception {
        Pal p = new Pal();
        p.id = j.getString("id");
        p.name = j.optString("name", "Rider");
        p.kit = j.optString("kit", "grey");
        p.key = j.optString("key", "");
        p.d = j.optDouble("d", 0);
        p.v = j.optDouble("v", 0);
        p.lap = j.optInt("lap", 0);
        p.watts = j.optInt("w", 0);
        p.riding = j.optBoolean("riding", false);
        p.at = then - Math.round(j.optDouble("age", 0) * 1000);
        return p;
    }

    /** Asks how many are riding or running now, at most once a minute, for the home screen. */
    static void count() {
        long now = System.currentTimeMillis();
        if (now - counted < 60000) return;
        counted = now;
        new Thread(() -> {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(COUNT).openConnection();
                c.setConnectTimeout(4000);
                c.setReadTimeout(4000);
                c.setInstanceFollowRedirects(false);
                try (InputStream in = c.getInputStream()) {
                    byte[] buf = new byte[200];
                    int n = in.read(buf);
                    online = new JSONObject(new String(buf, 0, Math.max(0, n), StandardCharsets.UTF_8)).optInt("online", 0);
                } finally { c.disconnect(); }
            } catch (Exception e) { online = 0; }
        }, "online").start();
    }

    /** Your place as it will be when it reaches the server: the ride moved it on up to a second ago, and sending takes a moment. */
    private String onTheWay(JSONObject me, long now) throws Exception {
        JSONObject j = new JSONObject(me.toString());
        double lead = Math.max(0, Math.min(1.5, (now - mineAt + Math.min(1000, trip) / 2) / 1000.0));
        j.put("d", Math.round((j.getDouble("d") + j.getDouble("v") * lead) * 10) / 10.0);
        return j.toString();
    }

    private String exchange(String body) throws Exception { return post(link, body); }

    static String post(String to, String body) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(to).openConnection();
        try {
            c.setConnectTimeout(4000);
            c.setReadTimeout(4000);
            c.setInstanceFollowRedirects(false);
            c.setRequestMethod("POST");
            c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json");
            byte[] b = body.getBytes(StandardCharsets.UTF_8);
            c.setFixedLengthStreamingMode(b.length);
            c.getOutputStream().write(b);
            if (c.getResponseCode() != 200) throw new Exception("server answered " + c.getResponseCode());
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            try (InputStream in = c.getInputStream()) {
                byte[] buf = new byte[4096];
                for (int n; (n = in.read(buf)) > 0 && o.size() < 32768; ) o.write(buf, 0, n);
            }
            return o.toString("UTF-8");
        } finally {
            c.disconnect();
        }
    }

    /** then: when the server worked out the ages, about half way through the exchange. */
    private List<Pal> parse(String s, String own, long then) throws Exception {
        JSONArray a = new JSONObject(s).getJSONArray("riders");
        List<Pal> l = new ArrayList<>();
        Pal first = null;
        for (int i = 0; i < a.length() && i < 9; i++) {
            JSONObject j = a.getJSONObject(i);
            Pal p = pal(j, then);
            if (Double.isNaN(p.d) || Double.isNaN(p.v)) continue;
            if (p.kit.matches("ghost\\.[123]\\.\\d{1,4}")) {
                p.state = p.kit.charAt(6) - '0';
                p.left = Integer.parseInt(p.kit.substring(8));
                if (p.riding && !p.id.equals(own) && (first == null || p.id.compareTo(first.id) < 0)) first = p;
                continue;
            }
            l.add(p);
        }
        ghost = first;
        return l;
    }
}
