// Leave moving pieces mounted across rapid taps. Only refresh the affected fields.
function refreshSavings(deposited) {
  const previous = $('.hero .balance');
  const template = document.createElement('template');
  template.innerHTML = renderSavings();
  for (const selector of ['.hero', '.fund-bar', '.layout>.stack:nth-child(2)']) {
    main.querySelector(selector).replaceWith(template.content.querySelector(selector));
  }
  main.querySelectorAll('.denom small').forEach((label, index) => {
    label.textContent = '×' + fundNotes(activeKey)[index];
  });
  main.querySelector('.undo').disabled = !undoTarget();

  const memoButton = main.querySelector('[data-action="memo"]');
  memoButton.textContent = memo ? '已填备注' : '备注';
  const balance = $('.hero .balance');
  if (
    previous.textContent !== balance.textContent &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    balance.animate(
      [
        { translate: '0 -4px', opacity: 0.75 },
        { translate: '0 0', opacity: 1 },
      ],
      { duration: 150 }
    );
  }
  updatePile({ deposited });
}
let onSave;
// All pickers reuse the modal form and commit only after confirmation.
function choiceSheet(title, values, current, save, config = {}) {
  let selection = values.includes(current) ? current : values[0];
  const rows = values
    .map((value, i) => {
      const label = value || config.empty || '全部';
      return `<button type="button" role="radio" data-option="${i}" aria-checked="${value === selection}">
      <span>${config.glyph ? config.glyph(value) : ''}${escape(label)}</span>${svg('check')}</button>`;
    })
    .join('');
  openForm(
    title,
    `<div class="choices" role="radiogroup" aria-label="${escape(title)}">${rows}</div>${config.help ? '<small>' + escape(config.help) + '</small>' : ''}`,
    config.action || '确定',
    () => save(selection),
    'choice'
  );
  const buttons = [...form.querySelectorAll('[data-option]')];
  buttons.forEach(
    (btn, i) =>
      (btn.onclick = () => {
        selection = values[i];
        buttons.forEach((el) => el.setAttribute('aria-checked', el === btn));
      })
  );
  const checked = buttons.find((el) => el.getAttribute('aria-checked') === 'true');
  checked?.scrollIntoView({ block: 'nearest' });
}
function periodSheet() {
  let selected = state.startDay;
  const buttons = Array.from(
    { length: 28 },
    (_, i) =>
      `<button type="button" data-start="${i + 1}" aria-pressed="${i + 1 === selected}">${i + 1}</button>`
  ).join('');
  openForm(
    '账期设置',
    `<p class="period-label"></p><div class="period-days">${buttons}</div><small>可选每月 1 至 28 日。调整后，收支统计将按新账期汇总。</small>`,
    '保存设置',
    () => {
      commit((next) => {
        next.startDay = selected;
      });
      offset = 0;
      resetFilters();
      return '账期已更新';
    },
    'period'
  );
  function select(value) {
    selected = value;
    $('.period-label').textContent = '每月 ' + value + ' 日开始新账期';
    form
      .querySelectorAll('[data-start]')
      .forEach((btn) => btn.setAttribute('aria-pressed', Number(btn.dataset.start) === value));
  }
  form
    .querySelectorAll('[data-start]')
    .forEach((btn) => (btn.onclick = () => select(Number(btn.dataset.start))));
  select(selected);
}
const two = (n) => String(n).padStart(2, '0');
function calendarSheet({ title, value, save, monthOnly = false, min = '1900-01-01', max = '9999-12-31' }) {
  const today = dateKey(),
    yesterday = dateKey(addDay(new Date(), -1));
  const clamp = (key) => (key < min ? min : key > max ? max : key);
  let chosen = clamp(value || today),
    cursor = chosen.slice(0, 7),
    mode = monthOnly ? 'months' : 'days';
  const quick = (key, label) =>
    key >= min && key <= max ? `<button type="button" data-quick="${key}">${label}</button>` : '';
  const shortcuts = monthOnly ? quick(today, '本月') : quick(yesterday, '昨天') + quick(today, '今天');
  openForm(
    title,
    `<div id="calendar"></div><div class="picker-foot"><b></b>${shortcuts}</div>`,
    '确定',
    () => {
      if (!validDate(chosen) || chosen < min || chosen > max) throw Error('请选择有效日期');
      save(chosen);
    },
    'date'
  );
  const el = $('#calendar'),
    confirm = form.querySelector('[type=submit]');
  function draw() {
    const [year, m] = cursor.split('-').map(Number),
      base = Math.floor(year / 12) * 12;
    const minMonth = min.slice(0, 7),
      maxMonth = max.slice(0, 7);
    const hasMonth = (ym) => ym >= minMonth && ym <= maxMonth;
    const hasYear = (y) => y >= Number(min.slice(0, 4)) && y <= Number(max.slice(0, 4));
    const format = (year, month) => year + '-' + two(month);
    const days = mode === 'days',
      months = mode === 'months',
      years = mode === 'years';
    const rangeStart = days ? cursor : months ? format(year, 1) : format(base, 1);
    const rangeEnd = days ? cursor : months ? format(year, 12) : format(base + 11, 12);
    const caption = days ? year + '年 ' + m + '月' : months ? year + '年' : base + ' – ' + (base + 11);
    const arrow = (side, disabled) =>
      `<button type="button" data-shift="${side}" aria-label="${side < 0 ? '上一页' : '下一页'}" ${disabled ? 'disabled' : ''}>${svg(side < 0 ? 'left' : 'right')}</button>`;
    const heading = `<div class="cal-head">${arrow(-1, rangeStart <= minMonth)}<button type="button" data-level>${caption}${svg(years ? 'up' : 'down')}</button>${arrow(1, rangeEnd >= maxMonth)}</div>`;
    const cell = (key, label, disabled = false) =>
      `<button type="button" data-cell="${key}" aria-pressed="${chosen.startsWith(key)}" ${disabled ? 'disabled' : ''} ${today.startsWith(key) ? 'aria-current="date"' : ''}>${label}</button>`;
    let grid = '';
    if (days) {
      const start = fromKey(cursor + '-01');
      const count = new Date(year, m, 0).getDate();
      grid =
        '<div class="cal-days">' +
        '一二三四五六日'
          .split('')
          .map((day) => '<small>' + day + '</small>')
          .join('') +
        '<span></span>'.repeat((start.getDay() + 6) % 7);
      for (let d = 1; d <= count; d++) {
        const key = cursor + '-' + two(d);
        grid += cell(key, d, key < min || key > max);
      }
    } else {
      grid = '<div class="cal-months">';
      for (let i = 0; i < 12; i++) {
        const ym = format(year, i + 1);
        grid += years
          ? cell(String(base + i), base + i, !hasYear(base + i))
          : cell(ym, i + 1 + '月', !hasMonth(ym));
      }
    }
    el.innerHTML = heading + grid + '</div>';
    $('.picker-foot b').textContent =
      chosen.slice(0, 4) +
      '年' +
      Number(chosen.slice(5, 7)) +
      '月' +
      (monthOnly ? '' : Number(chosen.slice(-2)) + '日 · ' + dayName(chosen));
    confirm.disabled = !days && !(monthOnly && months);
    el.querySelector('[data-level]').onclick = () => {
      mode = days ? 'months' : months ? 'years' : 'months';
      draw();
    };
    for (const btn of el.querySelectorAll('[data-shift]'))
      btn.onclick = () => {
        const step = Number(btn.dataset.shift);
        if (days) cursor = dateKey(new Date(year, m - 1 + step, 1, 12)).slice(0, 7);
        else cursor = format(year + step * (months ? 1 : 12), m);
        draw();
      };
    for (const btn of el.querySelectorAll('[data-cell]'))
      btn.onclick = () => {
        const key = btn.dataset.cell;
        if (years) {
          cursor = format(Number(key), m);
          mode = 'months';
        } else if (months) {
          cursor = key;
          if (monthOnly) chosen = cursor + '-01';
          else mode = 'days';
        } else chosen = key;
        draw();
      };
  }
  for (const btn of form.querySelectorAll('[data-quick]'))
    btn.onclick = () => {
      chosen = btn.dataset.quick;
      cursor = chosen.slice(0, 7);
      mode = monthOnly ? 'months' : 'days';
      draw();
    };
  draw();
}
function timeSheet(value, save) {
  const columns = [24, 60].map((count, i) => {
    const unit = i ? '分' : '时';
    const nums = Array.from(
      { length: count },
      (_, n) =>
        `<button type="button" tabindex="-1" data-tick="${n}" aria-label="${n}${unit}">${two(n)}</button>`
    ).join('');
    return `<div class="wheel" role="spinbutton" aria-label="${unit}" tabindex="0" aria-valuemin="0" aria-valuemax="${count - 1}">${nums}</div>`;
  });
  openForm(
    '记账时间',
    `<div class="clock-wheels">${columns[0]}<b>:</b>${columns[1]}</div><div class="picker-foot"><b></b><button type="button" id="clock-now">现在</button></div>`,
    '确定',
    () => {
      save(readTime());
    },
    'time'
  );
  const wheels = [...form.querySelectorAll('.wheel')];
  function getIndex(el) {
    return Math.min(
      el.children.length - 1,
      Math.max(0, Math.round(el.scrollTop / el.firstElementChild.offsetHeight))
    );
  }
  const readTime = () => wheels.map((w) => two(getIndex(w))).join(':');
  function update() {
    for (const w of wheels) {
      const idx = getIndex(w);
      w.setAttribute('aria-valuenow', idx);
      w.querySelector('.current')?.classList.remove('current');
      w.children[idx].classList.add('current');
    }
    $('.picker-foot b').textContent = readTime();
  }
  function jump(el, index) {
    el.scrollTop = index * el.firstElementChild.offsetHeight;
    update();
  }
  function setValue(t) {
    t.split(':').forEach((part, i) => jump(wheels[i], Number(part)));
  }
  for (const w of wheels) {
    w.onscroll = () => {
      if (w.isConnected) update();
    };
    w.onclick = (e) => {
      const btn = e.target.closest('button');
      if (btn) jump(w, Number(btn.dataset.tick));
    };
    w.onkeydown = (e) => {
      const delta = { ArrowUp: -1, ArrowDown: 1, Home: -60, End: 60, PageUp: -5, PageDown: 5 }[e.key];
      if (delta) {
        e.preventDefault();
        jump(w, getIndex(w) + delta);
      }
    };
  }
  $('#clock-now').onclick = () => setValue(clockNow());
  setValue(value || clockNow());
}
function uploadControl(id, label, accept) {
  return `<label class="pretty-file">${svg('upload')}${label}<input type="file" ${id ? 'id="' + id + '"' : ''} accept="${accept}"></label>`;
}
dialog.addEventListener('click', (event) => {
  if (event.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  if (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  )
    dialog.close();
});
let sheetY;
dialog.addEventListener('pointerdown', (event) => {
  if (event.target.closest('.card-head') && !event.target.closest('button')) {
    sheetY = event.clientY;
    dialog.setPointerCapture(event.pointerId);
  }
});
dialog.addEventListener('pointerup', (event) => {
  if (sheetY != null && event.clientY - sheetY > 80) dialog.close();
  sheetY = null;
});
dialog.addEventListener('pointercancel', () => {
  sheetY = null;
});

function openForm(title, fields, submit, save, kind = 'form') {
  dialog.dataset.kind = kind;
  $('#toast').hidden = true;
  form.innerHTML = `<div class="card-head"><h2 id="dialog-title">${title}</h2><button type="button" class="btn small" data-action="close">${submit ? '取消' : '关闭'}</button></div>
    ${fields}<p class="error" id="form-error" role="alert"></p>
    <div class="actions">${submit ? `<button class="btn primary" type="submit">${submit}</button>` : ''}</div>`;
  onSave = save;
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  if (kind === 'form') form.querySelector('input:not([type=file])')?.focus();
}
form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!onSave || form.querySelector('[type=submit]')?.disabled) return;
  try {
    const kind = dialog.dataset.kind;
    const amountForm = !!form.querySelector('#amount-preview');
    const message = onSave(Object.fromEntries(new FormData(form)));
    dialog.close();
    if (entry.open) drawEntry(kind === 'glyph' && !draft.expanded ? 'top' : 'keep');
    else if (kind === 'theme' && page !== 'mine') applyLook();
    else if (amountForm) refreshSavings(mode === 'deposit');
    else render();
    if (pendingPrize) presentPrize();
    else if (message) announce(message);
  } catch (error) {
    $('#form-error').textContent = error.message;
  }
});
function openAmount() {
  const label = mode === 'deposit' ? '存入' : '取出';
  openForm(
    '按金额' + label,
    `<div class="transfer-info"><strong>${label} · ${escape(fundName(activeKey))}</strong><small>余额 ${yuan(fundBalance(activeKey))}</small></div><label>金额（元）<span class="quick-amount ${cashClass(mode)}">${moneyField()}${mode === 'withdrawal' ? '<button type="button" id="withdraw-all">全部取出</button>' : ''}</span></label><div class="preview" id="amount-preview"></div>
    <label>备注${textInput('note', memo, '可选')}</label>`,
    label,
    (data) => {
      const amount = parseMoney(data.amount);
      movement(mode, amount, data.note.trim());
      pileOffset = 0;
      memo = '';
      return label + ' ' + yuan(amount);
    }
  );
  const input = form.elements.amount;
  const preview = $('#amount-preview');
  const all = $('#withdraw-all');
  if (all) {
    all.disabled = fundBalance(activeKey) <= 0;
    all.onclick = () => {
      input.value = asInput(fundBalance(activeKey));
      input.blur();
      update();
    };
  }
  const update = () => {
    const available = fundBalance(activeKey);
    preview.textContent =
      mode === 'withdrawal'
        ? '可取出 ' + yuan(available) + '。按金额取出后，台面会重新整理面额。'
        : '输入金额后预览面额组成。';
    try {
      const value = parseMoney(input.value);
      const pieces = splitNotes(value);
      const parts = visibleKeys
        .map((key, i) => (pieces[i] ? (coinDenominations[key]?.label || yuan(key)) + ' × ' + pieces[i] : ''))
        .filter(Boolean);

      preview.textContent =
        mode === 'deposit'
          ? parts.join('　')
          : value > available
            ? '金额超过可用余额 ' + yuan(available)
            : value === available
              ? '将取出全部可用余额，其他账户余额不变。'
              : '取出后台面剩余 ' + yuan(available - value) + '，面额将重新整理。';
    } catch {
      /* Blank or incomplete input keeps the initial hint. */
    }
  };
  input.addEventListener('input', update);
  update();
}
