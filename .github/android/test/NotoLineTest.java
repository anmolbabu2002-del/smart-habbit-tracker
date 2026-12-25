package com.anmoljha.ultradian;

import java.util.*;

/**
 * Every situation the widget can be in: Noto always has a line, it's short, and it's true.
 * Run: javac -d /tmp/nl NotoLine.java test/NotoLineTest.java && java -cp /tmp/nl com.anmoljha.ultradian.NotoLineTest
 */
public class NotoLineTest {
    static int bad = 0;
    static void check(boolean ok, String what, NotoLine n, String s) {
        if (!ok && bad++ < 20) System.out.println("FAIL " + what + ": \"" + s + "\"  now " + n.now + " done " + n.done + "/" + n.total + " streak " + n.streak + " cryos " + n.cryos + " at " + n.at + " lock " + n.lockOn);
    }
    public static void main(String[] a) {
        String[] names = {"Gym", "Read 10 pages", "Drink two full litres of water before dinner", "Supercalifragilisticexpialidocious"};
        Set<String> all = new TreeSet<>(); int ran = 0, longest = 0;
        for (int now = 0; now < 1440; now += 15) for (int total = 0; total <= 4; total++) for (int done = 0; done <= total; done++) for (int streak : new int[]{0, 1, 2, 365})
        for (int cryos = 0; cryos <= 1; cryos++) for (int at : new int[]{-1, 9 * 60, 18 * 60 + 30}) for (int flags = 0; flags < 8; flags++) for (int day = 0; day < 6; day++) for (String name : names) {
            NotoLine n = new NotoLine();
            n.now = now; n.day = day; n.total = total; n.done = done; n.allDone = total > 0 && done == total; n.lockOn = (flags & 1) > 0; n.lockFrom = 960; n.lockUntil = 1260; n.cryo = (flags & 2) > 0;
            n.rest = total == 0 && (flags & 4) > 0; n.none = total == 0 && !n.rest;
            n.streak = streak; n.cryos = cryos; n.first = done < total ? name : ""; n.votes = streak * 2; n.at = done < total ? at : -1;
            String s = n.say(); ran++; longest = Math.max(longest, s.length());
            n.off = 1 + flags % 3; String z = n.say(); check(z.length() <= 66 && z.contains("Tap"), "paused", n, z); n.off = 0;
            check(!s.isEmpty() && s.length() <= 66, "empty or too long", n, s);
            check(s.equals(n.say()), "changes while you look", n, s);
            boolean locked = n.lockOn && now >= 960 && now < 1260;
            check(!s.contains("your apps open") || (locked && done < total && !n.cryo), "says the apps are locked", n, s);
            check(!s.contains("lock at") || (n.lockOn && now < 960), "says the apps will lock", n, s);
            check(!s.toLowerCase().contains("done.") || n.allDone || s.contains("today is done"), "says done", n, s);
            check(!n.allDone || !s.contains(":"), "asks for more on a finished day", n, s);
            check(!s.contains("morning") || (now >= 300 && now < 720), "good morning", n, s);
            check(!s.contains("tonight") || now >= 1200, "tonight", n, s);
            check(!s.contains("null") && !s.trim().endsWith(":"), "a hole in the line", n, s);
            check(s.split("\n").length <= 2 && !s.contains(" \n") && !s.contains("\n "), "breaks", n, s);
            check(total == 0 || done == total || s.contains(NotoLine.name(name)) || s.contains("left before apps lock"), "which habit", n, s);
            if (name.equals("Gym")) all.add(s);
        }
        check(NotoLine.name(names[2]).equals("Drink two full litres…"), "whole words", new NotoLine(), NotoLine.name(names[2]));
        if (a.length > 0) for (String s : all) System.out.println(s.replace("\n", " / "));
        System.out.println(ran + " situations, " + all.size() + " lines, longest " + longest + ", " + (bad == 0 ? "all fine" : bad + " wrong"));
        if (bad > 0) System.exit(1);
    }
}
