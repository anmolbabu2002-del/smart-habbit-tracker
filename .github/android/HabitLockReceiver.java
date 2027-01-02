package com.anmoljha.ultradian;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Done on a notification; Stop / Snooze on a habit's alarm; wakes Habit Lock at 4 PM, every 15 minutes while it's on, after a restart, an app update or a changed clock, and within seconds if the phone kills the lock. */
public class HabitLockReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String a = intent == null ? null : intent.getAction();
        if (HabitLock.BEAT.equals(a)) { HabitLock.onBeat(context); return; }
        if (HabitReminders.ACTION_STOP.equals(a)) HabitReminders.stopAlarm(context);
        else if (HabitReminders.ACTION_SNOOZE.equals(a)) HabitReminders.snooze(context);
        else if (HabitReminders.ACTION_SHOW.equals(a)) { HabitReminders.show(context, intent.getStringExtra("scene")); return; }
        else if (NotoCard.ACTION_DONE.equals(a)) { HabitReminders.answered(context, intent); return; }
        HabitLock.refresh(context);
    }
}
