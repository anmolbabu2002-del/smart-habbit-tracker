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
 * Every notification the app sends. They all pop up on screen (the whole card at once: NotoPopup) and look different
 * every time (NotoCard). Most are like any notification: they wait in the list until the next one, a swipe, or a full
 * day. The few that really matter (NotoNudge.fixed) stay there fixed, silent and not taken by "Clear all", for as long as
 * they matter (NotoNudge.stays); that time only starts once the phone is picked up, so none of those goes by unseen.
 * A tap opens the app. They come every single day, only while something is left:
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
    static final String SHOWN = "habit_shown_v1", ALARM_SHOWN = "habit_alarm_shown_v1";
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
        if (HabitLock.focusActive(c) && late < 90) return false; // (in the middle of focusing)
        return late >= PATIENCE || NotoPopup.free(c); // (not in a call, a film or Do Not Disturb, if that's over soon)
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
        if (NotoNeeds.off(c).isEmpty()) { clear(c, nm, FIX_ID); return; }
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
            stay(c, nm, FIX_ID, new NotoCard.Face(msg, n), 0, System.currentTimeMillis() + 180 * MIN, false, ALWAYS);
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
        long up = nextUp(c, now);
        if (up > 0) best = Math.min(best, up);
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

    static synchronized void check(Context c) { // (one at a time: else two could send the same one)
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        SharedPreferences p = HabitLock.prefs(c);
        long now = System.currentTimeMillis();
        int m = HabitLock.minutesNow();
        boolean allDone = done(c);
        learn(c, now);
        if (allDone) for (int id : new int[] {ID, LOCK_ID, LAST_ID}) clear(c, nm, id);
        sweep(c, nm);
        untrue(c, nm, now);
        timeUp(c, nm, now);

        // an alarm nobody answered: it stops after a minute and leaves a note
        String ringing = p.getString("ringIds", "");
        long ringAt = p.getLong("ringAt", 0);
        if (!ringing.isEmpty() && now >= ringAt + RING) {
            clear(c, nm, ALARM_ID);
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
            if (!goodMoment(c, m - at)) { watch(c); return; }
            p.edit().putString(i == LAST ? "lastCallSent" : "saverSent", HabitLock.today()).apply();
            say(c, nm, LAST_ID, i == LAST ? NotoNudge.Slot.LAST : NotoNudge.Slot.SAVER, 24 * 60);
            return;
        }
        boolean lock = i == 2 && locksToday(c) && !HabitLock.cryoToday(c);
        if (!lock && !goodMoment(c, m - slots(c)[i])) { watch(c); return; }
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
        List<NotoWidget.Habit> open = new ArrayList<>();
        if (slot != NotoNudge.Slot.EMPTY) {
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
        Diag.log(c, "reminder: " + msg.all());
        n.sent(msg);
        writeLog(p, n);
        p.edit().putString("nudgeId", msg.id).putLong("nudgeAt", System.currentTimeMillis()).putInt("nudgeDone", n.done).apply();
        NotoCard.Face f = new NotoCard.Face(msg, n);
        if (msg.habit) {
            f.habit = first;
            for (NotoWidget.Habit h : open) if (msg.id.equals("two") && h.name.equals(n.two)) f.habit = h;
        }
        stay(c, nm, id, f, n.stays(slot, msg) * MIN, latest(c, slot), n.fixed(slot), slot == NotoNudge.Slot.EMPTY ? EMPTY : n.danger(slot) ? CRYO : msg.habit || n.fixed(slot) ? ALWAYS : ticks(c));
    }

    /** Nobody looked at the phone? Then it still waits, but never longer than this: until the next one, the lock or midnight */
    private static long latest(Context c, NotoNudge.Slot slot) {
        long now = System.currentTimeMillis();
        int[] sl = slots(c);
        int m = HabitLock.minutesNow(), from = HabitLock.prefs(c).getInt("lockFrom", 16 * 60), end = 24 * 60 - 1;
        switch (slot) {
            case START: end = sl[1]; break;
            case MID: case AWAY: end = sl[2]; break;
            case EVE: end = lastCall(c); break;
            case EMPTY: case OWN: case MISSED: end = m + 180; break;
            default:
        }
        if (slot.ordinal() <= NotoNudge.Slot.EVE.ordinal() && locksToday(c) && m < from) end = Math.min(end, from);
        return todayAt(Math.max(m + 5, Math.min(end, 24 * 60 - 1)), now);
    }

    // what makes one untrue before its time: nothing, a first habit, a Cryo, or (a number) one more tick than this
    private static final int ALWAYS = -1, EMPTY = -2, CRYO = -3;

    /** Habits ticked today */
    private static int ticks(Context c) {
        int n = 0;
        for (NotoWidget.Habit h : NotoWidget.habits(c)) if (h.done) n++;
        return n;
    }

    /** Puts one up. stays: so long once it's been seen (0 = like any notification, until the next one comes).
     *  The day's general ones take each other's place, so there's never a pile */
    private static void stay(Context c, NotificationManager nm, int id, NotoCard.Face f, long stays, long latest, boolean fixed, int until) {
        if (id == ID || id == LOCK_ID || id == LAST_ID) for (int other : new int[] {ID, LOCK_ID, LAST_ID}) if (other != id) clear(c, nm, other);
        long now = System.currentTimeMillis(), end = ends(now, stays, latest);
        boolean seen = NotoPopup.free(c);
        JSONObject up = upNow(c);
        try { up.put("" + id, new JSONArray().put(seen ? end : 0).put(stays).put(now).put(latest).put(until)); } catch (Exception ignored) { /* can't be */ }
        HabitLock.prefs(c).edit().putString("cardsUp", up.toString()).apply();
        if (id == LOCK_ID) NotoHold.keep(c, id, f, latest);
        Notification.Builder b;
        try { b = NotoCard.draw(c, builder(c, CHANNEL), f); }
        catch (Exception | OutOfMemoryError e) { // (the words matter more than the picture)
            Diag.log(c, "no picture: " + e.getClass().getSimpleName());
            f.design = "plainly";
            b = NotoCard.draw(c, builder(c, CHANNEL), f);
        }
        b.setOngoing(fixed).setAutoCancel(!fixed); // (opened but not done: a fixed one is still true)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) b.setTimeoutAfter((seen ? end : Math.max(latest, now + MIN)) - now); // (Android takes it away, even if Noto is asleep)
        Diag.log(c, "looks: " + f.design + " " + f.scene);
        post(c, nm, id, b);
        if (!seen) watch(c);
    }

    private static long ends(long now, long stays, long latest) { return Math.max(now + MIN, stays > 0 ? Math.min(latest, now + stays) : latest); }

    /** The cards in the list: number -> [when it leaves (0 = not seen yet), how long it stays once seen, since when, latest, until what] */
    private static JSONObject upNow(Context c) {
        try { return new JSONObject(HabitLock.prefs(c).getString("cardsUp", "{}")); } catch (Exception e) { return new JSONObject(); }
    }

    /** When to look at them again, or 0 */
    private static long nextUp(Context c, long now) {
        JSONObject up = upNow(c);
        long best = Long.MAX_VALUE;
        for (java.util.Iterator<String> i = up.keys(); i.hasNext();) {
            JSONArray a = up.optJSONArray(i.next());
            if (a == null) continue;
            best = Math.min(best, a.optLong(0) > 0 ? a.optLong(0) + 500 : Math.min(a.optLong(3) + 500, now + (a.optLong(1) > 0 ? 5 : 15) * MIN));
        }
        return best == Long.MAX_VALUE ? 0 : Math.max(now + 1000, best);
    }

    /** Takes away what isn't true any more: something was ticked since, the lock won't come, a Cryo saved the day */
    private static void untrue(Context c, NotificationManager nm, long now) {
        JSONObject up = upNow(c);
        if (up.length() == 0) return;
        SharedPreferences p = HabitLock.prefs(c);
        boolean cryo = HabitLock.cryoToday(c), on = p.getBoolean("reminders", true), none = p.getString("widget", "[]").trim().length() <= 2;
        int ticks = ticks(c);
        for (int id : new int[] {ID, LOCK_ID, LAST_ID}) {
            JSONArray a = up.optJSONArray("" + id);
            if (a == null) continue;
            int until = a.optInt(4, ALWAYS);
            boolean gone = !on || until == EMPTY && !none || until >= 0 && ticks > until || until == CRYO && cryo;
            if (id == LOCK_ID) {
                boolean moved = Math.abs(a.optLong(3) - todayAt(p.getInt("lockFrom", 16 * 60), now)) > 2 * MIN;
                gone |= cryo || !locksToday(c) || moved;
                if (moved) p.edit().remove("reminderSent2").apply(); // (it comes again before the new time)
            }
            if (!gone) continue;
            clear(c, nm, id);
            up.remove("" + id);
        }
        p.edit().putString("cardsUp", up.toString()).apply();
        NotoHold.look(); // (how many habits are left)
    }

    /** Takes away the cards whose time is over. One that nobody has seen yet is shown as soon as someone looks at the
     *  phone, and only then its time starts */
    private static void timeUp(Context c, NotificationManager nm, long now) {
        JSONObject up = upNow(c), keep = new JSONObject();
        if (up.length() == 0) return;
        java.util.Map<Integer, Notification> there = new java.util.HashMap<>();
        boolean known = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M;
        if (known) try { for (android.service.notification.StatusBarNotification n : nm.getActiveNotifications()) there.put(n.getId(), n.getNotification()); } catch (Exception e) { known = false; }
        boolean looking = NotoPopup.free(c) && !AppIcon.appVisible;
        int show = 0;       // one at a time: the one that matters most, else the latest
        double most = -1;
        for (java.util.Iterator<String> i = up.keys(); i.hasNext();) {
            String k = i.next();
            JSONArray a = up.optJSONArray(k);
            if (a == null) continue;
            int id = Integer.parseInt(k);
            long end = a.optLong(0), stays = a.optLong(1), since = a.optLong(2), latest = a.optLong(3);
            if (known && !there.containsKey(id) && now - since > 5000) continue; // swiped away, or opened
            if (end == 0 && looking && now < latest) {
                end = ends(now, stays, latest);
                double v = (stays > 0 ? 2 : now - since < 90 * MIN ? 1 : -2) + since / 1e13; // (an old ordinary one just waits in the list)
                if (there.get(id) != null && v > most) { most = v; show = id; }
            }
            if (end > 0 && now >= end || now >= latest) { clear(c, nm, id); continue; }
            try { keep.put(k, new JSONArray().put(end).put(stays).put(since).put(latest).put(a.optInt(4, ALWAYS))); } catch (Exception ignored) { /* can't be */ }
        }
        HabitLock.prefs(c).edit().putString("cardsUp", keep.toString()).apply();
        for (java.util.Iterator<String> i = keep.keys(); i.hasNext();) { JSONArray a = keep.optJSONArray(i.next()); if (a != null && a.optLong(0) == 0) { watch(c); break; } }
        if (show == 0) return;
        final int id = show;
        final Notification n = there.get(id);
        Diag.log(c, "seen now: " + id);
        if (popsUp(c, CHANNEL)) onMain(() -> { // the first thing you see
            if (NotoPopup.show(c, id, n, c.getPackageManager().getLaunchIntentForPackage(c.getPackageName()), 9000)) return;
            if (id == LOCK_ID && NotoHold.start(c, id, CHANNEL)) return;
            try { nm.notify(id, n); } catch (Exception ignored) { /* notifications turned off */ } // (the phone pops it up its own way)
        });
    }

    private static android.content.BroadcastReceiver watching;
    /** One is waiting to be seen: look at the very moment the phone is unlocked (if the phone lets Noto live; else within minutes) */
    private static synchronized void watch(Context context) {
        HabitLock.lookSoon(context.getApplicationContext()); // (newer phones tell a sleeping app about an unlock only much later)
        if (watching != null) return;
        final Context c = context.getApplicationContext();
        watching = new android.content.BroadcastReceiver() {
            @Override public void onReceive(Context x, Intent i) {
                try { c.unregisterReceiver(this); } catch (Exception ignored) { /* never registered */ }
                watching = null;
                new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> HabitLock.refresh(c), 1200); // (the home screen first)
            }
        };
        try { c.registerReceiver(watching, new android.content.IntentFilter(Intent.ACTION_USER_PRESENT)); } catch (Exception e) { watching = null; }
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
        String title = NotoNudge.discreet(short_(hs)), time = clock(hs.get(0).at); // (it also shows over the lock screen)
        String text = time + (title.equals("Your habit") || !NotoNudge.open(nudgeOf(hs)) ? "" : nudgeOf(hs));
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        Intent full = new Intent(c, AlarmActivity.class)
            .putExtra("id", hs.get(0).id).putExtra("title", title).putExtra("text", text).putExtra("time", time).putExtra("snooze", again)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION);
        PendingIntent screen = PendingIntent.getActivity(c, 7341, full, flags);
        NotoCard.Face alarm = new NotoCard.Face("onright", "alarm", title);
        alarm.sub = text;
        Notification.Builder b = NotoCard.draw(c, builder(c, ALARM_CHANNEL), alarm)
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
        if (nm != null) clear(c, nm, ALARM_ID);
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

    /** At a habit's own time: its own words when it has some, else a line for the moment */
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
        NotoCard.Face f = new NotoCard.Face(msg, n);
        f.habit = h;
        f.habits = idsOf(hs);
        if (hs.size() > 1 && !f.head.equals("Your habit") && f.head.length() <= 18) f.head += " +" + (hs.size() - 1);
        String mine = h.nudge.trim();
        if (slot == NotoNudge.Slot.OWN && !mine.isEmpty() && mine.length() <= 62 && NotoNudge.open(mine) && !f.head.equals("Your habit")) f.sub = mine;
        stay(c, nm, id, f, 0, latest(c, slot), false, ALWAYS);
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
                if (ids != null && (!HabitLock.today().equals(e.getString("day")) || pick(c, ids).isEmpty())) clear(c, nm, n.getId());
            }
        } catch (Exception ignored) { /* they go when they're tapped */ }
    }

    /** 30 minutes before the lock: a countdown to it */
    private static void lockNote(Context c, NotificationManager nm) {
        SharedPreferences p = HabitLock.prefs(c);
        long now = System.currentTimeMillis(), lockAt = todayAt(p.getInt("lockFrom", 16 * 60), now) - 5000;
        if (NotoWidget.owed(c).isEmpty()) return;
        NotoNudge n = NotoWidget.day(c, new NotoNudge());
        n.today = dayNumber();
        readLog(p, n);
        NotoNudge.Msg msg = n.pick(NotoNudge.Slot.SOON);
        n.sent(msg);
        writeLog(p, n);
        NotoCard.Face f = new NotoCard.Face(msg, n);
        f.countdown = Math.max(MIN, lockAt - now);
        Diag.log(c, "reminder: apps lock soon");
        stay(c, nm, LOCK_ID, f, f.countdown, Math.max(now + MIN, lockAt), true, ALWAYS);
    }

    /** One card on its own, to see how they arrive */
    static synchronized void show(Context c, String scene) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if ("widget".equals(scene)) { NotoWidget.picture(c); return; }
        clear(c, nm, TRY_ID);
        NotoNudge n = NotoWidget.day(c, new NotoNudge());
        n.today = dayNumber() + n.now; // (another line every time)
        NotoNudge.Msg m = null;
        List<NotoWidget.Habit> all = NotoWidget.habits(c), open = NotoWidget.owed(c);
        if ("fix".equals(scene)) m = n.pick(NotoNudge.Slot.FIX); // what it says while a phone setting is off
        else if ("habit".equals(scene) && !all.isEmpty()) { NotoWidget.about(n, all.get(0)); m = n.pick(NotoNudge.Slot.OWN); }
        else if (n.total > 0 && !n.allDone) {
            if (!open.isEmpty()) NotoWidget.about(n, open.get(0));
            NotoNudge.Log l = new NotoNudge.Log();
            l.last = (int) n.today;
            n.log.put("habit", l); // (a line about you)
            m = n.pick(n.now < 12 * 60 ? NotoNudge.Slot.START : n.now < 17 * 60 ? NotoNudge.Slot.MID : n.now < 21 * 60 ? NotoNudge.Slot.EVE : NotoNudge.Slot.LAST);
        }
        NotoCard.Face f = m == null ? new NotoCard.Face("viewtop", n.now < 18 * 60 ? "pines" : "night", "You said you would.") : new NotoCard.Face(m, n);
        if (m != null && m.habit) f.habit = all.get(0);
        String[] as = scene == null ? new String[0] : scene.split(":"); // "design:picture:words", for looking at one of them
        if ("lock".equals(scene)) { f = new NotoCard.Face(new String[] {"lockring", "lockink", "lockorange"}[(int) (n.today % 3)], "ring", "until your apps lock"); f.countdown = 30 * MIN; }
        else if (as.length > 1) {
            f.design = as[0]; f.scene = as[1];
            if (as.length > 2) { String[] say = as[2].replace('_', ' ').split("~"); f.head = say[0]; f.sub = say.length > 1 ? say[1] : ""; }
            if (!as[1].equals("habit")) f.habit = null; else if (!all.isEmpty()) f.habit = all.get(0);
            if (as[0].startsWith("lock")) f.countdown = 30 * MIN;
            if (f.total < 2) { f.total = 4; f.done = 3; }
            if (f.streak < 1) f.streak = 12;
        } else if (scene != null && NotoScenes.of(scene) != null) { f.scene = scene; f.design = NotoScenes.of(scene)[1].startsWith("art_") ? "viewtop" : "onright"; }
        stay(c, nm, TRY_ID, f, 2 * MIN, System.currentTimeMillis() + 10 * MIN, false, ALWAYS);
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

    static Notification.Builder builder(Context c, String channel) {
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
            String channel = CHANNEL;
            if (popsUp(c, CHANNEL) && NotoPopup.show(c, id, b.build(), c.getPackageManager().getLaunchIntentForPackage(c.getPackageName()), 9000)) b.setChannelId(channel = SHOWN);
            if (id == LOCK_ID && NotoHold.start(c, id, channel)) return;
            try { nm.notify(id, b.build()); } catch (Exception e) { Diag.log(c, "not sent: " + e.getClass().getSimpleName()); }
        });
    }

    /** Takes a notification away, with its card if that's still on the screen */
    private static void clear(Context c, NotificationManager nm, int id) {
        NotoHold.stop(c, id);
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
