package com.anmoljha.ultradian;

import android.app.Activity;
import android.graphics.Bitmap;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.WindowManager;
import android.widget.ImageView;
import android.widget.TextView;

/**
 * A habit's alarm, full screen (also over the lock screen): the time, the habit with its icon,
 * a line to get going, and Stop / Snooze. The sound comes from the alarm notification, so
 * closing this page any way at all never leaves it ringing without a way to stop it.
 */
public class AlarmActivity extends Activity {
    private final Handler handler = new Handler(Looper.getMainLooper());

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        setContentView(R.layout.alarm_screen);
        show();
        findViewById(R.id.alarm_stop).setOnClickListener(v -> {
            HabitReminders.stopAlarm(this);
            HabitLock.refresh(this);
            finish();
        });
        findViewById(R.id.alarm_snooze).setOnClickListener(v -> {
            HabitReminders.snooze(this);
            HabitLock.refresh(this);
            finish();
        });
    }

    @Override
    protected void onNewIntent(android.content.Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        show();
    }

    private void show() {
        android.content.Intent in = getIntent();
        // the alarm rings for a minute; then this page goes too
        handler.removeCallbacksAndMessages(null);
        handler.postDelayed(this::finish, 61_000L);
        findViewById(R.id.alarm_snooze).setVisibility(in.getBooleanExtra("snooze", true) ? android.view.View.VISIBLE : android.view.View.GONE); // (three times a day)
        ((TextView) findViewById(R.id.alarm_time)).setText(in.getStringExtra("time"));
        ((TextView) findViewById(R.id.alarm_title)).setText(in.getStringExtra("title"));
        ((TextView) findViewById(R.id.alarm_text)).setText(in.getStringExtra("text"));
        // the habit's own icon under Noto's clock; hidden if its picture isn't there (never a second Noto)
        ImageView icon = findViewById(R.id.alarm_icon);
        Bitmap art = null;
        String id = in.getStringExtra("id");
        if (id != null) for (NotoWidget.Habit h : NotoWidget.habits(this)) if (id.equals(h.id)) art = HabitReminders.habitIcon(this, h);
        if (art != null) icon.setImageBitmap(art);
        else icon.setVisibility(android.view.View.GONE);
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        super.onDestroy();
    }
}
