package com.anmoljha.ultradian;

/** The designs of the notifications (tools/notify-art/designs.cjs explains each part). Written by tools/notify-art/render.cjs, not by hand */
final class NotoDesigns {
    private NotoDesigns() {}

    static final class D {
        final String name, family, needs, behind, side, extra, move, row;
        final String words;     // "side x y width height up/down letters rows colour last small lined-up"
        final String pic;       // "side x y size", or nothing
        final int wide, high, rows; // of the words
        final String slim;      // the same at the normal size: "x free letters rows lined-up" (free: of the width)
        final String slimPic;   // "side middle height size", or nothing
        final String slimExtra;
        D(String name, String family, String needs, String behind, String side, String words, String pic, String extra, String move, String row, String slim, String slimPic, String slimExtra) { this.slim = slim; this.slimPic = slimPic; this.slimExtra = slimExtra; this.name = name; this.family = family; this.needs = needs; this.behind = behind; this.side = side; this.words = words; this.pic = pic; this.extra = extra; this.move = move; this.row = row; String[] w = words.split(" "); wide = Integer.parseInt(w[3]); high = Integer.parseInt(w[4]); rows = Integer.parseInt(w[7]); }
    }
    static final D[] ALL = {
        new D("lt_right", "lit", "L", "white", "e", "s 20 12 168 104 m 26 3 #1d2433 - #6b7690 s", "e 66 62 0.96", "", "", "#f1f4f9", "14 76 21 2 s", "e 32 24 45", ""),
        new D("lt_left", "lit", "L", "cream", "s", "e 18 12 168 104 m 26 3 #1d2433 - #8a6a4c s", "s 66 62 0.96", "", "", "#fff3e4", "62 74 21 2 s", "s 32 24 45", ""),
        new D("lt_top", "lit", "L", "white", "e", "c 0 80 276 38 m 22 1 #1d2433 - #6b7690 c", "c 0 41 0.62", "", "", "#f1f4f9", "62 74 21 2 s", "s 32 24 40", ""),
        new D("lt_huge", "lit", "L", "white", "e", "s 20 12 134 104 b 25 3 #1d2433 #f2711f #6b7690 s", "e 78 0 2", "", "", "#f1f4f9", "14 92 21 2 s", "e 36 33 78", ""),
        new D("blocks", "three", "-", "blocks", "e", "s 20 12 142 104 m 27 3 #1d2433 - #6b7690 s", "", "", "", "#ff9a55", "14 80 21 2 s", "", ""),
        new D("orbs", "three", "-", "orbs", "e", "s 20 12 130 104 m 27 3 #1d2433 - #6b7690 s", "", "", "pop", "#1cb0f6", "14 80 21 2 s", "", ""),
        new D("tiles", "three", "-", "tiles", "e", "s 20 12 114 104 m 26 3 #1d2433 - #6b7690 s", "", "", "", "#12c79b", "14 80 21 2 s", "", ""),
        new D("arch", "three", "-", "arch", "e", "s 20 12 142 104 m 27 3 #1d2433 - #6b7690 s", "", "", "", "#ff9f5a", "14 80 21 2 s", "", ""),
        new D("discs", "three", "-", "discs", "e", "s 20 12 134 104 m 27 3 #1d2433 - #6b7690 s", "", "", "", "#1cb0f6", "14 80 21 2 s", "", ""),
        new D("slab", "three", "-", "white", "e", "c 0 24 224 62 m 27 2 #ffffff - #ffe3cf c", "", "slab", "pop", "#ff8c42", "24 48 20 2 c", "", "slab"),
        new D("ring", "three", "R", "white", "e", "e 16 14 168 100 m 23 3 #1d2433 - #6b7690 s", "", "ring", "", "#ff9a55", "56 68 20 2 s", "", "ring"),
        new D("num3d", "number", "#", "white", "e", "c 0 88 276 32 m 19 1 #1d2433 - #6b7690 c", "", "num3d", "pop", "#ff8c42", "14 26 20 2 s", "", "num3d"),
        new D("numcut", "number", "#", "ink", "e", "s 20 20 138 90 b 27 3 #ffffff - #aab6d6 s", "", "numcut", "", "#101628", "14 110 20 2 s", "", "numcut"),
        new D("numbig", "number", "#", "orange", "e", "e 18 14 134 100 m 24 3 #ffffff #7c3208 #ffe7d6 s", "", "numbig", "", "#ff8c42", "14 26 20 2 s", "", "numbig"),
        new D("grid", "number", "G", "cream", "e", "s 20 76 272 42 m 20 1 #5a2a0c - #a06a40 s", "", "grid", "", "#ff9a55", "14 26 17 1 s", "", "grid"),
        new D("date", "number", "-", "sky", "s", "e 18 12 170 104 m 25 3 #1d2433 - #4f6b82 s", "", "date", "", "#1cb0f6", "60 72 20 2 s", "", "date"),
        new D("sayorange", "words", "-", "orange", "e", "c 0 12 280 104 m 48 2 #ffffff #7c3208 #ffe7d6 c", "", "caps", "pop", "#ff8c42", "14 28 27 2 c", "", "caps"),
        new D("sayink", "words", "-", "ink", "e", "s 20 14 272 100 b 42 2 #ffffff #ff8c42 #8e9bbd s", "", "", "", "#151b2c", "14 28 25 2 s", "", ""),
        new D("saysnow", "words", "-", "snow", "e", "s 20 12 272 104 m 42 2 #1d2433 #f2711f #6b7690 s", "", "", "", "#ffffff", "14 28 25 2 s", "", ""),
        new D("sayyellow", "words", "-", "yellow", "e", "e 20 14 272 100 b 42 2 #1d2433 - #6b4f00 e", "", "", "pop", "#ffc93c", "14 28 25 2 e", "", ""),
        new D("sayblue", "words", "-", "blue", "e", "s 20 14 272 100 t 40 2 #ffffff #ffe06b #dff3ff s", "", "", "", "#1ca7ee", "14 28 25 2 s", "", ""),
        new D("sayunder", "words", "-", "snow", "e", "c 0 12 272 88 m 34 2 #1d2433 - #6b7690 c", "", "under", "", "#ffffff", "14 28 23 1 c", "", "under"),
        new D("sayecho", "words", "-", "violet", "e", "c 0 44 290 40 m 36 1 #ffffff - #ffffff c", "", "echo", "", "#7a4ce6", "14 28 25 1 c", "", "echo"),
        new D("viewtop", "view", "V", "", "", "s 20 14 190 100 t 24 3 #ffffff - #ffffff s", "", "glow", "", "", "14 76 22 2 s", "", "glow"),
        new D("viewlow", "view", "V", "", "", "s 20 14 200 100 b 24 3 #ffffff - #ffffff s", "", "glow", "", "", "14 76 22 2 s", "", "glow"),
        new D("viewflip", "view", "U", "", "", "e 20 14 190 100 t 24 3 #ffffff - #ffffff e", "", "glow", "", "", "62 76 22 2 e", "", "glow"),
        new D("viewflop", "view", "U", "", "", "e 20 14 200 100 b 24 3 #ffffff - #ffffff e", "", "glow", "", "", "62 76 22 2 e", "", "glow"),
        new D("meshday", "light", "-", "meshday", "e", "c 0 12 270 104 m 34 2 #ffffff - #ffffff c", "", "", "rise", "#1db8cf", "14 28 25 2 c", "", ""),
        new D("meshsun", "light", "-", "meshsun", "e", "s 20 14 240 100 b 32 2 #ffffff - #ffffff s", "", "", "", "#ff7a55", "14 28 25 2 s", "", ""),
        new D("meshnight", "light", "-", "meshnight", "e", "e 20 14 240 100 t 32 2 #ffffff - #ffffff e", "", "", "rise", "#2a2050", "14 28 25 2 e", "", ""),
        new D("meshmilk", "light", "-", "meshmilk", "e", "c 0 12 270 104 m 32 2 #1d2433 - #5b6272 c", "", "", "", "#eef3fb", "14 28 25 2 c", "", ""),
        new D("shapes", "flat", "-", "shapes", "e", "s 20 12 122 104 m 25 3 #ffffff - #ffffff s", "", "", "", "#12c79b", "14 80 21 2 s", "", ""),
        new D("sunrise", "flat", "-", "sunrise", "e", "s 18 12 146 104 t 25 3 #6b2f08 - #a8622c s", "", "", "", "#ffc98e", "14 94 21 2 s", "", ""),
        new D("stairs", "flat", "-", "stairs", "e", "s 20 12 142 104 m 25 3 #ffffff - #ffffff s", "", "", "", "#1499e0", "14 80 21 2 s", "", ""),
        new D("blooms", "flat", "-", "blooms", "e", "s 20 12 124 104 b 25 3 #ffffff #ffc800 #ffffff s", "", "", "", "#2b1f4d", "14 80 21 2 s", "", ""),
        new D("pulse", "flat", "-", "pulse", "e", "s 20 14 180 54 t 20 2 #ffffff - #ffffff s", "", "", "", "#6c3bb0", "14 100 21 2 s", "", ""),
        new D("way", "flat", "-", "way", "e", "s 20 14 196 66 t 24 2 #ffffff - #ffffff s", "", "", "", "#ff8c42", "14 88 21 2 s", "", ""),
        new D("ticks", "flat", "-", "ticks", "e", "s 32 36 200 56 m 20 1 #c2500f - #a8622c s", "", "pill", "pop", "#ff8c42", "24 66 17 2 s", "", "pill"),
        new D("dots", "flat", "-", "dots", "e", "s 20 12 126 104 m 26 3 #ffffff - #ffffff s", "", "", "", "#101628", "14 80 21 2 s", "", ""),
        new D("waves", "flat", "-", "waves", "e", "s 20 12 250 42 t 24 1 #ffffff - #ffffff s", "", "", "", "#1b95d8", "14 28 25 2 s", "", "glow"),
        new D("says", "noto", "F", "sky", "s", "s 130 24 160 80 m 21 3 #1d2433 #1480c4 #4f6b82 s", "s 60 64 0.9", "bubble", "", "#cdeeff", "74 92 18 2 s", "s 32 24 45", "bubble"),
        new D("saysr", "noto", "F", "cream", "e", "e 130 24 160 80 m 21 3 #1d2433 #f2711f #8a6a4c s", "e 60 64 0.9", "bubbler", "", "#ffe9d2", "18 92 18 2 s", "e 32 24 45", "bubbler"),
        new D("peeks", "noto", "F", "meshsun", "e", "s 20 12 120 104 m 24 3 #ffffff - #ffffff s", "e 78 0 2", "", "", "#ff7a55", "14 92 21 2 s", "e 36 33 78", ""),
        new D("page", "paper", "-", "lines", "s", "s 84 57 212 44 m 22 1 #1d2433 - #6b7690 s", "", "page", "", "#fffdf6", "34 46 18 1 s", "", "page"),
        new D("note", "paper", "-", "blue", "e", "c 0 24 180 78 m 23 3 #5a4300 - #8a6c10 c", "", "note", "pop", "#ffd84d", "44 88 17 2 c", "", "note"),
        new D("chat", "paper", "-", "snow", "e", "e 32 66 210 40 m 19 1 #ffffff - #ffffff e", "", "chat", "rise", "#ffffff", "14 28 14 1 e", "", "chat"),
        new D("onright", "thing", "T", "", "", "s 20 14 170 100 b 24 3 #ffffff - #ffffff s", "e 64 62 0.98", "glow", "", "", "14 76 21 2 s", "e 32 24 45", "glow"),
        new D("onleft", "thing", "T", "", "", "e 18 14 166 100 m 24 3 #ffffff - #ffffff s", "s 66 62 0.98", "glow", "", "", "62 74 21 2 s", "s 32 24 45", "glow"),
        new D("ontop", "thing", "T", "", "", "c 0 80 280 38 m 22 1 #ffffff - #ffffff c", "c 0 41 0.62", "glow", "", "", "62 74 21 2 s", "s 32 24 40", "glow"),
        new D("onhuge", "thing", "T", "", "", "s 20 14 134 100 m 24 3 #ffffff - #ffffff s", "e 78 0 2", "glow", "", "", "14 92 21 2 s", "e 36 33 78", "glow"),
        new D("lockring", "clock", "C", "", "", "s 20 78 170 34 m 18 2 #ffffff - #ffffff s", "e 64 62 0.98", "glow", "", "", "98 110 17 2 s", "", "glow"),
        new D("lockink", "clock", "C", "ink", "e", "c 0 80 276 30 m 18 1 #ffb27a - #ffb27a c", "", "", "", "#151b2c", "98 110 17 2 s", "", ""),
        new D("lockorange", "clock", "C", "orange", "e", "e 20 78 250 34 m 18 1 #7c3208 - #7c3208 e", "", "", "", "#ff8c42", "98 110 17 2 s", "", ""),
        new D("week", "number", "K", "", "", "s 20 66 272 50 m 24 1 #ffffff - #ffffff s", "", "glow", "", "#12c79b", "14 28 17 1 s", "", "glow")
    };
    static D of(String name) {
        for (D d : ALL) if (d.name.equals(name)) return d;
        return null;
    }
    /** What you'd say instead: crossed out, or answered */
    static final String[] LATER = {"Later.", "Tomorrow.", "Someday.", "Maybe.", "Not now.", "In a minute.", "Next week."}, PUT_OFF = {"I’ll do it later", "Maybe tomorrow?", "Not in the mood", "Just 5 more minutes", "I’m a bit tired"};
    /** Too pale for a white card */
    static final java.util.List<String> PALE = java.util.Arrays.asList("spark", "ring", "steps", "cup", "plane", "switch", "ice");
}
