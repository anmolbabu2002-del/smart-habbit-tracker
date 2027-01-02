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
        if (f.design.startsWith("plain")) { // like any other notification
            if (!f.sub.isEmpty() && Character.isLowerCase(f.sub.charAt(0))) { f.head = line; f.sub = ""; b.setContentTitle(line).setContentText(""); } // (one sentence, one row)
            if (f.design.equals("plainpic")) {
                int art = pic(c, "art_" + f.scene + "_m");
                Bitmap large = icon != null ? icon : art == 0 ? null : android.graphics.BitmapFactory.decodeResource(c.getResources(), art);
                if (large != null) b.setLargeIcon(large);
            }
            return b.setStyle(new Notification.BigTextStyle().bigText(f.sub));
        }
        NotoDesigns.D d = NotoDesigns.of(f.design);
        if (d == null) d = NotoDesigns.of("onright");
        String[] s = NotoScenes.of(f.scene);
        if (s == null) s = NotoScenes.of("i_star");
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

        RemoteViews small = new RemoteViews(c.getPackageName(), R.layout.notif_card_small), pop = new RemoteViews(c.getPackageName(), R.layout.notif_card);
        int colour = d.row.isEmpty() ? 0xFF1A2033 : Color.parseColor(d.row);
        boolean light = !own && (Color.red(colour) * .299 + Color.green(colour) * .587 + Color.blue(colour) * .114) > 190;
        for (RemoteViews v : new RemoteViews[] {small, pop}) {
            v.setInt(R.id.card, "setBackgroundColor", colour);
            if (own) { v.setImageViewResource(R.id.card_back, pic(c, s[1])); if (view && front != 0) v.setImageViewResource(R.id.card_front, front); }
            if (!d.pic.isEmpty() || icon != null) {
                int at = d.pic.startsWith("s") ? R.id.card_pic_s : R.id.card_pic_e;
                if (icon != null) v.setImageViewBitmap(at, icon); else v.setImageViewResource(at, moves);
                v.setViewVisibility(at, View.VISIBLE);
            }
            boolean one = v == small && f.countdown == 0 && !f.sub.isEmpty() && line.length() <= 32; // (short enough for one row)
            v.setTextViewText(R.id.card_title, one ? line : f.head);
            if (!f.sub.isEmpty() && !one) { v.setTextViewText(R.id.card_text, f.sub); v.setViewVisibility(R.id.card_text, View.VISIBLE); }
            if (light) { v.setTextColor(R.id.card_title, 0xFF1D2433); v.setTextColor(R.id.card_text, 0xFF5B6272); v.setTextColor(R.id.card_timer, 0xFF1D2433); }
            if (f.countdown > 0) clock(v, R.id.card_timer, f.countdown);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) for (RemoteViews v : new RemoteViews[] {small, pop, big}) v.setViewOutlinePreferredRadius(R.id.card, v == big ? 18 : 14, TypedValue.COMPLEX_UNIT_DIP);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            b.setStyle(new Notification.DecoratedCustomViewStyle()).setCustomContentView(small).setCustomBigContentView(big).setCustomHeadsUpContentView(pop);
        } else {
            b.setContent(small).setStyle(new Notification.BigTextStyle().bigText(f.sub));
        }
        return b;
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
}
