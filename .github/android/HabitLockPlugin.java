package com.anmoljha.ultradian;

import android.content.Context;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import org.json.JSONArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The web app's handle on Habit Lock: tells Android which habits are open today, checks the
 * two accesses it needs (Usage access, Display over other apps), opens their settings pages,
 * and reports when the lock screen's "Prove it" button opened the app.
 */
@CapacitorPlugin(name = "UltradianHabitLock")
public class HabitLockPlugin extends Plugin {
    static final String EXTRA_OPEN = "com.anmoljha.ultradian.HABIT_LOCK_OPEN";
    static final String EXTRA_PROVE = "com.anmoljha.ultradian.PROVE_HABIT";

    @Override
    public void load() {
        HabitLock.refresh(getContext());
        if (getActivity() != null) checkIntent(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        checkIntent(intent);
    }

    private void checkIntent(Intent intent) {
        if (intent == null) return;
        String prove = intent.getStringExtra(EXTRA_PROVE);
        if (prove != null) {
            // the widget's camera button: open that habit's photo check
            intent.removeExtra(EXTRA_PROVE);
            JSObject d = new JSObject();
            d.put("id", prove);
            notifyListeners("proveHabit", d, true);
        }
        if (!intent.getBooleanExtra(EXTRA_OPEN, false)) return;
        JSObject data = new JSObject();
        data.put("app", intent.getStringExtra("app"));
        intent.removeExtra(EXTRA_OPEN);
        notifyListeners("openHabits", data, true);
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        Context c = getContext();
        JSObject r = new JSObject();
        r.put("usageAccess", HabitLock.hasUsageAccess(c));
        r.put("overlay", HabitLock.canDrawOverlays(c));
        r.put("locked", HabitLock.isLockActive(c));
        r.put("running", HabitLockService.running);
        r.put("popups", HabitReminders.popsUp(c));
        r.put("needs", new JSArray(NotoNeeds.off(c)));
        r.put("two", NotoWidget.day(c, new NotoDay()).two);
        r.put("guard", NotoGuard.on(c));
        r.put("dnd", FocusDnd.granted(c));
        r.put("maker", android.os.Build.MANUFACTURER == null ? "" : android.os.Build.MANUFACTURER.toLowerCase());
        call.resolve(r);
    }

    /** Uninstall protection: Android asks the user itself, and only they can say yes */
    @PluginMethod
    public void guardAsk(PluginCall call) {
        JSObject r = new JSObject();
        r.put("asked", NotoGuard.ask(getActivity()));
        call.resolve(r);
    }

    @PluginMethod
    public void guardOff(PluginCall call) {
        NotoGuard.off(getContext());
        call.resolve();
    }

    /** Saves today's state from the web app and starts or stops the lock to match. */
    @PluginMethod
    public void update(PluginCall call) {
        SharedPreferences.Editor e = HabitLock.prefs(getContext()).edit();
        e.putBoolean("enabled", call.getBoolean("enabled", false));
        e.putInt("lockFrom", call.getInt("lockFrom", 16 * 60));
        e.putInt("lockUntil", call.getInt("lockUntil", 21 * 60));
        e.putInt("habitCount", call.getInt("habitCount", 0));
        String day = call.getString("today", HabitLock.today());
        e.putString("day", day);
        if (call.getBoolean("done", false)) e.putString("doneDay", day);
        else if (day.equals(HabitLock.prefs(getContext()).getString("doneDay", ""))) e.putString("doneDay", "");
        JSArray pending = call.getArray("pending", new JSArray());
        JSArray all = call.getArray("allHabits", new JSArray());
        JSArray blocked = call.getArray("blocked", new JSArray());
        e.putString("pending", pending.toString());
        e.putString("allHabits", all.toString());
        e.putString("blocked", blocked.toString());
        // focus sessions with "Lock social apps" on: locked until this time (epoch ms)
        e.putLong("focusUntil", call.getData().optLong("focusUntil", 0L));
        e.putString("focusLabel", call.getString("focusLabel", ""));
        e.putInt("focusMinutes", call.getInt("focusMinutes", 0));
        e.putBoolean("focusStrict", call.getBoolean("focusStrict", false));
        e.putBoolean("focusPin", call.getBoolean("focusPin", false)); // full lock
        // focus settings: silence notifications (Do Not Disturb), and calls too
        e.putBoolean("focusDnd", call.getBoolean("focusDnd", false));
        e.putBoolean("focusCalls", call.getBoolean("focusCalls", false));
        e.putBoolean("focusAlarms", call.getBoolean("focusAlarms", false));
        e.putBoolean("reminders", call.getBoolean("reminders", true));
        e.putInt("streak", call.getInt("streak", 0));
        e.putInt("streakIfDone", call.getInt("streakIfDone", call.getInt("streak", 0)));
        e.putString("weekMarks", call.getString("weekMarks", "")); // this week at a glance, for the widget
        e.putString("lastTick", call.getString("lastTick", "")); // the last day anything was done (for Noto's fading ink)
        e.putInt("usualAt", call.getInt("usualAt", -1)); // when the first habit is mostly done: the first reminder comes then
        e.putInt("best", call.getInt("best", 0)); // the longest streak so far
        e.putString("peak", call.getString("peak", "")); // the mountain being climbed, and finished days to its top
        e.putInt("peakDays", call.getInt("peakDays", 0));
        e.putInt("paceNow", call.getInt("paceNow", -1)); // habits done this week before today, and by the same day last week
        e.putInt("paceWas", call.getInt("paceWas", -1));
        // last night and the start, for what the notifications say
        e.putString("lastNight", call.getString("lastNight", ""));
        e.putInt("lost", call.getInt("lost", 0)); // the streak that ended last night
        e.putInt("gap", call.getInt("gap", 0)); // just back: days without a tick before
        e.putInt("clean", call.getInt("clean", 0)); // finished days in a row, without a Cryo
        e.putBoolean("never", call.getBoolean("never", false)); // not one tick yet
        e.putString("born", call.getString("born", "")); // the day the first habit was made
        e.putString("topDay", call.getString("topDay", "")); // the day the last mountain was climbed
        e.putInt("cryos", call.getInt("cryos", 0));
        e.putString("cryoWeek", call.getString("cryoWeek", "")); // the week they belong to: 2 new ones every Monday
        e.putString("lockWords", call.getArray("lockWords", new JSArray()).toString()); // why the app waits (lib/lockWords.ts)
        e.putString("lockSmall", call.getArray("lockSmall", new JSArray()).toString()); // the same on a hard day: just two minutes
        String cryoApp = call.getString("cryoDay", "");
        e.putString("cryoDayApp", cryoApp); // the app counted today's Cryo
        if (!cryoApp.isEmpty()) e.putString("cryoDay", cryoApp);
        e.putString("lockApps", call.getArray("lockApps", new JSArray()).toString());
        e.remove("ownLine").remove("why").remove("whyDays").remove("whyOff"); // (the quotes of older versions)
        // the widget's habit list; ticks made on the widget and not yet taken stay ticked
        try {
            JSONArray w = call.getArray("widget", new JSArray());
            org.json.JSONArray ticks = new org.json.JSONArray(HabitLock.prefs(getContext()).getString("widgetTicks", "[]"));
            for (int i = 0; i < w.length(); i++) {
                org.json.JSONObject o = w.getJSONObject(i);
                for (int j = 0; j < ticks.length(); j++) {
                    org.json.JSONObject t = ticks.getJSONObject(j);
                    if (t.optString("id").equals(o.optString("id")) && t.optString("day").equals(day)) o.put("done", true);
                }
            }
            HabitReminders.skipPast(e, HabitLock.prefs(getContext()).getString("widget", "[]"), w, HabitLock.minutesNow());
            e.putString("widget", w.toString());
            // widget ticks the app hasn't taken yet still count (no flicker of the lock meanwhile)
            if (w.length() > 0 && ticks.length() > 0) {
                JSONArray left = new JSONArray();
                int req = 0;
                for (int i = 0; i < w.length(); i++) {
                    org.json.JSONObject o = w.getJSONObject(i);
                    if (!o.optBoolean("req", true)) continue;
                    req++;
                    if (!o.optBoolean("done")) left.put(o.optString("name"));
                }
                e.putString("pending", left.toString());
                if (left.length() == 0 && req > 0) e.putString("doneDay", day);
            }
        } catch (Exception ignored) {
            // keep the old list
        }
        e.apply();
        HabitLock.refresh(getContext());
        FocusPin.soon(0);
        JSObject r = new JSObject();
        r.put("locked", HabitLock.isLockActive(getContext()));
        r.put("needs", new JSArray(NotoNeeds.off(getContext())));
        r.put("two", NotoWidget.day(getContext(), new NotoDay()).two); // "just 2 minutes" of this one, for the bubble on Today
        call.resolve(r);
    }

    /** The phone's page for one of the settings Noto needs, or its own page there ("app") */
    @PluginMethod
    public void openNeed(PluginCall call) {
        JSObject r = new JSObject();
        r.put("opened", NotoNeeds.open(getContext(), call.getString("id", "app")));
        call.resolve(r);
    }

    /** Pictures of the timed habits' icons (drawn by the app) for their reminders and alarms. */
    @PluginMethod
    public void saveHabitArt(PluginCall call) {
        java.io.File dir = new java.io.File(getContext().getFilesDir(), "habit_art");
        if (!dir.exists()) dir.mkdirs();
        try {
            JSONArray icons = call.getArray("icons", new JSArray());
            for (int i = 0; i < icons.length(); i++) {
                org.json.JSONObject o = icons.getJSONObject(i);
                String id = o.optString("id").replaceAll("[^A-Za-z0-9_-]", "");
                if (id.isEmpty()) continue;
                byte[] png = android.util.Base64.decode(o.optString("png"), android.util.Base64.DEFAULT);
                try (java.io.FileOutputStream out = new java.io.FileOutputStream(new java.io.File(dir, id + ".png"))) { out.write(png); }
            }
            // forget pictures of habits that no longer have a time
            java.util.Set<String> keep = new java.util.HashSet<>();
            JSONArray k = call.getArray("keep", new JSArray());
            for (int i = 0; i < k.length(); i++) keep.add(k.optString(i).replaceAll("[^A-Za-z0-9_-]", "") + ".png");
            java.io.File[] files = dir.listFiles();
            if (files != null) for (java.io.File f : files) if (!keep.contains(f.getName())) f.delete();
            NotoWidget.refreshAll(getContext()); // the widget was drawn before these came
        } catch (Exception ex) {
            call.reject("Couldn't save the habit pictures");
            return;
        }
        call.resolve();
    }

    /** One reminder right now, so you can see that they pop up */
    @PluginMethod
    public void tryReminder(PluginCall call) {
        HabitReminders.show(getContext(), call.getString("scene", ""));
        JSObject r = new JSObject();
        r.put("popsUp", HabitReminders.popsUp(getContext()));
        call.resolve(r);
    }

    /** The phone's own page for these pop-ups (some makers keep them off until you allow them there) */
    @PluginMethod
    public void openPopups(PluginCall call) {
        HabitReminders.openPopups(getContext());
        call.resolve();
    }

    /** Can this launcher add the widget for us, and is one on the home screen already? */
    @PluginMethod
    public void widgetStatus(PluginCall call) {
        Context c = getContext();
        android.appwidget.AppWidgetManager m = android.appwidget.AppWidgetManager.getInstance(c);
        JSObject r = new JSObject();
        boolean supported = false;
        int placed = 0;
        try {
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) supported = m.isRequestPinAppWidgetSupported();
            placed = m.getAppWidgetIds(new android.content.ComponentName(c, NotoWidget.class)).length;
        } catch (Exception ignored) {
            // unknown launcher: treat as unsupported
        }
        r.put("supported", supported);
        r.put("placed", placed > 0);
        call.resolve(r);
    }

    /** Ask the launcher to put the widget on the home screen (it shows its own "Add" dialog). */
    @PluginMethod
    public void pinWidget(PluginCall call) {
        Context c = getContext();
        boolean asked = false;
        try {
            android.appwidget.AppWidgetManager m = android.appwidget.AppWidgetManager.getInstance(c);
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O && m.isRequestPinAppWidgetSupported()) {
                asked = m.requestPinAppWidget(new android.content.ComponentName(c, NotoWidget.class), null, null);
            }
        } catch (Exception ignored) {
            // fall through: the app shows how to add it by hand
        }
        JSObject r = new JSObject();
        r.put("asked", asked);
        call.resolve(r);
    }

    /** The days a Cryo was spent on the lock screen while the app was closed: handed to the app once */
    @PluginMethod
    public void takeCryo(PluginCall call) {
        SharedPreferences p = HabitLock.prefs(getContext());
        java.util.List<String> spent = HabitLock.cryoPending(getContext());
        p.edit().putString("cryoPending", "").apply();
        JSObject r = new JSObject();
        r.put("days", new JSArray(spent));
        call.resolve(r);
    }

    /** Ticks made on the home-screen widget since the app last looked (then forgets them). */
    @PluginMethod
    public void takeWidgetTicks(PluginCall call) {
        SharedPreferences p = HabitLock.prefs(getContext());
        String raw = p.getString("widgetTicks", "[]");
        p.edit().putString("widgetTicks", "[]").apply();
        JSObject r = new JSObject();
        try { r.put("ticks", new JSArray(raw)); } catch (Exception ex) { r.put("ticks", new JSArray()); }
        call.resolve(r);
    }

    /** Apps on the phone that can be locked: launchable apps, minus the phone's essentials and Ultradian. */
    @PluginMethod
    public void listApps(PluginCall call) {
        new Thread(() -> {
            Context c = getContext();
            PackageManager pm = c.getPackageManager();
            Set<String> skip = new HashSet<>(HabitLock.ALWAYS_ALLOWED);
            skip.add(c.getPackageName());
            skip.add("com.android.settings");
            skip.add("com.miui.securitycenter");
            try {
                for (ResolveInfo h : pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), 0)) skip.add(h.activityInfo.packageName);
            } catch (Exception ignored) {}
            JSArray out = new JSArray();
            Set<String> seen = new HashSet<>();
            try {
                List<ResolveInfo> ris = pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0);
                for (ResolveInfo ri : ris) {
                    String pkg = ri.activityInfo.packageName;
                    if (skip.contains(pkg) || !seen.add(pkg)) continue;
                    JSObject o = new JSObject();
                    o.put("pkg", pkg);
                    o.put("name", String.valueOf(ri.loadLabel(pm)));
                    try {
                        Drawable d = ri.loadIcon(pm);
                        Bitmap b = Bitmap.createBitmap(72, 72, Bitmap.Config.ARGB_8888);
                        Canvas cv = new Canvas(b);
                        d.setBounds(0, 0, 72, 72);
                        d.draw(cv);
                        ByteArrayOutputStream bo = new ByteArrayOutputStream();
                        b.compress(Bitmap.CompressFormat.PNG, 100, bo);
                        o.put("icon", "data:image/png;base64," + Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP));
                    } catch (Exception ignored) {}
                    out.put(o);
                }
            } catch (Exception ignored) {}
            JSObject r = new JSObject();
            r.put("apps", out);
            call.resolve(r);
        }).start();
    }

    /** Screen time of the given apps: today, and the 7 days before (see UsageReport). */
    @PluginMethod
    public void usage(PluginCall call) {
        Context c = getContext();
        if (!HabitLock.hasUsageAccess(c)) {
            JSObject r = new JSObject();
            r.put("access", false);
            call.resolve(r);
            return;
        }
        JSArray arr = call.getArray("pkgs", new JSArray());
        java.util.List<String> pkgs = new java.util.ArrayList<>();
        for (int i = 0; i < arr.length(); i++) {
            try { pkgs.add(arr.getString(i)); } catch (Exception ignored) { /* skip */ }
        }
        new Thread(() -> {
            try {
                java.util.Map<String, UsageReport.App> data = UsageReport.read(c, pkgs);
                JSObject apps = new JSObject();
                for (java.util.Map.Entry<String, UsageReport.App> en : data.entrySet()) {
                    UsageReport.App a = en.getValue();
                    JSObject o = new JSObject();
                    o.put("today", a.today);
                    JSArray full = new JSArray(), same = new JSArray();
                    for (int i = 0; i < UsageReport.PAST; i++) { full.put(a.full[i]); same.put(a.same[i]); }
                    o.put("full", full);
                    o.put("same", same);
                    apps.put(en.getKey(), o);
                }
                JSObject r = new JSObject();
                r.put("access", true);
                r.put("apps", apps);
                call.resolve(r);
            } catch (Exception ex) {
                call.reject("Couldn't read screen time");
            }
        }).start();
    }

    @PluginMethod
    public void openUsageAccessSettings(PluginCall call) {
        Context c = getContext();
        Intent i = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
        i.setData(Uri.parse("package:" + c.getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            c.startActivity(i);
        } catch (Exception ex) {
            // Some phones only open the general list
            Intent general = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try { c.startActivity(general); } catch (Exception ignored) { call.reject("Couldn't open Usage access settings"); return; }
        }
        call.resolve();
    }

    /** The time the lock trusts (the app follows it, so changing the phone's clock changes nothing) */
    @PluginMethod
    public void clock(PluginCall call) {
        TrustedClock.init(getContext());
        JSObject r = new JSObject();
        r.put("now", TrustedClock.now());
        r.put("offset", TrustedClock.zone().getOffset(TrustedClock.now()) / 60000);
        call.resolve(r);
    }

    /** What Habit Lock saw lately (on-device diagnostics, shown in Settings) */
    @PluginMethod
    public void diag(PluginCall call) {
        JSObject r = new JSObject();
        r.put("log", Diag.read(getContext()));
        call.resolve(r);
    }

    /** The web app drew its first screen: the launch screen can go */
    @PluginMethod
    public void appReady(PluginCall call) {
        MainActivity.webReady = true;
        call.resolve();
    }

    @PluginMethod
    public void openDndSettings(PluginCall call) {
        Context c = getContext();
        Intent i = new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            c.startActivity(i);
        } catch (Exception ex) {
            call.reject("Couldn't open Do Not Disturb access settings");
            return;
        }
        call.resolve();
    }

    @PluginMethod
    public void openOverlaySettings(PluginCall call) {
        Context c = getContext();
        Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + c.getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            c.startActivity(i);
        } catch (Exception ex) {
            call.reject("Couldn't open Display over other apps settings");
            return;
        }
        call.resolve();
    }
}
