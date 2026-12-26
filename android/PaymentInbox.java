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
    static ComponentName listener(Context c) { return new ComponentName(c, PaymentListener.class); }
    static boolean granted(Context c) {
        // Android 8.0 has no access-query API. A bound listener already has system consent.
        if (android.os.Build.VERSION.SDK_INT < 27) return PaymentListener.active != null;
        return c.getSystemService(NotificationManager.class).isNotificationListenerAccessGranted(listener(c));
    }
    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }
    static int mask(Context c) { return prefs(c).getInt("sources", 3); }
    static boolean enabled(Context c) { return prefs(c).getBoolean("enabled", false); }
    static boolean accepts(Context c,int source,long at) {
        return source!=0 && enabled(c) && (mask(c) & source)!=0 &&
            at>=prefs(c).getLong("since"+source,prefs(c).getLong("since",0));
    }

    static synchronized boolean configure(Context c, boolean on, int sources) {
        if (sources < 0 || sources > 3 || (on && (!granted(c) || sources == 0))) return false;
        SharedPreferences p = prefs(c);
        SharedPreferences.Editor edit=p.edit().putBoolean("enabled",on).putInt("sources",sources);
        for (int source : new int[]{PaymentParser.WX, PaymentParser.ALI}) {
            if (!on || !enabled(c) || ((mask(c) ^ sources) & source)!=0) {
                edit.putLong("since"+source,System.currentTimeMillis());
                edit.remove("at"+source).remove("reason"+source);
                if (source==PaymentParser.WX) PaymentListener.wxSeen=0;
                else PaymentListener.aliSeen=0;
            }
        }
        boolean ok = edit.commit();
        if (!on) NotificationCheck.clear();
        return ok;
    }

    // Only the most recent status code and timestamp per selected app, never the notification text.
    static synchronized void report(Context c,int source,long at,String reason) {
        SharedPreferences p = prefs(c);
        if (!accepts(c,source,at) || at < p.getLong("at"+source,0)) return;
        if (at == p.getLong("at"+source,0) && "saved".equals(p.getString("reason"+source,""))) return;
        p.edit().putLong("at"+source,at).putString("reason"+source,reason).apply();
    }
    private static JSONObject last(SharedPreferences p,int source) throws JSONException {
        long seen = source==PaymentParser.WX ? PaymentListener.wxSeen : PaymentListener.aliSeen;
        return new JSONObject().put("at",p.getLong("at"+source,0)).put("reason",p.getString("reason"+source,""))
            .put("seen",seen);
    }
    private static String fingerprint(String value) {
        try {
            byte[] bytes = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            return android.util.Base64.encodeToString(bytes,android.util.Base64.NO_WRAP);
        } catch (java.security.NoSuchAlgorithmException e) { throw new AssertionError(e); }
    }
    static synchronized String receive(Context c, String key, long at, PaymentParser pay) throws JSONException {
        SharedPreferences p = prefs(c);
        if (!accepts(c,pay.source,at) || !granted(c)) return "disabled";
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
            if (age <= (ordered ? 86400000L : 90000L) && signature.equals(prev.optString("signature"))) return "duplicate";
            if (age <= 8000 && !shortKey.isEmpty() && shortKey.equals(prev.optString("short"))) return "duplicate";
            if (age <= 86400000L && i >= seen.length() - 255) fresh.put(prev);
        }
        fresh.put(new JSONObject().put("signature",signature).put("short",shortKey).put("at",at));
        JSONArray pending = new JSONArray(p.getString("pending","[]"));
        if (pending.length() >= 1000) {
            p.edit().putBoolean("overflow",true).commit();
            return "full";
        }
        pending.put(new JSONObject().put("id",UUID.randomUUID().toString()).put("at",at)
            .put("merchant",pay.merchant).put("source",pay.source).put("amount",pay.cents));
        return p.edit().putString("pending",pending.toString()).putString("seen",fresh.toString()).commit()
            ? "saved" : "storage";
    }
    static synchronized String snapshot(Context c) {
        SharedPreferences p = prefs(c);
        try {
            return new JSONObject().put("granted",granted(c)).put("connected",PaymentListener.active != null)
                .put("wx",last(p,PaymentParser.WX)).put("ali",last(p,PaymentParser.ALI))
                .put("check",NotificationCheck.status).put("scan",PaymentListener.scanStatus)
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
