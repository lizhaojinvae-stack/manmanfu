package cn.zanqian.shouzhang;

public final class PaymentParserTest {
    private static int cases;
    private static void check(String pkg, String title, String body, long amount, String merchant) {
        PaymentParser p = PaymentParser.parse(pkg,title,body);
        cases++;
        if (amount==0 ? p!=null : p==null || p.cents!=amount || !p.merchant.equals(merchant))
            throw new AssertionError(title+" / "+body+" → "+(p==null ? "skipped" : p.cents+" "+p.merchant));
    }
    public static void main(String[] args) {
        String wx=PaymentParser.WECHAT, ali=PaymentParser.ALIPAY;
        check(wx,"微信支付","微信支付凭证\n支付金额：￥28.50\n商户名称：巷口咖啡",2850,"巷口咖啡");
        check(ali,"支付宝","您已向城市地铁支付3.00元，余额100元",300,"城市地铁");
        check(wx,"微信支付","支付成功，付款给晚风便利店，实付 15.60元，已优惠2元",1560,"晚风便利店");
        check(ali,"支付成功","商家：晴天影院\n实付金额：¥1,234.50\n优惠：¥3",123450,"晴天影院");
        check(wx,"微信支付凭证","支付金额：0.01元",1,"");
        check(ali,"支付宝","你已成功付款12.3元",1230,"");
        check(ali,"支付宝","你在城市公交消费2元",200,"城市公交");
        check(wx,"微信支付","向商店付款成功\n商户：松间超市\n支付金额：16.80",1680,"松间超市");
        check(ali,"支付成功","您已付款 21.50 元",2150,"");
        check(ali,"支付成功，￥9.90","",990,"");
        check(ali,"支出提醒","你有一笔29.01元的支出",2901,"");
        check(ali,"支付宝","您已支付,￥28.56,商户：小熊咖啡",2856,"小熊咖啡");
        check(wx,"微信支付","支付凭证\n支付金额：8.50元",850,"");
        check(ali,"交易成功","收款金额 ¥85.00",0,"");
        check(ali,"支付宝","你付款12.01元",1201,"");
        check(wx,"微信支付凭证","顾客向你付款120元",0,"");
        check(ali,"支付成功","您已支付 50英镑，折合人民币约445元",0,"");
        check(wx,"微信支付凭证","交易已过期 7元",0,"");
        check(wx,"微信支付","微信支付凭证\n余额：66元",0,"");
        check(ali,"支付成功","你已付款1,23元",0,"");
        check(ali,"支付宝","支付成功，实际支付：3元，订单金额：4元",300,"");
        check("dev.sample","支付成功","支付成功 11元",0,"");
        check(wx,"同学群","微信支付凭证，您已支付 ¥88",0,"");
        check(wx,"微信支付","您收到转账 18.00元",0,"");
        for(String body:new String[]{"退款成功，原支付金额10元","支付失败 10元","支付成功后领10元优惠券","支付成功，原价30元，优惠5元",
            "收款成功 15.00元","请付款 6元","支付成功 3美元","支付成功 3.005元","扣款成功 0元","您已支付 -10元",
            "付款成功 3元 或 6元","您已支付 10元，交易已撤销","验证码1234，您已支付8元","您已支付60元，退款处理中",
            "支付成功，请查看详情","已退回10元","您已支付 **元","支付成功 100000000元","支付成功 10元，已收到退款",
            "预计扣款成功 5元","已付款 9元，返现20元，另付2元","您收到30元，付款成功","支付成功，优惠券面额 50元",
            "你有一笔待支付订单：15元","余额66.6元","收入提醒 支付成功 88元","微信支付凭证","交易成功，收款方已收款 60元，提交退款申请"})
            check(wx,"微信支付",body,0,"");
        System.out.println("PASS "+cases+" notification fixtures");
    }
}
