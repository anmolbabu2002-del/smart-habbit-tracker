package com.anmoljha.ultradian;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;

/**
 * What a notification says and shows: one line and one picture, about you and not about a list (that's the widget's job).
 * How it looks changes as much as what it says: the design comes by luck too, never one you just saw (design).
 * Once a day at most it suggests one habit, with its icon. Nothing anyone would mind others seeing. It knows how you're
 * doing (all counted on this phone, never sent): the streak, the last seven days, this week against the last one, when
 * a habit is mostly done, the weekday it slips, the mountain you're on, and the app you're in right now.
 *   - a group of lines is only in the running when it's true for you right now (a streak line needs a streak)
 *   - inside a group it's luck which line and which picture come, but never ones you saw lately
 *   - the groups you act on (a habit ticked within two hours) come more often
 *   - most are like any notification; the ones that matter most stay fixed for a while (fixed, stays)
 * The tone: short, calm, sure of you. No blame, no exclamation marks, no slang that gets old.
 * A line is written "big words~line @picture"; both extras are optional. Pictures: NotoScenes, made by tools/notify-art.
 * No Android in here. Tested in every situation: test/NotoNudgeTest.java
 */
final class NotoNudge extends NotoDay {
    enum Slot { START, MID, EVE, SOON, LOCKED, LAST, SAVER, AWAY, EMPTY, FIX, OWN, MISSED }

    static final class Msg {
        final String id, key, scene, big, title, text, design;
        final double extra;   // how special the moment is: rare ones win over the everyday lines
        final boolean habit;  // about one habit: title is its name, text the line, and its icon is the picture
        Msg(String id, String key, String scene, String big, String title, String text, double extra, boolean habit, String design) { this.id = id; this.key = key; this.scene = scene; this.big = big; this.title = title; this.text = text; this.extra = extra; this.habit = habit; this.design = design; }
        /** What's written big, and the small line under it ("" = none) */
        String head() { return big.isEmpty() ? title : big; }
        String sub() { return big.isEmpty() ? text : title; }
        String all() { return big.isEmpty() ? title : big + (Character.isUpperCase(title.charAt(0)) ? ". " : " ") + title; }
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

    private static final String[] MONTHS = {"January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"};

    /** A name as it may be seen by whoever sits next to you: a few habits are nobody else's business */
    static String discreet(String name) {
        String n = " " + (name == null ? "" : name.toLowerCase(java.util.Locale.ROOT).replaceAll("[^a-z0-9]+", " ").trim()) + " ";
        return n.matches(".* (porn\\w*|nofap|no fap|fap\\w*|masturbat\\w*|sex\\w*|smok\\w*|cigarette\\w*|vap(e|es|ing)|nicotine|weed|drugs?|alcohol|beer|booze|sober|sobriety|drinking|gambl\\w*|betting|therap\\w*|antidepress\\w*|pills?|meds?|medication|medicine|lose weight|weigh( in| myself)?|calories|diet|anxiety|depress\\w*|panic|adhd|ocd|suicid\\w*|self harm|insulin|hiv|pregnan\\w*|ovulat\\w*|fertility|rehab|detox|cocaine|heroin|marijuana|cannabis|ganja|wine|whiske?y|vodka|tobacco|gutkh?a|khaini|surti|churot|raksi|onlyfans|nsfw|hookups?) .*")
            || name != null && name.matches(".*(चुरोट|सुर्ती|रक्सी|जाँड|औषधि|सिगरेट|शराब|दवा|गुटखा|गाँजा|पोर्न|बियर).*") ? "Your habit" : NotoLine.name(name);
    }

    /** Words someone wrote for themselves: may they be seen too? */
    static boolean open(String words) { return !discreet(words).equals("Your habit"); }

    /** The view of this hour, behind the everyday lines */
    String sky() { return now < 11 * 60 + 30 ? "dawn,lake,pines,m" : now < 16 * 60 + 30 ? "day,dunes,pines,m,plane" : now < 20 * 60 ? "dusk,sea,city,dunes" : "night,aurora,lights,rain"; }

    /** A group of lines, split by |. Only those that fit on the card once their numbers are in */
    private void say(boolean fits, String id, String scene, double extra, String lines) { add(fits, id, scene, extra, lines, false); }
    /** The same, about the habit: its name and icon on the card, and the line under it */
    private void habit(boolean fits, String id, double extra, String lines) { add(fits && !about.isEmpty() && !about.equals("Your habit"), id, BEHIND, extra, lines, true); }
    private static final String BEHIND = "h_blue,h_orange,h_mint,h_purple,h_gold,h_red,h_night,h_forest,h_ember,h_ink";

    private void add(boolean fits, String id, String scene, double extra, String lines, boolean habit) {
        if (!fits) return;
        int i = 0;
        for (String l : lines.split("\\|")) {
            int at = l.lastIndexOf('@'), cut = l.indexOf('~');
            String own = at > 0 ? l.substring(at + 1).trim() : scene, big = cut > 0 ? fill(l.substring(0, cut).trim()) : "", t = fill((at > 0 ? l.substring(cut + 1, at) : l.substring(cut + 1)).trim());
            if (t.length() <= LONGEST && big.length() <= 10) out.add(new Msg(id, id + "." + i, own, big, habit ? about : t, habit ? t : "", extra, habit, ""));
            i++;
        }
    }
    private String fill(String l) {
        if (l.indexOf('{') < 0) return l;
        return l.replace("{s}", "" + streak).replace("{s1}", "" + (streak + 1)).replace("{best}", "" + best).replace("{done}", "" + done).replace("{done1}", "" + (done + 1))
            .replace("{n}", "" + left()).replace("{total}", "" + total).replace("{votes}", "" + votes).replace("{r}", "" + (votes + 1)).replace("{who}", who).replace("{Who}", who.isEmpty() ? "" : Character.toUpperCase(who.charAt(0)) + who.substring(1))
            .replace("{app}", app).replace("{peak}", peak).replace("{pd}", "" + peakDays).replace("{day}", DAYS[weekday]).replace("{lock}", NotoLine.clock(lockFrom)).replace("{p}", "" + perfect())
            .replace("{now}", "" + paceNow).replace("{was}", "" + paceWas).replace("{l7}", "" + last7).replace("{more}", "" + (weekGoal - weekDone)).replace("{it}", about)
            .replace("{lost}", "" + ended).replace("{d}", "" + (age + 1)).replace("{month}", month < 1 ? "" : MONTHS[month - 1]);
    }
    /** Lines with a sentence under them */
    private void tell(boolean fits, String id, String scene, String title, String text, double extra) {
        if (fits) out.add(new Msg(id, id, scene, "", title, text, extra, false, ""));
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
            tell(true, "empty.pick", "p_sprout", "Pick one small habit.", "I’ll remind you every day.", 0);
            tell(true, "empty.page", "page", "Your page is still empty.", "What’s worth doing every day?", 0);
            tell(true, "empty.tiny", "steps", "Start smaller than you think.", "A few minutes a day is plenty.", 0);
            tell(true, "empty.noto", "n_listen", "So, what’s it going to be?", "One habit. I’ll remember it for you.", 0);
            return out;
        }
        if (slot == Slot.FIX) { // a phone setting is off: what it's good for, never a telling-off
            String on = "Turn on “" + offName + "”";
            boolean guard = !offName.startsWith("Pop");
            tell(true, "f.paused", "n_sleepy", "Noto is paused.", on + " and I’m back.", 0);
            tell(true, "f.minute", "hour", "A minute for future you.", on + ". I do the rest.", 0);
            tell(true, "f.tap", "switch", off == 1 ? "One switch, that’s all." : off + " switches, that’s all.", off == 1 ? on + "." : on + " first.", 0);
            tell(guard, "f.gap", "i_target", "Your focus has a gap.", on + " and it’s closed.", .05);
            tell(guard && lockOn, "f.guard", "key", "I can’t hold your apps.", on + " and I will.", .05);
            tell(!guard, "f.quiet", "phone", "You might not hear me.", on + ", so nothing slips by.", .05);
            tell(streak >= 3, "f.streak", "flame", streak + " days worth guarding.", on + " to keep them safe.", .15);
            return out;
        }
        if (slot == Slot.AWAY) {
            say(true, "away", "p_lavender,p_bonsai,lake,pines,p_lotus", 0, "Your spot is saved.@i_home|Still here. No rush.|One small thing. That’s all.@p_sprout|No catching up. Just today.|Today can be day one.@i_sunrise|Pick it up where you like.@i_book|It’s been quiet. Start small.|Nothing to explain. Just begin.|The door’s open.@i_home|Seeds wait. So do I.@p_sprout");
            say(quiet >= 21, "away.long", "lake,i_home,p_sprout,pines,page", .25, "Everything’s where you left it.|The page kept your place.|It’s been a while. That’s okay.|Start from zero. Zero’s fine.@p_sprout|One tick and you’re back.@match");
            say(true, "away.noto", "n_hi,n_listen,n_wink", .1, "Hey. Good to see you.|Still got your page.|Saved you a seat.|Ready when you are.");
            return out;
        }
        if (slot == Slot.LOCKED) { // during Habit Lock
            say(one && !two.isEmpty(), "lk.two", "key", 1, "2 minutes opens your apps.|Just 2 minutes. Then they open.");
            say(one, "lk.one", "key,ring", 0, "One habit from your apps.|One thing, then your apps.|Last one. Then it all opens.|You’re holding the key.");
            say(!one, "lk.more", "key,ring", 0, "{n} to go, then your apps.|{n} things, then your apps.|{n} habits from your apps.");
            return out;
        }
        if (slot == Slot.SOON) { // the countdown to the lock: what the big clock is for
            say(one, "so.one", "ring", 0, "until your apps lock|left to skip the lock|to keep your apps open");
            say(!one, "so.more", "ring", 0, "until your apps lock|left to beat the lock|left to keep your apps");
            return out;
        }
        if (slot == Slot.OWN || slot == Slot.MISSED) {
            boolean late = slot == Slot.MISSED; // its alarm rang and nobody answered
            add(true, late ? "o.missed" : "o.time", late ? "h_ink,h_night" : BEHIND, 0, late ? "Still time for this.|The alarm gave up. You didn’t.|A little late still counts.|Missed the alarm. Not the habit."
                : "It’s time.|You picked this time.|Right on time.|Your time, your habit.|This is the slot you saved.|Now’s good.|As planned.|You planned this. Nice.|The moment you set aside.|On the dot.|Here we go.|Time for this one.", true);
            if (!late && streak >= 3 && open) add(true, "o.run", BEHIND, 0, "It’s time. Day {s1}.|Right on time for day {s1}.|On the dot. {s} days strong.", true);
            return out;
        }
        boolean two2 = gentle();
        if (slot == Slot.SAVER) {
            boolean ending = streak >= 3 && ends && !cryo;
            say(ending, "x.ends", "flame", 0, "{s} days~Tonight decides.|{s} days~Don’t let it end here.|{s} days~need you tonight.|{s} days~Keep the flame.|{s} days~One last push.|{s} days~Still time to save them.|{s} days~end at midnight.|Day {s1}~if you move before midnight.");
            if (ending && one && two2) { about = discreet(two); say(true, "two", "flame", .5, "{s} days~2 minutes saves them.|2 minutes~for {s} days.|2 minutes~and {s} days are safe."); }
            return out;
        }
        if (two2) { // a hard day: a small way in. At most once a day, whatever the slot
            about = discreet(two);
            habit(slot != Slot.LAST, "two", .6, "Just 2 minutes of it.|Start it. Stop after 2 minutes.|The 2 minute version counts.|The easy version: 2 minutes.");
            say(true, "two", "i_clock,hour,match,p_sprout", .6, "2 minutes~That’s the whole ask.|2 minutes~still counts.|2 minutes~Nobody’s timing it.|2 minutes~Then stop if you like.|2 minutes~beats zero.|Low battery? 2 minutes is enough.|Too tired? 2 minutes is enough."
                + (lockOn && one && now < lockFrom && flex == 0 ? "|2 minutes, no lock today.@key" : ""));
            about = discreet(first);
        }
        if (flex > 0) { free(slot); return out; }

        // ── last night, and how it started ──
        say(ended >= 2 && fresh, "r.ended", "match,flame0,i_sunrise,p_phoenix,p_sprout", .95, "{lost} days~Still yours. Start again.|{lost} days~You did that. Go again.|{lost} days~was no accident.|It ended. You didn’t.|The run is over. You’re not.|{lost} days~Now build the next one.@bricks");
        say(saved && fresh && streak >= 2 && !cryo, "c.saved", "ice", .8, "Your Cryo saved {s} days.|Saved by a Cryo. Back to it.|{s} days~kept on ice.|The streak lived. Your turn.|{s} days~still alive. Barely.");
        say(looked && fresh && slot != Slot.START && !never, "o.looked", "n_smug,n_wink,i_target,i_checklist", .35, "You looked. Now do one.|You opened it. Now do it.|Checking isn’t ticking.@i_checklist|You were this close.@i_target|The list won’t tick itself.@n_smug|Seen it? Do it.");
        say(gap >= 7, "b.back", "n_hi,n_proud,i_sunrise,p_sprout", .6, "Good to have you back.|Look who’s back.|Back like you never left.|You came back. That’s the hard part.|Right where you belong.@i_home");
        say(never, "n.first", "page,match,domino,p_sprout,i_pencil", .9, "The first one is the hardest.|First tick. Then it’s real.@i_pencil|One tick starts it all.@match|Make the first mark.@page|Push the first one.@domino|Everything starts as day one.@p_sprout");
        say(!never && age >= 1 && age <= 3 && !again() && quiet == 0, "n.early", "p_sprout,steps,bricks,i_footsteps,match", .55, "Day {d}~This is where it gets real.|Day {d}~Still here. Good.|Day {d}~Keep it small. Keep it going.|Fresh habit. Handle with care.@p_sprout|The start is the hard part.@i_footsteps|Roots first.@p_sprout");
        say(weekday == 1 && clean >= 7 && !cryo, "y.full", "medal,i_trophy,gold,p_golden", .75, "7 for 7~last week. Again?|Last week was perfect. Again?|A perfect week behind you.|That was a clean week. Next.");
        say(newPeak && !peak.isEmpty(), "peak.new", "peak,peak,i_mountain", .65, "New mountain. Same you.|Next up: {peak}.|{peak} starts today.|One summit down. Next.");
        say(date == 1 && month == 1, "n.year", "page,i_calendar,dawn,rocket", .9, "New year. Skip the speech.|The year starts with one tick.|Page one of the year.@page|New year. Same you, sharper.");
        say(date == 1 && month > 1, "n.month", "page,i_calendar,dawn", .55, "New month. First mark.|{month}, page one.@page|Start {month} with a tick.|A whole month, still blank.@i_calendar");

        // ── how you're doing ──
        for (int b : BIG) if (streak + 1 == b && open) say(true, "y.big", "gold,medal,i_trophy,p_golden", .65, "Day {s1}~Enjoy this one.|{s1} days~if you finish today.|{s1} days~is within reach.|Tonight it says {s1}.");
        say(open && best >= 5 && streak == best, "y.record", "gold,medal,i_trophy,rocket,p_phoenix", .6, "Today is a new record.|Day {s1}~Your longest run ever.|New ground today.@compass|Day {s1}~Further than ever.@rocket|Beat your best today.");
        say(open && best >= 5 && streak == best - 1, "y.tie", "medal,i_trophy,i_target", .5, "One day from your best.|Level with your best today.|Your record is in reach.@i_target|{best} days~was your best. Today: {s1}.");
        say(open && perfect() >= 3, "y.week", "week", .3, "{p} for {p} this week.|Clean week so far.|{p} perfect days. Keep it.|Perfect week, still alive.|{p} down. Don’t stop now.");
        say(paceWas >= 2 && paceNow > paceWas, "y.up", "rocket,steps,plane,p_bamboo", .4, "Ahead of last week.|Better week than the last.|{now} done~Last week: {was}.|You’re trending up.@rocket|This week looks sharp.@i_pencil|Last week you, passed.@i_shoe");
        say(paceWas >= 3 && paceNow * 3 <= paceWas * 2 && !fresh, "y.back", "compass,steps", .3, "This is how a week turns.|The week is still fixable.|Turning it around. Good.");
        say(paceWas >= 3 && paceNow * 3 <= paceWas * 2 && fresh, "y.down", "compass,steps,domino", .35, "Last week was stronger. Today?|Turn the week around.@compass|The week is still fixable.|One good day changes the week.@domino|Slow week. Good time to move.");
        say(!app.isEmpty() && slot != Slot.LAST, "y.app", "phone,n_smug,n_listen", .6, "{app} can wait.|You first. Then {app}.|{app} will still be there.|Earn your {app} time.|Less {app}. More you.|{app}? Already?@n_smug|I saw that, {app}.@n_smug");
        say(weak && slot != Slot.EVE && slot != Slot.LAST, "y.weak", "i_chess,i_shoe,i_target", .5, "{day}s are tricky. Go early.|Beat {day}.@i_chess|{day}s slip. Not today.|Your hardest day. Best win.|{day}? Handled.|Don’t let {day} win.@i_chess");
        say(!who.isEmpty() && open(who) && !about.equals("Your habit"), "y.who", "i_star,spark,p_oak,p_golden", .1, "Be {who} today.|{Who} would.|One more vote for {who}.@i_checklist|That’s what {who} does.|Today you’re {who}.");

        // ── one habit, now and then: the one this hour is good for ──
        for (int r : ROUND) if (votes + 1 == r) habit(true, "h.round", .7, "Number {r}. Today.|Today makes {r} times.|{r} times. That’s real.|One more and it’s {r}.");
        habit(usualNow() && slot != Slot.LAST, "h.usual", .42, "Your usual time.|Right on time.|You usually do this now.|Same time as always.|This is your hour for it.|Like clockwork.");
        habit(last7 >= 6, "h.solid", .15, "{l7} of the last 7 days. Solid.|You barely miss this one.|Automatic by now.|{l7} out of 7. Keep the tone.");
        habit(last7 >= 0 && last7 <= 2 && votes >= 3, "h.rare", .38, "It’s been waiting.|Give it some love.|The one you keep skipping.|It needs you today.|Start with the hard one.|Overdue. In a good way.");
        int more = weekGoal - weekDone;
        habit(tight && more >= 2, "h.tight", .6, "{more} days left, {more} to go.|No spare days left this week.|From here, every day counts.");
        habit(tight && more == 1, "h.tight1", .6, "Last day for it this week.|Today closes its week.|This week’s last chance.");
        habit(turn && slot != Slot.LAST, "h.day", .4, "It’s {day}. This one’s up.|Its day is here.|{day} is for this.|Back on the list today.");
        habit(!step.isEmpty() && step.length() <= LONGEST && open(step), "h.step", .18, step.replace("|", " "));
        habit(slot != Slot.LAST, "h.any", .05, "Good time for it.|How about now?|Start here.|One small thing.|This one first.|Quick win.|Fits right here.|Your move.|Worth a few minutes.|Nobody’s stopping you.");
        say(tiny && about.length() <= 14 && !about.equals("Your habit"), "h.name", sky(), .14, slot == Slot.START ? "{it} first. Then the world.|{it}, then everything else.|{it} before the noise.|The day starts with {it}."
            : slot == Slot.MID ? "{it}, then back to it.|Room for {it}? I think so.|{it} would fit right here." : slot == Slot.EVE ? "{it}. Then the evening is yours.|{it}, then the couch.|{it} now, no guilt later." : "{it}, then sleep.|{it}. Then lights out.");

        boolean back = fresh && quiet >= 1, near = peakDays >= 1 && peakDays <= 4 && !peak.isEmpty() && !cryo;
        say(fresh && (back && quiet == 1 || slip) && !again(), "b.one", sky(), .4, "Yesterday is over.|Missed one. Not two.@p_bamboo|New day. Same you.|Shake it off. Go.@i_shoe|Back on it.|One miss is nothing.|The comeback starts here.@rocket|Yesterday doesn’t get a vote.@i_checklist|Clean slate.@page|Right back in.");
        say(back && quiet >= 2, "b.more", "p_sprout,p_bonsai,lake,pines,steps", .4, "No catching up. Just today.|Easy way back in.|Start again, smaller.@p_sprout|Nothing to explain. Just start.|One is enough to be back.|Pick it back up.|Only today matters.|Back in, one step.@steps");
        say(again() && fresh && slot != Slot.LAST, "r.one", "match,flame0,i_sunrise,p_phoenix", .45, "Day 1~Clean.|Every run starts at one.|Round two.|Light it again.@match|Restart. No speech needed.|Fresh start. Same standard.|Start the next one.|Zero is just a start line.@i_shoe");
        say(again() && fresh && best >= 3, "r.best", "medal,i_trophy,p_phoenix", .45, "{best} days~You know how.|{best} days~wasn’t luck.|{best} once. Again.|{best} days~is the number to beat.");
        say(again() && fresh && (slot == Slot.EVE || slot == Slot.LAST), "r.night", "match,flame0,night,lights", .45, "Day 1 is still open.|Tonight can be day 1.@match|Start the streak tonight.");

        // ── how far today is ──
        say(!fresh && one, "p.last", "i_puzzle,i_target,steps,domino", .4, "Last one.|One left. Finish it.|Bring it home.@i_home|One habit from a full day.|One more and the day is yours.|So close.@i_target|Final one. Then you’re free.@plane|The last piece.@i_puzzle|Close it out.|{done} of {total}~You know the rest.");
        say(!fresh && !one, "p.next", "domino,steps,bricks,rocket", .15, "{done} down~Keep rolling.@domino|{done} of {total}~Keep going.|You’re warm. Keep going.@match|Good pace.@i_shoe|That’s {done}. Make it {done1}.|Momentum’s on your side.@domino|Don’t cool down yet.@cup|{n} to go.|You’ve started. That’s the hard part.");
        say(near && peakDays == 1 && slot != Slot.LAST, "peak.one", "peak", .45, "Top of {peak} today.|{peak}. Last stretch.|Summit day.|The view is one day away.");
        say(near && peakDays > 1 && slot == Slot.START, "peak.near", "peak", .25, "{pd} days to the top.|{peak} is close.|You can see the top.|{pd} days to {peak}.");
        say(!near && !peak.isEmpty() && open && (streak >= 2 || votes > 5), "peak.way", "peak,peak,i_mountain", .1, "{peak}, one day at a time.|Higher than yesterday.|Keep climbing.|Somewhere on {peak}.|No shortcuts up here.");

        // ── the streak ──
        say(streak >= 2 && open, "k.run", "flame", .1, "Day {s1}~Let’s go.|{s} days~deep.|{s} in a row~Make it {s1}.|{s} days~Keep walking.|{s} days~of proof.|{s1} looks better than {s}.|{s} days~You’re on a run.|{s} days~Don’t overthink {s1}.|{s} days~strong.|{s} days~Keep it burning.|{s} days~Protect it.|Another day, another number.|One more on the board.");
        say(streak >= 14 && open, "k.hot", "flame,p_golden,n_proud,p_crystal,p_starlight,p_galaxy", .1, "{s} days~That’s not luck.|Most people stop. You didn’t.|You make this look normal.|{s} days~Unbothered.|At this point it’s just you.|{s} days~Quietly.|This is your normal now.|{s} days~Say less.");
        say(lockOn && now < lockFrom, "m.lock", "key,ring,n_wink", .1, "Done before {lock}? No lock.|Beat the lock.|Keep your apps open today.|Finish early. Skip the lock.|Be done before {lock}.|No lock today. Your call.");
        say(slot == Slot.LAST && streak >= 1 && cryos > 0 && !cryo && !ends, "l.cryo", "ice", .1, "Keep your Cryo for later.|Save the Cryo. Finish today.|No need to spend a Cryo.");
        say(slot == Slot.LAST && streak >= 3 && ends && !cryo, "l.streak", "flame", 3, "{s} days~are on the line.|{s} days~Keep them alive.|Tonight makes it {s1}.|{s} days~need tonight.|{s} days~No Cryo left. Just you.|{s} days~Too good to lose tonight.|{s} days~Worth one more push.|Tonight protects {s} days.");

        // ── any day ──
        boolean am = now < 11 * 60 + 30;
        say(slot == Slot.START && am, "a.early", "dawn,lake,pines,i_sunrise,cup,m", 0, "Win the morning.|First move of the day.@i_chess|Set the tone.@i_headphones|Start before the noise.@i_headphones|Before the world gets loud.|Own the first hour.@hour|Quiet start. Strong day.|One good thing before noon.|Make today easy to be proud of.|Get one in early.|Move first. Think later.@i_shoe|The day hasn’t started. You can.|Open strong.|Coffee. Then greatness.@cup|Good morning. Small win first?|Start clean.@page|A good day starts small.@p_sprout|Handled before lunch.@i_checklist|Early looks good on you.|While it’s still quiet.|Sun’s up. So are you.");
        say(slot == Slot.START && weekday == 1, "a.monday", "page,i_calendar,rocket,dawn", .25, "New week. First mark.|Monday, handled.|Start the week ahead.|A clean new week.|Mondays set the pace.");
        say(weekday == 5 && slot != Slot.LAST, "a.friday", "plane,dusk,sea", .12, "Finish the week clean.|Friday. End it well.|Then the weekend is yours.");
        say((weekday == 6 || weekday == 0) && slot != Slot.LAST, "a.weekend", "p_palm,sea,cup,p_umbrella,i_guitar", .12, "Weekends count too.|Easy day. Still counts.|No rush. Just don’t skip.|Weekend mode, habits included.|Slow day, good habit.");
        say(slot == Slot.MID, "a.mid", "day,dunes,i_tea,hour,plane", 0, "Half the day is still yours.@hour|Good time for a quick win.|Small gap? Small win.|Beat the afternoon slump.@i_tea|Take the afternoon back.|Reset. Then move.@i_tea|Between two things? Perfect.|Midday check. All good?@n_listen|Still early enough to be early.|Make the afternoon count.|The day’s not done. Nor are you.|A good break looks like progress.@i_tea");
        say(slot == Slot.EVE, "a.eve", "dusk,sea,city,dunes", 0, "The evening is still open.|End it on a high.@i_note|Still time. Plenty of it.@hour|Before you get comfortable.|One thing before the couch.@i_home|Finish like you mean it.|Close the gap.@i_puzzle|Make tonight easy. Start now.|Then the evening is yours.|Golden hour. Use it.|Don’t carry it into the night.|Wrap it up well.");
        say(slot == Slot.LAST, "a.last", "night,aurora,lights,rain,p_moontree,p_galaxy,p_starlight,p_crystal,n_sleepy", 0, "Last call.|One thing before bed.|Close the day well.|Don’t leave it open.@i_book|Finish, then rest.|You’ll sleep better.|Lights out after one thing.@i_candle|A few quiet minutes.@i_candle|End the day on your terms.|Still today. Just about.@hour|Then you can switch off.@switch|Do it now, rest easy.|The day has one more in it.|Tomorrow you says thanks.@n_sleepy");
        say(slot == Slot.MID || slot == Slot.EVE, "a.scroll", "phone,n_smug", .02, "Before you scroll.|The feed will wait.|Scroll later. Win first.|Good timing. Phone’s in your hand.@n_wink|Phone down. Chin up.|Be hard to distract.@i_target|Five minutes off the feed.|Your time. Not theirs.@hour|Nothing new on there.|Put it to good use.");
        say(slot != Slot.LAST, "a.grow", "p_bonsai,p_maple,p_cherry,p_oak,p_baobab,p_orchid,p_cactus,p_sunflower,p_magnolia,p_lilies,p_poppies,p_lavender,p_lotus,p_pinetree,p_lanterns,p_bamboo", .05, "Slow is fine. Stopping isn’t.|Nobody saw this grow.@p_oak|Started small.@p_baobab|Roots first.@p_baobab|A little every day.@i_leaf|Patience looks like this.@p_bonsai|Good things take seasons.@p_cherry|Tough beats perfect.@p_cactus|Face the light. Keep going.@p_sunflower|It was a seed once.@p_oak|Still growing.|Shaped daily.@p_bonsai");
        say(slot != Slot.LAST, "a.any", sky(), .05, "You said you would.|Keep your word.@i_chess|Small thing. Big pattern.@i_puzzle|You won’t regret it.|Boring works.@bricks|Motivation is optional.@n_idea|Not in the mood? Go anyway.@i_shoe|The mood comes after.@i_headphones|Quiet work.@i_candle|Stack another one.@bricks|Proof over plans.@i_checklist|You know what to do.@compass|Show up. That’s the trick.|Starting is most of it.@match|Make it look easy.@n_smug|Consistency looks good on you.@n_wink|Your turn.@i_chess|No drama. Just do it.@n_go|Do it for the you of tonight.|One more brick.@bricks|Less thinking. More doing.@i_brain|Good idea: today.@i_bulb|Nobody’s watching. Do it anyway.|Keep it simple.@page|Future you is counting on today.@hour|Be that person today.@i_star|It counts even when it’s messy.@i_palette|Just begin. It gets easier.@domino|Before you feel like it.|You’re closer than it feels.@i_target|Make the next minute count.@i_clock|The version that shows up wins.@i_trophy|Steady wins.@p_bonsai|Small coins. Big jar.@i_coin|Think long. Act small.@i_chess|One step. Then see.@i_footsteps|Be your own experiment.@i_flask|Play it again.@i_guitar|Aim small. Hit daily.@i_target|Write today well.@i_pencil|Great days are built.@bricks|You’ve done harder things.@m|Push the first one.@domino|Direction beats speed.@compass|Main character energy.@i_mic|Read the room. Then win it.@n_smug");
        return out;
    }

    /** Nothing is due today, but a times-a-week habit could be done: an offer, without the hurry */
    private void free(Slot slot) {
        int more = weekGoal - weekDone;
        if (slot == Slot.LAST) return;
        say(again(), "r.any", "match,flame0,i_sunrise", .5, "Light it again today.@match|Nothing due. Start anyway.|A free day. Good day to restart.|Day 1~on your own terms.");
        say(again() && best >= 3, "r.best", "medal,i_trophy,p_phoenix", .45, "{best} days~You know how.|{best} days~wasn’t luck.|{best} once. Again.");
        say(true, "w.free", sky(), 0, "Get ahead of your week.@plane|No pressure. Good day for it.|Bonus round.@i_star|Do it now, rest later.|Not due. Still worth it.|Free day. Your call.|Ahead feels good.@rocket|Make the week easier.|An easy win, if you want it.|Nothing’s due. Surprise yourself.@n_wink");
        say(more >= 2, "w.more", "steps,i_calendar", .15, "{more} more this week.|{more} to go this week. One today?|Make today one of {more}.|This week needs {more} more.");
        say(more == 1, "w.last", "i_target,i_puzzle", .4, "One more and the week is done.|Close the week today.|Last one for this week.|Finish the week early.");
        habit(usualNow(), "h.usual", .42, "Your usual time.|Right on time.|You usually do this now.|Same time as always.");
        habit(!step.isEmpty() && step.length() <= LONGEST && open(step), "h.step", .18, step.replace("|", " "));
        habit(true, "h.free", .1, "Not due. Nice anyway.|Good day for it.|If you feel like it.|An easy one for today.");
        say(!app.isEmpty(), "y.app", "phone,n_smug", .5, "{app} can wait.|You first. Then {app}.|Less {app}. More you.");
        say(slot == Slot.EVE, "w.eve", "dusk,sea,city", .1, "The evening is still open.|No rush. Nice way to end it.|A calm one for tonight.");
    }

    /** Tonight really ends the streak, and nothing else can save it */
    boolean danger(Slot slot) { return slot == Slot.SAVER || slot == Slot.LAST && streak >= 3 && ends && !cryo && flex == 0; }

    /** Stays in the list, fixed, for a while: only when it really matters, whatever the words are. The others are like
     *  any notification: apps about to lock, a streak ending tonight, or one habit left in the evening */
    boolean fixed(Slot slot) { return slot == Slot.SOON || danger(slot) || (slot == Slot.EVE || slot == Slot.LAST) && done > 0 && left() == 1; }

    /** How long it stays once you've seen it (minutes). 0 = like any notification: until the next one, a swipe or a full day */
    int stays(Slot slot, Msg m) {
        if (slot == Slot.SAVER) return 105;            // (until midnight)
        if (danger(slot)) return 60;
        if (fixed(slot)) return 30;
        return m.id.equals("y.app") ? 3 : 0;           // (about the app that's open this minute)
    }

    // ── the picture ──

    /** All pictures a card may take: names, or "sky", "flame" (today's form), "peak" (your mountain), "week", "m" (any mountain) */
    List<String> scenes(String spec) {
        List<String> l = new ArrayList<>();
        for (String x : spec.split(",")) {
            if (x.equals("flame")) l.add("flame" + NotoScenes.form(streak));
            else if (x.equals("peak")) l.add("m_" + NotoScenes.mountain(peak));
            else if (x.equals("week")) l.add("week" + Math.max(3, Math.min(6, perfect())));
            else if (x.equals("m")) for (String[] p : NotoScenes.PEAKS) l.add("m_" + p[1]);
            else l.add(x);
        }
        return l;
    }
    /** By luck, one not seen for two weeks; else the one that has rested longest */
    private String scene(String spec, Random luck) {
        List<String> l = scenes(spec);
        java.util.Collections.shuffle(l, luck);
        l.sort((a, b) -> Integer.compare(Math.max(was("s." + a), (int) today - 14), Math.max(was("s." + b), (int) today - 14)));
        return l.get(0);
    }
    /** How it looks: by luck, one that hasn't been there for long and isn't like the last one */
    private String design(Slot slot, Msg m, String pic, Random luck) {
        boolean heavy = fixed(slot) || slot == Slot.LOCKED || slot == Slot.EMPTY;
        if (!heavy && luck.nextDouble() < .3 && was("f.plain") < (int) today - 1) return m.habit || !pic.startsWith("m_") && !NotoScenes.of(pic)[1].startsWith("art_") && luck.nextBoolean() ? "plainpic" : "plain";
        List<NotoDesigns.D> all = new ArrayList<>(java.util.Arrays.asList(NotoDesigns.ALL));
        java.util.Collections.shuffle(all, luck);
        String best = "onright";
        double top = -99;
        for (NotoDesigns.D d : all) {
            if (!suits(d, slot, m, pic)) continue;
            int rest = (int) today - was("d." + d.name), kin = (int) today - was("f." + d.family);
            double v = Math.min(rest, 30) / 30. + luck.nextDouble() * .45 - (kin <= 0 ? .8 : kin == 1 ? .25 : 0) - (was("a." + d.words.charAt(0)) == (int) today ? .12 : 0);
            String way = d.row.split(" ")[0];                                                       // how it's laid out in the list: another way each time
            int again = (int) today - was("r." + way);
            v -= again <= 0 ? 1 : again == 1 ? .45 : again < 4 ? .2 : 0;
            if (way.equals("side")) v -= .25;                                                       // (words here, picture there: now and then)
            switch (d.needs) { // made for just this
                case "#": case "G": case "F": v += .2; break;
                case "R": case "K": v += .3; break;
                case "V": case "U": v += .1; break;
                default:
            }
            if (v > top) { top = v; best = d.name; }
        }
        return best;
    }
    /** Can this be said in that design? */
    final boolean suits(NotoDesigns.D d, Slot slot, Msg m, String pic) {
        String head = m.head(), sub = m.sub(), id = m.id;
        boolean view = NotoScenes.of(pic)[1].startsWith("art_") && !pic.startsWith("week"), face = pic.startsWith("n_"), own = slot == Slot.OWN || slot == Slot.MISSED;
        int wide = d.wide, high = d.high, rows = d.rows;
        if (d.needs.equals("C") != (slot == Slot.SOON)) return false;
        if (!NotoFit.suits(d.row, head, sub)) return false;                  // (at its normal size)
        if (m.habit && !d.needs.equals("L") && !d.needs.equals("T")) return false;              // (its icon is the picture)
        if (own && (high < 80 || wide < 150)) return false;                                     // (your own words can be long)
        if (head.length() > 26 && (rows == 1 || high < 60) || sub.length() > 30 && (high < 60 || wide < 150)) return false;
        switch (d.name) { // the ones with a joke or a meaning of their own
            case "chat": case "page": return (id.equals("a.any") || id.equals("a.scroll") || id.equals("a.mid") || id.equals("a.eve") || id.equals("o.looked") || id.equals("h.name")) && sub.isEmpty() && head.length() <= 24;
            case "sayecho": return sub.isEmpty() && head.length() <= 18;
            case "sayunder": case "note": if (!sub.isEmpty()) return false; break;
            case "sayorange": if (head.length() > 24) return false; break;
            case "date": return id.equals("a.monday") || id.equals("a.friday") || id.equals("a.weekend") || id.startsWith("n.m") || id.startsWith("n.y") || id.equals("a.early");
            case "num3d": case "numbig": return !m.big.isEmpty() && head.matches("\\d+ .+");
            case "numcut": return !m.big.isEmpty() && head.matches("(\\d+ .+|Day \\d+)");
            default:
        }
        switch (d.needs) {
            case "L": return !view && !pic.startsWith("week");
            case "T": return !view && !pic.startsWith("week");
            case "V": case "U": return view;
            case "F": return face;
            case "K": return pic.startsWith("week");
            case "G": return streak >= 2 && streak < 30 && (id.startsWith("k.") || id.startsWith("x.") || id.equals("l.streak") || id.equals("y.record"));
            case "R": return total >= 2 && done >= 1 && id.startsWith("p.");
            case "C": return true;
            default: return !face;                                                              // (Noto is there to be seen)
        }
    }
    private int was(String key) { Log l = log.get(key); return l == null ? -999 : l.last; }
    private boolean shownToday(Msg m) { return m.habit && was("habit") == (int) today; }

    /** The one to send, or null when nothing fits. First what it's about, then, by luck, how it's said */
    Msg pick(Slot slot) {
        Map<String, List<Msg>> groups = new java.util.LinkedHashMap<>();
        boolean set = slot == Slot.OWN || slot == Slot.MISSED; // (the time you chose for it: always with its name)
        for (Msg m : fitting(slot)) if (set || !shownToday(m)) groups.computeIfAbsent(m.id, k -> new ArrayList<>()).add(m);
        Random luck = new Random(today * 7919 + slot.ordinal() * 131L + done * 17L);
        List<Msg> best = null;
        double top = -99;
        for (List<Msg> g : groups.values()) {
            Log l = log.get(g.get(0).id);
            double v = g.get(0).extra + luck.nextDouble() * .4;
            if (g.get(0).habit && !set && was("habit") == (int) today - 1) v -= .2; // (not every day about a habit)
            if (l != null) {
                v += ((l.won + 1.0) / (l.sent + 2.0) - .5) * .8;
                v -= (g.size() > 4 ? .6 : 1.1) * Math.pow(.6, Math.max(0, today - l.last)); // something else tomorrow; a small group rests longer
            }
            int rested = 999; // (days since its most rested line: nothing new to say, so let another group talk)
            for (Msg m : g) rested = (int) Math.max(rested == 999 ? -1 : rested, Math.min(998, today - seen(m)));
            if (rested < 21) v -= .7;
            if (v > top) { top = v; best = g; }
        }
        return best == null ? null : line(slot, best, luck);
    }

    /** By luck, one that hasn't been seen for three weeks; else one of the half that has rested longest */
    private Msg line(Slot slot, List<Msg> g, Random luck) {
        List<Msg> l = new ArrayList<>(g);
        java.util.Collections.shuffle(l, luck);
        l.sort((a, b) -> Integer.compare(seen(a), seen(b)));
        int fresh = 0;
        for (Msg m : l) if (today - seen(m) >= 21) fresh++;
        Msg m = l.get(luck.nextInt(fresh > 0 ? fresh : (l.size() + 1) / 2));
        String pic = scene(m.scene, luck);
        return new Msg(m.id, m.key, pic, m.big, m.title, m.text, m.extra, m.habit, design(slot, m, pic, luck));
    }
    private int seen(Msg m) { Log l = log.get(m.key); return l == null ? -999 : l.last; }

    /** It went out: the group and the line step back for a while */
    void sent(Msg m) {
        java.util.Set<String> keys = new java.util.HashSet<>(java.util.Arrays.asList(m.id, m.key, "s." + m.scene));
        if (m.habit) keys.add("habit");
        NotoDesigns.D d = NotoDesigns.of(m.design);
        keys.add("d." + m.design);
        keys.add("f." + (d == null ? "plain" : d.family));
        if (d != null) { keys.add("a." + d.words.charAt(0)); keys.add("r." + d.row.split(" ")[0]); }
        for (String k : keys) {
            Log l = log.computeIfAbsent(k, x -> new Log());
            l.last = (int) today;
            l.sent++;
        }
    }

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
