package com.anmoljha.ultradian;

/** When Noto says "just 2 minutes" (NotoDay.small): on hard days only, never as the everyday offer. */
public class NotoSmallTest {
    static int bad = 0, ran = 0;
    static void check(boolean ok, String what) { ran++; if (!ok) { bad++; System.out.println("FAIL " + what); } }
    static NotoDay day(int hour) {
        NotoDay d = new NotoDay();
        d.total = 2; d.first = "Read 10 pages"; d.tiny = true; d.now = hour * 60; d.streak = 5; d.best = 9; d.lockOn = true; d.lockFrom = 960; d.lockUntil = 1260; d.cryos = 2; d.weekday = 3;
        return d;
    }
    interface Set { void on(NotoDay d); }
    static boolean at(int hour, Set s) { NotoDay d = day(hour); s.on(d); return d.small(); }
    public static void main(String[] a) {
        for (int h = 0; h < 24; h++) {
            final int hour = h;
            check(at(h, d -> {}) == (h >= 21), "an ordinary day, nothing known: from 9 PM only, " + h);
            check(at(h, d -> d.slip = true), "the day after a miss: all day, " + h);
            check(at(h, d -> { d.slip = true; d.tinyDays = 6; }), "and however often, " + h);
            check(at(h, d -> { d.streak = 0; }), "a lost streak, " + h);
            check(at(h, d -> { d.streak = 0; d.best = 0; }) == (h >= 21), "someone brand new: like an ordinary day, " + h);
            check(at(h, d -> d.quiet = 1), "nothing done yesterday, " + h);
            check(at(h, d -> d.weak = true) == (h >= 16), "its tricky weekday: from 4 PM, " + h);
            check(at(h, d -> d.usual = 7 * 60) == (h >= 16), "a morning habit left open: from 4 PM, " + h);
            check(at(h, d -> d.usual = 15 * 60) == (h >= 18), "a 3 PM habit: three hours later, " + h);
            check(at(h, d -> d.usual = 22 * 60) == (h >= 23), "someone who reads at 10 PM isn't late at 9, " + h);
            check(at(h, d -> { d.usual = 22 * 60; d.weak = true; }) == (h >= 23), "nor on a tricky day, " + h);
            check(!at(h, d -> { d.weak = true; d.tinyDays = 2; }), "two evenings a week at most, " + h);
            check(at(h, d -> { d.slip = true; d.at = 18 * 60; }) == (h >= 18), "not before its own time, " + h);
            for (Set s : new Set[] {d -> d.tiny = false, d -> d.allDone = true, d -> d.cryo = true, d -> d.off = 1, d -> d.none = true, d -> d.rest = true, d -> d.first = ""})
                check(!at(hour, d -> { d.slip = true; d.weak = true; d.streak = 0; s.on(d); }), "never then, " + h);
            check(!at(h, d -> { d.total = 0; d.flex = 1; d.weak = true; }), "nothing due: no hurry, " + h);
            check(at(h, d -> { d.total = 0; d.flex = 1; d.slip = true; }), "nothing due, but one slipped, " + h);
        }
        // 20 weeks of someone always late, without a miss: two evenings a week
        for (int w = 0; w < 20; w++) { int said = 0; for (int d = 0; d < 7; d++) { final int s = said; if (at(21, x -> x.tinyDays = s)) said++; } check(said == 2, "a late week: " + said); }
        System.out.println(ran + " checks, " + (bad == 0 ? "all fine" : bad + " wrong"));
        if (bad > 0) System.exit(1);
    }
}
