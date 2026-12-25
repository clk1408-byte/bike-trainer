package ca.clk.biketrainer;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Hears from Android how an update goes. The app is closed while it is replaced, so afterwards a notification opens it again. */
public final class UpdateReceiver extends BroadcastReceiver {
    static final String RESULT = "ca.clk.biketrainer.UPDATE_RESULT";
    static final int NOTE = 2;

    @Override public void onReceive(Context c, Intent i) {
        if (RESULT.equals(i.getAction())) { Updater.result(i); return; }
        if (!Intent.ACTION_MY_PACKAGE_REPLACED.equals(i.getAction())) return;
        String v = "";
        try { v = " to version " + c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName; } catch (Exception e) { /* without the number */ }
        NotificationManager m = c.getSystemService(NotificationManager.class);
        m.createNotificationChannel(new NotificationChannel("update", "Updates", NotificationManager.IMPORTANCE_DEFAULT));
        m.notify(NOTE, new Notification.Builder(c, "update").setSmallIcon(R.drawable.ic_notify).setAutoCancel(true)
                .setContentTitle("GPX Ride World is updated" + v).setContentText("Tap to open it. Your rides and settings are still here.")
                .setContentIntent(PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE)).build());
    }
}
