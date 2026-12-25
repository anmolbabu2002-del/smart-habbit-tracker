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
 * Home-screen widget: a line from Noto about today (NotoLine) on the banner (orange / red when apps are locked / mint when
 * all done), the day's progress, and up to 3 habits. Tick habits are ticked right here; photo
 * habits open the app's camera. Ticks made here are kept in "widgetTicks" until the app next
 * opens and records them properly (streaks, celebration). Data comes from what the web app last
 * sent to Habit Lock ("widget": id, name, color, photo, done).
 */
public class NotoWidget extends AppWidgetProvider {
    static final String ACTION_TICK = "com.anmoljha.ultradian.WIDGET_TICK";

    @Override
    public void onUpdate(Context c, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) mgr.updateAppWidget(id, build(c, id));
        mgr.notifyAppWidgetViewDataChanged(ids, R.id.w_list);
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        super.onReceive(c, intent);
        if (ACTION_TICK.equals(intent.getAction())) tick(c, intent.getStringExtra("id"));
    }

    /** Redraw every placed widget (no-op when none are on the home screen). */
    static void refreshAll(Context c) {
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(c);
            int[] ids = mgr.getAppWidgetIds(new ComponentName(c, NotoWidget.class));
            if (ids == null || ids.length == 0) return;
            for (int id : ids) mgr.updateAppWidget(id, build(c, id));
            mgr.notifyAppWidgetViewDataChanged(ids, R.id.w_list);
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
        String bud = "", plant = ""; // its garden pictures (assets/public/flora): today's closed bud, and the plant it opens into
        int times;               // times a week (its upcoming schedule), 0 = not a times-a-week habit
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
                    // another day than the one saved: the habit's own time, unless a plan was made for
                    // that day (Reflection: "when tomorrow?" after a slip, with or without an alarm)
                    JSONObject own = o.optJSONObject("own");
                    if (own != null) { h.at = own.optInt("at", -1); h.alarm = own.optBoolean("alarm", false); }
                    JSONObject plans = o.optJSONObject("plans"), plan = plans == null ? null : plans.optJSONObject(day);
                    if (plan != null) { h.at = plan.optInt("at", -1); h.alarm = h.at >= 0 && plan.optBoolean("alarm", false); }
                }
                h.added = fresh && o.optBoolean("added", false);
                h.nudge = o.optString("nudge", "");
                h.bud = o.optString("bud", "");
                h.plant = o.optString("plant", "");
                h.times = o.optInt("times", 0);
                h.usual = o.optInt("usual", -1);
                JSONArray wk = o.optJSONArray("weak"), st = o.optJSONArray("steps");
                if (wk != null) { h.weak = new int[wk.length()]; for (int k = 0; k < h.weak.length; k++) h.weak[k] = wk.optInt(k, -1); }
                if (st != null) { h.steps = new String[st.length()]; for (int k = 0; k < h.steps.length; k++) h.steps[k] = st.optString(k); }
                JSONArray nd = o.optJSONArray("next");
                if (nd != null) { h.next = new int[nd.length()]; for (int k = 0; k < nd.length(); k++) h.next[k] = nd.optInt(k); }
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

    /** Tick a habit from the home screen (tick habits only; photo habits need the camera). */
    static void tick(Context c, String id) {
        if (id == null) return;
        if (!NotoNeeds.off(c).isEmpty()) { openApp(c); return; } // paused: the app shows what to turn on
        SharedPreferences p = HabitLock.prefs(c);
        String today = HabitLock.today();
        if (!today.equals(p.getString("day", ""))) {
            // the app hasn't sent today's list yet: open it instead of guessing
            openApp(c);
            return;
        }
        try {
            JSONArray a = new JSONArray(p.getString("widget", "[]"));
            JSONArray pending = new JSONArray();
            boolean changed = false;
            int reqCount = 0;
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                if (id.equals(o.optString("id")) && !o.optBoolean("done") && !o.optBoolean("photo")) {
                    o.put("done", true);
                    // "1/3" becomes "2/3"
                    String wk = o.optString("week", "");
                    int sl = wk.indexOf('/');
                    if (sl > 0) try { o.put("week", (Integer.parseInt(wk.substring(0, sl)) + 1) + wk.substring(sl)); } catch (Exception ignored) {}
                    changed = true;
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
            if (pending.length() == 0 && reqCount > 0) e.putString("doneDay", today); // last one due: apps unlock now
            e.apply();
        } catch (Exception ignored) {
            return;
        }
        HabitLock.refresh(c); // lock, icon mood and every widget
    }

    /** Open habits first, then done ones, each in the app's order */
    static List<Habit> ordered(Context c) {
        List<Habit> all = habits(c), order = new ArrayList<>();
        int now = HabitLock.minutesNow();
        List<Habit> later = new ArrayList<>();
        for (Habit h : all) if (!h.done && h.req && h.at >= 0 && h.at <= now) order.add(h); // its time has come
        for (Habit h : all) if (!h.done && h.req && h.at < 0) order.add(h);                 // any time today
        for (Habit h : all) if (!h.done && h.req && h.at > now) later.add(h);               // later today, soonest first
        java.util.Collections.sort(later, (a, b) -> a.at - b.at);
        order.addAll(later);
        for (Habit h : all) if (!h.done && !h.req) order.add(h);  // this week, any day
        for (Habit h : all) if (h.done) order.add(h);
        return order;
    }

    /** A small picture of a bud or plant from the app's own files; null if there's none */
    private static android.graphics.Bitmap flora(Context c, String name) {
        if (name.isEmpty()) return null;
        try (java.io.InputStream in = c.getAssets().open("public/flora/" + name + ".webp")) {
            android.graphics.BitmapFactory.Options o = new android.graphics.BitmapFactory.Options();
            o.inSampleSize = 4; // 80 x 104: sharp enough at this size, and light to send to the home screen
            return android.graphics.BitmapFactory.decodeStream(in, null, o);
        } catch (Exception e) {
            return null;
        }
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
        // the garden's bud, closed until the habit is ticked, then the plant that came out of it
        android.graphics.Bitmap pic = flora(c, d ? h.plant : h.bud);
        v.setViewVisibility(R.id.w_plant, pic == null ? View.GONE : View.VISIBLE);
        if (pic != null) v.setImageViewBitmap(R.id.w_plant, pic);
        v.setInt(R.id.w_row, "setBackgroundResource", d ? R.drawable.widget_row_done : rowBg(h.color));
        v.setImageViewResource(R.id.w_btn, d ? R.drawable.widget_btn_done : h.photo ? camBtn(h.color) : tickBtn(h.color));
        // what a tap does: WidgetActionActivity reads these
        Intent fill = new Intent().putExtra("id", h.id).putExtra("action", d ? "open" : h.photo ? "prove" : "tick");
        v.setOnClickFillInIntent(R.id.w_item, fill);
        return v;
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
        d.rest = d.total == 0;
        d.allDone = d.total > 0 && (d.done == d.total || today.equals(p.getString("doneDay", "")));
        if (d.allDone) d.done = d.total;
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
        for (Habit h : ordered(c)) if (!h.done && h.req) { d.first = h.name; d.votes = h.votes; d.who = h.who; d.at = h.at; break; }
        // the mountain: days to its top as the app last counted them, one less if that day was finished since
        d.peak = p.getString("peak", "");
        int days = p.getInt("peakDays", 0);
        String was = p.getString("day", "");
        d.peakDays = days <= 0 || was.isEmpty() ? 0 : today.equals(was) || !was.equals(p.getString("doneDay", "")) ? days : days - 1;
        return d;
    }

    /** Days in a row before today with something due and nothing ticked (a day off isn't one of them) */
    private static int quiet(Context c, String today) {
        String last = HabitLock.prefs(c).getString("lastTick", "");
        if (last.isEmpty() || last.compareTo(today) >= 0) return 0;
        int n = 0;
        try {
            JSONArray a = new JSONArray(HabitLock.prefs(c).getString("widget", "[]"));
            java.text.SimpleDateFormat f = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US);
            java.util.Calendar cal = java.util.Calendar.getInstance();
            cal.setTime(f.parse(last));
            for (int k = 0; k < 60; k++) {
                cal.add(java.util.Calendar.DAY_OF_YEAR, 1);
                if (f.format(cal.getTime()).compareTo(today) >= 0) break;
                int wd = cal.get(java.util.Calendar.DAY_OF_WEEK) - 1;
                boolean due = false;
                for (int i = 0; i < a.length() && !due; i++) {
                    JSONObject o = a.getJSONObject(i);
                    JSONArray nd = o.optJSONArray("next");
                    if (nd == null) due = o.optInt("times", 0) == 0; // every day (times a week: no day of its own)
                    else for (int j = 0; j < nd.length(); j++) if (nd.optInt(j) == wd) due = true;
                }
                if (due) n++;
            }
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
        String mood = allDone ? "done" : (total > done && say.now >= say.lockFrom && !say.cryo) ? "risk" : "normal";

        // banner
        v.setImageViewResource(R.id.w_art, "done".equals(mood) ? R.drawable.widget_banner_done : "risk".equals(mood) ? R.drawable.widget_banner_risk : R.drawable.widget_banner_normal);
        v.setImageViewResource(R.id.w_noto, "done".equals(mood) ? R.drawable.widget_sticker_done : "risk".equals(mood) ? R.drawable.widget_sticker_risk : R.drawable.widget_sticker_normal);
        // one line from Noto about how the habits stand right now
        v.setTextViewText(R.id.w_head, say.say());
        v.setTextViewText(R.id.w_empty, none ? "Tap to add a habit in Noto" : "Nothing due today");
        // the streak: its flame form and days; faded until today is done (it isn't extended yet)
        if (streak > 0) {
            v.setViewVisibility(R.id.w_streak_pill, View.VISIBLE);
            v.setImageViewResource(R.id.w_flame, FLAMES[stageOf(streak)]);
            v.setInt(R.id.w_flame, "setImageAlpha", allDone ? 255 : 120);
            v.setTextViewText(R.id.w_streak, String.valueOf(streak));
            v.setTextColor(R.id.w_streak, allDone ? 0xFFE8660F : 0xFF9AA0AD);
        } else v.setViewVisibility(R.id.w_streak_pill, View.GONE);
        v.setProgressBar(R.id.w_progress, Math.max(total, 1), done, false);
        v.setOnClickPendingIntent(R.id.w_banner, openIntent(c, null, 7310));

        // every habit, scrolling: rows come from NotoWidgetService; taps go to WidgetActionActivity
        Intent svc = new Intent(c, NotoWidgetService.class).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
        svc.setData(Uri.parse("ultradian://widget/" + widgetId));
        v.setRemoteAdapter(R.id.w_list, svc);
        v.setEmptyView(R.id.w_list, R.id.w_empty);
        int mutable = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_MUTABLE : 0;
        Intent tap = new Intent(c, WidgetActionActivity.class);
        v.setPendingIntentTemplate(R.id.w_list, PendingIntent.getActivity(c, 7320, tap, PendingIntent.FLAG_UPDATE_CURRENT | mutable));
        v.setOnClickPendingIntent(R.id.w_empty, openIntent(c, null, 7311));
        return v;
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
