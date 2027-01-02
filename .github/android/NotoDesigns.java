package com.anmoljha.ultradian;

/** The designs of the notifications (tools/notify-art/designs.cjs explains each part). Written by tools/notify-art/render.cjs, not by hand */
final class NotoDesigns {
    private NotoDesigns() {}

    static final class D {
        final String name, family, needs, behind, side, extra, move;
        final String words;     // "side x y width height up/down letters rows colour last small lined-up"
        final String pic;       // "side x y size", or nothing
        final int wide, high, rows; // of the words
        final String slim;      // the same at the normal size (rows.cjs): "picture's side, what it is, its width, lined up, biggest letters, rows, extra, last word's colour, colour"
        D(String name, String family, String needs, String behind, String side, String words, String pic, String extra, String move, String slim) { this.slim = slim; this.name = name; this.family = family; this.needs = needs; this.behind = behind; this.side = side; this.words = words; this.pic = pic; this.extra = extra; this.move = move; String[] w = words.split(" "); wide = Integer.parseInt(w[3]); high = Integer.parseInt(w[4]); rows = Integer.parseInt(w[7]); }
    }
    static final D[] ALL = {
        new D("lt_right", "lit", "L", "white", "e", "s 20 12 168 104 m 26 3 #1d2433 - #6b7690 s", "e 66 62 0.96", "", "", "e thing 50 s 22 2 - - -"),
        new D("lt_left", "lit", "L", "cream", "s", "e 18 12 168 104 m 26 3 #1d2433 - #8a6a4c s", "s 66 62 0.96", "", "", "s thing 50 s 22 2 - #ff7a1f -"),
        new D("lt_top", "lit", "L", "white", "e", "c 0 80 276 38 m 22 1 #1d2433 - #6b7690 c", "c 0 41 0.62", "", "", "s thing 46 s 23 2 - #1499e0 -"),
        new D("lt_huge", "lit", "L", "white", "e", "s 20 12 134 104 b 25 3 #1d2433 #f2711f #6b7690 s", "e 78 0 2", "", "", "e thing 54 s 22 2 - #ff7a1f -"),
        new D("blocks", "three", "-", "blocks", "e", "s 20 12 142 104 m 27 3 #1d2433 - #6b7690 s", "", "", "", "e own 45 s 22 2 - - -"),
        new D("orbs", "three", "-", "orbs", "e", "s 20 12 130 104 m 27 3 #1d2433 - #6b7690 s", "", "", "pop", "s own 76 s 22 2 - - -"),
        new D("tiles", "three", "-", "tiles", "e", "s 20 12 114 104 m 26 3 #1d2433 - #6b7690 s", "", "", "", "e own 81 s 22 2 - - -"),
        new D("arch", "three", "-", "arch", "e", "s 20 12 142 104 m 27 3 #1d2433 - #6b7690 s", "", "", "", "e own 51 s 22 2 - #ff7a1f -"),
        new D("discs", "three", "-", "discs", "e", "s 20 12 134 104 m 27 3 #1d2433 - #6b7690 s", "", "", "", "s own 45 s 22 2 - - -"),
        new D("slab", "three", "-", "white", "e", "c 0 24 224 62 m 27 2 #ffffff - #ffe3cf c", "", "slab", "pop", "- - 0 s 20 2 slab - -"),
        new D("ring", "three", "R", "white", "e", "e 16 14 168 100 m 23 3 #1d2433 - #6b7690 s", "", "ring", "", "- - 0 s 21 2 ring - -"),
        new D("num3d", "number", "#", "white", "e", "c 0 88 276 32 m 19 1 #1d2433 - #6b7690 c", "", "num3d", "pop", "- - 0 s 21 2 num3d - -"),
        new D("numcut", "number", "#", "ink", "e", "s 20 20 138 90 b 27 3 #ffffff - #aab6d6 s", "", "numcut", "", "- - 0 s 21 2 numend - -"),
        new D("numbig", "number", "#", "orange", "e", "e 18 14 134 100 m 24 3 #ffffff #7c3208 #ffe7d6 s", "", "numbig", "", "- - 0 s 21 2 numbig - -"),
        new D("grid", "number", "G", "cream", "e", "s 20 76 272 42 m 20 1 #5a2a0c - #a06a40 s", "", "grid", "", "- - 0 s 18 1 grid - -"),
        new D("date", "number", "-", "sky", "s", "e 18 12 170 104 m 25 3 #1d2433 - #4f6b82 s", "", "date", "", "- - 0 s 21 2 date - -"),
        new D("sayorange", "words", "-", "orange", "e", "c 0 12 280 104 m 48 2 #ffffff #7c3208 #ffe7d6 c", "", "caps", "pop", "- - 0 c 27 2 caps - #ff7a1f"),
        new D("sayink", "words", "-", "ink", "e", "s 20 14 272 100 b 42 2 #ffffff #ff8c42 #8e9bbd s", "", "", "", "- - 0 s 27 2 - #ff7a1f -"),
        new D("saysnow", "words", "-", "snow", "e", "s 20 12 272 104 m 42 2 #1d2433 #f2711f #6b7690 s", "", "", "", "- - 0 s 27 2 - #1499e0 -"),
        new D("sayyellow", "words", "-", "yellow", "e", "e 20 14 272 100 b 42 2 #1d2433 - #6b4f00 e", "", "", "pop", "- - 0 s 25 2 mark - -"),
        new D("sayblue", "words", "-", "blue", "e", "s 20 14 272 100 t 40 2 #ffffff #ffe06b #dff3ff s", "", "", "", "- - 0 s 27 2 - - #1499e0"),
        new D("sayunder", "words", "-", "snow", "e", "c 0 12 272 88 m 34 2 #1d2433 - #6b7690 c", "", "under", "", "- - 0 s 25 1 under - -"),
        new D("sayecho", "words", "-", "violet", "e", "c 0 44 290 40 m 36 1 #ffffff - #ffffff c", "", "echo", "", "- - 0 c 26 1 echo - #7a4ce6"),
        new D("viewtop", "view", "V", "", "", "s 20 14 190 100 t 24 3 #ffffff - #ffffff s", "", "glow", "", "e tile 76 s 22 2 - - -"),
        new D("viewlow", "view", "V", "", "", "s 20 14 200 100 b 24 3 #ffffff - #ffffff s", "", "glow", "", "e win 48 s 22 2 - - -"),
        new D("viewflip", "view", "U", "", "", "e 20 14 190 100 t 24 3 #ffffff - #ffffff e", "", "glow", "", "s tile 76 s 22 2 - - -"),
        new D("viewflop", "view", "U", "", "", "e 20 14 200 100 b 24 3 #ffffff - #ffffff e", "", "glow", "", "s moon 48 s 22 2 - - -"),
        new D("meshday", "light", "-", "meshday", "e", "c 0 12 270 104 m 34 2 #ffffff - #ffffff c", "", "", "rise", "- - 0 c 27 2 - - #1499e0,#8b5cf6"),
        new D("meshsun", "light", "-", "meshsun", "e", "s 20 14 240 100 b 32 2 #ffffff - #ffffff s", "", "", "", "- - 0 s 27 2 - - #ff5a6a,#ffa800"),
        new D("meshnight", "light", "-", "meshnight", "e", "e 20 14 240 100 t 32 2 #ffffff - #ffffff e", "", "", "rise", "- - 0 s 27 2 - - #5b5bf0,#ff7a45"),
        new D("meshmilk", "light", "-", "meshmilk", "e", "c 0 12 270 104 m 32 2 #1d2433 - #5b6272 c", "", "", "", "- - 0 c 27 2 - - #f0629a,#ff9a3c"),
        new D("shapes", "flat", "-", "shapes", "e", "s 20 12 122 104 m 25 3 #ffffff - #ffffff s", "", "", "", "e own 76 s 22 2 - - -"),
        new D("sunrise", "flat", "-", "sunrise", "e", "s 18 12 146 104 t 25 3 #6b2f08 - #a8622c s", "", "", "", "e own 82 s 22 2 - - -"),
        new D("stairs", "flat", "-", "stairs", "e", "s 20 12 142 104 m 25 3 #ffffff - #ffffff s", "", "", "", "s own 76 s 22 2 - - -"),
        new D("blooms", "flat", "-", "blooms", "e", "s 20 12 124 104 b 25 3 #ffffff #ffc800 #ffffff s", "", "", "", "e own 65 s 22 2 - #7a4ce6 -"),
        new D("pulse", "flat", "-", "pulse", "e", "s 20 14 180 54 t 20 2 #ffffff - #ffffff s", "", "", "", "e own 83 s 22 2 - #7a4ce6 -"),
        new D("way", "flat", "-", "way", "e", "s 20 14 196 66 t 24 2 #ffffff - #ffffff s", "", "", "", "e own 66 s 22 2 - #ff7a1f -"),
        new D("ticks", "flat", "-", "ticks", "e", "s 32 36 200 56 m 20 1 #c2500f - #a8622c s", "", "pill", "pop", "- - 0 s 23 2 tick - -"),
        new D("dots", "flat", "-", "dots", "e", "s 20 12 126 104 m 26 3 #ffffff - #ffffff s", "", "", "", "e own 61 s 22 2 - - -"),
        new D("waves", "flat", "-", "waves", "e", "s 20 12 250 42 t 24 1 #ffffff - #ffffff s", "", "", "", "s own 76 s 22 2 - - -"),
        new D("says", "noto", "F", "sky", "s", "s 130 24 160 80 m 21 3 #1d2433 #1480c4 #4f6b82 s", "s 60 64 0.9", "bubble", "", "s thing 50 s 18 2 bubble #1499e0 -"),
        new D("saysr", "noto", "F", "cream", "e", "e 130 24 160 80 m 21 3 #1d2433 #f2711f #8a6a4c s", "e 60 64 0.9", "bubbler", "", "e thing 50 s 18 2 bubble #ff7a1f -"),
        new D("peeks", "noto", "F", "meshsun", "e", "s 20 12 120 104 m 24 3 #ffffff - #ffffff s", "e 78 0 2", "", "", "e thing 56 s 22 2 - - -"),
        new D("page", "paper", "-", "lines", "s", "s 84 57 212 44 m 22 1 #1d2433 - #6b7690 s", "", "page", "", "- - 0 s 19 1 page - -"),
        new D("note", "paper", "-", "blue", "e", "c 0 24 180 78 m 23 3 #5a4300 - #8a6c10 c", "", "note", "pop", "- - 0 c 18 2 note - -"),
        new D("chat", "paper", "-", "snow", "e", "e 32 66 210 40 m 19 1 #ffffff - #ffffff e", "", "chat", "rise", "- - 0 e 14.5 1 chat - -"),
        new D("onright", "thing", "T", "", "", "s 20 14 170 100 b 24 3 #ffffff - #ffffff s", "e 64 62 0.98", "glow", "", "e thing 52 s 22 2 - #7a4ce6 -"),
        new D("onleft", "thing", "T", "", "", "e 18 14 166 100 m 24 3 #ffffff - #ffffff s", "s 66 62 0.98", "glow", "", "s thing 52 s 22 2 - - -"),
        new D("ontop", "thing", "T", "", "", "c 0 80 280 38 m 22 1 #ffffff - #ffffff c", "c 0 41 0.62", "glow", "", "s thing 48 s 23 2 - #f2554a -"),
        new D("onhuge", "thing", "T", "", "", "s 20 14 134 100 m 24 3 #ffffff - #ffffff s", "e 78 0 2", "glow", "", "e thing 56 s 22 2 - - -"),
        new D("lockring", "clock", "C", "", "", "s 20 78 170 34 m 18 2 #ffffff - #ffffff s", "e 64 62 0.98", "glow", "", "- - 0 s 17 2 clock - -"),
        new D("lockink", "clock", "C", "ink", "e", "c 0 80 276 30 m 18 1 #ffb27a - #ffb27a c", "", "", "", "- - 0 s 17 2 clock - -"),
        new D("lockorange", "clock", "C", "orange", "e", "e 20 78 250 34 m 18 1 #7c3208 - #7c3208 e", "", "", "", "- - 0 s 17 2 clock - -"),
        new D("week", "number", "K", "", "", "s 20 66 272 50 m 24 1 #ffffff - #ffffff s", "", "glow", "", "- - 0 s 19 1 week - -")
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
