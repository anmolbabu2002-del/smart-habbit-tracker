package com.anmoljha.ultradian;

import android.app.Notification;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import org.json.JSONObject;

/**
 * Holds the countdown to the lock: something going on right now, for half an hour at most. The phone then doesn't
 * put it to sleep, and its ring or bar empties minute by minute. It goes by itself when the lock comes.
 * If it can't start, the same notification comes the ordinary way (HabitReminders.post).
 */
public class NotoHold extends Service {
    private static NotoHold held;
    private final Handler handler = new Handler(Looper.getMainLooper());

    /** What it holds is written down, so it's back if the phone stops Noto */
    static void keep(Context c, int id, NotoCard.Face f, long end) {
        try {
            HabitLock.prefs(c).edit().putString("hold", new JSONObject().put("id", id).put("design", f.design).put("scene", f.scene).put("head", f.head).put("sub", f.sub).put("luck", f.luck).put("end", end).toString()).apply();
        } catch (Exception ignored) { /* can't be */ }
    }

    static boolean start(Context c, int id, String channel) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || kept(c).optInt("id") != id) return false;
        try {
            c.startForegroundService(new Intent(c, NotoHold.class).putExtra("channel", channel));
            return true;
        } catch (Exception e) { // (Android refused a start from the background)
            Diag.log(c, "not held: " + e.getClass().getSimpleName());
            return false;
        }
    }

    static void stop(Context c, int id) {
        SharedPreferences p = HabitLock.prefs(c);
        if (!p.contains("hold") || kept(c).optInt("id") != id) return;
        p.edit().remove("hold").apply();
        if (held != null) held.leave();
    }

    private static JSONObject kept(Context c) {
        try { return new JSONObject(HabitLock.prefs(c).getString("hold", "{}")); } catch (Exception e) { return new JSONObject(); }
    }

    /** Something changed (a habit was ticked): bring what it shows up to date */
    static void look() {
        NotoHold h = held;
        if (h != null) h.handler.post(() -> { if (held == h) h.again(); });
    }

    private String channel = HabitReminders.SHOWN;

    private Notification draw(JSONObject o, boolean again) {
        Notification.Builder b = HabitReminders.builder(this, channel).setOngoing(true).setOnlyAlertOnce(true).setAutoCancel(false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        NotoCard.Face f = new NotoCard.Face(o.optString("design", "lockring"), o.optString("scene", "ring"), o.optString("head", "until your apps lock"));
        f.sub = o.optString("sub");
        f.luck = o.optInt("luck");
        f.countdown = Math.max(1000, o.optLong("end") - System.currentTimeMillis());
        f.again = again;
        try { NotoCard.draw(this, b, f); } catch (Exception | OutOfMemoryError e) { f.design = "plainly"; NotoCard.draw(this, b, f); }
        return b.build();
    }

    /** The same one, with the time and the habits that are left now. Not while nobody can see it */
    private void again() {
        JSONObject o = kept(this);
        if (!o.has("id") || o.optLong("end") - System.currentTimeMillis() < 2000) return;
        android.os.PowerManager power = (android.os.PowerManager) getSystemService(POWER_SERVICE);
        android.app.NotificationManager nm = (android.app.NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (power == null || nm == null || !power.isInteractive()) return;
        try { nm.notify(o.optInt("id", 7332), draw(o, true)); } catch (Exception e) { Diag.log(this, "not brought up to date: " + e.getClass().getSimpleName()); }
    }
    private final Runnable everyMinute = new Runnable() {
        @Override public void run() { again(); handler.postDelayed(this, 60_000); }
    };

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        held = this;
        JSONObject o = kept(this);
        long left = o.optLong("end") - System.currentTimeMillis();
        if (intent != null && intent.getStringExtra("channel") != null) channel = intent.getStringExtra("channel");
        int id = o.optInt("id", 7332);
        try {
            Notification n = draw(o, false);
            if (Build.VERSION.SDK_INT >= 34) startForeground(id, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            else startForeground(id, n);
        } catch (Exception e) {
            Diag.log(this, "not held: " + e.getClass().getSimpleName());
            stopSelf();
            return START_NOT_STICKY;
        }
        handler.removeCallbacksAndMessages(null);
        if (!o.has("id") || left <= 0) { leave(); return START_NOT_STICKY; }
        handler.postDelayed(() -> stop(this, id), left);
        handler.postDelayed(everyMinute, 60_000);
        return START_STICKY;
    }

    private void leave() {
        handler.removeCallbacksAndMessages(null);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true);
        stopSelf();
    }

    @Override public void onDestroy() { handler.removeCallbacksAndMessages(null); if (held == this) held = null; super.onDestroy(); }
    @Override public IBinder onBind(Intent intent) { return null; }
}
