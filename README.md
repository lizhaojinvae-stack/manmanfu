# 慢慢富

一款以现金和钱包为主界面的离线记账应用。支持自由余额、储蓄目标、小荷包、收支明细、小票打印和双向翻钞。Web 版和 Android 版共用一套界面与账本逻辑。

当前代码对应 **v1.3.1**。首次打开提供示例账本。应用将真实账本保存在用户设备上，仓库只包含示例数据和测试数据。支付通知自动记账尚未接入。

## 运行网页版

安装 Node.js 20 或更高版本，在仓库根目录执行以下命令。

```sh
node scripts/build.mjs
```

用浏览器打开生成的 `dist/index.html`。该文件已内嵌界面、图片和声音，可单独复制和离线打开。构建只依赖 Node.js 内置模块。`src/index.html` 是模板。

如果需要从原来的本地 HTML 迁移数据，先在原页面通过「我的 → 导入导出」备份，再在新页面中导入。浏览器可能会给不同文件路径分配独立的存储空间。导入会替换当前账本。

## Android 构建

使用 Windows、PowerShell 7.3 或以上、JDK 21、Android SDK Platform 35 和 Build Tools 35.0.0。将 JDK 工具目录加入 PATH，并设置 `ANDROID_HOME`。

```powershell
pwsh -File ./android/build.ps1
```

默认输出 `dist/manmanfu-v1.3.1-unsigned.apk`。未签名的 APK 不能直接安装。SDK 非标准布局可以通过 `-BuildTools` 和 `-AndroidJar` 分别指定构建工具目录和 android.jar。

需要签名时，在本机安全地设置 `JOURNAL_KEYSTORE`（密钥库的绝对路径）和 `JOURNAL_SIGN_KEY`（密钥库口令），再次执行脚本。默认别名为 `journal`，也可以传入 `-KeyAlias`。脚本使用相同的密钥库和密钥口令，先对齐、再签名和校验。签名文件仅在本地使用。

覆盖升级需要保留原签名、包名 `cn.zanqian.shouzhang` 和 WebView 源地址。发布前同步更新 `package.json` 与 `android/AndroidManifest.xml` 的版本号并递增 `versionCode`。

## 测试和格式化

```sh
npm ci
npx playwright install chromium
npm test
```

已有 Chrome 或 Chromium 时，可设置 `CHROME_PATH` 为可执行文件的路径，跳过浏览器下载。测试每次在隔离的临时浏览器上下文中运行，截图写入 `test-results/`。

测试覆盖钱包转账、取出和撤销、收支修改、小票跨页选择、混合面额、双向手势、音效偏好和禁用 WebGL 时的绘制。`npm run format` 格式化 JavaScript、CSS 和测试脚本。

## 代码导航

| 目录或文件 | 职责 |
| --- | --- |
| `src/js/state.js`、`funds.js`、`transactions.js` | 初始化、钱包余额、以分为单位的金额运算和流水 |
| `src/js/wallets.js`、`savings.js`、`cash-tray.js` | 目标与小荷包、存取操作和现金台面 |
| `src/js/entry.js`、`ledger.js`、`receipts.js` | 记一笔、明细与小票 |
| `src/js/count/` | 数钱手势、纸币曲面、WebGL 和 Canvas 渲染 |
| `src/styles/`、`src/assets/` | 样式、图标、面额图片和 WAV 音效 |
| `src/order.json` | 共享作用域中的脚本顺序和样式叠加顺序 |
| `scripts/build.mjs` | 校验资源并组装单文件 HTML |
| `android/` | 本地 WebView、相册选取、文件导出、屏幕方向和 APK 打包 |
| `tests/` | Playwright 回归测试 |

开发时编辑 `src/` 的对应文件。脚本按清单顺序组合为一个普通浏览器脚本，最后由 `start.js` 调用 `render()`。账本使用 `saving-journal.v1` 存储键。数钱读取当前钱包的面额快照，翻动纸币不会写入收支流水。

图片清单和音频清单分别为 `src/assets/images.json`、`src/assets/sounds.json`。更换录音时应保留清单中的分组关系并核对采样率，构建脚本会校验音频格式。素材来源见 [第三方说明](notices/README.md)。
