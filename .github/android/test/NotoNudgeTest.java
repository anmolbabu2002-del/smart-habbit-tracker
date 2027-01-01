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
        // what your own days say, in every mix
        n.off = 1 + flags % 3; n.offName = new String[]{"Usage access", "Display over other apps", "Pop-up reminders"}[flags % 3];
        n.weekday = quiet % 7; n.usual = (flags & 2) > 0 ? now + 20 : -1; n.weak = (flags & 4) > 0; n.step = (flags & 1) > 0 ? "Shoes on, bag packed. Getting there is the hard part." : ""; n.best = streak + flags % 3; n.app = (flags & 4) > 0 ? "Instagram" : "";
        if ((flags & 6) == 6) n.votes = 99;
        return n;
    }
    public static void main(String[] a) {
        String[] names = {"Gym", "Read 10 pages", "Drink two full litres of water before dinner"};
        Set<String> all = new TreeSet<>(), ids = new HashSet<>(); int ran = 0, longT = 0, longX = 0;
        for (NotoNudge.Slot slot : NotoNudge.Slot.values()) for (int total = 1; total <= 4; total++) for (int done = 0; done < total; done++) for (int streak : new int[]{0, 1, 3, 365})
        for (int flags = 0; flags < 8; flags++) for (int lost = 0; lost < 2; lost++) for (int quiet = 0; quiet <= 8; quiet++) for (int wd = 0; wd < 7; wd += 1) for (String name : names) {
            int now = slot == NotoNudge.Slot.START ? 630 : slot == NotoNudge.Slot.MID || slot == NotoNudge.Slot.AWAY ? 780 : slot == NotoNudge.Slot.EVE ? 1110 : slot == NotoNudge.Slot.LAST ? 1260 : 1335;
            NotoNudge n = day(now, total, done, streak, flags, quiet, name); n.weekday = wd; n.today = 20000 + wd; if (lost == 1) n.best = Math.max(28, n.best);
            NotoNudge.Msg p = n.pick(slot); ran++;
            if (lost == 1 && streak == 0 && done == 0 && !n.cryo && slot != NotoNudge.Slot.SAVER && slot.ordinal() < 4) check(n.fitting(slot).stream().anyMatch(x -> x.id.startsWith("r.")), "a lost streak, and nothing about it", slot + "");
            if (done == 0 && slot.ordinal() < 3) { // nothing due, but a times-a-week habit could be done
                n.total = 0; n.flex = total; n.weekGoal = 3; n.weekDone = wd % 3; check(n.pick(slot) != null, "nothing to say on a free day", slot + "");
                for (NotoNudge.Msg m : n.fitting(slot)) {
                    String s = m.title + " | " + m.text; ids.add(m.id); if (name.equals("Gym")) all.add(String.format("%-7s%-10s%-9s%s", "free", m.id, m.scene, s));
                    check(m.title.length() <= 28 && m.text.length() <= 62 && !s.contains("null") && !s.contains(" 0 ") && !s.contains("1 more this") && !s.contains("lock") && !s.contains("midnight"), "a free day", s);
                }
                n.total = total; n.flex = n.weekGoal = n.weekDone = 0;
            }
            boolean saver = streak >= 3 && n.ends && !n.cryo;
            check(slot == NotoNudge.Slot.EMPTY || n.fitting(slot).stream().noneMatch(x -> (x.title + x.text).matches("(?i).*(2|two) minutes.*|.*small version.*")), "two minutes on an ordinary day", slot + "");
            if (slot.ordinal() < 5) { // a hard day: "just 2 minutes", once
                n.two = name; int had = 0;
                for (NotoNudge.Msg m : n.fitting(slot)) if (m.id.startsWith("t.")) {
                    had++; String s = m.title + " | " + m.text; ids.add(m.id); if (name.equals("Gym")) all.add(String.format("%-7s%-10s%-9s%s", slot, m.id, m.scene, s));
                    check(m.title.length() <= 28 && m.text.length() <= 62 && s.contains("2 minutes") && s.contains(NotoLine.name(name)) && s.contains("counts"), "two minutes", s);
                    check(!s.contains("lock") || n.lockOn && now < 960 && total - done == 1, "a lock that isn't near", s);
                }
                check(slot == NotoNudge.Slot.SAVER ? had == (saver && total - done == 1 ? 1 : 0) : had >= 2, "no two minutes", slot + " " + had);
                NotoNudge.Log l = new NotoNudge.Log(); l.last = (int) n.today; n.log.put("t.give", l);
                check(n.fitting(slot).stream().noneMatch(x -> (x.title + x.text).matches("(?i).*(2|two) minutes.*|.*small version.*")), "twice a day", slot + ""); n.log.clear(); n.two = "";
            }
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
                if (slot == NotoNudge.Slot.FIX) check(m.text.contains(n.offName) && !s.matches(".*(?i)(must|blocked|can’t enter|warning|wrong).*"), "says what to turn on, kindly", s);
                check(!s.contains("lock") || n.lockOn, "a lock that's off", s);
                check(!s.contains("record") || streak >= n.best && streak >= 5, "a record that isn't", s);
                check(!s.contains("this week") || n.perfect() >= 3 && streak >= n.perfect(), "a perfect week that isn't", s);
                check(!s.contains("slips most") || n.weak, "a weak day that isn't", s);
                check(!s.contains("Instagram") || !n.app.isEmpty(), "an app that isn't open", s);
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
            if (m.id.equals("s.plan")) { l.won++; if (d < 30) early++; else liked++; }
        }
        check(repeats == 0, "the same two days in a row", repeats + " times");
        check(variety.size() >= 6, "variety", String.valueOf(variety));
        check(liked >= early && liked >= 4, "learns what works", early + " then " + liked);
        // two months of ordinary days: Noto isn't on every card, never twice in a row, and the words keep changing
        n = day(780, 3, 0, 20, 0, 0, "Gym"); n.votes = 40; n.peakDays = 0; n.best = 60; n.step = "Just get to the gym."; n.who = "an athlete"; n.usual = 430;
        List<String> withNoto = Arrays.asList("wave", "flex", "run", "star", "fade"); int noto = 0, sent = 0, twice = 0; Map<String, Integer> how = new TreeMap<>();
        for (int d = 0; d < 60; d++) for (NotoNudge.Slot slot : new NotoNudge.Slot[]{NotoNudge.Slot.START, NotoNudge.Slot.MID, NotoNudge.Slot.EVE, NotoNudge.Slot.LAST}) {
            n.today = 20000 + d; n.weekday = d % 7; n.streak = 20; n.now = slot == NotoNudge.Slot.START ? 430 : slot == NotoNudge.Slot.MID ? 840 : slot == NotoNudge.Slot.EVE ? 1110 : 1260;
            NotoNudge.Msg m = n.pick(slot); sent++; how.merge(m.id, 1, Integer::sum);
            boolean has = withNoto.contains(m.scene); if (has) noto++; if (has && withNoto.contains(n.lastScene)) twice++;
            NotoNudge.Log l = n.log.computeIfAbsent(m.id, k -> new NotoNudge.Log()); l.last = (int) n.today; l.sent++; n.lastScene = m.scene;
        }
        check(noto * 100 / sent <= 35 && noto > 0, "Noto on too many", noto + " of " + sent);
        check(twice * 100 / sent <= 3, "Noto twice in a row", twice + " of " + sent);
        check(how.size() >= 14, "variety in a day", how.toString());
        System.out.println("60 days: " + sent + " sent, " + how.size() + " kinds, Noto on " + noto + ", twice in a row " + twice);
        check(NotoNudge.choose(430, new int[]{-1, 1200, 440}, new boolean[]{true, false, false}) == 2 && NotoNudge.choose(430, new int[]{-1, 1200}, new boolean[]{false, true}) == 1 && NotoNudge.choose(430, new int[]{-1}, new boolean[]{false}) == 0, "which habit", "");
        // a setting that stays off: two a day, other words than yesterday, and away from the other reminders
        n = day(660, 3, 1, 9, 1, 0, "Gym"); String[] last = {"", ""}; int again = 0; Set<String> kinds = new TreeSet<>();
        for (int d = 0; d < 30; d++) { n.today = 20000 + d; for (int i = 0; i < 2; i++) { NotoNudge.Msg m = n.pick(NotoNudge.Slot.FIX); kinds.add(m.id); if (m.id.equals(last[0])) again++; last[0] = last[1]; last[1] = m.id; NotoNudge.Log l = n.log.computeIfAbsent(m.id, k -> new NotoNudge.Log()); l.last = (int) n.today; l.sent++; } }
        check(again <= 3 && kinds.size() >= 6, "the same again", again + " " + kinds);
        for (int lock = 0; lock < 2; lock++) for (int usual = -1; usual < 1440; usual += 7) {
            int[] t = NotoNudge.times(lock == 1, 960, usual, new int[]{usual}), f = NotoNudge.fixTimes(new int[]{t[0], t[1], t[2], 1260, NotoNudge.SAVER_AT});
            int gap = 999; for (int x : f) for (int o : new int[]{t[0], t[1], t[2], 1260}) gap = Math.min(gap, Math.abs(x - o));
            check(f.length == 2 && f[1] - f[0] >= 180 && f[0] >= 570 && f[1] <= 1200 && gap >= 60, "the extra two", Arrays.toString(f) + " with " + Arrays.toString(t));
        }
        // the times: always in order, with room between them, at least three before the evening
        for (int lock = 0; lock < 2; lock++) for (int from = 9 * 60; from <= 20 * 60; from += 30) for (int usual = -1; usual < 1440; usual += 17) {
            for (int other = usual < 0 ? -1 : 300; other < 1400; other += 53) {
            int[] t = NotoNudge.times(lock == 1, from, usual, new int[]{usual, other, -1});
            check(t.length == 3 && t[0] >= 300 && (t[1] - t[0] >= 60 && t[2] - t[1] >= 60 || from < 11 * 60 && lock == 1), "times", Arrays.toString(t) + " lock " + lock + " from " + from + " usual " + usual + " and " + other);
        }}
        if (a.length > 0) for (String s : all) System.out.println(s);
        System.out.println(ran + " situations, " + ids.size() + " messages, longest title " + longT + ", text " + longX + ", " + (bad == 0 ? "all fine" : bad + " wrong"));
        if (bad > 0) System.exit(1);
    }
}
