package com.anmoljha.ultradian;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Stop / Snooze on a habit's alarm; wakes Habit Lock at 4 PM, every 15 minutes while it's on, after a restart and after an app update. */
public class HabitLockReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String a = intent == null ? null : intent.getAction();
        if (HabitReminders.ACTION_STOP.equals(a)) HabitReminders.stopAlarm(context);
        else if (HabitReminders.ACTION_SNOOZE.equals(a)) HabitReminders.snooze(context);
        HabitLock.refresh(context);
    }
}
