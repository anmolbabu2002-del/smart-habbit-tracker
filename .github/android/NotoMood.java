package com.anmoljha.ultradian;

/**
 * Which face Noto wears on the home screen. An ordinary day has one face, the classic, and a finished day has one,
 * the tick. Every other face is there for one reason only: something needs you in the app now. A phone setting
 * that's off comes before everything, because nothing else works without it. When you stay away,
 * or haven't begun, Noto looks out for you: over the edge, then upside down, then with a neon light left on.
 * Pictures: tools/app-icon/icon.cjs. Tested in every situation: test/NotoMoodTest.java
 */
final class NotoMood extends NotoDay {
    static final String[] ALL = {"normal", "done", "risk", "star", "soon", "locked", "ember", "ice", "fade", "away", "dark", "off"};

    String face() {
        if (off > 0) return "off";
        if (allDone) return "done";
        if (none) return waiting();
        if (rest || total == 0 && flex == 0) return "normal"; // nothing to do, so nothing to call for
        if (lockedNow()) return "locked";
        if (cryo) return "ice";
        if (done == 0 && quiet >= 7) return "dark";
        if (done == 0 && quiet >= 3) return "away";
        if (flex > 0) return again() ? back() : "normal"; // no hurry, unless there's a streak to begin again
        if (now >= late()) return ends && streak >= 3 ? "ember" : "risk";
        if (lockOn && now < lockFrom && lockFrom - now <= 60) return "soon";
        if (done == 0 && again()) return back();
        if (done == 0 && quiet >= 1) return "fade";
        if (done > 0 && left() == 1) return "star";
        return "normal";
    }

    /** The streak is gone: from the morning on Noto looks out for you, another way each day, until a day is finished again */
    private String back() { return day % 2 == 0 ? "fade" : "away"; }

    /** No habit yet: the classic face on the first day, then Noto keeps looking out for you in ways that are true
     *  without one. After a week the face changes every three days: one that never changes is soon not seen */
    private String waiting() {
        if (emptyDays <= 0) return now >= 18 * 60 && emptyMin >= 180 ? "star" : "normal";
        if (emptyDays <= 7) return new String[] {"fade", "soon", "away", "star", "risk", "fade", "dark"}[emptyDays - 1];
        return new String[] {"dark", "away", "star", "fade"}[(emptyDays - 7) / 3 % 4];
    }
}
