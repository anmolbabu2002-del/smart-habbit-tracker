package com.anmoljha.ultradian;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Runs only while Habit Lock is on (from 4 PM until today's habits are done). About twice a
 * second it asks Android which app is in front (Usage access); if it's one of the blocked
 * apps, it covers it with a full-screen lock (Display over other apps). Nothing is stored
 * or sent: it only compares the app's package name with the blocked list.
 */
public class HabitLockService extends Service {
    static volatile boolean running = false;

    private static final String CHANNEL = "habit_lock";
    private static final int NOTIFICATION_ID = 7302;
    private static final long TICK_MS = 250;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private WindowManager windowManager;
    private View overlay;
    private String overlayPackage;
    private String foreground = "";
    private long lastQuery = 0;
    private long foregroundAt = 0;         // when the app in front was opened (event time)
    private long seenEventAt = 0;          // the newest open event already handled
    private long reassertUntil = 0;        // after a gesture: put the lock screen back on top until then
    private long lastAdded = 0;
    private String stuck = null;            // the locked app the lock screen is holding
    private long stuckSince = 0;            // when it started holding it
    private long stuckOpenedAt = 0;         // that app's latest "opened" event
    private java.util.Set<String> homes = null;
    /** Each activity's last lifecycle event: "pkg/class" -> {event type, time} */
    private final Map<String, long[]> activities = new HashMap<>();
    /** When the lock screen's own buttons sent the user away (the app's "stopped" can come late) */
    private long sentAwayAt = 0;
    private long lastNotified = 0;
    /** We're stopping on purpose (nothing to lock), not being killed */
    private boolean stopping = false;

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            step();
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        windowManager = (WindowManager) getSystemService(Context.WINDOW_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Habit Lock", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Shown while social apps are locked until your habits are done");
            ch.setShowBadge(false);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        stopping = false;
        Notification n = buildNotification();
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(NOTIFICATION_ID, n);
        }
        lastNotified = System.currentTimeMillis();
        if (!running) {
            running = true;
            lastQuery = 0;
            handler.post(tick);
        }
        return START_STICKY;
    }

    private void step() {
        FocusDnd.sync(this);
        if (!HabitLock.isLockActive(this)) {
            stopEverything();
            HabitLock.scheduleNext(this);
            return;
        }
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm != null && !pm.isInteractive()) {
            hideOverlay();
            handler.postDelayed(tick, 2000);
            return;
        }
        String fg = currentForeground();
        // any new open event (a swipe home, recents, sliding back): put the lock screen back on top a
        // few times over the next 2.5 s, since some phones hide floating windows during gestures
        if (foregroundAt != seenEventAt) { seenEventAt = foregroundAt; reassertUntil = System.currentTimeMillis() + 2500; }
        // a "this app is in front" from before a lock-screen button was tapped is stale
        boolean fgFresh = foregroundAt >= sentAwayAt;
        String target = null;
        if (fgFresh && HabitLock.shouldBlock(this, fg)) {
            target = fg;
            if (!fg.equals(stuck)) { stuck = fg; stuckSince = System.currentTimeMillis(); }
            stuckOpenedAt = Math.max(stuckOpenedAt, foregroundAt);
        } else if (stuck != null) {
            // The lock screen stays until there's a clear reason to take it down. The home screen
            // or a swipe gesture is never one: during a half swipe some phones log "home opened"
            // but never log the locked app opening again, so going by events alone left it open.
            String why = !HabitLock.shouldBlock(this, stuck) ? "lock over"
                : sentAwayAt >= stuckSince ? "button tapped"
                : getPackageName().equals(fg) ? "Ultradian opened"
                : (!isHome(fg) && foregroundAt > stuckOpenedAt) ? Diag.shortName(fg) + " opened"
                : null;
            if (why != null) { Diag.log(this, "released " + Diag.shortName(stuck) + ": " + why); stuck = null; stuckOpenedAt = 0; }
            else target = stuck;
        }
        // (no other way back: a locked app is held above; anything else in front stays open)
        String was = overlayPackage;
        if (target != null) showOverlay(target);
        else hideOverlay();
        if (target == null ? was != null : !target.equals(was))
            Diag.log(this, target != null ? "LOCK UP for " + Diag.shortName(target) + " (in front: " + Diag.shortName(fg) + ")" : "lock down (in front: " + Diag.shortName(fg) + ")");
        if (System.currentTimeMillis() - lastNotified > 60_000) {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(NOTIFICATION_ID, buildNotification());
            lastNotified = System.currentTimeMillis();
        }
        handler.postDelayed(tick, TICK_MS);
    }

    /**
     * The app in front, from usage events: always the last 10 minutes, taking the newest one by
     * time. Some phones (Xiaomi and others) write these events seconds late, and a late event must
     * still count (reading only "new since last time" missed them, so reopening a locked app from
     * recent apps or the home screen slipped through).
     */
    private String currentForeground() {
        UsageStatsManager usm = (UsageStatsManager) getSystemService(Context.USAGE_STATS_SERVICE);
        if (usm == null) return foreground;
        Set<String> blockedNow = HabitLock.blocked(this);
        long now = System.currentTimeMillis();
        UsageEvents events;
        long span = (lastQuery == 0 ? 60 : 10) * 60 * 1000L; // first look after (re)starting: the last hour
        try { events = usm.queryEvents(now - span, now + 1000); } catch (Exception ex) { return foreground; }
        UsageEvents.Event e = new UsageEvents.Event();
        long newest = -1;
        String pkg = null;
        while (events != null && events.hasNextEvent()) {
            events.getNextEvent(e);
            int type = e.getEventType();
            if (type == 1 && e.getTimeStamp() >= newest) { // ACTIVITY_RESUMED / MOVE_TO_FOREGROUND
                newest = e.getTimeStamp();
                pkg = e.getPackageName();
            }
            if (type == 1 || type == 2 || type == 23) { // resumed, paused, stopped
                String key = e.getPackageName() + "/" + e.getClassName();
                long[] last = activities.get(key);
                if (last == null || e.getTimeStamp() >= last[1]) {
                    if ((last == null || last[0] != type || last[1] != e.getTimeStamp()) && (blockedNow.contains(e.getPackageName()) || e.getPackageName().contains("home") || e.getPackageName().contains("launcher")))
                        Diag.log(this, Diag.shortName(e.getPackageName()) + " " + (type == 1 ? "opened" : type == 2 ? "paused" : "closed") + " at " + new java.text.SimpleDateFormat("HH:mm:ss", java.util.Locale.US).format(new java.util.Date(e.getTimeStamp())) + (now - e.getTimeStamp() > 3000 ? " (written " + ((now - e.getTimeStamp()) / 1000) + " s late)" : ""));
                    activities.put(key, new long[] { type, e.getTimeStamp() });
                }
            } else if (type == 26 || type == 27) { // phone shut down / started: nothing is open any more
                activities.clear();
            }
        }
        // forget activities that closed long ago
        for (Iterator<long[]> it = activities.values().iterator(); it.hasNext();) {
            long[] v = it.next();
            if (v[0] == 23 && now - v[1] > span) it.remove();
        }
        if (pkg != null) { foreground = pkg; foregroundAt = newest; }
        lastQuery = now;
        return foreground;
    }

    /**
     * A blocked app that never really left the screen. Half a swipe to the home screen and back
     * makes the phone log "home screen opened", but the app itself never gets "stopped" (Android
     * logs that only once you've truly left). So an app counts as open until it is stopped.
     */
    private String stillOpenBlocked() {
        Set<String> blocked = HabitLock.blocked(this);
        String best = null;
        long bestTime = -1;
        for (Map.Entry<String, long[]> en : activities.entrySet()) {
            long[] v = en.getValue();
            // before Android 10 there is no "stopped", so "paused" means it left
            boolean open = v[0] == 1 || (v[0] == 2 && Build.VERSION.SDK_INT >= 29);
            if (!open || v[1] < sentAwayAt) continue;
            String p = en.getKey().substring(0, en.getKey().indexOf('/'));
            if (!blocked.contains(p) || !HabitLock.shouldBlock(this, p)) continue;
            if (v[1] > bestTime) { bestTime = v[1]; best = p; }
        }
        return best;
    }

    /** The home screen, recents or the system UI (not "another app") */
    private boolean isHome(String pkg) {
        if (pkg == null || pkg.isEmpty() || "com.android.systemui".equals(pkg) || pkg.contains("launcher")) return true;
        if (homes == null) {
            homes = new java.util.HashSet<>();
            try {
                for (android.content.pm.ResolveInfo r : getPackageManager().queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), 0)) homes.add(r.activityInfo.packageName);
            } catch (Exception ignored) {}
        }
        return homes.contains(pkg);
    }

    private String appName(String pkg) {
        try {
            PackageManager pm = getPackageManager();
            ApplicationInfo info = pm.getApplicationInfo(pkg, 0);
            return String.valueOf(pm.getApplicationLabel(info));
        } catch (Exception e) {
            if (pkg.contains("instagram")) return "Instagram";
            if (pkg.contains("youtube")) return "YouTube";
            if (pkg.contains("facebook")) return "Facebook";
            if (pkg.contains("snapchat")) return "Snapchat";
            if (pkg.contains("musically") || pkg.contains("trill")) return "TikTok";
            return "This app";
        }
    }

    // ── lock screen pieces ──

    /** Why the lock is on your side: a different line each time (no lecture, no guilt trip) */
    private String countdown() {
        long ms = Math.max(0, HabitLock.focusUntil(this) - System.currentTimeMillis());
        long sec = ms / 1000, h = sec / 3600, mm = (sec % 3600) / 60, ss = sec % 60;
        return h > 0 ? String.format(java.util.Locale.US, "%d:%02d:%02d", h, mm, ss) : String.format(java.util.Locale.US, "%d:%02d", mm, ss);
    }

    private TextView text(String t, float sp, String color, boolean bold, int top, int bottom) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextColor(Color.parseColor(color));
        v.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        if (bold) v.setTypeface(Typeface.DEFAULT_BOLD);
        if (sp <= 12 && bold) v.setLetterSpacing(0.2f);
        v.setGravity(Gravity.CENTER);
        v.setLineSpacing(0, 1.2f);
        v.setPadding(0, top, 0, bottom);
        return v;
    }

    private GradientDrawable round(String color, int radiusDp) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(Color.parseColor(color));
        g.setCornerRadius(dp(radiusDp));
        return g;
    }

    private LinearLayout.LayoutParams wide(int height) {
        return new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, height);
    }

    private View space(float weight) {
        View v = new View(this);
        v.setLayoutParams(new LinearLayout.LayoutParams(1, 0, weight));
        return v;
    }

    private int dp(float v) {
        return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics());
    }

    /** "Read left" / "Read and Gym left" / "Read, Gym and 2 more left" */
    private static String leftLine(List<String> pending) {
        int n = pending.size();
        if (n == 0) return "Your habits come first";
        if (n == 1) return pending.get(0) + " left";
        if (n == 2) return pending.get(0) + " and " + pending.get(1) + " left";
        return pending.get(0) + ", " + pending.get(1) + " and " + (n - 2) + " more left";
    }

    /** Hold for 3 seconds to spend a Cryo: an icy fill grows under your thumb, with a tick each
     *  second. Let go early and nothing happens. Done: the apps open for the rest of the lock. */
    private View cryoButton() {
        final android.widget.FrameLayout f = new android.widget.FrameLayout(this);
        GradientDrawable base = round("#24FFFFFF", 27);
        base.setStroke(dp(2), Color.parseColor("#8CFFFFFF"));
        f.setBackground(base);
        final android.graphics.drawable.ClipDrawable fill = new android.graphics.drawable.ClipDrawable(round("#9BE7FF", 27), Gravity.START, android.graphics.drawable.ClipDrawable.HORIZONTAL);
        fill.setLevel(0);
        View fv = new View(this);
        fv.setBackground(fill);
        f.addView(fv, new android.widget.FrameLayout.LayoutParams(-1, -1));
        final int left = HabitLock.cryosLeft(this);
        final String label = "Hold to use a Cryo  \u00B7  " + left + " left";
        final TextView t = text(label, 15, "#FFFFFF", true, 0, 0);
        f.addView(t, new android.widget.FrameLayout.LayoutParams(-1, -1));
        final android.animation.ValueAnimator grow = android.animation.ValueAnimator.ofInt(0, 10000);
        grow.setDuration(3000);
        grow.setInterpolator(new android.view.animation.LinearInterpolator());
        final boolean[] held = {false};
        final int[] beat = {0};
        grow.addUpdateListener(a -> {
            int v = (int) a.getAnimatedValue();
            fill.setLevel(v);
            int b = v / 3334; // a tick at each second
            if (b > beat[0]) { beat[0] = b; f.performHapticFeedback(android.view.HapticFeedbackConstants.CLOCK_TICK); }
        });
        grow.addListener(new android.animation.AnimatorListenerAdapter() {
            @Override public void onAnimationEnd(android.animation.Animator a) {
                if (!held[0]) return;
                held[0] = false;
                f.performHapticFeedback(android.view.HapticFeedbackConstants.LONG_PRESS);
                int until = HabitLock.prefs(HabitLockService.this).getInt("lockUntil", 21 * 60);
                if (!HabitLock.spendCryo(HabitLockService.this)) { t.setText("No Cryo left"); return; }
                t.setTextColor(Color.parseColor("#3A2A8C"));
                t.setText("Cryo used. Apps open until " + clockText(until));
                sentAwayAt = System.currentTimeMillis();
                handler.postDelayed(() -> letGo(0), 1100);
            }
        });
        f.setOnTouchListener((v, e) -> {
            int act = e.getActionMasked();
            if (act == android.view.MotionEvent.ACTION_DOWN) {
                held[0] = true; beat[0] = 0;
                t.setText("Keep holding\u2026");
                f.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY);
                grow.start();
            } else if ((act == android.view.MotionEvent.ACTION_UP || act == android.view.MotionEvent.ACTION_CANCEL) && held[0]) {
                held[0] = false;
                grow.cancel();
                fill.setLevel(0);
                t.setText(label);
            }
            return true;
        });
        return f;
    }

    /** 21 * 60 → "9 PM", 21 * 60 + 30 → "9:30 PM" */
    private static String clockText(int min) {
        int h = (min / 60) % 24, m = min % 60, h12 = h % 12 == 0 ? 12 : h % 12;
        return h12 + (m > 0 ? String.format(java.util.Locale.US, ":%02d", m) : "") + (h < 12 ? " AM" : " PM");
    }

    private void showOverlay(String pkg) {
        if (!HabitLock.canDrawOverlays(this) || windowManager == null) return;
        // Already showing for this app, and really on screen? Some phones (Xiaomi) quietly take overlay
        // windows away during the swipe-up gesture; if so it's put back here (checked every tick).
        long nowMs = System.currentTimeMillis();
        boolean reassert = nowMs < reassertUntil && nowMs - lastAdded > 650; // just after a gesture or app switch
        if (overlay != null && pkg.equals(overlayPackage) && overlay.isAttachedToWindow() && overlay.getWindowVisibility() == View.VISIBLE && overlay.isShown() && !reassert) return;
        if (reassert && overlay != null && pkg.equals(overlayPackage)) Diag.log(this, "lock screen put back on top after a gesture");
        if (overlay != null && pkg.equals(overlayPackage)) Diag.log(this, "lock screen was " + (overlay.isAttachedToWindow() ? "hidden" : "removed") + " by the phone: put back");
        // the old screen comes down only after the new one is up (below), so the locked app never
        // shows through, not even for a frame, and taps never reach it
        final View old = overlay;
        overlay = null;
        overlayPackage = null;
        String name = appName(pkg);
        List<String> pending = HabitLock.pending(this);
        boolean focus = HabitLock.focusActive(this);
        int orange = Color.parseColor("#FF8C42");
        boolean strict = focus && HabitLock.focusStrict(this);
        android.content.SharedPreferences prefs = HabitLock.prefs(this);

        // Vibrant, like the app: Focus is the app's orange countdown screen (you chose it), Habit
        // Lock a bright violet, warm and on your side. White type, chunky white pills. No emoji.
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER_HORIZONTAL);
        box.setPadding(dp(26), dp(48), dp(26), dp(28));
        android.widget.ScrollView root = new android.widget.ScrollView(this);
        root.setFillViewport(true);
        root.setVerticalScrollBarEnabled(false);
        root.setClickable(true); // swallow touches meant for the app underneath
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, focus
                ? new int[] {Color.parseColor("#FFB27A"), Color.parseColor("#FF8C42"), Color.parseColor("#F06A1C")}
                : new int[] {Color.parseColor("#9D7BFF"), Color.parseColor("#7A4DF0"), Color.parseColor("#5A2FD0")});
        bg.setGradientType(GradientDrawable.RADIAL_GRADIENT);
        bg.setGradientRadius(getResources().getDisplayMetrics().heightPixels * 0.95f);
        bg.setGradientCenter(0.5f, 0f);
        root.setBackground(bg);
        root.addView(box, new android.widget.ScrollView.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.MATCH_PARENT));
        int ink = focus ? Color.parseColor("#F06A1C") : Color.parseColor("#6A3FE6"); // button text, on white
        int shade = focus ? Color.parseColor("#59A03C00") : Color.parseColor("#59280F80"); // text shadow below white type

        if (focus) {
            // what you're focusing on, in a white pill
            String label = HabitLock.focusLabel(this);
            TextView task = text(label.isEmpty() ? "Deep work" : label, 16, "#FFFFFF", true, 0, 0);
            task.setPadding(dp(18), dp(10), dp(18), dp(10));
            task.setBackground(round("#38FFFFFF", 99));
            task.setSingleLine(true);
            task.setEllipsize(android.text.TextUtils.TruncateAt.END);
            box.addView(task, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT));
            box.addView(space(1f));

            // the big ring: a white band filling up as the session goes, Noto and the time inside
            final long untilMs = HabitLock.focusUntil(this);
            final int planned = Math.max(1, prefs.getInt("focusMinutes", 0));
            final boolean knowLength = prefs.getInt("focusMinutes", 0) > 0;
            final float band = dp(20);
            View ringArt = new View(this) {
                final android.graphics.Paint track = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
                final android.graphics.Paint fill = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
                {
                    track.setStyle(android.graphics.Paint.Style.STROKE); track.setStrokeWidth(band); track.setColor(Color.parseColor("#40FFFFFF"));
                    fill.setStyle(android.graphics.Paint.Style.STROKE); fill.setStrokeWidth(band); fill.setColor(Color.WHITE);
                    fill.setStrokeCap(android.graphics.Paint.Cap.ROUND);
                    fill.setShadowLayer(0.01f, 0, dp(4), Color.parseColor("#59A03C00"));
                    setLayerType(View.LAYER_TYPE_SOFTWARE, null); // for the band's shadow
                }
                @Override protected void onDraw(android.graphics.Canvas cv) {
                    float m = band / 2 + dp(5), w = getWidth(), h = getHeight();
                    android.graphics.RectF r = new android.graphics.RectF(m, m, w - m, h - m);
                    cv.drawArc(r, 0, 360, false, track);
                    long left = Math.max(0, untilMs - System.currentTimeMillis());
                    float done = knowLength ? Math.max(0.01f, Math.min(1f, 1f - left / (planned * 60000f))) : 0f;
                    if (done > 0) cv.drawArc(r, -90, 360 * done, false, fill);
                }
            };
            LinearLayout mid = new LinearLayout(this);
            mid.setOrientation(LinearLayout.VERTICAL);
            mid.setGravity(Gravity.CENTER);
            ImageView noto = new ImageView(this);
            noto.setImageResource(R.drawable.noto_determined);
            mid.addView(noto, new LinearLayout.LayoutParams(dp(64), dp(64)));
            String first = countdown();
            TextView clock = text(first, first.length() > 5 ? 44 : 56, "#FFFFFF", true, 0, 0); // h:mm:ss needs a little more room
            clock.setShadowLayer(0.01f, 0, dp(3), shade);
            clock.setIncludeFontPadding(false);
            mid.addView(clock);
            if (knowLength) mid.addView(text("of " + planned + " min", 14, "#E6FFFFFF", true, dp(4), 0));
            android.widget.FrameLayout ring = new android.widget.FrameLayout(this);
            ring.addView(ringArt, new android.widget.FrameLayout.LayoutParams(-1, -1));
            ring.addView(mid, new android.widget.FrameLayout.LayoutParams(-1, -1));
            LinearLayout.LayoutParams rp = new LinearLayout.LayoutParams(dp(270), dp(270));
            rp.topMargin = dp(8);
            rp.bottomMargin = dp(20);
            box.addView(ring, rp);

            final java.util.function.Supplier<String> line = () -> {
                // the same words as the app's countdown, by how far along the session is
                float d = knowLength ? 1f - Math.max(0, untilMs - System.currentTimeMillis()) / (planned * 60000f) : 0.2f;
                return d >= 0.97f ? "Almost done..." : d >= 0.8f ? "Final stretch. Finish strong!" : d >= 0.5f ? "Halfway there!" : d >= 0.15f ? "You're in the zone. Keep going!" : "Settling in. Breathe and begin.";
            };
            TextView msg = text(line.get(), 20, "#FFFFFF", true, 0, dp(10));
            msg.setShadowLayer(0.01f, 0, dp(2), shade);
            box.addView(msg);
            Runnable tickClock = new Runnable() {
                @Override public void run() {
                    if (!clock.isAttachedToWindow()) return;
                    clock.setText(countdown());
                    ringArt.invalidate();
                    msg.setText(line.get());
                    handler.postDelayed(this, 1000);
                }
            };
            handler.postDelayed(tickClock, 1000);
            String end = new java.text.SimpleDateFormat("h:mm a", java.util.Locale.getDefault()).format(new java.util.Date(untilMs));
            TextView chip = text(strict ? "Phone locked until " + end + "." + (prefs.getBoolean("focusDnd", false) && prefs.getBoolean("focusCalls", false) ? "" : " Calls still work.") : name + " opens again at " + end, 14, "#FFFFFF", true, 0, 0);
            chip.setPadding(dp(16), dp(10), dp(16), dp(10));
            chip.setBackground(round("#24000000", 14));
            box.addView(chip, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT));
            box.addView(space(1f));
        } else {
            // Simple on purpose: Noto (upset, a little red in the face), one line, one button.
            box.addView(space(1f));
            ImageView noto = new ImageView(this);
            noto.setImageResource(R.drawable.noto_upset);
            LinearLayout.LayoutParams np = new LinearLayout.LayoutParams(dp(184), dp(184));
            np.bottomMargin = dp(4);
            box.addView(noto, np);
            // a sulky little rock from side to side
            android.view.animation.RotateAnimation sulk = new android.view.animation.RotateAnimation(-4f, 4f,
                    android.view.animation.Animation.RELATIVE_TO_SELF, 0.5f, android.view.animation.Animation.RELATIVE_TO_SELF, 0.92f);
            sulk.setDuration(1100);
            sulk.setRepeatMode(android.view.animation.Animation.REVERSE);
            sulk.setRepeatCount(android.view.animation.Animation.INFINITE);
            sulk.setInterpolator(new android.view.animation.AccelerateDecelerateInterpolator());
            noto.startAnimation(sulk);
            TextView title = text(name + " can wait", 30, "#FFFFFF", true, 0, dp(6));
            title.setShadowLayer(0.01f, 0, dp(3), shade);
            box.addView(title);
            box.addView(text(leftLine(pending), 16, "#EBFFFFFF", true, 0, 0));
            box.addView(space(1f));
        }

        // the main button: a chunky white pill with a darker edge under it, like the app's
        Button prove = new Button(this);
        prove.setText(focus ? "Back to focus" : "Do " + (pending.size() == 1 ? "it" : "them") + " now");
        prove.setAllCaps(false);
        prove.setTextColor(ink);
        prove.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        prove.setTypeface(Typeface.DEFAULT_BOLD);
        prove.setStateListAnimator(null);
        GradientDrawable edge = new GradientDrawable();
        edge.setColor(Color.parseColor(focus ? "#33A03C00" : "#33280F80"));
        edge.setCornerRadius(dp(28));
        android.graphics.drawable.LayerDrawable pill = new android.graphics.drawable.LayerDrawable(new android.graphics.drawable.Drawable[] {edge, round("#FFFFFF", 28)});
        pill.setLayerInset(0, 0, dp(4), 0, 0);
        pill.setLayerInset(1, 0, 0, 0, dp(4));
        prove.setBackground(pill);
        prove.setPadding(0, 0, 0, dp(4));
        prove.setOnClickListener(v -> {
            v.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY);
            sentAwayAt = System.currentTimeMillis();
            Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
            if (open != null) {
                open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
                open.putExtra(HabitLockPlugin.EXTRA_OPEN, true);
                open.putExtra("app", name);
                startActivity(open);
            }
            letGo(700);
        });
        LinearLayout.LayoutParams pp = wide(dp(60));
        pp.topMargin = dp(22);
        box.addView(prove, pp);

        if (!focus && HabitLock.cryosLeft(this) > 0) {
            LinearLayout.LayoutParams cp = wide(dp(54));
            cp.topMargin = dp(12);
            box.addView(cryoButton(), cp);
        }

        Button home = new Button(this);
        home.setText(focus ? "Go to home screen" : "Not now");
        home.setAllCaps(false);
        home.setTextColor(Color.parseColor("#F2FFFFFF"));
        home.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        home.setTypeface(Typeface.DEFAULT_BOLD);
        home.setBackgroundColor(Color.TRANSPARENT);
        home.setOnClickListener(v -> {
            v.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY);
            sentAwayAt = System.currentTimeMillis();
            Intent h = new Intent(Intent.ACTION_MAIN);
            h.addCategory(Intent.CATEGORY_HOME);
            h.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(h);
            letGo(700);
        });
        LinearLayout.LayoutParams homeParams = wide(dp(48));
        homeParams.topMargin = dp(4);
        if (!strict) box.addView(home, homeParams); // in strict focus the home screen is locked too
        View screen = root;

        int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;
        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.MATCH_PARENT,
                type,
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.CENTER;
        lp.windowAnimations = 0; // no fade in or out (on Xiaomi the default window animation is a fade)
        try {
            windowManager.addView(screen, lp);
            overlay = screen;
            overlayPackage = pkg;
            lastAdded = System.currentTimeMillis();
        } catch (Exception ignored) {
            overlay = old; // couldn't add a new one: keep the old one rather than nothing
            overlayPackage = old != null ? pkg : null;
            return;
        }
        removeLater(old, 0);
    }

    /** Takes a lock screen down (now, or once what it's sending you to is in front) */
    private void removeLater(final View v, long ms) {
        if (v == null || windowManager == null) return;
        handler.postDelayed(() -> { try { windowManager.removeView(v); } catch (Exception ignored) { /* already gone */ } }, ms);
    }

    /** A lock-screen button was tapped: it stays up a moment longer, until where it sends you is in front */
    private void letGo(long ms) {
        View v = overlay;
        overlay = null;
        overlayPackage = null;
        stuck = null;
        removeLater(v, ms);
    }

    private void hideOverlay() {
        if (overlay != null && windowManager != null) {
            try {
                windowManager.removeView(overlay);
            } catch (Exception ignored) {
                // already gone
            }
        }
        overlay = null;
        overlayPackage = null;
    }

    private Notification buildNotification() {
        List<String> pending = HabitLock.pending(this);
        boolean focus = HabitLock.focusActive(this);
        String text = focus
                ? "Focus session: social apps unlock when the timer ends"
                : pending.isEmpty()
                ? "Social apps unlock when today's habits are done"
                : pending.size() + (pending.size() == 1 ? " habit" : " habits") + " left: " + joinShort(pending);
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent pi = open == null ? null : PendingIntent.getActivity(this, 7303, open, flags);
        Notification.Builder b = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(this, CHANNEL)
                : new Notification.Builder(this);
        b.setContentTitle(focus ? "Focus mode is on" : "Habit Lock is on")
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text + "\nYour locked apps stay locked until then."))
                .setOngoing(true)
                .setShowWhen(false);
        int icon = getResources().getIdentifier("ic_stat_habit", "drawable", getPackageName());
        b.setSmallIcon(icon != 0 ? icon : android.R.drawable.ic_lock_lock);
        if (pi != null) b.setContentIntent(pi);
        return b.build();
    }

    private static String joinShort(List<String> items) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < items.size() && i < 3; i++) {
            if (i > 0) sb.append(", ");
            sb.append(items.get(i));
        }
        if (items.size() > 3) sb.append(" and ").append(items.size() - 3).append(" more");
        return sb.toString();
    }

    private void stopEverything() {
        handler.removeCallbacks(tick);
        hideOverlay();
        running = false;
        stopping = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) stopForeground(STOP_FOREGROUND_REMOVE);
        else stopForeground(true);
        stopSelf();
    }

    /** Swiped away from recent apps, or "Clear all": come straight back if the lock should be on */
    @Override
    public void onTaskRemoved(Intent rootIntent) {
        if (HabitLock.isLockActive(this)) HabitLock.reviveSoon(this);
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(tick);
        hideOverlay();
        running = false;
        // killed while the lock should be on (not stopped on purpose): restart in a moment
        if (!stopping && HabitLock.isLockActive(this)) HabitLock.reviveSoon(this);
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
