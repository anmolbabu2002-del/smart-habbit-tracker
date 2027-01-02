package com.anmoljha.ultradian;

import android.app.Notification;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;

/**
 * How a notification looks: a calm dark card with one line, one habit and one button, and a quiet picture that moves
 * once when the card appears (Android plays that by itself, from the layout) and then rests. Folded it's just a row.
 * The words: NotoNudge. When, and for how long: HabitReminders. Pictures: tools/notify-art.
 */
final class NotoCard {
    private NotoCard() {}

    static final String ACTION_DONE = "com.anmoljha.ultradian.CARD_DONE";
    /** In a notification's extras: what its button does, and whether that opens the camera */
    static final String DO = "noto.do", CAMERA = "noto.camera";

    /** What a card is about, and what its button needs to know */
    static final class Of {
        final int note;               // the notification's number
        final String kind;            // which moment it belongs to (a NotoNudge.Slot, OWN or TRY)
        final long until;             // it leaves at this time (epoch ms)
        String habits = "";           // for OWN: the habits due at that time
        long countdown;               // a clock running down from this many ms, 0 = none
        NotoWidget.Habit habit;       // the one to do, null = only words
        Of(int note, String kind, long until) { this.note = note; this.kind = kind; this.until = until; }
    }

    // how the one moving thing of each picture moves (tools/notify-art/scenes.cjs)
    private static final int[][] WAYS = {
        {R.id.card_rise, R.id.card_rise_art}, {R.id.card_sink, R.id.card_sink_art}, {R.id.card_pop, R.id.card_pop_art}, {R.id.card_flick, R.id.card_flick_art},
        {R.id.card_turn, R.id.card_turn_art}, {R.id.card_slide, R.id.card_slide_art}, {R.id.card_shake, R.id.card_shake_art}};
    private static int way(String scene) {
        switch (scene) {
            case "dawn": case "day": case "noto": return 0;
            case "dusk": case "night": case "phone": return 1;
            case "flame": return 3;
            case "ring": return 4;
            case "switch": case "page": return 5;
            case "alarm": return 6;
            default: return 2;
        }
    }

    private static int art(Context c, String scene, String layer) {
        return c.getResources().getIdentifier("art_" + scene + "_" + layer, "drawable", c.getPackageName());
    }

    static Notification.Builder draw(Context c, Notification.Builder b, String scene, String title, String text, Of of) {
        RemoteViews small = new RemoteViews(c.getPackageName(), R.layout.notif_card_small);
        RemoteViews pop = new RemoteViews(c.getPackageName(), R.layout.notif_card);
        RemoteViews big = new RemoteViews(c.getPackageName(), R.layout.notif_card_big);
        NotoWidget.Habit h = of == null ? null : of.habit;
        PendingIntent does = h == null ? null : button(c, of);
        Bitmap icon = h == null || NotoNudge.discreet(h.name).equals("Your habit") ? null : HabitReminders.habitIcon(c, h);
        boolean camera = h != null && h.photo && !"TRY".equals(of.kind);
        if (art(c, scene, "m") == 0) scene = "spark";
        int back = art(c, scene, "b"), front = art(c, scene, "f"), moving = art(c, scene, "m");
        int[] way = WAYS[way(scene)];
        for (RemoteViews v : new RemoteViews[] {small, pop, big}) {
            v.setTextViewText(R.id.card_title, title);
            v.setTextViewText(R.id.card_text, text);
            if (v != small) {
                v.setImageViewResource(R.id.card_back, back);
                v.setImageViewResource(way[1], moving);
                v.setViewVisibility(way[0], View.VISIBLE);
                if (front != 0) v.setImageViewResource(R.id.card_front, front);
            }
            if (icon != null) {
                v.setImageViewBitmap(R.id.card_icon, icon);
                v.setViewVisibility(R.id.card_icon, View.VISIBLE);
            }
            if (of != null && of.countdown > 0) {
                v.setChronometer(R.id.card_timer, SystemClock.elapsedRealtime() + of.countdown, null, true);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) v.setChronometerCountDown(R.id.card_timer, true);
                v.setViewVisibility(R.id.card_timer, View.VISIBLE);
                if (v != small) v.setTextViewTextSize(R.id.card_title, android.util.TypedValue.COMPLEX_UNIT_SP, v == big ? 14 : 12);
            }
            if (does != null) {
                v.setViewVisibility(R.id.card_do, View.VISIBLE);
                v.setOnClickPendingIntent(R.id.card_do, does);
                if (camera && v == small) { v.setImageViewResource(R.id.card_do, R.drawable.card_cam); v.setContentDescription(R.id.card_do, "Take a photo"); }
                else if (camera) v.setTextViewText(R.id.card_do, "Photo");
            }
        }
        b.setContentTitle(title).setContentText(text); // (what a screen reader or a watch gets)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            b.setStyle(new Notification.DecoratedCustomViewStyle()).setCustomContentView(small).setCustomBigContentView(big).setCustomHeadsUpContentView(pop);
        } else {
            b.setContent(small).setStyle(new Notification.BigTextStyle().bigText(text));
        }
        android.os.Bundle e = new android.os.Bundle();
        if (does != null) { e.putParcelable(DO, does); e.putBoolean(CAMERA, camera); }
        if (h != null && !"TRY".equals(of.kind)) { // it leaves once these are done, and never stays into the next day (HabitReminders.sweep)
            e.putString("habits", of.habits.isEmpty() ? h.id : of.habits);
            e.putString("day", HabitLock.today());
        }
        return b.addExtras(e);
    }

    /** Done: ticks it right here. A photo habit: straight to its camera */
    private static PendingIntent button(Context c, Of of) {
        int code = 0x50000 | (of.note + of.habit.id).hashCode() & 0xFFFF;
        if (of.habit.photo && !"TRY".equals(of.kind)) return NotoWidget.openIntent(c, of.habit.id, code);
        if (!"TRY".equals(of.kind) && !NotoNeeds.off(c).isEmpty()) return NotoWidget.openIntent(c, null, code); // paused: the app shows what to turn on
        Intent i = new Intent(c, HabitLockReceiver.class).setAction(ACTION_DONE)
            .setData(Uri.parse("noto://done/" + of.note + "/" + Uri.encode(of.habit.id)))
            .putExtra("habit", of.habit.id).putExtra("note", of.note).putExtra("kind", of.kind).putExtra("until", of.until).putExtra("habits", of.habits).putExtra("day", HabitLock.today());
        return PendingIntent.getBroadcast(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0));
    }
}
