package com.anmoljha.ultradian;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import java.util.Calendar;
import java.util.List;

/**
 * Up to three reminders between 10 AM and 4 PM (10:30, 1:00, 3:30), only while today's habits
 * aren't done. Checked when Habit Lock's alarm fires (it wakes at each reminder time), so a
 * reminder is never sent once everything is done, on a rest day, or late (more than 30 minutes
 * after its time, e.g. the phone was off).
 */
final class HabitReminders {
    private HabitReminders() {}

    /** Three times before the lock starts: by default 10:30, 1:00 and 3:30 (lock at 4 PM); the last
     *  is always 30 minutes before the lock. */
    static int[] slots(Context c) {
        int from = HabitLock.prefs(c).getInt("lockFrom", 16 * 60);
        if (from >= 16 * 60) return new int[] {10 * 60 + 30, 13 * 60, from - 30};
        int first = Math.max(8 * 60, from - 5 * 60 - 30);
        return new int[] {first, (first + from - 30) / 2, from - 30};
    }
    private static final String CHANNEL = "habit_reminders";
    private static final int ID = 7330;

    static boolean on(Context c) {
        SharedPreferences p = HabitLock.prefs(c);
        return p.getBoolean("reminders", true) && p.getInt("habitCount", 0) > 0;
    }

    /** The next reminder time today (epoch ms), or 0 if none is left today */
    static long nextAt(Context c, long now) {
        if (!on(c) || done(c)) return 0;
        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(now);
        int m = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE);
        for (int s : slots(c)) {
            if (s > m) {
                cal.set(Calendar.HOUR_OF_DAY, s / 60);
                cal.set(Calendar.MINUTE, s % 60);
                cal.set(Calendar.SECOND, 5);
                cal.set(Calendar.MILLISECOND, 0);
                return cal.getTimeInMillis();
            }
        }
        return 0;
    }

    private static boolean done(Context c) {
        return HabitLock.today().equals(HabitLock.prefs(c).getString("doneDay", ""));
    }

    static void check(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (done(c) || !HabitLock.prefs(c).getBoolean("reminders", true)) { nm.cancel(ID); return; }
        if (!on(c)) return;
        int m = HabitLock.minutesNow();
        SharedPreferences p = HabitLock.prefs(c);
        String today = HabitLock.today();
        int[] sl = slots(c);
        for (int i = 0; i < sl.length; i++) {
            int s = sl[i];
            String key = today + "#" + i;
            if (m >= s && m < s + 30 && !key.equals(p.getString("reminderSent" + i, ""))) {
                p.edit().putString("reminderSent" + i, key).apply();
                if (!AppIcon.appVisible) notify(c, nm, i); // already in the app: no need
                return;
            }
        }
    }

    private static void notify(Context c, NotificationManager nm, int slot) {
        SharedPreferences p = HabitLock.prefs(c);
        // today's list is only known once the app has synced today; otherwise keep it general
        boolean fresh = HabitLock.today().equals(p.getString("day", ""));
        List<String> left = HabitLock.pending(c);
        String names = fresh && !left.isEmpty() ? join(left) : "";
        int n = fresh ? left.size() : 0;
        boolean lock = p.getBoolean("enabled", false);
        String title, text;
        if (slot == 0) {
            title = n > 0 ? n + (n == 1 ? " habit" : " habits") + " today" : "Your habits are waiting";
            text = n > 0 ? names + ". Get one done this morning." : "Get one done this morning.";
        } else if (slot == 1) {
            title = "Halfway through the day";
            text = n > 0 ? names + (n == 1 ? " is" : " are") + " still waiting." : "Your habits are still waiting.";
        } else {
            title = lock ? "Apps lock at " + clock(p.getInt("lockFrom", 16 * 60)) : "Still time today";
            text = n > 0 ? names + " left. Do " + (n == 1 ? "it" : "one") + " now." : "Your habits are still waiting.";
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Habit reminders", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("Up to three reminders before apps lock, while habits are left");
            nm.createNotificationChannel(ch);
        }
        Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        Notification.Builder b = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O ? new Notification.Builder(c, CHANNEL) : new Notification.Builder(c);
        b.setContentTitle(title).setContentText(text).setAutoCancel(true);
        int icon = c.getResources().getIdentifier("ic_stat_habit", "drawable", c.getPackageName());
        b.setSmallIcon(icon != 0 ? icon : android.R.drawable.ic_popup_reminder);
        if (open != null) b.setContentIntent(PendingIntent.getActivity(c, 7331, open, flags));
        try { nm.notify(ID, b.build()); } catch (Exception ignored) { /* notifications turned off */ }
    }

    private static String clock(int min) {
        int h = (min / 60) % 24, m = min % 60, h12 = h % 12 == 0 ? 12 : h % 12;
        return h12 + (m > 0 ? ":" + (m < 10 ? "0" : "") + m : "") + (h < 12 ? " AM" : " PM");
    }

    private static String join(List<String> l) {
        if (l.size() == 1) return l.get(0);
        if (l.size() == 2) return l.get(0) + " and " + l.get(1);
        return l.get(0) + ", " + l.get(1) + " and " + (l.size() - 2) + " more";
    }
}
