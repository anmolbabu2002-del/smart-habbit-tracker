package com.anmoljha.ultradian;

import android.app.Notification;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.os.Build;
import android.os.SystemClock;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;
import java.util.ArrayList;
import java.util.List;

/**
 * How a notification looks: one of Noto's designs (NotoDesigns), or a plain notification like any other. The phone puts
 * the parts together: what's behind, the picture, and the words, which are drawn here in the app's own letters. At most
 * one thing moves, once, when it appears (from the layout), and then it rests. A tap opens the app.
 * What it says and which design: NotoNudge. When, and for how long: HabitReminders.
 */
final class NotoCard {
    private NotoCard() {}

    /** What's on it */
    static final class Face {
        String design = "onright", scene, head, sub = "";
        long countdown;             // a clock running down from this many ms, 0 = none
        NotoWidget.Habit habit;     // about this one: its icon is the picture, and it leaves once that's done
        String habits = "";         // (about several: all of them)
        int done, total, streak, luck;
        boolean full;               // the whole box in colour: Android allows that only for what's going on right now
        Face(String design, String scene, String head) { this.design = design; this.scene = scene; this.head = head; }
        Face(NotoNudge.Msg m, NotoNudge n) {
            design = m.design; scene = m.scene; head = m.head(); sub = m.sub();
            done = n.done; total = n.total; streak = n.streak; luck = (int) (n.today * 7 + head.length());
        }
    }

    private static int id(Context c, String name, String type) { return c.getResources().getIdentifier(name, type, c.getPackageName()); }
    private static int pic(Context c, String name) { return id(c, name, "drawable"); }

    static Notification.Builder draw(Context c, Notification.Builder b, Face f) {
        if (f.head.isEmpty()) f.head = "Your habit";
        String line = f.sub.isEmpty() ? f.head : f.head + (Character.isUpperCase(f.sub.charAt(0)) && !".?!".contains(f.head.substring(f.head.length() - 1)) ? ". " : " ") + f.sub;
        b.setContentTitle(f.head).setContentText(f.sub); // (also what a screen reader or a watch gets)
        Bitmap icon = f.habit == null || f.head.equals("Your habit") ? null : HabitReminders.habitIcon(c, f.habit);
        if (f.habit != null) { // it leaves once that's done, and never stays into the next day (HabitReminders.sweep)
            android.os.Bundle e = new android.os.Bundle();
            e.putString("habits", f.habits.isEmpty() ? f.habit.id : f.habits);
            e.putString("day", HabitLock.today());
            b.addExtras(e);
        }
        if (f.design.startsWith("plain") && !f.design.equals("plainly")) { // it must fit on its rows as it is
            boolean goesOn = !f.sub.isEmpty() && Character.isLowerCase(f.sub.charAt(0));
            String title = goesOn ? line : f.head, text = goesOn ? "" : f.sub;
            int cut = Math.max(title.indexOf(". "), title.indexOf("? "));
            if (!fits(c, title, true, 0) && text.isEmpty() && cut > 0) { f.head = title.substring(0, cut + 1); f.sub = text = title.substring(cut + 2); title = f.head; b.setContentTitle(title).setContentText(text); }
            if (!fits(c, title, true, 0) || !fits(c, text, false, 0)) f.design = new String[] {"saysnow", "sayink", "sayblue"}[Math.floorMod(f.luck, 3)];
            else if (!fits(c, title, true, 52) || !fits(c, text, false, 52)) f.design = "plain"; // (no room for the picture)
        }
        if (f.design.startsWith("plain")) { // like any other notification
            if (!f.sub.isEmpty() && Character.isLowerCase(f.sub.charAt(0))) { f.head = line; f.sub = ""; b.setContentTitle(line).setContentText(""); } // (one sentence, one row)
            if (f.design.equals("plainpic")) {
                int art = pic(c, "art_" + f.scene + "_m");
                Bitmap large = icon != null ? icon : art == 0 ? null : android.graphics.BitmapFactory.decodeResource(c.getResources(), art);
                if (large != null) b.setLargeIcon(large);
            }
            return b.setStyle(new Notification.BigTextStyle().bigText(f.sub));
        }
        android.os.Bundle e = new android.os.Bundle(); // (for the whole card, if Noto shows it itself: NotoPopup)
        e.putStringArray("face", new String[] {f.design, f.scene, f.head, f.sub, f.habit == null ? "" : f.habit.id});
        e.putLongArray("faceIs", new long[] {f.countdown > 0 ? System.currentTimeMillis() + f.countdown : 0, f.done, f.total, f.streak, f.luck});
        b.addExtras(e);
        NotoDesigns.D d = design(f);
        String[] s = scene(f);
        RemoteViews row = row(c, d, f, s, icon, line);
        if (f.full && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) { // (a phone that doesn't do it shows the same on its own white or black)
            boolean night = (c.getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK) == android.content.res.Configuration.UI_MODE_NIGHT_YES;
            boolean blue = f.countdown == 0 && s[1].matches("bg_(ember|orange|gold|red)"); // (so its picture stands out)
            b.setColorized(true).setColor(blue ? night ? 0xFF0B5F92 : 0xFF5CC6F8 : night ? 0xFFB04A10 : 0xFFFF9A50);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) { // (the same folded, opened, and popped up by the phone: there's nothing to pull open)
            b.setStyle(new Notification.DecoratedCustomViewStyle()).setCustomContentView(row).setCustomBigContentView(row);
        } else {
            b.setContent(row).setStyle(new Notification.BigTextStyle().bigText(f.sub));
        }
        return b;
    }

    private static NotoDesigns.D design(Face f) { NotoDesigns.D d = NotoDesigns.of(f.design); return d != null ? d : NotoDesigns.of("onright"); }
    private static String[] scene(Face f) { String[] s = NotoScenes.of(f.scene); return s != null ? s : NotoScenes.of("i_star"); }

    /** The whole card of a notification made here, for NotoPopup; null for a plain one */
    static RemoteViews card(Context c, Notification n) {
        String[] t = n.extras.getStringArray("face");
        long[] v = n.extras.getLongArray("faceIs");
        if (t == null || v == null) return null;
        Face f = new Face(t[0], t[1], t[2]);
        f.sub = t[3];
        f.countdown = v[0] > 0 ? Math.max(1000, v[0] - System.currentTimeMillis()) : 0;
        f.done = (int) v[1]; f.total = (int) v[2]; f.streak = (int) v[3]; f.luck = (int) v[4];
        Bitmap icon = null;
        if (!t[4].isEmpty() && !f.head.equals("Your habit")) for (NotoWidget.Habit h : NotoWidget.habits(c)) if (h.id.equals(t[4])) icon = HabitReminders.habitIcon(c, h);
        return card(c, design(f), f, scene(f), icon, f.head + ". " + f.sub);
    }

    private static RemoteViews card(Context c, NotoDesigns.D d, Face f, String[] s, Bitmap icon, String line) {
        boolean view = s[1].startsWith("art_") && !s[0].startsWith("week"), own = d.behind.isEmpty(), flip = d.needs.equals("U") || own && d.pic.startsWith("s");
        int still = pic(c, "art_" + s[0] + "_s"), moves = pic(c, "art_" + s[0] + "_m"), front = pic(c, "art_" + s[0] + "_f");
        if (moves == 0 && icon == null) moves = pic(c, "art_i_star_m");

        RemoteViews big = new RemoteViews(c.getPackageName(), R.layout.notif_card_big);
        if (own) {
            big.setViewVisibility(flip ? R.id.card_view_flip : R.id.card_view, View.VISIBLE);
            big.setImageViewResource(flip ? R.id.card_back_flip : R.id.card_back, pic(c, s[1]));
            if (view) {
                big.addView(flip ? R.id.card_mid_flip : R.id.card_mid, part(c, "view_" + (s[2].equals("flag") ? "top" : s[2]), moves, null));
                if (front != 0) big.setImageViewResource(flip ? R.id.card_front_flip : R.id.card_front, front);
            }
        } else big.setImageViewResource(d.side.equals("s") ? R.id.card_wide_s : R.id.card_wide_e, pic(c, "dsg_" + d.behind));
        if (!d.pic.isEmpty()) {
            String[] p = d.pic.split(" ");
            float size = Float.parseFloat(p[3]);
            boolean huge = size > 1.5f;
            int slot = huge ? R.id.card_huge : p[0].equals("s") ? R.id.card_at_s : p[0].equals("c") ? R.id.card_at_c : R.id.card_at_e;
            String way = icon != null ? "pop" : s[2].isEmpty() ? "pop" : s[2];
            RemoteViews quiet = still == 0 || icon != null ? null : part(c, huge ? "huge_still" : "thing_still", still, null);
            RemoteViews thing = part(c, (huge ? "huge_" : "thing_") + way, moves, icon);
            if (!huge || icon != null) { // its place in the slot (240 x 128, or 250 x 250)
                float q = icon != null ? (huge ? 92 : 128 * size * .66f) : 128 * size, w = huge ? 250 : 240, h = huge ? 250 : 128;
                float cx = huge ? 125 : p[0].equals("s") ? Float.parseFloat(p[1]) : p[0].equals("c") ? 120 + Float.parseFloat(p[1]) : 240 - Float.parseFloat(p[1]), cy = huge ? 89 : Float.parseFloat(p[2]);
                for (RemoteViews v : new RemoteViews[] {quiet, thing}) if (v != null) v.setViewPadding(R.id.part, px(c, cx - q / 2), px(c, cy - q / 2), px(c, w - cx - q / 2), px(c, h - cy - q / 2));
            }
            if (quiet != null) big.addView(slot, quiet);
            big.addView(slot, thing);
        }
        RemoteViews words = new RemoteViews(c.getPackageName(), id(c, "notif_words_" + d.words.charAt(0) + (d.move.isEmpty() ? "" : "_" + d.move), "layout"));
        words.setImageViewBitmap(R.id.part_art, words(c, d, f));
        big.addView(R.id.card_words, words);
        big.setContentDescription(R.id.card, line);
        if (f.countdown > 0) {
            int t = d.words.startsWith("s") ? R.id.card_timer_s : d.words.startsWith("c") ? R.id.card_timer_c : R.id.card_timer_e;
            clock(big, t, f.countdown);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) big.setViewOutlinePreferredRadius(R.id.card, 18, TypedValue.COMPLEX_UNIT_DIP);
        return big;
    }

    /** Does this fit on one row of a plain notification? */
    private static boolean fits(Context c, String t, boolean title, int less) {
        android.util.DisplayMetrics m = c.getResources().getDisplayMetrics();
        Paint p = new Paint();
        p.setTypeface(title ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
        p.setTextSize(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, title ? 15.5f : 14, m));
        return p.measureText(t) / m.density <= room(c) - less - (title ? 8 : 0);
    }

    /** How wide a notification's own space is (dp): what's left of the screen beside the app's icon and the arrow */
    private static float room(Context c) {
        android.util.DisplayMetrics m = c.getResources().getDisplayMetrics();
        return Math.max(190, Math.min(420, Math.min(m.widthPixels, m.heightPixels) / m.density - 126));
    }

    /** The design at the size a notification normally has (48 dp high), complete as it is. There's no card: words and
     *  picture stand on the notification itself, so its whole box is the design */
    private static RemoteViews row(Context c, NotoDesigns.D d, Face f, String[] s, Bitmap icon, String line) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.notif_card_small);
        String[] r = d.slim.split(" ");
        boolean alone = r[6].matches("echo|chat|page|grid") && line.length() > 26, loud = f.full && f.countdown == 0 && !r[1].matches("thing|tile|moon|win");
        if (alone || loud) r = NotoDesigns.of("sayink").slim.split(" "); // (too long for its one row, or it has the box's own colour)
        if (!r[0].equals("-")) {
            float w = Float.parseFloat(r[2]), h = 48;
            int still = 0, art;
            if (icon != null) { art = 0; h = 38; }
            else if (r[1].equals("own")) art = pic(c, "row_" + d.name);
            else if (!r[1].equals("thing")) art = pic(c, "row_" + r[1] + "_" + s[0]);
            else if ((art = pic(c, "row_moon_" + s[0])) == 0) { art = pic(c, "art_" + s[0] + "_m"); still = pic(c, "art_" + s[0] + "_s"); h = w / .87f; } // (pale things have a round background)
            if (art == 0) art = pic(c, "art_i_star_m");
            float wide = icon != null || r[1].equals("thing") ? h : w, side = (w - wide) / 2 + 6; // (the slot starts 6 before the edge, and its middle is the row's)
            int slot = r[0].equals("s") ? R.id.row_at_s : R.id.row_at_e, a = px(c, side), b = px(c, 112 - side - wide), t = px(c, (80 - h) / 2);
            for (int i = still == 0 ? 1 : 0; i < 2; i++) {
                RemoteViews x = new RemoteViews(c.getPackageName(), i == 0 ? R.layout.notif_row_still : R.layout.notif_row_pop);
                if (i == 1 && icon != null) x.setImageViewBitmap(R.id.part_art, icon); else x.setImageViewResource(R.id.part_art, i == 0 ? still : art);
                x.setViewPadding(R.id.part, slot == R.id.row_at_s ? a : b, t, slot == R.id.row_at_s ? b : a, t);
                v.addView(slot, x);
            }
        }
        RemoteViews words = new RemoteViews(c.getPackageName(), r[3].equals("s") ? R.layout.notif_row_words_s : r[3].equals("e") ? R.layout.notif_row_words_e : R.layout.notif_row_words_c);
        words.setImageViewBitmap(R.id.words_day, rowWords(c, d, r, f, s, false)); // (the phone shows the one that fits its light or dark look)
        words.setImageViewBitmap(R.id.words_night, rowWords(c, d, r, f, s, true));
        v.addView(R.id.row_words, words);
        v.setContentDescription(R.id.card, line);
        if (f.countdown > 0) clock(v, R.id.card_timer, f.countdown);
        return v;
    }

    private static RemoteViews part(Context c, String layout, int art, Bitmap icon) {
        int l = id(c, "notif_" + layout, "layout");
        RemoteViews v = new RemoteViews(c.getPackageName(), l != 0 ? l : layout.startsWith("view") ? R.layout.notif_view_rise : layout.startsWith("huge") ? R.layout.notif_huge_pop : R.layout.notif_thing_pop);
        if (icon != null) v.setImageViewBitmap(R.id.part_art, icon); else v.setImageViewResource(R.id.part_art, art);
        return v;
    }
    private static void clock(RemoteViews v, int id, long ms) {
        v.setChronometer(id, SystemClock.elapsedRealtime() + ms, null, true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) v.setChronometerCountDown(id, true);
        v.setViewVisibility(id, View.VISIBLE);
    }
    private static int px(Context c, float dp) { return Math.max(0, Math.round(dp * c.getResources().getDisplayMetrics().density)); }

    // ── the words, and what's drawn with them ──
    // (tools/notify-art/preview.cjs draws the same in a browser: change both together)

    private static Typeface black, bold;
    private static Typeface font(Context c, boolean heavy) {
        try {
            if (black == null) black = androidx.core.content.res.ResourcesCompat.getFont(c, R.font.nunito_black);
            if (bold == null) bold = androidx.core.content.res.ResourcesCompat.getFont(c, R.font.nunito_bold);
        } catch (Exception ignored) { /* the phone's own letters then */ }
        Typeface t = heavy ? black : bold;
        return t != null ? t : Typeface.create(heavy ? "sans-serif-black" : "sans-serif-medium", Typeface.NORMAL);
    }

    private static final class Pen {
        final Canvas g; final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG), l = new Paint(Paint.ANTI_ALIAS_FLAG);
        final Typeface heavy, medium;
        Pen(Canvas g, Typeface heavy, Typeface medium) { this.g = g; this.heavy = heavy; this.medium = medium; l.setStyle(Paint.Style.STROKE); l.setStrokeCap(Paint.Cap.ROUND); l.setStrokeJoin(Paint.Join.ROUND); }
        float wide(String t, float size, boolean h) { p.setTypeface(h ? heavy : medium); p.setTextSize(100); return p.measureText(t) * size / 100; }
        /** x is its left, middle or right, by how ('s', 'c', 'e') */
        void text(String t, float x, float y, float size, int colour, boolean h, char how) {
            float w = wide(t, size, h);
            p.setTextSize(size); p.setColor(colour); p.setTextAlign(Paint.Align.LEFT);
            g.drawText(t, how == 's' ? x : how == 'e' ? x - w : x - w / 2, y, p);
        }
        void box(float x, float y, float w, float h, float r, int colour) { p.clearShadowLayer(); p.setColor(colour); g.drawRoundRect(new RectF(x, y, x + w, y + h), r, r, p); }
        void frame(float x, float y, float w, float h, float r, float line, int colour) { l.setStrokeWidth(line); l.setColor(colour); g.drawRoundRect(new RectF(x, y, x + w, y + h), r, r, l); }
        void line(float x, float y, float x2, float y2, float line, int colour) { l.setStrokeWidth(line); l.setColor(colour); g.drawLine(x, y, x2, y2, l); }
        void arc(float x, float y, float r, float from, float sweep, float line, int colour) { l.setStrokeWidth(line); l.setColor(colour); g.drawArc(new RectF(x - r, y - r, x + r, y + r), from, sweep, false, l); }
    }

    /** The biggest letters that fit: rows break where the sentence does, if that's about as big */
    private static final class Lay {
        float size, score = -1; List<String> rows = new ArrayList<>();
        static Lay of(Pen q, String t, float w, float h, float max, int most) {
            Lay best = new Lay();
            best.go(q, t.trim().split("\\s+"), 0, new ArrayList<>(), w, h, max, most);
            if (best.rows.isEmpty()) { best.rows.add(t); best.size = Math.min(max, w / Math.max(.01f, q.wide(t, 1, true))); }
            return best;
        }
        private void go(Pen q, String[] ws, int i, List<String> rs, float w, float h, float max, int most) {
            if (i == ws.length) {
                float widest = .01f; boolean ends = true;
                for (int k = 0; k < rs.size(); k++) { widest = Math.max(widest, q.wide(rs.get(k), 1, true)); if (k < rs.size() - 1 && !rs.get(k).matches(".*[.,?]")) ends = false; }
                float s = Math.min(max, Math.min(w / widest, h / (rs.size() * 1.08f)));
                float v = s * (ends ? 1.15f : 1) * (1 - .07f * rs.size()) - Math.abs(q.wide(rs.get(0), 1, true) - q.wide(rs.get(rs.size() - 1), 1, true)) * .1f;
                if (v > score) { score = v; size = s; rows = new ArrayList<>(rs); }
                return;
            }
            if (rs.size() == most || ws.length > 14 && rs.size() > 1) return;
            StringBuilder b = new StringBuilder();
            for (int e = i; e < ws.length; e++) {
                b.append(e > i ? " " : "").append(ws[e]);
                rs.add(b.toString()); go(q, ws, e + 1, rs, w, h, max, most); rs.remove(rs.size() - 1);
            }
        }
    }

    private static final int INK = 0xFF1D2433, ORANGE = 0xFFFF8C42;

    private static Bitmap words(Context c, NotoDesigns.D d, Face f) {
        float k = Math.min(2.5f, Math.max(1.5f, c.getResources().getDisplayMetrics().density));
        Bitmap bmp = Bitmap.createBitmap(Math.round(312 * k), Math.round(128 * k), Bitmap.Config.ARGB_8888);
        Canvas g = new Canvas(bmp);
        g.scale(k, k);
        Pen q = new Pen(g, font(c, true), font(c, false));
        String[] v = d.words.split(" ");
        char side = v[0].charAt(0), up = v[5].charAt(0), how = v[11].charAt(0);
        float w = Float.parseFloat(v[3]), h = Float.parseFloat(v[4]), y = Float.parseFloat(v[2]), max = Float.parseFloat(v[6]), x0 = Float.parseFloat(v[1]);
        float x = side == 's' ? x0 : side == 'e' ? 312 - x0 - w : (312 - w) / 2 + x0;
        int most = Integer.parseInt(v[7]), colour = Color.parseColor(v[8]), last = v[9].equals("-") ? 0 : Color.parseColor(v[9]), quiet = Color.parseColor(v[10]);
        String head = f.head, sub = f.sub, extra = d.extra;

        if (extra.startsWith("num")) { // the number is the picture, the rest goes with it
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("\\d+").matcher(head);
            String num = m.find() ? m.group() : "1", rest = head.replaceFirst("\\d+", "").trim();
            boolean deep = extra.equals("num3d"), cut = extra.equals("numcut");
            float s = deep ? 84 : cut ? 158 : 112, z = s * Math.min(1, (deep ? 240 : cut ? 190 : 128) / q.wide(num, s, true));
            if (deep) for (int i = 7; i >= 0; i--) q.text(num, 156 + i * .7f, 80 + i, z, i > 0 ? 0xFFC95312 : ORANGE, true, 'c');
            else if (cut) q.text(num, 318, 64 + z * .37f + 8, z, 0xFFFFC800, true, 'e');
            else q.text(num, 16, 64 + z * .36f, z, Color.WHITE, true, 's');
            if (deep) { head = (rest + (sub.isEmpty() ? "" : (Character.isUpperCase(sub.charAt(0)) ? ". " : " ") + sub)).trim(); sub = ""; } else head = rest;
        }
        if (extra.equals("caps") && head.length() <= 22) head = head.toUpperCase(java.util.Locale.ROOT);

        float small = sub.isEmpty() ? 0 : Math.min(15, Math.max(11.5f, max * .5f));
        List<String> sr = new ArrayList<>();
        if (!sub.isEmpty()) {
            sr.add(sub);
            if (q.wide(sub, small, false) > w) { // two rows, about as long
                String[] ws = sub.split(" ");
                float best = 1e9f;
                for (int i = 1; i < ws.length; i++) {
                    String a = android.text.TextUtils.join(" ", java.util.Arrays.copyOfRange(ws, 0, i)), b = android.text.TextUtils.join(" ", java.util.Arrays.copyOfRange(ws, i, ws.length));
                    float wd = Math.max(q.wide(a, small, false), q.wide(b, small, false));
                    if (wd < best) { best = wd; sr = new ArrayList<>(java.util.Arrays.asList(a, b)); }
                }
                if (best > w || ws.length == 1) { float s = small; for (String r : sr) s = Math.min(s, w / q.wide(r, 1, false)); small = Math.max(9, s); } // (your own words can be long)
            }
        }
        float sh = sr.isEmpty() ? 0 : sr.size() * small * 1.2f + 4;
        Lay l = Lay.of(q, head, w, Math.max(14, h - sh), max, !sr.isEmpty() && h < 60 ? 1 : most);
        float lh = l.size * 1.08f, all = l.rows.size() * lh + sh, top = up == 't' ? y : up == 'b' ? y + h - all : y + (h - all) / 2;
        float X = how == 's' ? x : how == 'e' ? x + w : x + w / 2, wide = 0;
        for (String r : l.rows) wide = Math.max(wide, q.wide(r, l.size, true));
        if (extra.equals("pill")) for (String r : sr) wide = Math.max(wide, q.wide(r, small, false));
        float left = how == 's' ? x : how == 'e' ? x + w - wide : x + (w - wide) / 2;

        switch (extra) {
            case "pill": q.box(left - 16, top - 9, wide + 32, all + 18, (all + 18) / 2, Color.WHITE); break;
            case "bubble": case "bubbler": {
                boolean r = extra.equals("bubbler");
                float bx = r ? 12 : 112, t = r ? bx + 188 : bx, o = r ? 1 : -1;
                q.box(bx, 24, 188, 80, 18, Color.WHITE);
                Path p = new Path(); p.moveTo(t - o * 2, 54); p.lineTo(t + o * 11, 65); p.lineTo(t - o * 2, 74); p.close(); g.drawPath(p, q.p);
                break;
            }
            case "slab":
                q.box(28, 24, 256, 84, 26, 0x14000000); q.box(28, 20, 256, 82, 26, 0xFFC9571A); q.box(28, 14, 256, 80, 26, ORANGE);
                q.line(54, 21, 258, 21, 3, 0x70FFFFFF);
                break;
            case "note":
                g.translate(156, 64); g.rotate(-2.6f);
                q.box(-104, -50, 212, 108, 5, 0x22000000); q.box(-106, -54, 212, 108, 5, 0xFFFFE169); q.box(-34, -61, 68, 16, 2, 0x90FFFFFF);
                g.translate(-156, -64);
                break;
            case "chat": {
                String no = NotoDesigns.PUT_OFF[Math.floorMod(f.luck, NotoDesigns.PUT_OFF.length)];
                q.box(16, 16, q.wide(no, 15, false) + 32, 36, 18, 0xFFE9EDF4); q.text(no, 32, 39, 15, 0xFF5B6272, false, 's');
                q.box(312 - 32 - wide - 18, 64, wide + 36, 44, 20, 0xFF1CB0F6);
                break;
            }
            case "page": {
                String no = NotoDesigns.LATER[Math.floorMod(f.luck, NotoDesigns.LATER.length)];
                q.text(no, 84, 51, 20, 0xFF9AA4B8, true, 's'); q.line(82, 45, 86 + q.wide(no, 20, true), 45, 2.4f, 0xFF9AA4B8); q.frame(55, 70, 17, 17, 5, 2.6f, INK);
                break;
            }
            case "date": {
                java.util.Calendar t = TrustedClock.calendar();
                q.box(24, 20, 88, 94, 18, 0x223A4664); q.box(22, 14, 88, 94, 18, 0xFFCFDBE8); q.box(22, 12, 88, 92, 18, Color.WHITE);
                g.save(); Path p = new Path(); p.addRoundRect(new RectF(22, 12, 110, 104), 18, 18, Path.Direction.CW); g.clipPath(p); q.p.setColor(0xFFFF5A5A); g.drawRect(22, 12, 110, 39, q.p); g.restore();
                q.text(new String[] {"SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"}[t.get(java.util.Calendar.DAY_OF_WEEK) - 1], 66, 31, 14, Color.WHITE, true, 'c');
                q.text("" + t.get(java.util.Calendar.DAY_OF_MONTH), 66, 89, 50, INK, true, 'c');
                break;
            }
            case "ring": {
                float part = 360f * f.done / Math.max(1, f.total);
                q.arc(68, 69, 36, 0, 360, 17, 0x1C3A4664); q.arc(66, 62, 36, 0, 360, 17, 0xFFDBE2EE); q.arc(67, 65, 36, -90, part, 17, 0xFFC95312); q.arc(66, 62, 36, -90, part, 17, ORANGE);
                if (part > 70) q.arc(66, 62, 39.5f, -77, 54, 3, 0x90FFFFFF);
                q.text(f.done + "/" + f.total, 66, 70, f.total > 9 ? 17 : 22, INK, true, 'c');
                break;
            }
            case "grid":
                for (int i = 0; i < 30; i++) {
                    float a = 20 + (i % 15) * 18.3f, b = 22 + (i / 15) * 22;
                    if (i == f.streak) q.frame(a + 1.2f, b + 1.2f, 12.6f, 12.6f, 4, 2.4f, ORANGE); else q.box(a, b, 15, 15, 4.5f, i < f.streak ? ORANGE : 0xFFF3DCC5);
                }
                break;
            case "echo":
                for (int o : new int[] {-2, -1, 1, 2}) for (int i = 0; i < l.rows.size(); i++) q.text(l.rows.get(i), X, top + lh * (i + .8f) + o * lh * .98f, l.size, Math.abs(o) == 1 ? 0x42FFFFFF : 0x1EFFFFFF, true, how);
                break;
            case "under": {
                float b = top + all + 5;
                Path p = new Path(); p.moveTo(left + wide * .12f, b); p.quadTo(left + wide * .5f, b - 7, left + wide * .88f, b - 1);
                q.l.setStrokeWidth(6); q.l.setColor(ORANGE); g.drawPath(p, q.l);
                break;
            }
            default:
        }
        if (extra.equals("glow")) q.p.setShadowLayer(6, 0, 1, 0x80000000);
        for (int i = 0; i < l.rows.size(); i++) {
            String r = l.rows.get(i);
            float b = top + lh * (i + .8f);
            int cut = r.lastIndexOf(' ') + 1;
            if (last != 0 && i == l.rows.size() - 1 && (cut > 0 || l.rows.size() > 1)) { // the last word has its own colour
                float wd = q.wide(r, l.size, true), sx = how == 's' ? X : how == 'e' ? X - wd : X - wd / 2;
                q.text(r.substring(0, cut), sx, b, l.size, colour, true, 's');
                q.text(r.substring(cut), sx + q.wide(r.substring(0, cut), l.size, true), b, l.size, last, true, 's');
            } else q.text(r, X, b, l.size, colour, true, how);
        }
        for (int i = 0; i < sr.size(); i++) q.text(sr.get(i), X, top + l.rows.size() * lh + 4 + small * (i * 1.2f + .85f), small, quiet, false, how);
        return bmp;
    }

    private static int lift(int c) { return Color.rgb(Math.round(Color.red(c) * .72f + 71), Math.round(Color.green(c) * .72f + 71), Math.round(Color.blue(c) * .72f + 71)); }
    private static android.graphics.Shader fade(float x, float y, float x2, float y2, int a, int b) { return new android.graphics.LinearGradient(x, y, x2, y2, a, b, android.graphics.Shader.TileMode.CLAMP); }

    /** The words of the row, and what's drawn with them (tools/notify-art/rows.cjs draws the same: change both together) */
    private static Bitmap rowWords(Context c, NotoDesigns.D d, String[] r, Face f, String[] scene, boolean night) {
        float k = Math.min(3, Math.max(2, c.getResources().getDisplayMetrics().density)), W = room(c);
        Bitmap bmp = Bitmap.createBitmap(Math.round(W * k), Math.round(48 * k), Bitmap.Config.ARGB_8888);
        Canvas g = new Canvas(bmp);
        g.scale(k, k);
        Pen q = new Pen(g, font(c, true), font(c, false));
        boolean full = f.full, left = r[0].equals("s");
        float aw = Float.parseFloat(r[2]), max = Float.parseFloat(r[4]), x = left ? aw + 10 : 1, w = W - (r[0].equals("-") ? 2 : aw + 11), y = 2, h = 44;
        int most = Integer.parseInt(r[5]);
        char how = r[3].charAt(0);
        String head = f.head, sub = f.sub, extra = r[6].equals("-") ? "" : r[6];
        int ink = night ? 0xFFF1F4FA : INK, quiet = full ? ink : night ? 0xFFAAB4CA : 0xFF6B7690, orange = full ? Color.WHITE : night ? lift(ORANGE) : ORANGE, deep = night ? 0xFFB5531A : 0xFFC95312, empty = full ? 0x55FFFFFF : night ? 0xFF3A4152 : 0xFFE6E9F0;
        String[] tone = full || r[8].equals("-") ? new String[0] : r[8].split(",");
        int[] tones = new int[tone.length];
        for (int i = 0; i < tone.length; i++) { tones[i] = Color.parseColor(tone[i]); if (night) tones[i] = lift(tones[i]); }
        int colour = tone.length == 1 ? tones[0] : ink, last = full || r[7].equals("-") || head.endsWith("…") ? 0 : Color.parseColor(r[7]);
        if (last != 0 && night) last = lift(last);
        int marks = extra.equals("week") && scene[0].startsWith("week") ? scene[0].charAt(4) - '0' : 0;

        if (extra.startsWith("num")) {
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("\\d+").matcher(head);
            String num = m.find() ? m.group() : "1";
            head = head.replaceFirst("\\d+", "").trim();
            boolean end = extra.equals("numend");
            float z = 46 * Math.min(1, 92 / q.wide(num, 46, true)), nw = q.wide(num, z, true), X = end ? W - nw - 2 : 1, Y = 24 + z * .36f;
            if (extra.equals("num3d")) {
                for (int i = 4; i > 0; i--) q.text(num, X + i * .6f, Y + i - 2, z, deep, true, 's');
                q.text(num, X, Y - 2, z, orange, true, 's');
            } else {
                int a = end ? 0xFFFFC400 : 0xFF1CB0F6, b = end ? 0xFFFF8A1F : 0xFF7A5CF6;
                q.p.setShader(full ? null : fade(X, 6, X + nw, 42, night ? lift(a) : a, night ? lift(b) : b));
                q.text(num, X, Y, z, ink, true, 's');
                q.p.setShader(null);
            }
            if (!end) x = nw + 12;
            w = W - nw - 14;
            if (head.isEmpty()) { head = sub; sub = ""; }
        }
        boolean goesOn = !sub.isEmpty() && Character.isLowerCase(sub.charAt(0));
        if (!sub.isEmpty() && (goesOn || extra.matches("grid|chat|page|week"))) { // one sentence
            head += (goesOn || head.matches(".*[.?!…]") ? " " : ". ") + sub;
            sub = "";
        }
        if (extra.equals("caps") && head.length() <= 22) head = head.toUpperCase(java.util.Locale.ROOT);
        switch (extra) {
            case "ring": x = 54; w = W - 55; break;
            case "date": x = 52; w = W - 53; break;
            case "tick": x = 46; w = W - 47; break;
            case "clock": x = 84; w = W - 85; break;
            case "slab": x = 16; w = W - 34; y = 6; h = 32; break;
            case "grid": h = 24; break;
            case "week": y = 21; h = 26; break;
            case "under": h = 37; break;
            case "bubble": x += left ? 12 : 11; w -= 24; y = 6; h = 36; break;
            case "echo": w -= 6; h = 36; break;
            case "note": x = 18; w = W - 36; y = 7; h = 34; break;
            case "chat": x = 14; w = W - 27; y = 23; h = 22; break;
            case "page": x = 24; w = W - 25; y = 20; h = 26; break;
            default:
        }
        List<String> sr = new ArrayList<>();
        float small = 0;
        if (!sub.isEmpty()) {
            sr.add(sub);
            small = Math.min(13, w / q.wide(sub, 1, false));
            String[] ws = sub.split(" ");
            if (small < 10 && ws.length > 1) { // two rows, about as long
                float best = 1e9f;
                for (int i = 1; i < ws.length; i++) {
                    String a = android.text.TextUtils.join(" ", java.util.Arrays.copyOfRange(ws, 0, i)), b = android.text.TextUtils.join(" ", java.util.Arrays.copyOfRange(ws, i, ws.length));
                    float wd = Math.max(q.wide(a, 1, false), q.wide(b, 1, false));
                    if (wd < best) { best = wd; sr = new ArrayList<>(java.util.Arrays.asList(a, b)); }
                }
                small = Math.min(11, w / best);
            }
        }
        float sh = sr.isEmpty() ? 0 : sr.size() * small * 1.2f + 1;
        Lay l = Lay.of(q, head, w, h - sh, max, sr.isEmpty() ? most : 1);
        float lh = l.size * 1.08f, all = l.rows.size() * lh + sh, top = y + (h - all) / 2, X = how == 's' ? x : how == 'e' ? x + w : x + w / 2, wide = 0;
        for (String t : l.rows) wide = Math.max(wide, q.wide(t, l.size, true));
        for (String t : sr) wide = Math.max(wide, q.wide(t, small, false));
        float from = how == 's' ? x : how == 'e' ? x + w - wide : x + (w - wide) / 2;

        switch (extra) {
            case "slab":
                q.box(1, 7, wide + 30, 37, 14, deep); q.box(1, 3, wide + 30, 37, 14, ORANGE); q.line(15, 6.5f, wide + 17, 6.5f, 1.6f, 0x70FFFFFF);
                colour = Color.WHITE; quiet = 0xFFFFF0E4;
                break;
            case "bubble": {
                float b = x - 11, e = left ? b : b + wide + 22, o = left ? -1 : 1;
                q.box(b, 4, wide + 22, 40, 13, night ? 0xFF2C3650 : 0xFFE8F4FD);
                Path p = new Path(); p.moveTo(e - o * 2, 19); p.lineTo(e + o * 6, 24); p.lineTo(e - o * 2, 29); p.close(); g.drawPath(p, q.p);
                break;
            }
            case "note":
                g.translate(W / 2, 24); g.rotate(-1.4f);
                q.box(-wide / 2 - 15, -20, wide + 32, 43, 3, 0x22000000); q.box(-wide / 2 - 16, -21.5f, wide + 32, 43, 3, 0xFFFFE169);
                g.translate(-W / 2, -24);
                colour = 0xFF5A4300; quiet = 0xFF8A6C10;
                break;
            case "chat": {
                String no = NotoDesigns.PUT_OFF[Math.floorMod(f.luck, NotoDesigns.PUT_OFF.length)];
                q.box(1, 2, q.wide(no, 11, false) + 18, 18, 9, empty); q.text(no, 10, 14.7f, 11, quiet, false, 's');
                q.box(from - 12, 23, wide + 24, 24, 12, 0xFF1499E0);
                colour = Color.WHITE;
                break;
            }
            case "page": {
                String no = NotoDesigns.LATER[Math.floorMod(f.luck, NotoDesigns.LATER.length)];
                q.text(no, 24, 15.5f, 13, quiet, true, 's'); q.line(22, 11.5f, 26 + q.wide(no, 13, true), 11.5f, 1.5f, quiet); q.frame(2, 26.5f, 13, 13, 4, 2, orange);
                break;
            }
            case "date": {
                java.util.Calendar t = TrustedClock.calendar();
                int paper = night ? 0xFFF4F6FB : Color.WHITE;
                q.box(1, 4, 42, 42, 10, night ? 0x40000000 : 0x223A4664); q.box(1, 2, 42, 42, 10, paper); q.frame(1, 2, 42, 42, 10, .8f, night ? paper : 0xFFDFE4EE);
                g.save(); Path p = new Path(); p.addRoundRect(new RectF(1, 2, 43, 44), 10, 10, Path.Direction.CW); g.clipPath(p); q.p.setColor(0xFFFF5A5A); g.drawRect(0, 2, 44, 15, q.p); g.restore();
                q.text(new String[] {"SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"}[t.get(java.util.Calendar.DAY_OF_WEEK) - 1], 22, 12, 9, Color.WHITE, true, 'c');
                q.text("" + t.get(java.util.Calendar.DAY_OF_MONTH), 22, 38, 25, INK, true, 'c');
                break;
            }
            case "ring": {
                float part = 360f * f.done / Math.max(1, f.total);
                q.arc(22, 23, 17.5f, 0, 360, 7, empty);
                if (part > 0) { q.arc(22, 24.6f, 17.5f, -90, part, 7, deep); q.arc(22, 23, 17.5f, -90, part, 7, orange); }
                q.text(f.done + "/" + f.total, 22, 26.8f, f.total > 9 ? 8.5f : 11, ink, true, 'c');
                break;
            }
            case "grid": { // the last twelve days or so, and today
                float a = Math.min(17, (W - 2) / 15), b = a - 3.5f;
                int now = Math.min(12, f.streak);
                for (int i = 0; i < 15; i++) if (i == now) q.frame(1 + i * a + .9f, 30.9f, b - 1.8f, b - 1.8f, 3, 1.8f, orange); else q.box(1 + i * a, 30, b, b, 3.4f, i < now ? orange : empty);
                break;
            }
            case "week":
                for (int i = 0; i < 7; i++) {
                    float cx = 9 + i * 21;
                    if (i >= marks) { q.arc(cx, 10, 7, 0, 360, 2, i == marks ? orange : empty); continue; }
                    q.box(cx - 8, 2, 16, 16, 8, orange);
                    Path p = new Path(); p.moveTo(cx - 3.4f, 10.2f); p.lineTo(cx - .9f, 12.7f); p.lineTo(cx + 3.6f, 7.5f);
                    q.l.setStrokeWidth(2.2f); q.l.setColor(full ? 0xFFD8641C : Color.WHITE); g.drawPath(p, q.l);
                }
                break;
            case "tick":
                for (int o = 2; o >= 0; o -= 2) {
                    Path p = new Path(); p.moveTo(6, 25 + o); p.lineTo(15, 35 + o); p.lineTo(33, 12 + o);
                    q.l.setStrokeWidth(7.5f); q.l.setColor(o > 0 ? deep : orange); g.drawPath(p, q.l);
                }
                break;
            case "mark": { // a highlighter under the last words
                float b = top + l.rows.size() * lh, ww = q.wide(l.rows.get(l.rows.size() - 1), l.size, true);
                Path p = new Path(); p.moveTo(x - 1, b - lh * .5f); p.lineTo(x + ww + 4, b - lh * .56f); p.lineTo(x + ww + 2, b - lh * .05f); p.lineTo(x, b - lh * .02f); p.close();
                q.p.setColor(night ? 0xFF8A6A00 : 0xFFFFE067); g.drawPath(p, q.p);
                break;
            }
            case "echo": q.text(l.rows.get(0), X + 2.4f, top + lh * .8f + 2.8f, l.size, colour & 0xFFFFFF | 0x50000000, true, how); break;
            default:
        }
        if (tones.length == 2) q.p.setShader(fade(from, 0, from + wide, 0, tones[0], tones[1]));
        for (int i = 0; i < l.rows.size(); i++) {
            String t = l.rows.get(i);
            float b = top + lh * (i + .8f);
            int cut = t.lastIndexOf(' ') + 1;
            if (last != 0 && i == l.rows.size() - 1 && (cut > 0 || l.rows.size() > 1)) {
                float wd = q.wide(t, l.size, true), sx = how == 's' ? X : how == 'e' ? X - wd : X - wd / 2;
                q.text(t.substring(0, cut), sx, b, l.size, colour, true, 's');
                q.text(t.substring(cut), sx + q.wide(t.substring(0, cut), l.size, true), b, l.size, last, true, 's');
            } else q.text(t, X, b, l.size, colour, true, how);
        }
        q.p.setShader(null);
        for (int i = 0; i < sr.size(); i++) q.text(sr.get(i), X, top + l.rows.size() * lh + 1 + small * (i * 1.2f + .9f), small, quiet, false, how);
        if (extra.equals("under")) {
            Path p = new Path(); p.moveTo(from + wide * .02f, top + all + 3.5f); p.quadTo(from + wide * .5f, top + all - 1, from + wide * .96f, top + all + 2.5f);
            q.l.setStrokeWidth(3.8f); q.l.setColor(orange); g.drawPath(p, q.l);
        }
        return bmp;
    }
}
