const printedMoney = (n) =>
  (n < 0 ? '−' : '') +
  '¥' +
  (Math.abs(n) / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const receiptPrice = (row) => (isCredit(row) ? '+' : '−') + printedMoney(row.amount);
const receiptQuantity = (row) =>
  isSavings(row) && Number.isInteger(row.noteIndex) ? noteCounts(row)[row.noteIndex] || 1 : 1;
const printableRows = () => periodRows({ records: state.records, start: '0000-01-01', end: '9999-12-31' });
function openPrintPicker() {
  const all = printableRows();
  const chosen = new Set();
  const pageSize = 10;
  let period = offset,
    view = 'period',
    at = 0;
  const btn = (key, text) => `<button type="button" data-list-key="${key}">${text}</button>`;
  openForm(
    '选择要打印的账单',
    `<div class="print-picker">
    <div class="fund-toggle print-tabs">${btn('period', '按账期')}${btn('all', '全部账期')}${btn('picked', '已选')}</div>
    <div class="choose-period">${btn('prev', svg('left') + '上期')}<strong></strong>${btn('next', '下期' + svg('right'))}</div>
    <div class="print-tools"><small></small>${btn('page', '全选本页')}${btn('range', '全选本期')}${btn('clear', '清空已选')}</div>
    <div class="print-list"></div>
    <div class="turn-print">${btn('back', '上一页')}<small></small>${btn('forward', '下一页')}</div>
    <div class="print-total"><span aria-live="polite"></span><button class="btn primary" type="button" id="print-selected">${svg('receipt')}打印小票</button></div>
    </div>`,
    null,
    null,
    'printpick'
  );
  const root = form.querySelector('.print-picker'),
    list = root.querySelector('.print-list');
  const control = (key) => root.querySelector('[data-list-key="' + key + '"]');
  let visible = [],
    rows = [];
  function update() {
    const selected = chosen.size;
    root.querySelector('.print-total span').innerHTML =
      '已选 <b>' + selected + '</b> 笔<small>翻页、切换账期保留勾选</small>';
    control('picked').textContent = '已选 (' + selected + ')';
    control('page').textContent =
      visible.length && visible.every((r) => chosen.has(r.id)) ? '取消本页' : '全选本页';
    control('clear').disabled = !selected;
    control('page').disabled = !visible.length;
    control('range').hidden = view === 'picked';
    control('range').disabled = !rows.length;
    control('range').textContent =
      rows.length && rows.every((r) => chosen.has(r.id))
        ? view === 'period'
          ? '取消本期'
          : '取消全部'
        : view === 'period'
          ? '全选本期'
          : '全选所有';
    root.querySelector('#print-selected').disabled = !selected;
    for (const b of list.querySelectorAll('[data-check-row]'))
      b.setAttribute('aria-checked', String(chosen.has(b.dataset.checkRow)));
  }
  function draw(scroll = true) {
    const { start, end } = periodInfo(period);
    rows =
      view === 'all'
        ? all
        : view === 'picked'
          ? all.filter((r) => chosen.has(r.id))
          : all.filter((r) => r.date >= start && r.date <= end);
    const pages = Math.max(1, Math.ceil(rows.length / pageSize));
    at = Math.max(0, Math.min(at, pages - 1));
    visible = rows.slice(at * pageSize, (at + 1) * pageSize);
    for (const tab of ['period', 'all', 'picked'])
      control(tab).setAttribute('aria-pressed', String(tab === view));
    root.querySelector('.choose-period').hidden = view !== 'period';
    root.querySelector('.choose-period strong').textContent =
      state.startDay === 1 ? start.slice(0, 7).replace('-', ' 年 ') + ' 月' : start + ' 至 ' + end;
    root.querySelector('.print-tools small').textContent = '共 ' + rows.length + ' 笔';
    root.querySelector('.turn-print small').textContent = '第 ' + (at + 1) + ' / ' + pages + ' 页';
    control('back').disabled = at === 0;
    control('forward').disabled = at + 1 >= pages;
    list.innerHTML =
      visible
        .map(
          (r) => `<button type="button" role="checkbox" data-check-row="${escape(r.id)}">
      <i>${svg('check')}</i><span><strong>${escape(rowTitle(r))}${r.note ? ' · ' + escape(r.note) : ''}</strong>
      <small>${r.date}　${escape(recordTime(r))} · ${escape(rowMethod(r))}</small></span>
      <b class="${rowClass(r)}">${signed(r)}</b></button>`
        )
        .join('') ||
      '<p class="empty">' + (view === 'picked' ? '还没有勾选账单' : '暂无账单，可切换账期查看') + '</p>';
    if (scroll) list.scrollTop = 0;
    update();
  }
  root.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.id === 'print-selected')
      return renderReceipt(
        null,
        all.filter((r) => chosen.has(r.id))
      );
    if (b.dataset.checkRow) {
      const k = b.dataset.checkRow;
      if (chosen.has(k)) chosen.delete(k);
      else chosen.add(k);
      return view === 'picked' ? draw(false) : update();
    }
    switch (b.dataset.listKey) {
      case 'clear':
        chosen.clear();
        return view === 'picked' ? draw() : update();
      case 'range':
      case 'page': {
        const set = b.dataset.listKey === 'range' ? rows : visible;
        const remove = set.every((r) => chosen.has(r.id));
        for (const row of set) remove ? chosen.delete(row.id) : chosen.add(row.id);
        return view === 'picked' ? draw() : update();
      }
      case 'prev':
        period--;
        at = 0;
        break;
      case 'next':
        period++;
        at = 0;
        break;
      case 'forward':
        at++;
        break;
      case 'back':
        at--;
        break;
      default:
        view = b.dataset.listKey;
        at = 0;
    }
    draw();
  };
  draw();
}

function slipInfo(day, selection) {
  const book = bookData();
  const rows = selection || periodRows(book).filter((row) => !day || row.date === day);
  const scope = selection ? (rows.length === 1 ? '单笔' : '所选') : day ? '当日' : '本期';
  const start = selection ? rows.at(-1).date : day || book.start,
    end = selection ? rows[0].date : day || book.end;
  if (selection && start === end) day = start;
  const title = day || start + ' 至 ' + end;
  const income = sumKind(rows, 'income'),
    expense = sumKind(rows, 'expense');
  const deposits = sumKind(rows, 'deposit'),
    withdrawals = sumKind(rows, 'withdrawal');
  const now = new Date(),
    when = dateKey(now) + ' ' + now.toTimeString().slice(0, 8);
  const number =
    dateKey(now).replaceAll('-', '') +
    when.slice(-8).replaceAll(':', '') +
    String(Math.floor(Math.random() * 100)).padStart(2, '0');
  const stats = { income, expense, deposits, withdrawals };
  const lines = rows.map((row) =>
    [
      row.date,
      recordTime(row),
      rowTitle(row),
      '×' + receiptQuantity(row),
      receiptPrice(row),
      rowMethod(row),
      row.note,
      ...(row.tags || []).map((t) => '#' + t),
    ]
      .filter(Boolean)
      .join('  ')
  );
  const totals = [
    '收入 ' + printedMoney(income),
    '支出 ' + printedMoney(expense),
    '结余 ' + printedMoney(income - expense),
    '存入 ' + printedMoney(deposits),
    '取出 ' + printedMoney(withdrawals),
  ];
  const text = [
    '慢慢富 · ' + scope + '账单小票',
    '单号 MMF' + number,
    title,
    '打印 ' + when,
    '',
    ...lines,
    '',
    ...totals,
  ].join('\r\n');
  return {
    scope,
    day,
    start,
    end,
    text,
    number,
    when,
    rows,
    stats,
    index: 0,
    pages: Math.max(1, Math.ceil(rows.length / 36)),
    file: '慢慢富-' + start + '-' + scope + (selection ? '-' + number : ''),
  };
}
// Draw at print resolution so the preview and saved PNG have identical line breaks.
function printCanvas(slip) {
  const W = 360,
    L = 22,
    R = W - L,
    mid = W / 2;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const dark = '#292724',
    light = '#67645f',
    credit = '#267059';
  const { index, pages, stats, number, rows } = slip;
  const first = index * 36,
    last = Math.min(rows.length, first + 36);
  const items = rows.slice(first, last);
  const mono = 'Consolas, "Courier New", "Microsoft YaHei", monospace';
  const sans = '"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';
  const font = (size, bold = false, num = false) =>
    (bold ? 'bold ' : '') + size + 'px ' + (num ? mono : sans);
  function wrap(value, max, f) {
    ctx.font = f;
    const list = [];
    let line = '';
    for (const ch of value) {
      if (line && ctx.measureText(line + ch).width > max) {
        list.push(line);
        line = '';
      }
      line += ch;
    }
    if (line) list.push(line);
    return list;
  }
  const formatted = items.map((row) => {
    const label = rowTitle(row);
    const qty = receiptQuantity(row);
    const unit =
      isSavings(row) && Number.isInteger(row.noteIndex)
        ? coinDenominations[keys[row.noteIndex]]?.label || yuan(keys[row.noteIndex])
        : '';
    const sub = [row.date.slice(5).replace('-', '/'), recordTime(row), rowMethod(row), unit]
      .filter(Boolean)
      .join(' · ');
    const extra = [row.note, ...(row.tags || []).map((t) => '#' + t)].filter(Boolean).join('  ');
    const top = wrap(label, 145, font(14, true));
    const details = wrap(sub, R - L, font(11)).concat(wrap(extra, R - L, font(11)));
    return {
      qty,
      amount: receiptPrice(row),
      ink: row.type === 'deposit' ? '#b23440' : row.type === 'withdrawal' || isCredit(row) ? credit : dark,
      top,
      details,
      height: top.length * 18 + details.length * 15 + 12,
    };
  });
  const H =
    222 + formatted.reduce((s, f) => s + f.height, 0) + (!items.length ? 43 : 0) + (pages > 1 ? 26 : 0) + 224;
  const scale = Math.max(1, Math.min(3, Math.floor(8000 / H)));
  canvas.width = W * scale;
  canvas.height = H * scale;
  ctx.scale(scale, scale);
  ctx.textBaseline = 'alphabetic';
  const label = (
    s,
    x,
    y,
    size = 13,
    align = 'left',
    color = dark,
    bold = false,
    num = false,
    max = R - L
  ) => {
    ctx.font = font(size, bold, num);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(s, x, y, max);
  };
  function rule(y) {
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 0.85;
    ctx.strokeStyle = '#8e8c85';
    ctx.beginPath();
    ctx.moveTo(L, y);
    ctx.lineTo(R, y);
    ctx.stroke();
    ctx.restore();
  }
  function pair(left, right, y, size = 13, bold = false) {
    label(left, L, y, size, 'left', bold ? dark : light, bold);
    label(
      right,
      R,
      y,
      size + 1,
      'right',
      left === '攒钱罐存入' ? '#b23440' : left === '攒钱罐取出' ? credit : dark,
      true,
      true,
      221
    );
  }
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let x = 0; x < W; x += 8) {
    ctx.lineTo(x + 4, 3.3);
    ctx.lineTo(x + 8, 0);
  }
  ctx.lineTo(W, H);
  for (let x = W; x > 0; x -= 8) {
    ctx.lineTo(x - 4, H - 3.7);
    ctx.lineTo(x - 8, H);
  }
  ctx.closePath();
  ctx.clip();
  const paper = ctx.createLinearGradient(0, 0, W, 0);
  [
    [0, '#eeeae0'],
    [0.025, '#faf8ee'],
    [0.17, '#fffef7'],
    [0.54, '#fdfcf5'],
    [0.93, '#fffef7'],
    [1, '#f5f1e8'],
  ].forEach(([p, c]) => paper.addColorStop(p, c));
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, W, H);
  let seed = 5879;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  ctx.fillStyle = '#3b3020';
  for (let i = 0; i < 16000; i++) {
    ctx.globalAlpha = random() * 0.067;
    ctx.fillRect(random() * W, random() * H, random() * 1.1, 0.36);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#e46a85';
  ctx.fillRect(0, 6, W, 3.4);
  ctx.beginPath();
  ctx.arc(mid - 56, 38, 13, 0, Math.PI * 2);
  ctx.fill();
  label('富', mid - 56, 43, 14, 'center', '#fff', true);
  label('慢 慢 富', mid + 15, 45, 20, 'center', dark, true);
  label(slip.scope + '账单  ·  RECEIPT', mid, 68, 11, 'center', light, true, true);
  rule(82);
  pair('单号', 'MMF' + number, 104, 12);
  pair(slip.day ? '日期' : '账期', slip.day || slip.start + ' ~ ' + slip.end, 126, 12);
  pair('打印', slip.when, 148, 12);
  let y = 161;
  if (pages > 1) {
    pair('页码', index + 1 + ' / ' + pages, y + 10, 12);
    y += 26;
  }
  rule(y);
  y += 21;
  label('项目', L, y, 12, 'left', light);
  label('数量', 190, y, 12, 'center', light);
  label('金额', R, y, 12, 'right', light);
  y += 29;
  if (!items.length) {
    label('暂无账单记录', mid, y + 6, 13, 'center', light);
    y += 43;
  }
  for (const f of formatted) {
    label('×' + f.qty, 190, y, 13, 'center', light, false, true, 39);
    label(f.amount, R, y, 16, 'right', f.ink, true, true, 121);
    let lineY = y;
    for (const s of f.top) {
      label(s, L, lineY, 14, 'left', dark, true);
      lineY += 18;
    }
    for (const s of f.details) {
      label(s, L, lineY, 11, 'left', light);
      lineY += 15;
    }
    y += f.height;
  }
  rule(y - 6);
  pair((pages > 1 ? '全部记录 · ' : '共 ') + rows.length + ' 笔', '收支汇总', y + 16, 12);
  pair('收入', printedMoney(stats.income), y + 39);
  pair('支出', printedMoney(stats.expense), y + 61);
  pair('结余', printedMoney(stats.income - stats.expense), y + 90, 18, true);
  rule(y + 103);
  pair('攒钱罐存入', printedMoney(stats.deposits), y + 124, 12);
  pair('攒钱罐取出', printedMoney(stats.withdrawals), y + 145, 12);
  // Narrow/wide digit bars for the printed serial.
  const bars = [
    'nnnwwnwnn',
    'wnnwnnnnw',
    'nnwwnnnnw',
    'wnwwnnnnn',
    'nnnwwnnnw',
    'wnnwwnnnn',
    'nnwwwnnnn',
    'nnnwnnwnw',
    'wnnwnnwnn',
    'nnwwnnwnn',
  ];
  const mark = 'nwnnwnwnn',
    sequence = [mark, ...number.split('').map((n) => bars[n]), mark];
  let x = Math.round((W - sequence.length * 13) / 2);
  ctx.fillStyle = dark;
  for (const code of sequence) {
    for (let i = 0; i < 9; i++) {
      const width = code[i] === 'n' ? 1 : 2;
      if (i % 2 === 0) ctx.fillRect(x, y + 164, width, 28);
      x += width;
    }
    x += 1;
  }
  label(number.split('').join(' '), mid, y + 206, 11, 'center', dark, false, true);
  label('★   每一笔，都算数   ★', mid, H - 14, 11, 'center', light);
  ctx.fillStyle = 'rgba(255,255,245,.07)';
  for (let k = 0; k < H; k += 2) ctx.fillRect(0, k, W, 0.28);
  canvas.className = 'paper-slip';
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}
let printerVoice = null;
function stopPrinter() {
  if (printerVoice) {
    try {
      printerVoice.stop();
    } catch {}
    printerVoice = null;
  }
}
function printerSound(ms) {
  stopPrinter();
  if (!soundEnabled) return;
  const Engine = window.AudioContext || window.webkitAudioContext;
  if (!Engine) return;
  try {
    soundContext ||= new Engine();
    if (soundContext.state === 'suspended') soundContext.resume().catch(() => {});
    const rate = 22050,
      run = ms / 1000;
    const pcm = soundContext.createBuffer(1, Math.ceil((run + 0.16) * rate), rate);
    const out = pcm.getChannelData(0);
    let phase = 0,
      filtered = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / rate,
        noise = Math.random() * 2 - 1;
      filtered += 0.23 * (noise - filtered);
      if (t < run) {
        phase +=
          (2 * Math.PI * (164 + 10 * Math.sin(t * 29) + 8 * Math.sin(t * 14)) * Math.min(1, 0.4 + t * 6)) /
          rate;
        const teeth = Math.exp(-((t * 41) % 1) * 6);
        const drive = 0.82 + 0.18 * Math.sin(2 * Math.PI * t * 6);
        const motor = 0.052 * Math.sin(phase) + 0.024 * Math.sin(phase * 3) + 0.014 * Math.sin(phase * 6);
        out[i] =
          Math.min(1, t * 100, (run - t) * 50) *
          drive *
          (motor + filtered * 0.24 + teeth * (noise * 0.12 + 0.07 * Math.sin(phase * 5)));
      } else {
        const d = t - run;
        out[i] =
          Math.exp(-d * 38) * (0.36 * filtered + 0.14 * Math.sin(2 * Math.PI * 122 * d) + 0.08 * noise);
      }
    }
    const src = soundContext.createBufferSource();
    src.buffer = pcm;
    src.connect(soundContext.destination);
    src.onended = () => {
      if (printerVoice === src) printerVoice = null;
    };
    src.start();
    printerVoice = src;
  } catch {}
}
function renderReceipt(date, selection) {
  if (selection && !selection.length) return;
  const ticket = (receiptWindow = slipInfo(date, selection));
  const many = ticket.pages > 1;
  openForm(
    ticket.scope + '账单小票' + (selection ? ' · ' + selection.length + ' 笔' : ''),
    `<div class="printer">
    <div class="machine"><span class="led"></span><b id="printing" role="status">正在打印</b>
    <button type="button" id="redo-print">重新打印</button></div>
    <div class="mouth"></div>
    <div class="paper-well" tabindex="0"><div class="roll"></div></div></div>
    <div class="ticket-tools">
    ${many ? `<div class="sheet-turn"><button type="button" id="before-slip">${svg('left')}上一页</button><small></small><button type="button" id="after-slip">下一页${svg('right')}</button></div>` : ''}
    <div class="ticket-actions"><button type="button" id="save-slip">${svg('image')}${many ? '保存本页图片' : '保存图片'}</button>
    <button type="button" id="share-slip" hidden>${svg('upload')}分享</button>${action('download', '导出文本', 'small')}</div></div>
    <div class="receipt-readable">${escape(ticket.text)}</div>`,
    null,
    null,
    'receipt'
  );
  const roll = $('.roll'),
    well = $('.paper-well'),
    device = $('.printer'),
    status = $('#printing');
  let feed, canvas, file;
  function ready() {
    device.classList.remove('running');
    status.textContent = '打印完成';
  }
  function finish() {
    if (feed) {
      feed.cancel();
      feed = null;
    }
    stopPrinter();
    ready();
  }
  function print() {
    finish();
    well.scrollTop = 0;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    device.classList.add('running');
    status.textContent = '正在打印';
    const len = Math.min(canvas.getBoundingClientRect().height, well.clientHeight + 28);
    const duration = Math.min(1850, Math.round(500 + 1.6 * len));
    const frames = Array.from({ length: 25 }, (_, i) => {
      const p = i / 24,
        progress = p < 0.94 ? p * 1.035 : 0.973 + (p - 0.94) * 0.45;
      const y = -(1 - progress) * len;
      return {
        transform: 'translateY(' + y + 'px)',
        clipPath: 'inset(0 0 max(0px, calc(100% - ' + len + 'px)) 0)',
      };
    });
    feed = roll.animate(frames, { duration, easing: 'steps(58,end)' });
    feed.onfinish = ready;
    printerSound(duration);
  }
  function showPage() {
    canvas = printCanvas(ticket);
    roll.replaceChildren(canvas);
    if (many) {
      $('#before-slip').disabled = ticket.index === 0;
      $('#after-slip').disabled = ticket.index === ticket.pages - 1;
      $('.sheet-turn small').textContent = ticket.index + 1 + ' / ' + ticket.pages;
    }
    file = null;
    $('#share-slip').hidden = true;
    const current = canvas;
    canvas.toBlob((blob) => {
      if (!blob || canvas !== current || !roll.isConnected || !dialog.open) return;
      file = new File([blob], ticket.file + (many ? '-' + (ticket.index + 1) : '') + '.png', {
        type: 'image/png',
      });
      if (navigator.share && navigator.canShare?.({ files: [file] })) $('#share-slip').hidden = false;
    }, 'image/png');
    print();
  }
  if (many) {
    $('#before-slip').onclick = () => {
      ticket.index--;
      showPage();
    };
    $('#after-slip').onclick = () => {
      ticket.index++;
      showPage();
    };
  }
  $('#redo-print').onclick = print;
  well.onpointerdown = finish;
  well.onwheel = finish;
  $('#save-slip').onclick = () => {
    finish();
    const name = ticket.file + (many ? '-' + (ticket.index + 1) : '') + '.png';
    if (file) downloadFile(file, name, 'image/png');
    else
      canvas.toBlob((blob) => {
        if (blob) downloadFile(blob, name, 'image/png');
        else status.textContent = '图片保存失败';
      });
  };
  $('#share-slip').onclick = async () => {
    finish();
    try {
      await navigator.share({ files: [file], title: '慢慢富' });
    } catch (e) {
      if (e.name !== 'AbortError') status.textContent = '请先保存图片';
    }
  };
  dialog.addEventListener(
    'close',
    () => {
      finish();
      roll.replaceChildren();
      file = null;
      if (receiptWindow === ticket) receiptWindow = null;
      if (!dialog.open) form.replaceChildren();
    },
    { once: true }
  );
  showPage();
}
function downloadReceipt() {
  if (receiptWindow)
    downloadFile('\uFEFF' + receiptWindow.text, receiptWindow.file + '.txt', 'text/plain;charset=utf-8');
}

main.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-ledger]');
  if (!btn) return;
  const value = btn.dataset.id;
  switch (btn.dataset.ledger) {
    case 'view':
      ledgerView = value;
      break;
    case 'toggle':
      dayToggle.set(value, btn.getAttribute('aria-expanded') !== 'true');
      break;
    case 'manage':
      manageDay = manageDay === value ? '' : value;
      break;
    case 'detail':
      return viewRecord([...state.records, ...state.moves].find((row) => row.id === value));
    case 'receipt':
      return renderReceipt(value);
    case 'tags': {
      const tags = [...new Set(periodRows(bookData()).flatMap((row) => row.tags || []))];
      return choiceSheet(
        '按标签筛选',
        ['', ...tags],
        tagFilter,
        (tag) => {
          tagFilter = tag;
          dayToggle.clear();
        },
        { empty: '全部标签', action: '应用', help: tags.length ? '' : '本期暂无标签，记一笔时可添加。' }
      );
    }
    case 'calendar': {
      const { start, end } = periodInfo();
      return calendarSheet({
        title: '选择查看日期',
        value: pickedDay || dateKey(),
        min: start,
        max: end,
        save: (day) => {
          pickedDay = day;
          dayToggle.clear();
        },
      });
    }
    case 'month':
      return calendarSheet({
        title: '选择账期起始月',
        value: periodInfo().start,
        monthOnly: true,
        save: (key) => {
          const date = fromKey(key);
          offset = date.getFullYear() * 12 + date.getMonth() - monthIndex(new Date());
          resetFilters();
        },
      });
  }
  render();
});
