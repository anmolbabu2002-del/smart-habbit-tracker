package com.anmoljha.ultradian;

import android.animation.ObjectAnimator;
import android.animation.PropertyValuesHolder;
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
 * What Habit Lock looks like: loud on purpose. The app's orange, full screen, with rays bursting out
 * behind a fired-up Noto, one short line (app/src/lib/lockWords.ts), the habits still open and one big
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
        root.setBackground(new Burst(dp(small ? 128 : 226)));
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

    /** The background: hot orange from top to bottom, rays from behind Noto, a glow where they start */
    private static final class Burst extends Drawable {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final float y;

        Burst(float y) { this.y = y; }

        @Override public void draw(Canvas g) {
            float w = getBounds().width(), h = getBounds().height(), x = w / 2, far = w + h;
            p.setShader(new LinearGradient(0, 0, 0, h, new int[] {Color.parseColor("#FF9A1F"), Color.parseColor("#FF6A1A"), Color.parseColor("#EE3B1B")}, new float[] {0f, 0.45f, 1f}, Shader.TileMode.CLAMP));
            g.drawRect(0, 0, w, h, p);
            p.setShader(new RadialGradient(x, y, h * 0.62f, new int[] {Color.parseColor("#4DFFE08A"), Color.parseColor("#24FFD27A"), Color.TRANSPARENT}, new float[] {0f, 0.5f, 1f}, Shader.TileMode.CLAMP));
            Path rays = new Path();
            for (int i = 0; i < 14; i++) {
                double a = Math.PI * 2 * i / 14 + 0.12, b = a + Math.PI / 14;
                rays.moveTo(x, y);
                rays.lineTo(x + (float) Math.cos(a) * far, y + (float) Math.sin(a) * far);
                rays.lineTo(x + (float) Math.cos(b) * far, y + (float) Math.sin(b) * far);
                rays.close();
            }
            g.drawPath(rays, p);
            p.setShader(new RadialGradient(x, y, w * 0.42f, new int[] {Color.parseColor("#A6FFE9A8"), Color.TRANSPARENT}, null, Shader.TileMode.CLAMP));
            g.drawCircle(x, y, w * 0.42f, p);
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
        pill.setBackground(round("#33FFFFFF", 99, null));
        ImageView lock = new ImageView(c);
        lock.setImageResource(R.drawable.ic_lock_small);
        lock.setColorFilter(Color.WHITE);
        pill.addView(lock, new LinearLayout.LayoutParams(dp(16), dp(16)));
        TextView until = text("Locked until " + until(), 13, WHITE, true);
        until.setPadding(dp(6), 0, 0, 0);
        pill.addView(until);
        box.addView(pill, new LinearLayout.LayoutParams(-2, -2));

        ImageView noto = new ImageView(c);
        noto.setImageResource(R.drawable.noto_go);
        int size = dp(small ? 112 : 208);
        LinearLayout.LayoutParams np = new LinearLayout.LayoutParams(size, size);
        np.topMargin = dp(small ? 6 : 30);
        box.addView(noto, np);
        // up for it: two quick hops, then a breath
        noto.setPivotX(size / 2f);
        noto.setPivotY(size);
        ObjectAnimator hop = ObjectAnimator.ofPropertyValuesHolder(noto,
                PropertyValuesHolder.ofFloat("translationY", 0, 0, -dp(14), 0, -dp(8), 0, 0, 0),
                PropertyValuesHolder.ofFloat("scaleY", 1f, 0.93f, 1.04f, 0.95f, 1.02f, 0.97f, 1f, 1f),
                PropertyValuesHolder.ofFloat("scaleX", 1f, 1.05f, 0.98f, 1.03f, 0.99f, 1.02f, 1f, 1f));
        hop.setDuration(1700);
        hop.setRepeatCount(ValueAnimator.INFINITE);
        noto.addOnAttachStateChangeListener(new View.OnAttachStateChangeListener() {
            @Override public void onViewAttachedToWindow(View v) { hop.start(); }
            @Override public void onViewDetachedFromWindow(View v) { hop.cancel(); }
        });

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
        list.setBackground(chunky(WHITE, "#F3C9AE", 20));
        list.setPadding(dp(12), dp(6), dp(14), dp(10));
        int most = small ? 1 : 3, shown = pending.size() > most ? Math.max(1, most - 1) : pending.size();
        List<NotoWidget.Habit> all = NotoWidget.habits(c);
        for (int i = 0; i < shown; i++) list.addView(row(pending.get(i), all), wide(dp(54)));
        if (shown < pending.size()) {
            TextView more = text("and " + (pending.size() - shown) + " more", 14, SOFT, false);
            more.setPadding(0, dp(4), 0, dp(4));
            list.addView(more, wide(-2));
        }
        list.setOnClickListener(v -> host.doNow());
        LinearLayout.LayoutParams lp = wide(-2);
        lp.topMargin = dp(small ? 10 : 18);
        if (shown > 0) box.addView(list, lp);

        LinearLayout.LayoutParams bp = wide(dp(62));
        bp.topMargin = dp(small ? 10 : 16);
        box.addView(button(go(app, turn), v -> host.doNow()), bp);
        LinearLayout.LayoutParams hp = wide(dp(44));
        hp.topMargin = dp(2);
        box.addView(quiet("Close " + app, 15, WHITE, v -> host.leave()), hp);

        if (HabitLock.cryosLeft(c) > 0) {
            LinearLayout cryo = new LinearLayout(c);
            cryo.setGravity(Gravity.CENTER);
            cryo.setPadding(dp(10), 0, dp(14), 0);
            cryo.setBackground(round("#2EFFFFFF", 99, null));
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
        r.addView(tile, new LinearLayout.LayoutParams(dp(40), dp(40)));
        TextView t = text(name, 16, INK, false);
        t.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        t.setSingleLine(true);
        t.setEllipsize(TextUtils.TruncateAt.END);
        t.setPadding(dp(12), 0, dp(10), 0);
        r.addView(t, new LinearLayout.LayoutParams(0, -2, 1f));
        View open = new View(c); // still open: an empty tick circle
        GradientDrawable ring = new GradientDrawable();
        ring.setShape(GradientDrawable.OVAL);
        ring.setStroke(dp(2.5f), Color.parseColor(LINE));
        open.setBackground(ring);
        r.addView(open, new LinearLayout.LayoutParams(dp(26), dp(26)));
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
        card.addView(button("Nah, I got this", v -> show(false)), bp);
        LinearLayout.LayoutParams hp = wide(-2);
        hp.topMargin = dp(10);
        card.addView(hold(), hp);

        FrameLayout.LayoutParams cp = new FrameLayout.LayoutParams(-1, -2, Gravity.CENTER);
        cp.setMargins(dp(small ? 20 : 32), 0, dp(small ? 20 : 32), 0);
        shade.addView(card, cp);
        return shade;
    }

    /** What the bar says while it's held, to give the urge time to pass */
    static String holdLine(int secondsLeft) {
        return secondsLeft > 23 ? "Is today really that day?"
                : secondsLeft > 15 ? "Two minutes is all it takes."
                : secondsLeft > 7 ? "Let go, and today is still yours."
                : "Last chance to keep it.";
    }

    private View hold() {
        LinearLayout wrap = new LinearLayout(c);
        wrap.setOrientation(LinearLayout.VERTICAL);
        final String label = "Hold " + HOLD_SECONDS + " seconds to freeze";
        final TextView bar = text(label, 14, FAINT, false);
        bar.setBackground(round("#F4F6FA", 14, LINE));
        wrap.addView(bar, wide(dp(44)));
        final TextView note = text(" ", 13, FAINT, false);
        note.setPadding(0, dp(8), 0, 0);
        wrap.addView(note, wide(-2));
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
                note.setText(holdLine(left));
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

    /** The app's main button: yellow, the one thing brighter than the background, with its darker edge underneath */
    private View button(String label, View.OnClickListener go) {
        TextView b = text(label, 20, INK, true);
        b.setBackground(chunky("#FFD02E", "#E0A100", 20));
        b.setPadding(0, 0, 0, dp(4));
        b.setOnClickListener(v -> { v.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY); go.onClick(v); });
        return b;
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
