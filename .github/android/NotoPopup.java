package com.anmoljha.ultradian;

import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Outline;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.media.AudioManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.util.DisplayMetrics;
import android.view.Display;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewOutlineProvider;
import android.view.WindowManager;
import android.view.animation.DecelerateInterpolator;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * A reminder as it pops up on screen: the whole card at once. Android gives an app's own pop-up only a low strip with a
 * small arrow to pull it open, and no app can change that. So while the phone is in use, Noto shows the card itself
 * (with "Display over other apps", which Habit Lock needs anyway), and the notification waits quietly in the shade.
 * It goes by itself after a few seconds; a swipe sends it away; a tap opens the app. Whenever it can't or shouldn't
 * show (can()), the notification pops up the phone's own way.
 */
final class NotoPopup {
    private NotoPopup() {}

    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static View up;            // what's on the screen now
    private static int upId;           // which notification it belongs to
    private static FrameLayout inside; // the card in it
    private static WindowManager host;
    private static final Runnable LEAVE = () -> leave(0, -1);

    /** In use, unlocked, upright, nothing that asks for quiet, and not over Habit Lock's own screen */
    static boolean can(Context c) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || !HabitLock.canDrawOverlays(c) || HabitLockService.covering) return false;
        try {
            PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
            KeyguardManager km = (KeyguardManager) c.getSystemService(Context.KEYGUARD_SERVICE);
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            AudioManager am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
            if (!pm.isInteractive() || km.isKeyguardLocked()) return false;
            if (nm.getCurrentInterruptionFilter() > NotificationManager.INTERRUPTION_FILTER_ALL) return false; // Do Not Disturb
            if (am.getMode() != AudioManager.MODE_NORMAL) return false; // ringing, or in a call
            DisplayMetrics m = size(c);
            return m.heightPixels > m.widthPixels; // (lying on its side: a film or a game)
        } catch (Exception e) { return false; }
    }

    private static DisplayMetrics size(Context c) {
        DisplayMetrics m = new DisplayMetrics();
        ((android.hardware.display.DisplayManager) c.getSystemService(Context.DISPLAY_SERVICE)).getDisplay(Display.DEFAULT_DISPLAY).getRealMetrics(m);
        return m;
    }

    /** Shows this notification's opened card. tap: what a tap opens. On the main thread. False = it couldn't */
    static boolean show(Context context, int id, Notification n, Intent tap, long stays) {
        if (n.bigContentView == null || !can(context)) return false;
        final Context c = context.getApplicationContext();
        try {
            take();
            host = (WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
            final float d = size(c).density;
            boolean night = (c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;

            LinearLayout box = new LinearLayout(c);
            box.setOrientation(LinearLayout.VERTICAL);
            box.setBackground(round(night ? 0xFF232833 : Color.WHITE, 26 * d));
            box.setElevation(9 * d);
            int p = (int) (9 * d);
            box.setPadding(p, p, p, p);

            // who it's from, as on any notification
            LinearLayout from = new LinearLayout(c);
            from.setGravity(Gravity.CENTER_VERTICAL);
            from.setPadding((int) (5 * d), 0, 0, (int) (7 * d));
            ImageView face = new ImageView(c);
            face.setImageResource(R.drawable.ic_stat_noto);
            face.setColorFilter(Color.WHITE);
            face.setBackground(round(0xFF1CB0F6, 99 * d));
            face.setPadding((int) (3 * d), (int) (3 * d), (int) (3 * d), (int) (3 * d));
            from.addView(face, new LinearLayout.LayoutParams((int) (20 * d), (int) (20 * d)));
            TextView name = new TextView(c);
            name.setText("Noto");
            name.setTextSize(13);
            name.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
            name.setTextColor(night ? 0xFFC9CFDB : 0xFF5B6272);
            name.setPadding((int) (7 * d), 0, 0, 0);
            from.addView(name);
            box.addView(from);

            FrameLayout card = new FrameLayout(c);
            fill(c, card, n, id);
            card.setOutlineProvider(new ViewOutlineProvider() {
                @Override public void getOutline(View v, Outline o) { o.setRoundRect(0, 0, v.getWidth(), v.getHeight(), 19 * d); }
            });
            card.setClipToOutline(true);
            box.addView(card, new LinearLayout.LayoutParams(-1, -2));

            if (n.actions != null && n.actions.length > 0) { // an alarm: Stop, Snooze
                LinearLayout row = new LinearLayout(c);
                for (int i = 0; i < n.actions.length; i++) {
                    final PendingIntent does = n.actions[i].actionIntent;
                    TextView b = new TextView(c);
                    b.setText(n.actions[i].title);
                    b.setTextSize(15);
                    b.setTypeface(Typeface.create("sans-serif-medium", Typeface.BOLD));
                    b.setTextColor(i == 0 ? Color.WHITE : night ? 0xFFE4E8F0 : 0xFF3A4150);
                    b.setGravity(Gravity.CENTER);
                    b.setBackground(round(i == 0 ? 0xFFFF8C42 : night ? 0xFF343B49 : 0xFFEEF1F6, 16 * d));
                    b.setOnClickListener(v -> { try { does.send(); } catch (Exception ignored) { /* gone */ } leave(0, -1); });
                    LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, (int) (46 * d), 1f);
                    lp.topMargin = p;
                    if (i > 0) lp.leftMargin = p;
                    row.addView(b, lp);
                }
                box.addView(row, new LinearLayout.LayoutParams(-1, -2));
            }

            FrameLayout root = new FrameLayout(c);
            root.setClipToPadding(false);
            root.setPadding(p, (int) (4 * d), p, (int) (16 * d)); // (room for the shadow)
            root.addView(box, new FrameLayout.LayoutParams(-1, -2));
            root.setContentDescription(n.extras.getCharSequence(Notification.EXTRA_TITLE) + ". " + n.extras.getCharSequence(Notification.EXTRA_TEXT));
            touch(c, root, box, id, tap, n.actions == null || n.actions.length == 0, stays, d);

            WindowManager.LayoutParams lp = new WindowManager.LayoutParams(-1, -2, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED, PixelFormat.TRANSLUCENT);
            lp.gravity = Gravity.TOP;
            lp.windowAnimations = 0;
            lp.setTitle("Noto reminder");
            box.setTranslationY(-220 * d);
            box.setAlpha(0f);
            host.addView(root, lp);
            up = root;
            upId = id;
            inside = card;
            box.animate().translationY(0).alpha(1f).setDuration(340).setInterpolator(new DecelerateInterpolator(1.8f)).start();
            root.sendAccessibilityEvent(android.view.accessibility.AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED);
            MAIN.postDelayed(LEAVE, stays);
            return true;
        } catch (Exception e) {
            Diag.log(c, "pop-up: " + e.getClass().getSimpleName());
            take();
            return false;
        }
    }

    /** Draws the card, and makes its button work here too: Done stays and says so, the camera opens */
    private static void fill(Context c, FrameLayout card, Notification n, int id) {
        View v = n.bigContentView.apply(c, card);
        card.removeAllViews();
        card.addView(v);
        final PendingIntent does = n.extras.getParcelable(NotoCard.DO);
        final boolean camera = n.extras.getBoolean(NotoCard.CAMERA);
        View b = v.findViewById(R.id.card_do);
        if (does == null || b == null) return;
        b.setOnClickListener(x -> {
            x.setEnabled(false); // (once)
            x.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY);
            try { does.send(); } catch (Exception ignored) { /* gone */ }
            MAIN.removeCallbacks(LEAVE);
            if (camera) leave(0, -1); else MAIN.postDelayed(LEAVE, 5000);
        });
    }

    /** The same card with something else on it, if it's still up */
    static void update(Context c, int id, Notification n, long stays) {
        if (up == null || upId != id || inside == null || n.bigContentView == null) return;
        try {
            fill(c.getApplicationContext(), inside, n, id);
            inside.setAlpha(.3f);
            inside.animate().alpha(1f).setDuration(220).start();
            MAIN.removeCallbacks(LEAVE);
            MAIN.postDelayed(LEAVE, stays);
        } catch (Exception e) { leave(0, -1); }
    }

    /** A tap opens, a swipe up or to a side sends it away, holding it keeps it */
    private static void touch(Context c, View root, View box, int id, Intent tap, boolean clears, long stays, float d) {
        final int slop = ViewConfiguration.get(c).getScaledTouchSlop();
        final float[] at = new float[2];
        root.setOnTouchListener((v, e) -> {
            float dx = e.getRawX() - at[0], dy = e.getRawY() - at[1];
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    at[0] = e.getRawX(); at[1] = e.getRawY();
                    MAIN.removeCallbacks(LEAVE);
                    break;
                case MotionEvent.ACTION_MOVE:
                    if (Math.abs(dx) > Math.abs(dy)) { box.setTranslationX(dx); box.setTranslationY(0); }
                    else { box.setTranslationX(0); box.setTranslationY(Math.min(0, dy)); }
                    break;
                case MotionEvent.ACTION_UP:
                    if (Math.abs(dx) < slop && Math.abs(dy) < slop) {
                        v.performClick();
                        leave(0, -1);
                        try { if (tap != null) c.startActivity(tap.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception ignored) { /* the notification is still there */ }
                        if (clears) ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).cancel(id);
                    } else if (Math.abs(dx) > 70 * d && Math.abs(dx) > Math.abs(dy)) leave(dx > 0 ? 1 : -1, 0);
                    else if (dy < -22 * d) leave(0, -1);
                    else { box.animate().translationX(0).translationY(0).setDuration(180).start(); MAIN.postDelayed(LEAVE, Math.min(stays, 4000)); }
                    break;
                case MotionEvent.ACTION_CANCEL:
                    box.animate().translationX(0).translationY(0).setDuration(180).start();
                    MAIN.postDelayed(LEAVE, 4000);
                    break;
                default:
            }
            return true;
        });
    }

    /** Its notification isn't wanted any more: so the card goes too */
    static void hide(int id) {
        HabitReminders.onMain(() -> { if (up != null && upId == id) leave(0, -1); });
    }

    private static void leave(int x, int y) {
        MAIN.removeCallbacks(LEAVE);
        final View v = up;
        if (v == null) return;
        final WindowManager w = host;
        up = null;
        View box = ((FrameLayout) v).getChildAt(0);
        box.animate().translationX(x * v.getWidth()).translationY(y * v.getHeight()).alpha(0f).setDuration(220).start();
        MAIN.postDelayed(() -> { try { w.removeViewImmediate(v); } catch (Exception ignored) { /* already gone */ } }, 260);
    }

    /** Takes the one before away at once: a new one is coming */
    private static void take() {
        MAIN.removeCallbacks(LEAVE);
        if (up != null) try { host.removeViewImmediate(up); } catch (Exception ignored) { /* already gone */ }
        up = null;
    }

    private static GradientDrawable round(int color, float r) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(r);
        return g;
    }
}
