package com.anmoljha.ultradian;

import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;

/**
 * Habit Lock's judgement: from the phone's record of apps opening and closing, which locked app (if
 * any) is on the screen now. No Android in here, so every way around the lock can be tested on a
 * computer (.github/android/test/LockWatchTest.java). HabitLockService feeds it and draws the lock.
 *
 * The rule behind all of it: once a locked app has been seen, the lock stays until there is proof
 * that it left. A tapped button, a swipe or a moment without news is not proof.
 */
final class LockWatch {
    static final int OPENED = 1, PAUSED = 2, STOPPED = 23, GONE = 24, SHUT_DOWN = 26, STARTED_UP = 27;

    interface Rules {
        /** Should this app be covered right now? */
        boolean locked(String pkg);
        /** The home screen, recents or the system's own bars: being there proves nothing by itself */
        boolean home(String pkg);
        /** Can this screen shrink into a mini player (picture in picture)? */
        boolean floats(String pkg, String cls);
    }

    /** Opened next to a locked app and still there after this long = both are on screen */
    static final long SETTLE = 1200, SETTLE_SELF = 3000;
    /** After a button on the lock: time to close a floating window or mini player before it's covered again */
    static final long GRACE = 6000;
    /** A home screen opened this soon after a button is that button's doing */
    static final long TAP_WINDOW = 5000;
    /** Screens that really left are stopped well within this */
    static final long STOP_WAIT = 15000;

    private static final class Act { String pkg, cls; int type; long at; }

    private final String self;
    private final Rules rules;
    private final Map<String, Act> acts = new HashMap<>();
    private int pausesSeen = 0, stopsSeen = 0; // does this phone record them at all? (else they can't be judged by)
    private long bootAt = 0;

    /** The app opened last, and when */
    String front = "";
    long frontAt = 0;
    /** The locked app being held, since when, and the last time it was opened */
    String held = null;
    long heldAt = 0;
    private long heldOpenedAt = 0;
    private long leftAt = 0;          // a button on the lock was tapped
    private long stubborn = 0;        // the window that keeps coming back after a button ...
    private int stubbornTaps = 0;     // ... and how many times
    /** Why the lock last came down, for the on-phone record */
    String why = "";

    LockWatch(String self, Rules rules) { this.self = self; this.rules = rules; }

    /** One line of the phone's record. The same line may come again: it changes nothing. True if it was news. */
    boolean event(String pkg, String cls, int type, long at) {
        if (type == SHUT_DOWN || type == STARTED_UP) {
            if (at <= bootAt) return false;
            bootAt = at;
            for (Iterator<Act> it = acts.values().iterator(); it.hasNext();) if (it.next().at < at) it.remove();
            if (frontAt < at) { front = ""; frontAt = 0; }
            return true;
        }
        if (type != OPENED && type != PAUSED && type != STOPPED && type != GONE || pkg == null || at < bootAt) return false;
        if (type == OPENED && at >= frontAt) { front = pkg; frontAt = at; }
        String key = pkg + "/" + cls;
        Act a = acts.get(key);
        if (a == null) { a = new Act(); a.pkg = pkg; a.cls = cls == null ? "" : cls; acts.put(key, a); }
        else if (at < a.at || at == a.at && type == a.type) return false;
        if (type == PAUSED && a.type == OPENED && pausesSeen < 99) pausesSeen++;
        if (type == STOPPED && a.type == PAUSED && stopsSeen < 99) stopsSeen++;
        a.type = type;
        a.at = at;
        return true;
    }

    /** A button on the lock was tapped: the user is on their way out (believed once it shows) */
    void tapped(long now) {
        leftAt = now;
        Act a = showing(held);
        if (a != null && !held.equals(front)) { stubbornTaps = a.at == stubborn ? stubbornTaps + 1 : 1; stubborn = a.at; }
    }

    /** The phone's clock was changed: times from before can't be compared with times from now */
    void clockMoved(long now) {
        acts.clear();
        front = "";
        frontAt = bootAt = leftAt = heldOpenedAt = 0;
        heldAt = now;
    }

    /** Forget screens that closed long ago */
    void tidy(long now) {
        for (Iterator<Act> it = acts.values().iterator(); it.hasNext();) { Act a = it.next(); if (a.type >= STOPPED && now - a.at > 600_000) it.remove(); }
    }

    private Act showing(String pkg) {
        Act best = null;
        for (Act a : acts.values()) if (a.pkg.equals(pkg) && a.type <= PAUSED && (best == null || a.at > best.at)) best = a;
        return best;
    }

    /** Has every screen of this app closed or paused since then? */
    private boolean leftSince(String pkg, long t) {
        boolean any = false;
        for (Act a : acts.values()) if (a.pkg.equals(pkg)) { if (a.type == OPENED) return false; if (a.at >= t) any = true; }
        return any;
    }

    /** A locked app on screen without being the one opened last: split screen, a floating window, a mini player */
    private Act alongside(long now, boolean selfInFront) {
        if (now - leftAt < GRACE) return null;
        Act best = null;
        for (Act a : acts.values()) {
            if (a.type > PAUSED || a.pkg.equals(self) || !rules.locked(a.pkg)) continue;
            boolean on;
            if (a.type == OPENED) // never paused: Android keeps every app you can see and touch "opened"
                on = pausesSeen >= 3 && now - Math.max(frontAt, a.at) > (selfInFront || self.equals(front) ? SETTLE_SELF : SETTLE);
            else // paused but never stopped: still visible
                on = stopsSeen >= 3 && !selfInFront && now - a.at > STOP_WAIT && now - frontAt > SETTLE && (rules.floats(a.pkg, a.cls) || leftAt >= a.at);
            // (a phone that lost the "closed" line would hold you here for ever: after 4 tries, let it rest)
            if (on && a.at == stubborn && stubbornTaps >= 4 && (now - leftAt < 180_000 || a.type == PAUSED && !rules.floats(a.pkg, a.cls))) on = false;
            if (on && (best == null || a.at > best.at)) best = a;
        }
        return best;
    }

    /** The locked app to cover now, or null. selfInFront: Ultradian itself is open (known first hand) */
    String target(long now, boolean selfInFront) {
        if (leftAt > now + 1000) leftAt = 0; // (a clock set back)
        String on = null;
        long openedAt = 0;
        if (!selfInFront && !front.isEmpty() && !front.equals(self) && rules.locked(front)
                // opened last, so in front, unless it has closed since a button was tapped
                && !(leftAt >= frontAt && now - leftAt > 700 && leftSince(front, leftAt))) { on = front; openedAt = frontAt; }
        if (on == null) { Act a = alongside(now, selfInFront); if (a != null) { on = a.pkg; openedAt = a.at; } }
        if (on != null) {
            if (!on.equals(held)) { held = on; heldAt = now; heldOpenedAt = 0; }
            heldOpenedAt = Math.max(heldOpenedAt, openedAt);
            return held;
        }
        if (held == null) return null;
        // held, and nothing says it's in front. The home screen or a swipe is no proof: half a swipe
        // logs "home opened" on some phones, but never the locked app coming back.
        boolean tapped = leftAt >= heldAt;
        why = !rules.locked(held) ? "lock over"
            : selfInFront || self.equals(front) ? "Ultradian opened"
            : tapped && (frontAt >= leftAt && frontAt <= leftAt + TAP_WINDOW || now - leftAt > SETTLE) ? "left with the button"
            : !rules.home(front) && frontAt > heldOpenedAt ? front + " opened"
            : "";
        if (!why.isEmpty()) held = null;
        return held;
    }
}
