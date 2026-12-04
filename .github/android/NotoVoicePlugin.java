package com.anmoljha.ultradian;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.Locale;

/**
 * Noto's ears and voice, both on the phone.
 * - listen: Android's own speech dialog turns what you say into text. The app itself never
 *   records audio, so it needs no microphone permission.
 * - speak: the phone's text-to-speech engine, a little higher and quicker so it sounds like
 *   Noto. It reports each word as it's said ("range"), so the mouth can follow the voice.
 */
@CapacitorPlugin(name = "NotoVoice")
public class NotoVoicePlugin extends Plugin {

    private TextToSpeech tts;
    private boolean ready = false;
    private PluginCall waiting; // a speak call that arrived before the engine was ready

    @Override
    public void load() {
        tts = new TextToSpeech(getContext(), status -> {
            ready = status == TextToSpeech.SUCCESS;
            if (ready) {
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) { emit("start", id, -1, -1); }
                    @Override public void onDone(String id) { emit("done", id, -1, -1); }
                    @Override public void onError(String id) { emit("done", id, -1, -1); }
                    @Override public void onStop(String id, boolean interrupted) { emit("done", id, -1, -1); }
                    @Override public void onRangeStart(String id, int start, int end, int frame) { emit("range", id, start, end); }
                });
            }
            if (waiting != null) { PluginCall c = waiting; waiting = null; if (ready) speak(c); else c.reject("No text-to-speech on this phone"); }
        });
    }

    private void emit(String what, String id, int start, int end) {
        JSObject o = new JSObject();
        o.put("id", id);
        if (start >= 0) { o.put("start", start); o.put("end", end); }
        notifyListeners(what, o);
    }

    @PluginMethod
    public void available(PluginCall call) {
        JSObject o = new JSObject();
        o.put("speak", ready);
        o.put("listen", new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).resolveActivity(getContext().getPackageManager()) != null);
        o.put("wordTimings", Build.VERSION.SDK_INT >= Build.VERSION_CODES.O);
        call.resolve(o);
    }

    @PluginMethod
    public void speak(PluginCall call) {
        if (!ready) {
            if (tts == null) { call.reject("No text-to-speech on this phone"); return; }
            if (waiting != null) waiting.reject("Replaced");
            waiting = call; // the engine is still starting
            return;
        }
        String text = call.getString("text", "");
        String id = call.getString("id", String.valueOf(System.currentTimeMillis()));
        tts.setPitch(call.getFloat("pitch", 1.35f));
        tts.setSpeechRate(call.getFloat("rate", 1.05f));
        String lang = call.getString("lang", "");
        if (!lang.isEmpty()) tts.setLanguage(Locale.forLanguageTag(lang));
        Bundle params = new Bundle();
        params.putString(TextToSpeech.Engine.KEY_PARAM_UTTERANCE_ID, id);
        int r = tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, id);
        if (r == TextToSpeech.ERROR) { call.reject("Couldn't speak"); return; }
        JSObject o = new JSObject();
        o.put("id", id);
        call.resolve(o);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (tts != null) tts.stop();
        call.resolve();
    }

    @PluginMethod
    public void listen(PluginCall call) {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_PROMPT, call.getString("prompt", "Talk to Noto"));
        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) i.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
        if (tts != null) tts.stop(); // Noto stops talking while you talk
        try {
            startActivityForResult(call, i, "heard");
        } catch (ActivityNotFoundException e) {
            call.reject("No speech recognition on this phone");
        }
    }

    @ActivityCallback
    private void heard(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject o = new JSObject();
        String text = "";
        Intent data = result.getData();
        if (result.getResultCode() == Activity.RESULT_OK && data != null) {
            ArrayList<String> r = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            if (r != null && !r.isEmpty() && r.get(0) != null) text = r.get(0);
        }
        o.put("text", text);
        call.resolve(o);
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) { tts.stop(); tts.shutdown(); tts = null; }
    }
}
