package com.anmoljha.ultradian;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * What a notification says and shows. It works the way Duolingo has written about theirs:
 *   - a message is only in the running when it's true for you right now (a streak line needs a streak)
 *   - one you saw lately steps back, so it stays fresh
 *   - the ones you act on (a habit ticked within two hours) come more often, all counted on this phone only
 * The tone is Noto's: short, on your side, never blaming.
 * No Android in here. Tested in every situation: test/NotoNudgeTest.java
 */
final class NotoNudge extends NotoDay {
    enum Slot { START, MID, EVE, LAST, SAVER, AWAY, EMPTY }

    static final class Msg {
        final String id, scene, title, text;
        final double extra;   // how special the moment is: rare ones win over the everyday lines
        Msg(String id, String scene, String title, String text, double extra) { this.id = id; this.scene = scene; this.title = title; this.text = text; this.extra = extra; }
        /** Only a few scenes move, so the ones that do still catch the eye */
        boolean moves() { return moves(scene); }
        static boolean moves(String scene) { return "flame".equals(scene) || "night".equals(scene) || "star".equals(scene) || "alarm".equals(scene); }
    }
    /** What's known about a message: the day it last went out, how often, and how often a habit followed */
    static final class Log { int last = -999, sent, won; }

    long today;                                       // days since 1970
    String lastScene = "";
    final Map<String, Log> log = new HashMap<>();
    private List<Msg> out;

    private void add(boolean fits, String id, String scene, String title, String text, double extra) {
        if (fits) out.add(new Msg(id, scene, title, text, extra));
    }

    /** Every message that's true right now */
    List<Msg> fitting(Slot slot) {
        out = new ArrayList<>();
        String it = NotoLine.name(first);
        int n = left();
        boolean one = n == 1, fresh = done == 0;
        if (slot == Slot.EMPTY) {
            add(true, "empty.pick", "page", "Pick one small habit", "I’ll remind you every day.", 0);
            add(true, "empty.page", "wave", "Your page is still empty", "What’s one thing worth doing daily?", 0);
            add(true, "empty.tiny", "flex", "Start smaller than you think", "One habit. Two minutes. Every day.", 0);
            return out;
        }
        if (slot == Slot.AWAY) {
            add(true, "away.spot", "fade", "Your spot is saved", "One small habit, whenever you’re ready.", 0);
            add(true, "away.write", "page", "Still your notebook", "Write one good thing in it today.", 0);
            add(true, "away.ink", "fade", "My ink is almost gone", "One habit brings it all back.", 0);
            add(true, "away.new", "sunrise", "Today can be day one", "Start with: " + it, 0);
            return out;
        }
        boolean back = fresh && quiet >= 1 && slot != Slot.SAVER;
        add(back && quiet == 1, "back.gone", "sunrise", "Yesterday is gone", "Today counts just as much: " + it, .3);
        add(back, "back.ink", "fade", "My ink is fading", "One habit brings it back: " + it, .3);
        add(back && quiet >= 2, "back.small", "page", "No catching up needed", "Only today matters: " + it, .35);
        add(back && quiet >= 2, "back.here", "wave", "Your page is still here", "Start small: " + it, .35);
        boolean near = peakDays >= 1 && peakDays <= 4 && !peak.isEmpty() && !cryo;
        switch (slot) {
            case START:
                add(streak >= 1, "s.day", "sunrise", "Day " + (streak + 1) + " starts here", "First: " + it, 0);
                add(n >= 2, "s.plan", "sunrise", n + " habits. One good day.", "Start with: " + it, 0);
                add(true, "s.two", "wave", "Two minutes is enough", "Just begin: " + it, 0);
                add(votes >= 5, "s.again", "flex", "You’ve done this " + votes + " times", "Once more today: " + it, .05);
                add(!who.isEmpty(), "s.who", "flex", "Be " + who + " today", "It starts with: " + it, .05);
                add(weekday == 1, "s.week", "page", "A clean new week", "Make the first mark: " + it, .25);
                add(now < 11 * 60, "s.early", "sunrise", "Win the morning", it + ", before anything else.", 0);
                add(near && peakDays == 1, "peak.one", "mountain", "The top is today", "Finish your day and you’re on " + peak + ".", .5);
                add(near && peakDays > 1, "peak.near", "mountain", peakDays + " days to the top", peak + ". Today brings you closer.", .2);
                break;
            case MID:
                add(!one || fresh, "m.quick", "wave", "Quick win?", it + " is right there.", 0);
                add(!fresh && n >= 2, "m.count", "run", done + " down, " + n + " to go", "Next: " + it, .15);
                add(!fresh && one, "m.one", "star", "Only one left", it + ", and today is yours.", .4);
                add(fresh && !back, "m.page", "page", "Today’s page is blank", it + " would look good on it.", 0);
                add(true, "m.scroll", "phone", "Before you scroll", it + " first. Then anything.", 0);
                add(now >= 12 * 60 && now < 15 * 60, "m.half", "clock", "Half the day is still yours", "Use a little for: " + it, 0);
                add(lockOn && now < lockFrom, "m.lock", "lock", "Done before " + NotoLine.clock(lockFrom) + "?", "Then your apps don’t lock today.", .1);
                add(streak >= 3, "m.streak", "flame", streak + " days strong", "Finish today and it’s " + (streak + 1) + ".", .1);
                add(near && peakDays == 1, "peak.one", "mountain", "The top is today", "Finish your day and you’re on " + peak + ".", .4);
                break;
            case EVE:
                add(true, "e.open", "clock", "The evening is still open", "A little time for: " + it, 0);
                add(true, "e.easy", "wave", "Make it easy tonight", "Even a small version counts: " + it, 0);
                add(!fresh && n >= 2, "m.count", "run", done + " down, " + n + " to go", "Next: " + it, .15);
                add(!fresh && one, "m.one", "star", "Only one left", it + ", and today is yours.", .4);
                add(streak >= 3, "m.streak", "flame", streak + " days strong", "Finish today and it’s " + (streak + 1) + ".", .15);
                break;
            case LAST:
                add(true, "l.call", "night", "Last call for today", it + ", then rest easy.", 0);
                add(one, "l.one", "night", "One thing before bed", it, .15);
                add(!one, "l.left", "clock", n + " still open", "Tonight, start with: " + it, .05);
                add(true, "l.ten", "night", "A few quiet minutes", "Enough for: " + it, 0);
                add(streak >= 1 && cryos > 0 && !cryo && !ends, "l.cryo", "ice", "Keep your Cryo", "Do it now and save it for later: " + it, .1);
                add(streak >= 3 && ends && !cryo, "l.streak", "flame", streak + " days are waiting", one ? it + " keeps them going." : n + " habits keep them going.", .3);
                break;
            case SAVER:
                add(streak >= 3 && ends && !cryo, "x.ends", "flame", streak + " days end at midnight", one ? it + " keeps them." : "Still time. Start with: " + it, 0);
                add(streak >= 3 && ends && !cryo, "x.keep", "flame", "Keep the flame alive", streak + " days. " + (one ? "Just this: " + it : "Start with: " + it), 0);
                break;
            default:
        }
        return out;
    }

    /** The one to send, or null when nothing fits */
    Msg pick(Slot slot) {
        Msg best = null;
        double top = -99;
        for (Msg m : fitting(slot)) {
            Log l = log.get(m.id);
            double v = m.extra;
            if (l != null) {
                v += (l.won + 1.0) / (l.sent + 2.0) - .5;
                long ago = today - l.last;
                if (ago < 2) v -= 3; // never two days in a row while anything else fits
                if (ago < 7) v -= .9 * Math.pow(.72, Math.max(0, ago));
            }
            if (m.scene.equals(lastScene)) v -= .15;
            v += Math.floorMod((m.id + today).hashCode() * 31, 100) / 100.0 * .2; // a little luck, the same all day
            if (v > top) { top = v; best = m; }
        }
        return best;
    }

    // ── when ──

    /** The day's times (minutes) for habits without their own. usual: when you mostly do your first one, -1 = not known yet */
    static int[] times(boolean lockOn, int lockFrom, int usual) {
        int start = usual < 0 || usual > 12 * 60 ? 10 * 60 + 30 : Math.max(8 * 60, usual - 10);
        int eve = lockOn ? lockFrom - 30 : 18 * 60 + 30;          // with the lock: the countdown to it
        int mid = lockOn ? 13 * 60 : 14 * 60;
        if (eve < start + 180) start = Math.max(7 * 60, eve - 300); // an early lock: everything moves up
        mid = Math.max(start + 90, Math.min(mid, eve - 90));
        return new int[] {start, mid, eve};
    }
    /** Only on nights a streak really ends */
    static final int SAVER_AT = 22 * 60 + 15;
}
