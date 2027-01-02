package com.anmoljha.ultradian;

import android.content.Context;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The app's touch feel: Android's own crisp haptic effects (the ones keyboards and the big apps
 * use), not a plain buzz. Each moment has its own pattern: a tick under the finger, a firm click,
 * a double tap for "done", a rising swell into a click for finishing a habit, a heavy knock for the
 * lock, a stutter for an error. On phones without these effects it falls back to short pulses.
 */
@CapacitorPlugin(name = "Feel")
public class FeelPlugin extends Plugin {

    private Vibrator vibrator() {
        Context c = getContext();
        if (Build.VERSION.SDK_INT >= 31) {
            VibratorManager vm = (VibratorManager) c.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
            return vm != null ? vm.getDefaultVibrator() : null;
        }
        return (Vibrator) c.getSystemService(Context.VIBRATOR_SERVICE);
    }

    @PluginMethod
    public void play(PluginCall call) {
        String name = call.getString("name", "tap");
        try {
            Vibrator v = vibrator();
            if (v != null && v.hasVibrator()) {
                VibrationEffect e = effect(v, name);
                if (e != null) v.vibrate(e);
            }
        } catch (Exception ignored) { /* no vibration: fine */ }
        call.resolve();
    }

    private VibrationEffect effect(Vibrator v, String name) {
        // Android 11+: composed from the phone's tuned primitives (sharp, clean, never mushy)
        if (Build.VERSION.SDK_INT >= 30) {
            int CLICK = VibrationEffect.Composition.PRIMITIVE_CLICK, TICK = VibrationEffect.Composition.PRIMITIVE_TICK;
            int RISE = VibrationEffect.Composition.PRIMITIVE_QUICK_RISE, SLOW = VibrationEffect.Composition.PRIMITIVE_SLOW_RISE;
            int THUD = Build.VERSION.SDK_INT >= 31 ? VibrationEffect.Composition.PRIMITIVE_THUD : CLICK;
            if (v.areAllPrimitivesSupported(CLICK, TICK, RISE, SLOW) && (Build.VERSION.SDK_INT < 31 || v.areAllPrimitivesSupported(THUD))) {
                VibrationEffect.Composition k = VibrationEffect.startComposition();
                switch (name) {
                    case "tick": k.addPrimitive(TICK, 0.7f); break;                                   // the lightest touch
                    case "tap": k.addPrimitive(CLICK, 0.5f); break;                                   // a button under the finger
                    case "click": k.addPrimitive(CLICK, 0.85f); break;                                // something happened
                    case "heavy": k.addPrimitive(THUD, 1f); break;                                    // a weighty knock
                    case "toggle": k.addPrimitive(TICK, 0.9f).addPrimitive(CLICK, 0.6f, 55); break;   // flick
                    case "pop": k.addPrimitive(RISE, 0.5f).addPrimitive(CLICK, 0.8f); break;          // something appears
                    case "success": k.addPrimitive(CLICK, 0.6f).addPrimitive(CLICK, 1f, 70); break;  // done: a bright double tap
                    case "rise": k.addPrimitive(SLOW, 0.6f).addPrimitive(CLICK, 1f); break;           // a habit finished: swell, then click
                    case "notch": k.addPrimitive(CLICK, 1f); break;                                   // the dial, one step: full strength
                    case "notchBig": k.addPrimitive(CLICK, 1f).addPrimitive(THUD, 0.8f); break;       // the dial, every half hour
                    case "hey": k.addPrimitive(CLICK, 0.7f); break;                                   // Noto begins to speak: a tap on the shoulder
                    case "heyBig": k.addPrimitive(CLICK, 0.8f).addPrimitive(CLICK, 1f, 120); break;   // and it can't wait
                    case "warning": k.addPrimitive(CLICK, 0.8f).addPrimitive(TICK, 0.6f, 110); break;
                    case "error": k.addPrimitive(THUD, 0.9f).addPrimitive(THUD, 0.7f, 90).addPrimitive(THUD, 0.5f, 90); break;
                    case "party": k.addPrimitive(RISE, 0.7f).addPrimitive(CLICK, 1f).addPrimitive(CLICK, 0.7f, 120)
                        .addPrimitive(CLICK, 0.85f, 110).addPrimitive(SLOW, 0.5f, 60).addPrimitive(THUD, 1f); break;
                    default: k.addPrimitive(CLICK, 0.6f);
                }
                return k.compose();
            }
        }
        // Android 10: the phone's predefined effects
        if (Build.VERSION.SDK_INT >= 29) {
            switch (name) {
                case "tick": return VibrationEffect.createPredefined(VibrationEffect.EFFECT_TICK);
                case "tap": case "toggle": case "pop": return VibrationEffect.createPredefined(VibrationEffect.EFFECT_CLICK);
                case "click": case "warning": case "hey": return VibrationEffect.createPredefined(VibrationEffect.EFFECT_CLICK);
                case "success": case "error": case "heyBig": return VibrationEffect.createPredefined(VibrationEffect.EFFECT_DOUBLE_CLICK);
                default: return VibrationEffect.createPredefined(VibrationEffect.EFFECT_HEAVY_CLICK);
            }
        }
        // older phones: short pulses
        if (Build.VERSION.SDK_INT >= 26) {
            switch (name) {
                case "tick": return VibrationEffect.createOneShot(8, 90);
                case "notch": return VibrationEffect.createOneShot(18, 255);
                case "tap": case "toggle": case "pop": return VibrationEffect.createOneShot(12, 140);
                case "click": case "warning": case "hey": return VibrationEffect.createOneShot(18, 200);
                case "heyBig": return VibrationEffect.createWaveform(new long[] {0, 18, 110, 26}, new int[] {0, 200, 0, 255}, -1);
                case "success": return VibrationEffect.createWaveform(new long[] {0, 14, 60, 22}, new int[] {0, 180, 0, 255}, -1);
                case "error": return VibrationEffect.createWaveform(new long[] {0, 30, 60, 30, 60, 30}, new int[] {0, 230, 0, 180, 0, 140}, -1);
                case "party": return VibrationEffect.createWaveform(new long[] {0, 20, 90, 20, 90, 20, 90, 45}, new int[] {0, 160, 0, 200, 0, 230, 0, 255}, -1);
                default: return VibrationEffect.createOneShot(30, 255);
            }
        }
        return null;
    }
}
