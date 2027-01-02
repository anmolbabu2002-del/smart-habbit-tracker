package com.anmoljha.ultradian;

import android.app.AlarmManager;
import android.app.AppOpsManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Process;
import android.provider.Settings;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.json.JSONArray;

/**
 * Habit Lock: from 4 PM until today's habits are done, chosen social-media apps are covered
 * by a lock screen. This class holds the shared state (written by the web app through
 * HabitLockPlugin) and decides when the lock is on; HabitLockService does the blocking.
 */
final class HabitLock {
    static final String PREFS = "ultradian_habit_lock";
    private static final int ALARM_REQUEST = 7301;

    private HabitLock() {}

    static SharedPreferences prefs(Context c) {
        TrustedClock.init(c); // every path starts here, so the trusted clock is ready
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** Today and the time of day go by the trusted clock: changing the phone's clock or zone doesn't move them */
    static String today() {
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        f.setTimeZone(TrustedClock.zone());
        return f.format(new Date(TrustedClock.now()));
    }

    // ── the streak and its Cryos, while the app is closed ──
    // The same rule as the app (lib/streak.ts settleDays), one finished day at a time: done, nothing due, a Cryo
    // spent on the lock screen, missed and saved by a Cryo that was left, or missed and the streak is over.

    /** How things stand this morning. marks: each day since the app last looked, d done, c a Cryo, x missed, - nothing due */
    static final class Days {
        int lost; String lostDay = ""; // the streak that ended since the app was last open, and on which day
        int cryos = 2, streak;
        final java.util.Map<String, Character> marks = new java.util.HashMap<>();
    }

    /** Days a Cryo was spent on the lock screen that the app hasn't taken yet */
    static List<String> cryoPending(Context c) {
        String s = prefs(c).getString("cryoPending", "");
        return s.isEmpty() ? new ArrayList<>() : s.startsWith("[") ? list(s) : new ArrayList<>(java.util.Collections.singletonList(s)); // (one day, in older versions)
    }

    static Days days(Context c) {
        SharedPreferences p = prefs(c);
        Days o = new Days();
        String t = today(), day = p.getString("day", ""), doneDay = p.getString("doneDay", "");
        List<String> spent = cryoPending(c);
        o.streak = p.getInt("streak", 0);
        o.cryos = p.getInt("cryos", 0);
        if (day.isEmpty() || day.compareTo(t) > 0) return o;
        String week = p.getString("cryoWeek", "");
        if (week.isEmpty()) week = NotoWidget.mondayOf(day);
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        int gap;
        try { gap = (int) Math.round((f.parse(t).getTime() - f.parse(day).getTime()) / 86400000.0); } catch (Exception e) { return o; }
        if (gap > 40) { o.streak = 0; o.cryos = 2; gap = 7; } // away so long that only this week can matter
        for (int k = gap; k >= 0; k--) {
            Calendar cal = Calendar.getInstance();
            try { cal.setTime(new SimpleDateFormat("yyyy-MM-dd HH", Locale.US).parse(t + " 12")); } catch (Exception e) { return o; }
            cal.add(Calendar.DAY_OF_YEAR, -k);
            String d = f.format(cal.getTime()), w = NotoWidget.mondayOf(d);
            if (w.compareTo(week) > 0) { week = w; o.cryos = 2; } // Monday: two new ones
            if (spent.contains(d)) { o.cryos = Math.max(0, o.cryos - 1); o.marks.put(d, 'c'); continue; }
            if (d.equals(p.getString("cryoDayApp", ""))) { o.marks.put(d, 'c'); continue; } // the app has counted this one
            if (d.equals(doneDay)) { o.marks.put(d, 'd'); if (d.equals(day)) o.streak = p.getInt("streakIfDone", o.streak); continue; }
            if (k == 0) break; // today isn't over
            boolean due = false;
            for (NotoWidget.Habit h : NotoWidget.habits(c, -k)) if (h.req && !(h.added && o.streak > 0)) due = true; // a habit made that day can't cost a streak
            if (!due) { o.marks.put(d, '-'); continue; }
            if (o.streak > 0 && o.cryos > 0) { o.cryos--; o.marks.put(d, 'c'); }
            else { if (o.streak > 0) { o.lost = o.streak; o.lostDay = d; } o.streak = 0; o.marks.put(d, 'x'); }
        }
        return o;
    }

    /** Nothing can save it any more (no day off, no Cryo): undone today, the streak ends at midnight */
    static boolean streakEndsTonight(Context c) {
        if (cryoToday(c) || today().equals(prefs(c).getString("doneDay", "")) || pending(c).isEmpty()) return false;
        Days o = days(c);
        return o.streak > 0 && o.cryos == 0;
    }

    /** The streak in days; 0 once it has ended */
    static int streak(Context c) {
        return days(c).streak;
    }

    static int minutesNow() {
        Calendar cal = TrustedClock.calendar();
        return cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE);
    }

    /** Locked = a focus session is running, or the habit lock applies right now. */
    static boolean isLockActive(Context c) {
        return focusActive(c) || habitLockActive(c);
    }

    /** End of the running focus session that locks apps (epoch ms), 0 if none. */
    static long focusUntil(Context c) {
        return prefs(c).getLong("focusUntil", 0L);
    }

    static boolean focusActive(Context c) {
        return focusUntil(c) > TrustedClock.now();
    }

    static String focusLabel(Context c) {
        return prefs(c).getString("focusLabel", "");
    }

    /** Strict focus: every app is covered except Ultradian and calling/emergency apps. */
    static boolean focusStrict(Context c) {
        return prefs(c).getBoolean("focusStrict", false);
    }

    static final Set<String> ALWAYS_ALLOWED = new HashSet<>(java.util.Arrays.asList(
        "com.android.dialer", "com.google.android.dialer", "com.samsung.android.dialer", "com.android.phone",
        "com.android.server.telecom", "com.android.incallui", "com.samsung.android.incallui", "com.android.emergency",
        "com.google.android.apps.safetyhub", "com.android.systemui", "com.android.contacts", "com.google.android.contacts",
        "com.samsung.android.app.contacts", "com.android.packageinstaller", "com.google.android.packageinstaller",
        "com.android.permissioncontroller", "com.google.android.permissioncontroller"));

    /** Should this app (now in front) be covered by the lock screen? */
    static boolean shouldBlock(Context c, String pkg) {
        if (pkg == null || pkg.equals(c.getPackageName())) return false;
        if (focusActive(c) && focusStrict(c)) return !ALWAYS_ALLOWED.contains(pkg);
        return blocked(c).contains(pkg);
    }

    /** Cryos left this week: 2 every week, new ones on Monday (see days() above) */
    static int cryosLeft(Context c) {
        return days(c).cryos;
    }

    /** This week's Monday */
    static String weekStart() {
        Calendar cal = TrustedClock.calendar();
        cal.add(Calendar.DAY_OF_YEAR, -((cal.get(Calendar.DAY_OF_WEEK) + 5) % 7));
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        f.setTimeZone(TrustedClock.zone());
        return f.format(cal.getTime());
    }

    /** Why this app waits: {headline, reason}, a different one each time the lock comes up. The lines
     *  come from the app (lib/lockWords.ts); one that needs something not known here is passed over. On a hard day
     *  (NotoDay.small) they ask for just two minutes instead. */
    static String[] lockWords(Context c, String app, int turn) {
        SharedPreferences p = prefs(c);
        List<String> open = pending(c);
        String who = "", votes = "";
        int streak = cryoToday(c) ? 0 : streak(c);
        for (NotoWidget.Habit h : NotoWidget.habits(c)) if (!open.isEmpty() && h.name.equals(open.get(0))) { who = h.who; if (h.votes >= 5) votes = String.valueOf(h.votes); }
        String two = two(c);
        try {
            JSONArray a = new JSONArray(p.getString(two.isEmpty() ? "lockWords" : "lockSmall", "[]"));
            int start = TrustedClock.calendar().get(Calendar.DAY_OF_YEAR) * 3 + turn;
            for (int i = 0; i < a.length(); i++) {
                JSONArray w = a.getJSONArray((start + i) % a.length());
                String head = w.getString(0), body = w.getString(1), both = head + body;
                if (both.contains("{who}") && who.isEmpty() || both.contains("{votes}") && votes.isEmpty() || both.contains("{streak}") && streak < 3) continue;
                String[] out = {head, body};
                for (int k = 0; k < 2; k++) out[k] = out[k].replace("{app}", app).replace("{habit}", two).replace("{who}", who).replace("{votes}", votes).replace("{streak}", String.valueOf(streak));
                return out;
            }
        } catch (Exception ignored) { /* the plain one */ }
        return new String[] {"Your habits come first", app + " can wait. Do this now and the rest of the evening is yours."};
    }

    /** The habit Noto asks just two minutes of right now, as its name; "" = not now */
    static String two(Context c) {
        try { return NotoLine.name(NotoWidget.day(c, new NotoDay()).two); } catch (Exception e) { return ""; }
    }

    /** A Cryo opened Habit Lock today: the day is already saved, nothing is at stake */
    static boolean cryoToday(Context c) {
        return today().equals(prefs(c).getString("cryoDay", ""));
    }

    /** "Use a Cryo" on the lock screen, held for 30 seconds: the apps open for the rest of today's lock, today is a
     *  Cryo day (the app counts it next time it opens: lib/streak.ts spendCryoUnlock) */
    static boolean spendCryo(Context c) {
        if (cryosLeft(c) <= 0) return false;
        String d = today();
        List<String> spent = cryoPending(c); // kept until the app takes them, also when it isn't opened for days
        if (!spent.contains(d)) spent.add(d);
        prefs(c).edit().putString("cryoDay", d).putString("cryoPending", new JSONArray(spent).toString()).apply();
        Diag.log(c, "a Cryo opened Habit Lock for today");
        refresh(c);
        return true;
    }

    /** Habit lock = switched on, has habits, past the lock time, and today's habits aren't all done. */
    static boolean habitLockActive(Context c) {
        SharedPreferences p = prefs(c);
        if (!p.getBoolean("enabled", false)) return false;
        if (today().equals(p.getString("cryoDay", ""))) return false; // a Cryo opened it for today
        boolean fresh = today().equals(p.getString("day", ""));
        if (fresh && p.getInt("habitCount", 0) <= 0) return false; // nothing due today
        int m = minutesNow();
        if (m < p.getInt("lockFrom", 16 * 60) || m >= p.getInt("lockUntil", 21 * 60)) return false;
        if (today().equals(p.getString("doneDay", ""))) return false;
        // a new day and the app not opened yet: judged on today's own list, not yesterday's count
        return fresh || !pending(c).isEmpty();
    }

    static Set<String> blocked(Context c) {
        return new HashSet<>(list(prefs(c).getString("blocked", "[]")));
    }

    /** Habits still open today. If the app hasn't been opened today, every habit is open. */
    static List<String> pending(Context c) {
        SharedPreferences p = prefs(c);
        if (today().equals(p.getString("day", ""))) return list(p.getString("pending", "[]"));
        // a new day and the app not opened yet: what's due today by each habit's own schedule
        // (not yesterday's list, which would demand a Mon/Wed/Fri habit on a Tuesday)
        if (p.getString("widget", "").isEmpty()) return list(p.getString("allHabits", "[]")); // saved by an older version
        List<String> out = new java.util.ArrayList<>();
        for (NotoWidget.Habit h : NotoWidget.habits(c)) if (h.req) out.add(h.name);
        return out;
    }

    static List<String> list(String json) {
        List<String> out = new ArrayList<>();
        try {
            JSONArray a = new JSONArray(json);
            for (int i = 0; i < a.length(); i++) out.add(a.getString(i));
        } catch (Exception ignored) {
            // empty
        }
        return out;
    }

    static boolean hasUsageAccess(Context c) {
        try {
            AppOpsManager ops = (AppOpsManager) c.getSystemService(Context.APP_OPS_SERVICE);
            int mode;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                mode = ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.getPackageName());
            } else {
                mode = ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.getPackageName());
            }
            return mode == AppOpsManager.MODE_ALLOWED;
        } catch (Exception e) {
            return false;
        }
    }

    static boolean canDrawOverlays(Context c) {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(c);
    }

    /** One thing going wrong must never take the rest with it: no reminder is worth losing the lock for, or the next alarm */
    private static void step(Context c, String what, Runnable r) {
        try { r.run(); } catch (Exception e) { Diag.log(c, what + " failed: " + e); }
    }

    /** Start or stop the blocking service to match the current state, then plan the next check. */
    static void refresh(Context c) {
        step(c, "the next check", () -> scheduleNext(c)); // first, so there's always a next time
        step(c, "the half-hour check", () -> NotoPulse.plan(c));
        step(c, "silence", () -> FocusDnd.sync(c)); // Do Not Disturb on for a focus session, back to the user's own after
        // since when there are no habits: Noto's icon looks out for someone who hasn't begun
        SharedPreferences sp = prefs(c);
        boolean empty = sp.getString("widget", "[]").trim().length() <= 2;
        if (empty != sp.contains("emptySince")) { if (empty) sp.edit().putLong("emptySince", System.currentTimeMillis()).apply(); else sp.edit().remove("emptySince").apply(); }
        step(c, "small days", () -> NotoWidget.countSmall(c));
        step(c, "reminders", () -> HabitReminders.check(c)); // at least three a day while habits are left
        step(c, "Habit Lock", () -> lock(c));
        step(c, "the icon", () -> AppIcon.sync(c));
        step(c, "the widget", () -> NotoWidget.refreshAll(c));
        step(c, "the next check", () -> scheduleNext(c)); // (again: what was just sent doesn't need waking for)
    }

    private static void lock(Context c) {
        boolean active = isLockActive(c);
        if (active && hasUsageAccess(c) && canDrawOverlays(c)) {
            Intent i = new Intent(c, HabitLockService.class);
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) c.startForegroundService(i);
                else c.startService(i);
            } catch (Exception e) {
                // Android refused a background start: an exact alarm may, so it tries again in seconds
                Diag.log(c, "start refused: " + e.getClass().getSimpleName());
                planBeat(c);
            }
        } else if (active) {
            Diag.log(c, "can't lock: " + (hasUsageAccess(c) ? "'Display over other apps'" : "'Usage access'") + " is off"); // the app asks for it on Today
        } else {
            c.stopService(new Intent(c, HabitLockService.class));
        }
    }

    /**
     * Wake up at the next moment that matters: the lock time, just after midnight (Noto's icon
     * mood changes at both), or every 15 minutes while the lock is on (restarts the service if
     * the phone killed it).
     */
    /**
     * Start the lock again in a moment: used when the app is swiped away or "Clear all" is pressed,
     * which on many phones (Xiaomi above all) stops the lock with the app. An exact alarm may start
     * a foreground service from the background, so the lock is back within a couple of seconds.
     */
    static void reviveSoon(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent i = new Intent(c, HabitLockReceiver.class).setAction("com.anmoljha.ultradian.HABIT_LOCK_REVIVE");
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent pi = PendingIntent.getBroadcast(c, ALARM_REQUEST + 1, i, flags);
        long at = System.currentTimeMillis() + 1500;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            else am.setExact(AlarmManager.RTC_WAKEUP, at, pi);
        } catch (Exception ignored) {
            // the regular alarms still bring it back
        }
    }

    private static PendingIntent beatIntent(Context c) {
        Intent i = new Intent(c, HabitLockReceiver.class).setAction(BEAT);
        return PendingIntent.getBroadcast(c, ALARM_REQUEST + 4, i, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0));
    }

    static final String BEAT = "com.anmoljha.ultradian.HABIT_LOCK_BEAT";

    /** The lock's safety catch: an alarm 25 s away that the running lock keeps pushing further. It only ever
     *  rings when the phone has killed or frozen the lock, and brings it straight back. It never wakes a
     *  sleeping phone: it rings when the phone is next used. */
    static void planBeat(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        long at = android.os.SystemClock.elapsedRealtime() + 25_000;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) am.set(AlarmManager.ELAPSED_REALTIME, at, beatIntent(c));
            else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) am.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME, at, beatIntent(c)); // (the kind phones hold back least)
            else am.setExact(AlarmManager.ELAPSED_REALTIME, at, beatIntent(c));
        } catch (Exception ignored) {
            // the regular alarms still bring it back
        }
    }

    static void cancelBeat(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(beatIntent(c));
    }

    /** A message waits for someone to look at the phone: check again in a minute. Like the safety catch it never wakes a
     *  sleeping phone, so it goes off when the phone is next picked up; then it looks again until it's unlocked */
    static void lookSoon(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        try {
            android.os.PowerManager pm = (android.os.PowerManager) c.getSystemService(Context.POWER_SERVICE);
            android.app.KeyguardManager km = (android.app.KeyguardManager) c.getSystemService(Context.KEYGUARD_SERVICE);
            long at = android.os.SystemClock.elapsedRealtime() + (pm.isInteractive() && km.isKeyguardLocked() ? 10_000 : 60_000);
            PendingIntent pi = PendingIntent.getBroadcast(c, ALARM_REQUEST + 5, new Intent(c, HabitLockReceiver.class).setAction("com.anmoljha.ultradian.HABIT_LOCK_CHECK"), PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0));
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) am.set(AlarmManager.ELAPSED_REALTIME, at, pi);
            else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) am.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME, at, pi);
            else am.setExact(AlarmManager.ELAPSED_REALTIME, at, pi);
        } catch (Exception ignored) { /* the regular check looks too */ }
    }

    /** The safety catch rang */
    static void onBeat(Context c) {
        if (!isLockActive(c)) return;
        if (!HabitLockService.alive()) refresh(c);
        planBeat(c); // and again, until the lock itself is back to push it on
    }

    /** When the trusted clock (which the lock goes by) next reads this many minutes past midnight, in the
     *  phone's own clock time: they differ if the clock or time zone was changed by hand */
    private static long nextAtMinute(int min, long now) {
        Calendar cal = TrustedClock.calendar();
        long t = cal.getTimeInMillis();
        cal.set(Calendar.HOUR_OF_DAY, min / 60);
        cal.set(Calendar.MINUTE, min % 60);
        cal.set(Calendar.SECOND, 5);
        cal.set(Calendar.MILLISECOND, 0);
        if (cal.getTimeInMillis() <= t) cal.add(Calendar.DAY_OF_YEAR, 1);
        return now + cal.getTimeInMillis() - t;
    }

    static void scheduleNext(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent i = new Intent(c, HabitLockReceiver.class).setAction("com.anmoljha.ultradian.HABIT_LOCK_CHECK");
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent pi = PendingIntent.getBroadcast(c, ALARM_REQUEST, i, flags);
        SharedPreferences p = prefs(c);
        boolean focus = focusActive(c);
        // the habits' alarms: a real alarm clock of their own, set up to a week ahead (rings on time in
        // deep sleep, and doesn't depend on the phone letting the midnight check below run)
        long now = System.currentTimeMillis();
        PendingIntent ringPi = PendingIntent.getBroadcast(c, ALARM_REQUEST + 3, new Intent(c, HabitLockReceiver.class).setAction("com.anmoljha.ultradian.HABIT_ALARM"), flags);
        long ring = HabitReminders.nextAlarmAt(c, now);
        try {
            if (ring <= 0) {
                am.cancel(ringPi);
            } else if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms()) {
                Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
                PendingIntent show = open == null ? null : PendingIntent.getActivity(c, ALARM_REQUEST + 2, open, flags);
                am.setAlarmClock(new AlarmManager.AlarmClockInfo(ring, show), ringPi);
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ring, ringPi);
            }
        } catch (Exception ignored) {
            // the regular check below also rings it
        }
        // any habit at all, due today or not (on a day off, tomorrow's reminders still need the check)
        boolean hasHabits = p.getInt("habitCount", 0) > 0 || p.getString("widget", "[]").length() > 2 || p.contains("emptySince");
        if (!p.getBoolean("enabled", false) && !focus && !hasHabits) {
            am.cancel(pi);
            return;
        }
        // the lock time (today or tomorrow): the lock starts and Noto starts crying
        long at = nextAtMinute(p.getInt("lockFrom", 16 * 60), now);
        // just after midnight: a new day, Noto goes back to normal
        at = Math.min(at, nextAtMinute(0, now) + 25_000);
        // the end of the lock window (9 PM): the lock lifts
        at = Math.min(at, nextAtMinute(p.getInt("lockUntil", 21 * 60), now));
        // the next habit reminder today (only while habits are left)
        long remind = HabitReminders.nextAt(c, now);
        if (remind > 0) at = Math.min(at, remind);
        // when Noto's icon may change its face (NotoMood)
        for (int m : new int[] {p.getInt("lockFrom", 16 * 60) - 60, 18 * 60, 21 * 60}) at = Math.min(at, nextAtMinute(m, now));
        if (focus) {
            // wake right after the session ends (or in 15 minutes, whichever is first)
            at = Math.min(at, Math.min(focusUntil(c) + 1500L, now + 15 * 60 * 1000L));
        } else if (habitLockActive(c)) {
            at = Math.min(at, now + 15 * 60 * 1000L);
        }
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            } else {
                am.setExact(AlarmManager.RTC_WAKEUP, at, pi);
            }
        } catch (Exception ignored) {
            // no alarm: the app re-plans next time it opens
        }
    }
}
