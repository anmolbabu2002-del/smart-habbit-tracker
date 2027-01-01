package com.anmoljha.ultradian;

import java.util.*;

/** Every situation a day can be in: Noto's icon is always one that exists, and always true. */
public class NotoMoodTest {
    static int bad = 0;
    static void check(boolean ok, String what, NotoMood n) {
        if (!ok && bad++ < 20) System.out.println("FAIL " + what + ": " + n.face() + "  now " + n.now + " done " + n.done + "/" + n.total + " streak " + n.streak + " quiet " + n.quiet + " lock " + n.lockOn + " ends " + n.ends);
    }
    public static void main(String[] a) {
        Map<String, Integer> seen = new TreeMap<>(); int ran = 0;
        Set<String> exist = new HashSet<>(Arrays.asList(NotoMood.ALL));
        for (int now = 0; now < 1440; now += 10) for (int total = 0; total <= 4; total++) for (int done = 0; done <= total; done++) for (int streak : new int[]{0, 2, 7, 8, 9, 30, 41})
        for (int quiet : new int[]{0, 1, 2, 3, 6, 7, 40}) for (int flags = 0; flags < 16; flags++) for (int day = 0; day < 4; day++) for (int best : new int[]{0, 28}) {
            NotoMood n = new NotoMood(); n.best = Math.max(best, streak);
            n.now = now; n.day = day; n.total = total; n.done = done; n.allDone = total > 0 && done == total; n.lockOn = (flags & 1) > 0; n.lockFrom = 960; n.lockUntil = 1260;
            n.cryo = (flags & 2) > 0; n.ends = (flags & 4) > 0; n.rest = total == 0 && (flags & 8) > 0; n.none = total == 0 && !n.rest; n.streak = streak; n.quiet = quiet;
            String f = n.face(); ran++; seen.merge(f, 1, Integer::sum);
            check(exist.contains(f), "no such picture", n);
            if (n.none) { // nobody has begun yet: every day of the first months
                n.emptyDays = (flags >> 1) * 16 + quiet * 4 + day; n.emptyMin = n.emptyDays * 1440 + now; f = n.face(); seen.merge(f, 1, Integer::sum);
                check(exist.contains(f) && !Arrays.asList("done", "locked", "ember", "ice").contains(f), "not true without a habit", n);
                check(n.emptyDays > 0 || now >= 1080 || f.equals("normal"), "calls on the first day", n);
                check(n.emptyDays == 0 || !f.equals("normal"), "stops calling", n);
                n.emptyDays = n.emptyMin = 0; f = n.face();
            }
            n.off = 1; check(n.face().equals("off"), "a setting is off", n); seen.merge("off", 1, Integer::sum); n.off = 0;
            check(f.equals("done") == n.allDone, "the tick goes with a finished day, and only the tick", n);
            check(f.equals("locked") == n.lockedNow(), "the padlock goes with the lock", n);
            check(!Arrays.asList("fade", "away", "dark").contains(f) || ((quiet > 0 || n.again()) && done == 0 && total > 0), "fades without a reason", n);
            check(!f.equals("ember") || (streak >= 3 && n.ends && now >= 1260), "the last flame", n);
            check(!f.equals("risk") || (now >= 1260 && done < total), "cries early", n);
            check(!f.equals("soon") || (n.lockOn && now >= 900 && now < 960), "before the lock", n);
            check(!f.equals("star") || total - done == 1, "one left", n);
            check(!n.again() || done > 0 || total == 0 || !f.equals("normal"), "silent after a lost streak", n);
            if (n.rest) { // nothing due, but a times-a-week habit could be done
                n.rest = false; n.flex = 2; String g = n.face();
                check(n.cryo || (n.again() || quiet >= 3 ? !g.equals("normal") : g.equals("normal")), "a free day", n); n.rest = true; n.flex = 0;
            }
            check(total > 0 || f.equals("normal"), "nothing to do: the classic", n);
            check(done > 0 || total == 0 || quiet > 0 || n.again() || n.cryo || (n.lockOn ? now >= 900 : now >= 1260) || f.equals("normal"), "an ordinary day: the classic", n);
        }
        for (String m : NotoMood.ALL) if (!seen.containsKey(m)) { bad++; System.out.println("FAIL never shown: " + m); }
        // an ordinary day changes the icon a few times, not all the time
        int most = 0;
        for (int streak : new int[]{0, 7, 8, 30}) for (int quiet = 0; quiet < 9; quiet++) for (int won = 420; won < 1440; won += 30) {
            String was = ""; int n = 0;
            for (int now = 0; now < 1440; now += 5) {
                NotoMood d = new NotoMood(); d.now = now; d.total = 3; d.done = now >= won ? 3 : now >= won - 120 ? 2 : 0; d.allDone = d.done == 3; d.lockOn = true; d.lockFrom = 960; d.lockUntil = 1260; d.streak = streak; d.quiet = quiet; d.ends = true;
                if (!d.face().equals(was)) { n++; was = d.face(); }
            }
            most = Math.max(most, n);
        }
        if (most > 5) { bad++; System.out.println("FAIL restless: " + most + " a day"); }
        System.out.println(ran + " situations, " + seen.size() + " faces, at most " + most + " in a day, " + (bad == 0 ? "all fine" : bad + " wrong"));
        if (bad > 0) System.exit(1);
    }
}
