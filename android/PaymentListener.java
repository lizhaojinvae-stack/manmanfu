package cn.zanqian.shouzhang;

import android.app.Notification;
import android.content.Context;
import android.os.Build;
import android.os.Bundle;
import android.os.Parcelable;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;

public final class PaymentListener extends NotificationListenerService {
    private static final ExecutorService worker = Executors.newSingleThreadExecutor();
    static volatile PaymentListener active;
    static volatile String scanStatus = "";
    static volatile long wxSeen, aliSeen;

    @Override public void onListenerConnected() {
        active = this;
        JournalActivity.refreshPayments();
    }
    @Override public void onListenerDisconnected() {
        if (active == this) active = null;
        JournalActivity.refreshPayments();
        if (PaymentInbox.enabled(this)) reconnect(this);
    }
    @Override public void onDestroy() {
        if (active == this) active = null;
        JournalActivity.refreshPayments();
        super.onDestroy();
    }

    static void reconnect(Context c) {
        try {
            if (active == null && (Build.VERSION.SDK_INT < 27 || PaymentInbox.granted(c)))
                requestRebind(PaymentInbox.listener(c));
        } catch (SecurityException ignored) { /* Access can be withdrawn while reconnecting. */ }
    }

    @Override public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn != null && getPackageName().equals(sbn.getPackageName())) {
            NotificationCheck.receive(this,sbn);
            return;
        }
        capture(getApplicationContext(), sbn);
    }

    static void capture(Context context, StatusBarNotification sbn) {
        if (!eligible(context,sbn)) return;
        if (PaymentParser.source(sbn.getPackageName())==PaymentParser.WX) wxSeen=sbn.getPostTime();
        else aliSeen=sbn.getPostTime();
        worker.execute(() -> {
            String result = process(context,sbn);
            if (!"other".equals(result)) JournalActivity.refreshPayments();
        });
    }

    private static boolean eligible(Context context, StatusBarNotification sbn) {
        if (sbn == null || !PaymentInbox.accepts(context,PaymentParser.source(sbn.getPackageName()),sbn.getPostTime()))
            return false;
        Notification n = sbn.getNotification();
        return n != null && (n.flags & (Notification.FLAG_GROUP_SUMMARY | Notification.FLAG_ONGOING_EVENT)) == 0;
    }

    // An explicit recovery action: only currently visible, selected, post-consent notifications.
    static void inspectActive() {
        PaymentListener listener = active;
        if (listener == null || !PaymentInbox.enabled(listener)) {
            scanStatus="disconnected";
            JournalActivity.refreshPayments();
            return;
        }
        scanStatus="checking";
        JournalActivity.refreshPayments();
        worker.execute(() -> {
            String outcome = "empty";
            long cutoff = System.currentTimeMillis() - 3600000L;
            try {
                StatusBarNotification[] items = listener.getActiveNotifications();
                if (items == null || active != listener) outcome="disconnected";
                else for (StatusBarNotification item : items) {
                    if (!eligible(listener,item) || item.getPostTime() < cutoff) continue;
                    String result = process(listener,item);
                    if ("saved".equals(result)) outcome="found";
                    else if ("duplicate".equals(result) && !"found".equals(outcome)) outcome="duplicate";
                    else if ("empty".equals(outcome)) outcome="skipped";
                }
            } catch (RuntimeException ignored) { outcome="disconnected"; }
            scanStatus=PaymentInbox.enabled(listener) ? outcome : "";
            JournalActivity.refreshPayments();
        });
    }

    private static String process(Context c,StatusBarNotification sbn) {
        String pkg = sbn.getPackageName();
        int source = PaymentParser.source(pkg);
        long at = sbn.getPostTime();
        if (!PaymentInbox.accepts(c,source,at)) return "disabled";
        String reason;
        try {
            String[] content = content(sbn.getNotification(),source);
            if (content == null) return "other";
            String title = content[0], body = content[1];
            PaymentParser payment = PaymentParser.parse(pkg,title,body);
            reason = payment == null ? PaymentParser.skippedReason(title,body)
                : PaymentInbox.receive(c,sbn.getKey(),at,payment);
        } catch (JSONException e) { reason="storage"; }
        catch (RuntimeException ignored) { reason="format"; }
        PaymentInbox.report(c,source,at,reason);
        return reason;
    }

    private static String text(CharSequence value) {
        return value == null ? "" : value.toString().trim();
    }

    private static String[] content(Notification n,int source) {
        Bundle b = n.extras;
        if (b == null) return null;
        String title = text(b.getCharSequence(Notification.EXTRA_TITLE));
        String expandedTitle = text(b.getCharSequence(Notification.EXTRA_TITLE_BIG));
        if (title.isEmpty()) title = expandedTitle;
        if (title.length()>80) return null;
        String body;
        if (b.containsKey(Notification.EXTRA_MESSAGES)) {
            // Do not parse conversation history, group chats or a quoted receipt from a contact.
            if (b.getBoolean(Notification.EXTRA_IS_GROUP_CONVERSATION)) return null;
            Parcelable[] items = b.getParcelableArray(Notification.EXTRA_MESSAGES);
            if (items == null || items.length==0) return null;
            String sender;
            if (Build.VERSION.SDK_INT >= 30) {
                List<Notification.MessagingStyle.Message> list = Notification.MessagingStyle.Message
                    .getMessagesFromBundleArray(new Parcelable[]{items[items.length-1]});
                if (list.isEmpty()) return null;
                sender=text(list.get(0).getSender());
                body=text(list.get(0).getText());
            } else {
                if (!(items[items.length-1] instanceof Bundle)) return null;
                Bundle last=(Bundle)items[items.length-1];
                sender=text(last.getCharSequence("sender"));
                body=text(last.getCharSequence("text"));
            }
            String app = source==PaymentParser.WX ? "微信" : "支付宝";
            String official = source==PaymentParser.WX ? "微信支付" : "支付宝";
            if (!official.equals(sender) || !(title.equals(app) || title.equals(official))) return null;
            title=official;
        } else {
            body = text(b.getCharSequence(Notification.EXTRA_BIG_TEXT));
            CharSequence[] lines=b.getCharSequenceArray(Notification.EXTRA_TEXT_LINES);
            if (body.isEmpty() && lines!=null && lines.length>0 && lines.length<=12)
                body=android.text.TextUtils.join("\n",lines);
            if (body.isEmpty()) body=text(b.getCharSequence(Notification.EXTRA_TEXT));
            if ((title.isEmpty() || title.equals("微信") || title.equals("支付宝"))
                    && PaymentParser.acceptsTitle(source,expandedTitle,body)) title=expandedTitle;
        }
        if (!PaymentParser.acceptsTitle(source,title,body)) return null;
        return new String[]{title,body};
    }
}
