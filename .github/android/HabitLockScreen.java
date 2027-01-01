package com.anmoljha.ultradian;

import android.animation.ObjectAnimator;
import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.ColorFilter;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PixelFormat;
import android.graphics.RadialGradient;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.LayerDrawable;
import android.os.Build;
import android.os.SystemClock;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.animation.OvershootInterpolator;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.util.List;

/**
 * What Habit Lock looks like: loud on purpose. The app's orange, full screen, a kind, calm Noto, one short line (app/src/lib/lockWords.ts), the habits still open and one big
 * button whose words change every time. On the user's side, never cross.
 *
 * "Use a Cryo" is a small chip at the very bottom. It opens a small card first (what it costs), and
 * then has to be held for 30 seconds: on purpose a dull grey bar with no buzz or colour, and letting
 * go starts it over. That's long enough for the urge to pass.
 */
final class HabitLockScreen {
    interface Host {
        void doNow();
        void leave();
        /** The Cryo card was opened or closed (kept if the phone makes us put the screen back) */
        void warning(boolean open);
        /** The hold is complete: true if there was a Cryo to spend */
        boolean spendCryo();
    }

    static final int HOLD_SECONDS = 30;
    /** The main button's words, the next one each time a locked app is opened */
    static final String[] GO = {
        "Let\u2019s gooo!", "We ain\u2019t giving up", "I got this", "Watch me", "Time to work", "No excuses today", "One more win",
        "Let\u2019s get it", "I show up", "Game on", "Not today, {app}", "Do it now", "Lock in", "Make today count", "Earn the evening"
    };
    private static final String INK = "#2F3542", SOFT = "#6B7385", FAINT = "#8A92A3", LINE = "#E5E8EF", WHITE = "#FFFFFF";

    private final Context c;
    private final String app;
    private final int turn;
    private final Host host;
    private final boolean small; // a short screen: everything a little tighter, so the button is always in sight
    private FrameLayout root;
    private View popup;
    /** A finger is on the Cryo bar right now: don't rebuild the screen under it */
    boolean holding = false;

    HabitLockScreen(Context c, String app, int turn, Host host) {
        this.c = c;
        this.app = app;
        this.turn = turn;
        this.host = host;
        android.util.DisplayMetrics m = c.getResources().getDisplayMetrics();
        small = m.heightPixels / m.density < 660;
    }

    View build(boolean warning) {
        root = new FrameLayout(c);
        root.setClickable(true); // swallow touches meant for the app underneath
        root.setBackground(new Glow(dp(small ? 128 : 206)));
        ScrollView page = new ScrollView(c);
        page.setFillViewport(true);
        page.setVerticalScrollBarEnabled(false);
        page.addView(reason(), new ScrollView.LayoutParams(-1, -1));
        root.addView(page, new FrameLayout.LayoutParams(-1, -1));
        if (warning && HabitLock.cryosLeft(c) > 0) { popup = cryoCard(); root.addView(popup); }
        return root;
    }

    private void show(boolean warning) {
        host.warning(warning);
        if (popup != null) root.removeView(popup);
        popup = null;
        if (!warning) return;
        popup = cryoCard();
        root.addView(popup);
        popup.setAlpha(0f);
        popup.animate().alpha(1f).setDuration(160).start();
        View card = ((ViewGroup) popup).getChildAt(0);
        card.setScaleX(0.86f);
        card.setScaleY(0.86f);
        card.animate().scaleX(1f).scaleY(1f).setDuration(260).setInterpolator(new OvershootInterpolator(1.6f)).start();
    }

    /** The background: hot orange from top to bottom, with a soft glow behind Noto */
    private static final class Glow extends Drawable {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final float y;

        Glow(float y) { this.y = y; }

        @Override public void draw(Canvas g) {
            float w = getBounds().width(), h = getBounds().height(), x = w / 2;
            p.setShader(new LinearGradient(0, 0, 0, h, new int[] {Color.parseColor("#FF9A1F"), Color.parseColor("#FF6A1A"), Color.parseColor("#EE3B1B")}, new float[] {0f, 0.45f, 1f}, Shader.TileMode.CLAMP));
            g.drawRect(0, 0, w, h, p);
            p.setShader(new RadialGradient(x, y, w * 0.62f, new int[] {Color.parseColor("#80FFE08A"), Color.TRANSPARENT}, null, Shader.TileMode.CLAMP));
            g.drawCircle(x, y, w * 0.62f, p);
            p.setShader(null);
        }

        @Override public void setAlpha(int a) { /* always solid */ }
        @Override public void setColorFilter(ColorFilter f) { /* none */ }
        @Override public int getOpacity() { return PixelFormat.OPAQUE; }
    }

    // ── why this app waits ──

    private View reason() {
        LinearLayout box = new LinearLayout(c);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER_HORIZONTAL);
        box.setPadding(dp(24), dp(small ? 26 : 48), dp(24), dp(small ? 8 : 18));
        List<String> pending = HabitLock.pending(c);

        LinearLayout pill = new LinearLayout(c);
        pill.setGravity(Gravity.CENTER_VERTICAL);
        pill.setPadding(dp(11), dp(6), dp(14), dp(6));
        pill.setBackground(round("#38FFFFFF", 99, null));
        ImageView lock = new ImageView(c);
        lock.setImageResource(R.drawable.ic_lock_small);
        lock.setColorFilter(Color.WHITE);
        pill.addView(lock, new LinearLayout.LayoutParams(dp(16), dp(16)));
        TextView until = text("Locked until " + until(), 13, WHITE, true);
        until.setPadding(dp(6), 0, 0, 0);
        pill.addView(until);
        box.addView(pill, new LinearLayout.LayoutParams(-2, -2));

        int size = dp(small ? 112 : 188);
        LinearLayout.LayoutParams np = new LinearLayout.LayoutParams(size, size);
        np.topMargin = dp(small ? 6 : 24);
        box.addView(noto(size), np);

        String[] words = HabitLock.lockWords(c, app, turn);
        TextView title = text(words[0], small ? 25 : words[0].length() > 19 ? 32 : 38, WHITE, true);
        title.setShadowLayer(dp(1), 0, dp(2), Color.parseColor("#33A02000"));
        box.addView(title, wide(-2));
        TextView why = text(words[1], small ? 16 : 18, WHITE, true);
        why.setPadding(dp(4), dp(6), dp(4), 0);
        box.addView(why, wide(-2));
        box.addView(space(1f));

        // what's still open, like the rows on Today
        LinearLayout list = new LinearLayout(c);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setBackground(round("#3D8A1D00", 24, null)); // smoked glass, so the button is the one bright thing here
        list.setPadding(dp(13), dp(small ? 2 : 5), dp(14), dp(small ? 2 : 5));
        int most = small ? 1 : 3, shown = pending.size() > most ? Math.max(1, most - 1) : pending.size();
        List<NotoWidget.Habit> all = NotoWidget.habits(c);
        for (int i = 0; i < shown; i++) list.addView(row(pending.get(i), all), wide(dp(small ? 56 : 62)));
        if (shown < pending.size()) {
            TextView more = text("and " + (pending.size() - shown) + " more", 14, "#D9FFFFFF", false);
            more.setPadding(0, dp(4), 0, dp(4));
            list.addView(more, wide(-2));
        }
        list.setOnClickListener(v -> host.doNow());
        LinearLayout.LayoutParams lp = wide(-2);
        lp.topMargin = dp(small ? 10 : 18);
        if (shown > 0) box.addView(list, lp);

        LinearLayout.LayoutParams bp = wide(dp(64));
        bp.topMargin = dp(small ? 10 : 14);
        box.addView(button(go(app, turn), true, v -> host.doNow()), bp);
        LinearLayout.LayoutParams hp = wide(dp(44));
        hp.topMargin = dp(10);
        hp.bottomMargin = dp(small ? 2 : 6);
        View leave = quiet("Close " + app, 15, WHITE, v -> host.leave());
        leave.setBackground(round("#2EFFFFFF", 18, null));
        box.addView(leave, hp);

        if (HabitLock.cryosLeft(c) > 0) {
            LinearLayout cryo = new LinearLayout(c);
            cryo.setGravity(Gravity.CENTER);
            cryo.setPadding(dp(10), 0, dp(14), 0);
            ImageView ice = new ImageView(c);
            ice.setImageResource(R.drawable.ic_cryo);
            cryo.addView(ice, new LinearLayout.LayoutParams(dp(20), dp(20)));
            TextView t = text("Use a Cryo", 13, WHITE, true);
            t.setPadding(dp(6), 0, 0, 0);
            cryo.addView(t);
            cryo.setOnClickListener(v -> show(true));
            box.addView(cryo, new LinearLayout.LayoutParams(-2, dp(34)));
        } else box.addView(text("No Cryos left until Monday", 13, "#CCFFFFFF", false), wide(dp(34)));
        return box;
    }

    private static int waved = -1; // the opening Noto has already waved at (the screen can be put back a few times)

    /** Noto, kind and calm: one small wave hello, then only slow breathing. Nobody likes being shouted or jumped at */
    private View noto(int size) {
        FrameLayout box = new FrameLayout(c);
        ImageView arm = new ImageView(c), body = new ImageView(c);
        arm.setImageResource(R.drawable.noto_lock_arm); // (its own picture, behind the body, so it can move)
        body.setImageResource(R.drawable.noto_lock);
        box.addView(arm, new FrameLayout.LayoutParams(size, size));
        box.addView(body, new FrameLayout.LayoutParams(size, size));
        arm.setPivotX(size * 0.75f); // the shoulder
        arm.setPivotY(size * 0.57f);
        box.setPivotX(size / 2f);
        box.setPivotY(size * 0.86f); // the feet
        ObjectAnimator wave = ObjectAnimator.ofFloat(arm, "rotation", 0, -16, 9, -14, 7, 0);
        wave.setDuration(1700);
        // Still at first: a new copy can take over a second or two after the lock goes up (showOverlay), and drawing
        // the whole screen again and again in that busy moment can freeze a slow phone just as a finger lands
        wave.setStartDelay(1000);
        ObjectAnimator breath = ObjectAnimator.ofFloat(box, "scaleY", 1f, 1.018f, 1f);
        breath.setDuration(4200);
        breath.setRepeatCount(ValueAnimator.INFINITE);
        breath.setStartDelay(3000);
        box.setLayerType(View.LAYER_TYPE_HARDWARE, null); // moved as one picture, not drawn again
        box.addOnAttachStateChangeListener(new View.OnAttachStateChangeListener() {
            @Override public void onViewAttachedToWindow(View v) { breath.start(); if (waved != turn) wave.start(); }
            @Override public void onViewDetachedFromWindow(View v) {
                breath.cancel();
                if (wave.getAnimatedFraction() > 0.5f) waved = turn;
                wave.cancel();
            }
        });
        return box;
    }

    /** The button's words this time (a long app name would not fit in them: then the next one) */
    static String go(String app, int turn) {
        int i = Math.floorMod(TrustedClock.calendar().get(java.util.Calendar.DAY_OF_YEAR) * 4 + turn, GO.length);
        if (GO[i].contains("{app}") && app.length() > 12) i = (i + 1) % GO.length;
        return GO[i].replace("{app}", app);
    }

    private View row(String name, List<NotoWidget.Habit> all) {
        LinearLayout r = new LinearLayout(c);
        r.setGravity(Gravity.CENTER_VERTICAL);
        NotoWidget.Habit h = null;
        for (NotoWidget.Habit x : all) if (x.name.equals(name)) { h = x; break; }
        Bitmap icon = h == null ? null : HabitReminders.habitIcon(c, h);
        ImageView tile = new ImageView(c);
        if (icon != null) tile.setImageBitmap(icon);
        else tile.setImageDrawable(round(tint(h == null ? "orange" : h.color), 11, null));
        r.addView(tile, new LinearLayout.LayoutParams(dp(46), dp(46)));
        TextView t = text(name, 17, WHITE, true);
        t.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        t.setSingleLine(true);
        t.setEllipsize(TextUtils.TruncateAt.END);
        t.setPadding(dp(12), 0, dp(10), 0);
        r.addView(t, new LinearLayout.LayoutParams(0, -2, 1f));
        View open = new View(c); // still open: a faint tick waiting to be earned
        open.setBackground(new Waiting(dp(1)));
        r.addView(open, new LinearLayout.LayoutParams(dp(32), dp(32)));
        return r;
    }

    private static String tint(String color) {
        switch (color) {
            case "mint": return "#A8ECD9";
            case "blue": return "#B5E5FC";
            case "purple": return "#DCC2F6";
            case "yellow": return "#FFE98A";
            case "red": return "#FFC0C0";
            default: return "#FFD2B0";
        }
    }

    // ── the Cryo: a small card with what it costs, then a long, dull hold ──

    private View cryoCard() {
        FrameLayout shade = new FrameLayout(c);
        shade.setBackgroundColor(Color.parseColor("#A6290F05"));
        shade.setLayoutParams(new FrameLayout.LayoutParams(-1, -1));
        shade.setOnClickListener(v -> { if (!holding) show(false); });
        int left = HabitLock.cryosLeft(c), streak = HabitLock.streak(c);

        LinearLayout card = new LinearLayout(c);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER_HORIZONTAL);
        card.setPadding(dp(20), dp(20), dp(20), dp(16));
        card.setBackground(chunky(WHITE, "#BFE6FA", 26));
        card.setClickable(true);

        // the two of this week: the ones left in colour, a used one faded
        LinearLayout ices = new LinearLayout(c);
        for (int i = 0; i < 2; i++) {
            ImageView ice = new ImageView(c);
            ice.setImageResource(R.drawable.ic_cryo);
            if (i >= left) ice.setAlpha(0.22f);
            LinearLayout.LayoutParams ip = new LinearLayout.LayoutParams(dp(46), dp(46));
            ip.setMargins(dp(4), 0, dp(4), 0);
            ices.addView(ice, ip);
        }
        card.addView(ices, new LinearLayout.LayoutParams(-2, -2));
        TextView t = text(left == 1 ? "Your last Cryo?" : "Freeze today?", 24, INK, true);
        t.setPadding(0, dp(8), 0, 0);
        card.addView(t, wide(-2));
        TextView cost = text(streak > 0 ? "Your streak stays at " + streak + ".\nToday won\u2019t count." : "Today won\u2019t count,\neven if you finish.", 15.5f, SOFT, false);
        cost.setPadding(0, dp(4), 0, 0);
        card.addView(cost, wide(-2));
        LinearLayout.LayoutParams bp = wide(dp(56));
        bp.topMargin = dp(16);
        card.addView(button("Nah, I got this", false, v -> show(false)), bp);
        LinearLayout.LayoutParams hp = wide(-2);
        hp.topMargin = dp(10);
        card.addView(hold(), hp);

        FrameLayout.LayoutParams cp = new FrameLayout.LayoutParams(-1, -2, Gravity.CENTER);
        cp.setMargins(dp(small ? 20 : 32), 0, dp(small ? 20 : 32), 0);
        shade.addView(card, cp);
        return shade;
    }

    /** What the bar says while it's held, to give the urge time to pass */
    static String holdLine(int secondsLeft, boolean small) {
        return secondsLeft > 23 ? "Is today really that day?"
                : secondsLeft > 15 ? small ? "Two minutes still counts." : "It’s smaller than it feels."
                : secondsLeft > 7 ? "Let go, and today is still yours."
                : "Last chance to keep it.";
    }

    private View hold() {
        LinearLayout wrap = new LinearLayout(c);
        wrap.setOrientation(LinearLayout.VERTICAL);
        final String label = "Hold " + HOLD_SECONDS + " seconds to freeze";
        final TextView bar = text(label, 14, FAINT, false);
        bar.setBackground(round("#F4F6FA", 14, LINE));
        bar.setTag("hold"); // (so the phone test can find it)
        wrap.addView(bar, wide(dp(44)));
        final TextView note = text(" ", 13, FAINT, false);
        note.setPadding(0, dp(8), 0, 0);
        wrap.addView(note, wide(-2));
        final boolean two = !HabitLock.two(c).isEmpty(); // a day when two minutes count
        final long[] from = {0};
        final Runnable[] tick = {null};
        final Runnable stop = () -> {
            holding = false;
            bar.setKeepScreenOn(false);
            bar.removeCallbacks(tick[0]);
            bar.setText(label);
            note.setText("You let go. It starts over.");
        };
        tick[0] = () -> {
            if (!holding) return;
            if (!bar.isAttachedToWindow()) { stop.run(); return; } // the screen went away under the finger
            long gone = SystemClock.elapsedRealtime() - from[0];
            int left = HOLD_SECONDS - (int) (gone / 1000);
            if (left > 0) {
                bar.setText(String.valueOf(left));
                note.setText(holdLine(left, two));
                bar.postDelayed(tick[0], 200);
                return;
            }
            holding = false;
            bar.setKeepScreenOn(false);
            boolean spent = host.spendCryo();
            bar.setText(spent ? "Frozen. Open until " + until() : "No Cryo left");
            note.setText(" ");
        };
        bar.setOnTouchListener((v, e) -> {
            int act = e.getActionMasked();
            if (act == MotionEvent.ACTION_DOWN) {
                v.getParent().requestDisallowInterceptTouchEvent(true); // a small slide of the thumb isn't a scroll
                holding = true;
                bar.setKeepScreenOn(true);
                from[0] = SystemClock.elapsedRealtime();
                tick[0].run();
            } else if (holding && (act == MotionEvent.ACTION_UP || act == MotionEvent.ACTION_CANCEL || outside(v, e))) stop.run();
            return true;
        });
        return wrap;
    }

    private boolean outside(View v, MotionEvent e) {
        int s = dp(28);
        return e.getX() < -s || e.getY() < -s || e.getX() > v.getWidth() + s || e.getY() > v.getHeight() + s;
    }

    // ── pieces ──

    private String until() {
        return HabitLockService.clockText(HabitLock.prefs(c).getInt("lockUntil", 21 * 60));
    }

    /** The app's font (Nunito); the phone's own bold before Android 8 */
    static Typeface font(Context c, boolean heavy) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            try { return c.getResources().getFont(heavy ? R.font.nunito_black : R.font.nunito_bold); } catch (Exception ignored) { /* the phone's own */ }
        }
        return Typeface.DEFAULT_BOLD;
    }

    private TextView text(String t, float sp, String color, boolean heavy) {
        TextView v = new TextView(c);
        v.setText(t);
        v.setTextColor(Color.parseColor(color));
        v.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        v.setTypeface(font(c, heavy));
        v.setGravity(Gravity.CENTER);
        v.setLineSpacing(0, heavy ? 1.02f : 1.1f);
        return v;
    }

    /** The main button: a glossy raised key with an arrow, that sinks when pressed. White on the orange screen, orange on a white card */
    private View button(String label, boolean white, View.OnClickListener go) {
        TextView b = text(label, 21, white ? "#D9480F" : WHITE, true);
        final int side = dp(6);
        final Key key = new Key(dp(1), side, white);
        b.setBackground(key);
        b.setPadding(0, 0, 0, side);
        b.setOnTouchListener((v, e) -> { // the words go down with the key
            int act = e.getActionMasked();
            boolean down = act == MotionEvent.ACTION_DOWN || act == MotionEvent.ACTION_MOVE && key.down && e.getX() >= 0 && e.getY() >= 0 && e.getX() <= v.getWidth() && e.getY() <= v.getHeight();
            if (key.down != down) { key.down = down; key.invalidateSelf(); v.setPadding(0, down ? side - dp(2) : 0, 0, down ? dp(2) : side); }
            return false;
        });
        b.setOnClickListener(v -> { v.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY); go.onClick(v); });
        return b;
    }

    /** A drawing made for this screen: never faded or tinted from outside */
    private abstract static class Art extends Drawable {
        final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        final float u; // one dp

        Art(float u) { this.u = u; }

        void line(Canvas g, int color, float width, float... xy) {
            Path l = new Path();
            for (int i = 0; i < xy.length; i += 2) if (i == 0) l.moveTo(xy[0], xy[1]); else l.lineTo(xy[i], xy[i + 1]);
            p.setShader(null);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(width);
            p.setStrokeCap(Paint.Cap.ROUND);
            p.setStrokeJoin(Paint.Join.ROUND);
            p.setColor(color);
            g.drawPath(l, p);
            p.setStyle(Paint.Style.FILL);
        }

        @Override public void setAlpha(int a) { /* always solid */ }
        @Override public void setColorFilter(ColorFilter f) { /* none */ }
        @Override public int getOpacity() { return PixelFormat.TRANSLUCENT; }
    }

    private static final class Key extends Art {
        private final float side;
        private final boolean white;
        boolean down = false;

        Key(float u, float side, boolean white) { super(u); this.side = side; this.white = white; }

        @Override public void draw(Canvas g) {
            float w = getBounds().width(), h = getBounds().height(), r = 22 * u, y = down ? side - 2 * u : 0, b = y + h - side;
            p.setShader(null);
            p.setColor(Color.parseColor(white ? "#B3360C" : "#C2541A"));
            g.drawRoundRect(0, y + 2 * u, w, h, r, r, p); // its side
            int[] face = white ? new int[] {Color.WHITE, Color.WHITE, Color.parseColor("#FFEADB")} : new int[] {Color.parseColor("#FFA868"), Color.parseColor("#FF8C42"), Color.parseColor("#FA7B2D")};
            p.setShader(new LinearGradient(0, y, 0, b, face, new float[] {0f, 0.45f, 1f}, Shader.TileMode.CLAMP));
            g.drawRoundRect(0, y, w, b, r, r, p);
            float m = (y + b) / 2, x = w - 29 * u; // the arrow, in its own round spot
            p.setShader(null);
            p.setColor(Color.parseColor(white ? "#FF6A1A" : "#40FFFFFF"));
            g.drawCircle(x, m, 16 * u, p);
            line(g, Color.WHITE, 2.5f * u, x - 5 * u, m, x + 5 * u, m);
            line(g, Color.WHITE, 2.5f * u, x + 0.8f * u, m - 4.4f * u, x + 5.2f * u, m, x + 0.8f * u, m + 4.4f * u);
        }
    }

    private static final class Waiting extends Art {
        Waiting(float u) { super(u); }

        @Override public void draw(Canvas g) {
            float c = getBounds().width() / 2f;
            p.setShader(null);
            p.setColor(Color.parseColor("#2BFFFFFF"));
            g.drawCircle(c, c, c, p);
            line(g, Color.parseColor("#99FFFFFF"), 2.8f * u, c - 4.8f * u, c + 0.4f * u, c - 1.6f * u, c + 3.6f * u, c + 5 * u, c - 3.6f * u);
        }
    }

    private View quiet(String label, float sp, String color, View.OnClickListener go) {
        TextView b = text(label, sp, color, false);
        b.setOnClickListener(go);
        return b;
    }

    /** A filled shape with a thicker bottom edge, like every card and button in the app */
    private Drawable chunky(String fill, String edge, int radius) {
        LayerDrawable d = new LayerDrawable(new Drawable[] {round(edge, radius, null), round(fill, radius, null)});
        d.setLayerInset(1, 0, 0, 0, dp(4));
        return d;
    }

    private GradientDrawable round(String color, int radius, String stroke) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(Color.parseColor(color));
        g.setCornerRadius(dp(radius));
        if (stroke != null) g.setStroke(dp(1.5f), Color.parseColor(stroke));
        return g;
    }

    private LinearLayout.LayoutParams wide(int height) {
        return new LinearLayout.LayoutParams(-1, height);
    }

    private View space(float weight) {
        View v = new View(c);
        v.setLayoutParams(new LinearLayout.LayoutParams(1, 0, weight));
        return v;
    }

    private int dp(float v) {
        return Math.round(v * c.getResources().getDisplayMetrics().density);
    }
}
