package cn.zanqian.shouzhang;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Only explicit outgoing CNY receipts. No Android dependencies, for JVM fixture tests. */
final class PaymentParser {
    static final String WECHAT = "com.tencent.mm";
    static final String ALIPAY = "com.eg.android.AlipayGphone";
    static final int WX = 1, ALI = 2;

    static int source(String pkg) {
        return WECHAT.equals(pkg) ? WX : ALIPAY.equals(pkg) ? ALI : 0;
    }

    private static final Pattern REJECT = Pattern.compile(
        "退款|退回|已退|撤销|冲正|失败|未成功|未支付|未付款|待支付|待付款|待扣款|取消|关闭|即将|预计|预扣|预授权|请支付|请付款|"
        + "收款成功|收到|收钱到账|已到账|收款到账|入账|收入|转账|提现|红包|付款码(?!支付成功|付款成功)|验证码|校验码|登录|安全码|"
        + "支付请求|扣款申请|代付申请|免密支付开通|还款|成功后|优惠券(?!已抵扣|抵扣|已使用|已减免)|立享|有机会|可领取|已为您收款|收款通知|收款金额|"
        + "向[您你](?:支付|付款)|付款给[您你]|待确认|支付中|待入账|预估|未扣款|未消费|未完成|已过期|"
        + "美元|港元|日元|欧元|澳元|韩元|新元|外币|\\$|USD|HKD|EUR|JPY|澳币|港币|泰铢|加元|英镑|新台币|美金",
        Pattern.CASE_INSENSITIVE);
    private static final Pattern PAID = Pattern.compile(
        "(?:支付|付款|消费|扣款)成功|微信支付凭证|支付宝付款凭证|(?:您|你)?已(?:成功)?(?:向.{1,36}?)?(?:支付|付款|消费|扣款)"
        + "|(?:您|你)[向在].{1,36}?(?:支付|付款|消费)|(?:您|你)(?:使用.{1,20}?)?(?:成功支付|成功付款|支出|消费)"
        + "|(?:您|你)有一笔[¥￥\\d., ]+元的?支出|成功扣款|^微信支付\\n支付凭证"
        + "|(?:您|你)(?:支付|付款)了?\\s*[¥￥\\d]|已完成(?:支付|付款)|(?:您|你)已通过.{1,18}?(?:支付|付款)"
        + "|(?:支付宝|微信支付)\\n(?:成功付款|成功支付|实付金额)\\s*[:：¥￥\\d]");
    private static final Pattern WX_TITLE = Pattern.compile(
        "(?:微信支付(?:凭证|通知|助手)?|支付成功|付款成功|微信支付成功|微信支付凭证通知|微信支付[：:]\\s*(?:支付成功|微信支付凭证|付款成功))");
    private static final Pattern ALI_TITLE = Pattern.compile(
        "(?:支付宝(?:支付|消费|付款|交易|支出)?(?:提醒|通知|成功)?|(?:支付|交易|扣款|付款|消费|支出)(?:成功|提醒|通知|凭证)(?:[，, ：:¥￥\\d.元]+)?|花呗消费提醒|账单通知)");
    private static final Pattern WX_PREFIX = Pattern.compile(
        "^(?:微信支付凭证|微信支付成功|微信支付[：:]\\s*(?:微信支付凭证|支付凭证|付款码支付成功|支付成功|付款成功|你已付款|您已付款))");

    static boolean acceptsTitle(int source, String title, String body) {
        if (source == WX) return WX_TITLE.matcher(title).matches()
            || (title.equals("微信") && WX_PREFIX.matcher(body).find());
        return source == ALI && ALI_TITLE.matcher(title).matches();
    }

    static String skippedReason(String title, String body) {
        String text = title + "\n" + body;
        if (REJECT.matcher(text).find()) return "excluded";
        if (!PAID.matcher(text).find()) return "format";
        return "amount";
    }
    private static final Pattern AMOUNT = Pattern.compile(
        "(?<![\\d.+\\-])(?<!\\d,)([¥￥]?)\\s*((?:\\d{1,3}(?:,\\d{3})+|\\d{1,8})(?:\\.\\d{1,2})?)"
        + "(?![\\d.]|,\\d)\\s*(元)?");
    private static final Pattern EXPLICIT = Pattern.compile(
        "(?:实付(?:金额)?|实际支付(?:金额)?|实扣(?:金额)?|支付金额|付款金额|扣款金额)\\s*[:：]?\\s*(?:人民币)?\\s*$");
    private static final Pattern MERCHANT = Pattern.compile(
        "(?:商户(?:全称|名称|名)?|商家(?:名称)?|收款方|收款商户|交易对方|付款给|支付给)\\s*[:：]?\\s*([^\\n，,。；;|：:¥￥]{1,36})");
    private static final Pattern TO = Pattern.compile(
        "(?:向|在)\\s*([^\\n，,。；;|：:¥￥]{1,32}?)(?=\\s*(?:成功)?(?:支付|付款|消费|扣款))");
    private static final Pattern ORDER = Pattern.compile("(?:订单号|交易单号|交易号)\\s*[:：]?\\s*([A-Za-z0-9_-]{6,64})");

    final int source;
    final long cents;
    final String merchant, order;

    private PaymentParser(int source, long cents, String merchant, String order) {
        this.source = source;
        this.cents = cents;
        this.merchant = merchant;
        this.order = order;
    }

    static PaymentParser parse(String pkg, String title, String body) {
        int source = source(pkg);
        if (source == 0 || title == null || body == null || title.length() > 80 || body.length() > 1024) return null;
        title = title.trim();
        body = body.trim();
        // Reject chat senders and notification digests even when the text quotes a receipt.
        if (!acceptsTitle(source,title,body)) return null;
        String text = (title + "\n" + body).replace('\u00a0',' ').replace('．','.');
        if (REJECT.matcher(text).find() || !PAID.matcher(text).find()) return null;
        Matcher m = AMOUNT.matcher(text);
        long amount = 0;
        int priority = 0;
        boolean ambiguous = false;
        while (m.find()) {
            String prefix = text.substring(Math.max(0, m.start() - 18), m.start()).trim();
            boolean explicit = EXPLICIT.matcher(prefix).find();
            if (m.group(1).isEmpty() && m.group(3) == null && !explicit) continue;
            if (prefix.matches("(?s).*(?:余额|优惠|立减|节省|抵扣|原价|折扣|奖励|返现|积分|可用额度|满|减|减免|优惠券已使用)\\s*[:：]?$")) continue;
            String[] parts = m.group(2).replace(",","").split("\\.");
            if (parts[0].length() > 8) return null;
            long cents = Long.parseLong(parts[0]) * 100;
            if (parts.length == 2) cents += Long.parseLong((parts[1]+"0").substring(0,2));
            int rank = explicit ? 2 : 1;
            if (rank == priority && cents != amount) ambiguous = true;
            if (rank > priority) {
                priority = rank;
                amount = cents;
                ambiguous = false;
            }
        }
        if (ambiguous || amount <= 0) return null;
        Matcher merchant = MERCHANT.matcher(body);
        Matcher to = TO.matcher(body);
        String name = merchant.find() ? merchant.group(1) : to.find() ? to.group(1) : "";
        name = name.split("(?:\\s+(?:订单|交易|支付|付款|金额|时间|实付|扣款)|\\d+\\.\\d+元)",2)[0].trim();
        if (name.matches(".*(?:\\d{7,}|[<>]|https?://).*") || name.length() > 32) name = "";
        Matcher order = ORDER.matcher(body);
        return new PaymentParser(source, amount, name, order.find() ? order.group(1) : "");
    }
}
