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
            tell(true, "empty.page", "page", "You have no habits yet.", "Add one and I’ll remind you.", 0);
            tell(true, "empty.tiny", "steps", "Start smaller than you think.", "A few minutes a day is plenty.", 0);
            tell(true, "empty.noto", "n_listen", "Which habit will you start?", "Pick one. I’ll remember it for you.", 0);
            return out;
        }
        if (slot == Slot.FIX) { // a phone setting is off: what it's good for, never a telling-off
            String on = "Turn on “" + offName + "”";
            boolean guard = !offName.startsWith("Pop");
            tell(true, "f.paused", "n_sleepy", "Noto is paused.", on + " and I’m back.", 0);
            tell(true, "f.minute", "hour", "Noto needs one setting.", on + ". I do the rest.", 0);
            tell(true, "f.tap", "switch", off == 1 ? "One setting is off." : off + " settings are off.", off == 1 ? on + "." : on + " first.", 0);
            tell(guard, "f.gap", "i_target", "Habit Lock can’t fully work.", on + " to fix it.", .05);
            tell(guard && lockOn, "f.guard", "key", "I can’t lock your apps now.", on + " and I will.", .05);
            tell(!guard, "f.quiet", "phone", "You could miss a reminder.", on + " to see them all.", .05);
            tell(streak >= 3, "f.streak", "flame", "Protect your " + streak + " day streak.", on + " to keep it safe.", .15);
            return out;
        }
        if (slot == Slot.AWAY) {
            say(true, "away", "p_lavender,p_bonsai,lake,pines,p_lotus", 0, "Your habits are still here.@i_home|One small habit. That’s all.@p_sprout|No catching up. Just do today.|Today can be day 1.@i_sunrise|Pick one habit and start again.@i_book|It’s been quiet. Start small today.|A new streak can start today.@p_sprout");
            say(quiet >= 21, "away.long", "lake,i_home,p_sprout,pines,page", .25, "Your habits are where you left them.|It’s been a while. That’s okay.|Starting over is fine.@p_sprout|One habit today and you’re back.@match");
            say(true, "away.noto", "n_hi,n_listen,n_wink", .1, "Hey. Good to see you.|I kept your habits safe.|Hi again. One small habit?|Ready when you are.");
            return out;
        }
        if (slot == Slot.LOCKED) { // during Habit Lock
            say(one && !two.isEmpty(), "lk.two", "key", 1, "Do 2 minutes to open your apps.|Just 2 minutes. Then your apps open.");
            say(one, "lk.one", "key,ring", 0, "Finish one habit to open your apps.|Last habit. Then your apps open.|One habit left. Then your apps open.");
            say(!one, "lk.more", "key,ring", 0, "Do {n} habits to open your apps.|{n} habits left. Then your apps open.|{n} habits, then your apps open.");
            return out;
        }
        if (slot == Slot.SOON) { // the countdown to the lock: what the big clock is for
            say(one, "so.one", "ring", 0, "until your apps lock");
            say(!one, "so.more", "ring", 0, "until your apps lock");
            return out;
        }
        if (slot == Slot.OWN || slot == Slot.MISSED) {
            boolean late = slot == Slot.MISSED; // its alarm rang and nobody answered
            add(true, late ? "o.missed" : "o.time", late ? "h_ink,h_night" : BEHIND, 0, late ? "There’s still time for this.|You missed the alarm. Do it now?|A little late still counts.|Missed the alarm, not the habit."
                : "It’s time.|This is the time you picked.|Right on time.|You planned this for now.|Time for this one.|Ready? It’s time.|You set this time for it.|It’s time. Go for it.|Now is the time you chose.", true);
            if (!late && streak >= 3 && open) add(true, "o.run", BEHIND, 0, "It’s time. Make it day {s1}.|Right on time for day {s1}.|It’s time. {s} days in a row so far.", true);
            return out;
        }
        boolean two2 = gentle();
        if (slot == Slot.SAVER) {
            boolean ending = streak >= 3 && ends && !cryo;
            say(ending, "x.ends", "flame", 0, "{s} days~in a row end at midnight.|{s} days~in a row. Save them tonight.|{s} days~Don’t let your streak end.|{s} days~You can still save your streak.|Your streak ends at midnight.|{s} days~in a row. Finish today.|{s1} days~in a row if you finish today.");
            if (ending && one && two2) { about = discreet(two); say(true, "two", "flame", .5, "{s} days~Just 2 minutes saves your streak.|2 minutes~keeps your streak alive.|2 minutes~can save your streak."); }
            return out;
        }
        if (two2) { // a hard day: a small way in. At most once a day, whatever the slot
            about = discreet(two);
            habit(slot != Slot.LAST, "two", .6, "Just do 2 minutes of it.|Start it. Stop after 2 minutes.|Even 2 minutes counts.|Do the easy version: 2 minutes.");
            say(true, "two", "i_clock,hour,match,p_sprout", .6, "2 minutes~of a habit is enough.|2 minutes~still counts as done.|2 minutes~Then you can stop.|2 minutes~is better than zero.|Hard day? Do just 2 minutes.|Low on energy? Do 2 minutes.|Too tired? 2 minutes is enough."
                + (lockOn && one && now < lockFrom && flex == 0 ? "|Do 2 minutes and skip Habit Lock.@key" : ""));
            about = discreet(first);
        }
        if (flex > 0) { free(slot); return out; }

        // ── last night, and how it started ──
        say(ended >= 2 && fresh, "r.ended", "match,flame0,i_sunrise,p_phoenix,p_sprout", .95, "{lost} days~in a row. You can do it again.|{lost} days~Now start the next streak.@bricks|Your streak ended. Start a new one.|A new streak starts today.|You did {lost} days in a row. Go again.");
        say(saved && fresh && streak >= 2 && !cryo, "c.saved", "ice", .8, "Your Cryo saved {s} days.|A Cryo saved your streak.|{s} days~saved by your Cryo.|Your streak is safe. Keep it going.");
        say(looked && fresh && slot != Slot.START && !never, "o.looked", "n_smug,n_wink,i_target,i_checklist", .35, "You looked. Now do one habit.|You opened Noto. Now do one habit.|Looking is not doing. Do one now.@i_checklist|Your habits are still waiting.@i_target|The list won’t tick itself.@n_smug|Seen your habits? Do one.");
        say(gap >= 7, "b.back", "n_hi,n_proud,i_sunrise,p_sprout", .6, "Good to have you back.|Look who’s back.|Welcome back. One habit today?|You came back. That’s the hard part.");
        say(never, "n.first", "page,match,domino,p_sprout,i_pencil", .9, "Your first habit is the hardest.|Do your first habit today.@i_pencil|One habit starts it all.@match|Make your first mark today.@page|Your first tick is waiting.@domino|Day 1 starts with one habit.@p_sprout");
        say(!never && age >= 1 && age <= 3 && !again() && quiet == 0, "n.early", "p_sprout,steps,bricks,i_footsteps,match", .55, "Day {d}~of building your habits.|Day {d}~You’re still here. Good.|Your habits just started growing.@p_sprout|The first days are the hardest.@i_footsteps");
        say(weekday == 1 && clean >= 7 && !cryo, "y.full", "medal,i_trophy,gold,p_golden", .75, "7 of 7~days done last week.|Last week was perfect. Do it again?|You did everything last week. Again?");
        say(newPeak && !peak.isEmpty(), "peak.new", "peak,peak,i_mountain", .65, "A new mountain starts today.|Next mountain: {peak}.|Your climb up {peak} starts.|You reached the top. Next mountain.");
        say(date == 1 && month == 1, "n.year", "page,i_calendar,dawn,rocket", .9, "New year. Start with one habit.|Start the year with one habit.@page|A new year, a fresh page.@page");
        say(date == 1 && month > 1, "n.month", "page,i_calendar,dawn", .55, "New month, fresh start.|Start {month} with one habit.@page|A new month to fill.@i_calendar");

        // ── how you're doing ──
        for (int b : BIG) if (streak + 1 == b && open) say(true, "y.big", "gold,medal,i_trophy,p_golden", .65, "{s1} days~in a row if you finish today.|A {s1} day streak is within reach.|Finish today for {s1} days in a row.|One more day for a {s1} day streak.");
        say(open && best >= 5 && streak == best, "y.record", "gold,medal,i_trophy,rocket,p_phoenix", .6, "Today is a new record.|Finish today for a new record.|Day {s1}~Your longest streak ever.|Your best streak yet. Keep going.@compass|Beat your best streak today.@rocket");
        say(open && best >= 5 && streak == best - 1, "y.tie", "medal,i_trophy,i_target", .5, "One day from your best streak.|Match your best streak today.|Your record is one day away.@i_target|Match your best streak: {best} days.");
        say(open && perfect() >= 3, "y.week", "week", .3, "A perfect week so far.|{p} perfect days this week.|{p} perfect days. Keep going.|No bad day yet this week.");
        say(paceWas >= 2 && paceNow > paceWas, "y.up", "rocket,steps,plane,p_bamboo", .4, "You’re ahead of last week.|A better week than the last one.|{now} habits this week. Last week: {was}.|You’re doing more than last week.@rocket|You’re beating last week.@i_shoe");
        say(paceWas >= 3 && paceNow * 3 <= paceWas * 2 && !fresh, "y.back", "compass,steps", .3, "Your week is getting better.|You can still fix this week.|You’re turning your week around.");
        say(paceWas >= 3 && paceNow * 3 <= paceWas * 2 && fresh, "y.down", "compass,steps,domino", .35, "Last week was better. Do one now?|Turn your week around today.@compass|You can still fix this week.|One good day changes the week.@domino|Slow week? Do one habit now.");
        say(!app.isEmpty() && slot != Slot.LAST, "y.app", "phone,n_smug,n_listen", .6, "{app} can wait.|One habit first. Then {app}.|One habit before {app}?|{app} will still be there.|Less {app}. More you.|{app}? Already?@n_smug|{app} again? Do a habit first.@n_smug");
        say(weak && slot != Slot.EVE && slot != Slot.LAST, "y.weak", "i_chess,i_shoe,i_target", .5, "{day}s are hard. Go early.|Beat {day}, your hardest day.@i_chess|You often miss {day}s. Not today.|{day} is your hardest day.|Don’t let {day} win.@i_chess");
        say(!who.isEmpty() && open(who) && !about.equals("Your habit"), "y.who", "i_star,spark,p_oak,p_golden", .1, "Be {who} today.|Your habits make you {who}.|You said you’d be {who}.@i_checklist|Live like {who} today.");

        // ── one habit, now and then: the one this hour is good for ──
        for (int r : ROUND) if (votes + 1 == r) habit(true, "h.round", .7, "Today makes it {r} times.|Do it today and it’s {r} times.|One more and you’ve done it {r} times.");
        habit(usualNow() && slot != Slot.LAST, "h.usual", .42, "You usually do this now.|This is your usual time.|Same time as always.|You mostly do it around now.");
        habit(last7 >= 6, "h.solid", .15, "Done {l7} of the last 7 days.|You almost never miss this one.|{l7} days out of 7. Keep going.");
        habit(last7 >= 0 && last7 <= 2 && votes >= 3, "h.rare", .38, "Give this one some love today.|You keep skipping this one. Today?|It needs you today.|Do the hard one first.|It’s been waiting for you.");
        int more = weekGoal - weekDone;
        habit(tight && more >= 2, "h.tight", .6, "{more} days left, {more} more to do.|No free days left for it this week.|Every day counts for it this week.");
        habit(tight && more == 1, "h.tight1", .6, "Last day to do it this week.|Do it today to finish its week.|This week’s last chance for it.");
        habit(turn && slot != Slot.LAST, "h.day", .4, "It’s {day}. Time for this one.|You do this on {day}s.|It’s on your list today.|{day} is the day for it.");
        habit(!step.isEmpty() && step.length() <= LONGEST && open(step), "h.step", .18, step.replace("|", " "));
        habit(slot != Slot.LAST, "h.any", .05, "Good time to do it?|How about doing it now?|Start with this one.|Do this one first.|A quick win for today.|Even a few minutes counts.|Do it now and it’s done.|Ready for this one?");
        say(tiny && about.length() <= 14 && !about.equals("Your habit"), "h.name", sky(), .14, slot == Slot.START ? "{it} first. Then your day.|{it}, then everything else.|Start your day with {it}."
            : slot == Slot.MID ? "Time for {it}?|{it}, then back to your day.|Good moment for {it}." : slot == Slot.EVE ? "{it}, then your evening is free.|{it}, then the couch.|{it} now, then relax." : "{it}, then sleep.|{it} before bed?");

        boolean back = fresh && quiet >= 1, near = peakDays >= 1 && peakDays <= 4 && !peak.isEmpty() && !cryo;
        say(fresh && (back && quiet == 1 || slip) && !again(), "b.one", sky(), .4, "Yesterday is over. Start fresh.|You missed one. Don’t miss two.@p_bamboo|New day, new chance.|Missed yesterday? Start again today.@i_shoe|One miss is nothing. Go again.|Your comeback starts today.@rocket|Forget yesterday. Do one today.@i_checklist|A clean start today.@page");
        say(back && quiet >= 2, "b.more", "p_sprout,p_bonsai,lake,pines,steps", .4, "No catching up. Just do today.|Do one habit and you’re back.|Start again with something small.@p_sprout|One habit is enough today.|Only today matters.|Take one small step back in.@steps");
        say(again() && fresh && slot != Slot.LAST, "r.one", "match,flame0,i_sunrise,p_phoenix", .45, "Day 1~of your new streak.|Every long streak starts at day 1.|Start a new streak today.@match|One good day starts a new streak.|Your next streak starts now.|A fresh start, from today.|Everyone starts from zero.@i_shoe");
        say(again() && fresh && best >= 3, "r.best", "medal,i_trophy,p_phoenix", .45, "{best} days~was your best streak. Beat it.|You did {best} days in a row. Go again.|{best} days~is the streak to beat.");
        say(again() && fresh && (slot == Slot.EVE || slot == Slot.LAST), "r.night", "match,flame0,night,lights", .45, "Today can still be day 1.|Tonight can be day 1.@match|Start a new streak tonight.");

        // ── how far today is ──
        say(!fresh && one, "p.last", "i_puzzle,i_target,steps,domino", .4, "One habit left today.|One habit left. Finish it.|Last habit of the day.|One habit from a full day.|One more habit and you’re done.|So close. One habit left.@i_target|Finish the last one and relax.@plane|The last piece of your day.@i_puzzle|{done} of {total}~habits done. One left.");
        say(!fresh && !one, "p.next", "domino,steps,bricks,rocket", .15, "{done} of {total}~habits done. Keep going.|Good start. Now the next habit.@match|You’re on a roll. Do one more.@domino|That’s {done} done. One more?|{n} habits to go today.|You’ve started. Keep going.@i_shoe|Good pace. Do the next one.");
        say(near && peakDays == 1 && slot != Slot.LAST, "peak.one", "peak", .45, "Reach the top of {peak} today.|You can reach the summit today.|The mountain top is one day away.");
        say(near && peakDays > 1 && slot == Slot.START, "peak.near", "peak", .25, "{pd} days to the mountain top.|{pd} days to the top of {peak}.|The top of {peak} is close.|Almost at the top. Keep climbing.");
        say(!near && !peak.isEmpty() && open && (streak >= 2 || votes > 5), "peak.way", "peak,peak,i_mountain", .1, "Each habit takes you up {peak}.|Your mountain is waiting.|You’re climbing {peak}.|Do a habit, climb a bit higher.");

        // ── the streak ──
        say(streak >= 2 && open, "k.run", "flame", .1, "{s} days~in a row. Keep going.|{s} days~in a row. Make it {s1}.|{s} days~in a row. Don’t stop now.|{s} days~Protect your streak.|{s} days~Keep your streak burning.|One more day for your streak.|Do today and it’s {s1} days in a row.|Keep your {s} day streak going.|A {s1} day streak sounds better.|Your streak needs you today.");
        say(streak >= 14 && open, "k.hot", "flame,p_golden,n_proud,p_crystal,p_starlight,p_galaxy", .1, "{s} days~in a row. That’s not luck.|Most people stop. You didn’t.|{s} days in a row. Impressive.|{s} days~in a row. That’s who you are.|Your habits are part of you now.|{s} days~in a row. Few get this far.");
        say(lockOn && now < lockFrom, "m.lock", "key,ring,n_wink", .1, "Done by {lock}? Your apps stay open.|Finish early, keep your apps open.|Do your habits and skip Habit Lock.|Your apps lock at {lock}. Go early.|Finish by {lock}. No Habit Lock.");
        say(slot == Slot.LAST && streak >= 1 && cryos > 0 && !cryo && !ends, "l.cryo", "ice", .1, "Save your Cryo. Finish today.|Finish tonight and keep your Cryo.|Finish today. No Cryo needed.");
        say(slot == Slot.LAST && streak >= 3 && ends && !cryo, "l.streak", "flame", 3, "{s} days~Save your streak tonight.|{s} days~in a row. Last chance tonight.|Finish today to keep your streak.|{s} days~No Cryo left for your streak.|{s} days~in a row. Don’t lose it tonight.|Tonight saves your {s} day streak.");

        // ── any day ──
        boolean am = now < 11 * 60 + 30;
        say(slot == Slot.START && am, "a.early", "dawn,lake,pines,i_sunrise,cup,m", 0, "Start your day with one habit.|Win the morning with one habit.|First move of the day: one habit.@i_chess|One habit before the day gets busy.@i_headphones|Coffee first. Then one habit.@cup|Good morning. One small habit?|A good day starts small.@p_sprout|One good habit before noon.|Get one habit in early.|Make today easy to be proud of.|The sun is up. Time for a habit.|Do it early and be free later.@hour|Tick off one habit before lunch.@i_checklist|While it’s quiet, do one habit.|A new day. Start with one habit.@page|One habit first.@i_shoe|Start early today.|Mornings are the easiest time.");
        say(slot == Slot.START && weekday == 1, "a.monday", "page,i_calendar,rocket,dawn", .25, "New week. Start with one habit.|Start your week strong today.|Monday sets up your whole week.|A clean new week. Do one habit.");
        say(weekday == 5 && slot != Slot.LAST, "a.friday", "plane,dusk,sea", .12, "Finish your week well.|It’s Friday. Finish strong.|One habit, then the weekend.");
        say((weekday == 6 || weekday == 0) && slot != Slot.LAST, "a.weekend", "p_palm,sea,cup,p_umbrella,i_guitar", .12, "Weekends count too.|Easy day. One habit still counts.|Take it slow, but don’t skip.|Weekend? Do one small habit.|Slow day, good habit.");
        say(slot == Slot.MID, "a.mid", "day,dunes,i_tea,hour,plane", 0, "Half the day is still yours.@hour|Good time for one habit.|Got a small gap? Do one habit.|Need a break? Do one habit.@i_tea|Do one habit this afternoon.|Do a habit now, relax this evening.|A habit break?@cup|One habit this afternoon?|How’s today going? One habit?@n_listen|Beat the afternoon slump.@i_tea|A quick habit, then back to work.|Make the afternoon count.|There’s still plenty of day left.");
        say(slot == Slot.EVE, "a.eve", "dusk,sea,city,dunes", 0, "The evening is still yours.|End your day on a high.@i_note|There’s still plenty of time.@hour|One habit before the couch.@i_home|Do it now, then relax.|Finish your day well.@i_puzzle|A habit now, a free evening later.|Start now and be done early.|Make tonight an easy win.|One habit before you get comfy.|One habit tonight?");
        say(slot == Slot.LAST, "a.last", "night,aurora,lights,rain,p_moontree,p_galaxy,p_starlight,p_crystal,n_sleepy", 0, "Last call for today’s habits.|One habit before bed.|Finish your day.|Finish today, then sleep well.|You’ll sleep better with it done.|One small habit, then lights out.@i_candle|There’s still time to finish today.@hour|Do it now and rest easy.|Close the day with one habit.@i_book|Finish today, then switch off.@switch|Tomorrow you will be glad you did.@n_sleepy");
        say(slot == Slot.MID || slot == Slot.EVE, "a.scroll", "phone,n_smug", .02, "One habit before you scroll.|Scroll later. Habit first.|Your feed can wait.|Phone in hand? Do a habit first.@n_wink|Put the phone down. Do one habit.|5 minutes for you, not your feed.@hour|Be hard to distract today.@i_target");
        say(slot != Slot.LAST, "a.grow", "p_bonsai,p_maple,p_cherry,p_oak,p_baobab,p_orchid,p_cactus,p_sunflower,p_magnolia,p_lilies,p_poppies,p_lavender,p_lotus,p_pinetree,p_lanterns,p_bamboo", .05, "Slow is fine. Stopping isn’t.|Big trees start small. So do habits.@p_oak|Small habits grow big.@p_baobab|A little every day adds up.@i_leaf|Be patient. Keep showing up.@p_bonsai|Good things take time.@p_cherry|Keep going, even when it’s hard.@p_cactus|Your habits grow a little each day.@p_sunflower|Habits need time to grow roots.@p_baobab");
        say(slot != Slot.LAST, "a.any", sky(), .05, "You said you would.|Keep your promise to yourself.@i_chess|Small habits, big changes.@i_puzzle|You won’t regret doing it.|Simple habits work.@bricks|No motivation needed. Just start.@n_idea|Not in the mood? Do it anyway.@i_shoe|Start first. The mood comes later.@i_headphones|Show up today. That’s enough.|Starting is the hardest part.@match|Consistency looks good on you.@n_wink|Your habits are waiting.@i_checklist|Don’t overthink it. Just start.@n_go|Good idea: one habit now.@i_bulb|Your future self is counting on you.@hour|It counts even if it’s not perfect.@i_palette|Just start. It gets easier.@domino|You’re closer than you think.@i_target|Got 5 minutes? Do one habit.@i_clock|Showing up is how you win.@i_trophy|Slow and steady wins.@p_bonsai|Small steps, every day.@i_footsteps|Aim small. Do it daily.@i_target|You’ve done harder things.@m|Do one thing you’ll be proud of.@i_star|Done is better than perfect.@i_pencil|Make today count.|Small wins add up.@i_coin|Pick one habit and do it now.|You’ll feel better after it.@i_guitar|Every day adds one more brick.@bricks|Do it even if nobody sees it.|Do it now, not later.@hour|Don’t skip today.|Show up today.|Just start.|One habit now?@n_hi|Keep going.@compass|Start small.@p_sprout|Less thinking. More doing.@i_brain|Ready for one habit?@rocket");
        return out;
    }

    /** Nothing is due today, but a times-a-week habit could be done: an offer, without the hurry */
    private void free(Slot slot) {
        int more = weekGoal - weekDone;
        if (slot == Slot.LAST) return;
        say(again(), "r.any", "match,flame0,i_sunrise", .5, "Nothing due, but you can start.@match|A free day. Good day to restart.|Day 1~can be today.");
        say(again() && best >= 3, "r.best", "medal,i_trophy,p_phoenix", .45, "{best} days~was your best streak. Beat it.|You did {best} days in a row. Go again.");
        say(true, "w.free", sky(), 0, "Get ahead of your week.@plane|Nothing due today. Do one anyway?|A bonus habit today?@i_star|Do one now, rest later.|Make your week easier today.|An easy win, if you want it.|Free day. Do one if you like.@rocket|Nothing due. Surprise yourself.@n_wink");
        say(more >= 2, "w.more", "steps,i_calendar", .15, "{more} more to do this week.|{more} left this week. One today?|Do one of this week’s {more} today.");
        say(more == 1, "w.last", "i_target,i_puzzle", .4, "One more and your week is done.|Finish your week today.|Last one for this week.");
        habit(usualNow(), "h.usual", .42, "You usually do this now.|This is your usual time.|Same time as always.");
        habit(!step.isEmpty() && step.length() <= LONGEST && open(step), "h.step", .18, step.replace("|", " "));
        habit(true, "h.free", .1, "Not due today. Do it anyway?|A good day for it.|If you feel like it today.|An easy one for today.");
        say(!app.isEmpty(), "y.app", "phone,n_smug", .5, "{app} can wait.|One habit first. Then {app}.|Less {app}. More you.");
        say(slot == Slot.EVE, "w.eve", "dusk,sea,city", .1, "The evening is still yours.|No rush. A nice way to end today.|One calm habit for tonight.");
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
            double v = Math.min(rest, 30) / 30. + luck.nextDouble() * .45 - (kin <= 0 ? .8 : kin == 1 ? .25 : 0) - (rest < 7 ? .4 : 0) - (was("a." + d.words.charAt(0)) == (int) today ? .12 : 0);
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
            case "blooms": case "dots": case "waves": case "way": case "shapes": if (id.startsWith("peak")) return false; break; // (about your mountain: no flowers)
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
