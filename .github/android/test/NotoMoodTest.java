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
        for (int quiet : new int[]{0, 1, 2, 3, 6, 7, 40}) for (int flags = 0; flags < 16; flags++) for (int day = 0; day < 4; day++) {
            NotoMood n = new NotoMood();
            n.now = now; n.day = day; n.total = total; n.done = done; n.allDone = total > 0 && done == total; n.lockOn = (flags & 1) > 0; n.lockFrom = 960; n.lockUntil = 1260;
            n.cryo = (flags & 2) > 0; n.ends = (flags & 4) > 0; n.rest = total == 0 && (flags & 8) > 0; n.none = total == 0 && !n.rest; n.streak = streak; n.quiet = quiet;
            String f = n.face(); ran++; seen.merge(f, 1, Integer::sum);
            check(exist.contains(f), "no such picture", n);
            check(!Arrays.asList("done", "fire", "crown").contains(f) || n.allDone, "a won face on an open day", n);
            check(!n.allDone || Arrays.asList("done", "fire", "crown", "night").contains(f), "a worried face on a won day", n);
            check(f.equals("locked") == n.lockedNow(), "the padlock goes with the lock", n);
            check(!Arrays.asList("fade", "ghost", "dark").contains(f) || (quiet > 0 && done == 0 && total > 0), "fades without a reason", n);
            check(!f.equals("ember") || (streak >= 3 && n.ends && now >= 1260), "the last flame", n);
            check(!f.equals("risk") || (now >= 1260 && done < total), "cries early", n);
            check(!f.equals("soon") || (n.lockOn && now >= 900 && now < 960), "before the lock", n);
            check(!f.equals("morning") || now < 600, "morning", n);
            check(!f.equals("night") || now >= 1290, "night", n);
            check(!f.equals("star") || total - done == 1, "one left", n);
            check(!n.rest || Arrays.asList("morning", "night", "peek", "normal", "closeup", "wink").contains(f), "a day off is a calm day", n);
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
        if (most > 7) { bad++; System.out.println("FAIL restless: " + most + " a day"); }
        System.out.println(ran + " situations, " + seen.size() + " faces, at most " + most + " in a day, " + (bad == 0 ? "all fine" : bad + " wrong"));
        if (bad > 0) System.exit(1);
    }
}
