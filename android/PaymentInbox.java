package cn.zanqian.shouzhang;

import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Private handoff from the listener to the WebView. Only normalized payments cross the bridge. */
final class PaymentInbox {
    static final String PREFS = "payment-inbox";
    static volatile boolean connected;
    static ComponentName listener(Context c) { return new ComponentName(c, PaymentListener.class); }
    static boolean granted(Context c) {
        // Android 8.0 has no access-query API. A bound listener already has system consent.
        if (android.os.Build.VERSION.SDK_INT < 27) return connected;
        return c.getSystemService(NotificationManager.class).isNotificationListenerAccessGranted(listener(c));
    }
    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }
    static int mask(Context c) { return prefs(c).getInt("sources", 3); }
    static boolean enabled(Context c) { return prefs(c).getBoolean("enabled", false); }

    static synchronized boolean configure(Context c, boolean on, int sources) {
        if (sources < 0 || sources > 3 || (on && (!granted(c) || sources == 0))) return false;
        return prefs(c).edit().putBoolean("enabled",on).putInt("sources",sources)
            .putLong("since",System.currentTimeMillis()).commit();
    }
    private static String fingerprint(String value) {
        try {
            byte[] bytes = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            return android.util.Base64.encodeToString(bytes,android.util.Base64.NO_WRAP);
        } catch (java.security.NoSuchAlgorithmException e) { throw new AssertionError(e); }
    }
    static synchronized void receive(Context c, String key, long at, PaymentParser pay) throws JSONException {
        SharedPreferences p = prefs(c);
        if (!enabled(c) || (mask(c) & pay.source)==0 || at < p.getLong("since",0) || !granted(c)) return;
        String base = pay.source + ":" + pay.cents + ":";
        // Notification updates often change the text. Keep distinct order numbers independent.
        boolean ordered = !pay.order.isEmpty();
        String signature = fingerprint(base + (ordered ? "order:" + pay.order : "key:" + key + ":" + pay.merchant));
        String shortKey = !ordered && !pay.merchant.isEmpty() ? fingerprint(base + pay.merchant) : "";
        JSONArray seen = new JSONArray(p.getString("seen","[]"));
        JSONArray fresh = new JSONArray();
        for (int i = 0; i < seen.length(); i++) {
            JSONObject prev = seen.getJSONObject(i);
            long age = Math.abs(at - prev.getLong("at"));
            if (age <= (ordered ? 86400000L : 90000L) && signature.equals(prev.optString("signature"))) return;
            if (age <= 8000 && !shortKey.isEmpty() && shortKey.equals(prev.optString("short"))) return;
            if (age <= 86400000L && i >= seen.length() - 255) fresh.put(prev);
        }
        fresh.put(new JSONObject().put("signature",signature).put("short",shortKey).put("at",at));
        JSONArray pending = new JSONArray(p.getString("pending","[]"));
        if (pending.length() >= 1000) {
            p.edit().putBoolean("overflow",true).commit();
            return;
        }
        pending.put(new JSONObject().put("id",UUID.randomUUID().toString()).put("at",at)
            .put("merchant",pay.merchant).put("source",pay.source).put("amount",pay.cents));
        p.edit().putString("pending",pending.toString()).putString("seen",fresh.toString()).commit();
    }
    static synchronized String snapshot(Context c) {
        SharedPreferences p = prefs(c);
        try {
            return new JSONObject().put("granted",granted(c)).put("connected",connected)
                .put("enabled",enabled(c)).put("sources",mask(c)).put("overflow",p.getBoolean("overflow",false))
                .put("pending",new JSONArray(p.getString("pending","[]"))).toString();
        } catch (JSONException e) { return "{}"; }
    }
    // Acknowledge only the read prefix. New payments may arrive while JS writes the ledger.
    static synchronized boolean acknowledge(Context c, String lastId) {
        SharedPreferences p = prefs(c);
        try {
            JSONArray events = new JSONArray(p.getString("pending","[]")), keep = new JSONArray();
            boolean found = false;
            for (int i=0; i<events.length(); i++) {
                JSONObject event = events.getJSONObject(i);
                if (found) keep.put(event);
                if (event.getString("id").equals(lastId)) found=true;
            }
            return found && p.edit().putString("pending",keep.toString()).commit();
        } catch (JSONException e) { return false; }
    }
    static void dismissOverflow(Context c) { prefs(c).edit().remove("overflow").apply(); }
}
