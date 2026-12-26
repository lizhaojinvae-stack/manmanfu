package cn.zanqian.shouzhang;

import android.Manifest;
import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.service.notification.StatusBarNotification;
import java.util.UUID;

/** User-initiated loopback through Android. A test can never enqueue a transaction. */
final class NotificationCheck {
    private static final String CHANNEL = "check-listener";
    private static final int ID = 401;
    static final int REQUEST = 81;
    private static String token;
    static volatile String status = "";

    static void clear() {
        token = null;
        status = "";
        PaymentListener.scanStatus = "";
    }

    private static void finish(String state) {
        status = state;
        token = null;
        JournalActivity.refreshPayments();
    }

    static void start(Activity a, boolean askPermission) {
        if (!PaymentInbox.enabled(a) || !PaymentInbox.granted(a) || PaymentListener.active == null) {
            finish("disconnected");
            return;
        }
        if (Build.VERSION.SDK_INT >= 33 &&
                a.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            if (askPermission) a.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},REQUEST);
            else finish("blocked");
            return;
        }
        NotificationManager nm = a.getSystemService(NotificationManager.class);
        try {
            nm.createNotificationChannel(new NotificationChannel(CHANNEL,"自动记账自检",NotificationManager.IMPORTANCE_LOW));
            if (!nm.areNotificationsEnabled() || nm.getNotificationChannel(CHANNEL).getImportance() == NotificationManager.IMPORTANCE_NONE) {
                finish("blocked");
                return;
            }
            final String id = UUID.randomUUID().toString();
            token = id;
            status = "checking";
            JournalActivity.refreshPayments();
            Notification test = new Notification.Builder(a,CHANNEL)
                .setContentTitle("慢慢富 · 通知自检")
                .setContentText("测试金额 ¥0.01，仅用于检查通知，不会记账。")
                .setSmallIcon(android.R.drawable.ic_dialog_info).setLocalOnly(true)
                .setTimeoutAfter(8000).build();
            nm.notify(id,ID,test);
            new Handler(Looper.getMainLooper()).postDelayed(() -> {
                if (id.equals(token)) finish("timeout");
            },8500);
        } catch (RuntimeException e) { finish("blocked"); }
    }

    static void receive(Context context, StatusBarNotification sbn) {
        if (token == null || !token.equals(sbn.getTag()) || sbn.getId()!=ID) return;
        CharSequence text = sbn.getNotification().extras.getCharSequence(Notification.EXTRA_TEXT);
        PaymentParser parsed = PaymentParser.parse(PaymentParser.WECHAT,"微信支付凭证",text == null ? "" : text.toString());
        finish(parsed != null && parsed.cents == 1 ? "passed" : "hidden");
        context.getSystemService(NotificationManager.class).cancel(sbn.getTag(),ID);
    }
}
