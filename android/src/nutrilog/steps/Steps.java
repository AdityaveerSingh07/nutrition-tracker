package nutrilog.steps;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.health.connect.AggregateRecordsRequest;
import android.health.connect.AggregateRecordsResponse;
import android.health.connect.HealthConnectException;
import android.health.connect.HealthConnectManager;
import android.health.connect.LocalTimeRangeFilter;
import android.health.connect.datatypes.StepsRecord;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.OutcomeReceiver;
import android.os.SystemClock;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

/** Reads today's and yesterday's steps and sends them to the person's private NutriLog link. Call off the main thread. */
final class Steps {
    static final String HEALTH = "android.permission.health.READ_STEPS", BACKGROUND = "android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND";
    enum Result { SENT, NOT_LINKED, NO_ACCESS, OFFLINE, LINK_OFF, FAILED }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("steps", Context.MODE_PRIVATE); }
    static boolean can(Context c, String permission) { return c.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED; }
    static boolean hasHealth(Context c) { return Build.VERSION.SDK_INT >= 34 && c.getSystemService(HealthConnectManager.class) != null; }
    static boolean allowed(Context c) { return hasHealth(c) && can(c, HEALTH) || can(c, Manifest.permission.ACTIVITY_RECOGNITION); }

    /** The higher of Health Connect and the phone's own sensor: either can be behind, and neither counts steps that were not taken. */
    static synchronized long[] count(Context c) {
        long[] sensor = sensor(c), health = { -1, -1 };
        if (hasHealth(c) && can(c, HEALTH)) for (int i = 0; i < 2; i++) health[i] = Health.day(c, LocalDate.now().minusDays(i));
        return new long[] { Math.max(sensor[0], health[0]), Math.max(sensor[1], health[1]) };
    }

    /** Kept apart because older phones do not have these classes. */
    private static final class Health {
        static long day(Context c, LocalDate day) {
            CompletableFuture<Long> answer = new CompletableFuture<>();
            try {
                LocalDateTime end = day.equals(LocalDate.now()) ? LocalDateTime.now() : day.plusDays(1).atStartOfDay();
                AggregateRecordsRequest<Long> ask = new AggregateRecordsRequest.Builder<Long>(new LocalTimeRangeFilter.Builder().setStartTime(day.atStartOfDay()).setEndTime(end).build())
                    .addAggregationType(StepsRecord.STEPS_COUNT_TOTAL).build();
                c.getSystemService(HealthConnectManager.class).aggregate(ask, Runnable::run, new OutcomeReceiver<AggregateRecordsResponse<Long>, HealthConnectException>() {
                    @Override public void onResult(AggregateRecordsResponse<Long> r) { Long n = r.get(StepsRecord.STEPS_COUNT_TOTAL); answer.complete(n == null ? 0 : n); }
                    @Override public void onError(HealthConnectException e) { answer.complete(-1L); }
                });
                return answer.get(15, TimeUnit.SECONDS);
            } catch (Exception e) { return -1; } // for example, reading in the background is not allowed
        }
    }

    private static long[] sensor(Context c) {
        long[] none = { -1, -1 };
        SensorManager manager = c.getSystemService(SensorManager.class);
        Sensor sensor = manager == null ? null : manager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
        if (sensor == null || !can(c, Manifest.permission.ACTIVITY_RECOGNITION)) return none;
        CompletableFuture<Long> value = new CompletableFuture<>();
        HandlerThread thread = new HandlerThread("steps");
        thread.start();
        SensorEventListener listener = new SensorEventListener() {
            @Override public void onSensorChanged(SensorEvent e) { value.complete((long) e.values[0]); }
            @Override public void onAccuracyChanged(Sensor s, int a) { }
        };
        SharedPreferences p = prefs(c);
        Tally t = new Tally();
        t.counter = p.getLong("counter", -1); t.at = p.getLong("at", 0); t.today = p.getLong("today", 0); t.yesterday = p.getLong("yesterday", 0);
        String day = p.getString("day", null);
        if (day != null) t.day = LocalDate.parse(day);
        try {
            manager.registerListener(listener, sensor, SensorManager.SENSOR_DELAY_NORMAL, 0, new Handler(thread.getLooper()));
            t.read(value.get(4, TimeUnit.SECONDS), System.currentTimeMillis(), SystemClock.elapsedRealtime(), ZoneId.systemDefault());
            p.edit().putLong("counter", t.counter).putLong("at", t.at).putLong("today", t.today).putLong("yesterday", t.yesterday).putString("day", t.day.toString()).commit();
        } catch (Exception e) {
            if (!LocalDate.now().equals(t.day)) return none; // a still phone may not answer; what was counted today stays valid
        } finally { manager.unregisterListener(listener); thread.quitSafely(); }
        return new long[] { t.today, t.yesterday };
    }

    static synchronized Result send(Context c) {
        SharedPreferences p = prefs(c);
        String key = p.getString("key", "");
        if (key.isEmpty()) return Result.NOT_LINKED;
        if (!allowed(c)) return Result.NO_ACCESS;
        long[] counts = count(c);
        if (counts[0] < 0 && counts[1] < 0) return Result.NO_ACCESS;
        Result result = Result.SENT;
        for (int i = 1; i >= 0; i--) {
            // The day goes with the number, so yesterday's final count lands on yesterday.
            String id = counts[i] + "d" + LocalDate.now().minusDays(i).format(DateTimeFormatter.BASIC_ISO_DATE), slot = "sent" + i;
            if (counts[i] <= 0 || counts[i] > 200000 || id.equals(p.getString(slot, ""))) continue;
            Result r = post(c.getString(R.string.receiver) + key + "/in?documentId=" + id);
            if (r != Result.SENT) { result = r; break; }
            p.edit().putString(slot, id).commit();
        }
        p.edit().putString("result", result.name()).putLong("when", result == Result.SENT ? System.currentTimeMillis() : p.getLong("when", 0)).commit();
        return result;
    }

    private static Result post(String url) {
        HttpURLConnection http = null;
        try {
            http = (HttpURLConnection) new URL(url).openConnection();
            http.setConnectTimeout(15000); http.setReadTimeout(15000);
            http.setRequestMethod("POST"); http.setDoOutput(true);
            http.setRequestProperty("Content-Type", "application/json");
            try (OutputStream out = http.getOutputStream()) { out.write("{}".getBytes()); }
            int code = http.getResponseCode();
            // 409: this exact count is already waiting to be collected.
            return code == 200 || code == 409 ? Result.SENT : code == 403 || code == 404 ? Result.LINK_OFF : Result.FAILED;
        } catch (java.io.IOException e) { return Result.OFFLINE; } finally { if (http != null) http.disconnect(); }
    }
}
