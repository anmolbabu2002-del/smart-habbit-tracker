package com.anmoljha.ultradian;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Runs only while Habit Lock is on (from 4 PM until today's habits are done). Four times a
 * second it asks Android which apps opened and closed (Usage access); LockWatch judges whether
 * one of the blocked apps is on screen, and it is covered with a full-screen lock (Display over
 * other apps). Nothing is stored or sent: it only compares package names with the blocked list.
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
    private long reassertUntil = 0;         // after a gesture: put the lock screen back on top until then
    private long lastAdded = 0;
    private long touchedAt = 0;             // a finger was last on the lock screen
    private long holdSince = 0;             // the lock went up for this app (elapsed time)
    private boolean hadFocus = false;       // and it has been the window in charge since
    private java.util.Set<String> homes = null;
    private Set<String> blockedNow = java.util.Collections.emptySet();
    private final Map<String, Boolean> floats = new HashMap<>();
    private LockWatch watch;
    private long seenEventAt = 0;           // the newest open event already handled
    private String heldBefore = null;       // the app the lock was up for at the last look
    private long tappedAt = 0;              // a button on the lock was tapped (elapsed time)
    // reading the phone's record happens on its own thread: it can take a while, and the app shares the main one
    private HandlerThread lookThread;
    private Handler look;
    private long lookingSince = 0;          // a look is under way (elapsed time), 0 = none
    private long lastLook = 0, lastFullLook = 0; // elapsed time; 0 = look at the whole day again
    private long clockGap = Long.MIN_VALUE; // wall clock minus the phone's own timer: a jump = the clock was changed
    private long lastBeat = 0;
    private static volatile long aliveAt = 0;
    private BroadcastReceiver screen;
    private HabitLockScreen habitScreen;    // the Habit Lock screen that's up, if any
    static volatile boolean covering = false; // a lock screen is up right now
    private int turn = 0;                   // counts lock screens, so the reason is a different one each time
    private boolean warning = false;        // its Cryo warning is open
    private long lastNotified = 0;
    /** We're stopping on purpose (nothing to lock), not being killed */
    private boolean stopping = false;

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            try {
                step();
            } catch (Exception e) {
                // one bad look must never end the lock
                Diag.log(HabitLockService.this, "a look failed: " + e.getClass().getSimpleName());
                next(TICK_MS);
            }
        }
    };

    private void next(long ms) {
        handler.removeCallbacks(tick);
        handler.postDelayed(tick, ms);
    }

    /** The lock is up and looking (not just a process that is asleep or stuck) */
    static boolean alive() {
        return running && SystemClock.elapsedRealtime() - aliveAt < 20_000;
    }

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
        watch = new LockWatch(getPackageName(), new LockWatch.Rules() {
            @Override public boolean locked(String pkg) {
                if (HabitLock.focusActive(HabitLockService.this) && HabitLock.focusStrict(HabitLockService.this)) return HabitLock.shouldBlock(HabitLockService.this, pkg);
                return blockedNow.contains(pkg);
            }
            @Override public boolean home(String pkg) { return isHome(pkg); }
            @Override public boolean floats(String pkg, String cls) { return canFloat(pkg, cls); }
        });
        lookThread = new HandlerThread("habit-lock-look");
        lookThread.start();
        look = new Handler(lookThread.getLooper());
        // look again the moment the screen comes on, not at the next slow tick
        screen = new BroadcastReceiver() {
            @Override public void onReceive(Context c, Intent i) {
                if (!running) return;
                reassertUntil = System.currentTimeMillis() + 1500;
                next(0);
            }
        };
        IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_ON);
        f.addAction(Intent.ACTION_USER_PRESENT);
        registerReceiver(screen, f);
        // the phone killed the lock while it was on: note for how long (Settings, tap "Habit Lock" 5 times)
        android.content.SharedPreferences p = HabitLock.prefs(this);
        long gap = System.currentTimeMillis() - p.getLong("beatAt", 0);
        if (p.getLong("beatAt", 0) > 0 && gap > 40_000) Diag.log(this, "the phone had stopped Habit Lock for " + (gap < 120_000 ? gap / 1000 + " s" : gap / 60_000 + " min"));
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        stopping = false;
        Notification n = buildNotification();
        try {
            if (Build.VERSION.SDK_INT >= 34) startForeground(NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            else startForeground(NOTIFICATION_ID, n);
        } catch (Exception e) {
            // brought back by Android at a moment it doesn't allow this: an exact alarm may, in a second
            Diag.log(this, "start refused: " + e.getClass().getSimpleName());
            HabitLock.reviveSoon(this);
            stopSelf();
            return START_NOT_STICKY;
        }
        lastNotified = System.currentTimeMillis();
        if (!running) lastLook = lastFullLook = lookingSince = 0;
        running = true;
        aliveAt = SystemClock.elapsedRealtime();
        beat();
        next(0); // (also gets a stuck lock going again)
        return START_STICKY;
    }

    private void step() {
        long up = SystemClock.elapsedRealtime();
        aliveAt = up;
        FocusDnd.sync(this);
        if (!HabitLock.isLockActive(this)) {
            stopEverything();
            HabitLock.scheduleNext(this);
            return;
        }
        if (up - lastBeat > 8000) beat();
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm != null && !pm.isInteractive()) {
            next(2000); // screen off: a lock screen that's up stays up, so it's there when the screen comes on
            return;
        }
        if (lookingSince > 0 && up - lookingSince < 10_000) { next(500); return; } // still reading
        long gap = System.currentTimeMillis() - up;
        if (clockGap != Long.MIN_VALUE && Math.abs(gap - clockGap) > 2000) { watch.clockMoved(System.currentTimeMillis()); lastLook = lastFullLook = 0; }
        clockGap = gap;
        // how far back: the whole day at first (an app opened hours ago is still open), then only what's
        // new, and every 5 s the last 2 minutes, since some phones write their record seconds late
        final boolean first = lastLook == 0, full = up - lastFullLook > 5000;
        final long span = first ? 12 * 3600_000L : Math.min(12 * 3600_000L, (full ? 120_000L : 20_000L) + (up - lastLook));
        if (full) lastFullLook = up;
        lookingSince = up;
        look.post(() -> {
            final List<Object[]> seen = read(span);
            handler.post(() -> {
                long took = SystemClock.elapsedRealtime() - up;
                if (took > 3000) Diag.log(this, "a slow phone: a look took " + took / 1000 + " s");
                lookingSince = 0;
                if (!running) return;
                if (seen != null) lastLook = up;
                try { decide(seen, first); } catch (Exception e) { Diag.log(this, "a look failed: " + e.getClass().getSimpleName()); }
                next(TICK_MS);
            });
        });
        next(1000); // (a slow phone: checks on that look, and takes another only if it never comes back)
    }

    /** The phone's record of screens opening and closing, oldest first (null: it couldn't be read) */
    private List<Object[]> read(long span) {
        try {
            UsageStatsManager usm = (UsageStatsManager) getSystemService(Context.USAGE_STATS_SERVICE);
            long now = System.currentTimeMillis();
            UsageEvents events = usm == null ? null : usm.queryEvents(now - span, now + 1000);
            if (events == null) return null;
            List<Object[]> out = new ArrayList<>();
            UsageEvents.Event e = new UsageEvents.Event();
            while (events.hasNextEvent()) {
                events.getNextEvent(e);
                int t = e.getEventType();
                if (t == LockWatch.OPENED || t == LockWatch.PAUSED || t == LockWatch.STOPPED || t == LockWatch.GONE || t == LockWatch.SHUT_DOWN || t == LockWatch.STARTED_UP)
                    out.add(new Object[] {e.getPackageName(), e.getClassName(), t, e.getTimeStamp()});
            }
            return out;
        } catch (Exception e) {
            return null;
        }
    }

    private void decide(List<Object[]> seen, boolean first) {
        blockedNow = HabitLock.blocked(this);
        long now = System.currentTimeMillis();
        if (seen != null) {
            for (Object[] o : seen) {
                String pkg = (String) o[0];
                int type = (Integer) o[2];
                long at = (Long) o[3];
                if (watch.event(pkg, (String) o[1], type, at) && !first && type <= LockWatch.STOPPED && (blockedNow.contains(pkg) || isHome(pkg)))
                    Diag.log(this, Diag.shortName(pkg) + " " + (type == 1 ? "opened" : type == 2 ? "paused" : "closed") + " at " + new java.text.SimpleDateFormat("HH:mm:ss", java.util.Locale.US).format(new java.util.Date(at)) + (now - at > 3000 ? " (written " + ((now - at) / 1000) + " s late)" : ""));
            }
            watch.tidy(now);
        }
        // any new open event (a swipe home, recents, sliding back): put the lock screen back on top a
        // few times over the next 2.5 s, since some phones hide floating windows during gestures
        if (watch.frontAt != seenEventAt) { seenEventAt = watch.frontAt; reassertUntil = now + 2500; }
        String target = watch.target(now, MainActivity.inFront);
        if (target != null && !target.equals(heldBefore)) { turn++; warning = false; holdSince = SystemClock.elapsedRealtime(); hadFocus = false; forgiven = 0; }
        if (target == null && heldBefore != null) Diag.log(this, "lock down for " + Diag.shortName(heldBefore) + ": " + watch.why);
        else if (target != null && !target.equals(heldBefore)) Diag.log(this, "LOCK UP for " + Diag.shortName(target) + " (in front: " + Diag.shortName(watch.front) + ")");
        heldBefore = target;
        if (target != null) showOverlay(target);
        else if (overlay != null) letGo(SystemClock.elapsedRealtime() - tappedAt < 8000 ? 350 : 0);
        // "Do it now" was tapped and Ultradian didn't open (some phones refuse): go home instead
        if (target != null && openTried && SystemClock.elapsedRealtime() - tappedAt > 2500) { openTried = false; Diag.log(this, "Noto didn't open: going home"); goHome(); }
        if (System.currentTimeMillis() - lastNotified > 60_000) {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(NOTIFICATION_ID, buildNotification());
            lastNotified = System.currentTimeMillis();
        }
    }
    private boolean openTried = false;

    /** Still here: pushes the "bring it back" alarm 25 s further away. If the phone kills the lock, that alarm rings */
    private void beat() {
        lastBeat = SystemClock.elapsedRealtime();
        HabitLock.prefs(this).edit().putLong("beatAt", System.currentTimeMillis()).apply();
        HabitLock.planBeat(this);
    }

    /** Can this screen turn into a mini player? */
    private boolean canFloat(String pkg, String cls) {
        String key = pkg + "/" + cls;
        Boolean known = floats.get(key);
        if (known == null) {
            known = false;
            try { known = (getPackageManager().getActivityInfo(new android.content.ComponentName(pkg, cls), 0).flags & 0x400000) != 0; } catch (Exception ignored) { /* not visible to us: no */ }
            floats.put(key, known);
        }
        return known;
    }

    /** The home screen, recents or the system UI (not "another app") */
    private boolean isHome(String pkg) {
        if (pkg == null || pkg.isEmpty() || "com.android.systemui".equals(pkg) || pkg.endsWith(".permissioncontroller") || pkg.contains("launcher") || pkg.endsWith(".home")) return true; // (Xiaomi's is com.miui.home)
        if (homes == null) {
            homes = new java.util.HashSet<>();
            try {
                for (android.content.pm.ResolveInfo r : getPackageManager().queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), 0)) homes.add(r.activityInfo.packageName);
            } catch (Exception ignored) {}
            homes.remove("com.android.settings"); // it has a stand-in home for the first seconds after a restart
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
        if (bold) v.setTypeface(HabitLockScreen.font(this, true));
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

    /** 21 * 60 → "9 PM", 21 * 60 + 30 → "9:30 PM" */
    static String clockText(int min) {
        int h = (min / 60) % 24, m = min % 60, h12 = h % 12 == 0 ? 12 : h % 12;
        return h12 + (m > 0 ? String.format(java.util.Locale.US, ":%02d", m) : "") + (h < 12 ? " AM" : " PM");
    }

    private long lastShow = 0, forgiven = 0; // the last look with a lock up; frozen time not counted (below)

    private void showOverlay(String pkg) {
        if (!HabitLock.canDrawOverlays(this) || windowManager == null) return;
        // Already showing for this app, and really on screen? Some phones (Xiaomi) quietly take overlay
        // windows away during the swipe-up gesture; if so it's put back here (checked every tick).
        long nowMs = System.currentTimeMillis();
        boolean reassert = nowMs < reassertUntil && nowMs - lastAdded > 650 && nowMs - touchedAt > 600 && !(habitScreen != null && habitScreen.holding); // just after a gesture or app switch
        boolean visible = overlay != null && overlay.isAttachedToWindow() && overlay.getWindowVisibility() == View.VISIBLE && overlay.isShown();
        // Android lets an app hide every screen drawn over it, without a word. The sign: on a phone where the
        // lock normally becomes the window in charge, it isn't. It can't be covered then, so it's left. (Once
        // it has been in charge there's a little longer: the notification shade takes over for a moment too.)
        long up = SystemClock.elapsedRealtime();
        android.app.KeyguardManager kg = (android.app.KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
        // A phone that froze (just after a restart, say) couldn't tell us either: that time doesn't count, up to 5 s
        long frozen = lastShow == 0 ? 0 : up - lastShow;
        lastShow = up;
        if (frozen > 1000 && forgiven < 5000) {
            long more = Math.min(frozen, 5000 - forgiven);
            forgiven += more;
            holdSince = Math.min(up, holdSince + more);
        }
        if (visible && pkg.equals(overlayPackage) && overlay.hasWindowFocus()) {
            hadFocus = true;
            holdSince = up;
            forgiven = 0;
            if (!HabitLock.prefs(this).getBoolean("lockLeads", false)) HabitLock.prefs(this).edit().putBoolean("lockLeads", true).apply();
        } else if (kg != null && kg.isKeyguardLocked()) {
            holdSince = up;
        } else if (up - holdSince > (hadFocus ? 5000 : 3500) && HabitLock.prefs(this).getBoolean("lockLeads", false)) {
            Diag.log(this, Diag.shortName(pkg) + " hides the lock screen: going home");
            holdSince = up;
            goHome();
            return;
        }
        if (visible && pkg.equals(overlayPackage) && !reassert) return;
        if (reassert && overlay != null && pkg.equals(overlayPackage)) Diag.log(this, "lock screen put back on top after a gesture");
        if (overlay != null && pkg.equals(overlayPackage) && !visible) Diag.log(this, "lock screen was " + (overlay.isAttachedToWindow() ? "hidden" : "removed") + " by the phone: put back");
        // the old screen comes down only after the new one is up (below), so the locked app never
        // shows through, not even for a frame, and taps never reach it
        final View old = overlay;
        overlay = null; covering = false;
        overlayPackage = null;
        String name = appName(pkg);
        boolean focus = HabitLock.focusActive(this);
        habitScreen = focus ? null : new HabitLockScreen(this, name, turn, habitHost(name));
        putUp(pkg, focus ? focusScreen(name) : habitScreen.build(warning), old);
    }

    /** What the Habit Lock screen's buttons do */
    private HabitLockScreen.Host habitHost(final String name) {
        return new HabitLockScreen.Host() {
            @Override public void doNow() { openUltradian(name); }
            @Override public void leave() { goHome(); }
            @Override public void warning(boolean open) { warning = open; }
            @Override public boolean spendCryo() {
                if (!HabitLock.spendCryo(HabitLockService.this)) return false;
                return true; // (the next look takes it down: nothing is locked any more)
            }
        };
    }

    /** A button was tapped. The lock stays up until the phone shows that the app really left (LockWatch):
     *  taking it down on the tap alone left the app open whenever the phone was slow, or refused, to switch. */
    private void openUltradian(String name) {
        openTried = true;
        tapped();
        try {
            Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
            if (open == null) return;
            open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
            open.putExtra(HabitLockPlugin.EXTRA_OPEN, true);
            open.putExtra("app", name);
            startActivity(open);
        } catch (Exception ignored) { /* the look above sends them home instead */ }
    }

    private void goHome() {
        openTried = false;
        tapped();
        try {
            Intent h = new Intent(Intent.ACTION_MAIN);
            h.addCategory(Intent.CATEGORY_HOME);
            h.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(h);
        } catch (Exception ignored) { /* the lock stays */ }
    }

    private void tapped() {
        android.util.Log.i("UltradianLock", openTried ? "open Noto" : "close the app");
        Diag.log(this, openTried ? "button: open Noto" : "button: close the app");
        tappedAt = SystemClock.elapsedRealtime();
        watch.tapped(System.currentTimeMillis());
    }

    /** A focus session's lock: the app's orange countdown screen (you chose it), white type, a chunky
     *  white pill. */
    private View focusScreen(String name) {
        boolean strict = HabitLock.focusStrict(this);
        android.content.SharedPreferences prefs = HabitLock.prefs(this);

        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER_HORIZONTAL);
        box.setPadding(dp(26), dp(48), dp(26), dp(28));
        android.widget.ScrollView root = new android.widget.ScrollView(this);
        root.setFillViewport(true);
        root.setVerticalScrollBarEnabled(false);
        root.setClickable(true); // swallow touches meant for the app underneath
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
                new int[] {Color.parseColor("#FFB27A"), Color.parseColor("#FF8C42"), Color.parseColor("#F06A1C")});
        bg.setGradientType(GradientDrawable.RADIAL_GRADIENT);
        bg.setGradientRadius(getResources().getDisplayMetrics().heightPixels * 0.95f);
        bg.setGradientCenter(0.5f, 0f);
        root.setBackground(bg);
        root.addView(box, new android.widget.ScrollView.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.MATCH_PARENT));
        int ink = Color.parseColor("#F06A1C"); // button text, on white
        int shade = Color.parseColor("#59A03C00"); // text shadow below white type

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

        // the main button: a chunky white pill with a darker edge under it, like the app's
        Button prove = new Button(this);
        prove.setText("Back to focus");
        prove.setAllCaps(false);
        prove.setTextColor(ink);
        prove.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        prove.setTypeface(HabitLockScreen.font(this, true));
        prove.setStateListAnimator(null);
        GradientDrawable edge = new GradientDrawable();
        edge.setColor(Color.parseColor("#33A03C00"));
        edge.setCornerRadius(dp(28));
        android.graphics.drawable.LayerDrawable pill = new android.graphics.drawable.LayerDrawable(new android.graphics.drawable.Drawable[] {edge, round("#FFFFFF", 28)});
        pill.setLayerInset(0, 0, dp(4), 0, 0);
        pill.setLayerInset(1, 0, 0, 0, dp(4));
        prove.setBackground(pill);
        prove.setPadding(0, 0, 0, dp(4));
        prove.setOnClickListener(v -> { v.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY); openUltradian(name); });
        LinearLayout.LayoutParams pp = wide(dp(60));
        pp.topMargin = dp(22);
        box.addView(prove, pp);

        Button home = new Button(this);
        home.setText("Go to home screen");
        home.setAllCaps(false);
        home.setTextColor(Color.parseColor("#F2FFFFFF"));
        home.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        home.setTypeface(HabitLockScreen.font(this, false));
        home.setBackgroundColor(Color.TRANSPARENT);
        home.setOnClickListener(v -> { v.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY); goHome(); });
        LinearLayout.LayoutParams homeParams = wide(dp(48));
        homeParams.topMargin = dp(4);
        if (!strict) box.addView(home, homeParams); // in strict focus the home screen is locked too
        return root;
    }

    /** Puts a lock screen up over the app, then takes the one before it down */
    private void putUp(String pkg, View content, View old) {
        Screen screen = new Screen();
        screen.addView(content, new android.widget.FrameLayout.LayoutParams(-1, -1));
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
            overlay = screen; covering = true;
            overlayPackage = pkg;
            lastAdded = System.currentTimeMillis();
            screen.sayWhenDrawn();
        } catch (Exception ignored) {
            overlay = old; covering = old != null; // couldn't add a new one: keep the old one rather than nothing
            overlayPackage = old != null ? pkg : null;
            return;
        }
        removeLater(old, 300, screen);
    }

    /** Takes a lock screen down (now, or once what it's sending you to is in front). With a fresh copy taking
     *  over: only when that one is really on the screen, however long a busy phone needs for it. Until then a
     *  finger lands on this one; taken away too early, the tap would land on nothing. */
    private void removeLater(final View v, long ms, final Screen fresh) {
        if (v == null || windowManager == null) return;
        final long latest = SystemClock.elapsedRealtime() + ms + 2000;
        handler.postDelayed(new Runnable() {
            @Override public void run() {
                // A finger is on this copy, or its tap hasn't been carried out yet (a busy phone can take
                // over a second): taking it away now would throw the tap away
                if (v instanceof Screen && (((Screen) v).tapping || ((Screen) v).down && SystemClock.elapsedRealtime() < latest)) { handler.postDelayed(this, 100); return; }
                if (fresh != null && overlay != null && !fresh.onScreen() && SystemClock.elapsedRealtime() < latest) { handler.postDelayed(this, 50); return; }
                try { windowManager.removeView(v); } catch (Exception ignored) { /* already gone */ }
                android.util.Log.i("UltradianLock", "copy " + Integer.toHexString(v.hashCode()) + " gone");
            }
        }, ms);
    }

    /** What a lock screen stands on. While a fresh copy takes over (showOverlay), a finger can still land on
     *  the one underneath, and Android drops a press on a window that has just lost its focus. So that copy
     *  passes the touch on to the fresh one, which looks exactly the same; and if that isn't laid out yet,
     *  it presses the button itself. */
    private final class Screen extends android.widget.FrameLayout {
        boolean down = false, tapping = false;
        private Screen to = null;       // where this touch goes: another copy
        private boolean direct = false; // or: press the button here, by ourselves
        private float x, y;
        private long leads = 0;         // since when Android has it as the window in charge (only ever one it shows)

        Screen() { super(HabitLockService.this); }

        @Override public void onWindowFocusChanged(boolean has) {
            super.onWindowFocusChanged(has);
            if (has && leads == 0) {
                leads = SystemClock.elapsedRealtime();
                android.util.Log.i("UltradianLock", "copy " + Integer.toHexString(hashCode()) + " leads");
            }
        }

        /** It's shown, and touches have had a moment to find their way to it */
        boolean onScreen() { return leads > 0 && SystemClock.elapsedRealtime() - leads >= 100; }

        /** For the phone test's log: when this copy went up, and when it could first be seen */
        void sayWhenDrawn() {
            final String me = "copy " + Integer.toHexString(hashCode());
            android.util.Log.i("UltradianLock", me + " up");
            getViewTreeObserver().addOnPreDrawListener(new android.view.ViewTreeObserver.OnPreDrawListener() {
                @Override public boolean onPreDraw() {
                    getViewTreeObserver().removeOnPreDrawListener(this);
                    android.util.Log.i("UltradianLock", me + " drawn");
                    return true;
                }
            });
        }

        @Override public boolean dispatchTouchEvent(android.view.MotionEvent e) {
            int act = e.getActionMasked();
            touchedAt = System.currentTimeMillis();
            if (act == android.view.MotionEvent.ACTION_DOWN) {
                boolean old = this != overlay && overlay instanceof Screen;
                to = old && overlay.isLaidOut() && overlay.getWidth() == getWidth() && overlay.getHeight() == getHeight() ? (Screen) overlay : null;
                direct = old && to == null;
                x = e.getRawX();
                y = e.getRawY();
            }
            down = act != android.view.MotionEvent.ACTION_UP && act != android.view.MotionEvent.ACTION_CANCEL;
            if (act != android.view.MotionEvent.ACTION_MOVE) android.util.Log.i("UltradianLock", "touch " + act + " on " + Integer.toHexString(hashCode()) + (to != null ? " passed on" : direct ? " direct" : ""));
            if (to != null) return to.dispatchTouchEvent(e);
            if (direct) {
                float slop = 24 * getResources().getDisplayMetrics().density;
                View b = act == android.view.MotionEvent.ACTION_UP && Math.abs(e.getRawX() - x) < slop && Math.abs(e.getRawY() - y) < slop ? buttonAt(this, x, y) : null;
                if (b != null) b.performClick();
                return true;
            }
            boolean took = super.dispatchTouchEvent(e);
            if (act == android.view.MotionEvent.ACTION_UP) { // the button's action is now waiting in line; this comes right behind it
                tapping = true;
                handler.post(() -> tapping = false);
            }
            return took;
        }
    }

    /** The button at this place on the screen, the front one first */
    private static View buttonAt(View v, float x, float y) {
        if (v.getVisibility() != View.VISIBLE) return null;
        if (v instanceof android.view.ViewGroup) {
            android.view.ViewGroup g = (android.view.ViewGroup) v;
            for (int i = g.getChildCount() - 1; i >= 0; i--) {
                View b = buttonAt(g.getChildAt(i), x, y);
                if (b != null) return b;
            }
        }
        if (!v.hasOnClickListeners()) return null;
        int[] at = new int[2];
        v.getLocationOnScreen(at);
        return x >= at[0] && x < at[0] + v.getWidth() && y >= at[1] && y < at[1] + v.getHeight() ? v : null;
    }

    /** Takes the lock down (after a button a touch later, so what it sent you to is drawn by then) */
    private void letGo(long ms) {
        View v = overlay;
        overlay = null; covering = false;
        overlayPackage = null;
        openTried = false;
        removeLater(v, ms, null);
    }

    private void hideOverlay() {
        if (overlay != null && windowManager != null) {
            try {
                windowManager.removeView(overlay);
            } catch (Exception ignored) {
                // already gone
            }
        }
        overlay = null; covering = false;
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
        int icon = R.drawable.ic_stat_noto;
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
        HabitLock.prefs(this).edit().remove("beatAt").apply();
        HabitLock.cancelBeat(this);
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
        else HabitLock.prefs(this).edit().remove("beatAt").apply();
        try { unregisterReceiver(screen); } catch (Exception ignored) { /* never registered */ }
        lookThread.quitSafely();
        super.onDestroy();
    }

    /** For testing (adb shell dumpsys activity service ...): the lock's buttons and where they are */
    @Override
    protected void dump(java.io.FileDescriptor fd, java.io.PrintWriter out, String[] args) {
        out.println("held=" + watch.held + " front=" + watch.front);
        if (overlay != null) buttons(overlay, out);
    }

    private static void buttons(View v, java.io.PrintWriter out) {
        boolean hold = "hold".equals(v.getTag());
        if (v instanceof TextView && (v.isClickable() || hold) && v.getWidth() > 0) { // (0: not laid out yet)
            int[] at = new int[2];
            v.getLocationOnScreen(at);
            out.println((hold ? "hold " : "button ") + (at[0] + v.getWidth() / 2) + " " + (at[1] + v.getHeight() / 2) + " " + ((TextView) v).getText());
        }
        else if (v instanceof TextView) out.println("says " + ((TextView) v).getText());
        if (v instanceof android.view.ViewGroup) for (int i = 0; i < ((android.view.ViewGroup) v).getChildCount(); i++) buttons(((android.view.ViewGroup) v).getChildAt(i), out);
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
