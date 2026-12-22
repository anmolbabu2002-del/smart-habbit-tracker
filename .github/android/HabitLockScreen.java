package com.anmoljha.ultradian;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Color;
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
import android.view.animation.AccelerateDecelerateInterpolator;
import android.view.animation.Animation;
import android.view.animation.ScaleAnimation;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.util.List;

/**
 * What Habit Lock looks like, in the app's own style: its light (or dark) background, white cards,
 * orange button and font. Noto is on your side here, never cross: one honest reason why this app
 * waits (app/src/lib/lockWords.ts), the habits still open, one button to do them.
 *
 * "Use a Cryo" is a small link at the very bottom. It opens a warning first (what it costs), and
 * then has to be held for 30 seconds: on purpose a dull grey bar with no buzz or colour, and letting
 * go starts it over. That's long enough for the urge to pass.
 */
final class HabitLockScreen {
    interface Host {
        void doNow();
        void leave();
        /** The Cryo warning was opened or closed (kept if the phone makes us put the screen back) */
        void warning(boolean open);
        /** The hold is complete: true if there was a Cryo to spend */
        boolean spendCryo();
    }

    static final int HOLD_SECONDS = 30;

    private final Context c;
    private final String app;
    private final int turn;
    private final Host host;
    private final String bg, card, line, ink, soft, faint;
    private final boolean small; // a short screen: everything a little tighter, so the button is always in sight
    private FrameLayout stage;
    /** A finger is on the Cryo bar right now: don't rebuild the screen under it */
    boolean holding = false;

    HabitLockScreen(Context c, String app, int turn, Host host) {
        this.c = c;
        this.app = app;
        this.turn = turn;
        this.host = host;
        android.util.DisplayMetrics m = c.getResources().getDisplayMetrics();
        small = m.heightPixels / m.density < 660;
        boolean dark = HabitLock.prefs(c).getBoolean("dark", false);
        bg = dark ? "#131820" : "#F7F9FC";
        card = dark ? "#1C2330" : "#FFFFFF";
        line = dark ? "#2C3546" : "#E5E8EF";
        ink = dark ? "#EEF1F7" : "#2F3542";
        soft = dark ? "#9AA3B5" : "#6B7385";
        faint = dark ? "#7C869B" : "#8A92A3";
    }

    View build(boolean warning) {
        ScrollView root = new ScrollView(c);
        root.setFillViewport(true);
        root.setVerticalScrollBarEnabled(false);
        root.setClickable(true); // swallow touches meant for the app underneath
        // the app's background, with Today's warm wash at the top
        GradientDrawable base = new GradientDrawable();
        base.setColor(Color.parseColor(bg));
        GradientDrawable wash = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, "#131820".equals(bg)
                ? new int[] {Color.parseColor("#33FF8C42"), Color.parseColor("#00FF8C42")}
                : new int[] {Color.parseColor("#FFDCC0"), Color.parseColor("#FFEEDF"), Color.parseColor("#F7F9FC")});
        LayerDrawable paint = new LayerDrawable(new Drawable[] {base, wash});
        paint.setLayerInset(1, 0, 0, 0, Math.round(c.getResources().getDisplayMetrics().heightPixels * 0.45f));
        root.setBackground(paint);
        stage = new FrameLayout(c);
        root.addView(stage, new ScrollView.LayoutParams(-1, -1));
        stage.addView(warning && HabitLock.cryosLeft(c) > 0 ? cryoWarning() : reason());
        return root;
    }

    private void show(boolean warning) {
        host.warning(warning);
        stage.removeAllViews();
        stage.addView(warning ? cryoWarning() : reason());
    }

    // ── why this app waits ──

    private View reason() {
        LinearLayout box = column();
        List<String> pending = HabitLock.pending(c);

        LinearLayout pill = new LinearLayout(c);
        pill.setGravity(Gravity.CENTER_VERTICAL);
        pill.setPadding(dp(11), dp(6), dp(14), dp(6));
        pill.setBackground(round(card, 99, line));
        ImageView lock = new ImageView(c);
        lock.setImageResource(R.drawable.ic_lock_small);
        pill.addView(lock, new LinearLayout.LayoutParams(dp(16), dp(16)));
        TextView until = text("Habit Lock until " + until(), 13, soft, false);
        until.setPadding(dp(6), 0, 0, 0);
        pill.addView(until);
        box.addView(pill, new LinearLayout.LayoutParams(-2, -2));
        box.addView(space(1f));

        ImageView noto = new ImageView(c);
        noto.setImageResource(R.drawable.noto_care);
        LinearLayout.LayoutParams np = new LinearLayout.LayoutParams(dp(small ? 84 : 136), dp(small ? 84 : 136));
        np.topMargin = dp(small ? 8 : 12);
        np.bottomMargin = dp(small ? 6 : 12);
        box.addView(noto, np);
        // breathing, slow and calm
        ScaleAnimation breathe = new ScaleAnimation(1f, 1.025f, 1f, 0.985f, Animation.RELATIVE_TO_SELF, 0.5f, Animation.RELATIVE_TO_SELF, 1f);
        breathe.setDuration(1900);
        breathe.setRepeatMode(Animation.REVERSE);
        breathe.setRepeatCount(Animation.INFINITE);
        breathe.setInterpolator(new AccelerateDecelerateInterpolator());
        noto.startAnimation(breathe);

        String[] words = HabitLock.lockWords(c, app, turn);
        TextView title = text(words[0], small ? 23 : 27, ink, true);
        box.addView(title, wide(-2));
        TextView why = text(words[1], 16.5f, soft, false);
        why.setPadding(dp(4), dp(8), dp(4), 0);
        box.addView(why, wide(-2));

        // what's still open, like the rows on Today
        LinearLayout list = new LinearLayout(c);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setBackground(chunky(card, line, 18));
        list.setPadding(dp(12), dp(6), dp(14), dp(10));
        int most = small ? 1 : 3, shown = pending.size() > most ? Math.max(1, most - 1) : pending.size();
        List<NotoWidget.Habit> all = NotoWidget.habits(c);
        for (int i = 0; i < shown; i++) list.addView(row(pending.get(i), all), wide(dp(54)));
        if (shown < pending.size()) {
            TextView more = text("and " + (pending.size() - shown) + " more", 14, soft, false);
            more.setPadding(0, dp(4), 0, dp(4));
            list.addView(more, wide(-2));
        }
        list.setOnClickListener(v -> host.doNow());
        LinearLayout.LayoutParams lp = wide(-2);
        lp.topMargin = dp(small ? 12 : 20);
        if (shown > 0) box.addView(list, lp);
        box.addView(space(1f));

        LinearLayout.LayoutParams bp = wide(dp(58));
        bp.topMargin = dp(small ? 12 : 20);
        box.addView(button("Do " + (pending.size() == 1 ? "it" : "them") + " now", v -> host.doNow()), bp);
        LinearLayout.LayoutParams hp = wide(dp(46));
        hp.topMargin = dp(4);
        box.addView(quiet("Close " + app, 15, soft, v -> host.leave()), hp);

        int left = HabitLock.cryosLeft(c);
        if (left > 0) {
            LinearLayout cryo = new LinearLayout(c);
            cryo.setGravity(Gravity.CENTER);
            cryo.setPadding(dp(14), 0, dp(14), 0);
            ImageView flake = new ImageView(c);
            flake.setImageResource(R.drawable.ic_cryo);
            flake.setAlpha(0.75f);
            cryo.addView(flake, new LinearLayout.LayoutParams(dp(14), dp(14)));
            TextView t = text("Use a Cryo", 13, faint, false);
            t.setPadding(dp(5), 0, 0, 0);
            cryo.addView(t);
            cryo.setOnClickListener(v -> show(true));
            box.addView(cryo, new LinearLayout.LayoutParams(-2, dp(40)));
        } else {
            TextView none = text("No Cryos left until Monday", 13, faint, false);
            box.addView(none, wide(dp(40)));
        }
        return box;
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
        TextView t = text(name, 16, ink, false);
        t.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        t.setSingleLine(true);
        t.setEllipsize(TextUtils.TruncateAt.END);
        t.setPadding(dp(12), 0, dp(10), 0);
        r.addView(t, new LinearLayout.LayoutParams(0, -2, 1f));
        View open = new View(c); // still open: an empty tick circle
        GradientDrawable ring = new GradientDrawable();
        ring.setShape(GradientDrawable.OVAL);
        ring.setStroke(dp(2.5f), Color.parseColor(line));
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

    // ── the Cryo: a warning, then a long, dull hold ──

    private View cryoWarning() {
        LinearLayout box = column();
        int left = HabitLock.cryosLeft(c), streak = HabitLock.streak(c);
        box.addView(space(1f));
        FrameLayout disc = new FrameLayout(c); // (left out on a short screen)
        disc.setBackground(round("#131820".equals(bg) ? "#10314A" : "#DDF4FF", 99, null));
        ImageView flake = new ImageView(c);
        flake.setImageResource(R.drawable.ic_cryo);
        FrameLayout.LayoutParams fp = new FrameLayout.LayoutParams(dp(34), dp(34), Gravity.CENTER);
        disc.addView(flake, fp);
        LinearLayout.LayoutParams dpz = new LinearLayout.LayoutParams(dp(68), dp(68));
        dpz.bottomMargin = dp(16);
        if (!small) box.addView(disc, dpz);
        box.addView(text("Before you use a Cryo", 25, ink, true), wide(-2));

        LinearLayout facts = new LinearLayout(c);
        facts.setOrientation(LinearLayout.VERTICAL);
        facts.setBackground(chunky(card, line, 18));
        facts.setPadding(dp(18), dp(small ? 4 : 8), dp(18), dp(small ? 8 : 12));
        facts.addView(fact("You give up today", streak > 0
                ? "Your " + streak + "-day streak is saved, but today won\u2019t add to it, even if you finish later."
                : "Today won\u2019t start a streak, even if you finish later."));
        facts.addView(fact(left == 1 ? "This is your last one" : "You\u2019ll have " + (left - 1) + " left",
                left == 1 ? "No more until Monday. Miss another day and your streak ends." : "You only get 2 a week. Keep them for days you truly can\u2019t."));
        facts.addView(fact(app + " opens until " + until(), "And your habits will still be waiting."));
        LinearLayout.LayoutParams xp = wide(-2);
        xp.topMargin = dp(18);
        box.addView(facts, xp);
        box.addView(space(1f));

        LinearLayout.LayoutParams bp = wide(dp(58));
        bp.topMargin = dp(20);
        box.addView(button("Keep my day", v -> show(false)), bp);
        LinearLayout.LayoutParams hp = wide(-2);
        hp.topMargin = dp(14);
        box.addView(hold(), hp);
        return box;
    }

    private View fact(String head, String body) {
        LinearLayout f = new LinearLayout(c);
        f.setOrientation(LinearLayout.VERTICAL);
        f.setPadding(0, dp(small ? 6 : 9), 0, dp(small ? 6 : 9));
        TextView a = text(head, 16, ink, true), b = text(body, 14.5f, soft, false);
        a.setGravity(Gravity.START);
        b.setGravity(Gravity.START);
        b.setPadding(0, dp(2), 0, 0);
        f.addView(a);
        f.addView(b);
        return f;
    }

    /** What the bar says while it's held, to give the urge time to pass */
    static String holdLine(int secondsLeft) {
        return secondsLeft > 23 ? "Is today really that day?"
                : secondsLeft > 15 ? "The first two minutes of a habit are the hardest."
                : secondsLeft > 7 ? "Let go, and today is still yours."
                : "Last chance to keep it.";
    }

    private View hold() {
        LinearLayout wrap = new LinearLayout(c);
        wrap.setOrientation(LinearLayout.VERTICAL);
        final String label = "Hold for " + HOLD_SECONDS + " seconds to use it";
        final TextView bar = text(label, 14, faint, false);
        bar.setBackground(round(bg, 12, line));
        wrap.addView(bar, wide(dp(44)));
        final TextView note = text(" ", 13, faint, false);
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
            bar.setText(spent ? "Cryo used. Open until " + until() : "No Cryo left");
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

    private LinearLayout column() {
        LinearLayout box = new LinearLayout(c);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER_HORIZONTAL);
        box.setPadding(dp(24), dp(small ? 30 : 48), dp(24), dp(small ? 10 : 20));
        box.setLayoutParams(new FrameLayout.LayoutParams(-1, -1));
        return box;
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

    /** The app's main button: orange with its darker edge underneath */
    private View button(String label, View.OnClickListener go) {
        TextView b = text(label, 18, "#FFFFFF", true);
        b.setBackground(chunky("#FF8C42", "#E26B1F", 18));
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
        boolean flat = fill.equals(card);
        LayerDrawable d = new LayerDrawable(new Drawable[] {round(edge, radius, null), round(fill, radius, flat ? edge : null)});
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
