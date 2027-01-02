package com.anmoljha.ultradian;

/** The designs of the notifications (tools/notify-art/designs.cjs explains each part). Written by tools/notify-art/render.cjs, not by hand */
final class NotoDesigns {
    private NotoDesigns() {}

    static final class D {
        final String name, family, needs, behind, side, extra, move;
        final String words;     // "side x y width height up/down letters rows colour last small lined-up"
        final String pic;       // "side x y size", or nothing
        final int wide, high, rows; // of the words
        final String row;       // how it's laid out at its normal size in the list (NotoRow)
        D(String name, String family, String needs, String behind, String side, String words, String pic, String extra, String move, String row) { this.row = row; this.name = name; this.family = family; this.needs = needs; this.behind = behind; this.side = side; this.words = words; this.pic = pic; this.extra = extra; this.move = move; String[] w = words.split(" "); wide = Integer.parseInt(w[3]); high = Integer.parseInt(w[4]); rows = Integer.parseInt(w[7]); }
    }
    static final D[] ALL = {
        new D("lt_right", "lit", "L", "white", "e", "s 20 12 168 104 m 26 3 #1d2433 - #6b7690 s", "e 66 62 0.96", "", "", "side e"),
        new D("lt_left", "lit", "L", "cream", "s", "e 18 12 168 104 m 26 3 #1d2433 - #8a6a4c s", "s 66 62 0.96", "", "", "side s"),
        new D("lt_top", "lit", "L", "white", "e", "c 0 80 276 38 m 22 1 #1d2433 - #6b7690 c", "c 0 41 0.62", "", "", "stand"),
        new D("lt_huge", "lit", "L", "white", "e", "s 20 12 134 104 b 25 3 #1d2433 #f2711f #6b7690 s", "e 78 0 2", "", "", "huge e"),
        new D("blocks", "three", "-", "blocks", "e", "s 20 12 142 104 m 27 3 #1d2433 - #6b7690 s", "", "", "", "climb"),
        new D("orbs", "three", "-", "orbs", "e", "s 20 12 130 104 m 27 3 #1d2433 - #6b7690 s", "", "", "pop", "balls"),
        new D("tiles", "three", "-", "tiles", "e", "s 20 12 114 104 m 26 3 #1d2433 - #6b7690 s", "", "", "", "keys"),
        new D("arch", "three", "-", "arch", "e", "s 20 12 142 104 m 27 3 #1d2433 - #6b7690 s", "", "", "", "letter"),
        new D("discs", "three", "-", "discs", "e", "s 20 12 134 104 m 27 3 #1d2433 - #6b7690 s", "", "", "", "stack"),
        new D("slab", "three", "-", "white", "e", "c 0 24 224 62 m 27 2 #ffffff - #ffe3cf c", "", "slab", "pop", "slab"),
        new D("ring", "three", "R", "white", "e", "e 16 14 168 100 m 23 3 #1d2433 - #6b7690 s", "", "ring", "", "lamps"),
        new D("num3d", "number", "#", "white", "e", "c 0 88 276 32 m 19 1 #1d2433 - #6b7690 c", "", "num3d", "pop", "num s"),
        new D("numcut", "number", "#", "ink", "e", "s 20 20 138 90 b 27 3 #ffffff - #aab6d6 s", "", "numcut", "", "num e"),
        new D("numbig", "number", "#", "orange", "e", "e 18 14 134 100 m 24 3 #ffffff #7c3208 #ffe7d6 s", "", "numbig", "", "numtext"),
        new D("grid", "number", "G", "cream", "e", "s 20 76 272 42 m 20 1 #5a2a0c - #a06a40 s", "", "grid", "", "cubes"),
        new D("date", "number", "-", "sky", "s", "e 18 12 170 104 m 25 3 #1d2433 - #4f6b82 s", "", "date", "", "date"),
        new D("sayorange", "words", "-", "orange", "e", "c 0 12 280 104 m 48 2 #ffffff #7c3208 #ffe7d6 c", "", "caps", "pop", "thick"),
        new D("sayink", "words", "-", "ink", "e", "s 20 14 272 100 b 42 2 #ffffff #ff8c42 #8e9bbd s", "", "", "", "plainbig"),
        new D("saysnow", "words", "-", "snow", "e", "s 20 12 272 104 m 42 2 #1d2433 #f2711f #6b7690 s", "", "", "", "big"),
        new D("sayyellow", "words", "-", "yellow", "e", "e 20 14 272 100 b 42 2 #1d2433 - #6b4f00 e", "", "", "pop", "mark"),
        new D("sayblue", "words", "-", "blue", "e", "s 20 14 272 100 t 40 2 #ffffff #ffe06b #dff3ff s", "", "", "", "lean"),
        new D("sayunder", "words", "-", "snow", "e", "c 0 12 272 88 m 34 2 #1d2433 - #6b7690 c", "", "under", "", "under"),
        new D("sayecho", "words", "-", "violet", "e", "c 0 44 290 40 m 36 1 #ffffff - #ffffff c", "", "echo", "", "echo"),
        new D("viewtop", "view", "V", "", "", "s 20 14 190 100 t 24 3 #ffffff - #ffffff s", "", "glow", "", "side e"),
        new D("viewlow", "view", "V", "", "", "s 20 14 200 100 b 24 3 #ffffff - #ffffff s", "", "glow", "", "floor view"),
        new D("viewflip", "view", "U", "", "", "e 20 14 190 100 t 24 3 #ffffff - #ffffff e", "", "glow", "", "huge s"),
        new D("viewflop", "view", "U", "", "", "e 20 14 200 100 b 24 3 #ffffff - #ffffff e", "", "glow", "", "mid"),
        new D("meshday", "light", "-", "meshday", "e", "c 0 12 270 104 m 34 2 #ffffff - #ffffff c", "", "", "rise", "curve"),
        new D("meshsun", "light", "-", "meshsun", "e", "s 20 14 240 100 b 32 2 #ffffff - #ffffff s", "", "", "", "fade s"),
        new D("meshnight", "light", "-", "meshnight", "e", "e 20 14 240 100 t 32 2 #ffffff - #ffffff e", "", "", "rise", "wave"),
        new D("meshmilk", "light", "-", "meshmilk", "e", "c 0 12 270 104 m 32 2 #1d2433 - #5b6272 c", "", "", "", "fade c"),
        new D("shapes", "flat", "-", "shapes", "e", "s 20 12 122 104 m 25 3 #ffffff - #ffffff s", "", "", "", "floor w_balls"),
        new D("sunrise", "flat", "-", "sunrise", "e", "s 18 12 146 104 t 25 3 #6b2f08 - #a8622c s", "", "", "", "sunny"),
        new D("stairs", "flat", "-", "stairs", "e", "s 20 12 142 104 m 25 3 #ffffff - #ffffff s", "", "", "", "floor w_steps"),
        new D("blooms", "flat", "-", "blooms", "e", "s 20 12 124 104 b 25 3 #ffffff #ffc800 #ffffff s", "", "", "", "floor w_flowers"),
        new D("pulse", "flat", "-", "pulse", "e", "s 20 14 180 54 t 20 2 #ffffff - #ffffff s", "", "", "", "path"),
        new D("way", "flat", "-", "way", "e", "s 20 14 196 66 t 24 2 #ffffff - #ffffff s", "", "", "", "floor w_domino"),
        new D("ticks", "flat", "-", "ticks", "e", "s 32 36 200 56 m 20 1 #c2500f - #a8622c s", "", "pill", "pop", "dot tick"),
        new D("dots", "flat", "-", "dots", "e", "s 20 12 126 104 m 26 3 #ffffff - #ffffff s", "", "", "", "floor w_trees"),
        new D("waves", "flat", "-", "waves", "e", "s 20 12 250 42 t 24 1 #ffffff - #ffffff s", "", "", "", "floor w_sea"),
        new D("says", "noto", "F", "sky", "s", "s 130 24 160 80 m 21 3 #1d2433 #1480c4 #4f6b82 s", "s 60 64 0.9", "bubble", "", "talk s"),
        new D("saysr", "noto", "F", "cream", "e", "e 130 24 160 80 m 21 3 #1d2433 #f2711f #8a6a4c s", "e 60 64 0.9", "bubbler", "", "talk e"),
        new D("peeks", "noto", "F", "meshsun", "e", "s 20 12 120 104 m 24 3 #ffffff - #ffffff s", "e 78 0 2", "", "", "huge e"),
        new D("page", "paper", "-", "lines", "s", "s 84 57 212 44 m 22 1 #1d2433 - #6b7690 s", "", "page", "", "page"),
        new D("note", "paper", "-", "blue", "e", "c 0 24 180 78 m 23 3 #5a4300 - #8a6c10 c", "", "note", "pop", "note"),
        new D("chat", "paper", "-", "snow", "e", "e 32 66 210 40 m 19 1 #ffffff - #ffffff e", "", "chat", "rise", "chat"),
        new D("onright", "thing", "T", "", "", "s 20 14 170 100 b 24 3 #ffffff - #ffffff s", "e 64 62 0.98", "glow", "", "dot"),
        new D("onleft", "thing", "T", "", "", "e 18 14 166 100 m 24 3 #ffffff - #ffffff s", "s 66 62 0.98", "glow", "", "trio"),
        new D("ontop", "thing", "T", "", "", "c 0 80 280 38 m 22 1 #ffffff - #ffffff c", "c 0 41 0.62", "glow", "", "mid"),
        new D("onhuge", "thing", "T", "", "", "s 20 14 134 100 m 24 3 #ffffff - #ffffff s", "e 78 0 2", "glow", "", "huge s"),
        new D("lockring", "clock", "C", "", "", "s 20 78 170 34 m 18 2 #ffffff - #ffffff s", "e 64 62 0.98", "glow", "", "clock ring"),
        new D("lockink", "clock", "C", "ink", "e", "c 0 80 276 30 m 18 1 #ffb27a - #ffb27a c", "", "", "", "clock bar"),
        new D("lockorange", "clock", "C", "orange", "e", "e 20 78 250 34 m 18 1 #7c3208 - #7c3208 e", "", "", "", "clock thing"),
        new D("week", "number", "K", "", "", "s 20 66 272 50 m 24 1 #ffffff - #ffffff s", "", "glow", "", "week")
    };
    static D of(String name) {
        for (D d : ALL) if (d.name.equals(name)) return d;
        return null;
    }
    /** What you'd say instead: crossed out, or answered */
    static final String[] LATER = {"Later.", "Tomorrow.", "Someday.", "Maybe.", "Not now.", "In a minute.", "Next week."}, PUT_OFF = {"I’ll do it later", "Maybe tomorrow?", "Not in the mood", "Just 5 more minutes", "I’m a bit tired"};
}
