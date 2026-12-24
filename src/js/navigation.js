const clockNow = () => new Date().toTimeString().slice(0, 5);
function recordTime(row) {
  if (row.clock) return row.clock;
  if (row.time && !Number.isNaN(Date.parse(row.time))) return new Date(row.time).toTimeString().slice(0, 5);
  return '';
}
function dayName(date) {
  const when = fromKey(date);
  if (date === dateKey()) return '今天';
  if (date === dateKey(addDay(new Date(), -1))) return '昨天';
  return '周' + '日一二三四五六'[when.getDay()];
}
function dateLabel(key) {
  const date = fromKey(key);
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}
function navMarkup() {
  return [
    ['savings', 'wallet', '攒钱'],
    ['ledger', 'book', '记账'],
    ['record', 'plus', '记一笔'],
    ['goals', 'target', '目标'],
    ['mine', 'user', '我的'],
  ]
    .map(
      ([key, icon, label]) =>
        `<button type="button" data-action="${key === 'record' ? 'record' : 'nav'}" data-value="${key}" ${page === key ? 'aria-current="page"' : ''} class="${key === page ? 'active' : key === 'record' ? 'nav-add' : ''}"><span>${smallObject(icon)}</span>${label}</button>`
    )
    .join('');
}
function minePage() {
  return (
    header('我的', '', '') +
    `<div class="stack">
    <section class="card setting"><h2>外观</h2>
    ${action('theme', svg('palette') + '主题与背景 <small>' + skins[getLook().theme].name + (getLook().photo ? ' · 自定义' : '') + '</small>' + svg('right'))}</section>
    <section class="card setting"><h2>日常账本</h2>
    ${inbox ? action('automatic', svg('auto') + '自动记账 <small>' + autoLabel() + '</small>' + svg('right')) : ''}
    ${action('period', svg('calendar') + '账期设置 <small>每月 ' + state.startDay + ' 日开始</small>' + svg('right'))}
    ${action('budget', svg('wallet') + '本期预算 <small>' + (bookData().budget ? yuan(bookData().budget) : '设置') + '</small>' + svg('right'))}
    ${action('sound', svg('audio') + '存入、打印与庆祝音效 <small>' + (soundEnabled ? '开启' : '关闭') + '</small>' + svg('right'))}
    ${action('moves', svg('receipt') + '储蓄流水' + svg('right'))}
    ${action('files', svg('files') + '导入导出' + svg('right'))}</section>
    <section class="card"><h2>本机数据</h2>
    <p class="screen-note">${state.demo ? '当前账本含示例记录。' : ''}${state.records.length} 笔收支，${state.goals.length} 个目标。${usableStorage ? '数据保存在当前浏览器，可在导入导出中备份。' : '此会话仅临时保存。'}</p>
    ${action('reset', '开始空白账本', 'danger')}</section>
 <details class="card credits"><summary>设计与声音素材</summary>
 <p>目标达成音乐采用 Alexander Holm 的 Salamander Grand Piano v3 钢琴采样，经移调、重新编曲与混音。来自 Tone.js 音源库，依据 CC BY 3.0 使用。</p>
 <p>https://archive.org/details/SalamanderGrandPianoV3<br>https://creativecommons.org/licenses/by/3.0/</p>
 <p>硬币声为 Blastwave FX《Coin Clinks》试听片段 06「两声连落」，来自哔哩哔哩 BV1f6HXzHEkY。部分图标来自 Microsoft Fluent Emoji 与 LobeHub（MIT）。</p></details></div>`
  );
}
function render(deposited = false) {
  syncDestination();
  applyLook();
  $('#nav').innerHTML = navMarkup();
  $('#nav').style.setProperty('--spot', { savings: 0, ledger: 1, goals: 3, mine: 4 }[page]);
  const pages = {
    savings: renderSavings,
    ledger: renderLedger,
    mine: minePage,
    goals: fundPage,
  };
  main.dataset.page = page;
  main.innerHTML =
    pages[page]() +
    (!usableStorage
      ? '<small class="screen-note" role="status">浏览器存储不可用，本次更改仅临时保存。</small>'
      : '');
  updatePile({ deposited });
}
function navigate(destination) {
  $('#toast').hidden = true;
  if (destination === 'savings' && page !== 'savings') {
    mode = 'deposit';
    activeKey = defaultKey();
    pileOffset = 0;
  }
  page = destination;
  if (page === 'ledger') {
    ledgerView = 'details';
    resetFilters();
  }
  if (page === 'mine') offset = 0;
  render();
  window.scrollTo(0, 0);
}
