function moveRows(entries) {
  if (!entries.length) return '<p class="empty">暂无储蓄流水。</p>';
  return entries
    .map((entry) => {
      const sign = entry.type === 'deposit' ? '+' : entry.type === 'withdrawal' ? '−' : '';
      return `<div class="tx"><span class="tx-icon" aria-hidden="true">${sign || '↔'}</span>
      <div><div class="tx-name">${entry.fundKey?.startsWith('pocket:') && entry.type === 'allocate' ? '转入小荷包' : entry.fundKey?.startsWith('pocket:') && entry.type === 'reclaim' ? '退回自由余额' : transactionNames[entry.type]}${entry.reversed ? ' · 已撤销' : ''}</div><small>${entry.date}${entry.fundName ? ' · ' + escape(fundContext(entry)) : ''}${entry.note ? ' · ' + escape(entry.note) : ''}</small></div>
      <span class="tx-money ${cashClass(entry.type)}">${sign}${yuan(entry.amount)}</span></div>`;
    })
    .join('');
}
function renderSavings(skipGoals = false) {
  const totalText = (total() / 100)
    .toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    .split('.');
  const denom = visibleKeys
    .map((value, index) => {
      const coin = coinDenominations[value];
      const face = coin
        ? renderCoinFace(value, coin, 'mini')
        : `<span class="mini photo" aria-hidden="true"><img src="${faceThumbnails[value]}" alt="" draggable="false"></span>`;
      return `<button type="button" class="denom" data-action="denom" data-index="${index}" aria-label="${mode === 'deposit' ? '存入' : '取出'} ${yuan(value)} × ${multiplier}">${face}${coin?.label || yuan(value)}<small>×${fundNotes(activeKey)[index]}</small></button>`;
    })
    .join('');
  return (
    header(
      '慢慢富',
      '',
      `<div class="header-tools">${action('theme', svg('palette') + '<span>主题</span>', 'small palette-btn', 'aria-label="主题与背景"')}${action('sound', '音效' + (soundEnabled ? '开' : '关'), 'small sound', `aria-pressed="${soundEnabled}"`)}${action('undo', '撤销', 'small undo', undoTarget() ? '' : 'disabled')}</div>`
    ) +
    `
  <div class="layout"><div class="stack">
    <section class="card hero count-hero" aria-label="储蓄概览"><div class="count-summary"><div class="hero-label">全部储蓄 · 人民币${state.demo ? ' · 示例账本' : ''}</div>
    <div class="balance" aria-label="${yuan(total())}">¥${totalText[0]}<span>.${totalText[1]}</span></div></div>
    ${counter.launch}${fundStats()}</section>
    <section class="card funds-tray">${fundBar(activeKey, mode)}
    <div class="canvas" id="canvas">
      <div class="notes"></div>
      <div class="canvas-hint"></div>
      <button type="button" class="btn flip" data-action="flip" hidden>翻看</button>
    </div>
    <div class="controls"><div class="segments" aria-label="操作类型">${[
      ['deposit', '存入'],
      ['withdrawal', '取出'],
    ]
      .map(
        ([value, label]) =>
          `<button type="button" data-action="mode" data-value="${value}" aria-pressed="${mode === value}" class="${mode === value ? 'chosen' : ''}">${label}</button>`
      )
      .join('')}</div>
    <div class="segments" aria-label="数量倍率">${[1, 5, 10].map((value) => `<button type="button" data-action="multiply" data-value="${value}" aria-pressed="${multiplier === value}" class="${multiplier === value ? 'chosen' : ''}">×${value}</button>`).join('')}</div>
    ${action('amount', '输入金额', 'small')}</div><div class="denoms">${denom}</div>

</section>
  </div><div class="stack">${skipGoals ? '' : manageFunds()}
  <section class="card"><div class="card-head"><h2>近期储蓄</h2>${action('moves', '查看全部', 'small')}</div>${moveRows(
    state.moves
      .filter((entry) => !entry.reversed && entry.type !== 'reverse')
      .slice(-5)
      .reverse()
  )}</section></div></div>`
  );
}
function renderCoinFace(value, coin, sizeClass = '') {
  return `<span class="coin-face ${coin.metal} ${sizeClass} with-photo" aria-hidden="true"><img src="${faceImages[value]}" alt="" draggable="false"><span class="coin-label">${coin.label}</span></span>`;
}
function periodInfo(periodOffset = offset) {
  const today = new Date();
  const boundary = (shift) => new Date(today.getFullYear(), today.getMonth() + shift, state.startDay, 12);
  const relative = today.getDate() < state.startDay ? periodOffset - 1 : periodOffset;
  const start = boundary(relative);
  const next = boundary(relative + 1);
  return {
    start: dateKey(start),
    end: dateKey(addDay(next, -1)),
    days: Math.round((next - start) / 86400000),
  };
}
function bookData() {
  const window = periodInfo();
  const inside = (row) => row.date >= window.start && row.date <= window.end;
  const records = state.records.filter(inside).sort((a, b) => b.date.localeCompare(a.date));
  const expenses = records.filter((entry) => entry.type === 'expense');
  const expense = sum(expenses);
  const income = sum(records.filter((entry) => entry.type === 'income'));
  const deposits = state.moves.filter(
    (entry) => entry.type === 'deposit' && !entry.reversed && inside(entry)
  );
  return {
    ...window,
    records,
    expenses,
    expense,
    income,
    deposits,
    budget: state.budgets[window.start] || 0,
  };
}
function breakdown(entries, field, amount) {
  const groups = new Map();
  entries.forEach((entry) => groups.set(entry[field], (groups.get(entry[field]) || 0) + entry.amount));
  return `<div class="breakdown">${
    [...groups]
      .sort((a, b) => b[1] - a[1])
      .map(
        ([name, value]) =>
          `<div><span>${escape(name)}</span><strong>${yuan(value)} <small>${Math.round((value / amount) * 100)}%</small></strong></div>`
      )
      .join('') || '<small>暂无支出</small>'
  }</div>`;
}
