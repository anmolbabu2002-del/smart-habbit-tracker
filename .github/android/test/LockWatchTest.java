package com.anmoljha.ultradian;

import java.util.*;

/**
 * Tries to get past Habit Lock, on a pretend phone that keeps the same record Android does.
 * Run: javac -d /tmp/lw LockWatch.java test/LockWatchTest.java && java -cp /tmp/lw com.anmoljha.ultradian.LockWatchTest
 */
public class LockWatchTest {
    static final String IG = "com.instagram.android", YT = "com.google.android.youtube", HOME = "com.miui.home", WA = "com.whatsapp", ME = "com.anmoljha.ultradian";
    static int bad = 0, ran = 0;

    static class Ev { String p, c; int t; long at, seenAt; }

    static class Phone {
        long now = 1_000_000_000L;
        long late = 0;                    // some phones write their record late
        boolean lockOver = false;
        final Set<String> locked = new HashSet<>(Arrays.asList(IG, YT));
        final List<Ev> record = new ArrayList<>();
        final Map<String, String> open = new LinkedHashMap<>(); // pkg -> its screen, resumed
        final Map<String, long[]> toStop = new LinkedHashMap<>();
        boolean self = false;
        LockWatch w = fresh();
        String lock = null;
        final Map<String, Long> exposed = new HashMap<>(); // how long each locked app was usable

        LockWatch fresh() {
            return new LockWatch(ME, new LockWatch.Rules() {
                public boolean locked(String p) { return !lockOver && locked.contains(p); }
                public boolean home(String p) { return p.isEmpty() || p.equals(HOME) || p.equals("com.android.systemui"); }
                public boolean floats(String p, String c) { return p.equals(YT); }
            });
        }
        void log(String p, String c, int t) { Ev e = new Ev(); e.p = p; e.c = c; e.t = t; e.at = now; e.seenAt = now + late; record.add(e); }
        void leave(String p, boolean stops) { String c = open.remove(p); if (c == null) return; log(p, c, 2); if (p.equals(ME)) self = false; if (stops) toStop.put(p + "/" + c, new long[] {now + 400}); }
        /** Opens an app over whatever is there */
        void go(String p) { for (String q : new ArrayList<>(open.keySet())) if (!q.equals(p)) leave(q, true); if (!open.containsKey(p)) { now += 15; toStop.remove(p + "/Main"); open.put(p, "Main"); log(p, "Main", 1); if (p.equals(ME)) self = true; } }
        /** Opens an app next to what's there: split screen or a floating window */
        void beside(String p) { now += 15; open.put(p, "Main"); log(p, "Main", 1); }
        /** Time passes, with the lock looking every 250 ms; seen = locked apps in sight that nothing covers */
        void run(long ms, String... seen) {
            for (long end = now + ms; now < end; now += 250) {
                for (Iterator<Map.Entry<String, long[]>> it = toStop.entrySet().iterator(); it.hasNext();) { Map.Entry<String, long[]> en = it.next(); if (en.getValue()[0] <= now) { int i = en.getKey().indexOf('/'); log(en.getKey().substring(0, i), en.getKey().substring(i + 1), 23); it.remove(); } }
                look();
                if (lock == null) for (String s : seen) exposed.merge(s, 250L, Long::sum);
            }
        }
        void look() { for (Ev e : record) if (e.seenAt <= now) w.event(e.p, e.c, e.t, e.at); lock = w.target(now, self); }
        void tap() { w.tapped(now); }
        long exposed(String p) { return exposed.getOrDefault(p, 0L); }
        /** An ordinary day before: the phone has shown it records everything */
        Phone day() { for (int i = 0; i < 4; i++) { go(WA); run(1000); go(HOME); run(1000); } return this; }
    }

    static void check(String what, boolean ok, String got) { ran++; if (!ok) bad++; System.out.println((ok ? "  ok   " : "  BAD  ") + what + (ok ? "" : "  -> " + got)); }

    public static void main(String[] x) {
        Phone p;

        p = new Phone().day(); p.go(IG); p.run(1000, IG);
        check("open a locked app: covered at once", IG.equals(p.lock) && p.exposed(IG) <= 250, p.lock + " " + p.exposed(IG));
        p.tap(); p.run(250); p.go(HOME); p.run(1500);
        check("tap 'Not now', home opens: lock gone", p.lock == null, p.lock);
        p.go(IG); p.run(1000, IG);
        check("... and straight back into the app: covered", IG.equals(p.lock) && p.exposed(IG) <= 500, p.lock + " " + p.exposed(IG));

        p = new Phone().day(); p.go(IG); p.run(1000, IG); p.tap(); p.run(60_000, IG);
        check("tap a button but the phone never switches: stays covered", IG.equals(p.lock) && p.exposed(IG) <= 250, p.lock + " " + p.exposed(IG));

        p = new Phone().day(); p.go(IG); p.run(1000, IG); p.tap(); p.run(4000, IG); p.go(HOME); p.run(1500);
        check("... and lets go once it does switch, 4 s late", p.lock == null, p.lock);

        p = new Phone().day(); p.go(IG); p.run(1000, IG); p.tap(); p.run(250); p.go(ME); p.run(500);
        check("tap 'Do it now': Ultradian is never covered", p.lock == null, p.lock);
        p.run(60_000); check("... however long it takes", p.lock == null, p.lock);

        // half a swipe: "home opened" is logged, the app never leaves, and its coming back is not logged
        p = new Phone().day(); p.go(IG); p.run(1000, IG); p.log(HOME, "Main", 1); p.run(120_000, IG);
        check("half a swipe home and back: stays covered", IG.equals(p.lock) && p.exposed(IG) <= 250, p.lock + " " + p.exposed(IG));
        p.tap(); p.run(2000); check("... and a button still lets you out", p.lock == null, p.lock);

        p = new Phone().day(); p.go(IG); p.run(1000); p.go(HOME); p.run(5000); p.tap(); p.run(2000);
        check("swiped home first, then tapped (no new 'home opened'): lock gone", p.lock == null, p.lock);
        p.run(60_000); check("... and doesn't come back over the home screen", p.lock == null, p.lock);

        p = new Phone().day(); p.go(IG); p.run(1000); p.go(WA); p.run(1000);
        check("switch to an allowed app: not covered", p.lock == null, p.lock);
        p.run(120_000); check("... for as long as you like", p.lock == null, p.lock);
        p.go(IG); p.run(1000, IG); check("quick switch back: covered", IG.equals(p.lock), p.lock);

        p = new Phone().day(); p.go(WA); p.run(2000); p.beside(IG); p.run(3000, IG);
        check("split screen, locked app opened second: covered", IG.equals(p.lock) && p.exposed(IG) <= 250, p.lock + " " + p.exposed(IG));
        p = new Phone().day(); p.go(IG); p.beside(WA); p.run(20_000, IG);
        check("split screen, locked app opened first: covered", IG.equals(p.lock) && p.exposed(IG) <= 1500, p.lock + " " + p.exposed(IG));
        p.tap(); p.run(250); p.go(HOME); p.run(20_000);
        check("... and home closes it: lock gone for good", p.lock == null, p.lock);

        p = new Phone().day(); p.go(WA); p.beside(IG); p.run(2000); p.tap(); p.now += 200; p.log(HOME, "Main", 1); p.run(1500);
        check("floating window: a moment to close it", p.lock == null, p.lock);
        p.leave(IG, true); p.run(30_000); check("... closed: stays open", p.lock == null, p.lock);
        p = new Phone().day(); p.go(WA); p.beside(IG); p.run(2000); p.tap(); p.log(HOME, "Main", 1); p.run(12_000);
        check("floating window left open: covered again", IG.equals(p.lock), p.lock);
        p = new Phone().day(); p.go(ME); p.run(2000); p.beside(IG); p.log(ME, "Main", 1); p.run(6000);
        check("next to Ultradian itself: covered", IG.equals(p.lock), p.lock);

        // the mini player: paused, never stopped
        p = new Phone().day(); p.go(YT); p.run(1000); p.tap(); p.run(250); p.leave(YT, false); p.now += 15; p.open.put(HOME, "Main"); p.log(HOME, "Main", 1); p.run(3000);
        check("mini player: lock gone at first", p.lock == null, p.lock);
        p.run(20_000); check("... still playing after 15 s: covered", YT.equals(p.lock), p.lock);
        p.tap(); p.run(2000); p.log(YT, "Main", 23); p.run(60_000);
        check("... closed: lock gone for good", p.lock == null, p.lock);

        p = new Phone().day(); p.go(YT); p.run(3 * 3600_000L); p.w = p.fresh(); p.lock = null; p.look();
        check("lock killed and restarted, app open for 3 hours: covered on the first look", YT.equals(p.lock), p.lock);

        p = new Phone().day(); p.late = 4000; p.go(IG); p.run(6000); check("a phone that writes 4 s late: covered", IG.equals(p.lock), p.lock);
        p.tap(); p.run(250); p.go(HOME); p.run(8000); check("... lets go", p.lock == null, p.lock);
        p.go(IG); p.run(6000); check("... covered again", IG.equals(p.lock), p.lock);

        p = new Phone().day(); p.go(IG); p.run(1000); p.lockOver = true; p.run(500);
        check("habits done (or a Cryo): lock gone at once", p.lock == null, p.lock);

        p = new Phone().day(); p.go(IG); p.run(1000); p.tap(); p.run(250); p.go(HOME); p.run(1000);
        p.now -= 3600_000L; p.record.clear(); p.w.clockMoved(p.now); p.go(IG); p.run(1000, IG);
        check("clock set back an hour after a tap: covered", IG.equals(p.lock), p.lock);

        p = new Phone().day(); p.go(IG); p.run(1000); p.go("com.google.android.permissioncontroller"); p.run(1500); p.go(IG); p.run(1000, IG);
        check("a permission box in between: covered again", IG.equals(p.lock), p.lock);
        p = new Phone().day(); p.go(IG); p.run(1000); p.go("com.android.incallui"); p.run(1000);
        check("an incoming call: never covered", p.lock == null, p.lock);

        p = new Phone().day(); p.go(IG); p.run(1000); p.now += 1000; p.log("android", "", 26); p.now += 40_000; p.open.clear(); p.log("android", "", 27); p.go(HOME); p.w = p.fresh(); p.lock = null; p.run(5000);
        check("after a restart: the home screen is free", p.lock == null, p.lock);

        // a phone that lost the line saying the app closed must not lock you out of everything
        p = new Phone().day(); p.go(IG); p.run(1000); p.open.remove(IG); p.now += 15; p.open.put(WA, "Main"); p.log(WA, "Main", 1); p.run(3000);
        int taps = 0; while (p.lock != null && taps < 9) { p.tap(); taps++; p.run(9000); }
        check("a lost 'closed' line: a few taps end it (" + taps + ")", p.lock == null && taps <= 4, p.lock + " after " + taps);

        // a phone that records only 'opened' (nothing else can be judged by): the basics still hold
        p = new Phone(); p.log(HOME, "Main", 1); p.run(500); p.now += 10; p.log(IG, "Main", 1); p.run(500);
        boolean a = IG.equals(p.lock); p.tap(); p.now += 200; p.log(HOME, "Main", 1); p.run(30_000); boolean b = p.lock == null; p.log(IG, "Main", 1); p.run(500);
        check("a phone that only records 'opened': covered, free, covered", a && b && IG.equals(p.lock), a + " " + b + " " + p.lock);

        // random days: wherever you go, a locked app in front is covered within a second, and nothing else ever is
        Random r = new Random(7); int wrong = 0, leak = 0;
        for (int d = 0; d < 400; d++) {
            p = new Phone().day(); String at = HOME; long worst = 0;
            for (int s = 0; s < 40; s++) {
                String to = new String[] {HOME, WA, IG, YT, ME}[r.nextInt(5)];
                if (p.lock != null) { p.tap(); p.run(250 * r.nextInt(3)); if (locked(to)) to = HOME; }
                p.go(to); at = to; p.run(1500); p.exposed.clear(); p.run(500 + r.nextInt(30) * 1000, locked(at) ? at : "x");
                if (locked(at) && p.exposed(at) > 0) leak++;
                if (!locked(at) && p.lock != null) wrong++;
            }
        }
        check("400 random days: no leak, nothing else covered", leak == 0 && wrong == 0, "leaks " + leak + ", wrongly covered " + wrong);

        System.out.println(ran - bad + "/" + ran + " passed");
        if (bad > 0) System.exit(1);
    }
    static boolean locked(String p) { return p.equals(IG) || p.equals(YT); }
}
