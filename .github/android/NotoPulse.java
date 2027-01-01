package com.anmoljha.ultradian;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;

/**
 * A second way to wake up. The reminders, the icon and Habit Lock go by exact alarms, and some phones drop those (after
 * an update, or to save battery): then everything would stay silent until the app is opened. So Android also runs
 * this about every half hour, which looks at the day and sets the alarms again. It needs no permission and no network.
 */
public class NotoPulse extends JobService {
    private static final int JOB = 7341;

    static void plan(Context c) {
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        for (JobInfo j : js.getAllPendingJobs()) if (j.getId() == JOB) return; // (planning it again would start its half hour over)
        js.schedule(new JobInfo.Builder(JOB, new ComponentName(c, NotoPulse.class)).setPeriodic(30 * 60_000L).setPersisted(true).build());
    }

    @Override public boolean onStartJob(JobParameters p) {
        HabitLock.refresh(getApplicationContext());
        return false; // all done
    }

    @Override public boolean onStopJob(JobParameters p) { return false; }
}
