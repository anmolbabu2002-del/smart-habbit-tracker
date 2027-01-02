package com.anmoljha.ultradian;

/**
 * How today's habits stand, in plain numbers. Filled once (NotoWidget.day) and read by everything Noto shows
 * outside the app: the widget's line (NotoLine), the app icon (NotoMood) and the notifications (NotoNudge).
 * No Android in here, so each of those can be tested in every situation without a phone.
 */
class NotoDay {
    int now;                   // minutes since midnight
    int day;                   // which day of the year: other words tomorrow
    int weekday;               // 0 = Sunday
    int total, done;           // habits due today
    int flex;                  // nothing due, but this many could be done: times-a-week habits that can still wait
    int weekDone, weekGoal;    // the first of those, this week: 1 of 3
    boolean none;              // no habits at all
    boolean rest;              // nothing due today
    boolean cryo;              // a Cryo was used today
    boolean allDone;
    boolean lockOn;
    int lockFrom, lockUntil;
    int streak, cryos;         // Cryos left this week
    boolean ends;              // nothing can save the streak: undone today, it ends at midnight
    int quiet;                 // days in a row before today with something due and nothing done
    String first = "";         // the habit to start with
    int votes;                 // how often that one was done
    String who = "";           // who it makes you: "a reader"
    int at = -1;               // its own time today, -1 = none
    String peak = "";          // the mountain being climbed
    int peakDays;              // finished days still needed to its top, today's included (0 = not known)

    int usual = -1;            // when that habit is mostly done (minutes), -1 = not known
    boolean weak;              // today is the weekday it slips most
    String step = "";          // a small first step for it: "Shoes on and out the door."
    int best;                  // the longest streak so far
    String app = "";           // the app that eats time and is open right now: "Instagram"
    int paceNow = -1, paceWas = -1; // habits done this week before today, and by the same day last week (-1 = not known)
    int last7 = -1;            // an every-day habit: on how many of the last seven days it was done

    int ended;                 // the streak that ended last night (0 = none did)
    boolean saved;             // last night a Cryo kept the streak
    boolean looked;            // the app was opened today, and nothing was ticked
    int gap;                   // just back: days there was nothing before the last tick
    boolean never;             // habits, but not one tick yet
    int age = -1;              // days since the first habit was made (-1 = not known)
    boolean turn;              // that habit has its own days, and today is one of them
    boolean tight;             // that times-a-week habit has no spare day left this week
    int clean;                 // finished days in a row up to yesterday, none missed and none saved by a Cryo
    boolean newPeak;           // the last mountain was climbed just now: a new one begins
    int date, month;           // 1-31, 1-12 (0 = not known)

    /** The streak is gone and nothing is finished yet: today can be day 1 */
    final boolean again() { return streak == 0 && best >= 2 && !allDone && !cryo; }
    /** Whole days of this week behind us (Monday = 0), if every one of them counts in the streak; else 0 */
    final int perfect() { int d = (weekday + 6) % 7; return streak >= d ? d : 0; }
    /** Within the hour and a half around the time that habit is mostly done */
    final boolean usualNow() { return usual >= 0 && Math.abs(usual - now) <= 50; }
    boolean slip;              // that habit was due yesterday and wasn't done (even if a Cryo saved the streak)
    boolean tiny;              // two minutes of it make sense (not "No sugar" or "Sleep early": app/src/lib/two.ts)
    int tinyDays;              // evenings this week Noto already said so, today not counted
    String two = "";           // the habit Noto asks just two minutes of right now, "" = not now (NotoWidget.day, by small())

    /** "Just 2 minutes, it still counts": a way in on a hard day, never the everyday offer.
     *  The day after a miss, or with the streak gone: all day. Else only from 4 PM, two evenings a week at most, when
     *  it's well past the time it's mostly done, on the weekday it slips, or from 9 PM. Not before its own time */
    final boolean small() {
        if (!tiny || first.isEmpty() || allDone || cryo || off > 0 || none || rest || at > now) return false;
        return afterMiss() || flex == 0 && tinyDays < 2 && evening();
    }
    final boolean afterMiss() { return slip || again() || quiet >= 1; }
    private boolean evening() {
        if (now < 16 * 60 || usual >= 0 && now < usual + 60) return false; // (still around its usual time, or before it)
        return weak || now >= 21 * 60 || usual >= 0 && now >= usual + 180;
    }
    int off;                   // phone settings that are off (NotoNeeds): the app is paused until they're back
    String offName = "";       // the first of them, as the phone calls it: "Usage access"
    int emptyDays;             // no habits: days since the app was put here (or since the last one was removed)
    int emptyMin;              // the same in minutes

    final int left() { return total - done; }
    final boolean lockedNow() { return lockOn && !allDone && !cryo && total > 0 && now >= lockFrom && now < lockUntil; }
    /** When the evening is late: the lock has lifted (not before 8 PM), or 9 PM without one */
    final int late() { return lockOn ? Math.max(lockUntil, 20 * 60) : 21 * 60; }
}
