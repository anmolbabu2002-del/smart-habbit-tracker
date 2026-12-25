package com.anmoljha.ultradian;

import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;

/**
 * Noto's face on the home screen (which one when: NotoMood). Each face is a launcher entry
 * (an activity-alias in the manifest) of the same MainActivity; exactly one is on at a time. Never changed while
 * the app is open: some launchers close it then. The three oldest names must stay: phones have them switched on.
 */
final class AppIcon {
    private AppIcon() {}

    /** True while MainActivity is on screen (set by MainActivity). */
    static volatile boolean appVisible = false;
    private static final long REST = 90 * 60_000L; // an ordinary face stays at least this long

    static String alias(String face) { return "Icon" + Character.toUpperCase(face.charAt(0)) + face.substring(1); }

    static String faceNow(Context c) {
        String face = NotoWidget.day(c, new NotoMood()).face();
        SharedPreferences p = HabitLock.prefs(c);
        String was = p.getString("iconFace", "");
        if (face.equals(was)) return face;
        long since = System.currentTimeMillis() - p.getLong("iconAt", 0);
        if (NotoMood.calm(was, face) && since >= 0 && since < REST) return was;
        p.edit().putString("iconFace", face).putLong("iconAt", System.currentTimeMillis()).apply();
        return face;
    }

    /** Point the launcher at the face for right now, unless the app is open. */
    static void sync(Context c) {
        if (appVisible) return;
        try {
            String face = faceNow(c);
            PackageManager pm = c.getPackageManager();
            String pkg = c.getPackageName();
            ComponentName target = new ComponentName(pkg, pkg + "." + alias(face));
            // enable the new one first so the app never disappears from the launcher
            if (!isEnabled(pm, target, "normal".equals(face))) pm.setComponentEnabledSetting(target, PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
            if (!isEnabled(pm, target, "normal".equals(face))) return; // it didn't take: keep the old one
            for (String f : NotoMood.ALL) {
                if (f.equals(face)) continue;
                ComponentName other = new ComponentName(pkg, pkg + "." + alias(f));
                if (isEnabled(pm, other, "normal".equals(f))) pm.setComponentEnabledSetting(other, PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
            }
        } catch (Exception ignored) {
            // a launcher or OEM that refuses: keep whatever icon is showing
        }
    }

    private static boolean isEnabled(PackageManager pm, ComponentName cn, boolean enabledInManifest) {
        int s = pm.getComponentEnabledSetting(cn);
        if (s == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT) return enabledInManifest;
        return s == PackageManager.COMPONENT_ENABLED_STATE_ENABLED;
    }
}
