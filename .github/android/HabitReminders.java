package com.anmoljha.ultradian;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;
import java.io.File;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Every notification the app sends. They all pop up on screen (the whole card at once: NotoPopup), as one calm card
 * (NotoCard) with one habit and a Done button, and then stay in the list, fixed, for half an hour or an hour: silent,
 * not taken by "Clear all", and gone the moment their habit is done. A swipe sends one away, and it doesn't come back.
 * After Done the next habit takes its place. They come only while something is still left to do today:
 *
 * - a habit's own time: its name, the time and its icon, or a real alarm (Stop / Snooze)
 * - for everything without its own time, at least three a day, whatever the streak is: when you mostly start, at
 *   midday, and 30 minutes before the lock (a countdown to it; early evening without the lock)
 * - last call when the lock lifts, and once more late if a streak would really end at midnight
 * - a day when nothing is due but a times-a-week habit could be done: the same three, without the hurry
 * - two more a day while a phone setting Noto needs is off (NotoNeeds), until it's back on
 * - away for a week: still three a day, in gentler words, without the last call
 *
 * What they say: NotoNudge. Checked whenever Habit Lock's alarm fires (it wakes at each of these times), and every half
 * hour by NotoPulse. One the phone held back or slept through is caught up on (only the latest of them, and not
 * once the next is near): dropping it could leave a whole day silent.
 */
final class HabitReminders {
    private HabitReminders() {}

    static final String ACTION_STOP = "com.anmoljha.ultradian.ALARM_STOP";
    static final String ACTION_SNOOZE = "com.anmoljha.ultradian.ALARM_SNOOZE";
    static final String ACTION_SHOW = "com.anmoljha.ultradian.SHOW_CARD"; // (Settings' "Try a reminder", and the phone test)
    // pops up on screen (the old "habit_reminders" channel only went quietly into the shade)
    private static final String CHANNEL = "habit_popups_v2", OLD_CHANNEL = "habit_reminders";
    private static final String ALARM_CHANNEL = "habit_alarm_v1";
    // the same, when Noto shows the card itself (NotoPopup): they sound, but don't pop up a second time
    private static final String SHOWN = "habit_shown_v1", ALARM_SHOWN = "habit_alarm_shown_v1";
    private static final int ID = 7330, LOCK_ID = 7332, ALARM_ID = 7335, LAST_ID = 7337, TRY_ID = 7338, FIX_ID = 7339;
    private static final long MIN = 60_000L, WINDOW = 30 * MIN, RING = MIN, SNOOZE = 10 * MIN;
    private static final int MAX_SNOOZES = 3;

    /** The day's three (NotoNudge.times): the start, midday, and 30 minutes before the lock or early evening */
    static int[] slots(Context c) {
        SharedPreferences p = HabitLock.prefs(c);
        return NotoNudge.times(locksToday(c), p.getInt("lockFrom", 16 * 60), p.getInt("usualAt", -1), usual(c));
    }

    /** Will Habit Lock hold the apps today? Not on a day when nothing is due */
    private static boolean locksToday(Context c) {
        if (!HabitLock.prefs(c).getBoolean("enabled", false)) return false;
        for (NotoWidget.Habit h : NotoWidget.habits(c)) if (h.req) return true;
        return false;
    }

    private static int[] usual(Context c) {
        List<NotoWidget.Habit> l = NotoWidget.habits(c);
        int[] out = new int[l.size()];
        for (int i = 0; i < out.length; i++) out[i] = l.get(i).at >= 0 ? -1 : l.get(i).usual; // (its own reminder comes anyway)
        return out;
    }

    // ── the right moment ──
    // A pop-up only pops up on a phone that's being used, and in Noto it isn't needed. So a nudge waits up to 25 minutes
    // for you to pick your phone up, and then it's the first thing you see.
    private static final int PATIENCE = 25;

    private static boolean goodMoment(Context c, int late) {
        if (AppIcon.appVisible) return false; // (and not in the first minutes after it either)
        if (AppIcon.leftAt > 0 && SystemClock.elapsedRealtime() - AppIcon.leftAt < 10 * MIN) return false;
        return late >= PATIENCE || inUse(c);
    }

    /** The phone is on and unlocked: someone is looking */
    private static boolean inUse(Context c) {
        try {
            android.os.PowerManager pm = (android.os.PowerManager) c.getSystemService(Context.POWER_SERVICE);
            android.app.KeyguardManager km = (android.app.KeyguardManager) c.getSystemService(Context.KEYGUARD_SERVICE);
            return pm == null || km == null || pm.isInteractive() && !km.isKeyguardLocked();
        } catch (Exception e) { return true; }
    }

    private static final int LAST = 3, SAVER = 4;

    /** The nudge whose turn it is and that hasn't gone yet: one of the day's three (0-2), LAST, SAVER, or -1. Each has
     *  until half an hour before the next one */
    private static int slotNow(Context c, int m) {
        SharedPreferences p = HabitLock.prefs(c);
        NotoDay d = NotoWidget.day(c, new NotoDay());
        int[] sl = slots(c);
        boolean lock = locksToday(c);
        int lc = lastCall(c), sv = NotoNudge.SAVER_AT;
        int[] until = {sl[1] - 30, sl[2] - 30, lock ? p.getInt("lockFrom", 16 * 60) - 2 : d.flex > 0 ? 21 * 60 : lc - 30};
        for (int i = 2; i >= 0; i--) if (m >= sl[i]) {
            if (m < Math.max(until[i], sl[i] + (i == 2 && lock ? 0 : 30)) && !(HabitLock.today() + "#" + i).equals(p.getString("reminderSent" + i, ""))) return i;
            break; // (an earlier one has had its time)
        }
        if (d.flex > 0) return -1; // nothing ends tonight
        if (m >= sv && m < sv + 75 && lc + 45 <= sv && d.ends && d.streak >= 3 && !d.cryo && !sent(p, "saverSent")) return SAVER;
        if (d.quiet < 7 && m >= lc && m < Math.max(lc + 30, Math.min(lc + 90, sv - 15)) && !sent(p, "lastCallSent")) return LAST;
        return -1;
    }

    // ── a phone setting is off ──

    private static int[] fixTimes(Context c) {
        int[] s = slots(c);
        return NotoNudge.fixTimes(new int[] {s[0], s[1], s[2], lastCall(c), NotoNudge.SAVER_AT});
    }

    /** The next time to look (today), or 0. Looked at whether or not something is off: nothing tells us when that changes */
    private static long nextFix(Context c, long now, int m) {
        SharedPreferences p = HabitLock.prefs(c);
        if (p.getString("widget", "[]").trim().length() <= 2) return 0;
        int[] t = fixTimes(c);
        for (int i = 0; i < t.length; i++) {
            if (m >= t[i] && m < t[i] + PATIENCE + 5 && !sent(p, "fixSent" + i) && !NotoNeeds.off(c).isEmpty()) return now + 5 * MIN;
            if (t[i] > m) return todayAt(t[i], now);
        }
        return 0;
    }

    private static void fix(Context c, NotificationManager nm, int m) {
        SharedPreferences p = HabitLock.prefs(c);
        if (NotoNeeds.off(c).isEmpty()) { clear(nm, FIX_ID); return; }
        if (!p.getBoolean("reminders", true)) return;
        int[] t = fixTimes(c);
        for (int i = 0; i < t.length; i++) {
            if (m < t[i] || m >= t[i] + 30 || sent(p, "fixSent" + i) || !goodMoment(c, m - t[i])) continue;
            p.edit().putString("fixSent" + i, HabitLock.today()).apply();
            NotoNudge n = NotoWidget.day(c, new NotoNudge());
            n.today = dayNumber();
            readLog(p, n);
            NotoNudge.Msg msg = n.pick(NotoNudge.Slot.FIX);
            n.sent(msg);
            writeLog(p, n);
            stay(c, nm, builder(c, CHANNEL), msg.scene, msg.title, msg.text, new NotoCard.Of(FIX_ID, NotoNudge.Slot.FIX.name(), until(c, NotoNudge.Slot.FIX)));
        }
    }

    /** One of the apps you chose to lock, if it's the one open right now. Looked at in the moment, never kept */
    private static String appNow(Context c) {
        try {
            android.app.usage.UsageStatsManager um = (android.app.usage.UsageStatsManager) c.getSystemService(Context.USAGE_STATS_SERVICE);
            long now = System.currentTimeMillis();
            android.app.usage.UsageEvents ev = um == null ? null : um.queryEvents(now - 60 * MIN, now);
            if (ev == null) return "";
            android.app.usage.UsageEvents.Event e = new android.app.usage.UsageEvents.Event();
            String open = "";
            while (ev.hasNextEvent()) {
                ev.getNextEvent(e);
                if (e.getEventType() == LockWatch.OPENED) open = e.getPackageName();
                else if ((e.getEventType() == LockWatch.PAUSED || e.getEventType() == LockWatch.STOPPED) && open.equals(e.getPackageName())) open = "";
            }
            if (open.isEmpty() || !HabitLock.blocked(c).contains(open)) return "";
            String name = c.getPackageManager().getApplicationLabel(c.getPackageManager().getApplicationInfo(open, 0)).toString().trim();
            return name.length() <= 12 ? name : "";
        } catch (Exception e) { return ""; } // (not allowed to look: that's fine)
    }

    /** No habits yet: an invitation a day for the first week, then quiet */
    static boolean inviting(Context c) {
        SharedPreferences p = HabitLock.prefs(c);
        return p.getBoolean("reminders", true) && !p.getString("day", "").isEmpty() && p.getString("widget", "[]").trim().length() <= 2 && p.getInt("invited", 0) < 7;
    }

    /** Last call: when the lock lifts (no later than 11 PM), or 9 PM without the lock */
    static int lastCall(Context c) {
        SharedPreferences p = HabitLock.prefs(c);
        if (!p.getBoolean("enabled", false)) return 21 * 60;
        return Math.min(p.getInt("lockUntil", 21 * 60), 23 * 60);
    }

    /** Is anything left to remind of? (a new day before the app is opened: today's own list) */
    private static boolean general(Context c) {
        return HabitLock.prefs(c).getBoolean("reminders", true) && !NotoWidget.owed(c).isEmpty();
    }

    private static boolean done(Context c) {
        return HabitLock.today().equals(HabitLock.prefs(c).getString("doneDay", ""));
    }

    /** Epoch ms of a minute of today */
    private static long todayAt(int min, long now) {
        return dayAt(min, now, 0);
    }

    private static long dayAt(int min, long now, int ahead) {
        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(now);
        cal.add(Calendar.DAY_OF_YEAR, ahead);
        cal.set(Calendar.HOUR_OF_DAY, min / 60);
        cal.set(Calendar.MINUTE, min % 60);
        cal.set(Calendar.SECOND, 5);
        cal.set(Calendar.MILLISECOND, 0);
        return cal.getTimeInMillis();
    }

    private static int minuteOf(long t) {
        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(t);
        return cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE);
    }

    private static boolean sent(SharedPreferences p, String key) {
        return HabitLock.today().equals(p.getString(key, ""));
    }

    // A habit's own reminder goes once a day for each time it's set to: move it to later today and it goes again.
    private static String sentMark(int at) {
        return HabitLock.today() + "@" + at;
    }

    /** New or moved to a time that's already past today: that one starts tomorrow (never rings on the spot) */
    static void skipPast(SharedPreferences.Editor e, String oldList, JSONArray list, int minuteNow) {
        java.util.Map<String, Integer> was = new java.util.HashMap<>();
        try {
            JSONArray old = new JSONArray(oldList);
            for (int i = 0; i < old.length(); i++) was.put(old.getJSONObject(i).optString("id"), old.getJSONObject(i).optInt("at", -1));
        } catch (Exception ignored) { /* nothing saved yet */ }
        for (int i = 0; i < list.length(); i++) {
            JSONObject o = list.optJSONObject(i);
            if (o == null) continue;
            String id = o.optString("id");
            int at = o.optInt("at", -1);
            Integer before = was.get(id);
            if (at >= 0 && at < minuteNow && (before == null || before != at)) e.putString("hsent_" + id, sentMark(at));
        }
    }

    /** Still to do. Once the day is won: only what's due anyway or was added today (a habit made after winning). */
    private static boolean owed(NotoWidget.Habit h, boolean won) {
        return !h.done && (!won || h.req || h.added);
    }

    /** Habits with their own time today that aren't done (and whose reminder hasn't gone yet) */
    private static List<NotoWidget.Habit> timed(Context c, boolean onlyUnsent) {
        SharedPreferences p = HabitLock.prefs(c);
        List<NotoWidget.Habit> out = new ArrayList<>();
        boolean won = done(c);
        for (NotoWidget.Habit h : NotoWidget.habits(c)) {
            if (h.at < 0 || !owed(h, won)) continue;
            if (onlyUnsent && sentMark(h.at).equals(p.getString("hsent_" + h.id, ""))) continue;
            out.add(h);
        }
        return out;
    }

    /** The next moment a reminder or alarm may be due today (epoch ms), or 0 */
    static long nextAt(Context c, long now) {
        SharedPreferences p = HabitLock.prefs(c);
        long best = Long.MAX_VALUE;
        int m = minuteOf(now);
        for (NotoWidget.Habit h : timed(c, true)) if (h.at > m) best = Math.min(best, todayAt(h.at, now));
        if (!done(c) && general(c)) {
            for (int s : slots(c)) if (s > m) best = Math.min(best, todayAt(s, now));
            int lc = lastCall(c);
            if (lc > m) best = Math.min(best, todayAt(lc, now));
            if (NotoNudge.SAVER_AT > m) best = Math.min(best, todayAt(NotoNudge.SAVER_AT, now));
            if (slotNow(c, m) >= 0) best = Math.min(best, now + 5 * MIN); // look again in a bit
        }
        if (inviting(c) && slots(c)[1] > m) best = Math.min(best, todayAt(slots(c)[1], now));
        long fix = nextFix(c, now, m);
        if (fix > 0) best = Math.min(best, fix);
        long snooze = nextSnooze(p, now);
        if (snooze > 0) best = Math.min(best, snooze);
        long ringAt = p.getLong("ringAt", 0);
        if (ringAt > 0 && ringAt + RING > now) best = Math.min(best, ringAt + RING + 1000);
        return best == Long.MAX_VALUE ? 0 : best;
    }

    /**
     * The next time a habit's alarm should ring (epoch ms), or 0: set as a real alarm clock. Looks up
     * to a week ahead, so tomorrow's alarm is already set tonight. Whether it's still wanted is
     * decided when it goes off (check), so an alarm set too many never rings.
     */
    static long nextAlarmAt(Context c, long now) {
        SharedPreferences p = HabitLock.prefs(c);
        long best = Long.MAX_VALUE;
        int m = minuteOf(now);
        for (NotoWidget.Habit h : timed(c, true)) if (h.alarm && h.at > m) best = Math.min(best, todayAt(h.at, now));
        for (int d = 1; d <= 7 && best == Long.MAX_VALUE; d++)
            for (NotoWidget.Habit h : NotoWidget.habits(c, d)) if (h.alarm && h.at >= 0) best = Math.min(best, dayAt(h.at, now, d));
        long snooze = nextSnooze(p, now);
        if (snooze > 0) best = Math.min(best, snooze);
        return best == Long.MAX_VALUE ? 0 : best;
    }

    static void check(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        SharedPreferences p = HabitLock.prefs(c);
        long now = System.currentTimeMillis();
        int m = HabitLock.minutesNow();
        boolean allDone = done(c);
        learn(c, now);
        if (allDone) for (int id : new int[] {ID, LOCK_ID, LAST_ID}) if (!answering(id)) clear(nm, id);
        sweep(c, nm);

        // an alarm nobody answered: it stops after a minute and leaves a note
        String ringing = p.getString("ringIds", "");
        long ringAt = p.getLong("ringAt", 0);
        if (!ringing.isEmpty() && now >= ringAt + RING) {
            clear(nm, ALARM_ID);
            p.edit().remove("ringIds").remove("ringAt").apply();
            List<NotoWidget.Habit> left = pick(c, ringing);
            if (!left.isEmpty()) missed(c, nm, left);
        } else if (!ringing.isEmpty() && pick(c, ringing).isEmpty()) {
            stopAlarm(c); // done while it was ringing: quiet at once
        }
        // habits ticked meanwhile: no more alarm for them
        if (allDone && pick(c, p.getString("ringIds", "")).isEmpty()) stopAlarm(c);

        // habits' own times
        List<NotoWidget.Habit> notes = new ArrayList<>(), alarms = new ArrayList<>();
        for (NotoWidget.Habit h : timed(c, true)) {
            if (m < h.at || m >= h.at + (h.alarm ? 30 : 90)) continue; // (held back by the phone: an alarm only rings near its time)
            p.edit().putString("hsent_" + h.id, sentMark(h.at)).apply();
            (h.alarm ? alarms : notes).add(h);
        }
        for (NotoWidget.Habit h : snoozedDue(c, allDone, now)) if (!has(alarms, h.id)) alarms.add(h); // snoozed ones come back
        if (!alarms.isEmpty()) ring(c, nm, alarms);
        if (!notes.isEmpty()) habitNote(c, nm, notes);
        if (!alarms.isEmpty() || !notes.isEmpty()) {
            Diag.log(c, "own time " + clock(m) + ": " + notes.size() + " reminded, " + alarms.size() + " rung");
            p.edit().putLong("lastHabitNote", now).apply();
        }

        fix(c, nm, m);

        if (inviting(c)) {
            int s = slots(c)[1];
            if (m >= s && m < s + 30 && !sent(p, "inviteSent")) {
                p.edit().putString("inviteSent", HabitLock.today()).putInt("invited", p.getInt("invited", 0) + 1).apply();
                say(c, nm, ID, NotoNudge.Slot.EMPTY, m);
            }
            return;
        }
        if (allDone || !general(c)) return;
        // the general nudges, for what's left without its own time still to come
        int i = slotNow(c, m);
        if (i < 0) return;
        if (i >= LAST) {
            int at = i == LAST ? lastCall(c) : NotoNudge.SAVER_AT;
            if (!goodMoment(c, m - at)) return;
            p.edit().putString(i == LAST ? "lastCallSent" : "saverSent", HabitLock.today()).apply();
            say(c, nm, LAST_ID, i == LAST ? NotoNudge.Slot.LAST : NotoNudge.Slot.SAVER, 24 * 60);
            return;
        }
        boolean lock = i == 2 && locksToday(c) && !HabitLock.cryoToday(c);
        if (!lock && !goodMoment(c, m - slots(c)[i])) return;
        p.edit().putString("reminderSent" + i, HabitLock.today() + "#" + i).apply();
        if (lock) { lockNote(c, nm); return; } // (the lock's warning always goes)
        // a habit's own reminder just went: don't pile another on
        if (now - p.getLong("lastHabitNote", 0) < 60 * MIN) return;
        boolean away = NotoWidget.day(c, new NotoDay()).quiet >= 7;
        say(c, nm, ID, i == 0 ? NotoNudge.Slot.START : i == 2 ? NotoNudge.Slot.EVE : away ? NotoNudge.Slot.AWAY : NotoNudge.Slot.MID, m);
    }

    // ── what Noto says, and what works for you ──

    /** Sends the message that fits best (NotoNudge). m: habits with their own time after this get their own reminder */
    private static void say(Context c, NotificationManager nm, int id, NotoNudge.Slot slot, int m) {
        SharedPreferences p = HabitLock.prefs(c);
        NotoNudge n = NotoWidget.day(c, new NotoNudge());
        NotoWidget.Habit first = null;
        if (slot != NotoNudge.Slot.EMPTY) {
            List<NotoWidget.Habit> open = new ArrayList<>();
            for (NotoWidget.Habit h : NotoWidget.owed(c)) if (h.at <= m) open.add(h);
            if (open.isEmpty()) return; // all that's left has its own time coming
            int[] usual = new int[open.size()];
            boolean[] weak = new boolean[usual.length];
            for (int i = 0; i < usual.length; i++) { usual[i] = open.get(i).usual; for (int w : open.get(i).weak) if (w == n.weekday) weak[i] = true; }
            int at = NotoNudge.choose(n.now, usual, weak);
            first = open.get(at);
            NotoWidget.about(n, first);
            n.app = appNow(c);
        }
        n.today = dayNumber();
        readLog(p, n);
        NotoNudge.Msg msg = n.pick(slot);
        if (msg == null) return;
        Diag.log(c, "reminder: " + msg.title);
        n.sent(msg);
        writeLog(p, n);
        p.edit().putString("nudgeId", msg.id).putLong("nudgeAt", System.currentTimeMillis()).putInt("nudgeDone", n.done).apply();
        NotoCard.Of of = new NotoCard.Of(id, slot.name(), until(c, slot));
        of.habit = first;
        stay(c, nm, builder(c, CHANNEL), msg.scene, msg.title, msg.text, of);
    }

    /** When it leaves by itself (epoch ms): half an hour or an hour; longer when nobody is there to see it yet. Never
     *  past the start of the lock (that has its own) or midnight */
    private static long until(Context c, NotoNudge.Slot slot) {
        long now = System.currentTimeMillis(), stays = (slot == NotoNudge.Slot.START || slot == NotoNudge.Slot.MID ? 30 : 60) * MIN;
        int from = HabitLock.prefs(c).getInt("lockFrom", 16 * 60);
        if (!inUse(c)) stays += 90 * MIN;
        long end = slot == NotoNudge.Slot.SAVER ? now + 120 * MIN : now + stays;
        if (slot.ordinal() <= NotoNudge.Slot.EVE.ordinal() && locksToday(c) && HabitLock.minutesNow() < from) end = Math.min(end, todayAt(from, now));
        return Math.max(now + MIN, Math.min(end, todayAt(24 * 60 - 1, now)));
    }

    /** Puts a card up and keeps it there until its time is over. The day's general ones take each other's place */
    private static void stay(Context c, NotificationManager nm, Notification.Builder b, String scene, String title, String text, NotoCard.Of of) {
        if (of.note == ID || of.note == LOCK_ID || of.note == LAST_ID) for (int id : new int[] {ID, LOCK_ID, LAST_ID}) if (id != of.note) clear(nm, id);
        post(c, nm, of.note, fixed(NotoCard.draw(c, b, scene, title, text, of), of));
    }

    private static Notification.Builder fixed(Notification.Builder b, NotoCard.Of of) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) b.setOngoing(true).setTimeoutAfter(Math.max(MIN, of.until - System.currentTimeMillis())); // (older phones can't take it away again)
        return b;
    }

    // ── Done, right on the card ──

    private static int answered;      // the card whose Done was tapped: it says so for a moment
    private static long answeredAt;
    private static final long SAYS = 2400;
    private static boolean answering(int id) { return id == answered && SystemClock.elapsedRealtime() - answeredAt < SAYS + 2000; }

    /** Ticks the habit, says so, and then shows the next one (or leaves) */
    static void answered(Context context, Intent i) {
        final Context c = context.getApplicationContext();
        final NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        final String id = i.getStringExtra("habit"), kind = String.valueOf(i.getStringExtra("kind")), habits = i.getStringExtra("habits");
        final int note = i.getIntExtra("note", 0);
        final long until = i.getLongExtra("until", 0);
        if (nm == null || id == null) return;
        boolean trying = "TRY".equals(kind), locked = NotoNudge.Slot.LOCKED.name().equals(kind);
        if (!trying && !HabitLock.today().equals(i.getStringExtra("day"))) { clear(nm, note); HabitLock.refresh(c); return; } // yesterday's
        final int card = locked ? ID : note; // (the lock's own notification belongs to the lock: it leaves with it)
        answered = card;
        answeredAt = SystemClock.elapsedRealtime();
        if (!trying) {
            NotoWidget.tick(c, id); // the widget, the lock and the icon follow
            for (NotoWidget.Habit h : NotoWidget.habits(c)) if (h.id.equals(id) && !h.done) { answered = 0; return; } // it couldn't: the app opened instead
        }
        NotoNudge n = NotoWidget.day(c, new NotoNudge());
        n.today = dayNumber();
        if (locked && !n.allDone) return; // the lock's notification already shows the next one
        String[] w = n.ticked();
        String text = trying ? "Just a try. Nothing was ticked." : n.allDone && n.lockOn && n.now < n.lockFrom ? "No lock today" : n.allDone && locked ? "Your apps are open" : w[1];
        Notification.Builder said = NotoCard.draw(c, builder(c, SHOWN), "done", trying ? "That’s one." : w[0], text, null);
        if (locked && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) said.setGroup("quiet").setGroupAlertBehavior(Notification.GROUP_ALERT_SUMMARY); // (a new one, but without a sound)
        update(c, nm, card, said, SAYS + 2000);
        if (trying || locked || n.allDone) return;
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> {
            answered = 0;
            NotoWidget.Habit next = null;
            if (!NotoNudge.Slot.OWN.name().equals(kind)) {
                int m = NotoNudge.Slot.START.name().equals(kind) || NotoNudge.Slot.MID.name().equals(kind) || NotoNudge.Slot.EVE.name().equals(kind) ? HabitLock.minutesNow() : 24 * 60;
                for (NotoWidget.Habit h : NotoWidget.owed(c)) if (h.at <= m) { next = h; break; }
            } else for (NotoWidget.Habit h : pick(c, habits)) { next = h; break; }
            long left = until - System.currentTimeMillis();
            if (next == null || left < MIN) return; // it leaves by itself
            NotoNudge d = NotoWidget.day(c, new NotoNudge());
            d.today = dayNumber();
            NotoCard.Of of = new NotoCard.Of(note, kind, until);
            of.habit = next;
            of.habits = habits == null ? "" : habits;
            boolean clock = NotoNudge.Slot.SOON.name().equals(kind);
            if (clock) of.countdown = left;
            update(c, nm, note, fixed(NotoCard.draw(c, builder(c, SHOWN), clock ? "ring" : d.sky(), clock ? "until your apps lock" : d.next(), NotoNudge.discreet(next.name), of), of), 0);
        }, SAYS);
    }

    /** The same card with something else on it: without a sound, also where it's still popped up. leaves: after this many ms, 0 = at its own time */
    private static void update(Context c, NotificationManager nm, int id, Notification.Builder b, long leaves) {
        b.setOnlyAlertOnce(true);
        if (leaves > 0 && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) b.setTimeoutAfter(leaves);
        onMain(() -> {
            Notification n = b.build();
            NotoPopup.update(c, id, n, leaves > 0 ? SAYS + 300 : 8000);
            try { nm.notify(id, n); } catch (Exception ignored) { /* notifications turned off */ }
            if (leaves > 0 && Build.VERSION.SDK_INT < Build.VERSION_CODES.O) new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> { if (answering(id)) clear(nm, id); }, leaves - 500);
        });
    }

    /** A habit ticked within two hours of a message: that one worked. Counted on this phone, and never sent anywhere */
    private static void learn(Context c, long now) {
        SharedPreferences p = HabitLock.prefs(c);
        String id = p.getString("nudgeId", "");
        if (id.isEmpty()) return;
        long ago = now - p.getLong("nudgeAt", 0);
        if (ago < 0 || ago > 120 * MIN) { p.edit().remove("nudgeId").apply(); return; }
        NotoNudge n = NotoWidget.day(c, new NotoNudge());
        if (n.done <= p.getInt("nudgeDone", 0) && !n.allDone) return;
        readLog(p, n);
        NotoNudge.Log l = n.log.get(id);
        if (l != null) { l.won++; writeLog(p, n); }
        p.edit().remove("nudgeId").apply();
    }

    static long dayNumber() {
        Calendar cal = TrustedClock.calendar();
        return Math.floorDiv(cal.getTimeInMillis() + cal.get(Calendar.ZONE_OFFSET) + cal.get(Calendar.DST_OFFSET), 86_400_000L);
    }

    private static void readLog(SharedPreferences p, NotoNudge n) {
        try {
            JSONObject o = new JSONObject(p.getString("nudgeLog", "{}"));
            for (java.util.Iterator<String> it = o.keys(); it.hasNext(); ) {
                String k = it.next();
                JSONArray a = o.getJSONArray(k);
                NotoNudge.Log l = new NotoNudge.Log();
                l.last = a.getInt(0); l.sent = a.getInt(1); l.won = a.getInt(2);
                n.log.put(k, l);
            }
        } catch (Exception ignored) { /* starts over */ }
    }

    private static void writeLog(SharedPreferences p, NotoNudge n) {
        JSONObject o = new JSONObject();
        try {
            for (java.util.Map.Entry<String, NotoNudge.Log> e : n.log.entrySet()) if (n.today - e.getValue().last < 120) o.put(e.getKey(), new JSONArray().put(e.getValue().last).put(e.getValue().sent).put(e.getValue().won));
        } catch (Exception ignored) { return; }
        p.edit().putString("nudgeLog", o.toString()).apply();
    }

    // ── the alarm ──

    /** The listed habits that are still not done */
    private static List<NotoWidget.Habit> pick(Context c, String ids) {
        List<NotoWidget.Habit> out = new ArrayList<>();
        if (ids == null || ids.isEmpty()) return out;
        List<String> want = java.util.Arrays.asList(ids.split(","));
        boolean won = done(c);
        for (NotoWidget.Habit h : NotoWidget.habits(c)) if (owed(h, won) && want.contains(h.id)) out.add(h);
        return out;
    }

    private static String idsOf(List<NotoWidget.Habit> hs) {
        StringBuilder b = new StringBuilder();
        for (NotoWidget.Habit h : hs) { if (b.length() > 0) b.append(','); b.append(h.id); }
        return b.toString();
    }

    // ── snoozed alarms: each habit has its own, so stopping or snoozing one never loses another ──

    private static JSONObject snoozed(SharedPreferences p) {
        try { return new JSONObject(p.getString("snoozed", "{}")); } catch (Exception e) { return new JSONObject(); }
    }

    private static long nextSnooze(SharedPreferences p, long now) {
        long best = Long.MAX_VALUE;
        JSONObject o = snoozed(p);
        for (java.util.Iterator<String> i = o.keys(); i.hasNext();) { long t = o.optLong(i.next()); if (t > now) best = Math.min(best, t); }
        return best == Long.MAX_VALUE ? 0 : best;
    }

    /** Those whose ten minutes are over and that still aren't done. Forgets the ones done, deleted or without an alarm now */
    private static List<NotoWidget.Habit> snoozedDue(Context c, boolean allDone, long now) {
        SharedPreferences p = HabitLock.prefs(c);
        List<NotoWidget.Habit> due = new ArrayList<>();
        JSONObject was = snoozed(p), keep = new JSONObject();
        if (was.length() == 0) return due;
        for (NotoWidget.Habit h : NotoWidget.habits(c)) {
            long t = was.optLong(h.id, 0);
            if (t <= 0 || !owed(h, allDone) || !h.alarm) continue;
            if (now < t) try { keep.put(h.id, t); } catch (Exception ignored) { /* can't be */ }
            else if (now < t + WINDOW) due.add(h);
        }
        p.edit().putString("snoozed", keep.toString()).apply();
        return due;
    }

    private static boolean has(List<NotoWidget.Habit> l, String id) {
        for (NotoWidget.Habit h : l) if (h.id.equals(id)) return true;
        return false;
    }

    /** How often this habit's alarm was snoozed today */
    private static int snoozes(SharedPreferences p, String id) {
        String s = p.getString("snz_" + id, ""), day = HabitLock.today() + "#";
        try { return s.startsWith(day) ? Integer.parseInt(s.substring(day.length())) : 0; } catch (Exception e) { return 0; }
    }

    private static void ring(Context c, NotificationManager nm, List<NotoWidget.Habit> due) {
        SharedPreferences p = HabitLock.prefs(c);
        List<NotoWidget.Habit> hs = new ArrayList<>(due);
        if (System.currentTimeMillis() < p.getLong("ringAt", 0) + RING) // another one is still ringing: both on one card
            for (NotoWidget.Habit h : pick(c, p.getString("ringIds", ""))) if (!has(hs, h.id)) hs.add(h);
        p.edit().putString("ringIds", idsOf(hs)).putLong("ringAt", System.currentTimeMillis()).apply();
        boolean again = false; // can it still be snoozed?
        for (NotoWidget.Habit h : hs) again |= snoozes(p, h.id) < MAX_SNOOZES;
        Uri sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        if (sound == null) sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
        AudioAttributes attrs = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
        long[] buzz = {0, 700, 500, 700, 500, 700};
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(ALARM_CHANNEL, "Habit alarms", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Rings at a habit's time when you've set an alarm for it, only if it isn't done");
            ch.setSound(sound, attrs);
            ch.enableVibration(true);
            ch.setVibrationPattern(buzz);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(ch);
            NotificationChannel shown = new NotificationChannel(ALARM_SHOWN, "Habit alarms, while you use the phone", NotificationManager.IMPORTANCE_DEFAULT);
            shown.setDescription("The same alarms, when Noto shows the card on screen itself");
            shown.setSound(sound, attrs);
            shown.enableVibration(true);
            shown.setVibrationPattern(buzz);
            shown.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(shown);
        }
        String title = short_(hs), time = clock(hs.get(0).at);
        String text = time + nudgeOf(hs);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        Intent full = new Intent(c, AlarmActivity.class)
            .putExtra("id", hs.get(0).id).putExtra("title", title).putExtra("text", text).putExtra("time", time).putExtra("snooze", again)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION);
        PendingIntent screen = PendingIntent.getActivity(c, 7341, full, flags);
        Notification.Builder b = NotoCard.draw(c, builder(c, ALARM_CHANNEL), "alarm", NotoNudge.discreet(title), text, null)
            .setCategory(Notification.CATEGORY_ALARM)
            .setOngoing(true).setAutoCancel(false)
            .setContentIntent(screen).setFullScreenIntent(screen, true)
            .addAction(android.R.drawable.ic_lock_idle_alarm, "Stop", action(c, ACTION_STOP, 7342));
        if (again) b.addAction(android.R.drawable.ic_popup_reminder, "Snooze 10 min", action(c, ACTION_SNOOZE, 7343));
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            b.setPriority(Notification.PRIORITY_MAX).setSound(sound, android.media.AudioManager.STREAM_ALARM).setVibrate(buzz);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) b.setTimeoutAfter(RING);
        onMain(() -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && popsUp(c, ALARM_CHANNEL) && NotoPopup.show(c, ALARM_ID, b.build(), full, RING)) b.setChannelId(ALARM_SHOWN).setFullScreenIntent(null, false);
            Notification n = b.build();
            n.flags |= Notification.FLAG_INSISTENT; // keeps ringing until stopped (at most a minute)
            try { nm.notify(ALARM_ID, n); } catch (Exception ignored) { /* notifications turned off */ }
        });
    }

    private static PendingIntent action(Context c, String what, int code) {
        Intent i = new Intent(c, HabitLockReceiver.class).setAction(what);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        return PendingIntent.getBroadcast(c, code, i, flags);
    }

    static void stopAlarm(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) clear(nm, ALARM_ID);
        HabitLock.prefs(c).edit().remove("ringIds").remove("ringAt").apply();
    }

    /** Ring again in 10 minutes (each habit up to three times a day) */
    static void snooze(Context c) {
        SharedPreferences p = HabitLock.prefs(c);
        List<NotoWidget.Habit> hs = pick(c, p.getString("ringIds", ""));
        stopAlarm(c);
        JSONObject o = snoozed(p);
        SharedPreferences.Editor e = p.edit();
        for (NotoWidget.Habit h : hs) {
            int n = snoozes(p, h.id);
            if (n >= MAX_SNOOZES) continue;
            e.putString("snz_" + h.id, HabitLock.today() + "#" + (n + 1));
            try { o.put(h.id, System.currentTimeMillis() + SNOOZE); } catch (Exception ignored) { /* can't be */ }
        }
        e.putString("snoozed", o.toString()).apply();
    }

    private static void missed(Context c, NotificationManager nm, List<NotoWidget.Habit> hs) {
        own(c, nm, NotoNudge.Slot.MISSED, idFor(0x80000, hs), hs);
    }

    // ── notifications ──

    private static void habitNote(Context c, NotificationManager nm, List<NotoWidget.Habit> hs) {
        own(c, nm, NotoNudge.Slot.OWN, idFor(0x70000, hs), hs);
    }

    /** At a habit's own time: its own words when it has some, else a line for the moment. Several at once: one after the other */
    private static void own(Context c, NotificationManager nm, NotoNudge.Slot slot, int id, List<NotoWidget.Habit> hs) {
        SharedPreferences p = HabitLock.prefs(c);
        NotoWidget.Habit h = hs.get(0);
        NotoNudge n = NotoWidget.day(c, new NotoNudge());
        NotoWidget.about(n, h);
        n.today = dayNumber();
        readLog(p, n);
        NotoNudge.Msg msg = n.pick(slot);
        n.sent(msg);
        writeLog(p, n);
        String mine = h.nudge.trim();
        boolean say = slot == NotoNudge.Slot.OWN && !mine.isEmpty() && mine.length() <= NotoNudge.LONGEST && !msg.text.equals("Your habit");
        NotoCard.Of of = new NotoCard.Of(id, NotoNudge.Slot.OWN.name(), until(c, slot));
        of.habit = h;
        of.habits = idsOf(hs);
        stay(c, nm, builder(c, CHANNEL), msg.scene, say ? mine : msg.title, msg.text, of);
    }

    /** Each habit's own note: a later one doesn't push it out of the list */
    private static int idFor(int kind, List<NotoWidget.Habit> hs) { return kind | idsOf(hs).hashCode() & 0xFFFF; }

    /** Takes away the notes about habits that are done by now, and yesterday's */
    private static void sweep(Context c, NotificationManager nm) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return;
        try {
            for (android.service.notification.StatusBarNotification n : nm.getActiveNotifications()) {
                android.os.Bundle e = n.getNotification().extras;
                String ids = e == null ? null : e.getString("habits");
                if (ids != null && (!HabitLock.today().equals(e.getString("day")) || pick(c, ids).isEmpty()) && !answering(n.getId())) clear(nm, n.getId());
            }
        } catch (Exception ignored) { /* they go when they're tapped */ }
    }

    /** 30 minutes before the lock: a countdown to it */
    private static void lockNote(Context c, NotificationManager nm) {
        SharedPreferences p = HabitLock.prefs(c);
        long now = System.currentTimeMillis(), lockAt = todayAt(p.getInt("lockFrom", 16 * 60), now) - 5000;
        List<NotoWidget.Habit> open = NotoWidget.owed(c);
        if (open.isEmpty()) return;
        NotoNudge n = NotoWidget.day(c, new NotoNudge());
        n.today = dayNumber();
        NotoCard.Of of = new NotoCard.Of(LOCK_ID, NotoNudge.Slot.SOON.name(), Math.max(now + MIN, lockAt));
        of.habit = open.get(0);
        of.countdown = Math.max(MIN, lockAt - now);
        NotoNudge.Msg msg = n.pick(NotoNudge.Slot.SOON);
        Diag.log(c, "reminder: apps lock soon");
        stay(c, nm, builder(c, CHANNEL), msg.scene, msg.title, NotoNudge.discreet(of.habit.name), of);
    }

    /** One card on its own, to see how they arrive */
    static void show(Context c, String scene) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if ("widget".equals(scene)) { NotoWidget.picture(c); return; }
        clear(nm, TRY_ID);
        NotoNudge n = NotoWidget.day(c, new NotoNudge());
        n.today = dayNumber() + n.now; // (another line every time)
        NotoCard.Of of = new NotoCard.Of(TRY_ID, "TRY", System.currentTimeMillis() + 2 * MIN);
        if ("fix".equals(scene)) { // what it says while a phone setting is off
            NotoNudge.Msg m = n.pick(NotoNudge.Slot.FIX);
            stay(c, nm, builder(c, CHANNEL), m.scene, m.title, m.text, of);
            return;
        }
        List<NotoWidget.Habit> all = NotoWidget.habits(c), open = NotoWidget.owed(c);
        NotoWidget.Habit h = !open.isEmpty() ? open.get(0) : !all.isEmpty() ? all.get(0) : new NotoWidget.Habit();
        if (h.id == null) { h.id = "try"; h.name = "Read 10 pages"; }
        of.habit = h;
        NotoWidget.about(n, h);
        NotoNudge.Msg m = null;
        if (n.total > 0 && !n.allDone) m = n.pick(n.now < 12 * 60 ? NotoNudge.Slot.START : n.now < 17 * 60 ? NotoNudge.Slot.MID : n.now < 21 * 60 ? NotoNudge.Slot.EVE : NotoNudge.Slot.LAST);
        if ("lock".equals(scene)) of.countdown = 30 * MIN;
        boolean any = scene == null || scene.isEmpty() || scene.equals("wave");
        stay(c, nm, builder(c, CHANNEL), !any ? "lock".equals(scene) ? "ring" : scene : m == null ? n.sky() : m.scene, "lock".equals(scene) ? "until your apps lock" : m == null ? "You said you would." : m.title, NotoNudge.discreet(h.name), of);
    }

    /** Do they pop up? (Some makers have a switch of their own that apps can't read) */
    static boolean popsUp(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && !nm.areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true;
        builder(c, CHANNEL);
        return popsUp(c, CHANNEL);
    }

    private static boolean popsUp(Context c, String channel) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || nm == null || !nm.areNotificationsEnabled()) return false;
        NotificationChannel ch = nm.getNotificationChannel(channel);
        return ch != null && ch.getImportance() >= NotificationManager.IMPORTANCE_HIGH;
    }

    static boolean openPopups(Context c) {
        builder(c, CHANNEL); // (makes the channel, so its page exists)
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        Intent i;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm != null && !nm.areNotificationsEnabled()) // all of them are off: that switch is a page higher
            i = new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, c.getPackageName());
        else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
            i = new Intent(android.provider.Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, c.getPackageName()).putExtra(android.provider.Settings.EXTRA_CHANNEL_ID, CHANNEL);
        else i = new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + c.getPackageName()));
        return NotoNeeds.go(c, i);
    }

    private static Notification.Builder builder(Context c, String channel) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && CHANNEL.equals(channel)) {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Habit reminders", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Your habits' own times, and a few nudges while habits are left. They pop up on screen.");
            ch.enableVibration(true);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            NotificationChannel shown = new NotificationChannel(SHOWN, "Reminders, while you use the phone", NotificationManager.IMPORTANCE_DEFAULT);
            shown.setDescription("The same reminders, when Noto shows the card on screen itself");
            shown.enableVibration(true);
            shown.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            if (nm != null) { nm.createNotificationChannel(ch); nm.createNotificationChannel(shown); nm.deleteNotificationChannel(OLD_CHANNEL); }
        }
        Notification.Builder b = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O ? new Notification.Builder(c, channel) : new Notification.Builder(c);
        b.setSmallIcon(R.drawable.ic_stat_noto).setColor(0xFF1CB0F6).setAutoCancel(true)
            .setCategory(Notification.CATEGORY_REMINDER).setVisibility(Notification.VISIBILITY_PUBLIC);
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) b.setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_ALL); // pops up on older phones
        Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        if (open != null) b.setContentIntent(PendingIntent.getActivity(c, 7331, open, flags));
        return b;
    }

    private static void post(Context c, NotificationManager nm, int id, Notification.Builder b) {
        onMain(() -> {
            // in use: Noto shows the whole card itself, and this one goes into the shade. Else it pops up the phone's way
            if (popsUp(c, CHANNEL) && NotoPopup.show(c, id, b.build(), c.getPackageManager().getLaunchIntentForPackage(c.getPackageName()), 9000)) b.setChannelId(SHOWN);
            try { nm.notify(id, b.build()); } catch (Exception ignored) { /* notifications turned off */ }
        });
    }

    /** Takes a notification away, with its card if that's still on the screen */
    private static void clear(NotificationManager nm, int id) {
        nm.cancel(id);
        NotoPopup.hide(id);
    }

    /** Now if this is the main thread (an alarm woke the app), else in a moment: cards are drawn there */
    static void onMain(Runnable r) {
        if (android.os.Looper.myLooper() == android.os.Looper.getMainLooper()) r.run();
        else new android.os.Handler(android.os.Looper.getMainLooper()).post(r);
    }

    // ── pictures ──

    /** The habit's own icon (drawn by the app), or null */
    static Bitmap habitIcon(Context c, NotoWidget.Habit h) {
        File f = new File(new File(c.getFilesDir(), "habit_art"), h.id.replaceAll("[^A-Za-z0-9_-]", "") + ".png");
        return f.exists() ? BitmapFactory.decodeFile(f.getPath()) : null;
    }

    // ── words ──

    /** Names, kept short: "Read", "Read · Gym", "Read +2" */
    private static String few(List<String> l) {
        if (l.isEmpty()) return "Habits";
        if (l.size() == 1) return l.get(0);
        if (l.size() == 2 && (l.get(0) + l.get(1)).length() <= 24) return l.get(0) + " · " + l.get(1);
        return l.get(0) + " +" + (l.size() - 1);
    }
    private static String short_(List<NotoWidget.Habit> hs) {
        List<String> l = new ArrayList<>();
        for (NotoWidget.Habit h : hs) l.add(h.name);
        return few(l);
    }
    /** A habit's own nudge line, only when it's short enough to read at a glance */
    private static String nudgeOf(List<NotoWidget.Habit> hs) {
        String n = hs.size() == 1 ? hs.get(0).nudge.trim() : "";
        return !n.isEmpty() && n.length() <= 32 ? " · " + n : "";
    }

    static String clock(int min) {
        int h = (min / 60) % 24, m = min % 60, h12 = h % 12 == 0 ? 12 : h % 12;
        return h12 + ":" + (m < 10 ? "0" : "") + m + (h < 12 ? " AM" : " PM");
    }
}
