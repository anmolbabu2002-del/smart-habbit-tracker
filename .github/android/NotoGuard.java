package com.anmoljha.ultradian;

import android.app.Activity;
import android.app.admin.DeviceAdminReceiver;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;

/**
 * Uninstall protection, only for people who ask for it: Android's own "device admin" switch, which keeps an app from
 * being uninstalled until it's turned off again. Noto asks for none of the powers that can come with it
 * (res/xml/noto_guard.xml lists nothing), and the way out is always open: Noto's Settings, or the phone's own.
 */
public class NotoGuard extends DeviceAdminReceiver {
    private static ComponentName me(Context c) { return new ComponentName(c, NotoGuard.class); }
    private static DevicePolicyManager dpm(Context c) { return (DevicePolicyManager) c.getSystemService(Context.DEVICE_POLICY_SERVICE); }

    static boolean on(Context c) {
        try { return dpm(c) != null && dpm(c).isAdminActive(me(c)); } catch (Exception e) { return false; }
    }

    /** Android's own question, on top of Noto's. (It refuses to open as a new task, so it needs the app's screen.) */
    static boolean ask(Activity a) {
        if (a == null) return false;
        try {
            a.startActivity(new Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN)
                .putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, me(a))
                .putExtra(DevicePolicyManager.EXTRA_ADD_EXPLANATION, a.getString(R.string.guard_why)));
            return true;
        } catch (Exception e) { return false; }
    }

    static void off(Context c) {
        try { dpm(c).removeActiveAdmin(me(c)); } catch (Exception ignored) { }
    }

    /** What Android shows when it's being turned off in the phone's settings */
    @Override
    public CharSequence onDisableRequested(Context c, Intent i) {
        int n = HabitLock.prefs(c).getInt("streak", 0);
        return "You turned this on to protect " + (n > 1 ? "your " + n + "-day streak" : "your habits") + ". Turning it off lets Noto be uninstalled.";
    }
}
