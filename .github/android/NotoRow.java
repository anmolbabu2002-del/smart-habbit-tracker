package com.anmoljha.ultradian;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Random;

/**
 * A notification at the size it normally has (48 dp high), drawn straight on the phone's own white or black: no card, no
 * frame. Words and small 2.5D pictures share the whole width, each time in another way: words climb stairs, letters sit
 * on keys, a target is the "o", a town grows along the bottom. Two layers: what rests (still) and what comes in once (art).
 * Only android.graphics in here, so tools/notify-art/phone draws exactly the same on a computer.
 */
final class NotoRow {
    /** Where the pictures come from */
    interface Art { Bitmap get(String name); }

    /** What's on it */
    static final class In {
        String row = "big", head = "", sub = "", scene = "i_star";
        int done, total, streak, luck, weekday = 1, date = 1;
        boolean full, night, big; // big: for the whole card (312 x 128)
        float left = 1; int open;  // the countdown: how much of its time is left, and habits
        float wide = 234, k = 3;
        Art art; Typeface heavy, medium; Bitmap icon;
    }

    private final float H;
    private static final int INK = 0xFF1D2433;
    static final int ORANGE = 0xFFFF8426;
    /** The app's colours for a word: on white, and the side of a thick letter */
    private static final int[] HUES = {0xFFFB7414, 0xFF1499E0, 0xFF7B4DE8, 0xFF0FA47F, 0xFFF0434F}, SIDES = {0xFFB94A08, 0xFF0B5F94, 0xFF4A2BA6, 0xFF0A6A53, 0xFFA3202E};

    /** What rests, what comes in, and how: rise, drop, left, right, pop */
    final Bitmap still, art;
    String enter = "rise";

    private final In in;
    private final Pen q, a;     // the two layers
    private final float W;
    private final Random luck;
    private final int ink, quiet, empty, hue, side;
    private final boolean full;
    private String head, sub;

    NotoRow(In in) {
        this.in = in;
        W = in.wide; H = in.big ? 128 : 48;
        q = pen(still = Bitmap.createBitmap(Math.round(W * in.k), Math.round(H * in.k), Bitmap.Config.ARGB_8888));
        a = pen(art = Bitmap.createBitmap(Math.round(W * in.k), Math.round(H * in.k), Bitmap.Config.ARGB_8888));
        luck = new Random(in.luck * 7919L + 17);
        full = in.full;
        head = in.head; sub = in.sub;
        ink = in.night ? 0xFFF1F4FA : INK;
        quiet = full ? ink : in.night ? 0xFFAAB4CA : 0xFF6B7690;
        empty = full ? 0x55FFFFFF : in.night ? 0xFF3A4152 : 0xFFDFE4EE;
        int h = luck.nextInt(HUES.length);
        hue = full ? ink : in.night ? lift(HUES[h]) : HUES[h];
        side = SIDES[h];
        String[] r = in.row.split(" ");
        boolean view = in.scene.startsWith("m_") || " dawn lake pines day dunes dusk city sea night aurora lights rain ".contains(" " + in.scene + " ");
        if (!NotoFit.suits(in.row, head, sub) || full && !r[0].matches("side|huge|mid|stand|clock|big")) r = (in.icon != null || view || full || in.scene.matches("[inp]_.*") ? "side " + (luck.nextBoolean() ? "e" : "s") : "big").split(" ");
        boolean goesOn = !sub.isEmpty() && Character.isLowerCase(sub.charAt(0));
        if (goesOn || !r[0].matches("side|huge|big|num|date|slab|talk|clock|floor|sunny")) { head = NotoFit.join(head, sub); sub = ""; } // one sentence
        boolean e = r.length > 1 && r[1].equals("e");
        String pic = r.length > 1 && r[1].length() > 1 ? r[1] : in.scene;
        switch (r[0]) {
            case "side": enter = "pop"; sprite(a, pic, e ? W - 27 : 27, 24, 56, 0); block(e ? 1 : 60, 2, W - 62, 44, 25, 2, 's', true); break;
            case "huge": enter = "rise"; sprite(a, pic, e ? W - 36 : 36, view ? 34 : 31, view ? 96 : 76, e ? 4 : -4); block(e ? 1 : 82, 2, W - 84, 44, 24, 2, e ? 's' : 'e', true); break;
            case "mid": mid(pic, 54, 24); break;
            case "sunny": enter = "rise"; mid("sun", 76, 38); break;
            case "stand": stand(pic); break;
            case "trio": trio(pic); break;
            case "dot": dot(pic); break;
            case "climb": climb(); break;
            case "balls": balls(); break;
            case "keys": keys(); break;
            case "letter": letter(); break;
            case "stack": stack(); break;
            case "slab": slab(); break;
            case "lamps": lamps(); break;
            case "num": num(e); break;
            case "numtext": numtext(); break;
            case "cubes": cubes(); break;
            case "week": week(); break;
            case "date": date(); break;
            case "thick": thick(); break;
            case "mark": mark(); break;
            case "under": under(); break;
            case "echo": { Lay l = Lay.of(q, head, W - 6, 34, 34, 1); q.text(l.rows.get(0), 3.6f, 24 + l.size * .36f + 2.8f, l.size, hue & 0xFFFFFF | 0x44000000, true, 's'); q.text(l.rows.get(0), 1, 24 + l.size * .36f, l.size, hue, true, 's'); break; }
            case "lean": lean(); break;
            case "floor": floor(r.length > 1 ? r[1] : "view"); break;
            case "curve": curve(); break;
            case "wave": wave(); break;
            case "path": path(); break;
            case "fade": fade(r.length > 1 ? r[1].charAt(0) : 's'); break;
            case "talk": talk(pic, e); break;
            case "page": page(); break;
            case "note": note(); break;
            case "chat": chat(); break;
            case "clock": clock(r.length > 1 ? r[1] : ""); break;
            case "plainbig": block(1, 2, W - 2, 44, 36, 2, 's', false); break;
            default: block(1, 2, W - 2, 44, 36, 2, 's', true);
        }
    }
    private Pen pen(Bitmap b) { Canvas g = new Canvas(b); g.scale(in.k, in.k); return new Pen(g, in.heavy, in.medium); }

    // ── the layouts ──

    /** Words, a picture, words */
    private void mid(String pic, float size, float y) {
        String[] t = halves(head);
        if (size < 60) enter = "drop";
        sprite(a, pic, W / 2, y, size, 0);
        float gap = size * (in.scene.startsWith("i_") && size < 60 ? .43f : .5f), w = W / 2 - gap - 2;
        Lay l = Lay.of(q, t[0], w, 44, 21, 2), m = Lay.of(q, t[1], w, 44, 21, 2);
        float s = Math.min(l.size, m.size);
        rows(l.rows, s, W / 2 - gap, 24, 'e', ink); rows(m.rows, s, W / 2 + gap, 24, 's', hue);
    }
    /** The picture stands on the words */
    private void stand(String pic) {
        enter = "drop";
        Lay l = Lay.of(q, head, W - 2, 22, 22, 1);
        float w = q.wide(head, l.size, true), x = luck.nextBoolean() ? 1 : (W - w) / 2, s = 34, at = x + w * (.25f + .5f * luck.nextFloat());
        sprite(a, pic, Math.max(s / 2, Math.min(W - s / 2, at)), 14, s, 0);
        say(head, x, 44, l.size, ink, hue);
    }
    /** Three of them around the words, each its own size */
    private void trio(String pic) {
        enter = "pop";
        boolean flip = luck.nextBoolean();
        float[][] p = flip ? new float[][] {{16, 32, 34, 8}, {W - 20, 14, 30, -10}, {W - 46, 38, 20, 14}} : new float[][] {{18, 15, 30, -10}, {44, 38, 20, 12}, {W - 20, 29, 40, 8}};
        for (float[] i : p) sprite(a, pic, i[0], i[1], i[2] * 1.1f, i[3]);
        Lay l = Lay.of(q, head, W - 104, 44, 24, 2);
        rows(l.rows, l.size, flip ? 34 + (W - 92) / 2 : 56 + (W - 100) / 2, 24, 'c', ink);
    }
    /** The sentence ends in a picture instead of a full stop */
    private void dot(String pic) {
        enter = "pop";
        String t = head.replaceAll("[.]$", "");
        Lay l = Lay.of(q, t, W - 46, 40, 32, 1);
        float w = q.wide(t, l.size, true), s = 46;
        say(t, 1, 24 + l.size * .36f, l.size, ink, 0);
        sprite(a, pic, Math.min(W - 21, w + 7 + s * .42f), 24, s, 0);
    }
    /** Each part of the sentence one step higher */
    private void climb() {
        wide(q, "w_stage");
        String[] w = head.split(" "), t = {"", "", ""};
        float best = 1e9f;
        for (int i = 1; i < w.length - 1; i++) for (int j = i + 1; j < w.length; j++) {
            String[] c = {part(w, 0, i), part(w, i, j), part(w, j, w.length)};
            float m = Math.max(q.wide(c[0], 1, true), Math.max(q.wide(c[1], 1, true), q.wide(c[2], 1, true)));
            if (c[0].matches(".*[.?!,]")) m -= 2; if (c[1].matches(".*[.?!,]")) m -= 2;
            if (m < best) { best = m; t = c; }
        }
        float s = Math.min(17, (W / 3 - 5) / Math.max(q.wide(t[0], 1, true), Math.max(q.wide(t[1], 1, true), q.wide(t[2], 1, true))));
        for (int i = 0; i < 3; i++) q.text(t[i], W / 6 + i * W / 3, 35.6f - i * 8.3f, s, i == 2 ? hue : ink, true, 'c');
    }
    private void balls() {
        enter = "drop";
        String[] c = {"ball_o", "ball_b", "ball_y", "ball_v", "ball_m", "ball_r"};
        int k = luck.nextInt(6);
        float[][] p = {{15, 31, 30}, {37, 10, 13}, {W - 18, 15, 26}, {W - 40, 36, 18}, {W - 9, 39, 12}};
        for (int i = 0; i < p.length; i++) sprite(a, c[(k + i) % 6], p[i][0], p[i][1], p[i][2] * 1.28f, 0);
        Lay l = Lay.of(q, head, W - 104, 44, 25, 2);
        rows(l.rows, l.size, 49 + (W - 102) / 2, 24, 'c', ink);
    }
    /** Every letter on its own key */
    private void keys() {
        enter = "drop";
        String t = head.replaceAll("[.!?]$", "").toUpperCase(java.util.Locale.ROOT);
        String[] c = {"o", "b", "v", "m", "r"};
        int k = luck.nextInt(c.length), gaps = t.length() - t.replace(" ", "").length();
        float s = Math.min(36, W / (t.length() - gaps + gaps * .4f)), x = Math.max(0, (W - s * (t.length() - gaps + gaps * .4f)) * (luck.nextBoolean() ? 0 : .5f)), h = s * .96f;
        for (char l : t.toCharArray()) {
            if (l == ' ') { x += s * .4f; k++; continue; }
            float y = 24 + (luck.nextFloat() - .5f) * 3;
            fit(a, "key_" + c[k % c.length], x + .6f, y - h / 2, s - 1.2f, h);
            a.text("" + l, x + s / 2, y + s * .21f, s * .5f, Color.WHITE, true, 'c');
            x += s;
        }
    }
    /** One of the o's is a thing */
    private void letter() {
        enter = "drop";
        String[] c = {"o_target", "o_clock", "o_coin", "o_ring", "globe"};
        Lay l = Lay.of(q, head, W - 12, 40, 34, 1);
        float s = l.size, y = 24 + s * .34f, x = 1;
        int at = head.toLowerCase(java.util.Locale.ROOT).indexOf('o'), then = head.toLowerCase(java.util.Locale.ROOT).indexOf('o', at + 1);
        if (then > 0 && then < head.length() - 1 && luck.nextBoolean()) at = then;
        String before = head.substring(0, at), after = head.substring(at + 1);
        float d = Math.min(40, s * (Character.isUpperCase(head.charAt(at)) ? .9f : .8f)), w = q.wide(before, s, true);
        q.text(before, x, y, s, ink, true, 's');
        fit(a, c[luck.nextInt(c.length)], x + w + .6f, y + s * .05f - d, d, d);
        q.text(after, x + w + d + 1.2f, y, s, ink, true, 's');
    }
    /** Two halves on two blocks, one on the other */
    private void stack() {
        String[] t = halves(head);
        int k = luck.nextInt(HUES.length);
        boolean swap = luck.nextBoolean();
        for (int i = 0; i < 2; i++) {
            float s = Math.min(14.5f, (W - 52) / q.wide(t[i], 1, true)), w = q.wide(t[i], s, true) + 24, x = (i == 0) == swap ? 1 : 17;
            int n = (k + i * 2) % HUES.length;
            bar(x, i * 23.5f + .5f, w, 19.5f, 9, HUES[n], SIDES[n]);
            q.text(t[i], x + 12, i * 23.5f + .5f + 9.9f + s * .35f, s, Color.WHITE, true, 's');
        }
    }
    private void slab() {
        Lay l = Lay.of(q, head, W - 36, 34, 24, 2);
        float w = widest(l.rows, l.size) + 32, x = luck.nextBoolean() ? 1 : (W - w) / 2;
        int n = luck.nextInt(HUES.length);
        bar(x, 2, w, 39, 15, HUES[n], SIDES[n]);
        rows(l.rows, l.size, x + w / 2, 21.5f, 'c', Color.WHITE);
    }
    /** A lamp for every habit of today: on when it's done */
    private void lamps() {
        enter = "drop";
        int n = Math.max(2, Math.min(7, in.total));
        float step = Math.min(23, W * .48f / n), h = Math.min(38, step * 1.75f), x = W - n * step;
        for (int i = 0; i < n; i++) ratio(i < in.done ? a : q, i < in.done ? "bulb_on" : "bulb_off", x + step * (i + .5f), 24, h);
        block(1, 2, x - 7, 44, 22, 3, 's', false);
    }
    /** The number, like a balloon */
    private void num(boolean end) {
        enter = "pop";
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("\\d+").matcher(head);
        String n = m.find() ? m.group() : "1";
        head = head.replaceFirst("\\d+", "").trim();
        if (head.isEmpty()) { head = sub; sub = ""; }
        float h = 44, w = 0;
        for (int pass = 0; pass < 2; pass++) {
            w = 0;
            for (char c : n.toCharArray()) { Bitmap b = in.art.get("d" + c); w += (b == null ? .7f : b.getWidth() / (float) b.getHeight()) * h - 1.5f; }
            if (w > 96) h *= 96 / w; else break;
        }
        float x = end ? W - w - 1 : 0;
        for (char c : n.toCharArray()) { Bitmap b = in.art.get("d" + c); float cw = (b == null ? .7f : b.getWidth() / (float) b.getHeight()) * h; if (b != null) a.pic(b, x, 24 - h / 2, cw, h); x += cw - 1.5f; }
        block(end ? 1 : w + 10, 2, W - w - 12, 44, 24, 2, 's', false);
    }
    private void numtext() {
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("\\d+").matcher(head);
        if (!m.find()) { fade('s'); return; }
        String n = m.group(), rest = head.replaceFirst("\\d+", "").trim();
        float s = 46 * Math.min(1, 96 / q.wide(n, 46, true)), w = q.wide(n, s, true);
        q.p.setShader(shade(1, 4, 1 + w, 44, HUES[2], HUES[0])); q.text(n, 1, 24 + s * .36f, s, ink, true, 's'); q.p.setShader(null);
        head = rest;
        block(w + 9, 2, W - w - 10, 44, 24, 2, 's', false);
    }
    /** A cube for every day in a row; today's isn't there yet */
    private void cubes() {
        enter = "drop";
        int n = Math.min(11, Math.max(1, in.streak));
        float s = Math.min(19, (W - 6) / (n + 1.2f));
        for (int i = 0; i <= n; i++) ratio(i < n ? q : a, i < n ? "cube_o" : "cube_off", 9 + i * s, 36, 22.5f);
        block(1, 0, W - 2, 24, 20, 1, 's', false);
    }
    private void week() {
        enter = "drop";
        int n = in.scene.startsWith("week") ? in.scene.charAt(4) - '0' : 0;
        boolean top = luck.nextBoolean();
        float s = Math.min(24, W / 7.6f);
        for (int i = 0; i < 7; i++) ratio(i < n ? a : q, i < n ? "coin_tick" : "coin_off", s * .5f + i * s * 1.06f, top ? 11.5f : 36.5f, 21);
        block(1, top ? 24 : 0, W - 2, 24, 20, 1, 's', false);
    }
    private void date() {
        int paper = in.night ? 0xFFF4F6FB : 0xFFFFFFFF;
        q.box(3, 8, 40, 39, 9, in.night ? 0xFF6E7A94 : 0xFFC9D2E2); q.box(1, 3, 42, 41, 10, paper); q.frame(1, 3, 42, 41, 10, .8f, 0xFFDDE3EE);
        q.g.save(); Path p = new Path(); p.addRoundRect(new RectF(1, 3, 43, 44), 10, 10, Path.Direction.CW); q.g.clipPath(p); q.p.setShader(shade(0, 3, 0, 16, 0xFFFF6B66, 0xFFEE3F4A)); q.g.drawRect(0, 3, 44, 16, q.p); q.p.setShader(null); q.g.restore();
        for (int i = 0; i < 2; i++) { q.line(13 + i * 18, 1.5f, 13 + i * 18, 6, 3, 0xFF2C3752); }
        q.text(new String[] {"SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"}[Math.floorMod(in.weekday - 1, 7)], 22, 13.6f, 8, Color.WHITE, true, 'c');
        q.text("" + in.date, 22, 38.5f, 24, INK, true, 'c');
        block(54, 2, W - 55, 44, 25, 2, 's', true);
    }
    /** Thick letters that come out of the page */
    private void thick() {
        String t = head.length() <= 17 ? head.toUpperCase(java.util.Locale.ROOT) : head;
        Lay l = Lay.of(q, t, W - 6, 38, 36, 1);
        float x = luck.nextBoolean() ? 1 : (W - 4 - q.wide(t, l.size, true)) / 2, y = 22.5f + l.size * .36f;
        int n = luck.nextInt(HUES.length);
        for (float i = 4; i > 0; i -= .5f) q.text(t, x + i * .62f, y + i, l.size, SIDES[n], true, 's');
        q.p.setShader(shade(0, y - l.size * .75f, 0, y, mix(HUES[n], 0xFFFFFFFF, .28f), HUES[n])); q.text(t, x, y, l.size, HUES[n], true, 's'); q.p.setShader(null);
    }
    /** A highlighter over the last words */
    private void mark() {
        Lay l = Lay.of(q, head, W - 8, 44, 32, 2);
        float lh = l.size * 1.08f, b = 24 + l.rows.size() * lh / 2, w = q.wide(l.rows.get(l.rows.size() - 1), l.size, true);
        int[] c = in.night ? new int[] {0xFF8A6A00, 0xFF0F6A54, 0xFF8A3A55} : new int[] {0xFFFFE067, 0xFFA6F0D6, 0xFFFFC9D8};
        Path p = new Path(); p.moveTo(0, b - lh * .5f); p.lineTo(w + 5, b - lh * .58f); p.lineTo(w + 3, b - lh * .04f); p.lineTo(1, b); p.close();
        q.p.setColor(c[luck.nextInt(3)]); q.g.drawPath(p, q.p);
        rows(l.rows, l.size, 2, 24, 's', ink);
    }
    /** Underlined just now: the pencil is still there */
    private void under() {
        enter = "left";
        Lay l = Lay.of(q, head, W - 30, 31, 29, 1);
        float w = q.wide(l.rows.get(0), l.size, true), e = Math.min(W - 40, w);
        rows(l.rows, l.size, 1, 18, 's', ink);
        Path p = new Path(); p.moveTo(3, 40.5f); p.quadTo(e * .5f, 35, e, 39.5f);
        q.l.setStrokeWidth(3.2f); q.l.setColor(hue); q.g.drawPath(p, q.l);
        a.g.save(); a.g.rotate(-38, e, 40); fit(a, "pen", e - 1, 36.5f, 58, 7.6f); a.g.restore();
    }
    /** A ball has just pushed the last word */
    private void lean() {
        enter = "left";
        int cut = head.lastIndexOf(' ');
        String one = head.substring(0, cut), two = head.substring(cut + 1);
        float s = Math.min(27, (W - 46) / (q.wide(one, 1, true) + q.wide(two, 1, true))), w = q.wide(one, s, true), y = 24 + s * .3f, d = 24;
        q.text(one, 1, y, s, ink, true, 's');
        sprite(a, new String[] {"ball_o", "ball_b", "ball_v", "ball_m"}[luck.nextInt(4)], w + 8 + d / 2, y - d * .36f, d * 1.28f, 0);
        q.g.save(); q.g.rotate(8, w + d + 14, y); q.text(two, w + d + 14, y - 1, s, hue, true, 's'); q.g.restore();
    }
    /** Something grows along the whole bottom; the words are where it's still small */
    private void floor(String what) {
        if (what.equals("view")) {
            String s = in.scene;
            what = s.startsWith("m_") || s.matches("day|dawn|dusk|night|aurora") ? "w_peaks" : s.matches("city|lights") ? "w_city" : s.matches("sea|lake") ? "w_sea" : "w_trees";
        }
        wide(a, what);
        float w = what.equals("w_sea") ? .68f : .6f; // (two rows are shorter than one)
        float low = what.matches("w_(trees|balls)") ? .4f : w - .13f; // (these grow early)
        Box one = measure(W * (sub.isEmpty() ? w : low), 31, 21, 1), two = measure(W * low, 33, 21, 2);
        Box b = one.l.size > two.l.size * 1.15f || !sub.isEmpty() ? one : two;
        draw(b, 1, b.high / 2 + (b == one ? 3 : 0), 's', ink, what.equals("w_sea") ? ink : hue);
    }
    /** The words bend around the world */
    private void curve() {
        wide(a, "w_world");
        float R = W * 1.97f, s = Math.min(23, (W - 44) / q.wide(head, 1, true)), w = q.wide(head, s, true), x = -w / 2, cy = H - W * .0585f + R;
        for (int i = 0; i < head.length(); i++) {
            String c = head.substring(i, i + 1);
            float cw = q.wide(head.substring(0, i + 1), s, true) - q.wide(head.substring(0, i), s, true);
            q.g.save(); q.g.rotate((float) Math.toDegrees((x + cw / 2) / R), W / 2, cy); q.text(c, W / 2, cy - R - 4, s, ink, true, 'c'); q.g.restore();
            x += cw;
        }
    }
    /** The words fly behind a paper plane */
    private void wave() {
        enter = "left";
        float s = Math.min(27, (W - 62) / q.wide(head, 1, true)), x = 1, f = luck.nextFloat() * 3;
        int n = 0;
        for (int i = 0; i < head.length(); i++) {
            float w0 = q.wide(head.substring(0, i), s, true), w1 = q.wide(head.substring(0, i + 1), s, true);
            q.text(head.substring(i, i + 1), x + w0, 25 + s * .34f + 5f * (float) Math.sin(w0 / 26 + f), s, ink, true, 's');
            n++;
        }
        float e = q.wide(head, s, true);
        for (int i = 0; i < 3; i++) q.box(e + 6 + i * 6, 24 + 5 * (float) Math.sin((e + 6 + i * 6) / 26 + f), 2.4f, 2.4f, 1.2f, hue);
        sprite(a, "plane", Math.min(W - 20, e + 45), 23 + 4 * (float) Math.sin((e + 40) / 26 + f), 46, -6);
    }
    /** The way to the flag, and how far you are on it */
    private void path() {
        enter = "left";
        float p = in.total > 0 ? Math.min(.9f, .06f + .84f * in.done / in.total) : .12f, e = W - 16;
        for (float x = 4; x < e - 4; x += 7.5f) { float y = 40 - 2.6f * (float) Math.sin(x / 19); q.box(x, y, 3.4f, 3.4f, 1.7f, x < e * p ? hue : empty); }
        ratio(q, "flag", W - 9, 32, 30);
        sprite(a, "i_shoe", 6 + e * p, 33, 33, 0);
        block(1, 0, W - 24, 24, 20, 1, 's', false);
    }
    /** Words that turn from one colour into another */
    private void fade(char how) {
        int[][] c = {{0xFF1499E0, 0xFF7B4DE8}, {0xFFF0434F, 0xFFFFA51F}, {0xFF7B4DE8, 0xFFF0567A}, {0xFF0FA47F, 0xFF1499E0}, {0xFFFB7414, 0xFFE8489A}};
        int[] t = c[luck.nextInt(c.length)];
        Lay l = Lay.of(q, head, W - 2, 44, 38, 2);
        float w = widest(l.rows, l.size), x = how == 'c' ? (W - w) / 2 : 1;
        q.p.setShader(shade(x, 0, x + w, 10, in.night ? lift(t[0]) : t[0], in.night ? lift(t[1]) : t[1]));
        rows(l.rows, l.size, how == 'c' ? W / 2 : 1, 24, how, ink);
        q.p.setShader(null);
    }
    private void talk(String pic, boolean e) {
        enter = "pop";
        sprite(a, pic, e ? W - 24 : 24, 24, 54, 0);
        float x = e ? 11 : 64;
        Box b = measure(W - 86, 36, 20, 2);
        float w = b.wide + 22, left = e ? Math.max(1, W - 60 - w) : 53;
        int c = in.night ? 0xFF2C3650 : 0xFFE6F4FE;
        q.box(left, 6, w, 39, 13, in.night ? 0xFF1E2638 : 0xFFC4DFF2); q.box(left, 3.5f, w, 39, 13, c);
        float t = e ? left + w : left, o = e ? 1 : -1;
        Path p = new Path(); p.moveTo(t - o * 2, 17); p.lineTo(t + o * 7, 23); p.lineTo(t - o * 2, 29); p.close(); q.p.setColor(c); q.g.drawPath(p, q.p);
        draw(b, left + 11, 23, 's', ink, hue);
    }
    private void note() {
        int[][] c = {{0xFFFFE169, 0xFFE3BC32, 0xFF5A4300}, {0xFFFFC4D4, 0xFFE898AE, 0xFF6B1F38}, {0xFFB5F0DB, 0xFF82CDB4, 0xFF0B4C3B}, {0xFFBFE6FF, 0xFF8EC4E6, 0xFF0B3F61}};
        int[] t = c[luck.nextInt(c.length)];
        Box b = measure(W - 44, 32, 24, 2);
        float w = b.wide + 32, x = luck.nextBoolean() ? 2 : (W - w) / 2, r = luck.nextBoolean() ? -1.6f : 1.4f;
        q.g.save(); q.g.rotate(r, x + w / 2, 24);
        q.box(x + 1.5f, 5.5f, w, 40, 2.5f, in.night ? 0x66000000 : 0x26303A55);
        q.p.setShader(shade(0, 4, 0, 44, mix(t[0], 0xFFFFFFFF, .2f), t[0])); q.g.drawRoundRect(new RectF(x, 3.5f, x + w, 43.5f), 2.5f, 2.5f, q.p); q.p.setShader(null);
        Path p = new Path(); p.moveTo(x + w - 11, 43.5f); p.lineTo(x + w, 32.5f); p.lineTo(x + w - 9, 34.5f); p.close(); q.p.setColor(t[1]); q.g.drawPath(p, q.p);
        draw(b, x + 15, 23.5f, 's', t[2], t[2]);
        q.g.restore();
    }
    private void chat() {
        enter = "right";
        String no = NotoFit.excuse(head);
        float s = Math.min(15, (W - 30) / q.wide(head, 1, true)), w = q.wide(head, s, true) + 24, n = q.wide(no, 11, false) + 18;
        q.box(1, 2.5f, n, 18, 9, in.night ? 0xFF2B3140 : 0xFFD3DAE6); q.box(1, 1, n, 18, 9, in.night ? 0xFF3A4152 : 0xFFEBEEF4); q.text(no, 10, 13.8f, 11, quiet, false, 's');
        Pen o = a; // (the answer comes in)
        o.box(W - w, 24, w, 23.5f, 11.7f, 0xFF0B6CA6); o.p.setShader(shade(0, 22, 0, 45, 0xFF2BB5F5, 0xFF1191DA)); o.g.drawRoundRect(new RectF(W - w, 22, W, 45), 11.5f, 11.5f, o.p); o.p.setShader(null);
        o.text(head, W - w + 12, 33.5f + s * .35f, s, Color.WHITE, true, 's');
    }
    private void page() {
        enter = "left";
        String no = NotoDesigns.LATER[Math.floorMod(in.luck, NotoDesigns.LATER.length)];
        q.text(no, 24, 15, 13, quiet, true, 's'); q.line(22, 11, 26 + q.wide(no, 13, true), 11, 1.6f, quiet);
        float s = Math.min(20, (W - 62) / q.wide(head, 1, true));
        q.box(1, 26, 16, 16, 5, side); q.box(1, 24.5f, 16, 16, 5, hue);
        Path p = new Path(); p.moveTo(5.2f, 32.7f); p.lineTo(8, 35.5f); p.lineTo(13, 29.3f); q.l.setStrokeWidth(2.3f); q.l.setColor(Color.WHITE); q.g.drawPath(p, q.l);
        q.text(head, 24, 33 + s * .35f, s, ink, true, 's');
        float e = Math.min(W - 40, 24 + q.wide(head, s, true) + 3);
        a.g.save(); a.g.rotate(-40, e, 40); fit(a, "pen", e, 36.5f, 54, 7.1f); a.g.restore();
    }
    // the countdown to the lock: what it is, the clock (the phone draws it and lets it run), what's left to do, and the time
    // that's left as a ring or a bar that empties. On most days, so another way in another colour each time
    private static final int[] WARM = {0xFFFF8426, 0xFF1CB0F6, 0xFF9A63EC}, LIGHT = {0xFFFFB45C, 0xFF6CD0FF, 0xFFC39BFF}, TEXT = {0xFFE8640C, 0xFF0B84C4, 0xFF7B46D6};
    private static final String[] LOCKS = {"lock_o", "lock_b", "lock_v"};
    /** The clock's left, middle and size, in dp, for a layout. big: on the whole card */
    static float[] clockAt(String row, boolean big) {
        String how = row.substring(row.indexOf(' ') + 1);
        if (big) return how.equals("ring") ? new float[] {134, 64, 46} : how.equals("bar") ? new float[] {20, 52, 48} : new float[] {20, 64, 50};
        return how.equals("ring") ? new float[] {55, 31, 26} : how.equals("bar") ? new float[] {1, 14, 27} : new float[] {1, 31, 27};
    }
    private void clock(String how) {
        enter = "drop";
        int t = Math.floorMod(in.luck, 3), c = WARM[t], c2 = LIGHT[t], word = in.night ? lift(TEXT[t]) : TEXT[t], rest = in.night ? 0xFF3A4152 : 0xFFE9EDF4;
        float[] at = clockAt("clock " + how, in.big); // (the clock is 2.3 to 2.7 times as wide as it's high: each phone has its own letters)
        float z = at[2], x = at[0], past = x + z * 2.75f, gone = Math.max(.02f, Math.min(1, in.left)), b = in.big ? 1 : 0;
        String what = "Your apps lock in", todo = in.open < 1 ? "" : in.open == 1 ? "1 habit left" : in.open + " habits left";
        if (how.equals("bar")) {
            float s = in.big ? 17 : 13.5f, y = in.big ? 92 : 34, h = in.big ? 14 : 9, end = W - (in.big ? 20 : 1), from = in.big ? 20 : 1, lock = in.big ? 52 : 29, stop = end - lock * .84f;
            if (in.big) { q.text(what, x, 24, 17, quiet, false, 's'); tell(todo, past + 8, at[1] + 6, 17, end - past - 8, word); }
            else { tell("until your apps lock", past + 4, todo.isEmpty() ? 18 : 12, s, end - past - 4, ink); tell(todo, past + 4, 26, s, end - past - 4, word); }
            q.box(from, y, stop - from, h, h / 2, rest);
            float w = Math.max(h, (stop - from) * gone);
            q.p.setShader(shade(from, 0, from + w, 0, c2, c)); q.g.drawRoundRect(new RectF(from, y, from + w, y + h), h / 2, h / 2, q.p); q.p.setShader(null);
            q.line(from + h / 2, y + h * .3f, from + w - h / 2, y + h * .3f, h * .14f, 0x77FFFFFF);
            ratio(a, LOCKS[t], end - lock * .37f, in.big ? y + 2 : 32.5f, lock);
            return;
        }
        if (how.equals("ring")) {
            float r = in.big ? 43 : 20.5f, l = in.big ? 9.5f : 5, cx = in.big ? 70 : 24, cy = H / 2;
            q.arc(cx, cy, r, 0, 360, l, rest);
            for (int i = 0, n = Math.max(1, Math.round(60 * gone)); i < n; i++) q.arc(cx, cy, r, -90 + 360 * gone * i / n, 360 * gone / n + (i < n - 1 ? 1 : 0), l, mix(c2, c, i / (float) n));
            ratio(a, LOCKS[t], cx, cy - (in.big ? 1 : .5f), in.big ? 54 : 26);
        } else {
            String[] things = {"hour", "phone", "alarm"};
            sprite(a, things[Math.floorMod(in.luck / 3, 3)], in.big ? W - 66 : W - 26, in.big ? 62 : 24, in.big ? 124 : 56, 0);
        }
        float end = how.equals("ring") ? W - (in.big ? 14 : 0) : W - (in.big ? 120 : 52), s = in.big ? 17 : 13;
        q.text(what, x + .6f, in.big ? 36 : 13.5f, s, quiet, false, 's');
        if (in.big) tell(todo, x + .6f, 106, 18, end - x, word); else tell(todo, past, 36.5f, s, end - past, word);
    }
    /** One row of words that gives way when there's no room */
    private void tell(String t, float x, float y, float s, float w, int colour) { if (!t.isEmpty() && w > 20) q.text(t, x, y, Math.min(s, w / q.wide(t, 1, true)), colour, true, 's'); }

    /** The whole box of an important one that's going on right now: the lock's orange, or Noto's blue */
    static int box(boolean blue, boolean night) { return night ? blue ? 0xFF0B5F92 : 0xFFB04A10 : blue ? 0xFF5CC6F8 : 0xFFFF9A50; }

    // ── tools ──

    private static String part(String[] w, int from, int to) { return String.join(" ", Arrays.copyOfRange(w, from, to)); }
    /** Two halves: where a sentence ends, else about the middle */
    private String[] halves(String t) {
        String[] w = t.split(" ");
        int at = 1; float best = 1e9f;
        for (int i = 1; i < w.length; i++) {
            float d = Math.abs(q.wide(part(w, 0, i), 1, true) - q.wide(part(w, i, w.length), 1, true)) - (w[i - 1].matches(".*[.?!,…]") ? 6 : 0);
            if (d < best) { best = d; at = i; }
        }
        return w.length < 2 ? new String[] {t, ""} : new String[] {part(w, 0, at), part(w, at, w.length)};
    }
    private float widest(List<String> rows, float s) { float w = 0; for (String t : rows) w = Math.max(w, q.wide(t, s, true)); return w; }
    /** Rows of words around a middle */
    private void rows(List<String> l, float s, float x, float y, char how, int colour) {
        float lh = s * 1.08f, top = y - l.size() * lh / 2;
        for (int i = 0; i < l.size(); i++) q.text(l.get(i), x, top + i * lh + lh * .8f, s, colour, true, how);
    }
    /** One row, its last word in another colour */
    private void say(String t, float x, float y, float s, int colour, int last) {
        int cut = last == 0 || t.endsWith("…") ? -1 : t.lastIndexOf(' ');
        if (cut < 0) { q.text(t, x, y, s, colour, true, 's'); return; }
        q.text(t.substring(0, cut), x, y, s, colour, true, 's');
        q.text(t.substring(cut + 1), x + q.wide(t.substring(0, cut + 1), s, true), y, s, last, true, 's');
    }
    private static final class Box { Lay l; List<String> small = new ArrayList<>(); float s, wide, high; }
    private Box measure(float w, float h, float max, int most) {
        Box b = new Box();
        if (!sub.isEmpty()) {
            b.small.add(sub);
            b.s = Math.min(13, w / q.wide(sub, 1, false));
            String[] ws = sub.split(" ");
            if (b.s < 10 && ws.length > 1) { // two rows, about as long
                float best = 1e9f;
                for (int i = 1; i < ws.length; i++) {
                    String x = part(ws, 0, i), y = part(ws, i, ws.length);
                    float wd = Math.max(q.wide(x, 1, false), q.wide(y, 1, false));
                    if (wd < best) { best = wd; b.small = new ArrayList<>(Arrays.asList(x, y)); }
                }
                b.s = Math.min(11, w / best);
            }
        }
        float sh = b.small.isEmpty() ? 0 : b.small.size() * b.s * 1.2f + 1;
        b.l = Lay.of(q, head, w, h - sh, max, b.small.isEmpty() ? most : 1);
        b.wide = widest(b.l.rows, b.l.size);
        for (String t : b.small) b.wide = Math.max(b.wide, q.wide(t, b.s, false));
        b.high = b.l.rows.size() * b.l.size * 1.08f + sh;
        return b;
    }
    private void draw(Box b, float x, float y, char how, int colour, int last) {
        float lh = b.l.size * 1.08f, top = y - b.high / 2;
        for (int i = 0; i < b.l.rows.size(); i++) {
            String t = b.l.rows.get(i);
            float by = top + i * lh + lh * .8f;
            if (i == b.l.rows.size() - 1 && last != colour && (t.contains(" ") || b.l.rows.size() > 1) && !t.endsWith("…")) say(t.contains(" ") ? t : t, how == 's' ? x : how == 'e' ? x - q.wide(t, b.l.size, true) : x - q.wide(t, b.l.size, true) / 2, by, b.l.size, t.contains(" ") ? colour : last, last);
            else q.text(t, x, by, b.l.size, colour, true, how);
        }
        float y0 = top + b.l.rows.size() * lh + 1;
        for (int i = 0; i < b.small.size(); i++) q.text(b.small.get(i), x, y0 + i * b.s * 1.2f + b.s * .92f, b.s, quiet, false, how);
    }
    /** The words in a part of the row, as big as they go */
    private void block(float x, float y, float w, float h, float max, int most, char how, boolean last) {
        draw(measure(w, h, max, most), how == 's' ? x : how == 'e' ? x + w : x + w / 2, y + h / 2, how, ink, last ? hue : ink);
    }
    /** A thick rounded bar, lit from above */
    private void bar(float x, float y, float w, float h, float r, int c, int s) {
        float deep = h > 30 ? 4.5f : 3;
        q.box(x, y + deep, w, h, r, s);
        q.p.setShader(shade(0, y, 0, y + h, mix(c, 0xFFFFFFFF, .2f), c)); q.g.drawRoundRect(new RectF(x, y, x + w, y + h), r, r, q.p); q.p.setShader(null);
        q.line(x + r, y + 2.6f, x + w - r, y + 2.6f, 1.3f, 0x66FFFFFF);
    }
    /** A picture with its own space around it, by its middle; your habit's icon stands on a tile */
    private void sprite(Pen g, String name, float x, float y, float size, float turn) {
        boolean own = in.icon != null && name.equals(in.scene);
        Bitmap b = in.art.get(own ? "tile" : name);
        if (b == null) b = in.art.get("i_star");
        if (b == null) return;
        if (own) { size = Math.min(size, 52); y = Math.min(y, 24); }
        g.g.save();
        if (turn != 0) g.g.rotate(turn, x, y);
        float w = size * b.getWidth() / b.getHeight();
        g.pic(b, x - w / 2, y - size / 2, w, size);
        if (own) g.pic(in.icon, x - size * .32f, y - size * .345f, size * .62f, size * .62f);
        g.g.restore();
    }
    private void fit(Pen g, String name, float x, float y, float w, float h) { Bitmap b = in.art.get(name); if (b != null) g.pic(b, x, y, w, h); }
    /** One that's cut to its edge, by its middle and height */
    private void ratio(Pen g, String name, float x, float y, float h) { Bitmap b = in.art.get(name); if (b == null) return; float w = h * b.getWidth() / b.getHeight(); g.pic(b, x - w / 2, y - h / 2, w, h); }
    private void wide(Pen g, String name) { Bitmap b = in.art.get(name); if (b == null) return; float h = W * b.getHeight() / b.getWidth(); g.pic(b, 0, H - h, W, h); }

    static int lift(int c) { return Color.rgb(Math.round(Color.red(c) * .72f + 71), Math.round(Color.green(c) * .72f + 71), Math.round(Color.blue(c) * .72f + 71)); }
    private static int mix(int a, int b, float t) { return Color.rgb(Math.round(Color.red(a) + (Color.red(b) - Color.red(a)) * t), Math.round(Color.green(a) + (Color.green(b) - Color.green(a)) * t), Math.round(Color.blue(a) + (Color.blue(b) - Color.blue(a)) * t)); }
    private static Shader shade(float x, float y, float x2, float y2, int a, int b) { return new LinearGradient(x, y, x2, y2, a, b, Shader.TileMode.CLAMP); }

    static final class Pen {
        final Canvas g; final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG | Paint.FILTER_BITMAP_FLAG), l = new Paint(Paint.ANTI_ALIAS_FLAG);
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
        void pic(Bitmap b, float x, float y, float w, float h) { p.setShader(null); p.setColor(0xFFFFFFFF); g.drawBitmap(b, null, new RectF(x, y, x + w, y + h), p); }
        void arc(float x, float y, float r, float from, float sweep, float line, int colour) { l.setStrokeWidth(line); l.setColor(colour); g.drawArc(new RectF(x - r, y - r, x + r, y + r), from, sweep, false, l); }
    }

    /** The biggest letters that fit: rows break where the sentence does, if that's about as big */
    static final class Lay {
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
}
