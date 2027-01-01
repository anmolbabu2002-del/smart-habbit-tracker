package com.anmoljha.ultradian;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * What a notification says and shows. It knows how you do things (all counted on this phone, never sent): when a habit
 * is mostly done, the weekday it slips, your longest streak, round numbers, and the app you're in right now. It works the way Duolingo has written about theirs:
 *   - a message is only in the running when it's true for you right now (a streak line needs a streak)
 *   - one you saw lately steps back, so it stays fresh
 *   - the ones you act on (a habit ticked within two hours) come more often, all counted on this phone only
 *   - most show the thing it's about; Noto turns up only now and then, never twice in a row
 * The tone is Noto's: short, on your side, never blaming.
 * No Android in here. Tested in every situation: test/NotoNudgeTest.java
 */
final class NotoNudge extends NotoDay {
    enum Slot { START, MID, EVE, LAST, SAVER, AWAY, EMPTY, FIX }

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

    static final int[] ROUND = {10, 25, 50, 75, 100, 150, 200, 250, 300, 365, 400, 500, 600, 700, 730, 800, 900, 1000};
    private static final java.util.Set<String> NOTO = new java.util.HashSet<>(java.util.Arrays.asList("wave", "flex", "run", "star", "fade"));

    /** What your own days say. The rarer it is, the more it counts */
    private void yours(Slot slot, String it, boolean one) {
        boolean open = quiet == 0 && !cryo;
        for (int r : ROUND) if (votes + 1 == r) add(true, "y.round", "medal", "Number " + r, "That’s how often you’ll have done " + it + ".", .7);
        add(open && best >= 5 && streak == best, "y.record", "trophy", "Today is a record", "Finish it: " + (streak + 1) + " days, your longest ever.", .65);
        add(open && best >= 5 && streak == best - 1, "y.tie", "trophy", "One day from your best", "Finish today and you’re level at " + best + " days.", .5);
        add(open && perfect() >= 3, "y.week", "week" + perfect(), perfect() + " for " + perfect() + " this week", "Keep it perfect: " + it, .3);
        if (slot == Slot.LAST) return;
        add(!app.isEmpty(), "y.app", "phone", it.length() + app.length() <= 21 ? it + ", then " + app : "First this, then " + app, it.length() + app.length() <= 21 ? "Do it first. Enjoy it after." : it, .6);
        add(weak && slot != Slot.EVE, "y.weak", "page", DAYS[weekday] + "s are tricky", it + " slips most today. Do it early.", .55);
        add(usualNow(), "y.usual", "clock", "Your usual time", "You mostly do this around " + NotoLine.clock(Math.round(usual / 30f) * 30 % 1440) + ": " + it, .35);
        add(!step.isEmpty(), "y.step", "habit", it, step, .2);
    }
    private static final String[] DAYS = {"Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"};

    private static final java.util.Set<String> SMALL = new java.util.HashSet<>(java.util.Arrays.asList("t.just", "t.give", "t.hard", "t.lock", "t.save", "s.two", "e.easy", "w.two"));
    /** Time for "just 2 minutes", and not said yet today */
    private boolean gentle() {
        for (String id : SMALL) { Log l = log.get(id); if (l != null && l.last == today) return false; }
        return !two.isEmpty();
    }
    /** A hard day: a small way in (when: NotoDay.small). At most once a day, whatever the slot */
    private void small(Slot slot, boolean one) {
        if (!gentle()) return;
        String it = NotoLine.name(two);
        boolean night = slot == Slot.LAST;
        if (slot == Slot.SAVER) { add(streak >= 3 && ends && !cryo && one, "t.save", "flame", streak + " days need 2 minutes", it + ". A little still counts.", .5); return; }
        add(true, "t.just", night ? "night" : "clock", night ? "Just 2 minutes tonight" : "Just 2 minutes", it + ". It still counts.", .6);
        add(true, "t.give", "page", "Give it 2 minutes", it + ". A little still counts.", .55);
        add(!night, "t.hard", "sunrise", "Hard day? Go small", "2 minutes of this still counts: " + it, .55);
        add(lockOn && one && now < lockFrom, "t.lock", "lock", "2 minutes, no lock today", it + ". A little still counts.", .6);
    }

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
        if (slot == Slot.FIX) { // a phone setting is off: what it's good for, never a telling-off
            String on = "Turn on “" + offName + "”";
            boolean guard = !offName.startsWith("Pop");
            add(true, "f.paused", "switch", "Noto is paused", on + " and I’m back.", 0);
            add(true, "f.minute", "clock", "A minute for future you", on + ". I do the rest.", 0);
            add(true, "f.tap", "switch", off == 1 ? "One switch, that’s all" : off + " switches, that’s all", off == 1 ? on + "." : on + " first.", 0);
            add(guard, "f.gap", "shield", "Your focus has a gap", on + " and it’s closed.", .05);
            add(guard && lockOn, "f.guard", "lock", "I can’t hold your apps", on + " and I will.", .05);
            add(!guard, "f.quiet", "phone", "You might not hear me", on + ", so no habit slips by.", .05);
            add(streak >= 3, "f.streak", "flame", streak + " days worth guarding", on + " to keep them safe.", .15);
            add(left() > 0 && !none, "f.habit", "page", NotoLine.name(first).length() <= 14 ? NotoLine.name(first) + " is waiting" : "Your habits are waiting", on + " and we go on.", 0);
            return out;
        }
        if (slot == Slot.AWAY) {
            add(true, "away.spot", "fade", "Your spot is saved", "One small habit, whenever you’re ready.", 0);
            add(true, "away.write", "page", "Still your notebook", "Write one good thing in it today.", 0);
            add(true, "away.ink", "fade", "My ink is almost gone", "One habit brings it all back.", 0);
            add(true, "away.new", "sunrise", "Today can be day one", "Start with: " + it, 0);
            return out;
        }
        small(slot, one);
        if (flex > 0) { flexible(slot, it); return out; }
        boolean back = fresh && quiet >= 1 && slot != Slot.SAVER;
        add(back && quiet == 1, "back.gone", "sunrise", "Yesterday is gone", "Today counts just as much: " + it, .3);
        add(back, "back.ink", "fade", "My ink is fading", "One habit brings it back: " + it, .3);
        add(back && quiet >= 2, "back.small", "page", "No catching up needed", "Only today matters: " + it, .35);
        add(back && quiet >= 2, "back.here", "wave", "Your page is still here", "Start small: " + it, .35);
        boolean near = peakDays >= 1 && peakDays <= 4 && !peak.isEmpty() && !cryo;
        if (slot == Slot.START || slot == Slot.MID || slot == Slot.EVE || slot == Slot.LAST) yours(slot, it, one);
        if (again() && fresh && slot != Slot.SAVER) { // a streak ended: nothing to make up for, and a good reason to start today
            add(slot != Slot.LAST, "r.one", "sunrise", "Today is day 1", "It begins with: " + it, .45);
            add(slot != Slot.LAST && best >= 3, "r.best", "trophy", best + " days. You did that.", "You know the way back: " + it, .5);
            add(slot != Slot.LAST, "r.flame", "flame", "One day lights it again", (one ? "Just this: " : "Start with: ") + it, .45);
            add(slot == Slot.MID && best >= 7, "r.still", "medal", "Still the one who did " + best, "One good day gets it moving: " + it, .4);
            add(slot == Slot.EVE || slot == Slot.LAST, "r.night", "night", "Day 1 is still open", "There’s time tonight: " + it, .4);
        }
        switch (slot) {
            case START:
                add(streak >= 1, "s.day", "sunrise", "Day " + (streak + 1) + " starts here", "First: " + it, 0);
                add(n >= 2, "s.plan", "sunrise", n + " habits. One good day.", "Start with: " + it, 0);
                add(true, "s.first", "page", "One thing at a time", "First: " + it, 0);
                add(gentle(), "s.two", "wave", "Two minutes is enough", "Just begin: " + NotoLine.name(two), 0);
                add(votes >= 5, "s.again", "flex", "You’ve done this " + votes + " times", "Once more today: " + it, .05);
                add(!who.isEmpty(), "s.who", "flex", "Be " + who + " today", "It starts with: " + it, .05);
                add(weekday == 1, "s.week", "page", "A clean new week", "Make the first mark: " + it, .25);
                add(now < 11 * 60, "s.early", "sunrise", "Win the morning", it + ", before anything else.", 0);
                add(near && peakDays == 1, "peak.one", "mountain", "The top is today", "Finish today and you’re on " + peak + ".", .5);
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
                add(near && peakDays == 1, "peak.one", "mountain", "The top is today", "Finish today and you’re on " + peak + ".", .4);
                break;
            case EVE:
                add(true, "e.open", "clock", "The evening is still open", "A little time for: " + it, 0);
                add(gentle(), "e.easy", "wave", "Make it easy tonight", "Even a small version counts: " + NotoLine.name(two), 0);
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

    /** Nothing is due today, but a times-a-week habit could be done: an offer, without the hurry */
    private void flexible(Slot slot, String it) {
        int more = weekGoal - weekDone;
        if (slot == Slot.SAVER || slot == Slot.LAST) return;
        add(again(), "r.any", "flame", "One day lights it again", "Nothing is due. This would count: " + it, .5);
        add(again() && best >= 3, "r.best", "trophy", best + " days. You did that.", "You know the way back: " + it, .45);
        add(true, "w.ahead", "page", "Get ahead of your week", "Today is a good day for: " + it, 0);
        add(true, "w.later", "sunrise", "Today, so you can rest later", it + ", on your own time.", 0);
        add(gentle(), "w.two", "wave", "Two minutes is enough", "Just begin: " + NotoLine.name(two), 0);
        add(more >= 2, "w.more", "week3", more + " more this week", "Make today one of them: " + it, .1);
        add(more == 1, "w.last", "star", "One more and it’s done", "Your week is complete with: " + it, .4);
        add(usualNow(), "y.usual", "clock", "Your usual time", "You mostly do this around " + NotoLine.clock(Math.round(usual / 30f) * 30 % 1440) + ": " + it, .35);
        add(!step.isEmpty(), "y.step", "habit", it, step, .2);
        add(!app.isEmpty(), "y.app", "phone", "First this, then " + app, it, .5);
        add(slot == Slot.EVE, "w.eve", "clock", "The evening is still open", "No rush. A little time for: " + it, .1);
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
            if (NOTO.contains(m.scene)) v -= NOTO.contains(lastScene) ? .5 : .05;
            v += Math.floorMod((m.id + today).hashCode() * 31, 100) / 100.0 * .2; // a little luck, the same all day
            if (v > top) { top = v; best = m; }
        }
        return best;
    }

    // ── when ──

    /** The day's times (minutes) for habits without their own. usual: when you mostly do your first one, -1 = not known yet */
    static int[] times(boolean lockOn, int lockFrom, int usual) { return times(lockOn, lockFrom, usual, new int[0]); }
    /** all: when each habit is mostly done. The later ones move towards those, so they come when you would do it anyway */
    static int[] times(boolean lockOn, int lockFrom, int usual, int[] all) {
        int start = usual < 0 || usual > 12 * 60 ? 10 * 60 + 30 : Math.max(8 * 60, usual - 10);
        int eve = lockOn ? lockFrom - 30 : 18 * 60 + 30;          // with the lock: the countdown to it
        int mid = lockOn ? 13 * 60 : 14 * 60;
        if (eve < start + 180) start = Math.max(7 * 60, eve - 300); // an early lock: everything moves up
        int near = nearest(all, mid, start + 120, eve - 90);
        mid = Math.max(start + 90, Math.min(near >= 0 ? near : mid, eve - 90));
        if (!lockOn) { near = nearest(all, eve, Math.max(mid + 120, 16 * 60 + 30), 20 * 60); if (near >= 0) eve = near; }
        return new int[] {start, mid, eve};
    }
    /** The two extra ones while a phone setting is off: between 9:30 and 20:00, as far from the others as they go */
    static int[] fixTimes(int[] others) {
        int[] best = {11 * 60, 18 * 60}; int top = -1;
        for (int a = 9 * 60 + 30; a <= 16 * 60; a += 15) for (int b = a + 180; b <= 20 * 60; b += 15) {
            int gap = 999;
            for (int o : others) gap = Math.min(gap, Math.min(Math.abs(o - a), Math.abs(o - b)));
            if (gap > top) { top = gap; best = new int[] {a, b}; }
        }
        return best;
    }

    private static int nearest(int[] all, int to, int from, int until) {
        int best = -1;
        for (int u : all) { int t = u - 10; if (u >= 0 && t >= from && t <= until && (best < 0 || Math.abs(t - to) < Math.abs(best - to))) best = t; }
        return best;
    }

    /** One of the open habits to talk about: the one mostly done around now, else the one that slips today, else the first */
    static int choose(int now, int[] usual, boolean[] weak) {
        int at = -1;
        for (int i = 0; i < usual.length; i++) if (usual[i] >= 0 && Math.abs(usual[i] - now) <= 50 && (at < 0 || Math.abs(usual[i] - now) < Math.abs(usual[at] - now))) at = i;
        for (int i = 0; i < weak.length && at < 0; i++) if (weak[i]) at = i;
        return Math.max(0, at);
    }

    /** Only on nights a streak really ends */
    static final int SAVER_AT = 22 * 60 + 15;
}
