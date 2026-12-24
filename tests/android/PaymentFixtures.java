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
        StatusBarNotification sbn = new StatusBarNotification(app, app, id, null,
            android.os.Process.myUid(), 0, 0, n, android.os.Process.myUserHandle(), System.currentTimeMillis());
        PaymentListener.capture(getTargetContext(),sbn);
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
            Thread.sleep(1200);
            JSONArray arr = new JSONObject(PaymentInbox.snapshot(getTargetContext())).getJSONArray("pending");
            if (arr.length()!=3 || arr.getJSONObject(0).getInt("amount")!=1560
                || arr.getJSONObject(1).getInt("amount")!=300 || arr.getJSONObject(2).getInt("amount")!=2850
                || arr.toString().contains("TEST001")) throw new Exception("Unexpected inbox size/content: "+arr.length());
            result.putString("summary","PASS: 10 synthetic notifications -> 3 payments");
            finish(-1,result);
        } catch (Exception error) {
            result.putString("summary","FAIL: "+error.toString());
            finish(0,result);
        }
    }
}
