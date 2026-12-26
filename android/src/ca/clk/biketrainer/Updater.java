package ca.clk.biketrainer;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;

/**
 * Looks for a newer app where this one is published, downloads it and hands it to Android, which asks before it installs.
 * It installs over the old app, so rides and settings stay. build.sh writes version.json next to the app.
 */
final class Updater {
    private Updater() {}

    enum Step { IDLE, CHECKING, NEWEST, READY, LOADING, ASKING, FAILED }

    static volatile Step step = Step.IDLE;
    static volatile int percent;
    static volatile String name = "", problem = "";
    /** Android's own question, waiting to be shown. */
    static volatile Intent question;
    private static volatile long code, size, looked;
    private static volatile String sha = "";

    static String megabytes() { return Math.round(size / 1e6) + " MB"; }

    /** A quiet look, at most once an hour; when asked for, always, and then a problem is shown too. */
    static void check(Context any, boolean asked) {
        long now = System.currentTimeMillis();
        if (step == Step.CHECKING || step == Step.LOADING || step == Step.ASKING) return;
        if (!asked && (step == Step.READY || now - looked < 3600_000L)) return;
        looked = now;
        step = Step.CHECKING;
        final Context c = any.getApplicationContext();
        new Thread(() -> {
            try {
                HttpURLConnection h = open(c, "version.json?t=" + now / 60000);
                ByteArrayOutputStream b = new ByteArrayOutputStream();
                try (InputStream in = h.getInputStream()) {
                    byte[] buf = new byte[4096];
                    for (int n; (n = in.read(buf)) > 0 && b.size() < 100_000; ) b.write(buf, 0, n);
                } finally { h.disconnect(); }
                JSONObject j = new JSONObject(b.toString("UTF-8"));
                code = j.getLong("code");
                name = j.getString("name");
                size = j.getLong("size");
                sha = j.getString("sha256");
                step = code > installed(c) ? Step.READY : Step.NEWEST;
            } catch (Exception e) {
                DiagLog.add("update check: " + e);
                looked = 0;
                if (asked) fail("Could not look for a new version. Check that the phone is online."); else step = Step.IDLE;
            }
        }, "update-check").start();
    }

    /** Downloads the new version straight into Android's installer. Needs the "install unknown apps" permission. */
    static void install(Context any) {
        if (step == Step.LOADING || step == Step.ASKING) return;
        percent = 0;
        question = null;
        step = Step.LOADING;
        final Context c = any.getApplicationContext();
        new Thread(() -> {
            PackageInstaller pi = c.getPackageManager().getPackageInstaller();
            int id = -1;
            try {
                for (PackageInstaller.SessionInfo old : pi.getMySessions()) try { pi.abandonSession(old.getSessionId()); } catch (Exception e) { /* already gone */ }
                PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                p.setAppPackageName(c.getPackageName());
                p.setSize(size);
                id = pi.createSession(p);
                try (PackageInstaller.Session s = pi.openSession(id)) {
                    MessageDigest d = MessageDigest.getInstance("SHA-256");
                    HttpURLConnection h = open(c, "BikeTrainer.apk?v=" + code);
                    long at = 0;
                    try (InputStream in = h.getInputStream(); OutputStream out = s.openWrite("app", 0, size)) {
                        byte[] buf = new byte[65536];
                        for (int n; (n = in.read(buf)) > 0; ) {
                            out.write(buf, 0, n);
                            d.update(buf, 0, n);
                            at += n;
                            percent = (int) Math.min(100, at * 100 / size);
                        }
                        s.fsync(out);
                    } finally { h.disconnect(); }
                    StringBuilder hex = new StringBuilder();
                    for (byte b : d.digest()) hex.append(String.format(Locale.US, "%02x", b));
                    if (at != size || !hex.toString().equals(sha)) throw new Mixed();
                    step = Step.ASKING;
                    s.commit(PendingIntent.getBroadcast(c, id, new Intent(c, UpdateReceiver.class).setAction(UpdateReceiver.RESULT),
                            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE).getIntentSender());
                }
            } catch (Exception e) {
                DiagLog.add("update: " + e);
                if (id >= 0) try { pi.abandonSession(id); } catch (Exception x) { /* already gone */ }
                fail(e instanceof Mixed ? "The download was incomplete, or the new version is still being published. Try again in five minutes."
                        : "The download stopped. Your app has not changed. Check that the phone is online and has free space.");
            }
        }, "update").start();
    }

    /** What Android says about the installation. */
    static void result(Intent i) {
        int s = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (s == PackageInstaller.STATUS_PENDING_USER_ACTION) { question = i.getParcelableExtra(Intent.EXTRA_INTENT, Intent.class); return; }
        question = null;
        if (s == PackageInstaller.STATUS_SUCCESS) { step = Step.NEWEST; return; }
        if (s == PackageInstaller.STATUS_FAILURE_ABORTED) { step = Step.READY; return; } // Cancel was tapped
        DiagLog.add("update result " + s + ": " + i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
        fail(s == PackageInstaller.STATUS_FAILURE_STORAGE ? "There is not enough free space on the phone."
                : "Android did not install the new version. Your app has not changed. \"Share log\" in Settings shows why.");
    }

    private static void fail(String why) { problem = why; step = Step.FAILED; }

    private static long installed(Context c) throws PackageManager.NameNotFoundException {
        return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).getLongVersionCode();
    }

    private static HttpURLConnection open(Context c, String file) throws IOException {
        HttpURLConnection h = (HttpURLConnection) new URL(c.getString(R.string.update_from) + file).openConnection();
        h.setConnectTimeout(10000);
        h.setReadTimeout(20000);
        h.setUseCaches(false);
        if (h.getResponseCode() != 200) { int n = h.getResponseCode(); h.disconnect(); throw new IOException("answer " + n + " for " + file); }
        return h;
    }

    private static final class Mixed extends IOException { }
}
