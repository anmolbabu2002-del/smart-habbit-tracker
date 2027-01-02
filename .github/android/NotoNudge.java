package com.anmoljha.ultradian;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;

/**
 * What a notification says and shows: one habit, one short line, one quiet picture. Nothing anyone would mind others
 * seeing. It knows how you're doing (all counted on this phone, never sent): the streak, the last seven days, this week
 * against the last one, when a habit is mostly done, the weekday it slips, and the app you're in right now.
 *   - a group of lines is only in the running when it's true for you right now (a streak line needs a streak)
 *   - inside a group it's luck which line comes, but never one you saw lately
 *   - the groups you act on (a habit ticked within two hours) come more often
 * The tone: short, calm, sure of you. No blame, no exclamation marks, no slang that gets old.
 * No Android in here. Tested in every situation: test/NotoNudgeTest.java
 */
final class NotoNudge extends NotoDay {
    enum Slot { START, MID, EVE, SOON, LOCKED, LAST, SAVER, AWAY, EMPTY, FIX, OWN, MISSED }

    static final class Msg {
        final String id, key, scene, title, text;
        final double extra;   // how special the moment is: rare ones win over the everyday lines
        Msg(String id, String key, String scene, String title, String text, double extra) { this.id = id; this.key = key; this.scene = scene; this.title = title; this.text = text; this.extra = extra; }
    }
    /** What's known about a group or a line: the day it last went out, how often, and how often a habit followed */
    static final class Log { int last = -999, sent, won; }

    long today;                                       // days since 1970
    final Map<String, Log> log = new HashMap<>();
    private List<Msg> out;
    private String about = "";                        // what the card is about: the habit

    static final int LONGEST = 36;                    // letters in a line: two short rows at most
    static final int[] ROUND = {10, 25, 50, 75, 100, 150, 200, 250, 300, 365, 400, 500, 600, 700, 730, 800, 900, 1000};
    private static final int[] BIG = {7, 14, 21, 30, 50, 60, 75, 100, 150, 200, 250, 300, 365, 500, 730, 1000};
    private static final String[] DAYS = {"Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"};

    /** A name as it may be seen by whoever sits next to you: a few habits are nobody else's business */
    static String discreet(String name) {
        String n = " " + (name == null ? "" : name.toLowerCase(java.util.Locale.ROOT).replaceAll("[^a-z0-9]+", " ").trim()) + " ";
        return n.matches(".* (porn\\w*|nofap|no fap|fap\\w*|masturbat\\w*|sex\\w*|smok\\w*|cigarette\\w*|vap(e|es|ing)|nicotine|weed|drugs?|alcohol|beer|booze|sober|sobriety|drinking|gambl\\w*|betting|therap\\w*|antidepress\\w*|pills?|meds?|medication|medicine|lose weight|weigh( in| myself)?|calories|diet|anxiety|depress\\w*) .*") ? "Your habit" : NotoLine.name(name);
    }

    /** The sky of this hour, behind the everyday lines */
    String sky() { return now < 11 * 60 + 30 ? "dawn" : now < 16 * 60 + 30 ? "day" : now < 20 * 60 ? "dusk" : "night"; }

    /** A group of lines, split by |. Only those that fit on the card once their numbers are in */
    private void say(boolean fits, String id, String scene, double extra, String lines) {
        if (!fits) return;
        int i = 0;
        for (String l : lines.split("\\|")) {
            String t = fill(l.trim());
            if (t.length() <= LONGEST) out.add(new Msg(id, id + "." + i, scene, t, about, extra));
            i++;
        }
    }
    private String fill(String l) {
        if (l.indexOf('{') < 0) return l;
        return l.replace("{s}", "" + streak).replace("{s1}", "" + (streak + 1)).replace("{best}", "" + best).replace("{done}", "" + done).replace("{done1}", "" + (done + 1))
            .replace("{n}", "" + left()).replace("{total}", "" + total).replace("{votes}", "" + votes).replace("{r}", "" + (votes + 1)).replace("{who}", who).replace("{Who}", who.isEmpty() ? "" : Character.toUpperCase(who.charAt(0)) + who.substring(1))
            .replace("{app}", app).replace("{peak}", peak).replace("{pd}", "" + peakDays).replace("{day}", DAYS[weekday]).replace("{lock}", NotoLine.clock(lockFrom)).replace("{p}", "" + perfect())
            .replace("{now}", "" + paceNow).replace("{was}", "" + paceWas).replace("{l7}", "" + last7).replace("{more}", "" + (weekGoal - weekDone)).replace("{it}", about);
    }
    /** Lines with words of their own under them (no habit to tick) */
    private void tell(boolean fits, String id, String scene, String title, String text, double extra) {
        if (fits) out.add(new Msg(id, id, scene, title, text, extra));
    }

    /** Time for "just 2 minutes" (when: NotoDay.small), and not said yet today */
    private boolean gentle() {
        Log l = log.get("two");
        return !two.isEmpty() && (l == null || l.last != today);
    }

    /** Every line that's true right now */
    List<Msg> fitting(Slot slot) {
        out = new ArrayList<>();
        int n = left();
        boolean one = n == 1, fresh = done == 0, open = quiet == 0 && !cryo;
        about = discreet(first);
        if (slot == Slot.EMPTY) {
            tell(true, "empty.pick", "page", "Pick one small habit.", "I’ll remind you every day.", 0);
            tell(true, "empty.page", "page", "Your page is still empty.", "What’s worth doing every day?", 0);
            tell(true, "empty.tiny", "path", "Start smaller than you think.", "One habit. A few minutes a day.", 0);
            return out;
        }
        if (slot == Slot.FIX) { // a phone setting is off: what it's good for, never a telling-off
            String on = "Turn on “" + offName + "”";
            boolean guard = !offName.startsWith("Pop");
            tell(true, "f.paused", "switch", "Noto is paused.", on + " and I’m back.", 0);
            tell(true, "f.minute", "switch", "A minute for future you.", on + ". I do the rest.", 0);
            tell(true, "f.tap", "switch", off == 1 ? "One switch, that’s all." : off + " switches, that’s all.", off == 1 ? on + "." : on + " first.", 0);
            tell(guard, "f.gap", "ring", "Your focus has a gap.", on + " and it’s closed.", .05);
            tell(guard && lockOn, "f.guard", "ring", "I can’t hold your apps.", on + " and I will.", .05);
            tell(!guard, "f.quiet", "phone", "You might not hear me.", on + ", so no habit slips by.", .05);
            tell(streak >= 3, "f.streak", "flame", streak + " days worth guarding.", on + " to keep them safe.", .15);
            return out;
        }
        if (slot == Slot.AWAY) {
            say(true, "away", "path", 0, "Your spot is saved.|Still here. No rush.|One small thing. That’s all.|Come back with this one.|No catching up. Just today.|Today can be day one.|Pick it up where you like.|It’s been quiet. Start small.|Nothing to explain. Just begin.|The door’s open.");
            say(true, "away.noto", "noto", .1, "Hey. Good to see you.|Still got your page.|Saved you a seat.|Ready when you are.");
            return out;
        }
        if (slot == Slot.LOCKED) { // during Habit Lock
            say(one && !two.isEmpty(), "lk.two", "ring", 1, "2 minutes opens your apps.|Just 2 minutes. Then they open.");
            say(one, "lk.one", "ring", 0, "This opens your apps.|One thing, then your apps.|One habit from your apps.|Last one. Then it all opens.|Do this. Then scroll in peace.|This is the key.");
            say(!one, "lk.more", "ring", 0, "{n} to go, then your apps.|{n} things, then your apps.|{n} left. Start here.|First this. {n} in all.");
            return out;
        }
        if (slot == Slot.SOON) { // the countdown to the lock: what the big clock is for
            say(one, "so.one", "ring", 0, "until your apps lock|left to skip the lock|to keep your apps open");
            say(!one, "so.more", "ring", 0, "until your apps lock|left to beat the lock|for {n} habits, then no lock");
            return out;
        }
        if (slot == Slot.OWN) { // the time you chose for it
            say(true, "o.time", sky(), 0, "It’s time.|You picked this time.|Right on time.|Your time, your habit.|This is the slot you saved.|Now’s good.|As planned.|You planned this. Nice.|The moment you set aside.|On the dot.|Here we go.|Time for this one.");
            say(streak >= 3 && open, "o.run", "flame", 0, "It’s time. Day {s1}.|Right on time for day {s1}.|On the dot. {s} days strong.");
            return out;
        }
        if (slot == Slot.MISSED) { // its alarm rang and nobody answered
            say(true, "o.missed", "alarm", 0, "Still time for this.|The alarm gave up. You didn’t.|A little late still counts.|Missed the alarm. Not the habit.");
            return out;
        }
        boolean two2 = gentle();
        if (slot == Slot.SAVER) {
            boolean ending = streak >= 3 && ends && !cryo;
            say(ending, "x.ends", "flame", 0, "{s} days. Tonight decides.|Don’t let {s} days end here.|{s} days need you tonight.|Keep the flame. {s} days.|{s} days, one last push.|Still time to save {s} days.|{s} days end at midnight.|Make it {s1} before midnight.");
            if (ending && one && two2) { about = discreet(two); say(true, "two", "flame", .5, "2 minutes saves {s} days.|{s} days for 2 minutes.|2 minutes. {s} days safe."); }
            return out;
        }
        if (two2) { // a hard day: a small way in. At most once a day, whatever the slot
            about = discreet(two);
            say(true, "two", slot == Slot.LAST ? "night" : "spark", .6, "Just 2 minutes.|Give it 2 minutes.|2 minutes still counts.|Do the 2 minute version.|Start it. Stop after 2 minutes.|Low battery? 2 minutes.|2 minutes. Nobody’s timing it.|Too tired? 2 minutes is enough.|Small counts. 2 minutes.|The easy version: 2 minutes."
                + (lockOn && one && now < lockFrom && flex == 0 ? "|2 minutes, no lock today." : ""));
            about = discreet(first);
        }
        if (flex > 0) { free(slot); return out; }

        // ── how you're doing ──
        for (int r : ROUND) if (votes + 1 == r) say(true, "y.round", "gold", .7, "Number {r}. Today.|This one makes {r}.|{r} times. That’s real.|One more and it’s {r}.");
        for (int b : BIG) if (streak + 1 == b && open) say(true, "y.big", "gold", .65, "Today makes {s1} days.|Day {s1}. Enjoy this one.|{s1} days, if you finish this.|Tonight it says {s1}.");
        say(open && best >= 5 && streak == best, "y.record", "gold", .6, "Today is a new record.|{s1} days. Your longest ever.|New ground today.|Further than ever: day {s1}.|Beat your best today.");
        say(open && best >= 5 && streak == best - 1, "y.tie", "gold", .5, "One day from your best.|Level with your best today.|Your record is in reach.|{best} days was your best. Today: {s1}.");
        say(open && perfect() >= 3, "y.week", "week" + perfect(), .3, "{p} for {p} this week.|Clean week so far.|{p} perfect days. Keep it.|Perfect week, still alive.|{p} down. Don’t stop now.");
        say(paceWas >= 2 && paceNow > paceWas, "y.up", "path", .4, "Ahead of last week.|Better week than the last.|{now} done. Last week: {was}.|You’re trending up.|This week looks sharp.|Last week you, passed.");
        say(paceWas >= 3 && paceNow * 3 <= paceWas * 2 && !fresh, "y.back", "path", .3, "This is how a week turns.|The week is still fixable.|Turning it around. Next.");
        say(paceWas >= 3 && paceNow * 3 <= paceWas * 2 && fresh, "y.down", "path", .35, "Last week was stronger. Today?|Turn the week around.|The week is still fixable.|One good day changes the week.|Slow week. Good time for this.");
        say(last7 >= 6, "y.solid", "spark", .2, "{l7} of the last 7 days. Solid.|You barely miss this one.|This one’s automatic by now.|You’re good at this one.|{l7} out of 7. Keep the tone.");
        say(last7 >= 0 && last7 <= 2 && votes >= 3, "y.rare", "spark", .35, "This one’s been waiting.|Give this one some love.|The one you keep skipping.|This one needs you today.|Today, start with the hard one.|Overdue. In a good way.");
        say(!app.isEmpty() && slot != Slot.LAST, "y.app", "phone", .6, "{app} can wait.|First this. Then {app}.|{app} will still be there.|Earn your {app} time.|{app} after this.|Less {app}. More this.");
        say(weak && slot != Slot.EVE && slot != Slot.LAST, "y.weak", "path", .5, "{day}s are tricky. Go early.|Beat {day}.|{day}s slip. Not this one.|Your hardest day. Best win.|{day}? Handled.|Don’t let {day} win.");
        say(usualNow(), "y.usual", "ring", .35, "It’s that time.|Right on time.|You usually do this now.|Same time as always.|Your usual slot.|This is your hour.|Like clockwork.");
        say(!step.isEmpty() && step.length() <= LONGEST, "y.step", "spark", .15, step.replace("|", " "));
        say(!who.isEmpty(), "y.who", "spark", .1, "Be {who} today.|{Who} would.|One more vote for {who}.|That’s what {who} does.|Today you’re {who}.");

        boolean back = fresh && quiet >= 1, near = peakDays >= 1 && peakDays <= 4 && !peak.isEmpty() && !cryo;
        say(fresh && (back && quiet == 1 || slip) && !again(), "b.one", sky(), .4, "Yesterday is over.|Missed one. Not two.|New day. Same you.|Shake it off. Go.|Back on it.|One miss is nothing.|The comeback starts here.|Yesterday doesn’t get a vote.|Clean slate.|Right back in.");
        say(back && quiet >= 2, "b.more", "path", .4, "No catching up. Just today.|Easy way back in.|Start again, smaller.|Nothing to explain. Just start.|One is enough to be back.|Pick it back up.|Only today matters.|Back in, one step.");
        say(again() && fresh && slot != Slot.LAST, "r.one", "spark", .45, "Day 1. Clean.|Every run starts at one.|Round two.|Light it again.|Restart. No speech needed.|Fresh start. Same standard.|Start the next one.|Zero is just a start line.");
        say(again() && fresh && best >= 3, "r.best", "gold", .45, "You did {best} days. You know how.|{best} days wasn’t luck.|{best} once. Again.|You’ve been at {best}. Go back.|{best} is the number to beat.");
        say(again() && fresh && (slot == Slot.EVE || slot == Slot.LAST), "r.night", sky(), .45, "Day 1 is still open.|Tonight can be day 1.|Start the streak tonight.");

        // ── how far today is ──
        say(!fresh && one, "p.last", "spark", .4, "Last one.|One left. Finish it.|Bring it home.|This closes the day.|One more and the day is yours.|So close.|Final one. Then you’re free.|The last piece.|Close it out.|{done} of {total}. You know the rest.");
        say(!fresh && !one, "p.next", sky(), .15, "{done} down. Next.|{done} of {total}. Keep rolling.|You’re warm. Keep going.|Good pace. Next one.|Nice. Now this.|That’s {done}. Make it {done1}.|Momentum’s on your side.|Don’t cool down yet.|On to this one.|{n} to go. Start here.");
        say(near && peakDays == 1 && slot != Slot.LAST, "peak.one", "peak", .45, "Top of {peak} today.|{peak}. Last stretch.|Summit day.|The view is one day away.");
        say(near && peakDays > 1 && slot == Slot.START, "peak.near", "peak", .2, "{pd} days to the top.|{peak} is close.|You can see the top.|{pd} days to {peak}.");

        // ── the streak ──
        say(streak >= 2 && open, "k.run", "flame", .1, "Day {s1}. Let’s go.|{s} days deep.|{s} in a row. Make it {s1}.|Day {s1} is right there.|{s} straight. Keep walking.|{s} days of proof.|{s1} looks better than {s}.|You’re on a run. {s} days.|Don’t overthink day {s1}.|{s} days strong.|Keep it burning.|{s} days. Protect it.|Another day, another number.|One more on the board.");
        say(streak >= 14 && open, "k.hot", "flame", .1, "{s} days. That’s not luck.|Most people stop. You didn’t.|You make this look normal.|{s} days in. Unbothered.|At this point it’s just you.|Quietly at {s} days.|This is your normal now.|{s} days. Say less.");
        say(lockOn && now < lockFrom, "m.lock", "ring", .1, "Done before {lock}? No lock.|Beat the lock.|Keep your apps open today.|Finish early. Skip the lock.|Be done before {lock}.|No lock today. Your call.");
        say(slot == Slot.LAST && streak >= 1 && cryos > 0 && !cryo && !ends, "l.cryo", "ice", .1, "Keep your Cryo for later.|Do it. Save the Cryo.|No need to spend a Cryo.");
        say(slot == Slot.LAST && streak >= 3 && ends && !cryo, "l.streak", "flame", .3, "{s} days are on the line.|Keep {s} days alive.|Tonight makes it {s1}.|{s} days need this one.");

        // ── any day ──
        boolean am = now < 11 * 60 + 30;
        say(slot == Slot.START && am, "a.early", "dawn", 0, "Win the morning.|First move of the day.|Set the tone.|Start before the noise.|Before the world gets loud.|Own the first hour.|Quiet start. Strong day.|One good thing before noon.|Make today easy to be proud of.|Get this one in early.|Move first. Think later.|The day hasn’t started. You can.|Open strong.|Lead with this.|Good morning. This one first.|Start clean.|A good day starts small.|Handled before lunch.|Early looks good on you.|While it’s still quiet.");
        say(slot == Slot.START && weekday == 1, "a.monday", "dawn", .25, "New week. First mark.|Monday, handled.|Start the week ahead.|A clean new week.|Mondays set the pace.");
        say(weekday == 5 && slot != Slot.LAST, "a.friday", sky(), .12, "Finish the week clean.|Friday. End it well.|Then the weekend is yours.");
        say((weekday == 6 || weekday == 0) && slot != Slot.LAST, "a.weekend", sky(), .12, "Weekends count too.|Easy day. Still counts.|No rush. Just don’t skip.|Weekend mode, with this in it.|Slow day, good habit.");
        say(slot == Slot.MID, "a.mid", "day", 0, "Half the day is still yours.|Good time for a quick win.|Slip this in.|Beat the afternoon slump.|Take the afternoon back.|Reset. Then this.|Between two things? This fits.|Midday check. This one?|Still early enough to be early.|Make the afternoon count.|The day’s not done. Nor are you.|A good break looks like this.");
        say(slot == Slot.EVE, "a.eve", "dusk", 0, "The evening is still open.|End it on a high.|Still time. Plenty of it.|Before you get comfortable.|One thing before the couch.|Finish like you mean it.|Close the gap.|Make tonight easy. This first.|Then the evening is yours.|Golden hour. Use it.|Don’t carry it into the night.|Wrap it up well.");
        say(slot == Slot.LAST, "a.last", "night", 0, "Last call.|One thing before bed.|Close the day well.|Don’t leave it open.|Finish, then rest.|Sleep better on this.|Lights out after this.|A few quiet minutes.|End the day on your terms.|Still today. Just about.|Then you can switch off.|Do it now, rest easy.|The day has one more in it.|Tomorrow you says thanks.");
        say(slot == Slot.MID || slot == Slot.EVE, "a.scroll", "phone", .02, "Before you scroll.|The feed will wait.|Scroll later. This first.|Good timing. Phone’s in your hand.|Phone down. This first.|Be hard to distract.|Five minutes off the feed.|Your time. Not theirs.|Nothing new on there.|Put it to good use.");
        say(slot != Slot.LAST, "a.any", sky(), 0, "You said you would.|Keep your word.|Small thing. Big pattern.|You won’t regret this one.|Boring works.|Motivation is optional.|Not in the mood? Go anyway.|The mood comes after.|Quiet work.|Stack another one.|Proof over plans.|You know what to do.|Show up. That’s the trick.|Starting is most of it.|Make it look easy.|Consistency looks good on you.|Your turn.|No drama. Just this.|Do it for the you of tonight.|One more brick.|Less thinking. More doing.|Nobody’s watching. Do it anyway.|Keep it simple. Do this.|Future you is counting on this.|Be that person today.|It counts even when it’s messy.|Just begin. It gets easier.|Do it before you feel like it.|You’re closer than it feels.|Make the next minute count.|Choose the version that shows up.|Steady wins.");
        return out;
    }

    /** Nothing is due today, but a times-a-week habit could be done: an offer, without the hurry */
    private void free(Slot slot) {
        int more = weekGoal - weekDone;
        if (slot == Slot.LAST) return;
        say(again(), "r.any", "spark", .5, "Light it again today.|Nothing due. Start anyway.|A free day. Good day to restart.|Day 1, on your own terms.");
        say(again() && best >= 3, "r.best", "gold", .45, "You did {best} days. You know how.|{best} days wasn’t luck.|{best} once. Again.");
        say(true, "w.free", sky(), 0, "Get ahead of your week.|No pressure. Good day for it.|Bonus round.|Do it now, rest later.|Not due. Still worth it.|Free day. Your call.|Ahead feels good.|Make the week easier.|An easy win, if you want it.|Nothing’s due. Surprise yourself.");
        say(more >= 2, "w.more", "path", .15, "{more} more this week.|{more} to go this week. One today?|Make today one of {more}.|This week needs {more} more.");
        say(more == 1, "w.last", "spark", .4, "One more and the week is done.|Close the week today.|Last one for this week.|Finish the week early.");
        say(usualNow(), "y.usual", "ring", .35, "It’s that time.|Right on time.|You usually do this now.|Same time as always.");
        say(!step.isEmpty() && step.length() <= LONGEST, "y.step", "spark", .15, step.replace("|", " "));
        say(!app.isEmpty(), "y.app", "phone", .5, "{app} can wait.|First this. Then {app}.|{app} after this.");
        say(slot == Slot.EVE, "w.eve", "dusk", .1, "The evening is still open.|No rush. Nice way to end it.|A calm one for tonight.");
    }

    /** The one to send, or null when nothing fits. First what it's about, then, by luck, how it's said */
    Msg pick(Slot slot) {
        Map<String, List<Msg>> groups = new java.util.LinkedHashMap<>();
        for (Msg m : fitting(slot)) groups.computeIfAbsent(m.id, k -> new ArrayList<>()).add(m);
        Random luck = new Random(today * 7919 + slot.ordinal() * 131L + done * 17L);
        List<Msg> best = null;
        double top = -99;
        for (List<Msg> g : groups.values()) {
            Log l = log.get(g.get(0).id);
            double v = g.get(0).extra + luck.nextDouble() * .4;
            if (l != null) {
                v += ((l.won + 1.0) / (l.sent + 2.0) - .5) * .8;
                v -= (g.size() > 4 ? .6 : 1.1) * Math.pow(.6, Math.max(0, today - l.last)); // something else tomorrow; a small group rests longer
            }
            int rested = 999; // (days since its most rested line: nothing new to say, so let another group talk)
            for (Msg m : g) rested = (int) Math.max(rested == 999 ? -1 : rested, Math.min(998, today - seen(m)));
            if (rested < 21) v -= .7;
            if (v > top) { top = v; best = g; }
        }
        return best == null ? null : line(best, luck);
    }

    /** By luck, one that hasn't been seen for three weeks; else one of the half that has rested longest */
    private Msg line(List<Msg> g, Random luck) {
        List<Msg> l = new ArrayList<>(g);
        java.util.Collections.shuffle(l, luck);
        l.sort((a, b) -> Integer.compare(seen(a), seen(b)));
        int fresh = 0;
        for (Msg m : l) if (today - seen(m) >= 21) fresh++;
        return l.get(luck.nextInt(fresh > 0 ? fresh : (l.size() + 1) / 2));
    }
    private int seen(Msg m) { Log l = log.get(m.key); return l == null ? -999 : l.last; }

    /** It went out: the group and the line step back for a while */
    void sent(Msg m) {
        for (String k : m.key.equals(m.id) ? new String[] {m.id} : new String[] {m.id, m.key}) {
            Log l = log.computeIfAbsent(k, x -> new Log());
            l.last = (int) today;
            l.sent++;
        }
    }

    // ── after "Done" on the card ──

    private static final String[] YES = {"That’s one.", "Clean.", "Handled.", "Nice.", "Locked in.", "Just like that.", "Smooth.", "There it is.", "Easy.", "Good one.", "Counted.", "Respect.", "Look at you.", "On a roll.", "Knew it."};
    private static final String[] ALL = {"Day done.", "That’s the day.", "All clear.", "Nothing left. Enjoy it.", "The day is yours.", "Done and done.", "You’re free.", "Good day.", "Closed.", "See you tomorrow."};
    private static final String[] NEXT = {"Next up.", "And this one.", "Keep rolling.", "While you’re at it.", "Now this.", "One more?", "Still warm.", "Same energy."};

    /** What the card says right after a tick: the word, and how it stands */
    String[] ticked() {
        Random luck = new Random(today * 31 + done * 7L + now);
        boolean all = allDone || total > 0 && left() == 0 || total == 0;
        String title = (all && total > 0 ? ALL : YES)[luck.nextInt(all && total > 0 ? ALL.length : YES.length)];
        String text = !all ? left() + " to go" : total == 0 ? "A bonus for your week" : streak >= 2 ? streak + " days in a row" : total > 1 ? "All " + total + " done" : "Done for today";
        return new String[] {title, text};
    }
    /** The line above the next habit, once one is done */
    String next() { return left() == 1 && total > 1 ? "Last one." : NEXT[new Random(today * 13 + done * 5L + now).nextInt(NEXT.length)]; }

    // ── when ──

    /** The day's times (minutes) for habits without their own. usual: when you mostly do your first one, -1 = not known yet */
    static int[] times(boolean lockOn, int lockFrom, int usual) { return times(lockOn, lockFrom, usual, new int[0]); }
    /** all: when each habit is mostly done. The later ones move towards those, so they come when you would do it anyway */
    static int[] times(boolean lockOn, int lockFrom, int usual, int[] all) {
        int start = usual < 0 || usual > 12 * 60 ? 10 * 60 + 30 : Math.max(8 * 60, usual - 10);
        int eve = lockOn ? lockFrom - 30 : 18 * 60 + 30;          // with the lock: the countdown to it
        int mid = lockOn ? 13 * 60 : 14 * 60;
        if (eve < start + 180) start = Math.max(7 * 60, eve - 300); // an early lock: everything moves up
        int near = nearest(all, mid, start + 120, eve - 90);
        mid = Math.max(start + 90, Math.min(near >= 0 ? near : mid, eve - 90));
        if (!lockOn) { near = nearest(all, eve, Math.max(mid + 120, 16 * 60 + 30), 20 * 60); if (near >= 0) eve = near; }
        return new int[] {start, mid, eve};
    }
    /** The two extra ones while a phone setting is off: between 9:30 and 20:00, as far from the others as they go */
    static int[] fixTimes(int[] others) {
        int[] best = {11 * 60, 18 * 60}; int top = -1;
        for (int a = 9 * 60 + 30; a <= 16 * 60; a += 15) for (int b = a + 180; b <= 20 * 60; b += 15) {
            int gap = 999;
            for (int o : others) gap = Math.min(gap, Math.min(Math.abs(o - a), Math.abs(o - b)));
            if (gap > top) { top = gap; best = new int[] {a, b}; }
        }
        return best;
    }

    private static int nearest(int[] all, int to, int from, int until) {
        int best = -1;
        for (int u : all) { int t = u - 10; if (u >= 0 && t >= from && t <= until && (best < 0 || Math.abs(t - to) < Math.abs(best - to))) best = t; }
        return best;
    }

    /** One of the open habits to talk about: the one mostly done around now, else the one that slips today, else the first */
    static int choose(int now, int[] usual, boolean[] weak) {
        int at = -1;
        for (int i = 0; i < usual.length; i++) if (usual[i] >= 0 && Math.abs(usual[i] - now) <= 50 && (at < 0 || Math.abs(usual[i] - now) < Math.abs(usual[at] - now))) at = i;
        for (int i = 0; i < weak.length && at < 0; i++) if (weak[i]) at = i;
        return Math.max(0, at);
    }

    /** Only on nights a streak really ends */
    static final int SAVER_AT = 22 * 60 + 15;
}
