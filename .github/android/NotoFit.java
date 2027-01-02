package com.anmoljha.ultradian;

/** Which words fit which layout of the list (NotoRow). No Android in here: NotoNudge picks with it, and that's tested on its own */
final class NotoFit {
    private NotoFit() {}

    /** Can this layout carry these words? One that can't is never picked, and would fall back to a simple one */
    static boolean suits(String row, String head, String sub) {
        String how = row.split(" ")[0], all = join(head, sub);
        int n = all.length(), words = all.split(" ").length;
        boolean plain = all.matches("[\\x20-\\x7E’…–—]+"); // (letters that may stand alone)
        switch (how) {
            case "keys": return sub.isEmpty() && plain && head.matches("[A-Za-z ]+[.!?]?") && n >= 4 && n <= 12;
            case "letter": return sub.isEmpty() && plain && n <= 20 && head.substring(0, n - 1).matches("(?s).*[Oo].*");
            case "climb": return words >= 3 && n <= 32 && longest(all) <= 9;
            case "stack": return n >= 12 && n <= 44 && words >= 3;
            case "stand": return sub.isEmpty() && n <= 20;
            case "dot": return sub.isEmpty() && n <= 17;
            case "thick": return sub.isEmpty() && n <= 20;
            case "lean": return sub.isEmpty() && plain && words >= 2 && n <= 18 && !head.endsWith("…");
            case "curve": return sub.isEmpty() && plain && n <= 24;
            case "wave": return sub.isEmpty() && plain && n <= 20;
            case "mid": return n <= 34 && words >= 2 && longest(all) <= 10;
            case "balls": case "trio": return sub.isEmpty() && n <= 26;
            case "echo": return sub.isEmpty() && n <= 20;
            case "under": case "mark": return sub.isEmpty() && n <= 26;
            case "chat": return sub.isEmpty() && excuse(head) != null;
            case "page": return sub.isEmpty() && n <= 28 && head.matches("(Do|Show|Start|Just|Make|Finish|Pick|Keep|One habit|One good) .*") && !head.contains("?"); // (to do: what comes instead of "later")
            case "floor": return n <= (row.endsWith("w_balls") || row.endsWith("w_trees") ? 24 : 36);
            case "path": case "cubes": case "week": case "lamps": return n <= 34;
            default: return true;
        }
    }
    private static final String[][] SAID = {
        {"I’ll do it later", "Do it now, not later.", "Do it now, then relax.", "One habit before the couch.", "Start now and be done early.", "You said you would."},
        {"Maybe tomorrow?", "Don’t skip today.", "Make today count.", "Keep your promise to yourself.", "Show up today."},
        {"Not in the mood", "Just start. It gets easier.", "You won’t regret doing it.", "Just start.", "You’ve done harder things.", "Don’t overthink it. Just start."},
        {"Just 5 more minutes", "Your feed can wait.", "Scroll later. Habit first.", "One habit before you scroll."},
        {"I’m a bit tired", "You’ll feel better after it.", "Start small.", "Show up today. That’s enough.", "Small steps, every day."},
        {"I don’t have time", "Got 5 minutes? Do one habit.", "Small habits, big changes.", "Good time for one habit."},
        {"I can’t do it perfectly", "Done is better than perfect.", "Aim small. Do it daily.", "Slow and steady wins."},
        {"It’s too late today", "There’s still plenty of time.", "The evening is still yours."}};
    /** What someone said that this line is an answer to; null = it answers nothing */
    static String excuse(String line) {
        for (String[] s : SAID) for (int i = 1; i < s.length; i++) if (s[i].equals(line)) return s[0];
        return null;
    }
    private static int longest(String t) { int m = 0; for (String w : t.split(" ")) m = Math.max(m, w.length()); return m; }
    static String join(String head, String sub) { return sub.isEmpty() ? head : head + (Character.isLowerCase(sub.charAt(0)) || head.matches(".*[.?!…]") ? " " : ". ") + sub; }
}
