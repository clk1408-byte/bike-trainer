package ca.clk.biketrainer;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Connection test: connect, show live numbers, set 100 W, release. */
public final class MainActivity extends Activity implements TrainerLink.Listener {
    private static final int TEST_WATTS = 100;
    private static final String[] PERMISSIONS = {Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT};

    private final Handler main = new Handler(Looper.getMainLooper());
    private final SimpleDateFormat clock = new SimpleDateFormat("HH:mm:ss.SSS", Locale.CANADA);
    private final StringBuilder log = new StringBuilder();

    private TrainerLink link;
    private TextView status, power, details, logView;
    private Button connect, erg, release;

    private int watts = -1, cadence = -1, cyclingPower = -1, limit = -1;
    private double kmh = -1;
    private int messages, badChecksums;
    private long lastSample, detailUntil;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        link = new TrainerLink(this, this);
        buildScreen();
        String version = "?";
        try { version = getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception ignored) { }
        log("Bike Trainer " + version + ", " + Build.MODEL + ", Android " + Build.VERSION.RELEASE);
        onState(TrainerLink.IDLE, "Close Garmin Tacx first, then pedal and tap Connect.");
    }

    // ---- screen ----

    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }

    private TextView text(LinearLayout parent, int sp, int color) {
        TextView t = new TextView(this);
        t.setTextSize(sp);
        t.setTextColor(color);
        parent.addView(t);
        return t;
    }

    private Button button(LinearLayout parent, String label, View.OnClickListener click) {
        Button v = new Button(this);
        v.setText(label);
        v.setAllCaps(false);
        v.setTextSize(18);
        v.setOnClickListener(click);
        parent.addView(v, new LinearLayout.LayoutParams(-1, dp(60)));
        return v;
    }

    private void buildScreen() {
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(dp(20), dp(24), dp(20), dp(24));
        status = text(page, 17, Color.WHITE);
        status.setMinLines(2);
        power = text(page, 72, Color.WHITE);
        power.setTypeface(Typeface.DEFAULT_BOLD);
        power.setGravity(Gravity.CENTER);
        details = text(page, 18, 0xFFB8C4CE);
        details.setGravity(Gravity.CENTER);
        details.setPadding(0, 0, 0, dp(16));
        connect = button(page, "Connect", v -> {
            if (link.state == TrainerLink.IDLE) begin(); else link.stop();
        });
        erg = button(page, "Set " + TEST_WATTS + " W", v -> {
            detailUntil = SystemClock.elapsedRealtime() + 30000;
            link.send(Fec.targetPower(TEST_WATTS), "Set " + TEST_WATTS + " W");
            askResult();
        });
        release = button(page, "Release resistance", v -> {
            detailUntil = SystemClock.elapsedRealtime() + 15000;
            link.send(Fec.basicResistance(0), "Release resistance");
            askResult();
        });
        button(page, "Share log", v -> {
            Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, log.toString());
            startActivity(Intent.createChooser(i, "Share log"));
        });
        logView = text(page, 12, 0xFFB8C4CE);
        logView.setTypeface(Typeface.MONOSPACE);
        logView.setPadding(0, dp(16), 0, 0);
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(0xFF10161C);
        scroll.setFitsSystemWindows(true);
        scroll.addView(page);
        setContentView(scroll);
        showNumbers();
    }

    private void showNumbers() {
        power.setText(watts < 0 ? "– W" : watts + " W");
        String s = (cadence < 0 ? "–" : String.valueOf(cadence)) + " rpm   "
                + (kmh < 0 ? "–" : String.format(Locale.CANADA, "%.1f", kmh)) + " km/h";
        if (limit == 1) s += "\nPedal faster to reach the target";
        if (limit == 2) s += "\nPedal slower to reach the target";
        if (limit == 3) s += "\nTrainer limit reached";
        details.setText(s);
    }

    private void askResult() {
        main.postDelayed(() -> {
            if (link.state == TrainerLink.READY) link.send(Fec.requestPage(0x47), null);
        }, 700);
    }

    // ---- permission ----

    private void begin() {
        for (String p : PERMISSIONS) {
            if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) { requestPermissions(PERMISSIONS, 1); return; }
        }
        messages = badChecksums = 0;
        link.start();
    }

    @Override public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        for (int r : results) {
            if (r != PackageManager.PERMISSION_GRANTED) {
                onState(TrainerLink.IDLE, "Allow Nearby devices for this app in Android Settings, then tap Connect.");
                return;
            }
        }
        if (results.length > 0) begin();
    }

    // ---- from the trainer ----

    @Override public void log(String line) {
        log.append(clock.format(new Date())).append(' ').append(line).append('\n');
        logView.setText(log.length() > 6000 ? log.substring(log.length() - 6000) : log.toString());
    }

    @Override public void onState(int state, String text) {
        status.setText(text);
        connect.setText(state == TrainerLink.IDLE ? "Connect" : state == TrainerLink.BUSY ? "Stop" : "Disconnect");
        erg.setEnabled(state == TrainerLink.READY);
        release.setEnabled(state == TrainerLink.READY);
        if (state != TrainerLink.READY) {
            watts = cadence = cyclingPower = limit = -1;
            kmh = -1;
            showNumbers();
        }
    }

    @Override public void onReading(Fec.Reading r) {
        messages++;
        if (!r.checksumOk) badChecksums++;
        if (messages == 1) log("First trainer message, page " + r.page + ", checksum " + (r.checksumOk ? "OK" : "different"));
        if (r.page == 0x19) {
            watts = r.watts;
            cadence = r.cadence;
            limit = r.limit;
        } else if (r.page == 0x10) {
            kmh = r.kmh;
        } else if (r.page == 0x47) {
            log("Trainer says command 0x" + Integer.toHexString(r.lastCommand) + ": " + Fec.commandStatus(r.commandStatus));
        }
        showNumbers();
        sample();
    }

    @Override public void onCyclingPower(int w) { cyclingPower = w; }

    /** Logs the numbers every 10 s, and every second just after a button press, to see how fast the trainer reacts. */
    private void sample() {
        long now = SystemClock.elapsedRealtime();
        if (now - lastSample < (now < detailUntil ? 1000 : 10000)) return;
        lastSample = now;
        log("Power " + watts + " W (cycling power service " + cyclingPower + "), cadence " + cadence
                + ", limit " + limit + ", bad checksums " + badChecksums + "/" + messages);
    }

    // The trainer accepts one app at a time, so let go of it when this app is closed.
    @Override protected void onDestroy() {
        link.stop();
        super.onDestroy();
    }
}
