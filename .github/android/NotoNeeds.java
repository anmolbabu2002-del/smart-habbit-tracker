package com.anmoljha.ultradian;

import android.app.ActivityManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import java.util.ArrayList;
import java.util.List;

/**
 * The phone settings Noto can't do its job without. While one is off the app is paused: it opens on the screen that
 * turns them back on (app/src/components/Paused.tsx), the icon shows a switch that's off, and two more reminders a
 * day say so. One answer for all of them, asked fresh each time.
 *
 * They count from the first habit on (before that there's nothing to look after). A switch turned off in Noto's own
 * settings is a choice, so what only that needed isn't asked for. And a setting this phone doesn't have never counts,
 * so nobody is ever kept out by something they can't change.
 */
final class NotoNeeds {
    private NotoNeeds() {}
    static final String USAGE = "usage", OVERLAY = "overlay", POPUPS = "popups";

    /** The ones that are off, in the order to turn them on */
    static List<String> off(Context c) {
        List<String> out = new ArrayList<>();
        SharedPreferences p = HabitLock.prefs(c);
        if (p.getString("widget", "[]").trim().length() <= 2) return out; // no habits yet
        if (p.getBoolean("enabled", false)) {
            if (!HabitLock.hasUsageAccess(c) && has(p, USAGE)) out.add(USAGE);
            if (!HabitLock.canDrawOverlays(c) && has(p, OVERLAY) && !tooSmall(c)) out.add(OVERLAY);
        }
        if (p.getBoolean("reminders", true) && !HabitReminders.popsUp(c) && has(p, POPUPS)) out.add(POPUPS);
        return out;
    }

    private static boolean has(SharedPreferences p, String id) { return !p.getBoolean("noPage_" + id, false); }

    /** Phones with very little memory don't let any app draw over others (Android 10 and later) */
    private static boolean tooSmall(Context c) {
        ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && am != null && am.isLowRamDevice();
    }

    /** What the phone calls it */
    static String name(String id) {
        return USAGE.equals(id) ? "Usage access" : OVERLAY.equals(id) ? "Display over other apps" : "Pop-up reminders";
    }

    /** Opens the page where it's turned on; false when this phone has none (then it's never asked for again) */
    static boolean open(Context c, String id) {
        Uri me = Uri.parse("package:" + c.getPackageName());
        boolean ok;
        if (USAGE.equals(id)) ok = go(c, new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, me)) || go(c, new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS));
        else if (OVERLAY.equals(id)) ok = go(c, new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, me)) || go(c, new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION));
        else if (POPUPS.equals(id)) ok = HabitReminders.openPopups(c) || info(c);
        else return info(c);
        if (!ok) HabitLock.prefs(c).edit().putBoolean("noPage_" + id, true).apply();
        return ok;
    }

    /** Noto's own page in the phone's settings (Android 15 keeps some switches grey there for apps from outside the store) */
    private static boolean info(Context c) { return go(c, new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + c.getPackageName()))); }

    static boolean go(Context c, Intent i) {
        try { c.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return true; } catch (Exception e) { return false; }
    }
}
