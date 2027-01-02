package com.anmoljha.ultradian;

import java.util.*;

/** Every notification in every situation: there's always one that fits, it's true, short, and not the same as yesterday's. */
public class NotoNudgeTest {
    static int bad = 0;
    static final Map<String, java.util.regex.Pattern> RX = new HashMap<>();
    static boolean is(String s, String rx) { return RX.computeIfAbsent(rx, java.util.regex.Pattern::compile).matcher(s).matches(); }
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
    static boolean truth(NotoNudge n, String id) {
        switch (id) {
            case "r.ended": return n.ended > 1 && n.streak == 0; case "c.saved": return n.saved && n.streak > 1; case "b.back": return n.gap >= 7; case "n.first": return n.never; case "n.early": return n.age >= 1 && n.age <= 3 && !n.never;
            case "y.full": return n.weekday == 1 && n.clean >= 7; case "peak.new": return n.newPeak; case "n.year": return n.date == 1 && n.month == 1; case "n.month": return n.date == 1 && n.month > 1; case "h.day": return n.turn; case "o.looked": return n.looked && n.done == 0;
            default: return n.tight && n.weekGoal > n.weekDone;
        }
    }
    static final Set<String> looked = new HashSet<>();
    static final Map<String, Integer> used = new TreeMap<>();
    public static void main(String[] a) {
        String[] names = {"Gym", "Read 10 pages", "Drink two full litres of water before dinner", "Quit smoking"};
        Random pickOne = new Random(7); Set<String> all = new TreeSet<>(), keys = new HashSet<>(), pics = new TreeSet<>(); int ran = 0;
        for (NotoNudge.Slot slot : NotoNudge.Slot.values()) for (int total = 1; total <= 4; total++) for (int done = 0; done < total; done++) for (int streak : new int[]{0, 1, 3, 13, 365})
        for (int flags = 0; flags < 8; flags++) for (int lost = 0; lost < 2; lost++) for (int quiet = 0; quiet <= 8; quiet++) for (int wd = 0; wd < 7; wd += 2) for (String name : names) {
            if (pickOne.nextInt(40) != 0) continue; // a fair sample of the million mixes, the same one every time
            int now = slot == NotoNudge.Slot.START ? 630 : slot == NotoNudge.Slot.MID || slot == NotoNudge.Slot.AWAY || slot.ordinal() > 9 ? 780 : slot == NotoNudge.Slot.SOON ? 930 : slot == NotoNudge.Slot.LOCKED ? 1000 : slot == NotoNudge.Slot.EVE ? 1110 : slot == NotoNudge.Slot.LAST ? 1260 : 1335;
            NotoNudge n = day(now, total, done, streak, flags, quiet, name); n.weekday = (wd + quiet) % 7; n.today = 20000 + wd; if (lost == 1) n.best = Math.max(28, n.best);
            // last night, and how it started
            n.date = 1 + pickOne.nextInt(3); n.month = 1 + pickOne.nextInt(3); n.age = quiet == 0 ? pickOne.nextInt(6) : 40; n.ended = streak == 0 && lost == 1 && quiet == 1 ? 28 : 0; n.saved = streak > 1 && quiet == 1 && lost == 1; n.looked = pickOne.nextBoolean();
            n.gap = quiet == 0 && lost == 1 ? 9 : 0; n.never = streak == 0 && lost == 0 && done == 0 && quiet < 3; n.turn = (flags & 1) > 0; n.clean = streak >= 7 ? streak : 0; n.newPeak = quiet == 4;
            n.tight = quiet == 3 && done == 0; n.weekGoal = n.tight ? 3 : 0; n.weekDone = n.tight ? 1 + wd % 2 : 0;
            n.paceNow = wd; n.paceWas = total + done - 1; n.last7 = quiet < 8 ? quiet % 8 : -1;
            String it = NotoNudge.discreet(name); boolean saver = streak >= 3 && n.ends && !n.cryo, own = slot != NotoNudge.Slot.FIX && slot != NotoNudge.Slot.EMPTY;
            NotoNudge.Msg p = n.pick(slot); ran++;
            if (slot == NotoNudge.Slot.LAST && saver) check(p.id.equals("l.streak"), "a streak ends tonight, and it talks about something else", p.id);
            if (p != null && n.fixed(slot)) check(!p.design.startsWith("plain"), "an important one looks plain", p.id);
            check(slot == NotoNudge.Slot.SAVER ? (p != null) == saver : p != null, "nothing to say", slot + " " + total + "/" + done + " streak " + streak);
            if (lost == 1 && streak == 0 && done == 0 && !n.cryo && slot.ordinal() < 3) check(n.fitting(slot).stream().anyMatch(x -> x.id.startsWith("r.")), "a lost streak, and nothing about it", slot + "");
            if (done == 0 && slot.ordinal() < 3) { // nothing due, but a times-a-week habit could be done
                n.total = 0; n.flex = total; n.weekGoal = 3; n.weekDone = wd % 3; check(n.pick(slot) != null, "nothing to say on a free day", slot + "");
                for (NotoNudge.Msg x : n.fitting(slot)) { keys.add(x.key); if (name.equals("Gym")) all.add(String.format("%-9s%-10s%s%s", "free", x.id, x.all(), x.habit ? " / " + x.text : ""));
                    check(x.title.length() <= NotoNudge.LONGEST && !is(x.all() + " " + x.text, ".*(lock|midnight|last chance|\\{| 0 |\\b1 more this|null).*"), "a free day", x.title); }
                n.total = total; n.flex = 0; n.weekGoal = n.tight ? 3 : 0; n.weekDone = n.tight ? 1 + wd % 2 : 0;
            }
            boolean[] two = {false, true};
            for (boolean small : two) {
                n.two = small ? name : "";
                for (NotoNudge.Msg x : n.fitting(slot)) {
                    String s = x.habit ? x.text : x.all(); keys.add(x.key); if (name.equals("Gym")) all.add(String.format("%-9s%-10s%s%s", slot, x.id, x.all(), x.text.isEmpty() ? "" : " / " + x.text));
                    check(x.title.length() <= NotoNudge.LONGEST && x.big.length() <= 10 && x.text.length() <= 62, "too long", s);
                    check(x.habit ? x.title.equals(it) && !x.text.isEmpty() : own ? x.text.isEmpty() : !x.text.isEmpty(), "what's on it", x.title + " | " + x.text);
                    check(!x.habit || !it.equals("Your habit") || slot == NotoNudge.Slot.OWN || slot == NotoNudge.Slot.MISSED, "a private habit suggested", x.id);
                    for (String sc : n.scenes(x.scene)) { pics.add(sc); check(NotoScenes.of(sc) != null, "no such picture", sc + " for " + s); }
                    int stays = n.stays(slot, x); boolean ending = streak >= 3 && n.ends && !n.cryo; check(n.fixed(slot) == (slot == NotoNudge.Slot.SOON || slot == NotoNudge.Slot.SAVER || slot == NotoNudge.Slot.LAST && ending || (slot == NotoNudge.Slot.EVE || slot == NotoNudge.Slot.LAST) && done > 0 && total - done == 1), "fixed only when it matters", slot + " " + x.id); check(stays >= 0 && stays <= 105 && (stays > 0 || !n.fixed(slot)), "how long it stays", x.id + " " + stays);
                    if (looked.add(slot + x.key + it + (streak >= 2 && streak < 30) + (total >= 2 && done >= 1))) for (String sc : n.scenes(x.scene)) { int fit = 0; for (NotoDesigns.D d : NotoDesigns.ALL) if (n.suits(d, slot, x, sc)) { fit++; used.merge(d.name, 1, Integer::sum); } check(fit >= (slot == NotoNudge.Slot.SOON ? 3 : 2), "hardly a design for it", slot + " " + x.id + " " + sc + " " + fit + ": " + s); }
                    check(!is(x.id, "r.ended|c.saved|b.back|n.first|n.early|y.full|peak.new|n.year|n.month|h.tight1?|h.day|o.looked") || truth(n, x.id), "a story that isn't true", x.id);
                    check(!is(s, ".*(\\{|\\}|null|  |!|\\bday 0\\b|\\b0 (days|to go|down)).*") && !is(s, ".*\\b1 (days|habits|left\\.|to go).*") && !is(s, "^ .*"), "a hole", s);
                    check(!(s + x.text).toLowerCase().contains("smok"), "a private habit", s + x.text);
                    // someone who reads only this, without knowing anything, knows what it's about
                    check(!is(s, ".*\\d+ days?\\b.*") || is(s, ".*(in a row|streak|Cryo|[Ll]ast week|this week|of the last|perfect days|top|out of 7|days left).*"), "days of what", s);
                    check(small || !is(s, "(?i).*2 minute.*"), "two minutes on an ordinary day", s);
                    check(!s.contains("midnight") || saver, "says it ends when it doesn't", s);
                    check(!is(s, "(Last habit|One left|One habit left|So close|The last piece|Finish the last|One more habit and|One habit from a full).*") || total - done == 1 || x.id.startsWith("lk.") && total - done == 1, "one left", s);
                    check(!is(s, ".*([Nn]o lock|the lock|apps (lock|open)).*") || n.lockOn || slot == NotoNudge.Slot.LOCKED || slot == NotoNudge.Slot.SOON, "a lock that's off", s);
                    check(!s.contains("record") && !s.contains("longest") || streak >= n.best - 1 && streak >= 4, "a record that isn't", s);
                    check(!x.id.equals("y.week") || n.perfect() >= 3 && streak >= n.perfect(), "a perfect week that isn't", s);
                    check(!x.id.equals("y.weak") || n.weak, "a weak day that isn't", s);
                    check(!s.contains("Instagram") || !n.app.isEmpty(), "an app that isn't open", s);
                    check(!s.contains("Yesterday") || quiet == 1 || n.slip, "yesterday", s);
                    check(!is(s, "(You’re ahead of last|\\d+ habits this week|A better week|You’re doing more than|You’re beating last).*") || n.paceNow > n.paceWas, "a better week that isn't", s);
                    check(!s.contains("morning") || now < 690, "the morning", s);
                    check(!s.contains("onight") || now >= 1080 || x.id.equals("y.big") || s.contains("you of tonight") || slot == NotoNudge.Slot.SAVER, "tonight, by day", s);
                }
                if (small && slot.ordinal() < 3) { NotoNudge.Log l = new NotoNudge.Log(); l.last = (int) n.today; n.log.put("two", l); check(n.fitting(slot).stream().noneMatch(x -> x.id.equals("two")), "twice a day", slot + ""); n.log.clear(); }
            }
        }
        // three months of ordinary days: the words keep changing, and hardly a line comes back within three weeks
        NotoNudge n = day(780, 3, 0, 20, 0, 0, "Gym"); n.votes = 40; n.peakDays = 0; n.best = 60; n.who = "an athlete"; n.usual = 430;
        Map<String, Integer> last = new HashMap<>(), how = new TreeMap<>(); Map<String, Integer> scenes = new TreeMap<>(); Map<String, Integer> pic = new HashMap<>(); int soon = 0, sent = 0, about = 0, aboutDay = -1, twice = 0, minutes = 0, picSoon = 0; String before = ""; int same = 0, looksSame = 0, famSame = 0, lookSoon = 0, plain = 0; String wasLook = "", wasFam = ""; Map<String, Integer> look = new HashMap<>(), looks = new TreeMap<>();
        for (int d = 0; d < 90; d++) for (NotoNudge.Slot slot : new NotoNudge.Slot[]{NotoNudge.Slot.START, NotoNudge.Slot.MID, NotoNudge.Slot.EVE, NotoNudge.Slot.LAST}) {
            n.today = 20000 + d; n.weekday = d % 7; n.streak = 20 + d % 9; n.now = slot == NotoNudge.Slot.START ? 430 : slot == NotoNudge.Slot.MID ? 840 : slot == NotoNudge.Slot.EVE ? 1110 : 1260;
            NotoNudge.Msg m = n.pick(slot); sent++; how.merge(m.id, 1, Integer::sum); scenes.merge(m.scene, 1, Integer::sum); if (m.id.equals(before)) same++; before = m.id;
            Integer l = last.put(m.all() + m.text, d); if (m.habit) { about++; if (aboutDay == d) twice++; aboutDay = d; } minutes += n.stays(slot, m); Integer pd = pic.put(m.scene, d); if (pd != null && d - pd < 4) { picSoon++; } if (l != null && d - l < 21) soon++;
            if (m.design.equals(wasLook)) looksSame++; NotoDesigns.D dd = NotoDesigns.of(m.design); String fam = dd == null ? "plain" : dd.family; if (fam.equals(wasFam)) famSame++; wasFam = fam; wasLook = m.design; Integer ld = look.put(m.design, d); if (dd != null && ld != null && d - ld < 7) lookSoon++; if (dd == null) plain++; looks.merge(m.design, 1, Integer::sum);
            n.sent(m); if (d < 7) System.out.println("   day " + d + "  " + slot + "  " + m.all() + (m.habit ? " / " + m.text : "") + "   [" + m.design + " " + m.scene + (n.stays(slot, m) > 0 ? ", " + n.stays(slot, m) + " min" : "") + "]");
        }
        System.out.println("90 days: " + sent + " sent, " + last.size() + " different lines, " + how.size() + " groups, back within 3 weeks: " + soon + ", " + scenes.size() + " pictures (one back within 4 days: " + picSoon + "), about a habit: " + about + ", minutes a day in the list: " + minutes / 90);
        System.out.println("   designs: " + looks.size() + " of " + NotoDesigns.ALL.length + ", plain " + plain + " of " + sent + ", the same twice in a row " + looksSame + ", the same kind twice in a row " + famSame + ", back within a week " + lookSoon + "  " + looks);
        check(looksSame == 0 && famSame * 100 / sent <= 10 && looks.size() >= 35 && lookSoon * 100 / sent <= 15 && plain * 100 / sent >= 10 && plain * 100 / sent <= 30, "designs", "");
        check(twice == 0 && about <= 75 && about >= 20, "about a habit: now and then, once a day at most", about + " " + twice); check(scenes.size() >= 50, "pictures", "" + scenes.size()); check(minutes / 90 <= 70, "most of the day there is none", "" + minutes / 90);
        check(last.size() >= 130, "variety", "" + last.size()); check(soon * 100 / sent <= 8, "the same line again soon", soon + " of " + sent); check(how.size() >= 11, "groups", "" + how); check(same * 100 / sent <= 8, "one group twice in a row", "" + same);
        // someone who always answers one kind: it comes more often
        n = day(630, 3, 0, 5, 1, 0, "Gym"); n.votes = 40; n.peakDays = 0; int early = 0, late = 0;
        for (int d = 0; d < 120; d++) { n.today = 20000 + d; n.weekday = d % 7; n.streak = 8 + d % 4; n.best = 99; NotoNudge.Msg m = n.pick(NotoNudge.Slot.START); n.sent(m); if (m.id.equals("k.run")) { n.log.get("k.run").won++; if (d < 30) early++; else if (d >= 90) late++; } }
        check(late >= early && late >= 5, "learns what works", early + " then " + late);
        // what's private stays private: who it makes you, and your own words
        NotoNudge q = day(780, 2, 0, 6, 1, 0, "Quit smoking"); q.who = "a non-smoker"; q.step = "Throw the cigarettes away"; for (NotoNudge.Msg x : q.fitting(NotoNudge.Slot.MID)) check(!(x.all() + x.text).toLowerCase().matches(".*(smok|cigar).*"), "private", x.all());
        q = day(780, 2, 0, 6, 1, 0, "Evening routine"); q.who = "a sober person"; q.step = "Take my pills"; for (NotoNudge.Msg x : q.fitting(NotoNudge.Slot.MID)) check(!(x.all() + x.text).toLowerCase().matches(".*(sober|pill).*"), "private", x.all());
        for (String x : new String[]{"चुरोट नपिउने", "No raksi", "Insulin", "Stop wine"}) check(NotoNudge.discreet(x).equals("Your habit"), "private", x);
        for (String x : new String[]{"बिहान हिँड्नु", "Meal prep", "Study", "Spanish"}) check(NotoNudge.discreet(x).equals(x), "not private", x);
        for (String x : new String[]{"No porn", "Quit smoking", "Take meds", "No alcohol", "Therapy", "Stop vaping", "Lose weight"}) check(NotoNudge.discreet(x).equals("Your habit"), "private", x);
        for (String x : new String[]{"Drink water", "Meditate", "Medal run", "Essex walk", "Gym", "Read", "No sugar"}) check(NotoNudge.discreet(x).equals(x), "not private", x);
        check(NotoNudge.choose(430, new int[]{-1, 1200, 440}, new boolean[]{true, false, false}) == 2 && NotoNudge.choose(430, new int[]{-1, 1200}, new boolean[]{false, true}) == 1 && NotoNudge.choose(430, new int[]{-1}, new boolean[]{false}) == 0, "which habit", "");
        // a setting that stays off: two a day, other words than the last time, and away from the other reminders
        n = day(660, 3, 1, 9, 1, 0, "Gym"); String was = ""; int again = 0; Set<String> kinds = new TreeSet<>();
        for (int d = 0; d < 30; d++) for (int i = 0; i < 2; i++) { n.today = 20000 + d; n.now = 600 + i * 400; NotoNudge.Msg m = n.pick(NotoNudge.Slot.FIX); kinds.add(m.id); if (m.id.equals(was)) again++; was = m.id; n.sent(m); }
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
        System.out.println(ran + " situations, " + keys.size() + " lines, " + pics.size() + " pictures used of " + NotoScenes.ALL.length + ", " + (bad == 0 ? "all fine" : bad + " wrong"));
        for (String[] sc : NotoScenes.ALL) if (!pics.contains(sc[0])) System.out.println("   not used here: " + sc[0]);
        for (NotoDesigns.D d : NotoDesigns.ALL) if (!used.containsKey(d.name)) check(false, "a design that never comes", d.name);
        if (bad > 0) System.exit(1);
    }
}
