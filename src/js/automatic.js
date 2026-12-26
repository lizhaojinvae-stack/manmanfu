const inbox = window.PaymentInbox;
icons.auto =
  '<rect x="3" y="4" width="16" height="16" rx="4"/><path d="M7 9h6M7 13h3M17 11l-4 6h4l-1 5 6-7h-5z"/>';
let autoStatus = { pending: [] };
let autoError = '';

function autoLabel() {
  if (autoError) return '需要处理';
  if (!autoStatus.enabled) return '未开启';
  if (!autoStatus.granted) return '需要授权';
  return autoStatus.connected ? '已开启' : '等待连接';
}

function merchantCategory(name) {
  for (const [pattern, category] of [
    [/外卖|饿了么/, '外卖'],
    [/加油站|中石化|中石油|充电站/, '加油充电'],
    [/地铁|公交|停车|打车|滴滴|铁路|出行|高速|单车|交通|出租车/, '交通'],
    [/咖啡|奶茶|茶饮|面包|早餐|小吃|餐|火锅|饭|烘焙|麦当劳|肯德基|茶百道|瑞幸|星巴克/, '吃喝'],
    [/生鲜|菜场|菜市|买菜|水果|菜店/, '买菜'],
    [/快递|淘宝|天猫|京东|拼多多/, '快递网购'],
    [/影城|影院|电影|乐园|剧院|游戏/, '娱乐'],
    [/便利店|商场|超市|百货|商店|购物/, '购物'],
  ])
    if (pattern.test(name)) return category;
  return '其他';
}

function paymentRow(p) {
  if (
    !/^[a-f0-9-]{36}$/.test(p.id) ||
    ![1, 2].includes(p.source) ||
    !Number.isSafeInteger(p.amount) ||
    p.amount <= 0 ||
    p.amount > 9999999999 ||
    !Number.isSafeInteger(p.at) ||
    !validDate(dateKey(new Date(p.at))) ||
    typeof p.merchant !== 'string'
  )
    throw Error('通知记录异常');
  const when = new Date(p.at);
  const method = p.source === 1 ? '微信' : '支付宝';
  return {
    id: 'auto-' + p.id,
    autoSource: method,
    method,
    type: 'expense',
    amount: p.amount,
    note: p.merchant,
    category: merchantCategory(p.merchant),
    date: dateKey(when),
    clock: when.toTimeString().slice(0, 5),
    stamp: p.at,
    tags: [],
  };
}

// The Android service can outlive this page. Mark only a successfully stored prefix as consumed.
function syncPayments() {
  if (!inbox) return;
  let added = [];
  try {
    const data = JSON.parse(inbox.snapshot());
    if (!Array.isArray(data.pending)) throw Error();
    autoStatus = data;
    autoError = '';
    if (data.pending.length) {
      if (!usableStorage) throw Error();
      const existing = new Set(state.records.map((r) => r.id));
      for (const item of data.pending) {
        const row = paymentRow(item);
        if (!existing.has(row.id)) {
          added.push(row);
          existing.add(row.id);
        }
      }
      if (added.length) commit((next) => next.records.push(...added));
      if (!inbox.acknowledge(data.pending[data.pending.length - 1].id)) throw Error();
      autoStatus.pending = [];
    }
  } catch {
    autoError = '同步未完成，请检查本机存储后重试。';
    added = [];
  }
  if (dialog.open && dialog.dataset.kind === 'automatic') openAutomatic(true);
  if (page === 'mine' || (page === 'ledger' && added.length)) render();
  if (added.length && !document.querySelector('dialog[open]')) {
    announce(
      added.length === 1
        ? '已自动记账 · ' + added[0].method + ' ' + yuan(added[0].amount)
        : '已自动记录 ' + added.length + ' 笔支出'
    );
  }
}
window.syncPayments = syncPayments;

function paymentSignal(n) {
  if (!autoStatus.enabled || !autoStatus.granted || !(autoStatus.sources & n)) return '';
  const entry = n === 1 ? autoStatus.wx : autoStatus.ali;
  if (!entry?.at) return entry?.seen ? '有通知，未匹配到付款凭证' : '暂未收到可识别的通知';
  const time = new Date(entry.at);
  const reason =
    {
      saved: autoError ? '等待写入账本' : '已处理付款',
      amount: '未找到明确金额',
      excluded: '已过滤非支出或风险提醒',
      duplicate: '重复通知，已跳过',
      format: '未识别到付款成功',
      storage: '本机存储异常',
      full: '待处理记录已满',
    }[entry.reason] || '未识别';
  return (
    (dateKey(time) === dateKey() ? '' : labelDay(dateKey(time)) + ' ') +
    time.toTimeString().slice(0, 5) +
    ' · ' +
    reason
  );
}

function paymentChecks() {
  const { check, scan } = autoStatus;
  const checks = {
    checking: '已发出自检通知，等待系统送达…',
    passed: '自检通过。已收到测试通知，未写入账本。支付应用的通知需单独核对。',
    blocked: '慢慢富未获准发送测试通知。此权限只影响自检，不影响接收付款通知。',
    timeout: '未收到自检通知。请检查系统通知使用权和后台限制。',
    hidden: '收到了自检通知，但无法读取测试金额。',
    disconnected: '通知服务已断开，请重新连接。',
  };
  const scans = {
    checking: '检查中…',
    found: autoError ? '已识别，等待写入账本。' : '已补记，请核对最近自动记录。',
    duplicate: '已跳过重复通知，没有新增记录。',
    empty: '未找到符合时间和来源条件的通知。已清除的通知无法补记。',
    skipped: '收到所选应用的通知，但无法确认付款和金额。请手动补记。',
    disconnected: '无法访问通知，请检查授权并重新连接。',
  };
  return `<section class="auto-diagnostics">
    <div class="auto-buttons">
      ${action('auto-check', svg('check') + '通知自检', 'small', check === 'checking' ? 'disabled' : '')}
      ${action('auto-inspect', svg('receipt') + '检查并补记', 'small', scan === 'checking' ? 'disabled' : '')}
    </div>
    <div class="auto-hint" role="status">
      <p>${checks[check] || '自检会发送一条测试通知，不记账。仅自检需要允许慢慢富发送通知。'}</p>
      <p>${scans[scan] || '补记仅检查开启后、近 1 小时内仍在通知栏的付款。'}</p>
    </div></section>`;
}

function openAutomatic(refresh = false) {
  if (!inbox) return;
  const scroll = refresh ? dialog.scrollTop : 0;
  const { granted, enabled, connected, sources, overflow } = autoStatus;
  const recent = state.records
    .filter((r) => r.autoSource)
    .slice(-5)
    .reverse();
  const toggle = (key, caption, checked, icon, desc) =>
    `<button type="button" class="auto-option" role="switch" aria-checked="${!!checked}" data-option-auto="${key}">
       ${icon}<span><b>${caption}</b>${desc ? '<small>' + desc + '</small>' : ''}</span><i></i>
     </button>`;
  const channel = (n, label, icon) =>
    toggle(n, label, sources & n, `<span class="auto-brand brand-${n}">${icon}</span>`, paymentSignal(n));
  const wechat =
    '<svg viewBox="0 0 28 28"><path fill="white" d="M13 4C6 4 2 8 2 13c0 3 1 5 4 7l-1 4 5-2c8 2 15-2 15-9l-11 5-5-7 5 4 11-6C22 5 18 4 13 4"/></svg>';
  const [heading, explain] = !granted
    ? ['需要通知使用权', '先在系统中允许「慢慢富」访问通知，返回后再开启记账。']
    : !enabled
      ? ['准备好记账了', '通知权限已就绪，打开下方开关即可开始。']
      : !connected
        ? ['等待系统连接', '系统暂未连接，检查通知使用权和后台运行设置。']
        : ['通知服务已连接', '仅识别带明确金额的付款成功通知。可在下方检查接收情况。'];
  const history = recent
    .map(
      (row) => `<button type="button" data-automatic-id="${escape(row.id)}">
      ${tile(row.category, row.type, row.savedGlyph || rowGlyph(row.type, row.category, row.sub))}
      <span><b>${escape(row.note || row.category)}</b>
      <small>${labelDay(row.date)} ${escape(row.clock)} · ${escape(row.autoSource)} · ${escape(row.category)}</small></span>
      <strong>${signed(row)}</strong>${svg('right')}
    </button>`
    )
    .join('');
  openForm(
    '自动记账',
    `<div class="auto-panel">
      <div class="auto-banner"><span>${svg('auto')}</span><div><h2>${heading}</h2><p>${explain}</p></div></div>
      ${autoError ? '<div class="auto-warning">' + autoError + action('auto-retry', '重试', 'small') + '</div>' : ''}
      ${overflow ? '<div class="auto-warning">离线记录曾达到 1,000 笔上限，请核对遗漏的支出。' + action('auto-dismiss', '知道了', 'small') + '</div>' : ''}
      <section class="auto-block">
        ${granted || enabled ? toggle('main', '自动记录支出', enabled, svg('auto'), '以通知时间为准') : ''}
        <button type="button" class="auto-access">${svg('key')}<span>系统通知使用权</span>
          <b>${granted ? '已允许' : '去授权'}</b>${svg('right')}</button>
      </section>
      ${granted && enabled && !connected ? action('auto-reconnect', '重新连接', 'small') : ''}
      <h3>支付来源</h3>
      <section class="auto-block">${channel(1, '微信支付', wechat)}${channel(2, '支付宝', '支')}</section>
      ${enabled && granted && connected ? paymentChecks() : ''}
      <h3>最近自动记录</h3>
      ${
        history
          ? '<section class="auto-block auto-history">' + history + '</section>'
          : '<p class="auto-hint">暂无记录。收到包含明确金额的付款成功通知后，记录会出现在这里和「记账」明细中。</p>'
      }
      ${state.demo ? '<p class="auto-hint">当前账本含示例数据。开始正式记账前，可先备份，再到「我的」开始空白账本。</p>' : ''}
      <p class="auto-hint">${svg('lock')} 系统授权允许应用访问通知内容。慢慢富仅在本机识别已选来源的付款通知，不保存通知原文。关闭记账后，可在系统设置撤销授权。</p>
      <details><summary>为什么有的支付没有记上？</summary><p>请确认支付应用允许发送通知，且通知中包含成功状态和金额。应用内消息、隐藏内容、退款、转账和历史订单无法补录。离线时识别的付款会在下次打开时写入。若系统限制后台运行，请检查电池设置。</p></details>
    </div>`,
    null,
    null,
    'automatic'
  );
  const update = (on, mask) => {
    if (!mask) {
      const hint = form.querySelector('#form-error');
      hint.textContent = '请至少保留一个支付来源。若需暂停，请关闭自动记录支出。';
      hint.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (on && !granted) {
      inbox.settings();
      return;
    }
    if (!inbox.configure(on, mask)) {
      $('#form-error').textContent = '设置失败，请检查通知使用权。';
      return;
    }
    syncPayments();
  };
  form.querySelector('.auto-access').onclick = () => inbox.settings();
  for (const b of form.querySelectorAll('[data-option-auto]'))
    b.onclick = () => {
      const key = b.dataset.optionAuto;
      if (key === 'main') update(!enabled, sources);
      else update(enabled, sources ^ Number(key));
    };
  for (const b of form.querySelectorAll('[data-automatic-id]'))
    b.onclick = () => {
      const r = state.records.find((row) => row.id === b.dataset.automaticId);
      if (r) viewRecord(r);
    };
  dialog.scrollTop = scroll;
}
icons.key = '<circle cx="8" cy="12" r="5"/><path d="M13 12h9m-3 0v4m-3-4v2"/>';
icons.lock = '<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>';
