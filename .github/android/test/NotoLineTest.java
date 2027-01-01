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
        for (int cryos = 0; cryos <= 1; cryos++) for (int at : new int[]{-1, 9 * 60, 18 * 60 + 30}) for (int flags = 0; flags < 8; flags++) for (int day = 0; day < 6; day++) for (int more = 0; more < 5; more++) for (String name : names) {
            NotoLine n = new NotoLine();
            n.now = now; n.day = day; n.total = total; n.done = done; n.allDone = total > 0 && done == total; n.lockOn = (flags & 1) > 0; n.lockFrom = 960; n.lockUntil = 1260; n.cryo = (flags & 2) > 0;
            n.rest = total == 0 && (flags & 4) > 0; n.none = total == 0 && !n.rest;
            n.streak = streak; n.cryos = cryos; n.first = done < total ? name : ""; n.votes = streak * 2; n.at = done < total ? at : -1;
            // what your own days add: a lost streak, a record, the usual time, a tricky weekday with a first step, a mountain top
            n.best = more == 1 ? Math.max(28, streak) : more == 2 ? streak : streak + 40; if (more == 0) n.best = streak < 2 ? streak : streak + 3;
            n.weekday = day; n.usual = more == 3 ? now + 20 : -1; n.weak = more == 4 && day % 2 == 0; n.step = more == 4 || more == 1 ? "Shoes on and out the door." : ""; n.peak = "Mount Kosciuszko"; n.peakDays = more == 2 ? 1 : 5;
            String s = n.say(); ran++;
            check(!n.again() || total == 0 || done > 0 || s.matches("(?s).*(day 1|Day 1|lights it again|did [0-9]+ days|apps|Still time|One left|Next at|It’s time|Still waiting|usual time|mostly do|Shoes on|lock).*"), "a lost streak, and nothing about it", n, s);
            if (n.rest) { // nothing due, but a times-a-week habit could be done
                n.rest = false; n.flex = 2; n.first = name; n.weekGoal = 3; n.weekDone = day % 3; String g = n.say();
                check(g.length() <= 70 && g.contains(NotoLine.name(name)) && !g.contains("null") && !g.contains(" 0 ") && !g.contains(" 1 more") && !g.toLowerCase().contains("nothing"), "a free day", n, g);
                if (name.equals("Gym")) all.add(g); n.rest = true; n.flex = 0; n.first = "";
            } longest = Math.max(longest, s.length());
            if (!n.none && !n.allDone && !n.cryo) { // a hard day: just two minutes, as true as the rest
                n.two = name; if (n.rest) { n.rest = false; n.flex = 1; n.first = name; }
                String t = n.say(); boolean shut = n.lockOn && now >= 960 && now < 1260;
                check(t.length() <= 68 && t.contains("2 minutes") && t.contains(NotoLine.name(name)) && !t.contains("null") && t.split("\n").length <= 2, "two minutes", n, t);
                check(!t.contains("your apps open") || shut && total - done == 1, "opens the apps", n, t);
                check(!t.contains("keep your") || streak > 0, "keeps a streak", n, t); check(!t.contains("lights it") || n.again(), "lights it", n, t);
                if (name.equals("Gym")) all.add(t); n.two = ""; if (total == 0) { n.rest = true; n.flex = 0; n.first = ""; }
            }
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
