package com.anmoljha.ultradian;

/**
 * Which face Noto wears on the home screen. Every one is true: it says how today stands, never just "open me".
 * On a plain day four faces take turns, so the eye never gets used to one. Noto is a notebook, so when nobody
 * writes for a while the ink fades, and one habit brings it back.
 * Pictures: tools/app-icon/icon.cjs. Tested in every situation: test/NotoMoodTest.java
 */
final class NotoMood extends NotoDay {
    static final String[] ALL = {"normal", "done", "risk", "peek", "wink", "closeup", "morning", "star", "curious", "soon",
        "locked", "ember", "ice", "fade", "ghost", "dark", "fire", "crown", "night"};
    /** The faces of an ordinary day */
    static final String[] PLAIN = {"peek", "normal", "closeup", "wink"};
    static final int[] MILESTONES = {3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 250, 300, 365, 500, 730, 1000};
    static final int NIGHT = 21 * 60 + 30, DAY = 10 * 60;

    String face() {
        if (none) return "curious";
        if (allDone) {
            for (int m : MILESTONES) if (streak == m) return "crown";
            if (now >= NIGHT) return "night";
            return streak >= 7 && streak % 2 == 0 ? "fire" : "done";
        }
        if (rest || total == 0) return now >= NIGHT ? "night" : now < DAY ? "morning" : plain();
        if (lockedNow()) return "locked";
        if (cryo) return "ice";
        if (done == 0 && quiet >= 7) return "dark";
        if (done == 0 && quiet >= 3) return "ghost";
        if (now >= late()) return ends && streak >= 3 ? "ember" : "risk";
        if (lockOn && now < lockFrom && lockFrom - now <= 60) return "soon";
        if (done == 0 && quiet >= 1) return "fade";
        if (done > 0 && left() == 1) return "star";
        return now < DAY ? "morning" : plain();
    }

    private String plain() { return PLAIN[Math.floorMod(day, PLAIN.length)]; }

    /** Both only set the scene: changing between them can wait (AppIcon), so the home screen isn't restless */
    static boolean calm(String a, String b) { return soft(a) && soft(b); }
    private static boolean soft(String m) {
        if ("morning".equals(m) || "star".equals(m)) return true;
        for (String p : PLAIN) if (p.equals(m)) return true;
        return false;
    }
}
