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

    final int left() { return total - done; }
    final boolean lockedNow() { return lockOn && !allDone && !cryo && total > 0 && now >= lockFrom && now < lockUntil; }
    /** When the evening is late: the lock has lifted (not before 8 PM), or 9 PM without one */
    final int late() { return lockOn ? Math.max(lockUntil, 20 * 60) : 21 * 60; }
}
