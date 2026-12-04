package com.anmoljha.ultradian;

import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;

/**
 * Do Not Disturb during a focus session (optional, needs "Do Not Disturb access").
 * Turns it on when a session starts and puts the user's own settings back when it ends,
 * however it ends: finished, given up, app killed (the end alarm calls refresh) or a reboot.
 * Total while it's on: no notification sounds, banners, badges or lights, and nothing new in the
 * notification shade. Calls: allowed, or silenced too (every call, no repeat-caller exception).
 * Alarms: ring, or silenced too. Turned off from the quick settings mid-session? It's put back.
 */
final class FocusDnd {
    private FocusDnd() {}

    static boolean granted(Context c) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return false;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        return nm != null && nm.isNotificationPolicyAccessGranted();
    }

    static void sync(Context c) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        SharedPreferences p = HabitLock.prefs(c);
        boolean applied = p.getBoolean("dndApplied", false);
        boolean want = HabitLock.focusActive(c) && p.getBoolean("focusDnd", false) && granted(c);
        try {
            if (want && applied && nm.getCurrentInterruptionFilter() != NotificationManager.INTERRUPTION_FILTER_PRIORITY) {
                apply(nm, p); // switched off from the quick settings during the session: back on
                Diag.log(c, "focus: Do Not Disturb was turned off mid-session, put back");
            } else if (want && !applied) {
                NotificationManager.Policy old = nm.getNotificationPolicy();
                SharedPreferences.Editor e = p.edit()
                    .putInt("dndPrevFilter", nm.getCurrentInterruptionFilter())
                    .putBoolean("dndHadPolicy", old != null);
                if (old != null) {
                    e.putInt("dndPrevCats", old.priorityCategories)
                     .putInt("dndPrevCalls", old.priorityCallSenders)
                     .putInt("dndPrevMsgs", old.priorityMessageSenders)
                     .putInt("dndPrevVisual", Build.VERSION.SDK_INT >= Build.VERSION_CODES.N ? old.suppressedVisualEffects : 0);
                }
                e.putBoolean("dndApplied", true).apply();
                apply(nm, p);
            } else if (!want && applied) {
                restore(c, nm, p);
            }
        } catch (Exception ignored) {
            // access was taken away mid-session: nothing we can change; forget our part
            if (!want) p.edit().putBoolean("dndApplied", false).apply();
        }
    }

    /** The focus policy: only what's allowed (calls, alarms, what you play yourself) gets through; nothing is shown */
    private static void apply(NotificationManager nm, SharedPreferences p) {
        int cats = 0;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            cats |= NotificationManager.Policy.PRIORITY_CATEGORY_MEDIA; // only what you play yourself (and the timer's own end sound)
            if (!p.getBoolean("focusAlarms", false)) cats |= NotificationManager.Policy.PRIORITY_CATEGORY_ALARMS;
        }
        if (!p.getBoolean("focusCalls", false)) cats |= NotificationManager.Policy.PRIORITY_CATEGORY_CALLS | NotificationManager.Policy.PRIORITY_CATEGORY_REPEAT_CALLERS;
        // hide what's silenced too: without this, Android still shows silenced notifications as
        // banners, badges and in the shade (just without a sound)
        int hide = 0;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            hide = NotificationManager.Policy.SUPPRESSED_EFFECT_FULL_SCREEN_INTENT | NotificationManager.Policy.SUPPRESSED_EFFECT_LIGHTS
                | NotificationManager.Policy.SUPPRESSED_EFFECT_PEEK | NotificationManager.Policy.SUPPRESSED_EFFECT_STATUS_BAR
                | NotificationManager.Policy.SUPPRESSED_EFFECT_BADGE | NotificationManager.Policy.SUPPRESSED_EFFECT_AMBIENT
                | NotificationManager.Policy.SUPPRESSED_EFFECT_NOTIFICATION_LIST;
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            hide = NotificationManager.Policy.SUPPRESSED_EFFECT_SCREEN_OFF | NotificationManager.Policy.SUPPRESSED_EFFECT_SCREEN_ON;
        }
        int any = NotificationManager.Policy.PRIORITY_SENDERS_ANY;
        NotificationManager.Policy policy = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
            ? new NotificationManager.Policy(cats, any, any, hide, NotificationManager.Policy.CONVERSATION_SENDERS_NONE)
            : Build.VERSION.SDK_INT >= Build.VERSION_CODES.N ? new NotificationManager.Policy(cats, any, any, hide) : new NotificationManager.Policy(cats, any, any);
        nm.setNotificationPolicy(policy);
        nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY);
    }

    private static void restore(Context c, NotificationManager nm, SharedPreferences p) {
        if (granted(c)) {
            if (p.getBoolean("dndHadPolicy", false)) {
                NotificationManager.Policy prev = Build.VERSION.SDK_INT >= Build.VERSION_CODES.N
                    ? new NotificationManager.Policy(p.getInt("dndPrevCats", 0), p.getInt("dndPrevCalls", 0), p.getInt("dndPrevMsgs", 0), p.getInt("dndPrevVisual", 0))
                    : new NotificationManager.Policy(p.getInt("dndPrevCats", 0), p.getInt("dndPrevCalls", 0), p.getInt("dndPrevMsgs", 0));
                nm.setNotificationPolicy(prev);
            }
            int f = p.getInt("dndPrevFilter", NotificationManager.INTERRUPTION_FILTER_ALL);
            nm.setInterruptionFilter(f == NotificationManager.INTERRUPTION_FILTER_UNKNOWN ? NotificationManager.INTERRUPTION_FILTER_ALL : f);
        }
        p.edit().putBoolean("dndApplied", false).apply();
    }
}
