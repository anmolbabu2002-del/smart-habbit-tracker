package com.anmoljha.ultradian;

import android.content.Context;
import android.content.SharedPreferences;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * A short on-device record of what Habit Lock saw (app open/close events for locked apps and the
 * home screen, and when the lock screen went up or down). Kept on the phone only, last 80 lines,
 * shown in Settings (tap "Habit Lock" 5 times) so a bypass can be diagnosed from a screenshot.
 */
final class Diag {
    private Diag() {}
    private static final int MAX = 80;
    private static String last = "";

    static synchronized void log(Context c, String line) {
        if (line.equals(last)) return;
        last = line;
        SharedPreferences p = c.getSharedPreferences("ultradian_diag", Context.MODE_PRIVATE);
        String t = new SimpleDateFormat("HH:mm:ss.SSS", Locale.US).format(new Date());
        String all = p.getString("log", "");
        String[] lines = (t + "  " + line + "\n" + all).split("\n");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < Math.min(MAX, lines.length); i++) sb.append(lines[i]).append('\n');
        p.edit().putString("log", sb.toString()).apply();
    }

    static String read(Context c) {
        return c.getSharedPreferences("ultradian_diag", Context.MODE_PRIVATE).getString("log", "");
    }

    static String shortName(String pkg) {
        if (pkg == null) return "?";
        int i = pkg.lastIndexOf('.');
        return i >= 0 && i < pkg.length() - 1 ? pkg.substring(i + 1) : pkg;
    }
}
