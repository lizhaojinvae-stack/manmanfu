const entry = $('#entry');
let draft;
const entryTypes = { expense: '支出', income: '入账', jar: '攒钱罐' };
const subKey = () => draft.type + '|' + draft.category;
function categoriesFor(type) {
  const all = [...(state.custom?.[type] || []), ...categoryNames[type]];
  const order = state.order?.[type] || [];
  return [
    ...new Set([
      ...all.filter((name) => !order.includes(name)),
      ...order.filter((name) => all.includes(name)),
    ]),
  ];
}
function freshDraft(previous = {}) {
  return {
    type: 'expense',
    category: '',
    sub: '',
    tags: [],
    note: '',
    method: '',
    date: dateKey(),
    clock: '',
    image: '',
    ...previous,
    input: asInput(previous.amount),
    pending: null,
    op: '',
    expanded: false,
    notice: '',
  };
}
function editRecord(selected) {
  $('#toast').hidden = true;
  draft = freshDraft(selected);
  draft.expanded = !!selected && categoriesFor(draft.type).indexOf(draft.category) >= 9;
  drawEntry();
  entry.showModal();
}
function eButton(key, content, cls = '', value = '', extra = '') {
  return `<button type="button" class="${cls}" data-entry="${key}" data-value="${escape(value)}" ${extra}>${content}</button>`;
}
function quickButtons() {
  if (draft.type === 'jar') return '';
  const items = new Map();
  const active = new Set([...categoriesFor(draft.type), '餐饮', '居住']);
  for (const row of state.records) {
    if (row.type !== draft.type || !active.has(row.category) || row.savedGlyph) continue;
    const key = row.sub || row.category;
    items.set(key, { count: (items.get(key)?.count || 0) + 1, row });
  }
  const common = draft.type === 'expense' ? quickExpenses : ['工资', '奖金', '红包', '兼职', '报销'];
  const names = [...new Set([...common, ...items.keys()])].sort(
    (a, b) => (items.get(b)?.count || 1) - (items.get(a)?.count || 1)
  );
  return (
    '<div class="quick-list">' +
    names
      .slice(0, 10)
      .map((name) => {
        const item = items.get(name);
        return eButton(
          'quick',
          `<span>${pictogram(item ? rowGlyph(item.row.type, item.row.category, item.row.sub) : suggested(name))}</span>${escape(name)}${item ? ' <b>×' + item.count + '</b>' : ''}`,
          'pill',
          item?.row.id || name
        );
      })
      .join('') +
    '</div>'
  );
}
function categoryGrid() {
  const d = draft,
    list = categoriesFor(d.type);
  const visible = d.expanded ? list : list.slice(0, 9);
  const special = (name, icon, key) =>
    eButton(key, `<span class="tile">${svg(icon)}</span><span>${name}</span>`, 'category');
  let buttons = visible
    .map((name) =>
      eButton(
        'category',
        tile(name, d.type) + `<span>${escape(name)}</span>`,
        'category',
        name,
        `aria-pressed="${d.category === name}"`
      )
    )
    .join('');
  if (d.type !== 'jar') {
    buttons += d.expanded
      ? special('添加', 'plus', 'add') + special('编辑', 'pen', 'edit') + special('收起', 'up', 'expand')
      : special('更多', 'down', 'expand');
  }
  return `<div class="category-grid ${d.type === 'jar' ? 'jar-grid' : ''}">${buttons}</div>`;
}
function subButtons() {
  if (!draft.category || draft.type === 'jar') return '';
  const defaults = draft.category === '吃喝' ? quickExpenses : [];
  const names = new Set([...defaults, ...(state.subs?.[subKey()] || []), draft.sub]);
  names.delete('');
  return `<div class="subcats"><small>${escape(draft.category)} · 子类</small><div class="sublist">${['', ...names].map((n) => eButton('sub', escape(n || '不选'), draft.sub === n ? 'selected' : '', n)).join('')}${eButton('add-sub', '＋ 子类', 'add-sub')}${state.subs?.[subKey()]?.length ? eButton('manage-subs', '管理子类') : ''}</div></div>`;
}
function drawEntry(scroll = 'keep') {
  const d = draft;
  const oldY = entry.querySelector('.entry-scroll')?.scrollTop || 0;
  const oldX = entry.querySelector('.quick-list')?.scrollLeft || 0;
  const pill = (key, icon, label, active) =>
    eButton(key, svg(icon) + `<span>${escape(label)}</span>`, 'pill' + (active ? ' marked' : ''));
  const today = d.date === dateKey(),
    hasTags = d.tags.length > 0;
  entry.innerHTML = `
    <header class="entry-head"><div class="grip"></div>${eButton('close', svg('left') + '返回', 'back')}<h2>${d.id ? '编辑记录' : '记一笔'} · ${dayName(d.date)} · ${dateLabel(d.date)}</h2></header>
    <div class="entry-scroll">
      <div class="type-row"><div class="entry-tabs">${Object.entries(entryTypes)
        .filter(([k]) => !d.id || k !== 'jar')
        .map(([k, n]) =>
          eButton('type', n, d.type === k ? 'selected' : '', k, `aria-pressed="${d.type === k}"`)
        )
        .join('')}</div>
        ${eButton('attach', svg('image') + (d.image ? '已附' : '截图'), d.image ? 'marked' : '')}
        ${d.type !== 'jar' ? eButton('expand', svg('target') + '类别', d.expanded ? 'marked' : '') : ''}
      </div>
      ${quickButtons()}${categoryGrid()}${subButtons()}${d.type === 'jar' && d.category ? fundBar(d.jarKey, d.category === '取出' ? 'withdrawal' : 'deposit', 'entry') : ''}
    </div>
    <div class="entry-bottom">
      <div class="entry-meta">${pill('date', 'calendar', today ? '今天' : dateLabel(d.date), !today)}${pill('clock', 'clock', d.clock || '现在', d.clock)}${pill('note', 'pen', d.note || '备注', d.note)}${pill('tags', 'tag', hasTags ? d.tags.join('、') : '标签', hasTags)}</div>
      <div class="amount-display">${pill('method', 'wallet', d.method || '选择账户', d.method)}${d.type === 'jar' && d.category === '取出' ? eButton('take-all', '全部取出', 'pill all-pill', '', fundBalance(d.jarKey) ? '' : 'disabled') : ''}<output class="${d.type !== 'jar' ? '' : d.category === '存入' ? 'saved-red' : d.category === '取出' ? 'taken-green' : ''}" aria-live="polite"></output></div>
      <div class="keypad">${['1', '2', '3', '退格', '4', '5', '6', '+', '7', '8', '9', '−', d.id ? '清空' : '再记', '0', '.', '完成'].map((k) => eButton('key', k === '退格' ? svg('backspace') : k, k === '完成' ? 'selected finish' : /^\d|\./.test(k) ? 'digit' : 'operator', k, `aria-label="${k}"`)).join('')}</div>
      <div class="entry-msg" role="status"></div>
    </div>`;
  const list = entry.querySelector('.entry-scroll');
  list.scrollTop = scroll === 'end' ? list.scrollHeight : scroll === 'top' ? 0 : oldY;
  const quick = entry.querySelector('.quick-list');
  if (quick && scroll !== 'top') quick.scrollLeft = oldX;
  updateInput(d.notice);
  d.notice = '';
}
function updateInput(message = '') {
  const d = draft;
  const output = entry.querySelector('output');
  output.textContent = d.op ? yuan(d.pending) + ' ' + d.op + ' ' + d.input : '¥' + (d.input || '0');
  output.style.fontSize =
    output.textContent.length > 14 ? '16px' : output.textContent.length > 9 ? '21px' : '30px';
  const line = entry.querySelector('.entry-msg');
  line.classList.toggle('warning', !!message);
  line.textContent =
    message ||
    (d.category
      ? [d.category, d.sub].filter(Boolean).join(' · ') +
        '　' +
        (d.type === 'jar'
          ? fundName(d.jarKey)
          : d.paidFrom
            ? account(d.paidFrom)
              ? '将从小荷包扣款，可用 ' + yuan(fundBalance(d.paidFrom))
              : '荷包已删除，差额计入自由余额'
            : '点「完成」保存记录')
      : '选好类别，输入金额');
}
function evalAmount() {
  const d = draft;
  if (!d.input) throw Error('请输入金额');
  const right = parseMoney(d.input.replace(/\.$/, ''));
  const amount = d.op === '+' ? d.pending + right : d.op === '−' ? d.pending - right : right;
  if (amount <= 0) throw Error('金额须大于零');
  if (amount > 9999999999) throw Error('金额最多 8 位整数');
  return amount;
}
function pressKey(key) {
  const d = draft;
  if (key === '完成' || key === '再记') return saveDraft(key === '再记');
  if (key === '清空') {
    d.input = '';
    d.op = '';
    d.pending = null;
  } else if (key === '退格') {
    if (!d.input && d.op) {
      d.input = asInput(d.pending);
      d.op = '';
      d.pending = null;
    } else d.input = d.input.slice(0, -1);
  } else if (key === '+' || key === '−') {
    if (d.input || !d.op) {
      d.pending = evalAmount();
      d.input = '';
    }
    d.op = key;
  } else if (key === '.') {
    if (!d.input.includes('.')) d.input = (d.input || '0') + '.';
  } else if (/^\d$/.test(key)) {
    const next = (d.input === '0' ? '' : d.input) + key;
    if (!/^\d{1,8}(\.\d{0,2})?$/.test(next)) return updateInput('最多 8 位整数、2 位小数');
    d.input = next;
  }
  updateInput();
}
function saveDraft(again) {
  const d = draft;
  if (!d.category) throw Error('请先选择类别');
  const amount = evalAmount();
  const extras = {
    method: d.method || (d.type === 'jar' ? '台面' : '只记账'),
    date: d.date,
    clock: d.clock || clockNow(),
    tags: d.tags,
    sub: d.sub,
    stamp: Date.now(),
  };
  if (d.image) extras.image = d.image;
  let savedId;
  if (d.type === 'jar') {
    const type = d.category === '存入' ? 'deposit' : 'withdrawal';
    movement(type, amount, d.note, undefined, 1, extras, d.jarKey);
    pileOffset = 0;
    savedId = state.moves.at(-1).id;
    if (type === 'deposit') depositSounds([{ index: splitNotes(amount).findIndex(Boolean), delay: 0 }]);
  } else {
    savedId = d.id || id();
      if (d.autoSource) extras.autoSource = d.autoSource;
    if (
      d.savedGlyph &&
      d.category === state.records.find((row) => row.id === d.id)?.category &&
      d.sub === state.records.find((row) => row.id === d.id)?.sub
    )
      extras.savedGlyph = d.savedGlyph;
    const row = { ...extras, type: d.type, amount, id: savedId, category: d.category, note: d.note };
    commit((next) => {
      const index = next.records.findIndex((r) => r.id === savedId);
      if (d.type === 'expense' && d.paidFrom) row.paidFrom = d.paidFrom;
      reconcilePayment(next, next.records[index], row);
      if (index >= 0) next.records[index] = row;
      else next.records.push(row);
    });
  }
  revealEntry(d.date, savedId);
  if (again) {
    draft = freshDraft({
      date: d.date,
      type: d.type,
      method: d.paidFrom && !account(d.paidFrom) ? '' : d.method,
      paidFrom: d.paidFrom && account(d.paidFrom) ? d.paidFrom : undefined,
      notice: '已记 ' + yuan(amount) + '，继续记一笔',
    });
    drawEntry('top');
  } else entry.close();
  if (pendingPrize) presentPrize();
}
function changeCategory(name, sub = '') {
  if (draft.type === 'jar' && draft.category !== name)
    draft.jarKey = defaultKey(name === '取出' ? 'withdrawal' : 'deposit');
  draft.category = name;
  draft.sub = sub;
  drawEntry('keep');
  const list = $('.entry-scroll');
  const target = list.querySelector('.category[aria-pressed="true"]');
  const children = list.querySelector('.subcats');
  if (target && children && children.getBoundingClientRect().bottom > list.getBoundingClientRect().bottom) {
    const limit = target.getBoundingClientRect().top - list.getBoundingClientRect().top;
    list.scrollTop += Math.max(
      0,
      Math.min(limit, children.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom + 6)
    );
  }
}
function attachImage() {
  const d = draft;
  openForm(
    '截图附件',
    `${d.image ? '<img class="attachment" alt="已附截图" src="' + d.image + '">' : ''}
   ${uploadControl('', '选择账单截图', 'image/png,image/jpeg,image/webp')}
   <small>手动填写金额和分类，截图随记录保存在本机。</small>${d.image ? '<button id="remove-attachment" type="button" class="btn danger">移除截图</button>' : ''}`
  );
  if (d.image)
    $('#remove-attachment').onclick = () => {
      d.image = '';
      dialog.close();
      drawEntry();
    };
  form.querySelector('[type=file]').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      if (!e.target.isConnected || !dialog.open || draft !== d) return;
      const c = document.createElement('canvas'),
        scale = Math.min(1, 1200 / Math.max(img.width, img.height));
      c.width = Math.max(1, Math.round(img.width * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      d.image = c.toDataURL('image/jpeg', 0.84);
      dialog.close();
      drawEntry();
    } catch {
      if (e.target.isConnected) $('#form-error').textContent = '读取失败，请重新选择图片';
    } finally {
      URL.revokeObjectURL(url);
    }
  };
}
function entryOption(key, value) {
  const d = draft;
  switch (key) {
    case 'close':
      entry.close();
      return;
    case 'take-all':
      if (d.type === 'jar' && d.category === '取出' && fundBalance(d.jarKey)) {
        Object.assign(d, { input: asInput(fundBalance(d.jarKey)), pending: null, op: '' });
        updateInput('取出全部可用余额，已分给目标的钱不变');
      }
      return;
    case 'key':
      return pressKey(value);
    case 'type':
      if (d.type === value) return;
      if (value === 'jar' || d.type === 'jar' || d.paidFrom) d.method = '';
      d.paidFrom = undefined;
      Object.assign(d, { type: value, category: '', sub: '', expanded: false });
      return drawEntry('top');
    case 'expand':
      d.expanded = !d.expanded;
      return drawEntry('top');
    case 'category':
      return changeCategory(value);
    case 'sub':
      d.sub = value;
      return drawEntry();
    case 'quick': {
      const saved = state.records.find((r) => r.id === value);
      const name = saved?.category || (d.type === 'expense' ? '吃喝' : value);
      d.expanded = categoriesFor(d.type).indexOf(name) >= 9;
      if (saved) {
        d.input = asInput(saved.amount);
        d.op = '';
        d.pending = null;
        if (!d.paidFrom && !saved.paidFrom) d.method = saved.method;
      }
      return changeCategory(name, saved ? saved.sub : d.type === 'expense' ? value : '');
    }
    case 'attach':
      return attachImage();
    case 'add':
      return chooseGlyph();
    case 'add-sub':
      return chooseGlyph({ sub: true });
    case 'edit':
      return manageCategories();
    case 'manage-subs':
      return manageCategories(true);
    case 'method':
      return selectPayment(d);
    case 'date':
      return calendarSheet({
        title: '记账日期',
        value: d.date,
        save: (day) => {
          d.date = day;
        },
      });
    case 'clock':
      return timeSheet(d.clock, (time) => {
        d.clock = time;
      });
    case 'note':
      return openForm(
        '备注',
        `<label>备注${textInput('note', d.note, '这一笔用在了哪里？')}</label>`,
        '确定',
        (data) => {
          d.note = data.note.trim();
        }
      );
    case 'tags':
      return openForm(
        '标签',
        `<label>多个标签用空格分开${textInput('tags', d.tags.join(' '), '例如 日常 通勤')}</label>`,
        '确定',
        (data) => {
          d.tags = [...new Set(data.tags.split(/[、，,\s]+/).filter(Boolean))];
        }
      );
  }
}
entry.addEventListener('click', (event) => {
  const button = event.target.closest('[data-entry]');
  if (!button) return;
  try {
    entryOption(button.dataset.entry, button.dataset.value);
  } catch (e) {
    updateInput(e.message);
  }
});
entry.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const key = { Backspace: '退格', '-': '−' }[event.key] || event.key;
  if (/^[\d.+−]$/.test(key) || key === '退格') {
    event.preventDefault();
    try {
      pressKey(key);
    } catch (e) {
      updateInput(e.message);
    }
  }
});
let gripStart;
entry.addEventListener('pointerdown', (event) => {
  if (event.target.closest('.entry-head') && !event.target.closest('button')) {
    gripStart = event.clientY;
    entry.setPointerCapture(event.pointerId);
  }
});
entry.addEventListener('pointerup', (event) => {
  if (gripStart != null && event.clientY - gripStart > 75) entry.close();
  gripStart = null;
});
entry.addEventListener('pointercancel', () => {
  gripStart = null;
});
entry.addEventListener('close', () => {
  if (!entry.open) {
    entry.replaceChildren();
    draft = null;
  }
});

function confirmAction(title, message, button, callback) {
  openForm(title, '<p class="muted">' + escape(message) + '</p>', button, callback);
}
