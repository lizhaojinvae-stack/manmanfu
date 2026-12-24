package cn.zanqian.shouzhang;

import android.app.Notification;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;

public final class PaymentListener extends NotificationListenerService {
    private static final ExecutorService worker = Executors.newSingleThreadExecutor();

    @Override public void onListenerConnected() {
        PaymentInbox.connected = true;
        JournalActivity.refreshPayments();
    }
    @Override public void onListenerDisconnected() {
        PaymentInbox.connected = false;
        JournalActivity.refreshPayments();
    }
    @Override public void onDestroy() {
        PaymentInbox.connected = false;
        super.onDestroy();
    }

    @Override public void onNotificationPosted(StatusBarNotification sbn) {
        capture(getApplicationContext(), sbn);
    }

    static void capture(android.content.Context context, StatusBarNotification sbn) {
        if (sbn == null) return;
        String pkg = sbn.getPackageName();
        int source = PaymentParser.source(pkg);
        if (source == 0 || !PaymentInbox.enabled(context) || (PaymentInbox.mask(context) & source) == 0) return;
        Notification n = sbn.getNotification();
        if (n == null || (n.flags & (Notification.FLAG_GROUP_SUMMARY | Notification.FLAG_ONGOING_EVENT)) != 0) return;
        try {
            Bundle b = n.extras;
            if (b == null || b.containsKey(Notification.EXTRA_MESSAGES)) return;
            CharSequence head = b.getCharSequence(Notification.EXTRA_TITLE);
            CharSequence message = b.getCharSequence(Notification.EXTRA_BIG_TEXT);
            if (message == null || message.length()==0) message=b.getCharSequence(Notification.EXTRA_TEXT);
            if (message == null) message="";
            if (head == null || head.length()>80 || message.length()>1024) return;
            String title = head.toString(), body = message.toString(), key = sbn.getKey();
            long posted = sbn.getPostTime();
            worker.execute(() -> {
                PaymentParser pay = PaymentParser.parse(pkg,title,body);
                if (pay == null) return;
                try {
                    PaymentInbox.receive(context,key,posted,pay);
                    JournalActivity.refreshPayments();
                } catch (JSONException | SecurityException ignored) { /* Never log payment details. */ }
            });
        } catch (RuntimeException ignored) { /* Ignore malformed notification extras. */ }
    }
}
