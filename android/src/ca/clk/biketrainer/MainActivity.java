package ca.clk.biketrainer;

import java.util.Set;
import org.json.JSONException;
import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.webkit.WebViewClient;
import android.webkit.WebView;
import android.webkit.WebResourceRequest;
import android.app.Dialog;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanRecord;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelUuid;
import android.provider.MediaStore;
import android.text.InputType;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.ScrollView;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;

@SuppressLint({"MissingPermission", "SetTextI18n"})
public final class MainActivity extends Activity {
    static final int BG = 0xFF0D1420, CARD = 0xFF18222F, TEXT = 0xFFF2F4F5, DIM = 0xFF9AA3AB;
    static final int GREEN = 0xFF2F7DE1, ORANGE = 0xFFFC4C02, RED = 0xFFE5484D, BLUE = 0xFF1F5FB8, GREY = 0xFF2B394B;
    private static final String[] NEEDED = {Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT,
            Manifest.permission.POST_NOTIFICATIONS};

    enum Screen { HOME, WORKOUT, LIVE, WORLD, SUMMARY, HISTORY, SETTINGS }

    private Screen screen = Screen.HOME;
    private FrameLayout root;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private Runnable updater;
    private File summaryFile, uploadFile; // uploadFile: the ride uploadStatus is about
    private boolean summaryFresh, uploading;
    private volatile String uploadStatus = "";
    private WorldView world;
    private boolean updateAllowed; // sent to Android's settings to allow updates: go on when back

    // ---- lifecycle ----

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (DiagLog.text().isEmpty()) DiagLog.add("GPX Ride World " + version() + ", " + Build.MODEL + ", Android " + Build.VERSION.RELEASE);
        getWindow().setStatusBarColor(BG);
        getWindow().setNavigationBarColor(BG);
        root = new FrameLayout(this);
        root.setBackgroundColor(BG);
        setContentView(root);
        if (!RideService.practice) RideService.demo = getIntent().getBooleanExtra("demo", false);
        handleStrava(getIntent());
        if (!hasPermissions()) requestPermissions(NEEDED, 1);
        showHome();
        syncRecord();
        if (state == null && getIntent().getData() == null) splash();
    }

    /** The opening picture, for a moment, over the home screen that is already there. It never blocks a tap. */
    private void splash() {
        final android.widget.ImageView v = new android.widget.ImageView(this);
        v.setImageResource(R.drawable.splash);
        v.setScaleType(android.widget.ImageView.ScaleType.CENTER_CROP);
        v.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        final android.view.ViewGroup all = (android.view.ViewGroup) getWindow().getDecorView();
        all.addView(v, new android.view.ViewGroup.LayoutParams(-1, -1));
        v.animate().alpha(0).setStartDelay(1500).setDuration(350).withEndAction(() -> all.removeView(v));
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        handleStrava(i);
        // The automatic screen check presses the live buttons this way; ignored outside the simulation.
        String press = i.getStringExtra("press");
        if ("world".equals(press) && RideService.demo) { showWorld(); world.chooseWorld(); }
        if ("start".equals(press) && RideService.demo) { worldPress(press); return; }
        if (("numbers".equals(press) || "worlds".equals(press)) && RideService.demo) { worldPress(press); return; }
        RideService s = RideService.instance;
        if (press == null || s == null || !RideService.demo) return;
        if (press.equals("again")) s.again();
        else if (press.equals("end")) { if (s.world != null) s.world.seek(s.world.length - 40); }
        else if (press.equals("skip")) s.skip();
        else if (press.equals("harder")) s.change(1);
        else if (!press.equals("world")) RideService.send(this, press);
    }

    @Override protected void onStart() {
        super.onStart();
        if (world != null && screen == Screen.WORLD) world.onResume();
        checkUnfinished();
        TrainerLog.tidy(this);
        LapLog.send(this);
        Board.send(this);
        ensureService();
        handler.post(refresh);
        getSystemService(android.app.NotificationManager.class).cancel(UpdateReceiver.NOTE);
        if (updateAllowed && getPackageManager().canRequestPackageInstalls()) Updater.install(this);
        else if (!riding()) Updater.check(this, false);
        updateAllowed = false;
    }

    @Override protected void onStop() {
        super.onStop();
        if (world != null) world.onPause();
        handler.removeCallbacks(refresh);
        // Not riding: let the trainer go, because it accepts only one app at a time.
        if (RideService.instance != null && !riding() && !isChangingConfigurations()) RideService.send(this, RideService.SHUTDOWN);
    }

    @Override protected void onDestroy() {
        if (world != null) world.destroy();
        super.onDestroy();
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == WorldView.PICK_FILE && world != null) world.filePicked(result == RESULT_OK && data != null ? data.getData() : null);
    }

    @Override public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        if (hasPermissions()) ensureService();
        else { toast("Allow \"Nearby devices\" so the app can talk to the trainer."); TrainerLog.forget(); TrainerLog.failed(this, "bluetooth-off"); }
    }

    @Override @SuppressWarnings("deprecation") public void onBackPressed() {
        if (screen == Screen.WORLD && riding()) leaveWorld(null);
        else if (screen == Screen.LIVE && riding()) moveTaskToBack(true);
        else if (screen != Screen.HOME) showHome();
        else super.onBackPressed();
    }

    private boolean riding() {
        RideService s = RideService.instance;
        return s != null && s.phase != RideService.Phase.IDLE;
    }

    /** The ride is on a route, or waiting for its road after a crash. Then the road view is its only screen. */
    private boolean inWorld() {
        RideService s = RideService.instance;
        return s != null && (s.world != null || s.back != null);
    }

    private AlertDialog leaving; // "Leave the ride?", while it is open

    /** Back swipe or button during a ride in the road view. {@code elsewhere} is where "Try it"'s Back button leads, or null. Only a workout with no route has the plain numbers to go to. */
    private void leaveWorld(Runnable elsewhere) {
        if (!inWorld()) { showLive(); return; }
        if (leaving != null && leaving.isShowing()) return;
        RideService s = RideService.instance;
        boolean paused = s.phase == RideService.Phase.PAUSED && s.manualPause;
        // Back again, or a tap outside, is the same as keeping on: nothing stops by accident
        AlertDialog.Builder box = new AlertDialog.Builder(this).setTitle(s.run ? "Leave the run?" : "Leave the ride?")
                .setPositiveButton(paused ? (s.run ? "Back to the run" : "Back to the ride") : s.run ? "Keep running" : "Keep riding", null)
                .setNegativeButton(elsewhere == null ? "Finish" : "Leave", (d, x) -> { if (elsewhere == null) confirmFinish(); else elsewhere.run(); });
        if (RideService.practice) box.setMessage("This is only a try. Nothing is saved.");
        if (!paused && s.phase != RideService.Phase.ARMED) box.setNeutralButton("Pause", (d, x) -> RideService.send(this, RideService.PAUSE));
        leaving = box.show();
    }

    private boolean hasPermissions() {
        return checkSelfPermission(NEEDED[0]) == PackageManager.PERMISSION_GRANTED
                && checkSelfPermission(NEEDED[1]) == PackageManager.PERMISSION_GRANTED;
    }

    private void ensureService() {
        SharedPreferences p = Store.prefs(this);
        boolean any = p.contains(Store.machine(this) + "_addr") || p.contains("strap_addr") || p.contains("group") || RideService.demo;
        if (hasPermissions() && any) RideService.send(this, RideService.CONNECT);
    }

    private void checkUnfinished() {
        File j = Store.activeJournal(this);
        if (!j.exists() || riding()) return;
        Ride r;
        try { r = Ride.load(j); } catch (Exception e) { j.delete(); return; }
        if (r.samples.size() < 10) { j.delete(); return; }
        new AlertDialog.Builder(this).setTitle("Unfinished ride found").setCancelable(false)
                .setMessage(r.plan.name + ", " + Ride.hms(r.movingS) + ", " + Ride.km(r.distM) + " km. The app stopped before you finished."
                        + (r.place == null ? "" : " Continue takes you back to the same place on the route."))
                .setPositiveButton("Continue", (d, x) -> { RideService.send(this, RideService.RECOVER); if (r.place != null) showWorld(); else showLive(); })
                .setNeutralButton("Save it", (d, x) -> { TrainerLog.end(this); File f = Store.finishJournal(this); if (f != null) { showSummary(f, true); sendByItself(f); } })
                .setNegativeButton("Delete", (d, x) -> new AlertDialog.Builder(this).setMessage("Delete this unfinished ride?")
                        .setCancelable(false)
                        .setPositiveButton("Delete", (d2, x2) -> { j.delete(); TrainerLog.end(this); })
                        .setNegativeButton("Keep", (d2, x2) -> checkUnfinished()).show())
                .show();
    }

    private final Runnable refresh = new Runnable() {
        @Override public void run() {
            RideService s = RideService.instance;
            if (s != null) {
                if (s.practiceOver) {
                    s.practiceOver = false;
                    toast(s.message);
                    if (world != null) { world.destroy(); world = null; }
                    showHome();
                } else if (s.justFinished != null) {
                    File f = s.justFinished;
                    s.justFinished = null;
                    if (world != null) { world.destroy(); world = null; } // starts fresh next time
                    uploadStatus = "";
                    showSummary(f, true);
                    sendByItself(f);
                } else if (riding() && screen == Screen.HOME) {
                    if (inWorld()) showWorld(); else showLive(); // also when Android closed the app's screen during the ride
                } else if (!riding() && screen == Screen.LIVE && s.plan != null && RideService.nextPlan == null) {
                    if (!s.message.isEmpty()) toast(s.message);
                    showHome();
                }
            }
            if (leaving != null && !riding()) { leaving.dismiss(); leaving = null; }
            // Android's question about an update waits until nobody is riding or choosing a road
            if (Updater.question != null && !riding() && (screen == Screen.HOME || screen == Screen.SETTINGS)) askUpdate();
            if (Updater.step == Updater.Step.READY && screen == Screen.HOME && !riding()) offerUpdate();
            // once: a word that laps are public, and where to change that
            if (screen == Screen.HOME && !riding() && Board.on(MainActivity.this) && !Store.prefs(MainActivity.this).getBoolean("world_told", false)) {
                Store.prefs(MainActivity.this).edit().putBoolean("world_told", true).apply();
                toast("Your laps show on the shared leaderboard. Change it in Settings.");
            }
            if (updater != null) updater.run();
            handler.postDelayed(this, screen == Screen.WORLD ? 250 : 500);
        }
    };

    private LinearLayout page(Screen s) {
        screen = s;
        updater = null;
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (world != null) world.onPause();
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
        getWindow().getInsetsController().show(WindowInsets.Type.statusBars());
        root.removeAllViews();
        ScrollView sv = new ScrollView(this);
        sv.setFillViewport(true);
        LinearLayout col = vbox();
        col.setPadding(dp(16), dp(20), dp(16), dp(24));
        sv.addView(col);
        root.addView(sv);
        return col;
    }

    // ---- a new version ----

    private void askUpdate() {
        Intent q = Updater.question;
        Updater.question = null;
        if (q == null) Updater.step = Updater.Step.READY; // the question is gone: start over
        else startActivity(q);
    }

    private AlertDialog offer;

    /** A new version and the home screen in front: ask once. "Later" is left in peace until the next day. */
    private void offerUpdate() {
        SharedPreferences p = Store.prefs(this);
        String today = new java.text.SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new java.util.Date());
        if (RideService.demo || (offer != null && offer.isShowing()) || !hasWindowFocus() || Store.activeJournal(this).exists() || today.equals(p.getString("update_asked", ""))) return;
        Runnable asked = () -> p.edit().putString("update_asked", today).apply();
        offer = new AlertDialog.Builder(this).setTitle("A new version is ready")
                .setMessage("Version " + Updater.name + " is ready. Update the app now? Your rides and settings stay.")
                .setPositiveButton("Update now", (d, x) -> { asked.run(); update(); })
                .setNegativeButton("Later", (d, x) -> asked.run())
                .setOnCancelListener(d -> asked.run())
                .show();
    }

    private void update() {
        switch (Updater.step) {
            case READY:
                if (getPackageManager().canRequestPackageInstalls()) { Updater.install(this); return; }
                new AlertDialog.Builder(this).setTitle("Allow updates once")
                        .setMessage("Android asks this only the first time. On the next screen, turn on \"Allow from this source\", then go back. The download starts by itself.")
                        .setNegativeButton("Cancel", null)
                        .setPositiveButton("Continue", (d, x) -> {
                            updateAllowed = true;
                            startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
                        }).show();
                return;
            case ASKING: askUpdate(); return;
            case CHECKING: case LOADING: return;
            default: Updater.check(this, true);
        }
    }

    /** Says whether there is a new version, with the button. On the home screen only when there is something to do. */
    private Runnable updateCard(LinearLayout col, boolean always) {
        LinearLayout c = card(col, "App version");
        TextView now = text("", 15, DIM, false);
        c.addView(now);
        Button b = button("", GREEN, v -> { update(); if (updater != null) updater.run(); });
        c.addView(b, matchWrap(dp(10)));
        return () -> {
            Updater.Step s = Updater.step;
            boolean busy = s == Updater.Step.CHECKING || s == Updater.Step.LOADING;
            c.setVisibility(always || s == Updater.Step.READY || s == Updater.Step.LOADING || s == Updater.Step.ASKING || s == Updater.Step.FAILED ? View.VISIBLE : View.GONE);
            now.setText(smallBuild(s == Updater.Step.NEWEST ? "You have the newest version, " + version() + "."
                    : s == Updater.Step.READY ? "Version " + Updater.name + " is ready. You have " + version() + ". Your rides and settings stay."
                    : s == Updater.Step.LOADING ? "Downloading version " + Updater.name + ". Keep the app open."
                    : s == Updater.Step.ASKING ? "Version " + Updater.name + " is downloaded. The app closes while Android installs it."
                    : s == Updater.Step.FAILED ? Updater.problem : "You have version " + version() + "."));
            b.setText(s == Updater.Step.READY ? "Update (" + Updater.megabytes() + ")" : s == Updater.Step.LOADING ? Updater.percent + "%"
                    : s == Updater.Step.ASKING ? "Install" : s == Updater.Step.CHECKING ? "Looking…" : s == Updater.Step.FAILED ? "Try again" : "Check for updates");
            b.setEnabled(!busy);
        };
    }

    /** "Version 2.0 (build 310)": the build number in small print. */
    private static CharSequence smallBuild(String s) {
        android.text.SpannableString out = new android.text.SpannableString(s);
        for (int a = s.indexOf("(build "), b; a >= 0; a = s.indexOf("(build ", b)) {
            b = s.indexOf(')', a) + 1;
            if (b <= 0) break;
            out.setSpan(new android.text.style.RelativeSizeSpan(.75f), a, b, android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        }
        return out;
    }

    // ---- HOME ----

    /** "Try it": a practice ride with a simulated trainer, in a world chosen first. Nothing is saved. */
    private void tryIt() {
        if (riding() || Store.activeJournal(this).exists()) { toast("Finish your own ride first."); return; }
        if (!hasPermissions()) { requestPermissions(NEEDED, 1); return; }
        RideService.practice = RideService.demo = true;
        RideService.send(this, RideService.CONNECT);
        showWorld();
        world.tryOut();
    }

    /** The world for "Try it" is on the screen: ride it. */
    void startPractice() {
        RideService s = RideService.instance;
        if (RideService.practice && screen == Screen.WORLD && !riding() && s != null && world != null && world.route != null) worldPress("start");
    }

    private void endPractice() {
        if (!RideService.practice) return;
        if (world != null) world.forgetTry();
        RideService s = RideService.instance;
        if (s != null) { s.endPractice(); s.practiceOver = false; }
        RideService.practice = RideService.demo = false;
    }

    private void showHome() {
        endPractice();
        LinearLayout col = page(Screen.HOME);
        SharedPreferences p = Store.prefs(this);
        TextView name = text("GPX Ride World", 28, TEXT, true);
        android.graphics.drawable.Drawable bolt = getDrawable(R.drawable.bolt);
        bolt.setBounds(0, 0, dp(22), dp(28));
        name.setCompoundDrawablesRelative(null, null, bolt, null);
        name.setCompoundDrawablePadding(dp(6));
        col.addView(name, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        final TextView online = text("", 15, TEXT, true);
        online.setVisibility(View.GONE);
        col.addView(online);
        Runnable version = updateCard(col, false);

        LinearLayout devices = card(col, "Devices");
        final TextView trainer = text("", 15, DIM, false), strap = text("", 15, DIM, false);
        boolean run = Store.running(this);
        LinearLayout sports = hbox();
        for (boolean r : new boolean[]{false, true}) sports.addView(button(r ? "Running" : "Cycling", run == r ? GREEN : GREY, v -> {
            if (run == r || riding()) return;
            p.edit().putString("sport", r ? "run" : "ride").apply();
            if (world != null) { world.destroy(); world = null; }
            if (RideService.instance != null) RideService.send(this, RideService.CONNECT); else ensureService();
            showHome();
        }), weight(dp(4)));
        devices.addView(sports);
        final boolean pod = run && Store.pod(this) && p.contains("treadmill_addr");
        devices.addView(deviceRow(!run ? "Trainer" : pod ? "Foot pod or watch" : "Treadmill or foot pod", trainer, p.contains(Store.machine(this) + "_addr") ? "Change" : "Find", v -> pickDevice(true)));
        if (pod) { // a pod measures the stride, so it can read a little fast or slow
            int percent = Store.podPercent(this);
            devices.addView(text("Speed calibration: " + percent + " %", 16, TEXT, true), matchWrap(dp(8)));
            LinearLayout fix = hbox();
            for (int by : new int[]{-1, 1}) fix.addView(button(by < 0 ? "Slower" : "Faster", GREY, v -> {
                p.edit().putInt("pod_percent", Math.max(80, Math.min(120, percent + by))).apply();
                showHome();
            }), weight(dp(4)));
            devices.addView(fix);
            devices.addView(text("If the pace here differs from the treadmill's, adjust it. A pod or watch gives speed only: the app can't read the incline.", 13, DIM, false));
        }
        devices.addView(deviceRow("Heart-rate strap", strap, p.contains("strap_addr") ? "Change" : "Find", v -> pickDevice(false)));
        devices.addView(button("Trouble connecting?", GREY, v -> connectHelp()), matchWrap(dp(8)));

        // Strava: connected or not, and the button. What is sent is chosen in Settings
        LinearLayout sc = card(col, "Strava");
        boolean linked = Strava.connected(this);
        sc.addView(text(linked ? "Connected" : "Not connected", 16, linked ? GREEN : DIM, true));
        if (linked) { if (p.getBoolean("strava_auto", true)) sc.addView(text("Rides of 2 minutes or longer are sent to Strava when you finish. Change that in Settings.", 13, DIM, false)); }
        else {
            sc.addView(connectButton(v -> connectStrava()), connectSize());
            sc.addView(button("Privacy", GREY, v -> showAbout()), matchWrap(dp(4)));
        }

        LinearLayout virtual = card(col, run ? "Virtual run" : "Virtual ride");
        virtual.addView(text(run ? "Run a real route in 3D. Your treadmill sets the speed." : "Ride a real route in 3D. The trainer follows the hills.", 15, DIM, false));
        virtual.addView(button("Choose a route", GREEN, v -> { showWorld(); world.chooseWorld(); }), matchWrap(dp(10)));

        TextView h = text("WORKOUTS", 13, DIM, true);
        h.setPadding(0, dp(20), 0, 0);
        col.addView(h);
        if (!run) for (Plan w : Plan.library()) col.addView(workoutRow(w), matchWrap(dp(8)));
        else for (Plan w : runs()) col.addView(workoutRow(w), matchWrap(dp(8)));
        if (!run) col.addView(workoutRow(Plan.ftpTest()), matchWrap(dp(8)));
        col.addView(workoutRow(run ? Plan.freeRun() : Plan.freeRide()), matchWrap(dp(8)));
        if (run) col.addView(text("You control the treadmill. The app never changes its speed or incline, because a belt that changes without warning could make you fall. It only reads your speed.", 15, DIM, false), matchWrap(dp(8)));

        LinearLayout row = hbox();
        row.addView(button("History", GREY, v -> showHistory()), weight(dp(4)));
        row.addView(button("Settings", GREY, v -> showSettings()), weight(dp(4)));
        col.addView(row, matchWrap(dp(16)));

        updater = () -> {
            version.run();
            RideService s = RideService.instance;
            if (run && pod != (Store.pod(this) && p.contains("treadmill_addr")) && s != null && s.ready()) { handler.post(this::showHome); return; }
            trainer.setText(s != null && RideService.demo ? "Simulated trainer"
                    : status(Store.machine(this), s == null ? null : s.trainer, s == null ? null : run ? (s.kmh > .3 ? Treadmill.pace(s.kmh) + " /km" : null) : s.watts > 0 ? s.watts + " W" : null));
            GroupRide.count();
            online.setText("Athletes online: " + GroupRide.online);
            online.setVisibility(GroupRide.online > 0 ? View.VISIBLE : View.GONE);
            strap.setText(status("strap", s == null ? null : s.strap, s != null && s.hr > 0 ? s.hr + " bpm" : null));
        };
        updater.run();
    }

    private View workoutRow(Plan w) {
        LinearLayout row = vbox();
        row.setBackground(rounded(CARD));
        row.setPadding(dp(14), dp(12), dp(14), dp(12));
        LinearLayout top = hbox();
        top.addView(text(w.name, 17, TEXT, true), new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1));
        if (w.steps.size() > 1) top.addView(text(minutes(w.total), 15, DIM, false));
        row.addView(top);
        if (w.steps.size() > 1) {
            LinearLayout.LayoutParams lp = matchWrap(dp(8));
            lp.height = dp(30);
            row.addView(new ChartView(this, w), lp);
        }
        row.setOnClickListener(v -> showWorkout(w));
        return row;
    }

    private static String minutes(int s) {
        int m = Math.round(s / 60f);
        return m < 60 ? m + " min" : m / 60 + " h" + (m % 60 == 0 ? "" : " " + m % 60 + " min");
    }

    private String status(String key, GattLink link, String extra) {
        SharedPreferences p = Store.prefs(this);
        if (!p.contains(key + "_addr")) return "Not set up";
        String name = p.getString(key + "_name", "");
        if (link != null && link.state == GattLink.READY) return "Connected" + (extra == null ? "" : " · " + extra) + "\n" + name;
        return "Looking for it…\n" + name;
    }

    private static final int DEFAULT_FTP = 200;

    /** Whether weight and FTP are the rider's own: said so, or saved by an earlier version, or ridden with. */
    private boolean confirmed() {
        SharedPreferences p = Store.prefs(this);
        return p.getBoolean("mine", false) || p.contains("weight") || p.contains("ftp") || p.contains("bike_kg") || !Store.rides(this).isEmpty();
    }

    /** Before the first real ride: weight, bike and FTP, already filled in, so that one tap accepts them. */
    private void askYou(Runnable then) {
        SharedPreferences p = Store.prefs(this);
        final boolean[] lb = {p.getBoolean("lbs", false)};
        final EditText kg = number(""), bike = number(""), ftp = number(String.valueOf(DEFAULT_FTP));
        for (EditText e : new EditText[]{kg, bike}) e.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
        final TextView units = text("", 14, DIM, false);
        Runnable paint = () -> {
            kg.setText(String.valueOf(lb[0] ? Math.round(Store.riderKg(this) * LB) : Store.riderKg(this)));
            bike.setText(oneDecimal(lb[0] ? Store.bikeKg(this) * LB : Store.bikeKg(this)));
            units.setText(lb[0] ? "Weights in lbs" : "Weights in kg");
        };
        paint.run();
        LinearLayout box = vbox();
        box.setPadding(dp(24), dp(8), dp(24), 0);
        box.addView(text("These set your speed on the road and your workout targets. Keep them if you are not sure; you can change them in Settings.", 14, DIM, false));
        box.addView(field("Your weight", kg));
        box.addView(field("Bike weight", bike));
        box.addView(units);
        box.addView(button("Switch kg / lbs", GREY, v -> { lb[0] = !lb[0]; p.edit().putBoolean("lbs", lb[0]).apply(); paint.run(); }), matchWrap(dp(4)));
        box.addView(field("FTP in watts", ftp));
        ScrollView scroll = new ScrollView(this);
        scroll.addView(box);
        new AlertDialog.Builder(this).setTitle("About you").setView(scroll).setNegativeButton("Cancel", null)
                .setPositiveButton("Use these", (d, x) -> {
                    double k = parseDouble(kg.getText().toString()), b = parseDouble(bike.getText().toString());
                    if (lb[0]) { k /= LB; b /= LB; }
                    int w = parseInt(ftp.getText().toString(), 0);
                    SharedPreferences.Editor e = p.edit().putBoolean("mine", true).putInt("ftp", w >= 60 && w <= 500 ? w : DEFAULT_FTP);
                    if (k >= 30 && k <= 200) e.putInt("weight", (int) Math.round(k));
                    if (b >= 3.99 && b <= 30.01 && Math.abs(b - Store.bikeKg(this)) >= .05) e.putFloat("bike_kg", (float) b);
                    e.apply();
                    then.run();
                }).show();
    }

    /** What to try when a trainer, treadmill, foot pod or strap won't connect. */
    private void connectHelp() {
        new AlertDialog.Builder(this).setTitle("Trouble connecting?").setMessage(
                "Trainer\nPedal a few turns to wake it. Close other cycling apps (Tacx, Wahoo, Zwift, Rouvy): a trainer talks to one app at a time.\n\n"
                + "Treadmill\nPress a button on the treadmill console to wake it, and close other treadmill apps. The app only reads it: you set speed and incline yourself.\n\n"
                + "Foot pod or running watch\nMove your foot to wake a pod, or turn on the watch's heart rate and pace broadcast. It gives speed only.\n\n"
                + "Chest strap\nWet the contacts and put it on so it wakes up. Keep a watch that is also paired to it away.\n\n"
                + "Still stuck?\nTurn Bluetooth off and on, then try again. Or send a problem report from Settings.")
                .setPositiveButton("Close", null).show();
    }

    private EditText easyInput(int secs) {
        EditText e = number(secs / 60 + ":" + String.format(Locale.US, "%02d", secs % 60));
        e.setInputType(InputType.TYPE_CLASS_DATETIME | InputType.TYPE_DATETIME_VARIATION_TIME);
        return e;
    }

    /** Saves the comfortable 5 km, and the guided runs' pace with it unless a race time was given for them. */
    private boolean setEasy(String typed) {
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("(\\d{1,2})(?::([0-5]\\d))?").matcher(typed.trim());
        int s = m.matches() ? Integer.parseInt(m.group(1)) * 60 + (m.group(2) == null ? 0 : Integer.parseInt(m.group(2))) : 0;
        if (s < 1000 || s > 4500) return false;
        SharedPreferences p = Store.prefs(this);
        SharedPreferences.Editor e = p.edit().putInt("easy5k", s);
        if (p.getFloat("run5k", 0) == 0 || p.getBoolean("run5k_easy", false)) e.putFloat("run5k", (float) (18000.0 / s / .79)).putBoolean("run5k_easy", true).putInt("run_nudge", 0);
        e.apply();
        return true;
    }

    /** Before the first run in a world: the one thing that says how long it will take, already filled in. */
    private void askRunner(Runnable then) {
        EditText easy = easyInput(Store.EASY_5K);
        LinearLayout box = vbox();
        box.setPadding(dp(24), dp(8), dp(24), 0);
        box.addView(text("How long would 5 km take you at a pace you could chat at? Keep 35:00 if you are not sure; you can change it in Settings.", 14, DIM, false));
        box.addView(field("Comfortable 5 km", easy));
        new AlertDialog.Builder(this).setTitle("About your running").setView(box).setNegativeButton("Cancel", null)
                .setPositiveButton("Use this", (d, x) -> {
                    if (!setEasy(easy.getText().toString())) { toast("Enter a time between 17:00 and 75:00."); askRunner(then); return; }
                    then.run();
                }).show();
    }

    // ---- your rider, on the bike or on foot: the same ten as on the website ----

    private static final String[][] RIDERS = {{"navy", "Navy"}, {"grey", "Grey"}, {"olive", "Olive"}, {"ruby", "Onyx"}, {"sunny", "Sunny"},
            {"forest", "Forest"}, {"coral", "Coral"}, {"stripe", "Stripes"}, {"ember", "Ember"}, {"violet", "Violet"}};

    /** A runner wears their rider's colours until they pick others. */
    private String worn(boolean onFoot) {
        String k = Store.prefs(this).getString("runner", "");
        return onFoot && !k.isEmpty() ? k : Store.kit(this);
    }

    private android.widget.ImageView face(boolean onFoot, String kit) {
        try (java.io.InputStream in = getAssets().open("world/riders/" + (onFoot ? "run-" : "") + kit + ".jpg")) {
            android.widget.ImageView v = new android.widget.ImageView(this);
            v.setImageBitmap(android.graphics.BitmapFactory.decodeStream(in));
            return v;
        } catch (java.io.IOException e) {
            DiagLog.add("Rider picture: " + e);
            return null;
        }
    }

    private void chooseRider(boolean onFoot) {
        LinearLayout box = vbox();
        box.setPadding(dp(16), dp(8), dp(16), 0);
        ScrollView scroll = new ScrollView(this);
        scroll.addView(box);
        final AlertDialog d = new AlertDialog.Builder(this).setTitle(onFoot ? "Choose your runner" : "Choose your rider")
                .setView(scroll).setNegativeButton("Close", null).create();
        for (String[] r : RIDERS) {
            LinearLayout row = hbox();
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setBackground(rounded(r[0].equals(worn(onFoot)) ? GREEN : CARD));
            row.setPadding(dp(8), dp(8), dp(8), dp(8));
            android.widget.ImageView v = face(onFoot, r[0]);
            if (v != null) row.addView(v, new LinearLayout.LayoutParams(dp(88), dp(88)));
            TextView name = text(r[1], 17, TEXT, true);
            name.setPadding(dp(14), 0, 0, 0);
            row.addView(name);
            row.setOnClickListener(x -> {
                Store.prefs(this).edit().putString(onFoot ? "runner" : "kit", r[0]).apply();
                if (world != null) { world.destroy(); world = null; } // drawn again in the new colours
                d.dismiss();
                showSettings();
            });
            box.addView(row, matchWrap(dp(6)));
        }
        d.show();
    }

    private void askFtp(Runnable then) {
        int ftp = Store.ftp(this);
        EditText e = number(ftp > 0 ? String.valueOf(ftp) : "");
        LinearLayout box = vbox();
        box.setPadding(dp(24), dp(8), dp(24), 0);
        box.addView(text("Watts you could hold for about an hour. The FTP test measures it.", 14, DIM, false));
        box.addView(e);
        new AlertDialog.Builder(this).setTitle("Your FTP").setView(box).setNegativeButton("Cancel", null)
                .setPositiveButton("Save", (d, x) -> {
                    int v = parseInt(e.getText().toString(), 0);
                    if (v < 60 || v > 500) { toast("Enter a number between 60 and 500."); return; }
                    Store.prefs(this).edit().putInt("ftp", v).apply();
                    if (then != null) then.run(); else showHome();
                }).show();
    }

    // ---- WORKOUT ----

    /** The guided runs, at your pace (a 25 minute 5 km until you have said). */
    private java.util.List<Plan> runs() {
        float v = Store.prefs(this).getFloat("run5k", 0);
        return Plan.runLibrary(v > 0 ? v : 12, Store.prefs(this).getInt("run_nudge", 0));
    }

    /** A guided run needs your pace before it can say a speed. */
    private void askPace(Runnable then) {
        EditText time = number(""), easy = number("");
        time.setInputType(InputType.TYPE_CLASS_DATETIME | InputType.TYPE_DATETIME_VARIATION_TIME);
        time.setHint("25:00");
        easy.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
        easy.setHint("9.5");
        LinearLayout box = vbox();
        box.setPadding(dp(24), dp(8), dp(24), 0);
        box.addView(text("Your speeds are worked out from this.", 14, DIM, false));
        box.addView(text("A recent 5 km time (minutes:seconds)", 15, TEXT, false), matchWrap(dp(10)));
        box.addView(time);
        box.addView(text("Or a comfortable running speed (km/h)", 15, TEXT, false), matchWrap(dp(10)));
        box.addView(easy);
        new AlertDialog.Builder(this).setTitle("How fast do you run?").setView(box).setNegativeButton("Cancel", null)
                .setPositiveButton("Save", (d, x) -> {
                    double v = Plan.runSpeed(time.getText().toString(), easy.getText().toString());
                    if (v == 0) { toast("Enter a time such as 25:00, or a speed between 4 and 18 km/h."); askPace(then); return; }
                    SharedPreferences p = Store.prefs(this);
                    SharedPreferences.Editor e = p.edit().putFloat("run5k", (float) v).putBoolean("run5k_easy", false).putInt("run_nudge", 0);
                    if (!p.contains("easy5k") && time.getText().toString().trim().isEmpty()) e.putInt("easy5k", (int) Math.round(18000 / (v * .79)));
                    e.apply();
                    then.run();
                }).show();
    }

    private Plan runNamed(String name) {
        for (Plan p : runs()) if (p.name.equals(name)) return p;
        return Plan.freeRun();
    }

    private void showWorkout(Plan w) {
        boolean guided = w.steps.get(0).kind == Plan.RUN;
        if (guided && Store.prefs(this).getFloat("run5k", 0) == 0) { askPace(() -> showWorkout(runNamed(w.name))); return; }
        LinearLayout col = page(Screen.WORKOUT);
        int ftp = Store.ftp(this);
        col.addView(text(w.name, 26, TEXT, true));
        if (w.steps.size() > 1) col.addView(text(minutes(w.total), 16, DIM, false));
        TextView note = text(w.note, 16, TEXT, false);
        note.setPadding(0, dp(12), 0, 0);
        col.addView(note);
        if (w.steps.size() > 1) {
            LinearLayout.LayoutParams lp = matchWrap(dp(16));
            lp.height = dp(110);
            col.addView(new ChartView(this, w), lp);
        }
        if (w.steps.size() > 1) {
            Switch beeps = new Switch(this);
            beeps.setText("Beep before each step change");
            beeps.setTextColor(TEXT);
            beeps.setTextSize(16);
            beeps.setChecked(Store.prefs(this).getBoolean("beeps", true));
            beeps.setOnCheckedChangeListener((b, on) -> Store.prefs(this).edit().putBoolean("beeps", on).apply());
            col.addView(beeps, matchWrap(dp(8)));
        }
        if (guided) {
            col.addView(text("You set the treadmill. The screen tells you when to speed up or slow down.", 15, DIM, false), matchWrap(dp(8)));
            LinearLayout pace = hbox();
            for (int by : new int[]{-1, 1}) pace.addView(button(by < 0 ? "All slower" : "All faster", GREY, v -> {
                SharedPreferences p = Store.prefs(this);
                p.edit().putInt("run_nudge", Math.max(-10, Math.min(10, p.getInt("run_nudge", 0) + by))).apply();
                showWorkout(runNamed(w.name));
            }), weight(dp(4)));
            col.addView(pace, matchWrap(dp(8)));
            col.addView(button("Change my pace", GREY, v -> askPace(() -> showWorkout(runNamed(w.name)))), matchWrap(dp(8)));
        }
        final TextView msg = text("", 15, ORANGE, false);
        msg.setPadding(0, dp(12), 0, 0);
        col.addView(msg);
        Button go = button("Start", GREEN, v -> {
            boolean run = Store.running(this);
            if (!run && !confirmed()) { askYou(() -> showWorkout(w)); return; }
            if (!run && Store.ftp(this) == 0) { askFtp(() -> showWorkout(w)); return; }
            RideService s = RideService.instance;
            Runnable ride = () -> { RideService.nextPlan = w; RideService.send(this, RideService.START); showLive(); };
            if (s == null || !s.ready()) { connectBox(run, () -> { RideService now = RideService.instance; if (now != null && now.ready()) ride.run(); }, ride); return; }
            if (s.controlFailed) { msg.setText(s.message); return; }
            ride.run();
        });
        go.setTextSize(20);
        go.setMinHeight(dp(60));
        col.addView(go, matchWrap(dp(12)));
        col.addView(button("Back", GREY, v -> showHome()), matchWrap(dp(8)));

        if (w.steps.size() > 1) {
            LinearLayout steps = card(col, "Steps");
            for (int i = 0; i < w.steps.size(); ) {
                Plan.Step s = w.steps.get(i);
                // Fold repeated pairs, as in "4 x 8:00 Tempo / 3:00 Recovery"
                int n = 1;
                while (i + 2 * n + 1 < w.steps.size() && same(s, w.steps.get(i + 2 * n))
                        && same(w.steps.get(i + 1), w.steps.get(i + 2 * n + 1))) n++;
                if (n > 1) {
                    steps.addView(text(n + " x", 15, DIM, true));
                    steps.addView(stepRow(s, ftp, true));
                    steps.addView(stepRow(w.steps.get(i + 1), ftp, true));
                    i += 2 * n;
                } else {
                    steps.addView(stepRow(s, ftp, false));
                    i++;
                }
            }
        }
    }

    private static boolean same(Plan.Step a, Plan.Step b) {
        return a.seconds == b.seconds && a.kind == b.kind && a.from == b.from && a.to == b.to && a.run == b.run && a.kmh == b.kmh;
    }

    private View stepRow(Plan.Step s, int ftp, boolean indent) {
        LinearLayout row = hbox();
        row.setPadding(indent ? dp(16) : 0, dp(5), 0, dp(5));
        row.addView(text(Ride.hms(s.seconds) + "  " + s.label, 16, TEXT, false), new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1));
        row.addView(text(targetText(s, ftp), 16, DIM, false));
        return row;
    }

    static String targetText(Plan.Step s, int ftp) {
        if (s.kind == Plan.RUN) return s.kmh + " km/h" + (s.incline > 0 ? ", " + Math.round(s.incline) + "%" : "");
        if (s.kind == Plan.TEST) return "all out";
        if (s.kind == Plan.FREE) return "ERG off";
        long a = Math.round(ftp > 0 ? s.from * ftp / 100 : s.from), b = Math.round(ftp > 0 ? s.to * ftp / 100 : s.to);
        return (a == b ? "" + a : a + "–" + b) + (ftp > 0 ? " W" : " %");
    }

    // ---- WORLD ----

    /** The 3D view: before a ride it's where you choose a route; during one it shows any workout. */
    void showWorld() {
        page(Screen.WORLD);
        root.removeAllViews();
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_FULL_USER);
        WindowInsetsController c = getWindow().getInsetsController();
        c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        c.hide(WindowInsets.Type.statusBars());
        if (world == null) world = new WorldView(this);
        root.addView(world);
        world.onResume();
        updater = world::refresh;
        updater.run();
    }

    /** Android closed the 3D view, usually to free memory. */
    void worldLost() {
        if (world != null) { root.removeView(world); world.destroy(); world = null; }
        toast("The 3D view closed. Your ride is still recording.");
        if (riding()) showLive(); else showHome();
    }

    /** A button pressed in the 3D view. */
    void worldPress(String what) {
        RideService s = RideService.instance;
        if (what.equals("numbers")) { if (riding()) leaveWorld(null); else showHome(); return; } // the road view's "Back" before a ride
        if (what.equals("try")) { // "Try it" in the world picker
            if (riding() || world == null) return;
            if (Store.activeJournal(this).exists()) { toast("Finish your own ride first."); return; }
            if (!hasPermissions()) { requestPermissions(NEEDED, 1); return; }
            RideService.practice = RideService.demo = true;
            RideService.send(this, RideService.CONNECT);
            world.tryNextPick();
            return;
        }
        if (what.equals("real")) { if (!riding()) endPractice(); return; }
        if (what.equals("worlds")) { // the practice ride's "Back": end it, and offer the worlds again
            if (!RideService.practice) return;
            Runnable others = () -> { endPractice(); if (world != null) { world.destroy(); world = null; } tryIt(); };
            if (riding()) leaveWorld(others); else others.run();
            return;
        }
        if (what.equals("start")) {
            if (riding()) return;
            if (world.route == null) { toast("The route is still loading."); return; }
            boolean run = Store.running(this);
            if (s == null || !s.ready()) { connectBox(run, () -> worldPress("start"), this::startWorld); return; }
            if (!run && !RideService.practice && !confirmed()) { askYou(() -> worldPress("start")); return; }
            if (run && !RideService.practice && !Store.prefs(this).contains("easy5k") && !Store.prefs(this).contains("run5k")) { askRunner(() -> worldPress("start")); return; }
            if (!run && !RideService.practice && Store.ftp(this) == 0) { askFtp(this::showWorld); return; }
            startWorld();
            return;
        }
        if (s == null || !riding()) return;
        switch (what) {
            case "together": if (s.canStartTogether()) s.group.together = true; break;
            case "seen":
            case "unseen": Store.prefs(this).edit().putBoolean("told_open", true).putBoolean("visible", what.equals("seen")).apply(); break;
            case "easier": s.change(-1); break;
            case "harder": s.change(1); break;
            case "skip": s.skip(); break;
            case "again": s.again(); break;
            case "done": RideService.send(this, RideService.FINISH); break;
            case "pause": RideService.send(this, s.phase == RideService.Phase.PAUSED && s.manualPause ? RideService.RESUME : RideService.PAUSE); break;
            case "finish": confirmFinish(); break;
            default: break;
        }
    }

    private void startWorld() {
        if (world == null || world.route == null) return;
        RideService.nextWorld = world.route;
        RideService.nextPlan = new Plan(world.route.name, Store.running(this) ? "Virtual run" : "Virtual ride", "480:00@free");
        RideService.send(this, RideService.START);
    }

    private AlertDialog connecting; // the box that offers to connect, while it is open

    /** Start was pressed with nothing connected: connect right here, without leaving the world or the workout chosen. */
    private void connectBox(boolean run, Runnable start, Runnable practice) {
        if (connecting != null && connecting.isShowing()) return;
        final SharedPreferences p = Store.prefs(this);
        final String key = Store.machine(this);
        LinearLayout box = vbox();
        box.setPadding(dp(22), dp(8), dp(22), dp(4));
        final TextView machine = text("", 15, DIM, false), strap = text("", 15, DIM, false), problem = text("", 15, ORANGE, false);
        box.addView(deviceRow(run ? "Treadmill or foot pod" : "Trainer", machine, p.contains(key + "_addr") ? "Change" : "Find", v -> pickDevice(true)));
        box.addView(deviceRow("Heart-rate strap (optional)", strap, p.contains("strap_addr") ? "Change" : "Find", v -> pickDevice(false)));
        box.addView(text(run ? "Press a button on the treadmill console to wake it." : "Pedal a few turns to wake the trainer, and wear the strap.", 14, DIM, false));
        box.addView(problem);
        final Button go = button(run ? "Start run" : "Start ride", GREEN, v -> { connecting.dismiss(); start.run(); });
        box.addView(go, matchWrap(dp(10)));
        box.addView(text("Just looking? Nothing is saved.", 14, DIM, false), matchWrap(dp(14)));
        box.addView(button(run ? "Try it without a treadmill" : "Try it without a trainer", GREY, v -> {
            if (!hasPermissions()) { requestPermissions(NEEDED, 1); return; }
            if (Store.activeJournal(this).exists()) { toast("Finish your own ride first."); return; }
            connecting.dismiss();
            RideService.practice = RideService.demo = true;
            RideService.send(this, RideService.CONNECT);
            practice.run();
        }), matchWrap(dp(6)));
        ScrollView scroll = new ScrollView(this);
        scroll.addView(box);
        final AlertDialog d = new AlertDialog.Builder(this).setTitle(run ? "Connect your treadmill to start" : "Connect your trainer to start")
                .setView(scroll).setNegativeButton("Close", null).create();
        connecting = d;
        final Runnable look = new Runnable() {
            @Override public void run() {
                if (connecting != d || !d.isShowing()) return;
                RideService s = RideService.instance;
                machine.setText(status(Store.machine(MainActivity.this), s == null ? null : s.trainer, null));
                strap.setText(status("strap", s == null ? null : s.strap, null));
                problem.setText(s != null && s.controlFailed ? s.message : "");
                boolean ready = s != null && s.ready() && !s.controlFailed;
                go.setEnabled(ready);
                go.setAlpha(ready ? 1 : .45f);
                handler.postDelayed(this, 500);
            }
        };
        d.show();
        look.run();
    }

    private void confirmFinish() {
        new AlertDialog.Builder(this).setMessage(RideService.practice ? "End the practice ride? Nothing is saved." : "Finish and save this ride?")
                .setPositiveButton("Finish", (d, x) -> RideService.send(this, RideService.FINISH))
                .setNegativeButton("Keep riding", null).show();
    }

    // ---- LIVE ----

    private void showLive() {
        LinearLayout col = page(Screen.LIVE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        final TextView state = text("Starting…", 16, DIM, true);
        col.addView(state);
        final TextView step = text("", 22, TEXT, true);
        step.setPadding(0, dp(4), 0, 0);
        col.addView(step);

        LinearLayout big = hbox();
        final TextView power = text("–", 68, TEXT, true), left = text("–", 68, TEXT, true);
        final TextView powerSub = text("", 16, DIM, false), leftSub = text("left in step", 16, DIM, false);
        big.addView(pair(power, powerSub), weight(0));
        big.addView(pair(left, leftSub), weight(0));
        col.addView(big, matchWrap(dp(4)));
        for (TextView t : new TextView[]{power, left}) {
            t.setSingleLine(true);
            t.setAutoSizeTextTypeUniformWithConfiguration(28, 68, 2, android.util.TypedValue.COMPLEX_UNIT_SP);
            t.getLayoutParams().width = LinearLayout.LayoutParams.MATCH_PARENT;
            t.getLayoutParams().height = dp(84);
        }

        final FrameLayout chartBox = new FrameLayout(this);
        LinearLayout.LayoutParams lp = matchWrap(dp(10));
        lp.height = dp(96);
        col.addView(chartBox, lp);
        final boolean[] asked = {false};
        final AlertDialog[] question = {null};
        final ChartView[] chart = {null};
        final Plan[] shown = {null};
        final TextView cue = text("", 30, ORANGE, true);
        cue.setGravity(Gravity.CENTER);
        col.addView(cue, matchWrap(dp(4)));
        final TextView next = text("", 16, DIM, false);
        next.setPadding(0, dp(8), 0, 0);
        col.addView(next);

        final TextView cad = bigValue(), hr = bigValue(), time = bigValue(), dist = bigValue();
        LinearLayout g1 = hbox();
        g1.addView(tile("Cadence (rpm)", cad), weight(dp(4)));
        g1.addView(tile("Heart rate (bpm)", hr), weight(dp(4)));
        col.addView(g1, matchWrap(dp(8)));
        LinearLayout g2 = hbox();
        g2.addView(tile("Ride time", time), weight(dp(4)));
        g2.addView(tile("Distance (km)", dist), weight(dp(4)));
        col.addView(g2);

        final TextView msg = text("", 15, ORANGE, true);
        msg.setPadding(0, dp(6), 0, dp(6));
        col.addView(msg);

        LinearLayout adjust = hbox();
        adjust.setGravity(Gravity.CENTER_VERTICAL);
        final TextView level = text("", 16, TEXT, true);
        level.setGravity(Gravity.CENTER);
        adjust.addView(button("Easier", GREY, v -> { if (RideService.instance != null) RideService.instance.change(-1); }), weight(dp(4)));
        adjust.addView(level, weight(0));
        adjust.addView(button("Harder", GREY, v -> { if (RideService.instance != null) RideService.instance.change(1); }), weight(dp(4)));
        col.addView(adjust);

        LinearLayout actions = hbox();
        final Button pause = button("Pause", BLUE, v -> {
            RideService s = RideService.instance;
            if (s != null) RideService.send(this, s.phase == RideService.Phase.PAUSED && s.manualPause ? RideService.RESUME : RideService.PAUSE);
        });
        final Button skip = button("Skip step", GREY, v -> { if (RideService.instance != null) RideService.instance.skip(); });
        actions.addView(pause, weight(dp(4)));
        actions.addView(skip, weight(dp(4)));
        actions.addView(button("Finish", RED, v -> confirmFinish()), weight(dp(4)));
        col.addView(actions);
        col.addView(button("3D view", GREEN, v -> showWorld()), matchWrap(dp(8)));

        updater = () -> {
            RideService s = RideService.instance;
            if (s == null || s.plan == null) return;
            if (shown[0] != s.plan) { // the previous ride's plan can still be there for a moment
                shown[0] = s.plan;
                chartBox.removeAllViews();
                chart[0] = new ChartView(this, s.plan);
                chartBox.addView(chart[0]);
            }
            if (!s.askAgain && s.lapAsk == 0) { // on a loop the question goes away by itself
                asked[0] = false;
                if (question[0] != null) question[0].dismiss();
                question[0] = null;
            } else if (!asked[0]) {
                asked[0] = true;
                question[0] = new AlertDialog.Builder(this).setTitle("You rode the whole route").setMessage("Ride it again?").setCancelable(false)
                        .setPositiveButton("Yes, again", (d, x) -> s.again())
                        .setNegativeButton("No, finish", (d, x) -> RideService.send(this, RideService.FINISH)).show();
            }
            boolean steps = s.plan.steps.size() > 1;
            chartBox.setVisibility(steps ? View.VISIBLE : View.GONE);
            skip.setVisibility(steps ? View.VISIBLE : View.GONE);
            chart[0].update(s.ftp, s.pos, s.trace);
            Plan.Step now = s.step();
            boolean on = s.phase == RideService.Phase.RIDING;
            state.setText(on ? "● RECORDING" : s.phase == RideService.Phase.ARMED ? (s.run ? "START THE BELT" : "START PEDALLING")
                    : s.manualPause ? "PAUSED" : s.run ? "PAUSED · start the belt to continue" : "PAUSED · pedal to continue");
            state.setTextColor(on ? GREEN : ORANGE);
            step.setText(now == null ? "Complete" : s.hills() ? s.world.name : s.plan.steps.size() == 1 ? s.plan.name : now.label); // a free run says so, not "Free ride"
            power.setText(s.watts < 0 ? "–" : String.valueOf(s.watts));
            powerSub.setText(s.hills() ? "watts · hill " + String.format(Locale.CANADA, "%.1f", s.world.slope()) + " %" : now != null && !now.erg() ? "watts · ERG off" : "target " + s.target() + " W");
            boolean open = s.plan.steps.size() == 1; // a free ride: the time you have ridden, as on the laptop (three hours "left" did not fit)
            left.setText(s.hills() ? Ride.km(s.world.length - s.world.d) : open ? Ride.hms(s.movingS) : now == null ? "0:00" : Ride.hms(now.start + now.seconds - s.pos));
            leftSub.setText(s.hills() ? "km to go" : open ? "ride time" : "left in step");
            int i = s.plan.indexAt(s.pos);
            Plan.Step after = i >= 0 && i + 1 < s.plan.steps.size() ? s.plan.steps.get(i + 1) : null;
            next.setText(after == null ? "" : "Next: " + Ride.hms(after.seconds) + " " + after.label + ", " + targetText(after, s.ftp));
            cad.setText(s.cadence < 0 ? "–" : String.valueOf(s.cadence));
            hr.setText(s.hr > 0 ? String.valueOf(s.hr) : "–");
            time.setText(Ride.hms(s.movingS));
            dist.setText(Ride.km(s.distM));
            level.setText(s.hills() ? "Hills " + Math.round(s.feel * 100) + " %" : now != null && !now.erg() ? "Slope " + String.format(Locale.CANADA, "%.1f", s.slope) + " %" : Math.round(s.scale * 100) + " %");
            pause.setText(s.manualPause ? "Resume" : "Pause");
            pause.setEnabled(s.phase != RideService.Phase.ARMED);
            String m = s.message;
            if (on && s.world != null && s.run && s.chaser.state != Chaser.REST) { String[] c = s.chaser.text(); if (!c[0].isEmpty()) m = c[0] + "\n" + c[1]; }
            else if (on && s.world != null && s.ghost.state != Ghost.REST) { String[] g = s.ghost.text(s.world); if (!g[0].isEmpty()) m = g[0] + "\n" + g[1]; }
            else if (on && s.race() && s.finishAt > 0) m = "Predicted finish " + Ride.hms(s.finishAt);
            if (!s.ready()) m = "Trainer disconnected. Reconnecting… (your ride is kept)";
            else if (on && s.erg.backedOff) m = "Load reduced. Spin up and it will come back.";
            if (s.run) {
                power.setText(Treadmill.pace(s.kmh));
                powerSub.setText("min per km · " + String.format(Locale.CANADA, "%.1f", s.kmh) + " km/h");
                if (!s.ready()) m = "Treadmill disconnected. Reconnecting… (your run is kept)";
            }
            adjust.setVisibility(s.run ? View.GONE : View.VISIBLE);
            msg.setText(m);
            // a guided run: the speed to set, large, beside your own
            Plan.Coach c = s.run ? s.plan.coach(s.pos, s.kmh) : null;
            cue.setVisibility(c == null ? View.GONE : View.VISIBLE);
            next.setTextColor(c != null && c.soon ? TEXT : DIM);
            if (c != null) {
                step.setText(now.label + " · " + Ride.hms(now.start + now.seconds - s.pos) + " left");
                power.setText(c.target);
                powerSub.setText("set the treadmill to, km/h");
                left.setText(c.you);
                leftSub.setText("your speed, km/h");
                cue.setText(c.say.isEmpty() ? c.incline : c.incline.isEmpty() ? c.say : c.say + " · " + c.incline);
                cue.setTextColor(c.say.equals("On target") ? GREEN : ORANGE);
                next.setText(c.next);
            }
        };
        updater.run();
    }

    private View pair(TextView a, TextView b) {
        LinearLayout v = vbox();
        a.setGravity(Gravity.CENTER);
        b.setGravity(Gravity.CENTER);
        v.addView(a);
        v.addView(b, matchWrap(0));
        return v;
    }

    // ---- SUMMARY ----

    private void showSummary(File f, boolean fresh) {
        summaryFile = f;
        summaryFresh = fresh;
        LinearLayout col = page(Screen.SUMMARY);
        final Ride r;
        try { r = Ride.load(f); } catch (Exception e) { toast("Couldn't open that ride"); showHome(); return; }
        final JSONObject meta = Store.meta(f);
        cache(f, r, meta);
        col.addView(text(r.run ? (fresh ? "Run saved" : "Run") : fresh ? "Ride saved" : "Ride", 15, GREEN, true));
        col.addView(text(r.plan.name, 24, TEXT, true));
        col.addView(text(dateText(r.startMs), 15, DIM, false));

        int testWatts = r.testWatts();
        if (testWatts > 0) {
            final int result = Ride.ftpFrom(testWatts);
            LinearLayout c = card(col, "FTP test result");
            c.addView(text(result + " W", 40, TEXT, true));
            c.addView(text("95% of your 20-minute average, " + testWatts + " W. Current FTP: " + Store.ftp(this) + " W.", 15, DIM, false));
            if (result != Store.ftp(this) && result >= 60 && result <= 500) c.addView(button("Use " + result + " W as my FTP", GREEN, v -> {
                Store.prefs(this).edit().putInt("ftp", result).apply();
                toast("FTP is now " + result + " W");
                showSummary(f, fresh);
            }), matchWrap(dp(8)));
        }

        int[] trace = new int[r.plan.total];
        for (Ride.Sample s : r.samples) if (s.pos >= 0 && s.pos < trace.length) trace[s.pos] = s.watts;
        if (r.plan.steps.size() > 1) {
            ChartView chart = new ChartView(this, r.plan);
            chart.update(r.ftp, -1, trace);
            LinearLayout.LayoutParams lp = matchWrap(dp(16));
            lp.height = dp(110);
            col.addView(chart, lp);
        }
        tiles(col, "Time", Ride.hms(r.movingS), "Distance (km)", Ride.km(r.distM));
        String beat = r.avgHr > 0 ? r.avgHr + " (max " + r.maxHr + ")" : "–";
        if (r.run) tiles(col, "Average pace (/km)", Treadmill.pace(r.avgKmh()), "Heart rate", beat);
        else {
            tiles(col, "Average power (W)", r.avgWatts + "", "Normalized (W)", r.normWatts + "");
            tiles(col, "Max power (W)", r.maxWatts + "", "Work (kJ)", r.kj + "");
            tiles(col, "Cadence (rpm)", r.avgCadence > 0 ? r.avgCadence + "" : "–", "Heart rate", beat);
        }

        if (fresh && !RideService.demo) { // what this ride earned, if anything
            final LinearLayout won = vbox();
            col.addView(won, matchWrap(dp(12)));
            won.addView(new BadgeCard(this, f.getName(), () -> {
                if (won.getChildCount() == 1) won.addView(button("See all badges", GREY, v -> { showWorld(); world.showBadges(); }), matchWrap(dp(8)));
            }), matchWrap(0));
        }

        LinearLayout strava = card(col, "Strava");
        final long id = meta.optLong("strava_id", 0);
        final TextView st = text("", 15, DIM, false);
        strava.addView(st);
        if (id != 0) {
            st.setText("✓ On Strava");
            st.setTextColor(GREEN);
            strava.addView(viewOnStrava(id), matchWrap(dp(4)));
        } else {
            st.setText(f.equals(uploadFile) && !uploadStatus.isEmpty() ? uploadStatus : "Not uploaded");
            Button up = button("Upload to Strava", ORANGE, v -> upload(f, r));
            up.setEnabled(!uploading);
            strava.addView(up, matchWrap(dp(8)));
        }
        LinearLayout more = card(col, "More");
        more.addView(button("Save FIT file to Downloads", GREY, v -> saveFit(r)));
        more.addView(button("Delete this ride", GREY, v -> new AlertDialog.Builder(this)
                .setMessage("Delete this ride from the phone?" + (id != 0 ? " It stays on Strava." : ""))
                .setPositiveButton("Delete", (d, x) -> { RideRecord.deleted(this, f.getName(), null); Store.delete(f); syncRecord(); showHistory(); })
                .setNegativeButton("Cancel", null).show()), matchWrap(dp(8)));
        col.addView(button("Done", GREEN, v -> { uploadStatus = ""; showHome(); }), matchWrap(dp(16)));
        updater = () -> { if (uploading && f.equals(uploadFile)) st.setText(uploadStatus); };
    }

    private void tiles(LinearLayout col, String a, String av, String b, String bv) {
        LinearLayout g = hbox();
        g.addView(tile(a, value(av)), weight(dp(4)));
        g.addView(tile(b, value(bv)), weight(dp(4)));
        col.addView(g);
    }

    private void cache(File f, Ride r, JSONObject meta) {
        if (meta.optLong("start", 0) != 0) return;
        try {
            meta.put("start", r.startMs).put("name", r.plan.name).put("moving", r.movingS).put("watts", r.avgWatts);
            Store.saveMeta(f, meta);
        } catch (Exception ignored) { }
    }

    private byte[] fit(Ride r) { return FitWriter.encode(r, TimeZone.getDefault().getOffset(r.startMs) / 1000); }

    /** Once Strava is connected, a finished ride or run of 2 minutes or longer goes there without a tap, as on the laptop. */
    private void sendByItself(File f) {
        syncRecord();
        if (RideService.demo || !Strava.ready(this) || !Store.prefs(this).getBoolean("strava_auto", true)) return;
        try {
            Ride r = Ride.load(f);
            if (r.samples.size() >= 120 && Store.meta(f).optLong("strava_id", 0) == 0) upload(f, r);
        } catch (IOException e) {
            DiagLog.add("Strava: " + e);
        }
    }

    private void syncRecord() {
        RideRecord.sync(this, () -> runOnUiThread(() -> { if (screen == Screen.HOME && !riding() && RideRecord.ask(this)) showHome(); }));
    }

    private static final String RECORD = "Our server and Cloudflare, the service that runs our website, keep under your Strava ID one line for each ride or run saved on your devices, earlier ones too, so that every device shows them all: "
            + "day, world, finished or not, distance, climbing, riding time, ride or run. Never heart rate, weight, power, location or time of day. "
            + "Nobody else sees it. Disconnecting Strava keeps it for when you connect again. Switching this off while connected, or Delete my data, removes it.";

    private void upload(File f, Ride r) {
        if (!Strava.ready(this)) {
            new AlertDialog.Builder(this).setMessage("Connect your Strava account first. The ride stays saved here, so you can upload it later from History.")
                    .setPositiveButton("Go to Settings", (d, x) -> showSettings()).setNegativeButton("Later", null).show();
            return;
        }
        if (uploading) return;
        uploading = true;
        uploadFile = f;
        uploadStatus = "Preparing…";
        showSummary(f, summaryFresh);
        new Thread(() -> {
            String result;
            try {
                long id = Strava.upload(getApplicationContext(), fit(r), r.title(), r.startMs, (r.run ? "run-" : "bike-") + r.startMs + ".fit", t -> uploadStatus = t);
                JSONObject meta = Store.meta(f);
                meta.put("strava_id", id);
                Store.saveMeta(f, meta);
                result = "✓ Uploaded";
            } catch (Exception e) {
                result = "Upload failed: " + e.getMessage();
            }
            final String text = result;
            runOnUiThread(() -> {
                uploading = false;
                uploadStatus = text;
                if (screen == Screen.SUMMARY && f.equals(summaryFile)) showSummary(f, summaryFresh);
                toast(text);
            });
        }).start();
    }

    private void saveFit(Ride r) {
        try {
            String name = "ride-" + new SimpleDateFormat("yyyy-MM-dd-HHmm", Locale.US).format(new Date(r.startMs)) + ".fit";
            ContentValues v = new ContentValues();
            v.put(MediaStore.Downloads.DISPLAY_NAME, name);
            v.put(MediaStore.Downloads.MIME_TYPE, "application/octet-stream");
            v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/GPX Ride World");
            Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(fit(r)); }
            toast("Saved to Downloads/GPX Ride World/" + name);
        } catch (Exception e) {
            toast("Couldn't save the file: " + e.getMessage());
        }
    }

    // ---- HISTORY ----

    private void showHistory() {
        LinearLayout col = page(Screen.HISTORY);
        uploadStatus = "";
        col.addView(text("History", 28, TEXT, true));
        RideRecord.Combined shared = null;
        try { shared = RideRecord.combined(this, null); } catch (JSONException e) { DiagLog.add("Shared history: " + e); }
        List<File> list = new ArrayList<>(Store.rides(this));
        List<JSONObject> others = shared == null ? new ArrayList<>() : new ArrayList<>(shared.others);
        if (shared != null) { final Set<String> gone = shared.gone; list.removeIf(f -> gone.contains(f.getName())); }
        others.sort((a, b) -> b.optString("date").compareTo(a.optString("date")));
        if (list.isEmpty() && others.isEmpty()) col.addView(text("No rides yet.", 16, DIM, false), matchWrap(dp(16)));
        SimpleDateFormat day = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        int next = 0; // of the rides from other devices, which go in by their day
        for (File f : list) {
            JSONObject m = Store.meta(f);
            if (m.optLong("start", 0) == 0) try { cache(f, Ride.load(f), m); } catch (Exception e) { continue; }
            String on = day.format(new Date(m.optLong("start")));
            while (next < others.size() && others.get(next).optString("date").compareTo(on) > 0) otherRide(col, others.get(next++));
            LinearLayout row = vbox();
            row.setBackground(rounded(CARD));
            row.setPadding(dp(14), dp(12), dp(14), dp(12));
            row.addView(text(m.optString("name"), 17, TEXT, true));
            row.addView(text(dateText(m.optLong("start")), 14, DIM, false));
            row.addView(text(Ride.hms(m.optInt("moving")) + " · " + m.optInt("watts") + " W"
                    + (m.optLong("strava_id", 0) != 0 ? " · ✓ Strava" : " · not on Strava"), 14, DIM, false));
            row.setOnClickListener(v -> showSummary(f, false));
            col.addView(row, matchWrap(dp(8)));
        }
        while (next < others.size()) otherRide(col, others.get(next++));
        col.addView(button("Back", GREY, v -> showHome()), matchWrap(dp(16)));
    }

    /** A ride from another device: only its line is known. */
    private void otherRide(LinearLayout col, JSONObject o) {
        LinearLayout row = vbox();
        row.setBackground(rounded(CARD));
        row.setPadding(dp(14), dp(12), dp(14), dp(12));
        row.addView(text(RideRecord.worldName(o.optString("course"), o.optBoolean("run")), 17, TEXT, true));
        row.addView(text(o.optString("date"), 14, DIM, false));
        row.addView(text(String.format(Locale.US, "%.1f km", o.optInt("m") / 1000.0) + " · " + Ride.hms(o.optInt("secs")) + " · from another device", 14, DIM, false));
        row.setOnClickListener(v -> new AlertDialog.Builder(this).setMessage("Delete this ride from your history, on all your devices?")
                .setPositiveButton("Delete", (d, x) -> { RideRecord.deleted(this, null, o); syncRecord(); showHistory(); })
                .setNegativeButton("Cancel", null).show());
        col.addView(row, matchWrap(dp(8)));
    }

    // ---- SETTINGS ----

    /** How many of the rides are on the phone, and one button to fetch the rest before a trip. */
    private Runnable ridesCard(LinearLayout col) {
        Roads roads = WorldView.roads(this);
        LinearLayout c = card(col, "Rides on this phone");
        TextView now = text("", 15, DIM, false);
        c.addView(now);
        Button b = button("", GREEN, v -> {
            if (roads.downloadingAll()) roads.stopAll();
            else if (riding()) toast("Finish your ride first.");
            else roads.downloadAll();
            if (updater != null) updater.run();
        });
        c.addView(b, matchWrap(dp(10)));
        return () -> {
            Map<String, Long> wanted = roads.wanted();
            long bytes = 0;
            for (long n : wanted.values()) bytes += n;
            boolean busy = roads.downloadingAll();
            String why = roads.problem();
            now.setText((wanted.isEmpty() ? "All rides are on this phone and work without internet."
                    : (roads.count() - wanted.size()) + " of " + roads.count() + " downloaded rides are here. The others are downloaded when you choose them.")
                    + (busy || wanted.isEmpty() || why.isEmpty() ? "" : why.equals("space") ? "\nNot enough free space." : "\nThe download stopped. Check that the phone is online."));
            b.setText(busy ? "Stop (" + Math.round(bytes / 1e6) + " MB to go)" : "Download all rides (" + Math.round(bytes / 1e6) + " MB)");
            b.setVisibility(wanted.isEmpty() ? View.GONE : View.VISIBLE);
        };
    }

    private void showSettings() {
        LinearLayout col = page(Screen.SETTINGS);
        col.addView(text("Settings", 28, TEXT, true));
        SharedPreferences p = Store.prefs(this);

        LinearLayout ride = card(col, "You");
        if (!confirmed()) ride.addView(text("Weight, bike weight and FTP are starting values until you change them.", 13, DIM, false));
        int ftp = Store.ftp(this);
        ride.addView(deviceRow("FTP: your targets are set from it", text(ftp > 0 ? ftp + " W" : DEFAULT_FTP + " W (default)", 16, TEXT, true), "Change", v -> askFtp(this::showSettings)));
        final boolean[] lb = {p.getBoolean("lbs", false)};
        EditText kg = input("", "", InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
        EditText bike = input("", "", InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
        LinearLayout units = hbox();
        Runnable paint = () -> {
            units.removeAllViews();
            for (boolean u : new boolean[]{false, true}) units.addView(button(u ? "lbs" : "kg", lb[0] == u ? GREEN : GREY, v -> {
                if (lb[0] == u) return;
                double n = parseDouble(kg.getText().toString()), b = parseDouble(bike.getText().toString());
                lb[0] = u;
                p.edit().putBoolean("lbs", u).apply();
                if (n > 0) kg.setText(u ? String.valueOf(Math.round(n * LB)) : oneDecimal(n / LB));
                if (b > 0) bike.setText(oneDecimal(u ? b * LB : b / LB));
                ((Runnable) units.getTag()).run();
            }), weight(dp(2)));
        };
        units.setTag(paint);
        kg.setText(String.valueOf(lb[0] ? Math.round(Store.riderKg(this) * LB) : Store.riderKg(this)));
        bike.setText(oneDecimal(lb[0] ? Store.bikeKg(this) * LB : Store.bikeKg(this)));
        paint.run();
        ride.addView(field("Your weight", kg));
        ride.addView(field("Bike weight", bike));
        ride.addView(units);
        ride.addView(text("Used for speed on virtual rides and for road feel when ERG is off. A bike is 18 lbs (8.2 kg) unless you change it.", 13, DIM, false));
        ride.addView(button("Save weights", GREY, v -> {
            double typed = parseDouble(kg.getText().toString());
            int n = (int) Math.round(lb[0] ? typed / LB : typed);
            if (n < 30 || n > 200) { toast(lb[0] ? "Enter a weight between 66 and 440 lbs." : "Enter a weight between 30 and 200 kg."); return; }
            double b = parseDouble(bike.getText().toString()), bikeKg = lb[0] ? b / LB : b;
            if (!(bikeKg >= 3.99 && bikeKg <= 30.01)) { toast(lb[0] ? "Enter a bike weight between 9 and 66 lbs." : "Enter a bike weight between 4 and 30 kg."); return; }
            SharedPreferences.Editor e = p.edit().putInt("weight", n);
            if (Math.abs(bikeKg - Store.bikeKg(this)) >= .05) e.putFloat("bike_kg", (float) bikeKg); // no rounding when it wasn't touched
            e.putBoolean("mine", true).apply();
            toast("Saved");
        }), matchWrap(dp(8)));

        LinearLayout group = card(col, "Riding with others");
        final TextView groupNow = text("", 15, DIM, false);
        String link = p.getString("group", "");
        CheckBox seen = new CheckBox(this);
        seen.setText("Let others on my route see me");
        seen.setTextColor(TEXT);
        seen.setChecked(p.getBoolean("visible", true));
        seen.setOnCheckedChangeListener((v, on) -> p.edit().putBoolean("visible", on).putBoolean("told_open", true).apply());
        group.addView(seen);
        group.addView(text("Everyone riding the same route sees each other, on the road and on the map: your name, rider, place and speed. Never your watts or heart rate. Only while you ride. To meet friends, pick a route and a time. Turned off, you are still counted among the athletes online, as a number and nothing else.", 13, DIM, false));
        if (!link.isEmpty()) {
            group.addView(groupNow);
            group.addView(text("Your old group is still used when this can't be reached.", 13, DIM, false));
            group.addView(button("Leave the old group", GREY, v -> { p.edit().remove("group").apply(); if (RideService.instance != null) RideService.send(this, RideService.CONNECT); showSettings(); }), matchWrap(dp(8)));
        }

        if (Store.running(this)) { // a runner's time comes from their own pace: no weights or FTP here
            for (int i = 1; i < ride.getChildCount(); i++) ride.getChildAt(i).setVisibility(View.GONE);
            ride.addView(text("Comfortable 5 km time: at a pace you could chat at. It sets the time shown for each run.", 14, DIM, false));
            EditText easy = easyInput(Store.easy5k(this));
            ride.addView(field("Minutes:seconds", easy));
            ride.addView(button("Save time", GREY, v -> toast(setEasy(easy.getText().toString()) ? "Saved" : "Enter a time between 17:00 and 75:00.")), matchWrap(dp(8)));
        }

        final boolean onFoot = Store.running(this);
        LinearLayout me = hbox();
        me.setGravity(Gravity.CENTER_VERTICAL);
        android.widget.ImageView face = face(onFoot, worn(onFoot));
        if (face != null) me.addView(face, new LinearLayout.LayoutParams(dp(72), dp(72)));
        me.addView(button(onFoot ? "Choose Runner" : "Choose Rider", GREY, v -> chooseRider(onFoot)), weight(dp(8)));
        ride.addView(me, matchWrap(dp(10)));

        Switch tell = new Switch(this);
        tell.setText("Report which trainer worked");
        tell.setTextColor(TEXT);
        tell.setTextSize(16);
        tell.setChecked(TrainerLog.on(this));
        tell.setOnCheckedChangeListener((b, yes) -> TrainerLog.turn(this, yes));
        LinearLayout list = card(col, "Trainer list");
        list.addView(tell);
        list.addView(text("After a ride, or when a trainer won't connect. No name: only the trainer's model, what it sent and your kind of phone.", 13, DIM, false));

        Switch world = new Switch(this);
        world.setText("Show my laps to everybody");
        world.setTextColor(TEXT);
        world.setTextSize(16);
        world.setChecked(Board.on(this));
        world.setOnCheckedChangeListener((b, yes) -> Board.share(this, yes));
        LinearLayout board = card(col, "Leaderboard");
        board.addView(world);
        EditText shown = input(p.getString("rider_name", ""), Board.publicName(this), InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_WORDS);
        board.addView(field("Your name on it", shown));
        board.addView(button("Save name", GREY, v -> {
            String n = shown.getText().toString().trim();
            p.edit().putString("rider_name", n.length() > 20 ? n.substring(0, 20) : n).apply();
            Board.send(this);
            toast("Saved");
        }), matchWrap(dp(8)));
        board.addView(text("Everybody using the app sees your best lap of each course, with your name, time, watts and date. Never your heart rate or weight. Turning it off takes you off.", 13, DIM, false));

        stravaCard(col, p);

        LinearLayout help = card(col, "If something goes wrong");
        help.addView(button("Send a problem report", GREY, v -> sendReport()));
        help.addView(text("Saves the report to your Downloads folder and opens an email with it attached. Nothing is sent until you press Send.", 13, DIM, false));
        LinearLayout about = card(col, "About and your data");
        about.addView(button("About, privacy and credits", GREY, v -> showAbout()));
        about.addView(button("Delete my data", GREY, v -> deleteData()), matchWrap(dp(8)));
        Runnable rides = ridesCard(col), newer = updateCard(col, true);
        updater = () -> {
            rides.run();
            newer.run();
            RideService s = RideService.instance;
            StringBuilder who = new StringBuilder();
            if (s != null && s.group != null) for (GroupRide.Pal q : s.group.pals) who.append(who.length() == 0 ? "" : ", ").append(q.name);
            groupNow.setText(who.length() > 0 ? "Here now: " + who : s == null || s.group == null ? "" : s.group.status);
        };
        updater.run();
        col.addView(button("Back", GREY, v -> showHome()), matchWrap(dp(12)));
    }

    /** About, privacy and credits: the same page as on the laptop, kept in the app. Links open in the browser. */
    private void showAbout() {
        Dialog d = new Dialog(this, android.R.style.Theme_Black_NoTitleBar);
        WebView w = new WebView(this);
        w.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); }
                catch (ActivityNotFoundException e) { toast("No browser to open that link."); }
                return true;
            }
        });
        w.getSettings().setJavaScriptEnabled(true); // the app's own page; it only writes out the email address
        w.loadUrl("file:///android_asset/about.html");
        d.setContentView(w);
        d.setOnDismissListener(x -> w.destroy());
        d.show();
    }

    private void deleteData() {
        new AlertDialog.Builder(this).setTitle("Delete your data from our server?")
                .setMessage("It takes you off the leaderboard and turns it off, removes your lap summaries and ride record, and disconnects Strava. Rides and settings on this phone stay.")
                .setPositiveButton("Delete", (x, y) -> new Thread(() -> {
                    String said = "Deleted.";
                    try { Board.forget(getApplicationContext()); }
                    catch (Exception e) {
                        DiagLog.add("Delete my data: " + e);
                        said = "Not deleted: the server can't be reached. Try again later, or write to " + TextUtils.join("@", new String[]{"hello", "gpxrideworld.com"}) + ".";
                    }
                    final String msg = said;
                    runOnUiThread(() -> { toast(msg); showSettings(); });
                }).start()).setNegativeButton("Cancel", null).show();
    }

    /** The log as a file in Downloads, attached to an email to us. */
    private void sendReport() {
        String report = "GPX Ride World " + version() + ", Android " + Build.VERSION.RELEASE + ", " + Build.MANUFACTURER + " " + Build.MODEL + "\n" + DiagLog.text();
        // Put together only here, so programs that collect addresses don't find it.
        String to = TextUtils.join("@", new String[]{"hello", "gpxrideworld.com"});
        Uri file = null;
        try {
            ContentValues c = new ContentValues();
            c.put(MediaStore.Downloads.DISPLAY_NAME, "gpx-ride-world-report.txt");
            c.put(MediaStore.Downloads.MIME_TYPE, "text/plain");
            file = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, c);
            try (OutputStream out = getContentResolver().openOutputStream(file)) { out.write(report.getBytes(StandardCharsets.UTF_8)); }
        } catch (Exception e) {
            DiagLog.add("Report: " + e);
            file = null;
        }
        Intent mail = new Intent(Intent.ACTION_SEND).setType("text/plain")
                .putExtra(Intent.EXTRA_EMAIL, new String[]{to}).putExtra(Intent.EXTRA_SUBJECT, "GPX Ride World problem report");
        if (file != null) {
            mail.putExtra(Intent.EXTRA_STREAM, file).putExtra(Intent.EXTRA_TEXT, "What went wrong?\n\n");
            mail.setClipData(ClipData.newRawUri("report", file));
            mail.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        } else mail.putExtra(Intent.EXTRA_TEXT, "What went wrong?\n\n\n\n" + report); // no file: the report goes in the email itself
        mail.setSelector(new Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:"))); // email apps only
        try {
            startActivity(mail);
        } catch (ActivityNotFoundException e) {
            mail.setSelector(null);
            startActivity(Intent.createChooser(mail, "Send to " + to));
        }
    }

    private void stravaCard(LinearLayout col, SharedPreferences p) {
        if (RideRecord.ask(this) && !riding()) { // connected before there was a record: nothing is sent until they answer
            LinearLayout record = card(col, "New: one ride history on all your devices?");
            record.addView(text(RECORD, 14, DIM, false));
            LinearLayout answer = hbox();
            for (boolean yes : new boolean[]{true, false}) answer.addView(button(yes ? "Yes, keep it" : "No thanks", yes ? GREEN : GREY, v -> {
                RideRecord.choose(this, yes);
                syncRecord();
                showSettings();
            }), weight(dp(4)));
            record.addView(answer, matchWrap(dp(8)));
        }

        LinearLayout strava = card(col, "Strava");
        p.edit().remove("strava_athlete").apply(); // older versions kept the name; Strava allows seven days
        boolean on = Strava.connected(this), byServer = !Strava.server(this).isEmpty();
        strava.addView(text(on ? "Connected" : "Not connected", 16, on ? GREEN : DIM, true));
        // Above the Connect button, so it is seen before connecting
        Switch auto = new Switch(this);
        auto.setText("Send each ride and run to Strava when I finish (2 minutes or longer)");
        auto.setTextColor(TEXT);
        auto.setTextSize(16);
        auto.setChecked(p.getBoolean("strava_auto", true));
        auto.setOnCheckedChangeListener((b, yes) -> p.edit().putBoolean("strava_auto", yes).apply());
        strava.addView(auto, matchWrap(dp(8)));
        if (on ? byServer : !RideRecord.choice(this).isEmpty()) { // the record needs the sign-in through the ride server, which is how it knows who you are
            Switch record = new Switch(this);
            record.setText("Keep one ride history for all my devices");
            record.setTextColor(TEXT);
            record.setTextSize(16);
            record.setChecked(on ? "yes".equals(RideRecord.choice(this)) : !"no".equals(RideRecord.choice(this)));
            record.setOnCheckedChangeListener((b, yes) -> {
                if (Strava.server(this).isEmpty()) { // not connected yet: taken as their answer when they connect
                    if (yes) RideRecord.clear(this); else RideRecord.choose(this, false);
                } else {
                    RideRecord.choose(this, yes);
                    syncRecord();
                }
            });
            strava.addView(record, matchWrap(dp(8)));
            strava.addView(text(RECORD, 13, DIM, false), matchWrap(dp(4)));
        }
        // Your own Strava API app: only shown when you already use one, or ask for it
        LinearLayout own = vbox();
        if (!byServer) {
            if (!on) {
                strava.addView(button("Privacy", GREY, v -> showAbout()), matchWrap(dp(4)));
                strava.addView(connectButton(v -> connectStrava()), connectSize());
            }
            own.addView(text("Your own Strava API app: create it once at strava.com/settings/api with Authorization Callback Domain "
                    + "set to localhost, then copy its Client ID and Client Secret here.", 13, DIM, false), matchWrap(dp(6)));
            EditText id = input(p.getString("strava_client_id", ""), "Client ID", InputType.TYPE_CLASS_NUMBER);
            EditText secret = input(p.getString("strava_client_secret", ""), "Client Secret",
                    InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
            own.addView(id);
            own.addView(secret);
            own.addView(text(on ? "This saves the key and connects again." : "This saves the key and connects.", 13, DIM, false), matchWrap(dp(8)));
            own.addView(connectButton(v -> {
                String a = id.getText().toString().trim(), b = secret.getText().toString().trim();
                if (a.isEmpty() || b.isEmpty()) { toast("Enter the Client ID and Client Secret first."); return; }
                p.edit().putString("strava_client_id", a).putString("strava_client_secret", b).apply();
                startActivity(new Intent(Intent.ACTION_VIEW, Strava.authorizeUri(this)));
            }), connectSize());
            if (!Strava.configured(this)) {
                own.setVisibility(View.GONE);
                if (!on) strava.addView(button("Use my own Strava key instead", GREY, v -> {
                    v.setVisibility(View.GONE);
                    own.setVisibility(View.VISIBLE);
                }), matchWrap(dp(8)));
            }
            strava.addView(own);
        }
        if (on) strava.addView(button("Disconnect Strava", GREY, v -> new Thread(() -> {
            String failed = "";
            try { Strava.disconnect(getApplicationContext()); }
            catch (Exception e) { failed = e.getMessage(); }
            if (failed.isEmpty()) RideRecord.tell(getApplicationContext(), "leave");
            if (failed.isEmpty() && "yes".equals(RideRecord.choice(this)))
                failed = "Strava is disconnected. Your ride record is kept for when you connect again. Delete my data removes it.";
            final String msg = failed;
            runOnUiThread(() -> { if (!msg.isEmpty()) toast(msg); showSettings(); });
        }).start()), matchWrap(dp(8)));
    }

    /** Whether the ride record is wanted is asked once, before the first sign-in; an earlier answer stays as it was. */
    private void connectStrava() {
        if (!RideRecord.choice(this).isEmpty()) { signIn(); return; }
        new AlertDialog.Builder(this).setTitle("One ride history on all your devices?").setMessage(RECORD + " You can change your answer in Settings.")
                .setPositiveButton("Yes, keep it", (d, x) -> { RideRecord.choose(this, true); signIn(); })
                .setNegativeButton("No thanks", (d, x) -> { RideRecord.choose(this, false); signIn(); })
                .show();
    }

    private void signIn() {
        String server = getString(R.string.strava_server);
        toast("Opening Strava…");
        new Thread(() -> {
            try {
                Uri page = Strava.authorizeUri(getApplicationContext(), server);
                runOnUiThread(() -> startActivity(new Intent(Intent.ACTION_VIEW, page)));
            } catch (Exception e) {
                runOnUiThread(() -> toast(e.getMessage()));
            }
        }).start();
    }

    private String version() {
        try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return "?"; }
    }

    // ---- finding the trainer or strap ----

    private void pickDevice(final boolean trainer) {
        if (!hasPermissions()) { requestPermissions(NEEDED, 1); return; }
        BluetoothManager bm = getSystemService(BluetoothManager.class);
        BluetoothAdapter adapter = bm == null ? null : bm.getAdapter();
        if (adapter == null) { toast("This phone has no Bluetooth."); return; }
        if (!adapter.isEnabled()) {
            if (trainer && !Store.running(this)) { TrainerLog.forget(); TrainerLog.failed(this, "bluetooth-off"); }
            startActivity(new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE));
            return;
        }
        RideService s = RideService.instance;
        final boolean run = trainer && Store.running(this);
        final String key = trainer ? Store.machine(this) : "strap";
        final String oldAddr = Store.prefs(this).getString(key + "_addr", "");
        final String oldName = Store.prefs(this).getString(key + "_name", "");
        final int oldType = Store.prefs(this).getInt(key + "_type", -1);
        final boolean[] picked = {false};
        // Let go of the current one: a connected device stops showing up in scans.
        Store.prefs(this).edit().remove(key + "_addr").remove(key + "_name").remove(key + "_type").apply();
        if (s != null) RideService.send(this, RideService.CONNECT);

        final BluetoothLeScanner scanner = adapter.getBluetoothLeScanner();
        if (scanner == null) { toast("Bluetooth isn't ready. Try again."); return; }
        final List<BluetoothDevice> found = new ArrayList<>();
        final ArrayAdapter<String> names = new ArrayAdapter<>(this, android.R.layout.simple_list_item_1, new ArrayList<String>());
        final ParcelUuid want = new ParcelUuid(trainer ? Ble.FEC : Ble.HR_SERVICE), ftms = new ParcelUuid(Smart.FTMS_SERVICE), rsc = new ParcelUuid(Treadmill.POD_SERVICE);
        final ScanCallback cb = new ScanCallback() {
            @Override public void onScanResult(int type, ScanResult r) {
                BluetoothDevice d = r.getDevice();
                ScanRecord rec = r.getScanRecord();
                String name = rec != null && rec.getDeviceName() != null ? rec.getDeviceName() : d.getName();
                boolean match = rec != null && rec.getServiceUuids() != null && (run ? rec.getServiceUuids().contains(ftms) || rec.getServiceUuids().contains(rsc) : rec.getServiceUuids().contains(want) || trainer && rec.getServiceUuids().contains(ftms));
                if (!match && name != null) {
                    String n = name.toUpperCase(Locale.US);
                    match = run ? n.startsWith("HZ_") : trainer ? n.startsWith("TACX") || n.startsWith("KICKR") || n.startsWith("WAHOO") : (n.startsWith("HRM") || n.contains("HEART") || n.startsWith("POLAR"));
                }
                if (!match) return;
                for (BluetoothDevice x : found) if (x.getAddress().equals(d.getAddress())) return;
                found.add(d);
                names.add((name == null ? "Unnamed" : name) + "   (" + r.getRssi() + " dBm)");
            }
        };
        // A dialog can't show both a message and a list, so build the content by hand.
        LinearLayout box = vbox();
        box.setPadding(dp(20), dp(8), dp(20), 0);
        box.addView(text(run ? "Press a button on the treadmill console to wake it, and force-stop AT Zone and the Treadmill app. Or use a foot pod (move your foot to wake it) or a watch that broadcasts your run. Tap it when it appears." : trainer
                ? "Pedal lightly to wake the trainer. Force-stop other apps that use it (Garmin Tacx, Wahoo, Zwift, Rouvy). Tap the trainer when it appears."
                : "Put the strap on (wet the contacts) so it wakes up. Keep your watch away from it. Tap it when it appears.",
                14, DIM, false));
        TextView searching = text("Searching…", 14, DIM, false);
        searching.setPadding(0, dp(10), 0, dp(4));
        box.addView(searching);
        ListView lv = new ListView(this);
        lv.setAdapter(names);
        box.addView(lv, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(220)));
        final AlertDialog dlg = new AlertDialog.Builder(this)
                .setTitle(run ? "Find treadmill, pod or watch" : trainer ? "Find the trainer" : "Find the heart-rate strap")
                .setView(box)
                .setNegativeButton("Cancel", null)
                .create();
        lv.setOnItemClickListener((parent, view, which, id) -> {
            BluetoothDevice dev = found.get(which);
            String n = names.getItem(which);
            if (n != null && n.contains("   (")) n = n.substring(0, n.indexOf("   ("));
            picked[0] = true;
            Store.prefs(this).edit().putString(key + "_addr", dev.getAddress()).putString(key + "_name", n)
                    .putInt(key + "_type", Build.VERSION.SDK_INT >= 35 ? dev.getAddressType() : -1).apply();
            if (trainer && !run) { // still not connected after a minute: note that for the list of trainers
                final String named = n == null ? "" : n;
                handler.postDelayed(() -> {
                    RideService now = RideService.instance;
                    if (now == null || now.trainer == null || !now.trainer.address.equals(dev.getAddress()) || now.trainer.state == GattLink.READY || riding()) return;
                    TrainerLog.connected(named, -1);
                    TrainerLog.failed(this, "connect-failed");
                }, 60000);
            }
            dlg.dismiss();
        });
        dlg.setOnDismissListener(d -> {
            try { scanner.stopScan(cb); } catch (Exception ignored) { }
            if (trainer && !run && !picked[0]) { TrainerLog.forget(); TrainerLog.failed(this, "not-picked"); }
            if (!picked[0] && !oldAddr.isEmpty()) { // cancelled: keep the device you had
                Store.prefs(this).edit().putString(key + "_addr", oldAddr).putString(key + "_name", oldName).putInt(key + "_type", oldType).apply();
            }
            RideService.send(this, RideService.CONNECT);
            if (connecting == null || !connecting.isShowing()) showHome(); // from the connect box: stay where you are
        });
        dlg.show();
        try {
            scanner.startScan(null, new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build(), cb);
        } catch (Exception e) {
            toast("Couldn't scan: " + e.getMessage());
        }
        handler.postDelayed(() -> { try { scanner.stopScan(cb); } catch (Exception ignored) { } }, 30000);
    }

    // ---- Strava sign-in comes back here ----

    private void handleStrava(Intent intent) {
        Uri data = intent == null ? null : intent.getData();
        if (data == null || !"clkbiketrainer".equals(data.getScheme())) return;
        intent.setData(null);
        final String code = data.getQueryParameter("code"), state = data.getQueryParameter("state");
        if (code == null) { toast("Strava wasn't connected (" + data.getQueryParameter("error") + ")."); return; }
        String scope = data.getQueryParameter("scope");
        if (scope != null && !scope.contains("activity:write")) {
            toast("Please allow \"Upload your activities\" when connecting Strava.");
            return;
        }
        toast("Connecting Strava…");
        new Thread(() -> {
            String r;
            try { Strava.exchangeCode(getApplicationContext(), code, state); r = "Strava connected ✓"; }
            catch (Exception e) { r = "Strava connection failed: " + e.getMessage(); }
            final String msg = r;
            runOnUiThread(() -> { toast(msg); syncRecord(); showSettings(); });
        }).start();
    }

    // ---- small UI helpers ----

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private TextView text(String s, float sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private TextView bigValue() {
        TextView t = text("–", 34, TEXT, true);
        t.setGravity(Gravity.CENTER);
        return t;
    }

    private TextView value(String s) {
        TextView t = text(s, 24, TEXT, true);
        t.setGravity(Gravity.CENTER);
        return t;
    }

    private View tile(String label, TextView value) {
        LinearLayout box = vbox();
        box.setBackground(rounded(CARD));
        box.setPadding(dp(8), dp(10), dp(8), dp(12));
        TextView l = text(label, 13, DIM, false);
        l.setGravity(Gravity.CENTER);
        box.addView(l);
        box.addView(value);
        return box;
    }

    private LinearLayout vbox() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        return l;
    }

    private LinearLayout hbox() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.HORIZONTAL);
        return l;
    }

    private LinearLayout card(LinearLayout parent, String title) {
        LinearLayout c = vbox();
        c.setBackground(rounded(CARD));
        c.setPadding(dp(16), dp(14), dp(16), dp(16));
        TextView t = text(title.toUpperCase(Locale.US), 13, DIM, true);
        t.setPadding(0, 0, 0, dp(8));
        c.addView(t);
        parent.addView(c, matchWrap(dp(16)));
        return c;
    }

    private View deviceRow(String label, TextView status, String action, View.OnClickListener onClick) {
        LinearLayout row = hbox();
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(0, dp(6), 0, dp(6));
        LinearLayout left = vbox();
        left.addView(text(label, 16, TEXT, true));
        left.addView(status);
        row.addView(left, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1));
        if (action != null) {
            Button b = button(action, GREY, onClick);
            row.addView(b, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        }
        return row;
    }

    private Button button(String label, int color, View.OnClickListener onClick) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextColor(Color.WHITE);
        b.setTextSize(16);
        b.setBackground(rounded(color));
        b.setPadding(dp(14), dp(10), dp(14), dp(10));
        b.setOnClickListener(onClick);
        return b;
    }

    /** Strava's own "Connect with Strava" button, unaltered and 48 dp high, as its brand guidelines ask. */
    private android.widget.ImageView connectButton(View.OnClickListener onClick) {
        android.widget.ImageView v = new android.widget.ImageView(this);
        v.setImageResource(R.drawable.strava_connect);
        v.setAdjustViewBounds(true);
        v.setContentDescription("Connect with Strava");
        v.setOnClickListener(onClick);
        return v;
    }

    private LinearLayout.LayoutParams connectSize() {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(android.view.ViewGroup.LayoutParams.WRAP_CONTENT, dp(48));
        p.topMargin = dp(8);
        return p;
    }

    /** A link back to the activity, worded and styled as Strava's brand guidelines ask. */
    private TextView viewOnStrava(long id) {
        TextView t = text("View on Strava", 16, 0xFFFC5200, true);
        t.setPaintFlags(t.getPaintFlags() | android.graphics.Paint.UNDERLINE_TEXT_FLAG);
        t.setPadding(0, dp(10), 0, dp(10));
        t.setOnClickListener(v -> startActivity(new Intent(Intent.ACTION_VIEW,
                Uri.parse("https://www.strava.com/activities/" + id))));
        return t;
    }

    private EditText number(String value) {
        return input(value, "", InputType.TYPE_CLASS_NUMBER);
    }

    private EditText input(String value, String hint, int type) {
        EditText e = new EditText(this);
        e.setText(value);
        e.setHint(hint);
        e.setInputType(type);
        e.setTextColor(TEXT);
        e.setHintTextColor(DIM);
        e.setTextSize(18);
        e.setSingleLine(true);
        return e;
    }

    private View field(String label, EditText e) {
        LinearLayout row = hbox();
        row.setGravity(Gravity.CENTER_VERTICAL);
        TextView l = text(label, 16, TEXT, false);
        row.addView(l, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1));
        e.setGravity(Gravity.END);
        row.addView(e, new LinearLayout.LayoutParams(dp(110), LinearLayout.LayoutParams.WRAP_CONTENT));
        return row;
    }

    private GradientDrawable rounded(int color) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(dp(14));
        return g;
    }

    private LinearLayout.LayoutParams matchWrap(int top) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.topMargin = top;
        return lp;
    }

    private LinearLayout.LayoutParams weight(int margin) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1);
        lp.setMargins(margin, margin, margin, margin);
        return lp;
    }

    private void toast(String s) { Toast.makeText(this, s, Toast.LENGTH_LONG).show(); }

    private static final double LB = 2.20462;

    private static double parseDouble(String s) {
        try { return Double.parseDouble(s.trim().replace(',', '.')); } catch (Exception e) { return 0; }
    }

    private static String oneDecimal(double v) {
        return Math.abs(v - Math.round(v)) < 0.05 ? String.valueOf(Math.round(v)) : String.format(Locale.US, "%.1f", v);
    }

    private static int parseInt(String s, int or) {
        try { return Integer.parseInt(s.trim()); } catch (Exception e) { return or; }
    }

    private static String dateText(long ms) {
        return new SimpleDateFormat("EEE MMM d · HH:mm", Locale.CANADA).format(new Date(ms));
    }
}
