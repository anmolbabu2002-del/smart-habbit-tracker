package com.anmoljha.ultradian;

import java.util.*;

/** Every notification in every situation: there's always one that fits, it's true, short, and not the same as yesterday's. */
public class NotoNudgeTest {
    static int bad = 0;
    static void check(boolean ok, String what, String more) { if (!ok && bad++ < 20) System.out.println("FAIL " + what + ": " + more); }
    static NotoNudge day(int now, int total, int done, int streak, int flags, int quiet, String name) {
        NotoNudge n = new NotoNudge();
        n.now = now; n.total = total; n.done = done; n.streak = streak; n.lockOn = (flags & 1) > 0; n.lockFrom = 960; n.lockUntil = 1260; n.ends = (flags & 2) > 0; n.cryos = (flags & 2) > 0 ? 0 : 1;
        n.cryo = (flags & 4) > 0; n.quiet = quiet; n.first = name; n.votes = streak * 2; n.who = (flags & 1) > 0 ? "a reader" : ""; n.peak = "Mount Kosciuszko"; n.peakDays = quiet % 5;
        return n;
    }
    public static void main(String[] a) {
        String[] names = {"Gym", "Read 10 pages", "Drink two full litres of water before dinner"};
        Set<String> all = new TreeSet<>(), ids = new HashSet<>(); int ran = 0, longT = 0, longX = 0;
        for (NotoNudge.Slot slot : NotoNudge.Slot.values()) for (int total = 1; total <= 4; total++) for (int done = 0; done < total; done++) for (int streak : new int[]{0, 1, 3, 365})
        for (int flags = 0; flags < 8; flags++) for (int quiet = 0; quiet <= 8; quiet++) for (int wd = 0; wd < 7; wd += 1) for (String name : names) {
            int now = slot == NotoNudge.Slot.START ? 630 : slot == NotoNudge.Slot.MID || slot == NotoNudge.Slot.AWAY ? 780 : slot == NotoNudge.Slot.EVE ? 1110 : slot == NotoNudge.Slot.LAST ? 1260 : 1335;
            NotoNudge n = day(now, total, done, streak, flags, quiet, name); n.weekday = wd; n.today = 20000 + wd;
            NotoNudge.Msg p = n.pick(slot); ran++;
            boolean saver = streak >= 3 && n.ends && !n.cryo;
            check(slot == NotoNudge.Slot.SAVER ? (p != null) == saver : p != null, "nothing to say", slot + " " + total + "/" + done + " streak " + streak);
            for (NotoNudge.Msg m : n.fitting(slot)) {
                String s = m.title + " | " + m.text; ids.add(m.id);
                longT = Math.max(longT, m.title.length()); longX = Math.max(longX, m.text.length());
                check(m.title.length() <= 28 && m.text.length() <= 62, "too long", s);
                check(!s.contains("null") && !s.contains("  ") && !m.text.isEmpty() && !m.text.endsWith(": ") && !s.contains("Day 0") && !s.contains(" 0 "), "a hole", s);
                check(!s.matches(".*\\b1 (days|habits)\\b.*"), "one days", s);
                check(!s.contains("midnight") || saver, "says it ends when it doesn't", s);
                check(!s.contains("Only one left") || total - done == 1, "one left", s);
                check(!s.contains(" ink ") || quiet > 0 || slot == NotoNudge.Slot.AWAY, "fades without a reason", s);
                check(!s.contains("lock") || n.lockOn, "a lock that's off", s);
                check(!s.contains("Yesterday") || quiet == 1, "yesterday", s);
                if (name.equals("Gym")) all.add(String.format("%-7s%-10s%-9s%s", slot, m.id, m.scene, s));
            }
        }
        // two months of days for someone who always answers one kind: it comes more often, and nothing repeats day after day
        NotoNudge n = day(630, 3, 0, 5, 1, 0, "Gym"); n.votes = 40; n.peakDays = 0;
        String was = ""; int repeats = 0, liked = 0, early = 0; Set<String> variety = new HashSet<>();
        for (int d = 0; d < 60; d++) {
            n.today = 20000 + d; n.weekday = d % 7;
            NotoNudge.Msg m = n.pick(NotoNudge.Slot.START); variety.add(m.id);
            if (m.id.equals(was)) repeats++; was = m.id;
            NotoNudge.Log l = n.log.computeIfAbsent(m.id, k -> new NotoNudge.Log()); l.last = (int) n.today; l.sent++;
            if (m.id.equals("s.two")) { l.won++; if (d < 30) early++; else liked++; }
        }
        check(repeats == 0, "the same two days in a row", repeats + " times");
        check(variety.size() >= 6, "variety", String.valueOf(variety));
        check(liked >= early && liked >= 4, "learns what works", early + " then " + liked);
        // the times: always in order, with room between them, at least three before the evening
        for (int lock = 0; lock < 2; lock++) for (int from = 9 * 60; from <= 20 * 60; from += 30) for (int usual = -1; usual < 1440; usual += 17) {
            int[] t = NotoNudge.times(lock == 1, from, usual);
            check(t.length == 3 && t[0] >= 300 && (t[1] - t[0] >= 60 && t[2] - t[1] >= 60 || from < 11 * 60 && lock == 1), "times", Arrays.toString(t) + " lock " + lock + " from " + from + " usual " + usual);
        }
        if (a.length > 0) for (String s : all) System.out.println(s);
        System.out.println(ran + " situations, " + ids.size() + " messages, longest title " + longT + ", text " + longX + ", " + (bad == 0 ? "all fine" : bad + " wrong"));
        if (bad > 0) System.exit(1);
    }
}
