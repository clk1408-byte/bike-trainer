package ca.clk.biketrainer;

import android.annotation.SuppressLint;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.Map;

/**
 * The 3D world: a page stored in the app (assets/world), with no internet access.
 * The page draws; RideService decides speed and position. They talk through the "App" object.
 */
@SuppressLint({"SetJavaScriptEnabled", "ViewConstructor"})
final class WorldView extends WebView {
    static final int PICK_FILE = 7;
    static final String HOST = "ride.invalid"; // never leaves the phone: every request is answered below

    private final MainActivity activity;
    World route;                          // the route shown, ready for Start
    private volatile String state = "{}";
    private int asked;                    // how often the world picker was asked for
    private int badges;                   // and the badge page, over it
    private ValueCallback<Uri[]> picking;
    private boolean dead;

    WorldView(MainActivity a) {
        super(a);
        activity = a;
        setBackgroundColor(MainActivity.BG);
        getSettings().setJavaScriptEnabled(true);
        getSettings().setDomStorageEnabled(true);
        getSettings().setAllowFileAccess(false);
        getSettings().setAllowContentAccess(true); // for the .gpx you pick
        getSettings().setTextZoom(100);
        getSettings().setMediaPlaybackRequiresUserGesture(false); // the page may make sounds in a ride that was started from the other screen
        addJavascriptInterface(new Bridge(), "App");
        setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if ("blob".equals(u.getScheme()) || "data".equals(u.getScheme()) || "content".equals(u.getScheme())) return null;
                String name = u.getLastPathSegment();
                if (HOST.equals(u.getHost()) && name != null) {
                    try {
                        InputStream in;
                        Roads roads = roads(activity);
                        if (roads.listed(name)) { // a downloaded ride
                            File f = roads.file(name);
                            if (f == null) throw new IOException("not downloaded");
                            in = new FileInputStream(f);
                        } else in = activity.getAssets().open("world/" + name);
                        String type = name.endsWith(".html") ? "text/html" : name.endsWith(".js") ? "text/javascript" : name.endsWith(".jpg") ? "image/jpeg" : "application/json";
                        return new WebResourceResponse(type, "utf-8", in);
                    } catch (IOException ignored) { }
                }
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, new ByteArrayInputStream(new byte[0]));
            }

            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (HOST.equals(r.getUrl().getHost())) return false;
                if ("https".equals(r.getUrl().getScheme())) try { // the OpenStreetMap credit opens in the browser; nothing but web pages
                    activity.startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl()));
                } catch (ActivityNotFoundException ignored) { }
                return true;
            }

            @Override public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) {
                DiagLog.add("3D view stopped, crashed: " + d.didCrash());
                activity.worldLost();
                return true; // the ride itself is in the service and carries on
            }
        });
        setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage m) {
                DiagLog.add("3D: " + m.message() + " (line " + m.lineNumber() + ")");
                return super.onConsoleMessage(m);
            }

            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picking != null) picking.onReceiveValue(null);
                picking = cb;
                try {
                    activity.startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                            .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), PICK_FILE);
                } catch (ActivityNotFoundException e) {
                    filePicked(null);
                }
                return true;
            }
        });
        refresh();
        loadUrl("https://" + HOST + "/index.html");
    }

    void filePicked(Uri u) {
        if (picking != null) picking.onReceiveValue(u == null ? null : new Uri[]{u});
        picking = null;
    }

    @Override public void destroy() {
        dead = true;
        RideService.preview = null;
        filePicked(null);
        super.destroy();
    }

    private boolean trying, tryNext; // "Try it": waiting for a world to be picked, and then for its road
    private World before;            // the route that was on the screen when it was picked

    /** "Choose a route": the page opens its picker of worlds. */
    void chooseWorld() { asked++; refresh(); }

    /** "See all badges": the picker, with the badge page open over it. */
    void showBadges() { badges++; chooseWorld(); }

    /** "Try it": the same picker, and the ride starts on the world picked. */
    void tryOut() { tryNextPick(); chooseWorld(); }
    /** The next world picked is for a practice ride. */
    void tryNextPick() { trying = true; tryNext = false; }

    void forgetTry() { trying = tryNext = false; }

    /** Four times a second: the numbers the page shows. */
    void refresh() {
        RideService s = RideService.instance;
        JSONObject j = new JSONObject();
        try {
            boolean riding = s != null && s.phase != RideService.Phase.IDLE;
            boolean run = riding ? s.run : Store.running(getContext());
            j.put("riding", riding).put("ready", s != null && s.ready()).put("run", run);
            j.put("badges", badges).put("choose", asked).put("me", new JSONObject().put("kg", Store.riderKg(getContext())).put("bike", Store.bikeKg(getContext())).put("ftp", Store.ftp(getContext()))
                    .put("easy", Store.easy5k(getContext())).put("easySet", Store.prefs(getContext()).contains("easy5k") || Store.prefs(getContext()).contains("run5k")));
            j.put("name", Store.prefs(getContext()).getString("rider_name", "")).put("kit", Store.kit(getContext())).put("draft", Store.prefs(getContext()).getBoolean("draft", true))
                    .put("photos", Store.prefs(getContext()).getBoolean("photos", true)).put("demo", RideService.demo).put("practice", RideService.practice).put("runner", Store.prefs(getContext()).getString("runner", "")).put("race", Store.prefs(getContext()).getBoolean("race", false)).put("ghosts", Store.prefs(getContext()).getBoolean("ghost", true)).put("pacers", Store.prefs(getContext()).getBoolean("pacer", true)).put("board", Board.now);
            if (s != null && s.untold()) j.put("tell", true);
            if (s != null && s.group != null && (s.group.live || !s.group.link.isEmpty())) {
                if (s.group.live) {
                    JSONArray dots = new JSONArray();
                    for (double d : s.group.dots) dots.put(d);
                    j.put("dots", dots);
                    if (s.canStartTogether()) j.put("together", true);
                    long left = s.group.goAt - System.currentTimeMillis();
                    if (s.group.goAt > 0 && left > -3000) j.put("count", Math.max(0, (int) Math.ceil(left / 1000.0)));
                }
                JSONArray pals = new JSONArray();
                for (GroupRide.Pal p : s.group.pals) pals.put(new JSONObject().put("id", p.id).put("name", p.name).put("kit", p.kit).put("key", p.key)
                        .put("d", p.d).put("v", p.v).put("lap", p.lap).put("w", p.watts).put("riding", p.riding).put("age", System.currentTimeMillis() - p.at));
                j.put("pals", pals).put("group", s.group.status);
            }
            if (s != null) j.put("watts", s.watts).put("cadence", s.cadence).put("hr", s.hr);
            if (riding && s.plan != null) {
                Plan.Step now = s.step();
                boolean moving = s.phase == RideService.Phase.RIDING, hills = s.hills();
                j.put("moving", moving).put("hills", hills).put("time", s.movingS).put("dist", s.distM);
                j.put("target", now != null && !now.erg() ? 0 : s.target());
                j.put("step", hills ? "" : now == null ? "Complete" : now.label);
                j.put("left", hills || now == null || s.plan.steps.size() == 1 ? "" : Ride.hms(now.start + now.seconds - s.pos));
                j.put("canSkip", s.plan.steps.size() > 1);
                if (!hills && s.plan.steps.size() > 1) { // the workout, for the world's small chart
                    JSONArray chart = new JSONArray();
                    for (Plan.Step p : s.plan.steps) chart.put(p.kind == Plan.RUN ? new JSONArray().put(p.seconds).put(Plan.effort(p.run)).put(Plan.effort(p.run)).put(1)
                            : new JSONArray().put(p.seconds).put(p.from).put(p.to).put(p.erg() ? 1 : 0));
                    Plan.Coach c = s.run ? s.plan.coach(s.pos, s.kmh) : null;
                    if (c != null) j.put("coach", new JSONObject().put("target", c.target).put("you", c.you).put("say", c.say).put("incline", c.incline).put("next", c.next).put("soon", c.soon));
                    int i = s.plan.indexAt(s.pos);
                    Plan.Step after = i >= 0 && i + 1 < s.plan.steps.size() ? s.plan.steps.get(i + 1) : null;
                    j.put("chart", chart).put("pos", s.pos).put("next", after == null ? "" : "Next: " + Ride.hms(after.seconds) + " " + after.label + ", " + MainActivity.targetText(after, s.ftp));
                }
                j.put("level", hills ? "Hills " + Math.round(s.feel * 100) + "%"
                        : now != null && !now.erg() ? "Slope " + s.slope + "%" : Math.round(s.scale * 100) + "%");
                j.put("paused", s.manualPause);
                j.put("message", !s.ready() ? (run ? "Treadmill disconnected. Reconnecting…" : "Trainer disconnected. Reconnecting…")
                        : s.phase == RideService.Phase.ARMED ? (run ? "Start the belt" : "Start pedalling")
                        : s.waiting() ? "Finding your place on the route…"
                        : s.phase == RideService.Phase.PAUSED ? (s.askAgain ? "" : s.manualPause ? "Paused" : run ? "Paused. Start the belt to continue." : "Paused. Pedal to continue.")
                        : s.erg.backedOff ? "Load reduced. Spin up and it will come back." : s.message);
                String back = s.back;
                if (s.world == null && back != null) { // after a crash: the page opens this route at this place
                    String[] p = back.split(",", 7);
                    j.put("key", p[6]).put("d", Double.parseDouble(p[0])).put("lap", Integer.parseInt(p[4])).put("v", 0).put("age", 0);
                }
                if (s.world != null) j.put("key", s.world.key).put("lap", s.world.laps).put("ask", s.askAgain || s.lapAsk > 0).put("rolling", s.lapAsk > 0).put("last", s.askAgain || s.lapAsk > 0 ? Board.last : null).put("d", s.world.d).put("v", moving ? s.world.v : 0)
                        .put("shelter", moving ? s.world.shelter : 0).put("ahead", moving ? s.ahead(System.currentTimeMillis()) : 0)
                        .put("age", moving ? Math.min(1500, System.currentTimeMillis() - s.tickAt) : 0);
                Track track = s.track;
                if (s.world != null && track != null) {
                    String[] t = track.text(s.world);
                    JSONArray field = new JSONArray();
                    for (Track.Rival r : track.field) field.put(new JSONObject().put("id", r.id).put("name", r.name).put("d", r.d).put("v", moving ? r.v : 0).put("lane", r.lane));
                    j.put("track", new JSONObject().put("state", track.state).put("surge", track.surge).put("place", track.place).put("lane", s.world.lane)
                            .put("title", t[0]).put("text", t[1]).put("field", field));
                }
                if (s.world != null && s.race()) j.put("finish", s.finishAt);
                if (s.world != null && s.run && s.chaser.state != Chaser.REST) {
                    Chaser c = s.chaser;
                    String[] t = c.text();
                    j.put("ghost", new JSONObject().put("runner", true).put("state", c.state).put("d", c.d(s.world)).put("lap", c.laps(s.world)).put("v", moving ? c.v : 0).put("w", 1)
                            .put("left", c.left).put("won", c.won).put("title", t[0]).put("text", t[1]));
                }
                if (s.world != null && s.ghost.state != Ghost.REST) {
                    String[] t = s.ghost.text(s.world);
                    j.put("ghost", new JSONObject().put("state", s.ghost.state).put("d", s.ghost.d()).put("v", s.ghost.v()).put("w", s.ghost.watts)
                            .put("left", s.ghost.left).put("won", s.ghost.won).put("title", t[0]).put("text", t[1]));
                }
            }
        } catch (Exception e) {
            DiagLog.add("State: " + e);
        }
        state = j.toString();
    }

    /** Called by the page, on a background thread. */
    private final class Bridge {
        @JavascriptInterface public String state() { return state; }

        @JavascriptInterface public String rides() { return RideRecord.forBadges(getContext(), null); }

        @JavascriptInterface public void press(String what) { ui(() -> activity.worldPress(what)); }

        /** The page wants to open a ride: see Roads.need. */
        @JavascriptInterface public String need(String ride, boolean start) { return roads(activity).need(ride, start); }

        @JavascriptInterface public void stopDownload() { roads(activity).cancel(); }

        /** For the picker: the megabytes each ride not yet on the phone needs. */
        @JavascriptInterface public String toDownload() {
            JSONObject j = new JSONObject();
            try {
                for (Map.Entry<String, Long> r : roads(activity).wanted().entrySet()) j.put(r.getKey(), Math.max(1, Math.round(r.getValue() / 1e6)));
            } catch (Exception e) {
                DiagLog.add("Rides: " + e);
            }
            return j.toString();
        }

        /** The world picked for "Try it" could not be downloaded: the next one picked is tried instead. */
        @JavascriptInterface public void missed() { ui(() -> {
            if (tryNext) { tryNext = false; trying = true; route = before; }
        }); }

        /** A world was picked; "same" when it is the one already on the screen. */
        @JavascriptInterface public void chosen(boolean same) { ui(() -> {
            if (!trying) return;
            trying = false;
            if (same && route != null) activity.startPractice(); else { before = route; route = null; tryNext = true; }
        }); }

        @JavascriptInterface public void seek(double d) { ui(() -> {
            RideService s = RideService.instance;
            if (route != null && (s == null || s.phase == RideService.Phase.IDLE)) route.seek(d);
        }); }

        /** A route opens at its start line. A ride that goes on after a crash gives its place in state(). */
        @JavascriptInterface public double saved(String key) { return 0; }

        @JavascriptInterface public void route(String json) {
            World w;
            try {
                JSONObject j = new JSONObject(json);
                w = new World(j.getString("key"), j.getString("name"), floats(j.getJSONArray("y")), floats(j.getJSONArray("vmax")), j.optDouble("d", 0));
                w.loop = j.optBoolean("loop");
            } catch (Exception e) {
                DiagLog.add("Route: " + e);
                return;
            }
            ui(() -> {
                route = w;
                RideService.preview = w;
                RideService s = RideService.instance;
                // Opened during a ride that has no route yet: start moving through this one.
                if (s != null) s.enter(w);
                if (tryNext) { tryNext = false; activity.startPractice(); }
            });
        }

        /** A choice made in the road view's own menu. */
        @JavascriptInterface public void option(String what, boolean on) { if ("draft".equals(what) || "photos".equals(what) || "race".equals(what) || "ghost".equals(what) || "pacer".equals(what)) Store.prefs(getContext()).edit().putBoolean(what, on).apply(); }

        @JavascriptInterface public void board(String key) { ui(() -> { if (route != null && route.key.equals(key)) Board.look(getContext(), route); }); }

        @JavascriptInterface public void join() { ui(() -> { Board.share(activity, true); if (route != null) Board.look(activity, route); }); }

        /** A picture of the ride goes to the phone's gallery, where Strava's own app can add it to the activity. */
        @JavascriptInterface public void photo(String url, String text, boolean self) {
            try {
                byte[] b = Base64.decode(url.substring(url.indexOf(',') + 1), Base64.DEFAULT);
                ContentValues v = new ContentValues();
                v.put(MediaStore.Images.Media.DISPLAY_NAME, "ride-" + new SimpleDateFormat("yyyy-MM-dd-HHmmss", Locale.US).format(new Date()) + ".jpg");
                v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/GPX Ride World");
                Uri u = activity.getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                try (OutputStream o = activity.getContentResolver().openOutputStream(u)) { o.write(b); }
            } catch (Exception e) {
                DiagLog.add("Photo: " + e);
            }
        }

        private void ui(Runnable r) { post(() -> { if (!dead) r.run(); }); }
    }

    private static Roads roads;

    /** The downloaded rides, in files/roads. One for the whole app, so a download goes on when the screen changes. */
    static synchronized Roads roads(Context any) {
        if (roads == null) {
            Context c = any.getApplicationContext();
            File dir = new File(c.getFilesDir(), "roads");
            try {
                try (Reader list = new InputStreamReader(c.getAssets().open("world/rides.txt"), StandardCharsets.UTF_8)) {
                    roads = new Roads(dir, list);
                }
                roads.riding = () -> {
                    RideService s = RideService.instance;
                    return s != null && s.phase != RideService.Phase.IDLE;
                };
            } catch (IOException e) {
                DiagLog.add("Rides: " + e);
                try { roads = new Roads(dir, null); } catch (IOException x) { throw new IllegalStateException(x); }
            }
        }
        return roads;
    }

    private static float[] floats(JSONArray a) throws Exception {
        float[] f = new float[a.length()];
        for (int i = 0; i < f.length; i++) {
            f[i] = (float) a.getDouble(i);
            if (Float.isNaN(f[i]) || Float.isInfinite(f[i])) throw new IllegalArgumentException("Bad number");
        }
        return f;
    }
}
