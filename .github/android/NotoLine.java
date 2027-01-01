package com.anmoljha.ultradian;

/**
 * What Noto says on the home-screen widget: one line about how today's habits stand right now. Plain facts, said
 * kindly: it helps you start, it never blames. The words change from day to day and with every tick, not while you look.
 * No Android in here, so every situation is tested on its own: test/NotoLineTest.java
 */
final class NotoLine extends NotoDay {
    String say() {
        int left = total - done;
        String it = name(first);
        String two = name(this.two);
        if (off > 0) return pick("I’m paused. Tap to switch me back on.", off == 1 ? "One setting is off. Tap to turn it on." : off + " settings are off. Tap to turn them on.");
        if (none) return pick("Pick one small habit. I’ll be here.");
        if (flex > 0 && !allDone) { // nothing due, but one of these could be done
            int more = weekGoal - weekDone;
            if (!two.isEmpty()) return pick("Just 2 minutes. It counts: " + two, again() ? "Even 2 minutes lights it again: " + two : null);
            if (again()) return pick("Nothing is due, but one day lights it again: " + it, "Today can be day 1: " + it);
            if (usualNow()) return pick("Your usual time. " + it);
            return pick("Nothing due today. Get ahead: " + it, more == 1 ? "One more and the week is done: " + it : more > 1 ? more + " more this week. Good day for: " + it : null);
        }
        if (!allDone && (rest || total == 0)) return pick("Nothing due today. Rest well.", "A day off. You’re right on track.");
        if (allDone) {
            if (cryo) return pick("All done, even on a Cryo day.");
            if (streak >= 2) return pick("All done. " + streak + " days in a row.", "Day " + streak + ", done. See you tomorrow.", total > 1 ? "All " + total + " done. The day is yours." : "Done. The day is yours.");
            return pick("All done. The day is yours.", "Done for today. See you tomorrow.");
        }
        if (cryo) return pick("Your streak is safe. " + it + " still counts.");
        if (!two.isEmpty()) { // a hard day: a small way in (NotoDay.small)
            boolean locked = lockOn && now >= lockFrom && now < lockUntil;
            if (left == 1 && locked) return pick("2 minutes, then your apps open: " + two, "Just 2 minutes. It counts: " + two);
            if (left == 1 && streak > 1 && now >= late()) return pick("2 minutes keeps your " + streak + "-day streak: " + two, "Just 2 minutes. It still counts: " + two);
            return pick("Just 2 minutes. It still counts: " + two, "Give it 2 minutes. It counts: " + two, "Hard day? Just 2 minutes: " + two);
        }
        if (lockOn && now >= lockFrom && now < lockUntil) // the apps are locked
            return left == 1 ? pick("Just this, then your apps open: " + it, "One left, then your apps open: " + it) : pick(left + " to go, then your apps open. First: " + it);
        if (now >= (lockOn ? Math.max(lockUntil, 20 * 60) : 21 * 60)) { // late
            if (streak > 0 && cryos <= 0) return left == 1 ? pick("Keep your " + streak + "-day streak: " + it) : pick("Keep your " + streak + "-day streak tonight. First: " + it);
            return left == 1 ? pick("Still time tonight: " + it, "One left before midnight: " + it) : pick("Still time tonight. First: " + it);
        }
        if (at >= 0 && at <= now) return now - at < 60 ? pick("It’s time: " + it) : pick("Still waiting for you: " + it);
        if (lockOn && now < lockFrom && lockFrom - now <= 90)
            return left == 1 ? pick("Before apps lock at " + clock(lockFrom) + ": " + it) : pick(left + " left before apps lock at " + clock(lockFrom) + ".");
        if (at > now) return pick("Next at " + clock(at) + ": " + it);
        if (usualNow()) return pick("Your usual time for: " + it, "You mostly do this now: " + it);
        if (left == 1 && done > 0) return pick(peakDays == 1 && !peak.isEmpty() ? "One more and you’re on " + peak + ": " + it : null, "Only one left: " + it, "One more and today is done: " + it);
        if (done > 0) return pick(done + " down, " + left + " to go. Next: " + it, "Good going. Next: " + it);
        if (again()) return now < 12 * 60 ? pick("Today is day 1. First: " + it, best >= 3 ? "You did " + best + " days once. Again, from: " + it : null, "One day lights it again. First: " + it)
            : pick("Day 1 is still open. First: " + it, "One day lights it again. First: " + it, !step.isEmpty() && it.length() + step.length() <= 60 ? it + "\n" + step : null);
        if (best >= 5 && streak == best) return pick("Today makes " + (streak + 1) + ", your longest. First: " + it);
        for (int r : BIG) if (streak + 1 == r) return pick("Today makes it " + r + " days. First: " + it);
        if (weak && now < 17 * 60) return pick(DAYS[weekday] + "s are tricky. Do it early: " + it);
        String small = !step.isEmpty() && it.length() + step.length() <= 60 ? it + "\n" + step : null;
        String again = votes >= 5 ? "Done " + votes + " times. Again today: " + it : null;
        if (now < 5 * 60) return pick("A new day. First: " + it);
        if (now < 12 * 60) return streak > 0 ? pick("Day " + (streak + 1) + " starts with: " + it, again, "Good morning. First: " + it) : pick("Good morning. First: " + it, again, "A fresh start. First: " + it);
        return pick("The day is still open. First: " + it, small, again, streak > 0 ? "Day " + (streak + 1) + " is waiting. First: " + it : null);
    }

    private static final int[] BIG = {7, 14, 30, 50, 60, 100, 150, 200, 250, 300, 365, 500, 1000};
    private static final String[] DAYS = {"Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"};

    /** One of the lines that fit (null = doesn't): the same one until the day or the count changes */
    private String pick(String... lines) {
        int n = 0;
        for (String l : lines) if (l != null) n++;
        int k = Math.floorMod(day + done, n);
        for (String l : lines) if (l != null && k-- == 0) return broken(l);
        return "";
    }

    /** Breaks where you'd take a breath: the habit gets its own line, unless it all fits on one */
    private static String broken(String l) {
        if (l.indexOf('\n') >= 0 || l.length() <= 22 || l.length() > 46) return l; // (a long one needs all the room there is)
        int i = Math.max(l.indexOf(". First: "), l.indexOf(". Next: "));
        if (i > 0) return l.substring(0, i + 1) + "\n" + l.substring(i + 2);
        i = l.indexOf(": ");
        return i > 0 ? l.substring(0, i + 1) + "\n" + l.substring(i + 2) : l;
    }

    /** A long name is cut after a whole word */
    static String name(String s) {
        s = s == null ? "" : s.trim();
        if (s.length() <= 24) return s;
        int cut = s.lastIndexOf(' ', 23);
        String t = s.substring(0, cut >= 8 ? cut : Character.isHighSurrogate(s.charAt(21)) ? 21 : 22);
        return t.replaceAll("[\\s,.:;-]+$", "") + "…";
    }

    static String clock(int min) {
        int h = (min / 60) % 24, m = min % 60, h12 = h % 12 == 0 ? 12 : h % 12;
        return h12 + (m == 0 ? "" : ":" + (m < 10 ? "0" : "") + m) + (h < 12 ? "\u00A0AM" : "\u00A0PM");
    }
}
