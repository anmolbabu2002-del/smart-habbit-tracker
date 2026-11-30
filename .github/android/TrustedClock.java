package com.anmoljha.ultradian;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;
import java.util.Calendar;
import java.util.TimeZone;

/**
 * The time Habit Lock goes by, which changing the phone's clock or time zone can't move.
 * Real time is counted from the phone's own timer (elapsedRealtime, which Settings can't change):
 * if the wall clock suddenly disagrees by more than 2 minutes (set by hand), the lock keeps the
 * counted time. Small corrections (network time, drift) are taken as they come. A new time zone
 * is only used once it has stayed for 12 hours, so switching zones can't move the lock hours
 * (someone really travelling is on home time for the rest of that day). A restart starts afresh.
 */
final class TrustedClock {
    private TrustedClock() {}

    private static Context app;
    private static long lastSave = 0;
    private static final long TOLERANCE = 2 * 60 * 1000L;
    private static final long ZONE_SETTLE = 12 * 60 * 60 * 1000L;

    static void init(Context c) {
        if (app == null && c != null) app = c.getApplicationContext();
    }

    private static SharedPreferences prefs() {
        return app.getSharedPreferences("ultradian_clock", Context.MODE_PRIVATE);
    }

    private static int boots() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N || app == null) return -1;
        try { return Settings.Global.getInt(app.getContentResolver(), Settings.Global.BOOT_COUNT, -1); } catch (Exception e) { return -1; }
    }

    /** Epoch milliseconds the lock can trust */
    static synchronized long now() {
        long wall = System.currentTimeMillis();
        if (app == null) return wall;
        long el = SystemClock.elapsedRealtime();
        SharedPreferences p = prefs();
        long baseWall = p.getLong("wall", 0), baseEl = p.getLong("el", -1);
        int boot = boots();
        if (baseEl < 0 || el < baseEl || boot != p.getInt("boot", -2)) { // first use, or the phone restarted
            save(p, wall, el, boot);
            return wall;
        }
        long trusted = baseWall + (el - baseEl);
        if (Math.abs(wall - trusted) <= TOLERANCE) {
            if (el - lastSave > 60_000) save(p, wall, el, boot); // follow small corrections
            return wall;
        }
        return trusted; // the clock was changed by hand: keep counting real time
    }

    private static void save(SharedPreferences p, long wall, long el, int boot) {
        p.edit().putLong("wall", wall).putLong("el", el).putInt("boot", boot).apply();
        lastSave = el;
    }

    /** The time zone the lock goes by (a new one counts once it has stayed 12 hours) */
    static synchronized TimeZone zone() {
        TimeZone cur = TimeZone.getDefault();
        if (app == null) return cur;
        SharedPreferences p = prefs();
        String kept = p.getString("tz", null);
        if (kept == null) { p.edit().putString("tz", cur.getID()).apply(); return cur; }
        if (kept.equals(cur.getID())) { if (p.contains("tzNew")) p.edit().remove("tzNew").remove("tzSince").apply(); return cur; }
        long t = now();
        if (!cur.getID().equals(p.getString("tzNew", ""))) { p.edit().putString("tzNew", cur.getID()).putLong("tzSince", t).apply(); return TimeZone.getTimeZone(kept); }
        if (t - p.getLong("tzSince", t) >= ZONE_SETTLE) { p.edit().putString("tz", cur.getID()).remove("tzNew").remove("tzSince").apply(); return cur; }
        return TimeZone.getTimeZone(kept);
    }

    /** Now, as a calendar in the trusted zone */
    static Calendar calendar() {
        Calendar c = Calendar.getInstance(zone());
        c.setTimeInMillis(now());
        return c;
    }
}
