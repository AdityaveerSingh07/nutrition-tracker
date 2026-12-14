package nutrilog.steps;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ComponentName;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.text.format.DateUtils;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.text.NumberFormat;
import java.util.Locale;

/** The one screen: connect, allow steps, see that it works. */
public final class Main extends Activity {
    private static final int GREEN = Color.rgb(18, 122, 55), INK = Color.rgb(20, 33, 24), SOFT = Color.rgb(88, 104, 93);
    private LinearLayout page;
    private TextView number, status;
    private boolean n0; // nothing counted today
    private boolean busy;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        ScrollView scroll = new ScrollView(this);
        page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        scroll.addView(page);
        scroll.setFitsSystemWindows(true);
        setContentView(scroll);
        if (saved == null) link(getIntent());
    }
    @Override protected void onNewIntent(Intent intent) { super.onNewIntent(intent); setIntent(intent); link(intent); }
    @Override protected void onResume() { super.onResume(); draw(); refresh(); }

    /** Opened from NutriLog's Connect button: nutrilog://link?k=… Always asks first, as any web page could open this. */
    private void link(Intent intent) {
        Uri uri = intent == null ? null : intent.getData();
        if (uri == null || !"nutrilog".equals(uri.getScheme())) return;
        String key = uri.getQueryParameter("k"), now = Steps.prefs(this).getString("key", "");
        if (key == null || !key.matches("[a-z0-9]{32,64}")) { say("That link isn’t complete. Tap Connect in NutriLog again."); return; }
        if (key.equals(now)) return;
        new AlertDialog.Builder(this).setTitle("Connect to NutriLog?")
            .setMessage((now.isEmpty() ? "" : "This replaces the NutriLog account this phone sends steps to now. ") + "This phone will send its daily step count, and nothing else, to the NutriLog account you just came from. Only continue if you tapped Connect in NutriLog yourself.")
            .setPositiveButton("Connect", (d, w) -> {
                Steps.prefs(this).edit().putString("key", key).remove("sent0").remove("sent1").remove("result").remove("when").apply();
                SendJob.schedule(this); draw(); allow();
            }).setNegativeButton("Cancel", null).show();
    }
    private void say(String text) { new AlertDialog.Builder(this).setMessage(text).setPositiveButton("OK", null).show(); }

    /** Asks for Health Connect first, then for the phone's own step sensor. */
    private void allow() {
        if (Steps.hasHealth(this) && !Steps.can(this, Steps.HEALTH)) requestPermissions(new String[] { Steps.HEALTH, Steps.BACKGROUND }, 1);
        else if (!Steps.can(this, Manifest.permission.ACTIVITY_RECOGNITION)) requestPermissions(new String[] { Manifest.permission.ACTIVITY_RECOGNITION }, 2);
        else refresh();
    }
    @Override public void onRequestPermissionsResult(int code, String[] names, int[] answers) {
        super.onRequestPermissionsResult(code, names, answers);
        if (code == 1 && !Steps.can(this, Manifest.permission.ACTIVITY_RECOGNITION)) { requestPermissions(new String[] { Manifest.permission.ACTIVITY_RECOGNITION }, 2); return; }
        if (!Steps.allowed(this)) // refused twice: Android no longer asks, so open the settings page
            startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
        draw(); refresh();
    }

    private void refresh() {
        if (busy || !Steps.allowed(this)) return;
        busy = true;
        new Thread(() -> {
            long n = Steps.count(this)[0];
            Steps.Result r = Steps.send(this);
            runOnUiThread(() -> { busy = false; n0 = n == 0; if (isDestroyed()) return; draw(); number.setText(n < 0 ? "–" : NumberFormat.getInstance(new Locale("en", "IN")).format(n)); if (r != Steps.Result.SENT) status.setText(words(r)); });
        }).start();
    }
    private String words(Steps.Result r) {
        switch (r) {
            case NOT_LINKED: return "Not connected yet. In NutriLog, open Steps, then Set up automatic steps, and tap Connect.";
            case NO_ACCESS: return "NutriLog Steps needs permission to read your steps.";
            case OFFLINE: return "No internet. It will try again by itself.";
            case LINK_OFF: return "This link was turned off. Tap Connect in NutriLog again.";
            case FAILED: return "The last count didn’t go through. It will try again by itself.";
            default: long when = Steps.prefs(this).getLong("when", 0); if (n0) return "Connected. No steps counted yet today."; return when == 0 ? "Connected" : System.currentTimeMillis() - when < 60000 ? "Connected. Up to date." : "Connected. Last sent " + DateUtils.getRelativeTimeSpanString(when, System.currentTimeMillis(), DateUtils.MINUTE_IN_MILLIS).toString().toLowerCase(Locale.ENGLISH);
        }
    }

    private void draw() {
        SharedPreferences p = Steps.prefs(this);
        boolean linked = !p.getString("key", "").isEmpty(), allowed = Steps.allowed(this);
        if (linked) SendJob.schedule(this);
        CharSequence was = number == null ? "–" : number.getText();
        page.removeAllViews();
        page.setPadding(dp(22), dp(28), dp(22), dp(28));
        text("NutriLog Steps", 24, INK, true);
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL); card.setPadding(dp(20), dp(20), dp(20), dp(20)); card.setBackground(round(Color.WHITE, 24));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2); lp.topMargin = dp(18); page.addView(card, lp);
        LinearLayout outer = page; page = card;
        text("Steps today", 15, SOFT, false);
        number = text(was.toString(), 46, INK, true);
        status = text(words(!linked ? Steps.Result.NOT_LINKED : !allowed ? Steps.Result.NO_ACCESS : Steps.Result.valueOf(p.getString("result", "SENT"))), 15, SOFT, false);
        page = outer;
        if (!allowed) button("Allow steps", true, v -> allow());
        if (linked && allowed) button("Send now", true, v -> { status.setText("Sending…"); refresh(); });
        button("Open NutriLog", !linked && allowed, v -> open(new Intent(Intent.ACTION_VIEW, Uri.parse(getString(R.string.site)))));
        if (linked) {
            text("Keep it running", 19, INK, true);
            if (xiaomi()) {
                text("Xiaomi phones stop apps in the background. Do both of these once, or steps will only be sent when you open this app:\n\n1. Turn on Autostart for NutriLog Steps.\n2. In Battery saver, choose No restrictions.", 15, SOFT, false);
                button("1. Open Autostart", false, v -> { if (!open(new Intent().setComponent(new ComponentName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity")))) details(); });
                button("2. Open Battery saver", false, v -> { if (!open(new Intent().setComponent(new ComponentName("com.miui.powerkeeper", "com.miui.powerkeeper.ui.HiddenAppsConfigActivity")).putExtra("package_name", getPackageName()).putExtra("package_label", "NutriLog Steps"))) details(); });
            } else {
                text("Steps are sent about every 15 minutes. If your phone stops apps in the background, set Battery to Unrestricted for NutriLog Steps.", 15, SOFT, false);
                button("Open app settings", false, v -> details());
            }
            if (allowed && Build.VERSION.SDK_INT >= 35 && Steps.hasHealth(this) && Steps.can(this, Steps.HEALTH) && !Steps.can(this, Steps.BACKGROUND)) button("Allow reading in the background", false, v -> requestPermissions(new String[] { Steps.BACKGROUND }, 3));
            button("Disconnect this phone", false, v -> { p.edit().remove("key").remove("sent0").remove("sent1").remove("result").remove("when").apply(); SendJob.cancel(this); draw(); });
        }
        text("Privacy: this app reads only your step count and sends only that number and its date to your own NutriLog account. There are no ads and no tracking.", 13, SOFT, false);
    }
    private boolean xiaomi() { return (getString(R.string.maker) + Build.MANUFACTURER + Build.BRAND).toLowerCase(Locale.ROOT).matches(".*(xiaomi|redmi|poco).*"); }
    private void details() { open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); }
    private boolean open(Intent i) { try { startActivity(i); return true; } catch (RuntimeException e) { return false; } }

    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }
    private GradientDrawable round(int color, int r) { GradientDrawable d = new GradientDrawable(); d.setColor(color); d.setCornerRadius(dp(r)); return d; }
    private TextView text(String s, int size, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s); t.setTextSize(size); t.setTextColor(color); t.setLineSpacing(0, 1.15f);
        if (bold) t.setTypeface(Typeface.create("sans-serif-medium", Typeface.BOLD));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2); lp.topMargin = dp(page.getChildCount() == 0 ? 0 : size > 18 && size < 30 ? 28 : 10);
        page.addView(t, lp); return t;
    }
    private void button(String label, boolean main, View.OnClickListener tap) {
        Button b = new Button(this);
        b.setText(label); b.setAllCaps(false); b.setTextSize(16); b.setTextColor(main ? Color.WHITE : GREEN); b.setStateListAnimator(null);
        b.setBackground(round(main ? GREEN : Color.rgb(221, 243, 226), 27)); b.setGravity(Gravity.CENTER); b.setOnClickListener(tap);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, dp(54)); lp.topMargin = dp(12); page.addView(b, lp);
    }
}
