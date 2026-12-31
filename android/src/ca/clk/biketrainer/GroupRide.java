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
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Riding with friends: once a second your place on the route goes to a small server (see /server) and
 * the others' places come back. Only the name and outfit you chose, route, position, speed and watts are sent.
 */
final class GroupRide {
    private static final Pattern LINK = Pattern.compile("(https://[A-Za-z0-9.-]+(?::\\d+)?)(?:/r/([A-Z0-9]{8,16}))?/?");

    static final class Pal {
        String id, name, kit, key;
        double d, v;
        int lap, watts;
        boolean riding;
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
    volatile String status = "Connecting…";
    final String link;
    private volatile boolean stop;

    private GroupRide(String link) { this.link = link; }

    /** Turns what was typed into an invite link; a server address alone gets a new group code. Null if it isn't one. */
    static String invite(String typed) {
        Matcher m = LINK.matcher(typed.trim());
        if (!m.matches()) return null;
        if (m.group(2) != null) return m.group(1) + "/r/" + m.group(2);
        String abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        StringBuilder code = new StringBuilder();
        SecureRandom r = new SecureRandom();
        for (int i = 0; i < 10; i++) code.append(abc.charAt(r.nextInt(abc.length())));
        return m.group(1) + "/r/" + code;
    }

    /** The group you joined, or null. Pass the running one to keep it when nothing changed. */
    static GroupRide of(Context c, GroupRide now) {
        String link = Store.prefs(c).getString("group", "");
        if (now != null && now.link.equals(link)) return now;
        if (now != null) now.stop = true;
        if (link.isEmpty()) return null;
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
        while (!stop) {
            JSONObject me = mine;
            if (me != null) {
                try {
                    long sent = System.currentTimeMillis();
                    String answer = exchange(onTheWay(me, sent));
                    long back = System.currentTimeMillis();
                    trip = back - sent;
                    pals = parse(answer, ghostId(me.getString("id")), sent + trip / 2);
                    failed = 0;
                    JSONObject g = myGhost;
                    if (g != null) try { exchange(g.toString()); } catch (Exception e) { DiagLog.add("Group: Silvio " + e); }
                    status = pals.isEmpty() ? "Connected. Nobody else is here yet." : "Connected";
                } catch (Exception e) {
                    if (++failed == 1) DiagLog.add("Group: " + e);
                    boolean full = String.valueOf(e.getMessage()).endsWith("answered 503");
                    if (full || failed >= 3) { status = full ? "This group is full (10 riders)" : "Can't reach the group server"; pals = Collections.emptyList(); }
                }
            }
            try { Thread.sleep(failed > 5 ? 5000 : me == null ? 200 : 1000); } catch (InterruptedException e) { return; }
        }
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
