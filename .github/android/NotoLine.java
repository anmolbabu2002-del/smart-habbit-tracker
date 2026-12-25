package com.anmoljha.ultradian;

/**
 * What Noto says on the home-screen widget: one line about how today's habits stand right now. Plain facts, said
 * kindly: it helps you start, it never blames. The words change from day to day and with every tick, not while you look.
 * No Android in here, so every situation is tested on its own: test/NotoLineTest.java
 */
final class NotoLine {
    int now;                   // minutes since midnight
    int day;                   // which day of the year: other words tomorrow
    int total, done;           // habits due today
    boolean none;              // no habits at all
    boolean rest;              // nothing due today
    boolean cryo;              // a Cryo was used today
    boolean allDone;
    boolean lockOn;
    int lockFrom, lockUntil;
    int streak, cryos;         // Cryos left this week
    String first = "";         // the habit to start with
    int votes;                 // how often that one was done
    int at = -1;               // its own time today, -1 = none

    String say() {
        int left = total - done;
        String it = name(first);
        if (none) return pick("Pick one small habit. I’ll be here.");
        if (rest || total == 0) return pick("Nothing due today. Rest well.", "A day off. You’re right on track.");
        if (allDone) {
            if (cryo) return pick("All done, even on a Cryo day.");
            if (streak >= 2) return pick("All done. " + streak + " days in a row.", "Day " + streak + ", done. See you tomorrow.", total > 1 ? "All " + total + " done. The day is yours." : "Done. The day is yours.");
            return pick("All done. The day is yours.", "Done for today. See you tomorrow.");
        }
        if (cryo) return pick("Your streak is safe. " + it + " still counts.");
        if (lockOn && now >= lockFrom && now < lockUntil) // the apps are locked
            return left == 1 ? pick("Just this, then your apps open: " + it, "One left, then your apps open: " + it) : pick(left + " to go, then your apps open. First: " + it);
        if (now >= (lockOn ? Math.max(lockUntil, 20 * 60) : 21 * 60)) { // late
            if (streak > 0 && cryos <= 0) return left == 1 ? pick("This keeps your " + streak + "-day streak: " + it) : pick("Keep your " + streak + "-day streak tonight. First: " + it);
            return left == 1 ? pick("Still time tonight: " + it, "One left before midnight: " + it) : pick("Still time tonight. First: " + it);
        }
        if (at >= 0 && at <= now) return now - at < 60 ? pick("It’s time: " + it) : pick("Still waiting for you: " + it);
        if (lockOn && now < lockFrom && lockFrom - now <= 90)
            return left == 1 ? pick("Before apps lock at " + clock(lockFrom) + ": " + it) : pick(left + " left before apps lock at " + clock(lockFrom) + ".");
        if (at > now) return pick("Next at " + clock(at) + ": " + it);
        if (left == 1 && done > 0) return pick("Only one left: " + it, "One more and today is done: " + it);
        if (done > 0) return pick(done + " down, " + left + " to go. Next: " + it, "Good going. Next: " + it);
        String again = votes >= 5 ? "Done " + votes + " times. Again today: " + it : null;
        if (now < 5 * 60) return pick("A new day. First: " + it);
        if (now < 12 * 60) return streak > 0 ? pick("Day " + (streak + 1) + " starts with: " + it, again, "Good morning. First: " + it) : pick("Good morning. First: " + it, again, "A fresh start. First: " + it);
        return pick("The day is still open. First: " + it, again, streak > 0 ? "Day " + (streak + 1) + " is waiting. First: " + it : null);
    }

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
        if (l.length() <= 22 || l.length() > 46) return l; // (a long one needs all the room there is)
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
