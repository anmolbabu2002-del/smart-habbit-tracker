package com.anmoljha.ultradian;

/**
 * Which face Noto wears on the home screen. An ordinary day has one face, the classic, and a finished day has one,
 * the tick. Every other face is there for one reason only: something needs you in the app now. When you stay
 * away, Noto looks out for you: over the edge, then round the corner, then with the light off.
 * Pictures: tools/app-icon/icon.cjs. Tested in every situation: test/NotoMoodTest.java
 */
final class NotoMood extends NotoDay {
    static final String[] ALL = {"normal", "done", "risk", "star", "soon", "locked", "ember", "ice", "fade", "away", "dark"};

    String face() {
        if (allDone) return "done";
        if (none || rest || total == 0) return "normal"; // nothing to do, so nothing to call for
        if (lockedNow()) return "locked";
        if (cryo) return "ice";
        if (done == 0 && quiet >= 7) return "dark";
        if (done == 0 && quiet >= 3) return "away";
        if (now >= late()) return ends && streak >= 3 ? "ember" : "risk";
        if (lockOn && now < lockFrom && lockFrom - now <= 60) return "soon";
        if (done == 0 && quiet >= 1) return "fade";
        if (done > 0 && left() == 1) return "star";
        return "normal";
    }
}
