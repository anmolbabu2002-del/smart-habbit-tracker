package com.anmoljha.ultradian;

import android.os.Bundle;
import android.os.SystemClock;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    /** The web app has drawn its first screen (set by HabitLockPlugin.appReady) */
    static volatile boolean webReady = false;
    /** Ultradian is the app in front right now (known first hand, so Habit Lock needn't wait for the phone's record) */
    static volatile boolean inFront = false;

    private static long broughtBack = 0;
    private boolean left = false; // the user (or we) left it: then closing is right

    @Override
    public void onCreate(Bundle savedInstanceState) {
        AppIcon.appVisible = true; // from the first moment: an icon changed while the app opens can close it
        // the app icon shows the instant it's tapped, and stays until the first screen is drawn
        // (never longer than 2.5 s)
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        final long t0 = SystemClock.uptimeMillis();
        splash.setKeepOnScreenCondition(() -> !webReady && SystemClock.uptimeMillis() - t0 < 2500);
        registerPlugin(SystemBarsPlugin.class);
        registerPlugin(HabitLockPlugin.class);
        registerPlugin(NotoVoicePlugin.class);
        registerPlugin(FeelPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onStart() {
        AppIcon.appVisible = true;
        super.onStart();
    }

    @Override
    public void onResume() {
        super.onResume();
        left = false;
        AppIcon.appVisible = true;
        inFront = true;
        FocusPin.onResume(this);
    }

    @Override
    public void onPause() {
        inFront = false;
        FocusPin.onPause();
        super.onPause();
    }

    @Override
    public void onStop() {
        super.onStop();
        // the app is off screen: now it's safe to change Noto's mood on the home screen
        AppIcon.appVisible = false;
        AppIcon.leftAt = SystemClock.elapsedRealtime();
        HabitLock.prefs(getApplicationContext()).edit().putString("openedDay", HabitLock.today()).apply(); // (looked in today: NotoDay.looked)
        AppIcon.sync(getApplicationContext());
    }

    @Override public void onUserLeaveHint() { left = true; super.onUserLeaveHint(); }
    @Override public boolean moveTaskToBack(boolean nonRoot) { left = true; return super.moveTaskToBack(nonRoot); }
    @Override public void finish() { left = true; super.finish(); }
    @Override public void finishAndRemoveTask() { left = true; super.finishAndRemoveTask(); }

    /** Android closed it by itself because its icon had changed just before it was opened: open it again, once */
    @Override
    public void onDestroy() {
        long now = SystemClock.elapsedRealtime();
        boolean swept = isFinishing() && !left && AppIcon.changedAt > 0 && now - AppIcon.changedAt < 20_000 && (broughtBack == 0 || now - broughtBack > 20_000);
        super.onDestroy();
        AppIcon.appVisible = false;
        android.os.PowerManager pm = (android.os.PowerManager) getSystemService(POWER_SERVICE);
        if (!swept || pm == null || !pm.isInteractive()) return;
        broughtBack = now;
        try {
            android.content.Intent again = getPackageManager().getLaunchIntentForPackage(getPackageName());
            if (again != null) getApplicationContext().startActivity(again.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK));
            Diag.log(getApplicationContext(), "closed by its own icon change: opened again");
        } catch (Exception ignored) { /* the user opens it again */ }
    }
}
