function renderStats(info) {
  const dates = Array.from({ length: info.days }, (_, i) => dateKey(addDay(fromKey(info.start), i)));
  const values = dates.map((date) => sum(info.expenses.filter((row) => row.date === date)));
  const max = Math.max(...values, 1);
  const chart = dates
    .map((date, i) => {
      const deposit = info.deposits.some((row) => row.date === date);
      const title = date + ' 支出 ' + yuan(values[i]) + (deposit ? ' · 有存入' : '');
      return `<button type="button" class="${date === pickedDay ? 'selected' : ''}" title="${title}" aria-label="${title}" data-action="day" data-value="${date}"><span style="height:${(values[i] / max) * 95}%"></span>${deposit ? '<em></em>' : ''}</button>`;
    })
    .join('');
  const metrics = [
    ['存入攒钱罐', yuan(sum(info.deposits))],
    ['记录笔数', info.records.length + ' 笔'],
    ['日均支出', yuan(Math.round(info.expense / info.days))],
  ];
  return `<div class="stack stats"><section class="card"><div class="metrics">${metrics.map(([label, value]) => `<div class="metric"><small>${label}</small><strong>${value}</strong></div>`).join('')}</div></section>
    <section class="card"><div class="card-head"><h2>每日支出</h2><small>绿点表示当天有存入</small></div><div class="chart">${chart}</div>
    <div class="card-head"><small>${labelDay(info.start)}</small><small>${labelDay(info.end)}</small></div>
    <div class="split"><div><h3>按分类</h3>${breakdown(info.expenses, 'category', info.expense)}</div><div><h3>按支付方式</h3>${breakdown(info.expenses, 'method', info.expense)}</div></div></section>
<div class="period-receipt">${action('batch-print', svg('receipt') + '选单打印', 'small')}${action('receipt', svg('receipt') + '本期账单小票', 'small')}</div><section class="card"><div class="card-head"><h2>本期总预算</h2>${action('budget', info.budget ? '调整' : '设置', 'small')}</div>
    ${
      info.budget
        ? `<p>已用 <strong>${yuan(info.expense)}</strong> / ${yuan(info.budget)}</p><div class="bar" style="margin-top:9px"><span style="width:${Math.min(100, (info.expense / info.budget) * 100)}%"></span></div>
    <small class="screen-note">${info.expense > info.budget ? '超出 ' + yuan(info.expense - info.budget) : '剩余 ' + yuan(info.budget - info.expense) + (info.expense / info.budget >= 0.85 ? ' · 接近预算' : '')}</small>`
        : '<p class="muted">设定本期支出上限，随时查看剩余金额。</p>'
    }</section></div>`;
}
let ledgerView = 'details',
  tagFilter = '',
  highlight = '',
  manageDay = '';
const dayToggle = new Map();
function resetFilters() {
  dayToggle.clear();
  pickedDay = '';
  tagFilter = '';
  manageDay = '';
  highlight = '';
}
function monthIndex(date) {
  return date.getFullYear() * 12 + date.getMonth() - (date.getDate() < state.startDay ? 1 : 0);
}
function revealEntry(date, recordId) {
  offset = monthIndex(fromKey(date)) - monthIndex(new Date());
  resetFilters();
  highlight = recordId;
  dayToggle.set(date, true);
  page = 'ledger';
  ledgerView = 'details';
  render();
  window.scrollTo(0, 0);
  requestAnimationFrame(() => main.querySelector('.new-row')?.scrollIntoView({ block: 'nearest' }));
}
function periodRows(info) {
  const transactions = state.moves.filter(
    (m) => isSavings(m) && !m.reversed && m.date >= info.start && m.date <= info.end
  );
  const stamp = (row) => row.stamp || Date.parse(row.time) || 0;
  return [...info.records, ...transactions]
    .reverse()
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || recordTime(b).localeCompare(recordTime(a)) || stamp(b) - stamp(a)
    );
}
const isCredit = (row) => row.type === 'income' || row.type === 'deposit';
const cashClass = (type) => (type === 'deposit' ? 'saved-red' : type === 'withdrawal' ? 'taken-green' : '');
const rowClass = (row) => cashClass(row.type) || (isCredit(row) ? 'credit' : 'debit');
const signed = (row) => (isCredit(row) ? '+' : '−') + yuan(row.amount);
const rowTitle = (row) =>
  isSavings(row)
    ? row.fundName
      ? (row.type === 'deposit' ? '存入 · ' : '取出 · ') + row.fundName
      : row.type === 'deposit'
        ? '存进攒钱罐'
        : '从攒钱罐取出'
    : [row.category, row.sub].filter(Boolean).join(' · ');
const rowMethod = (row) => row.method || (isSavings(row) ? '台面' : '只记账');
const sumKind = (rows, type) => sum(rows.filter((row) => row.type === type));
function noteCounts(row) {
  const index = row.noteIndex;
  if (
    isSavings(row) &&
    Number.isInteger(index) &&
    index >= 0 &&
    index < keys.length &&
    row.amount % keys[index] === 0
  ) {
    return keys.map((value, i) => (i === index ? row.amount / value : 0));
  }
  return splitNotes(row.amount);
}
function cashStrip(row) {
  const counts = noteCounts(row);
  const total = counts.reduce((a, b) => a + b, 0);
  const indices = counts.flatMap((n, i) => (n ? [i] : []));
  // Reserve room for each different denomination, even the last cent.
  const limit = Math.max(8, indices.length);
  for (let i = 0; i < counts.length; i++) {
    for (let n = 1; n < counts[i] && indices.length < limit; n++) indices.push(i);
  }
  indices.sort((a, b) => a - b);
  const papers = indices.filter((i) => i < 6),
    coins = indices.slice(papers.length);
  const mixed = coins.length && papers.length;
  const paperWidth = mixed ? 53 : 62;
  const fan = (items, round) =>
    items
      .map((i, j) => {
        const width = round ? (mixed ? 19 : 25) : paperWidth;
        const end = round ? 0 : mixed ? Math.min(30, 16 + (coins.length - 1) * 4) : 0;
        const space = round ? (mixed ? 13 : 72) : 100 - width - end;
        const spread = Math.min(space, (items.length - 1) * (round ? 10 : 11));
        const right = end + spread * (1 - j / Math.max(items.length - 1, 1));
        return `<img data-value="${keys[i]}" src="${faceThumbnails[keys[i]] || faceImages[keys[i]]}" alt="" draggable="false" class="${round ? 'round' : ''}" style="width:${width}%;right:${right}%;z-index:${(round ? 19 : 9) - j};rotate:${(j % 3) * 2 - 1}deg">`;
      })
      .join('');
  return `<span class="cash-strip" aria-hidden="true">${fan(papers, false)}${fan(coins, true)}${total > limit ? '<small>+' + (total - limit) + '</small>' : ''}</span>`;
}

function detailRow(row) {
  const saving = isSavings(row),
    manage = manageDay === row.date;
  const title = rowTitle(row);
  const icon = saving ? (row.type === 'deposit' ? '存入' : '取出') : row.category;
  const more = [recordTime(row), rowMethod(row), ...(row.tags || []).map((t) => '#' + t)]
    .filter(Boolean)
    .join(' · ');
  return `<article class="bill ${highlight === row.id ? 'new-row' : ''}">
    <button type="button" class="bill-open" data-ledger="detail" data-id="${escape(row.id)}">
    ${tile(icon, saving ? 'jar' : row.type, row.savedGlyph || rowGlyph(row.type, row.category, row.sub))}
    <span class="bill-copy"><strong>${escape(title)}${row.note ? '<span> · ' + escape(row.note) + '</span>' : ''}</strong><small>${row.autoSource ? '<em class="auto-mark">自动</em>' : ''}${escape(more)}${row.image ? ' · 附图' : ''}</small>
    <b class="${rowClass(row)}">${signed(row)}</b></span>
    ${cashStrip(row)}</button>
    ${manage ? '<div class="bill-actions">' + recordActions(row) + '</div>' : ''}</article>`;
}
function recordActions(row) {
  return isSavings(row)
    ? undoTarget()?.id === row.id
      ? action('undo-ledger', '撤销存取', 'small danger')
      : '<small>仅可撤销最近的存取</small>'
    : rowAction('record-edit', '编辑', row.id) + rowAction('record-delete', '删除', row.id);
}
function viewRecord(row) {
  const counts = noteCounts(row);
  const breakdown = visibleKeys
    .map((key, i) => (counts[i] ? (coinDenominations[key]?.label || yuan(key)) + ' × ' + counts[i] : ''))
    .filter(Boolean);

  openForm(
    escape(rowTitle(row)),
    `<div class="preview">${row.date}　${escape(recordTime(row))} · ${escape(rowMethod(row))}</div>
  <h2 class="${rowClass(row)}">${signed(row)}</h2><div>${breakdown.join('　')}</div>
  ${row.autoSource ? '<p class="auto-origin">' + svg('auto') + ' 来自' + escape(row.autoSource) + '付款通知 · 自动记账</p>' : ''}
  ${row.note ? '<p>' + escape(row.note) + '</p>' : ''}
  ${row.tags?.length ? '<small>' + row.tags.map((t) => '#' + escape(t)).join('　') + '</small>' : ''}
  ${row.image ? '<img class="attachment" src="' + row.image + '" alt="账单截图">' : ''}
  ${action('single-print', svg('receipt') + ' 打印本笔小票', 'primary', 'data-id="' + escape(row.id) + '"')}<div class="bill-actions">${recordActions(row)}</div>`
  );
}
function dayGroup(date, rows, first) {
  const opened = dayToggle.get(date) ?? first;
  const income = sumKind(rows, 'income'),
    expense = sumKind(rows, 'expense');
  const deposits = sumKind(rows, 'deposit'),
    withdrawals = sumKind(rows, 'withdrawal');
  const paper = rows.reduce(
    (s, r) =>
      isSavings(r)
        ? s
        : s +
          splitNotes(r.amount)
            .slice(0, 6)
            .reduce((a, b) => a + b, 0),
    0
  );
  const coinCount = rows.reduce(
    (s, r) =>
      isSavings(r)
        ? s
        : s +
          noteCounts(r)
            .slice(6)
            .reduce((a, b) => a + b, 0),
    0
  );
  const summary = [
    deposits ? '攒钱罐 存入 <b class="saved-red">+' + yuan(deposits) + '</b>' : '',
    withdrawals ? '取出 <b class="taken-green">−' + yuan(withdrawals) + '</b>' : '',
    income ? '入账 +' + yuan(income) : '',
    rows.length + ' 笔',
    paper + ' 张纸币',
    coinCount ? coinCount + ' 枚硬币' : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return `<section class="day-group">
    <button type="button" data-ledger="toggle" data-id="${date}" class="day-title" aria-expanded="${opened}"><b>${date.slice(-2)} 日 · ${dayName(date)}</b><span>支出 ${yuan(expense)} · 收入 ${yuan(income)}</span>${svg(opened ? 'up' : 'down')}</button>
    ${opened ? `<div class="day-tools"><button data-ledger="manage" data-id="${date}">${manageDay === date ? '完成' : '删改'}</button><button data-ledger="receipt" data-id="${date}">${svg('receipt')}小票</button></div><p>${summary}</p>${rows.map(detailRow).join('')}` : ''}
  </section>`;
}
function renderDetails(rows, info) {
  const shown = rows.filter(
    (row) => (!pickedDay || row.date === pickedDay) && (!tagFilter || row.tags?.includes(tagFilter))
  );
  const groups = new Map();
  for (const row of shown) {
    if (!groups.has(row.date)) groups.set(row.date, []);
    groups.get(row.date).push(row);
  }
  return `<div class="filters">
    <button data-ledger="tags">${svg('tag')}${tagFilter ? '#' + escape(tagFilter) : '按标签筛选'}${svg('right')}</button>
    ${pickedDay ? action('all-days', '查看整期', 'small') : ''}
    ${action('batch-print', svg('receipt') + '选单打印', 'small print-entry')}<button type="button" data-ledger="calendar" id="filter-date" aria-label="选择查看日期">${svg('calendar')}${pickedDay ? labelDay(pickedDay) : ''}</button>
    </div>${[...groups].map(([date, rows], i) => dayGroup(date, rows, !i)).join('') || '<div class="empty">' + (tagFilter || pickedDay ? '筛选范围内暂无记录' : '这期还没有记录，点下方「记一笔」开始') + '</div>'}
    <div class="period-receipt">${action('batch-print', svg('receipt') + '选单打印', 'small')}${action('receipt', svg('receipt') + '本期账单小票', 'small')}</div>`;
}
function renderLedger() {
  const info = bookData(),
    rows = periodRows(info),
    start = fromKey(info.start);
  const monthLabel =
    (start.getFullYear() !== new Date().getFullYear() ? start.getFullYear() + '年' : '') +
    (start.getMonth() + 1) +
    '月';
  return `<header class="book-head">
    ${action('period', svg('book') + '日常账本' + svg('down'), 'book-name')}
    <div class="book-switch">${[
      ['details', '明细'],
      ['stats', '统计'],
    ]
      .map(
        ([k, n]) =>
          `<button type="button" aria-pressed="${k === ledgerView}" data-ledger="view" data-id="${k}">${n}</button>`
      )
      .join('')}</div>
    ${action('files', svg('files') + '导入导出', 'file-btn')}</header>
    <div class="period-row">${action('prev', svg('left'), 'icon', 'aria-label="上期"')}<button data-ledger="month">${monthLabel}${svg('down')}</button>${action('next', svg('right'), 'icon', 'aria-label="下期"')}</div>
    <section class="card book-summary">
    ${state.startDay !== 1 ? '<small>' + info.start + ' 至 ' + info.end + '</small>' : ''}
    <div class="summary-line"><div><small>支出</small><strong>${yuan(info.expense)}</strong></div><div>收入 ${yuan(info.income)}<br>结余 ${yuan(info.income - info.expense)}</div></div>
    <button data-action="nav" data-value="savings" class="summary-jar"><strong>攒钱罐　${yuan(total())}</strong><span>这期存了 <b class="saved-red">${yuan(sum(info.deposits))}</b> · 取了 <b class="taken-green">${yuan(sumKind(rows, 'withdrawal'))}</b></span>${svg('right')}</button>
    </section>
    ${ledgerView === 'details' ? renderDetails(rows, info) : renderStats(info)}`;
}
