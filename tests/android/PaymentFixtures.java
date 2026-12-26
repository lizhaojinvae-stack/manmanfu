package cn.zanqian.shouzhang;

import android.app.Instrumentation;
import android.app.Notification;
import android.os.Bundle;
import android.service.notification.StatusBarNotification;
import org.json.JSONArray;
import org.json.JSONObject;

/** Isolated test device only. Constructs in-memory fixtures without posting a system notification. */
public final class PaymentFixtures extends Instrumentation {
    @Override public void onCreate(Bundle args) {
        super.onCreate(args);
        start();
    }

    private void deliver(String app, int id, String title, String body, int flags) {
        Notification n = new Notification();
        n.flags = flags;
        n.extras.putCharSequence(Notification.EXTRA_TITLE, title);
        n.extras.putCharSequence(Notification.EXTRA_TEXT, body);
        send(app,id,n);
    }
    private void send(String app, int id, Notification n) {
        StatusBarNotification sbn = new StatusBarNotification(app, app, id, null,
            android.os.Process.myUid(), 0, 0, n, android.os.Process.myUserHandle(), System.currentTimeMillis());
        PaymentListener.capture(getTargetContext(),sbn);
    }
    private Notification styled(String sender, String receipt) {
        android.app.Person from = new android.app.Person.Builder().setName(sender).build();
        Notification.MessagingStyle style = new Notification.MessagingStyle(
            new android.app.Person.Builder().setName("测试").build());
        style.addMessage("付款成功 20元",System.currentTimeMillis()-20000,from);
        style.addMessage(receipt,System.currentTimeMillis(),from);
        return new Notification.Builder(getTargetContext(),"fixture").setStyle(style).build();
    }

    @Override public void onStart() {
        Bundle result = new Bundle();
        try {
            JSONObject before = new JSONObject(PaymentInbox.snapshot(getTargetContext()));
            if (!before.getBoolean("enabled") || !before.getBoolean("granted") || before.getInt("sources") != 3
                || before.getJSONArray("pending").length() != 0) throw new Exception("Use an authorized, empty test inbox");
            String wx = PaymentParser.WECHAT, ali = PaymentParser.ALIPAY;
            deliver(wx,10,"微信支付","付款成功 99元",Notification.FLAG_GROUP_SUMMARY);
            deliver("dev.example",11,"微信支付","支付成功 98元",0);
            deliver(ali,12,"支付宝","付款失败 97元",0);
            deliver(wx,13,"微信支付","已收到退款 96元",0);
            deliver(wx,14,"微信支付","微信支付凭证\n商户名称：晚风便利店\n支付金额：￥15.60",0);
            deliver(wx,14,"微信支付","微信支付凭证\n商户名称：晚风便利店\n支付金额：￥15.60",0);
            deliver(ali,15,"支付宝","您已向城市地铁支付3.00元，余额100元",0);
            deliver(ali,16,"支付宝","您已向城市地铁支付3.00元，余额100元",0);
            deliver(wx,17,"微信支付","微信支付凭证\n支付金额：￥28.50\n商户名称：巷口咖啡\n订单号：TEST001",0);
            deliver(wx,18,"微信支付","微信支付凭证\n支付金额：￥28.50\n商户名称：巷口咖啡\n订单号：TEST001",0);
            Notification lines = new Notification();
            lines.extras.putCharSequence(Notification.EXTRA_TITLE,"微信支付");
            lines.extras.putCharSequence(Notification.EXTRA_TEXT,"展开查看");
            lines.extras.putCharSequenceArray(Notification.EXTRA_TEXT_LINES,
                new CharSequence[]{"微信支付凭证","支付金额：￥16.80","商户名称：街角咖啡"});
            send(wx,19,lines);
            send(wx,19,lines);
            Notification expanded = new Notification();
            expanded.extras.putCharSequence(Notification.EXTRA_TITLE,"支付宝");
            expanded.extras.putCharSequence(Notification.EXTRA_TITLE_BIG,"支付成功");
            expanded.extras.putCharSequence(Notification.EXTRA_BIG_TEXT,"实付 2.30元，商户：微风便利店");
            send(ali,20,expanded);
            if (android.os.Build.VERSION.SDK_INT>=30) {
                send(wx,21,styled("同学","微信支付凭证 支付金额：￥600元"));
                send(wx,22,styled("微信支付","微信支付凭证 支付金额：￥13.51元"));
            }
            deliver(ali,23,"支付宝","您已付款，查看详情",0);
            Thread.sleep(1700);
            JSONArray arr = new JSONObject(PaymentInbox.snapshot(getTargetContext())).getJSONArray("pending");
            int expected = android.os.Build.VERSION.SDK_INT>=30 ? 6 : 5;
            if (arr.length()!=expected || arr.getJSONObject(0).getInt("amount")!=1560
                || arr.getJSONObject(1).getInt("amount")!=300 || arr.getJSONObject(2).getInt("amount")!=2850
                || arr.getJSONObject(3).getInt("amount")!=1680 || arr.getJSONObject(4).getInt("amount")!=230
                || (expected==6 && arr.getJSONObject(5).getInt("amount")!=1351)
                || arr.toString().contains("TEST001")) throw new Exception("Unexpected inbox size/content: "+arr.length());
            result.putString("summary","PASS: regular, expanded, multiline, messaging and duplicate checks -> "+expected+" payments");
            finish(-1,result);
        } catch (Exception error) {
            result.putString("summary","FAIL: "+error.toString());
            finish(0,result);
        }
    }
}
