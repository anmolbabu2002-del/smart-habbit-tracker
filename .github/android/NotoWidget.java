package com.anmoljha.ultradian;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.StrikethroughSpan;
import android.view.View;
import android.widget.RemoteViews;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Home-screen widget: a line from Noto about right now (NotoLine), with the face and colour of the app's icon (NotoMood),
 * the streak and the week so far, the day's progress, and every habit, the one for this moment first. Tick habits are
 * ticked right here, also before the app was opened today; photo habits open the app's camera. Ticks made here are kept in "widgetTicks" until the app next
 * opens and records them properly (streaks, celebration). Data comes from what the web app last
 * sent to Habit Lock ("widget": id, name, color, photo, done).
 */
public class NotoWidget extends AppWidgetProvider {
    static final String ACTION_TICK = "com.anmoljha.ultradian.WIDGET_TICK";

    @Override
    public void onUpdate(Context c, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) mgr.updateAppWidget(id, build(c, id));
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) mgr.notifyAppWidgetViewDataChanged(ids, R.id.w_list);
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        super.onReceive(c, intent);
        if (ACTION_TICK.equals(intent.getAction())) tick(c, intent.getStringExtra("id"));
    }

    /** Made wider or narrower: the week only shows when there's room */
    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager mgr, int id, android.os.Bundle o) {
        mgr.updateAppWidget(id, build(c, id));
    }

    /** Redraw every placed widget (no-op when none are on the home screen). */
    static void refreshAll(Context c) {
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(c);
            int[] ids = mgr.getAppWidgetIds(new ComponentName(c, NotoWidget.class));
            if (ids == null || ids.length == 0) return;
            for (int id : ids) mgr.updateAppWidget(id, build(c, id));
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) mgr.notifyAppWidgetViewDataChanged(ids, R.id.w_list);
        } catch (Exception ignored) {
            // the widget keeps its last picture
        }
    }

    // ── data ──

    static final class Habit {
        String id, name, color;
        String who = "";  // who it makes you: "a reader"
        int votes = 0;    // times it was done
        String week = ""; // "1/3" for times-a-week habits
        boolean photo, done, req;
        boolean show = true;     // on today's list
        int at = -1;             // its own time of day (minutes), -1 = none
        boolean added;           // made today
        boolean alarm;           // ring an alarm at that time
        String nudge = "";       // the words for its reminder
        boolean tiny;            // two minutes of it still make sense (app/src/lib/two.ts)
        boolean slip;            // due yesterday and not done
        int times;               // times a week (its upcoming schedule), 0 = not a times-a-week habit
        int last7 = -1;          // every-day habits: done on this many of the last seven days
        int usual = -1;          // when it is mostly done (minutes), -1 = not known
        int[] weak = {};         // weekdays it slips most (0 = Sunday)
        String[] steps = {};     // small first steps, for its reminders
        int[] next;              // its weekdays from tomorrow (0 = Sunday); null = any day // req: counts today (a weekly habit can be on the list without being due yet)
    }

    /** Today's habits as the app last sent them; done flags only count if they're from today */
    /** The Monday (yyyy-MM-dd) of the week a day falls in; "" if it can't be read */
    static String mondayOf(String ymd) {
        try {
            java.text.SimpleDateFormat f = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US);
            java.util.Calendar cal = java.util.Calendar.getInstance();
            cal.setTime(f.parse(ymd));
            int back = (cal.get(java.util.Calendar.DAY_OF_WEEK) + 5) % 7; // Monday 0 ... Sunday 6
            cal.add(java.util.Calendar.DAY_OF_MONTH, -back);
            return f.format(cal.getTime());
        } catch (Exception e) {
            return "";
        }
    }

    static List<Habit> habits(Context c) {
        return habits(c, 0);
    }

    /** The habits on the list some days ahead (0 = today), going by what the app last sent */
    static List<Habit> habits(Context c, int ahead) {
        SharedPreferences p = HabitLock.prefs(c);
        java.util.Calendar on = java.util.Calendar.getInstance();
        try { on.setTime(new java.text.SimpleDateFormat("yyyy-MM-dd HH", java.util.Locale.US).parse(HabitLock.today() + " 12")); } catch (Exception ignored) { /* the phone's own day */ } // the weekday of the day we go by, also when the phone's clock or zone was changed
        on.add(java.util.Calendar.DAY_OF_YEAR, ahead);
        String day = ahead == 0 ? HabitLock.today() : new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).format(on.getTime());
        boolean fresh = day.equals(p.getString("day", ""));
        List<Habit> out = new ArrayList<>();
        try {
            JSONArray a = new JSONArray(p.getString("widget", "[]"));
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                Habit h = new Habit();
                h.id = o.optString("id");
                h.name = o.optString("name");
                h.color = o.optString("color", "orange");
                h.photo = o.optBoolean("photo", false);
                h.done = fresh && o.optBoolean("done", false);
                h.req = o.optBoolean("req", true);
                h.week = o.optString("week", "");
                h.who = o.optString("who", "");
                h.votes = o.optInt("votes", 0);
                h.show = o.optBoolean("show", true);
                h.at = o.optInt("at", -1);
                h.alarm = o.optBoolean("alarm", false);
                if (!fresh) {
                    h.week = o.optString("wk", h.week); // it may go by another schedule from that day on
                    // another day than the one saved: the habit's own time, unless a plan was made for
                    // that day (Reflection: "when tomorrow?" after a slip, with or without an alarm)
                    JSONObject own = o.optJSONObject("own");
                    if (own != null) { h.at = own.optInt("at", -1); h.alarm = own.optBoolean("alarm", false); }
                    JSONObject plans = o.optJSONObject("plans"), plan = plans == null ? null : plans.optJSONObject(day);
                    if (plan != null) { h.at = plan.optInt("at", -1); h.alarm = h.at >= 0 && plan.optBoolean("alarm", false); }
                }
                h.added = fresh && o.optBoolean("added", false);
                h.nudge = o.optString("nudge", "");
                h.times = o.optInt("times", 0);
                h.tiny = o.optBoolean("tiny", false);
                h.usual = o.optInt("usual", -1);
                h.last7 = fresh ? o.optInt("last7", -1) : -1; // (true on the day it was counted)
                JSONArray wk = o.optJSONArray("weak"), st = o.optJSONArray("steps");
                if (wk != null) { h.weak = new int[wk.length()]; for (int k = 0; k < h.weak.length; k++) h.weak[k] = wk.optInt(k, -1); }
                if (st != null) { h.steps = new String[st.length()]; for (int k = 0; k < h.steps.length; k++) h.steps[k] = st.optString(k); }
                JSONArray nd = o.optJSONArray("next");
                if (nd != null) { h.next = new int[nd.length()]; for (int k = 0; k < nd.length(); k++) h.next[k] = nd.optInt(k); }
                h.slip = fresh ? o.optBoolean("slip", false) : slipped(p.getString("day", ""), o, h, on);
                if (fresh) { if (!h.show) continue; }
                else {
                    // a new day and the app not opened yet: work out today from what was saved
                    int wd = on.get(java.util.Calendar.DAY_OF_WEEK) - 1; // 0 = Sunday
                    if (h.next != null) { // certain days: on its days only
                        boolean due = false;
                        for (int d : h.next) if (d == wd) due = true;
                        if (!due) continue;
                        h.req = true;
                    } else if (!h.week.isEmpty()) { // times a week: this week's count carries over; a new week starts at 0
                        String[] nm = h.week.split("/");
                        int doneN = 0, target = h.times;
                        try { doneN = Integer.parseInt(nm[0].trim()); if (target <= 0) target = Integer.parseInt(nm[1].trim()); } catch (Exception ignored) { /* keep defaults */ }
                        if (!mondayOf(p.getString("day", "")).equals(mondayOf(day))) { doneN = 0; if (h.times > 0) target = h.times; }
                        if (target > 0 && doneN >= target) continue; // this week's target is met: off today's list
                        int daysLeft = 7 - ((wd + 6) % 7); // Monday 7 ... Sunday 1
                        h.req = target - doneN >= daysLeft; // due only when it can't wait any longer
                        h.week = doneN + "/" + target;
                    } else h.req = true; // every day
                }
                out.add(h);
            }
        } catch (Exception ignored) {
            // nothing saved yet
        }
        return out;
    }

    /** Was it due the day before this one, and not done? For a day the app hasn't been opened on yet */
    private static boolean slipped(String was, JSONObject o, Habit h, java.util.Calendar on) {
        java.util.Calendar y = (java.util.Calendar) on.clone();
        y.add(java.util.Calendar.DAY_OF_YEAR, -1);
        String yesterday = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).format(y.getTime());
        if (was.isEmpty() || was.compareTo(yesterday) > 0) return false;
        if (was.equals(yesterday)) return o.optBoolean("req", true) && !o.optBoolean("done", false);
        if (h.next == null) return h.times == 0; // every day; a times-a-week habit has no day of its own
        for (int d : h.next) if (d == y.get(java.util.Calendar.DAY_OF_WEEK) - 1) return true;
        return false;
    }

    /** Tick a habit from the home screen (tick habits only; photo habits need the camera). */
    static void tick(Context c, String id) {
        if (id == null) return;
        if (!NotoNeeds.off(c).isEmpty()) { openApp(c); return; } // paused: the app shows what to turn on
        SharedPreferences p = HabitLock.prefs(c);
        String today = HabitLock.today();
        try {
            if (!newDay(c)) { openApp(c); return; }
            JSONArray a = new JSONArray(p.getString("widget", "[]"));
            JSONArray pending = new JSONArray();
            boolean changed = false, old = false;
            int reqCount = 0;
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                if (id.equals(o.optString("id")) && !o.optBoolean("done") && !o.optBoolean("photo")) {
                    o.put("done", true);
                    // "1/3" becomes "2/3"
                    for (String k : new String[] {"week", "wk"}) {
                        String wk = o.optString(k, "");
                        int sl = wk.indexOf('/');
                        if (sl > 0) try { o.put(k, (Integer.parseInt(wk.substring(0, sl)) + 1) + wk.substring(sl)); } catch (Exception ignored) {}
                    }
                    changed = true;
                    old = !o.optBoolean("added");
                }
                if (!o.optBoolean("done") && o.optBoolean("req", true)) pending.put(o.optString("name"));
                if (o.optBoolean("req", true)) reqCount++;
            }
            if (!changed) return;
            JSONArray ticks = new JSONArray(p.getString("widgetTicks", "[]"));
            JSONObject t = new JSONObject();
            t.put("id", id);
            t.put("day", today);
            t.put("at", System.currentTimeMillis());
            ticks.put(t);
            SharedPreferences.Editor e = p.edit()
                .putString("widget", a.toString())
                .putString("pending", pending.toString())
                .putString("widgetTicks", ticks.toString())
                .putString("lastTick", today);
            // the last one due: apps unlock now. With nothing due, anything done wins the day, but a habit made today only starts a streak (lib/streak.ts dayEarned)
            if (pending.length() == 0 && (reqCount > 0 || old || p.getInt("streak", 0) == 0)) e.putString("doneDay", today);
            e.apply();
        } catch (Exception ignored) {
            return;
        }
        HabitLock.refresh(c); // lock, icon mood and every widget
    }

    /** A new day and the app not opened yet: today's list is worked out here (as habits() does) and kept, so the first
     *  tick of the day works from the home screen too. The app takes the ticks, and sends its own list, when it opens. */
    private static boolean newDay(Context c) throws org.json.JSONException {
        SharedPreferences p = HabitLock.prefs(c);
        String today = HabitLock.today(), was = p.getString("day", "");
        if (today.equals(was)) return true;
        JSONArray a = new JSONArray(p.getString("widget", "[]")), pending = new JSONArray();
        if (was.isEmpty() || was.compareTo(today) > 0 || a.length() == 0) return false;
        java.util.Map<String, Habit> on = new java.util.HashMap<>();
        for (Habit h : habits(c)) on.put(h.id, h);
        int due = 0;
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.getJSONObject(i);
            Habit h = on.get(o.optString("id"));
            o.put("slip", h != null && h.slip).put("done", false).put("added", false).put("show", h != null).put("req", h != null && h.req);
            if (h == null) continue;
            o.put("week", h.week).put("wk", h.week).put("at", h.at).put("alarm", h.alarm);
            if (h.req) { due++; pending.put(h.name); }
        }
        HabitLock.Days so = HabitLock.days(c); // the days since are judged here, and kept
        int streak = so.streak;
        // a Cryo spent on the lock screen today is still on its way to the app: not off this count, days() takes it off
        int cryos = so.cryos + (HabitLock.cryoPending(c).contains(today) ? 1 : 0);
        p.edit().putString("weekMarks", week(c)).putInt("cryos", cryos).putString("cryoWeek", HabitLock.weekStart())
            .putInt("streak", streak).putInt("streakIfDone", streak + 1)
            .putInt("peakDays", peakDays(p, today)).putInt("habitCount", due).putString("pending", pending.toString()).putString("allHabits", pending.toString())
            .putString("widget", a.toString()).putString("day", today).apply();
        return true;
    }

    /** Days to the top of the mountain as the app last counted them, one less if that day was finished since */
    private static int peakDays(SharedPreferences p, String today) {
        int days = p.getInt("peakDays", 0);
        String was = p.getString("day", "");
        return days <= 0 || was.isEmpty() ? 0 : today.equals(was) || !was.equals(p.getString("doneDay", "")) ? days : days - 1;
    }

    /** Is anything due on this weekday? (times a week: no day of its own) */
    private static boolean dueOn(JSONArray a, int wd) {
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            JSONArray nd = o == null ? null : o.optJSONArray("next");
            if (o != null && nd == null && o.optInt("times", 0) == 0) return true;
            for (int j = 0; nd != null && j < nd.length(); j++) if (nd.optInt(j) == wd) return true;
        }
        return false;
    }

    /** This week, Monday to Sunday: d done, c saved by a Cryo, x missed, - nothing due, t today, . still to come.
     *  The app sends it; the days since are filled in here */
    static String week(Context c) {
        SharedPreferences p = HabitLock.prefs(c);
        String today = HabitLock.today(), was = p.getString("day", ""), sent = p.getString("weekMarks", ""), monday = mondayOf(today);
        java.util.Map<String, Character> marks = HabitLock.days(c).marks;
        StringBuilder out = new StringBuilder();
        try {
            java.text.SimpleDateFormat f = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US);
            java.util.Calendar cal = java.util.Calendar.getInstance();
            cal.setTime(f.parse(monday));
            boolean same = sent.length() == 7 && monday.equals(mondayOf(was));
            for (int i = 0; i < 7; i++, cal.add(java.util.Calendar.DAY_OF_YEAR, 1)) {
                String d = f.format(cal.getTime());
                int at = d.compareTo(today);
                if (at > 0) out.append('.');
                else if (marks.containsKey(d)) out.append(marks.get(d)); // the days since the app last looked
                else if (at == 0) out.append('t');
                else out.append(same && d.compareTo(was) < 0 ? sent.charAt(i) : '-');
            }
        } catch (Exception e) { return ""; }
        return out.toString();
    }

    /** What today still asks for, the one to start with first. On a day when nothing is due: what could be done anyway */
    static List<Habit> owed(Context c) {
        List<Habit> out = new ArrayList<>(), any = new ArrayList<>();
        boolean due = false;
        for (Habit h : ordered(c)) {
            if (h.req) due = true;
            if (!h.done) (h.req ? out : any).add(h);
        }
        return due ? out : any;
    }

    /** The one that fits this moment comes first: mostly done around now, else the one that slips on this weekday */
    private static void fit(List<Habit> l, int now) {
        int[] usual = new int[l.size()];
        boolean[] weak = new boolean[usual.length];
        int wd = TrustedClock.calendar().get(java.util.Calendar.DAY_OF_WEEK) - 1;
        for (int i = 0; i < usual.length; i++) { usual[i] = l.get(i).usual; for (int w : l.get(i).weak) if (w == wd) weak[i] = true; }
        int k = NotoNudge.choose(now, usual, weak);
        if (k > 0) l.add(0, l.remove(k));
    }

    /** Open habits first (the one for right now on top), then done ones, each in the app's order */
    static List<Habit> ordered(Context c) {
        List<Habit> all = habits(c), order = new ArrayList<>();
        int now = HabitLock.minutesNow();
        List<Habit> later = new ArrayList<>(), any = new ArrayList<>(), week = new ArrayList<>();
        for (Habit h : all) if (!h.done && h.req && h.at >= 0 && h.at <= now) order.add(h); // its time has come
        for (Habit h : all) if (!h.done && h.req && h.at < 0) any.add(h);                   // any time today
        fit(any, now);
        order.addAll(any);
        for (Habit h : all) if (!h.done && h.req && h.at > now) later.add(h);               // later today, soonest first
        java.util.Collections.sort(later, (a, b) -> a.at - b.at);
        order.addAll(later);
        for (Habit h : all) if (!h.done && !h.req) week.add(h);   // this week, any day
        fit(week, now);
        order.addAll(week);
        for (Habit h : all) if (h.done) order.add(h);
        return order;
    }

    /** One row of the list (used by NotoWidgetService) */
    static RemoteViews row(Context c, Habit h) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.noto_widget_row);
        boolean d = h.done;
        if (d && !h.week.isEmpty()) {
            // "Run  2/3", done: crossed out, count kept
            SpannableString s = new SpannableString(h.name + "  " + h.week);
            s.setSpan(new StrikethroughSpan(), 0, h.name.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            v.setTextViewText(R.id.w_name, s);
            v.setTextColor(R.id.w_name, c.getResources().getColor(R.color.widget_done_ink));
        } else if (d) {
            SpannableString s = new SpannableString(h.name);
            s.setSpan(new StrikethroughSpan(), 0, s.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            v.setTextViewText(R.id.w_name, s);
            v.setTextColor(R.id.w_name, c.getResources().getColor(R.color.widget_done_ink));
        } else if (!h.week.isEmpty() || h.at >= 0) {
            // "Run  1/3 · 6:00 PM" with the count and time in a lighter colour
            String more = h.week + (h.at >= 0 ? (h.week.isEmpty() ? "" : " \u00B7 ") + NotoLine.clock(h.at) : "");
            SpannableString s = new SpannableString(h.name + "  " + more);
            s.setSpan(new android.text.style.ForegroundColorSpan(c.getResources().getColor(R.color.widget_soft)), h.name.length(), s.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            v.setTextViewText(R.id.w_name, s);
            v.setTextColor(R.id.w_name, c.getResources().getColor(R.color.widget_ink));
        } else {
            v.setTextViewText(R.id.w_name, h.name);
            v.setTextColor(R.id.w_name, c.getResources().getColor(R.color.widget_ink));
        }
        android.graphics.Bitmap pic = HabitReminders.habitIcon(c, h); // the same icon as in the app
        v.setViewVisibility(R.id.w_icon, pic == null ? View.GONE : View.VISIBLE);
        if (pic != null) v.setImageViewBitmap(R.id.w_icon, pic);
        v.setInt(R.id.w_icon, "setImageAlpha", d ? 130 : 255);
        v.setInt(R.id.w_row, "setBackgroundResource", d ? R.drawable.widget_row_done : rowBg(h.color));
        v.setImageViewResource(R.id.w_btn, d ? R.drawable.widget_btn_done : h.photo ? camBtn(h.color) : tickBtn(h.color));
        // what a tap does: WidgetActionActivity reads these
        Intent fill = new Intent().putExtra("id", h.id).putExtra("action", d ? "open" : h.photo ? "prove" : "tick");
        v.setOnClickFillInIntent(R.id.w_item, fill);
        return v;
    }

    private static String dayBefore(String ymd) {
        try {
            java.text.SimpleDateFormat f = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US);
            java.util.Calendar x = java.util.Calendar.getInstance();
            x.setTime(f.parse(ymd));
            x.add(java.util.Calendar.DAY_OF_YEAR, -1);
            return f.format(x.getTime());
        } catch (Exception e) { return ""; }
    }
    /** -1 when one of them isn't known */
    private static int daysBetween(String from, String to) {
        try {
            java.text.SimpleDateFormat f = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US);
            return (int) Math.max(0, Math.round((f.parse(to).getTime() - f.parse(from).getTime()) / 86_400_000.0));
        } catch (Exception e) { return -1; }
    }

    /** How today stands (NotoDay): one answer for the widget's line, the app icon and the notifications */
    static <T extends NotoDay> T day(Context c, T d) {
        SharedPreferences p = HabitLock.prefs(c);
        String today = HabitLock.today();
        java.util.Calendar cal = TrustedClock.calendar();
        for (Habit h : habits(c)) if (h.req) { d.total++; if (h.done) d.done++; } // only habits due today count
        d.now = HabitLock.minutesNow();
        d.day = cal.get(java.util.Calendar.DAY_OF_YEAR);
        d.weekday = cal.get(java.util.Calendar.DAY_OF_WEEK) - 1;
        d.none = p.getString("widget", "[]").trim().length() <= 2; // no habits at all (not: none today)
        d.allDone = today.equals(p.getString("doneDay", "")) || d.total > 0 && d.done == d.total;
        if (d.allDone) d.done = d.total;
        List<Habit> owed = d.allDone ? new ArrayList<>() : owed(c);
        if (d.total == 0) d.flex = owed.size();
        d.rest = d.total == 0 && d.flex == 0 && !d.allDone;
        d.cryo = HabitLock.cryoToday(c);
        d.lockOn = p.getBoolean("enabled", false);
        d.lockFrom = p.getInt("lockFrom", 16 * 60);
        d.lockUntil = p.getInt("lockUntil", 21 * 60);
        d.streak = d.allDone && today.equals(p.getString("day", "")) ? p.getInt("streakIfDone", p.getInt("streak", 0)) : HabitLock.streak(c);
        d.cryos = HabitLock.cryosLeft(c);
        d.ends = HabitLock.streakEndsTonight(c);
        List<String> needs = NotoNeeds.off(c);
        d.off = needs.size();
        if (d.off > 0) d.offName = NotoNeeds.name(needs.get(0));
        long since = p.getLong("emptySince", 0);
        if (d.none && since > 0) {
            java.util.Calendar was = java.util.Calendar.getInstance(), is = java.util.Calendar.getInstance();
            was.setTimeInMillis(since);
            d.emptyMin = (int) Math.max(0, (is.getTimeInMillis() - since) / 60000);
            for (java.util.Calendar x : new java.util.Calendar[] {was, is}) { x.set(java.util.Calendar.HOUR_OF_DAY, 12); x.set(java.util.Calendar.MINUTE, 0); x.set(java.util.Calendar.SECOND, 0); x.set(java.util.Calendar.MILLISECOND, 0); }
            d.emptyDays = (int) Math.max(0, Math.round((is.getTimeInMillis() - was.getTimeInMillis()) / 86_400_000.0));
        }
        d.quiet = quiet(c, today);
        d.best = Math.max(p.getInt("best", 0), d.streak);
        d.tinyDays = tinyDays(p, today).size();
        // (d.off, d.cryo and the rest are known by now) the first open habit a hard day makes small
        for (Habit h : owed) { about(d, h); if (d.small()) { d.two = h.name; break; } }
        if (!owed.isEmpty()) about(d, owed.get(0));
        // last night, and how it started
        boolean sentToday = today.equals(p.getString("day", ""));
        String before = dayBefore(today);
        HabitLock.Days kept = HabitLock.days(c);
        Character mark = kept.marks.get(before);
        d.saved = d.streak > 0 && (mark != null ? mark == 'c' : sentToday && "frozen".equals(p.getString("lastNight", "")));
        d.ended = d.streak > 0 ? 0 : before.equals(kept.lostDay) ? kept.lost : sentToday ? p.getInt("lost", 0) : 0;
        d.looked = today.equals(p.getString("openedDay", ""));
        d.gap = d.quiet == 0 ? p.getInt("gap", 0) : 0;
        d.never = p.getBoolean("never", false) && d.done == 0;
        d.age = daysBetween(p.getString("born", ""), today);
        d.clean = sentToday || before.equals(p.getString("day", "")) && before.equals(p.getString("doneDay", "")) ? p.getInt("clean", 0) : 0;
        String top = p.getString("topDay", "");
        d.newPeak = !top.isEmpty() && (top.equals(today) || top.equals(before));
        d.date = cal.get(java.util.Calendar.DAY_OF_MONTH);
        d.month = cal.get(java.util.Calendar.MONTH) + 1;
        d.peak = p.getString("peak", "");
        d.peakDays = peakDays(p, today);
        if (today.equals(p.getString("day", ""))) { d.paceNow = p.getInt("paceNow", -1); d.paceWas = p.getInt("paceWas", -1); }
        return d;
    }

    /** The other evenings this week Noto asked for just two minutes */
    private static List<String> tinyDays(SharedPreferences p, String today) {
        List<String> out = new ArrayList<>();
        for (String d : HabitLock.list(p.getString("tinyDays", "[]"))) if (!d.equals(today) && mondayOf(d).equals(mondayOf(today))) out.add(d);
        return out;
    }

    /** Counts this evening, once "just 2 minutes" is being said (the day after a miss doesn't count: NotoDay.small) */
    static void countSmall(Context c) {
        SharedPreferences p = HabitLock.prefs(c);
        String today = HabitLock.today();
        NotoDay d = day(c, new NotoDay());
        if (d.two.isEmpty()) return;
        for (Habit h : owed(c)) if (h.name.equals(d.two)) { about(d, h); break; }
        List<String> all = tinyDays(p, today);
        if (!d.afterMiss()) all.add(today);
        String s = new JSONArray(all).toString();
        if (!s.equals(p.getString("tinyDays", "[]"))) p.edit().putString("tinyDays", s).apply();
    }

    /** The habit to talk about */
    static void about(NotoDay d, Habit h) {
        d.first = h.name; d.votes = h.votes; d.who = h.who; d.at = h.at; d.slip = h.slip; d.tiny = h.tiny; d.usual = h.at >= 0 ? -1 : h.usual;
        d.last7 = h.last7;
        d.weak = false;
        for (int w : h.weak) if (w == d.weekday) d.weak = true;
        d.step = h.steps.length == 0 ? "" : h.steps[Math.floorMod(d.day, h.steps.length)];
        d.turn = false;
        if (h.next != null && h.next.length > 0 && h.next.length <= 4) for (int w : h.next) if (w == d.weekday) d.turn = true;
        d.weekDone = d.weekGoal = 0;
        int cut = h.week.indexOf('/');
        try { if (cut > 0) { d.weekDone = Integer.parseInt(h.week.substring(0, cut).trim()); d.weekGoal = Integer.parseInt(h.week.substring(cut + 1).trim()); } } catch (NumberFormatException ignored) { /* not known */ }
        d.tight = h.req && !h.done && d.weekGoal > d.weekDone && d.weekGoal - d.weekDone == 7 - (d.weekday + 6) % 7; // (more than that can't be reached any more)
    }

    /** Days in a row before today with something due and nothing ticked (a day off isn't one of them).
     *  With only times-a-week habits no day is due by itself: two days without one are still fine */
    private static int quiet(Context c, String today) {
        String last = HabitLock.prefs(c).getString("lastTick", "");
        if (last.isEmpty() || last.compareTo(today) >= 0) return 0;
        int n = 0;
        try {
            JSONArray a = new JSONArray(HabitLock.prefs(c).getString("widget", "[]"));
            boolean loose = a.length() > 0;
            for (int i = 0; i < a.length(); i++) if (a.getJSONObject(i).optInt("times", 0) == 0) loose = false;
            java.text.SimpleDateFormat f = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US);
            java.util.Calendar cal = java.util.Calendar.getInstance();
            cal.setTime(f.parse(last));
            for (int k = 0; k < 60; k++) {
                cal.add(java.util.Calendar.DAY_OF_YEAR, 1);
                if (f.format(cal.getTime()).compareTo(today) >= 0) break;
                if (loose || dueOn(a, cal.get(java.util.Calendar.DAY_OF_WEEK) - 1)) n++;
            }
            if (loose) n = Math.max(0, n - 2);
        } catch (Exception ignored) { /* not known: not quiet */ }
        return n;
    }

    // ── drawing ──

    private static RemoteViews build(Context c, int widgetId) {
        SharedPreferences p = HabitLock.prefs(c);
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.noto_widget);
        NotoLine say = day(c, new NotoLine());
        boolean none = say.none, allDone = say.allDone;
        int total = say.total, done = say.done, streak = say.streak;

        // Noto wears the same face as the app's icon, on a banner in its colour
        String face = day(c, new NotoMood()).face();
        v.setImageViewResource(R.id.w_art, art(c, "widget_banner_" + face, R.drawable.widget_banner_normal));
        v.setImageViewResource(R.id.w_noto, art(c, "widget_sticker_" + face, R.drawable.widget_sticker_normal));
        // one line from Noto about how the habits stand right now
        v.setTextViewText(R.id.w_head, say.say());
        // shown while the list has no rows: only a day without any may say so (the rows can also just not be there yet)
        List<Habit> list = ordered(c);
        v.setTextViewText(R.id.w_empty, none ? "Tap to add a habit in Noto" : list.isEmpty() ? "Nothing due today" : "Tap to see today’s habits");
        // the streak: its flame form and days; faded until today is done (it isn't extended yet). Without one: the day it starts
        boolean first = streak == 0 && !none && !say.cryo;
        v.setViewVisibility(R.id.w_streak_pill, streak > 0 || first ? View.VISIBLE : View.GONE);
        v.setImageViewResource(R.id.w_flame, FLAMES[stageOf(first ? 1 : streak)]);
        v.setInt(R.id.w_flame, "setImageAlpha", allDone ? 255 : 120);
        v.setTextViewText(R.id.w_streak, first ? "Day 1" : String.valueOf(streak));
        v.setTextColor(R.id.w_streak, allDone ? 0xFFE8660F : 0xFF7D8494);
        // the week so far, when there's room for it
        String week = none ? "" : week(c);
        int wide = AppWidgetManager.getInstance(c).getAppWidgetOptions(widgetId).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250);
        v.setViewVisibility(R.id.w_week, week.length() == 7 && wide >= 236 ? View.VISIBLE : View.GONE);
        for (int i = 0; i < 7 && week.length() == 7; i++) v.setImageViewResource(WEEK[i], dayArt(week.charAt(i)));
        v.setProgressBar(R.id.w_progress, Math.max(total, 1), allDone ? Math.max(total, 1) : done, false);
        v.setOnClickPendingIntent(R.id.w_banner, openIntent(c, null, 7310));

        // every habit, scrolling; taps go to WidgetActionActivity. From Android 12 the rows go along with the widget itself.
        // Before that the phone fetches them from NotoWidgetService, which a battery saver can hold back
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            RemoteViews.RemoteCollectionItems.Builder rows = new RemoteViews.RemoteCollectionItems.Builder().setHasStableIds(true).setViewTypeCount(1);
            for (Habit h : list) rows.addItem(h.id.hashCode(), row(c, h));
            v.setRemoteAdapter(R.id.w_list, rows.build());
        } else {
            Intent svc = new Intent(c, NotoWidgetService.class).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
            svc.setData(Uri.parse("ultradian://widget/" + widgetId));
            v.setRemoteAdapter(R.id.w_list, svc);
        }
        v.setEmptyView(R.id.w_list, R.id.w_empty);
        int mutable = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_MUTABLE : 0;
        Intent tap = new Intent(c, WidgetActionActivity.class);
        v.setPendingIntentTemplate(R.id.w_list, PendingIntent.getActivity(c, 7320, tap, PendingIntent.FLAG_UPDATE_CURRENT | mutable));
        v.setOnClickPendingIntent(R.id.w_empty, openIntent(c, null, 7311));
        return v;
    }

    /** The widget drawn into files/widget.png, the way a home screen does it: for the phone test */
    static void picture(Context c) {
        float dp = c.getResources().getDisplayMetrics().density;
        int w = (int) (300 * dp), y = (int) (82 * dp);
        android.graphics.Bitmap b = android.graphics.Bitmap.createBitmap(w, (int) (200 * dp), android.graphics.Bitmap.Config.ARGB_8888);
        android.graphics.Canvas on = new android.graphics.Canvas(b);
        List<RemoteViews> parts = new ArrayList<>();
        parts.add(null); // the widget itself: see placed()
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) for (Habit h : ordered(c)) parts.add(row(c, h)); // (from Android 12 they are in the widget itself)
        for (int i = 0; i < parts.size(); i++) {
            View v = i == 0 ? placed(c) : parts.get(i).apply(c, new android.widget.FrameLayout(c));
            int wide = i == 0 ? w : w - (int) (16 * dp);
            v.measure(View.MeasureSpec.makeMeasureSpec(wide, View.MeasureSpec.EXACTLY), i == 0 ? View.MeasureSpec.makeMeasureSpec(b.getHeight(), View.MeasureSpec.EXACTLY) : View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED));
            v.layout(0, 0, v.getMeasuredWidth(), v.getMeasuredHeight());
            if (i == 0) { // for the phone test: the rows really in the list
                android.widget.ListView l = v.findViewById(R.id.w_list);
                Diag.log(c, "widget: " + (l.getAdapter() == null ? 0 : l.getAdapter().getCount()) + " rows, without them: " + ((android.widget.TextView) v.findViewById(R.id.w_empty)).getText());
            }
            on.save();
            if (i > 0) { on.translate(8 * dp, y); y += v.getMeasuredHeight(); }
            v.draw(on);
            on.restore();
        }
        try (java.io.FileOutputStream out = new java.io.FileOutputStream(new java.io.File(c.getFilesDir(), "widget.png"))) { b.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, out); } catch (Exception e) { Diag.log(c, "no picture of the widget: " + e); }
    }

    /** For the phone test: the widget as Android itself hands it to a home screen (the test lets the app place its own) */
    private static View placed(Context c) {
        Context app = c.getApplicationContext();
        AppWidgetManager mgr = AppWidgetManager.getInstance(app);
        android.appwidget.AppWidgetHost host = new android.appwidget.AppWidgetHost(app, 77);
        try {
            int id = host.allocateAppWidgetId();
            if (mgr.bindAppWidgetIdIfAllowed(id, new ComponentName(app, NotoWidget.class))) {
                mgr.updateAppWidget(id, build(app, id));
                View v = host.createView(app, id, mgr.getAppWidgetInfo(id));
                Diag.log(c, "widget: placed");
                return v;
            }
        } catch (Exception e) {
            Diag.log(c, "widget: not placed, " + e);
        } finally {
            host.deleteHost();
        }
        android.appwidget.AppWidgetHostView v = new android.appwidget.AppWidgetHostView(app);
        v.updateAppWidget(build(app, 0));
        return v;
    }

    private static final int[] WEEK = {R.id.w_day0, R.id.w_day1, R.id.w_day2, R.id.w_day3, R.id.w_day4, R.id.w_day5, R.id.w_day6};
    private static int dayArt(char d) {
        switch (d) {
            case 'd': return R.drawable.widget_day_done;
            case 'c': return R.drawable.widget_day_cryo;
            case 'x': return R.drawable.widget_day_missed;
            case 't': return R.drawable.widget_day_today;
            case '.': return R.drawable.widget_day_next;
            default: return R.drawable.widget_day_rest;
        }
    }

    private static int art(Context c, String name, int or) {
        int id = c.getResources().getIdentifier(name, "drawable", c.getPackageName());
        return id == 0 ? or : id;
    }

    // the streak's forms (lib/streak.ts STAGES): from these many days on
    private static final int[] STAGE_MIN = {0, 1, 3, 7, 14, 30, 60, 100, 200, 365};
    private static final int[] FLAMES = {R.drawable.widget_flame_0, R.drawable.widget_flame_1, R.drawable.widget_flame_2, R.drawable.widget_flame_3, R.drawable.widget_flame_4,
        R.drawable.widget_flame_5, R.drawable.widget_flame_6, R.drawable.widget_flame_7, R.drawable.widget_flame_8, R.drawable.widget_flame_9};

    static int stageOf(int days) {
        int k = 0;
        for (int i = 0; i < STAGE_MIN.length; i++) if (days >= STAGE_MIN[i]) k = i;
        return k;
    }

    private static int flags() {
        return PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
    }

    /** Open the app; with a habit id it goes straight to that habit's camera. */
    static PendingIntent openIntent(Context c, String proveId, int code) {
        Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        if (open == null) open = new Intent(c, MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        if (proveId != null) {
            open.putExtra(HabitLockPlugin.EXTRA_PROVE, proveId);
            open.setData(Uri.parse("ultradian://prove/" + Uri.encode(proveId)));
        }
        return PendingIntent.getActivity(c, code, open, flags());
    }

    static void openApp(Context c) {
        try { openIntent(c, null, 7312).send(); } catch (Exception ignored) { /* nothing to open */ }
    }

    private static int rowBg(String color) {
        switch (color) {
            case "mint": return R.drawable.widget_row_mint;
            case "blue": return R.drawable.widget_row_blue;
            case "purple": return R.drawable.widget_row_purple;
            case "yellow": return R.drawable.widget_row_yellow;
            case "red": return R.drawable.widget_row_red;
            default: return R.drawable.widget_row_orange;
        }
    }

    private static int tickBtn(String color) {
        switch (color) {
            case "mint": return R.drawable.widget_btn_mint;
            case "blue": return R.drawable.widget_btn_blue;
            case "purple": return R.drawable.widget_btn_purple;
            case "yellow": return R.drawable.widget_btn_yellow;
            case "red": return R.drawable.widget_btn_red;
            default: return R.drawable.widget_btn_orange;
        }
    }

    private static int camBtn(String color) {
        switch (color) {
            case "mint": return R.drawable.widget_cam_mint;
            case "blue": return R.drawable.widget_cam_blue;
            case "purple": return R.drawable.widget_cam_purple;
            case "yellow": return R.drawable.widget_cam_yellow;
            case "red": return R.drawable.widget_cam_red;
            default: return R.drawable.widget_cam_orange;
        }
    }
}
