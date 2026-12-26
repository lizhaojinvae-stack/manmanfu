[![慢慢富 · 把攒下的钱，亲手数一遍。点击获取 32 秒有声演示](docs/media/cover.webp)](https://github.com/lizhaojinvae-stack/manmanfu/raw/refs/heads/main/docs/media/walkthrough.mp4)

<p align="center">
  <strong>慢慢富 · 离线攒钱与记账</strong><br>
  <code>v1.4.1</code>　<code>Android 8.0+</code>　<code>Web</code>　<code>本地存储</code>
</p>

<p align="center">
  <a href="https://github.com/lizhaojinvae-stack/manmanfu/releases/latest"><strong>↓ 下载 Android APK</strong></a>　·　
  <a href="docs/media/walkthrough.mp4"><strong>▶ 32 秒有声演示</strong></a>　·　
  <a href="#自动记账">自动记账</a>　·　
  <a href="#周末约会">实操案例</a>　·　
  <a href="#六种主题">主题预览</a>　·　
  <a href="#快速开始">快速开始</a>　·　
  <a href="#开发指南">开发指南</a>
</p>

把一张百元纸币放进「周末约会」，再投一枚五角硬币。想知道手里还有多少钱？打开钱包，一张张往左拨。数快了，往回翻一张就行。

> **Android v1.4.1**　[自动记账](#自动记账)新增通知自检和漏记检查，支持更多付款凭证格式。

## 先看三个动作

<p align="center">
  <img src="docs/media/deposit.gif" width="32%" alt="存钱时纸币落下，硬币滚入小荷包">
  <img src="docs/media/flip.gif" width="32%" alt="指尖带起纸币，向左数一张，向右翻回来">
  <img src="docs/media/print.gif" width="32%" alt="勾选三笔开销，小票逐行从出纸口打出">
</p>

<p align="center"><strong>存入纸币和硬币　 · 　来回翻钞　 · 　选单打印</strong></p>

[下载有声版 MP4 · 2.4 MB](https://github.com/lizhaojinvae-stack/manmanfu/raw/refs/heads/main/docs/media/walkthrough.mp4)，听一听纸币落下、硬币入罐和指尖翻钞的声音。这段演示使用移动尺寸的 Web 版和示例账本。

| 视频进度 | 操作 | 结果 |
| :-- | :-- | :-- |
| `00:00` | 给「周末约会」存钱 | 原有 ¥28，存入 ¥100 和 ¥0.50 |
| `00:07` | 横放、竖放，来回清点 | 6 张纸币和 1 枚硬币，合计 ¥128.50 |
| `00:18` | 记下两人的下午茶 | 花掉 ¥28.50，小荷包还剩 ¥100 |
| `00:25` | 从当天的账单中挑出三笔 | 地铁、画展和午餐，合计 ¥158.50 |

## 自动记账

在巷口买了 ¥28.50 的咖啡。微信支付发来一条带有金额和商户名的付款成功通知，慢慢富就能把它记到「吃喝」。稍后打开账本，还能看到同一天的地铁票和便利店消费。

### 在 Android 上开启

1. 打开 **我的 → 自动记账**。第一次使用时，先确认当前账本是否仍含示例记录。
2. 点 **系统通知使用权 → 去授权**。阅读系统提示，允许慢慢富访问通知。无需开发者模式、无障碍权限或 USB 调试。
3. 返回慢慢富，选择微信支付、支付宝或两者，打开 **自动记录支出**。「通知服务已连接」表示系统已连接监听服务。具体付款的识别结果显示在对应来源下方。

<p align="center">
  <img src="docs/media/auto-auth.png" width="32%" alt="首次使用时，从自动记账页面前往系统授权">
  <img src="docs/media/auto-enabled.png" width="32%" alt="开启自动记录支出，选择微信支付和支付宝">
  <img src="docs/media/auto-check.png" width="32%" alt="通知自检通过，测试通知没有写入账本">
</p>

### 通知栏里有金额，账本里却找不到

**先保留那条通知。** 在「我的 → 自动记账」点 **检查并补记**。慢慢富只检查开启对应来源后、最近一小时内仍在通知栏的消息。匹配成功时补记支出，重复通知会跳过。已手动记录的支出请另行核对。

| 付款来源下方的提示 | 如何处理 |
| --- | --- |
| 暂未收到可识别的通知 | 先看付款通知由哪个应用发送。银行卡或短信发出的提醒不在识别范围内。 |
| 未找到明确金额 / 未识别到付款成功 | 可能是通知隐藏了内容，也可能是凭证格式暂未支持。请先手动补记。 |
| 重复通知，已跳过 | 检查同一时段的明细，确认是否有两笔金额恰好相同的付款。 |
| 已处理付款 | 在「最近自动记录」或「记账 → 明细」核对这笔支出。 |

**通知自检**会让慢慢富发送一条本机测试通知，收到后自动移除，不产生消费记录。Android 13 及以上可能在首次自检时询问[发送通知权限](https://developer.android.com/develop/ui/compose/notifications/notification-permission)，拒绝只会影响自检。自检通过表示本机测试通知能够送达，具体支付应用的通知需单独核对。

### 核对一笔自动记录

从「最近自动记录」或「记账 → 明细」点开带 **自动** 标记的支出，就能核对金额、时间和来源。分类不对可以编辑，多记了可以删除。自动支出会计入账期统计和预算，**不会扣减自由余额、目标或小荷包**。

<p align="center">
  <img src="docs/media/auto-list.png" width="42%" alt="三笔自动支出合计 47.10 元，分别来自微信和支付宝">
  <img src="docs/media/auto-detail.png" width="42%" alt="咖啡支出详情显示通知来源，支持编辑、删除和打印">
</p>

本节截图来自 Android 15 模拟器，使用示例账本和模拟通知。上图的 3 笔支出合计 **¥47.10**。测试包含重复推送、付款失败、退款、通知汇总和其他应用的消息。实际识别效果取决于手机收到的通知。

<details>
<summary><strong>哪些情况可能漏记或重复？</strong></summary>

- 只处理开启后收到的、能识别出人民币金额和付款状态的通知。付款应用没有发送系统通知、隐藏通知内容、仅显示应用内消息或更改通知格式，都可能导致漏记。历史订单需要手动补记。
- 系统限制后台运行或通知使用权被撤销时，先检查「我的 → 自动记账」里的连接状态。已识别的记录会在下次打开应用时写入账本。
- 退款、转账、收款和失败通知会被过滤。发生退款时请手动调整原记录。没有明确商户或分类线索时，支出归入「其他」。
- 重复通知会按订单标识或短时间内的通知标识、商户和金额去重。短时间在同一商户连续支付相同金额，或先手记又收到通知时，建议核对笔数。

</details>

<details>
<summary><strong>通知权限、数据保存和关闭方式</strong></summary>

自动记账默认关闭，仅 Android 版提供。系统授予的[通知使用权](https://developer.android.com/reference/android/service/notification/NotificationListenerService)覆盖范围较广。慢慢富在读取通知正文前先筛选已选应用，在设备上解析，不保存整条通知，也不向服务器上传通知。

本机暂存待入账的金额、商户、来源、通知时间和记录标识，另保留有限的去重摘要及各来源最近一次识别结果和时间。关闭自动记录会清除诊断状态。导出账本时，已写入的自动记录会随其他收支一起导出。换机后需重新授权。

暂停时关闭「自动记录支出」。要撤销系统权限，点「系统通知使用权」进入系统设置关闭。已有账单会保留。

</details>

## 周末约会

**一笔下午茶，记到哪个钱包？** 在「记一笔」里选「吃喝」，再选「周末约会」作为支出账户。保存后，小荷包余额从 ¥128.50 变为 ¥100，卡片上也多了一笔支出。

<p align="center">
  <img src="docs/media/pockets.webp" width="32%" alt="支出前，周末约会余额为 128.50 元，朋友露营余额为 580 元">
  <img src="docs/media/expense.webp" width="32%" alt="记一笔，选择吃喝和周末约会，输入 28.50 元">
  <img src="docs/media/balance.webp" width="32%" alt="支出后，周末约会还剩 100 元，朋友露营余额不变">
</p>

如果这杯茶用的是别处的钱，选「只记账」就能保留消费明细，钱包余额保持不变。

### 把钱包里的钱数一遍

从「攒钱 → 数钱」选择一个有余额的钱包。纸币可以横放或竖放，也可以切换惯用手。下图是横屏清点「夏日旅行」的过程。

![横屏数钱，手指将一张百元纸币掀起，屏幕显示已数金额与剩余张数](docs/media/landscape.webp)

纸币跟着手指弯曲，过中线松手就计入一张，反向滑动可以退回。数完纸币，系统自动加上零钱。**清点只读余额**，重复数也不会增加流水。

### 给这一天留一张小票

打开「记账 → 选单打印」，只勾选想留在一起的开销。下面选了地铁 ¥4.50、画展 ¥68 和午餐 ¥86，下午茶留在账本里。

<p align="center">
  <img src="docs/media/selection.webp" width="43%" alt="账单选中三笔，分别为地铁、周末画展、两人午餐">
  <img src="docs/media/receipt.webp" width="43%" alt="打印完成的小票，支出合计 158.50 元，下方可以保存图片或分享">
</p>

可以单独打印一笔、跨页勾选多笔，也可以一次打印全部。小票支持保存为图片、分享和导出文本。

## 为旅行攒钱

旅行预算是 ¥6,000，已经攒到 ¥4,110，卡片上会显示还差 ¥1,890。想知道下个月能多攒多少，可以从明细切到统计，按天、类别或支付方式查看开销。

<p align="center">
  <img src="docs/media/goals.webp" width="32%" alt="储蓄目标卡片，夏日旅行和第一台相机各有自己的封面与进度">
  <img src="docs/media/ledger.webp" width="32%" alt="日常账本按日期展示明细、金额与对应面额">
  <img src="docs/media/stats.webp" width="32%" alt="月度统计显示每日支出、支出类别与支付方式">
</p>

| 钱放在哪 | 适合什么场景 | 怎么用 |
| :-- | :-- | :-- |
| 🎯 **目标** | 旅行、相机、首付 | 设一个目标金额，分次存入，达成时有庆祝动画 |
| 👛 **小荷包** | 约会、露营、宠物开销 | 金额随存随用，可以直接从荷包记支出 |
| 💵 **自由余额** | 暂时没有用途的零钱 | 先存起来，之后再分配给目标或转入小荷包 |

现金台面支持 6 种纸币和 3 种硬币，最小面额为 1 分。点面额可以一次存取 1、5 或 10 张（枚），也可以输入具体金额或选择「全部取出」。

## 六种主题

![同一账本在经典紫、渐变、暮咖、青禾、雨幕玻璃和晚樱六种主题下的效果](docs/media/themes.webp)

在「主题」里选两个喜欢的颜色，预览它们之间的渐变。也可以把照片设成整页背景，或给每个目标和小荷包单独挑一张封面。

## 快速开始

在仓库根目录使用 **Node.js 20 或更高版本**执行下面的命令。构建网页版无需安装依赖。

```sh
node scripts/build.mjs
```

用浏览器打开生成的 `dist/index.html`。界面、图片和声音都在这个文件里，复制到其他设备也能离线打开。首次打开会看到示例账本，可以先试着存一枚硬币。

> [!IMPORTANT]
> **账本保存在当前设备上。** 复制 HTML 只会带走应用。更换设备、移动文件路径或清理浏览器数据前，请到「我的 → 导入导出」备份。导入会替换当前账本。

Web 和 Android 共用一套账本逻辑。要使用支付通知自动记账，请[下载 Android 安装包](https://github.com/lizhaojinvae-stack/manmanfu/releases/latest)。

## 开发指南

### Android 构建

使用 Windows、PowerShell 7.3 或以上、JDK 21、Android SDK Platform 35 和 Build Tools 35.0.0。将 JDK 工具目录加入 PATH，并设置 `ANDROID_HOME`。

```powershell
pwsh -File ./android/build.ps1
```

默认输出 `dist/manmanfu-v1.4.1-unsigned.apk`。未签名的 APK 不能直接安装。SDK 非标准布局可以通过 `-BuildTools` 和 `-AndroidJar` 分别指定构建工具目录和 android.jar。

需要签名时，在本机安全地设置 `JOURNAL_KEYSTORE`（密钥库的绝对路径）和 `JOURNAL_SIGN_KEY`（密钥库口令），再次执行脚本。默认别名为 `journal`，也可以传入 `-KeyAlias`。脚本使用相同的密钥库和密钥口令，先对齐、再签名和校验。签名文件仅在本地使用。

覆盖升级需要保留原签名、包名 `cn.zanqian.shouzhang` 和 WebView 源地址。发布前同步更新 `package.json` 与 `android/AndroidManifest.xml` 的版本号并递增 `versionCode`。

### 测试和格式化

```sh
npm ci
npx playwright install chromium
npm test
```

已有 Chrome 或 Chromium 时，可设置 `CHROME_PATH` 为可执行文件的路径，跳过浏览器下载。测试每次在隔离的临时浏览器上下文中运行，截图写入 `test-results/`。

测试覆盖钱包转账、取出和撤销、收支修改、小票跨页选择、混合面额、双向手势、音效偏好和禁用 WebGL 时的绘制。`npm run format` 格式化 JavaScript、CSS 和测试脚本。

自动记账的界面测试使用模拟的 Android 接口，覆盖授权、来源选择、重复投递、存储失败重试和账单删改。用 JDK 单独运行通知解析用例，无需接入真实支付账户。

```sh
javac -encoding UTF-8 -d build/fixtures android/PaymentParser.java tests/PaymentParserTest.java
java -cp build/fixtures cn.zanqian.shouzhang.PaymentParserTest
```

Android 端的[模拟通知用例](tests/android/PaymentFixtures.java)在隔离的测试设备中向处理函数传入通知对象，用于核对来源过滤和去重。它不会随正式 APK 打包。

### 代码导航

| 目录或文件 | 职责 |
| --- | --- |
| `src/js/state.js`、`funds.js`、`transactions.js` | 初始化、钱包余额、以分为单位的金额运算和流水 |
| `src/js/wallets.js`、`savings.js`、`cash-tray.js` | 目标与小荷包、存取操作和现金台面 |
| `src/js/entry.js`、`ledger.js`、`receipts.js` | 记一笔、明细与小票 |
| `src/js/automatic.js`、`src/styles/automatic.css` | 自动记账设置、商户分类、入账与重试 |
| `android/PaymentListener.java`、`PaymentParser.java`、`PaymentInbox.java` | 通知来源筛选、金额识别、去重和本机待入账队列 |
| `src/js/count/` | 数钱手势、纸币曲面、WebGL 和 Canvas 渲染 |
| `src/styles/`、`src/assets/` | 样式、图标、面额图片和 WAV 音效 |
| `src/order.json` | 共享作用域中的脚本顺序和样式叠加顺序 |
| `scripts/build.mjs` | 校验资源并组装单文件 HTML |
| `android/` | 本地 WebView、相册选取、文件导出、屏幕方向和 APK 打包 |
| `tests/` | Playwright 回归测试 |

开发时编辑 `src/` 的对应文件。脚本按清单顺序组合为一个普通浏览器脚本，最后由 `start.js` 调用 `render()`。账本使用 `saving-journal.v1` 存储键。数钱读取当前钱包的面额快照，翻动纸币不会写入收支流水。

图片清单和音频清单分别为 `src/assets/images.json`、`src/assets/sounds.json`。更换录音时应保留清单中的分组关系并核对采样率，构建脚本会校验音频格式。素材来源见 [第三方说明](notices/README.md)。
