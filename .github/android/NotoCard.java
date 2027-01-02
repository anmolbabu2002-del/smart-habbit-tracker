package com.anmoljha.ultradian;

import android.app.Notification;
import android.content.Context;
import android.graphics.Bitmap;
import android.os.Build;
import android.os.SystemClock;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;

/**
 * How a notification looks: one picture from Noto's world with one line on it. One thing in the picture moves once when
 * the card appears (Android plays that by itself, from the layout) and then rests. A tap opens the app: habits are done
 * there. Folded it's a row. The words and which picture: NotoNudge. When, and for how long: HabitReminders.
 */
final class NotoCard {
    private NotoCard() {}

    /** What's on it */
    static final class Face {
        String scene, big = "", title, text = "";
        long countdown;             // a clock running down from this many ms, 0 = none
        NotoWidget.Habit habit;     // about this one: its icon is the picture, and it leaves once that's done
        String habits = "";         // (about several: all of them)
        Face(String scene, String title) { this.scene = scene; this.title = title; }
        Face(NotoNudge.Msg m) { scene = m.scene; big = m.big; title = m.title; text = m.text; }
    }

    /** The moving thing's place in the layout (res/anim/card_*) */
    private static int[] way(String w) {
        switch (w) {
            case "rise": return new int[] {R.id.card_rise, R.id.card_rise_art};
            case "sink": return new int[] {R.id.card_sink, R.id.card_sink_art};
            case "flick": return new int[] {R.id.card_flick, R.id.card_flick_art};
            case "turn": return new int[] {R.id.card_turn, R.id.card_turn_art};
            case "slide": return new int[] {R.id.card_slide, R.id.card_slide_art};
            case "shake": return new int[] {R.id.card_shake, R.id.card_shake_art};
            case "grow": return new int[] {R.id.card_grow, R.id.card_grow_art};
            case "swing": return new int[] {R.id.card_swing, R.id.card_swing_art};
            case "flag": return new int[] {R.id.card_flag, R.id.card_flag_art};
            case "launch": return new int[] {R.id.card_launch, R.id.card_launch_art};
            case "wide": return new int[] {R.id.card_wide, R.id.card_wide_art};
            default: return new int[] {R.id.card_pop, R.id.card_pop_art};
        }
    }

    private static int pic(Context c, String name) { return c.getResources().getIdentifier(name, "drawable", c.getPackageName()); }

    static Notification.Builder draw(Context c, Notification.Builder b, Face f) {
        RemoteViews small = new RemoteViews(c.getPackageName(), R.layout.notif_card_small);
        RemoteViews pop = new RemoteViews(c.getPackageName(), R.layout.notif_card);
        RemoteViews big = new RemoteViews(c.getPackageName(), R.layout.notif_card_big);
        Bitmap icon = f.habit == null || f.title.equals("Your habit") ? null : HabitReminders.habitIcon(c, f.habit);
        String scene = f.scene;
        if (icon != null && scene.equals("h_" + ("yellow".equals(f.habit.color) ? "gold" : f.habit.color))) scene = "h_night"; // (its icon would sink into its own colour)
        String[] s = NotoScenes.of(scene);
        if (s == null) s = NotoScenes.of("spark");
        int back = pic(c, s[1]), still = pic(c, "art_" + s[0] + "_s"), moves = pic(c, "art_" + s[0] + "_m"), front = pic(c, "art_" + s[0] + "_f");
        if (icon == null && moves == 0) moves = pic(c, "art_i_star_m");
        boolean view = s[1].startsWith("art_"); // a whole view, not a thing on a colour
        String line = f.big.isEmpty() ? f.title : f.big + (Character.isUpperCase(f.title.charAt(0)) ? ". " : " ") + f.title;
        for (RemoteViews v : new RemoteViews[] {small, pop, big}) {
            v.setImageViewResource(R.id.card_back, v == small && s[0].startsWith("week") ? R.drawable.bg_mint : back);
            if (front != 0) v.setImageViewResource(R.id.card_front, front);
            if (still != 0) v.setImageViewResource(R.id.card_still, still);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) v.setViewOutlinePreferredRadius(R.id.card, v == big ? 18 : 14, TypedValue.COMPLEX_UNIT_DIP);
            if (v == small) {
                if (icon != null) { v.setImageViewBitmap(R.id.card_habit, icon); v.setViewVisibility(R.id.card_habit, View.VISIBLE); }
                else if (!view) v.setImageViewResource(R.id.card_move, moves);
                v.setTextViewText(R.id.card_title, line);
            } else {
                int[] way = icon != null ? new int[] {R.id.card_habit, R.id.card_habit_art} : way(s[2]);
                if (icon != null) v.setImageViewBitmap(way[1], icon); else v.setImageViewResource(way[1], moves);
                v.setViewVisibility(way[0], View.VISIBLE);
                boolean large = !f.big.isEmpty() || f.countdown > 0;
                if (large) {
                    if (!f.big.isEmpty()) { v.setTextViewText(R.id.card_big, f.big); v.setViewVisibility(R.id.card_big, View.VISIBLE); }
                    v.setViewVisibility(R.id.card_sub, View.VISIBLE);
                    v.setViewVisibility(R.id.card_title, View.GONE);
                }
                v.setTextViewText(large ? R.id.card_sub : R.id.card_title, f.title);
            }
            if (!f.text.isEmpty()) { v.setTextViewText(R.id.card_text, f.text); v.setViewVisibility(R.id.card_text, View.VISIBLE); }
            if (f.countdown > 0) {
                v.setChronometer(R.id.card_timer, SystemClock.elapsedRealtime() + f.countdown, null, true);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) v.setChronometerCountDown(R.id.card_timer, true);
                v.setViewVisibility(R.id.card_timer, View.VISIBLE);
            }
        }
        b.setContentTitle(line).setContentText(f.text); // (what a screen reader or a watch gets)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            b.setStyle(new Notification.DecoratedCustomViewStyle()).setCustomContentView(small).setCustomBigContentView(big).setCustomHeadsUpContentView(pop);
        } else {
            b.setContent(small).setStyle(new Notification.BigTextStyle().bigText(f.text));
        }
        if (f.habit != null) { // it leaves once that's done, and never stays into the next day (HabitReminders.sweep)
            android.os.Bundle e = new android.os.Bundle();
            e.putString("habits", f.habits.isEmpty() ? f.habit.id : f.habits);
            e.putString("day", HabitLock.today());
            b.addExtras(e);
        }
        return b;
    }
}
