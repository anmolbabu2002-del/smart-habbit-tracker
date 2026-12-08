package com.anmoljha.ultradian;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.AudioPlaybackConfiguration;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import java.lang.ref.WeakReference;

/**
 * Full lock (a focus setting): Android's own screen pinning holds the timer on screen, so Home and
 * recent apps do nothing. Needs no permission, but Android asks the user to confirm each time and
 * keeps its own way out; whoever takes it meets the normal focus lock (HabitLockService) instead.
 *
 * It lets go when the session ends, and steps aside while a call or an alarm is ringing (unless
 * the user silenced those), because a pinned phone may not show their screens. It's asked for once
 * per session, and again each time the user comes back to the app: never in a loop.
 */
final class FocusPin {
    private FocusPin() {}

    private static final long CHECK_MS = 500;
    private static final Handler handler = new Handler(Looper.getMainLooper());
    private static WeakReference<Activity> activity = new WeakReference<>(null);
    private static boolean resumed = false;
    /** The session (its end time) we've already asked to pin for since the app came to the front */
    private static long askedFor = 0;
    private static boolean steppedAside = false;

    private static final Runnable check = FocusPin::sync;

    static void onResume(Activity a) {
        activity = new WeakReference<>(a);
        resumed = true;
        askedFor = 0;
        soon(600); // once the app is settled in front: pinning only works from there
    }

    static void onPause() {
        resumed = false;
    }

    /** Look again shortly (the session started, ended or changed) */
    static void soon(long ms) {
        handler.removeCallbacks(check);
        handler.postDelayed(check, ms);
    }

    private static void sync() {
        Activity a = activity.get();
        if (a == null || a.isFinishing()) return;
        SharedPreferences p = HabitLock.prefs(a);
        boolean session = HabitLock.focusActive(a) && p.getBoolean("focusPin", false);
        boolean aside = session && ringing(a, p);
        try {
            if (session && !aside) {
                if (steppedAside) { steppedAside = false; askedFor = 0; } // the call or alarm is over
                long until = HabitLock.focusUntil(a);
                if (resumed && askedFor != until && !pinned(a) && !phoneLocked(a)) {
                    askedFor = until;
                    p.edit().putBoolean("focusPinned", true).apply(); // ours to undo, even if the app is killed
                    a.startLockTask();
                    Diag.log(a, "focus: asked Android for full lock");
                }
            } else if (p.getBoolean("focusPinned", false)) {
                // only ever undo our own pinning, not one the user made themselves
                if (pinned(a)) {
                    a.stopLockTask();
                    Diag.log(a, aside ? "focus: full lock stepped aside (ringing)" : "focus: full lock over");
                }
                p.edit().putBoolean("focusPinned", false).apply();
            }
        } catch (Exception e) {
            Diag.log(a, "focus: full lock failed: " + e.getClass().getSimpleName());
        }
        if (aside) steppedAside = true;
        if (session) soon(CHECK_MS);
    }

    private static boolean pinned(Context c) {
        ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
        return am != null && am.getLockTaskModeState() != ActivityManager.LOCK_TASK_MODE_NONE;
    }

    private static boolean phoneLocked(Context c) {
        KeyguardManager km = (KeyguardManager) c.getSystemService(Context.KEYGUARD_SERVICE);
        return km != null && km.isKeyguardLocked();
    }

    /** A call (ringing or going on) or an alarm the user wants to hear. Needs no permission. */
    private static boolean ringing(Context c, SharedPreferences p) {
        AudioManager am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
        if (am == null) return false;
        boolean quiet = p.getBoolean("focusDnd", false) && FocusDnd.granted(c);
        boolean calls = !(quiet && p.getBoolean("focusCalls", false));
        boolean alarms = !(quiet && p.getBoolean("focusAlarms", false));
        int mode = am.getMode();
        if (calls && (mode == AudioManager.MODE_RINGTONE || mode == AudioManager.MODE_IN_CALL)) return true;
        if (alarms && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            for (AudioPlaybackConfiguration x : am.getActivePlaybackConfigurations())
                if (x.getAudioAttributes().getUsage() == AudioAttributes.USAGE_ALARM) return true;
        }
        return false;
    }
}
