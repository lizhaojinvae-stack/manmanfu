Object.assign(icons, {
  magic: '<path d="M10 3l2.5 6L19 12l-6.5 2.5L10 21l-2.5-6.5L1 12l6.5-3zM19 2v6m-3-3h6"/>',
  plane: '<path d="m3 10 7-1 6-6q3-3 5 0 1 1-1 4l-6 6-1 7-2 2-2-7-4 2-3-3 2-1-2-2z"/>',
  car: '<path d="M3 11l2-6h14l2 6v7H3zM3 11h18M5 18v2m14-2v2M6 14h2m8 0h2"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 18h4m-3-13h2"/>',
  home: '<path d="m2 11 10-9 10 9M5 9v12h14V9m-9 12v-7h4v7"/>',
  laptop: '<rect x="4" y="4" width="16" height="12" rx="2"/><path d="M4 16l-2 3h20l-2-3"/>',
  camera:
    '<path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/>',
  bag: '<path d="M4 8h16l1 13H3zM8 10V7a4 4 0 0 1 8 0v3"/>',
  headphones:
    '<path d="M3 14v-2a9 9 0 0 1 18 0v3"/><rect x="3" y="12" width="5" height="9" rx="2"/><rect x="16" y="12" width="5" height="9" rx="2"/>',
  shield: '<path d="m12 2 8 4v6c0 5-4 7-8 10-4-3-8-5-8-10V6zM8 12l3 3 5-6"/>',
  gift: '<path d="M4 12v9h16v-9M2 8h20v4H2zM12 8v13M12 8C1 8 5-3 10 4l2 4c11 0 7-11 2-4z"/>',
});
const goalIcons = {
  自动: 'magic',
  旅行: 'plane',
  汽车: 'car',
  手机: 'phone',
  房子: 'home',
  电脑: 'laptop',
  相机: 'camera',
  购物: 'bag',
  耳机: 'headphones',
  备用金: 'shield',
  礼物: 'gift',
  靶心: 'target',
};
function goalSymbol(goal) {
  if (goal.icon && goal.icon !== '自动') return goalIcons[goal.icon] || 'laptop';
  const matches = [
    ['phone', /手机|iphone|华为|小米/i],
    ['camera', /相机|镜头|摄影/],
    ['laptop', /mac|电脑|设备|笔记本|平板/i],
    ['car', /车/],
    ['home', /房|家|装修/],
    ['plane', /旅|机票|出游|度假/],
    ['shield', /备用|应急|存款/],
    ['gift', /礼物|生日/],
    ['headphones', /耳机|音响/],
    ['bag', /包|购物|衣服/],
  ];
  return matches.find(([, regex]) => regex.test(goal.name))?.[0] || 'target';
}
function goalFace(goal) {
  const value = goal.allocated;
  const percent = goal.target ? Math.floor((value / goal.target) * 100) : 0;
  const finished = goal.completed || (goal.target && value >= goal.target);
  const desc = goal.completed
    ? '已完成'
    : finished
      ? '已达成'
      : goal.target
        ? '还差 ' + yuan(goal.target - value)
        : '已分配';
  const image = validMedia(goal.cover) ? goal.cover : '';
  const icon = goalSymbol(goal);
  const idx = [
    'plane',
    'shield',
    'bag',
    'car',
    'camera',
    'gift',
    'home',
    'headphones',
    'phone',
    'laptop',
    'target',
  ].indexOf(icon);
  const focus = Number.isInteger(goal.focus) ? goal.focus : 50;
  return `<div class="goal-face art-${idx % 4} ${image ? 'with-cover' : ''}">
      ${image ? `<img src="${image}" alt="" style="object-position:${focus}% ${focus}%">` : ''}
      <div class="face-head"><span>${smallObject(icon)}</span><h3>${escape(goal.name || '我的新目标')}</h3>${goal.target ? `<b>${percent}%</b>` : ''}</div>
      <div class="face-total"><strong>${yuan(value)}</strong><span>${goal.target ? ' / ' + yuan(goal.target) : ''}</span></div>
      <div class="face-line">${goal.target ? `<div class="bar" role="progressbar" aria-label="${escape(goal.name)}进度" aria-valuenow="${Math.min(100, percent)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${Math.min(100, percent)}%"></span></div>` : ''}<span>${desc}</span></div>
    </div>`;
}
const pocketDyes = [
  ['蜜柚', '#ffb69c', '#ff7959', '#b4403b', '#522021'],
  ['薄荷', '#95dfd6', '#47afaa', '#166c72', '#0c3b43'],
  ['香芋', '#d4b9ff', '#a582e8', '#6944b2', '#352155'],
  ['蜂蜜', '#ffde88', '#ffb342', '#ad6220', '#57300e'],
  ['莓果', '#f5adca', '#ea689c', '#b13268', '#571634'],
  ['晴空', '#afdbff', '#69a9f4', '#4264c6', '#163568'],
];
const pocketMotifs = [
  '约会',
  '聚会',
  '旅行',
  '吃喝',
  '电影',
  '咖啡',
  '购物',
  '礼品',
  '宝宝',
  '宠物',
  '游戏',
  '露营',
];
const fundGlyph = (kind, g) =>
  kind === 'pocket' ? pictogram(g.icon) : kind === 'goal' ? smallObject(goalSymbol(g)) : pictogram('现金');
function colorStyle(i) {
  const [name, a, b, c, ink] = pocketDyes[i] || pocketDyes[0];
  return `--pack-a:${a};--pack-b:${b};--pack-c:${c};--pack-ink:${ink}`;
}
function purseArt() {
  return `<div class="purse-art" aria-hidden="true"><i class="bill-stub"></i><i class="token">¥</i><div class="purse-base"></div><div class="purse-fold"></div><i class="purse-snap"></i></div>`;
}
function cardCoverFields() {
  return (
    mediaField('cover-file', '上传卡片背景', '移除封面') +
    '<div class="focus-field" hidden><label for="cover-focus">取景位置</label><input type="range" id="cover-focus" min="0" max="100"></div>'
  );
}
function bindCardCover(item, preview, paint) {
  const slider = form.querySelector('#cover-focus');
  const position = slider.closest('.focus-field');
  slider.value = item.focus ?? 50;
  position.hidden = !item.cover;
  wirePhoto(
    'cover-file',
    () => item.cover,
    (src) => {
      item.cover = src;
      slider.value = item.focus = 50;
      position.hidden = !src;
      paint();
    }
  );
  slider.oninput = () => {
    item.focus = Number(slider.value);
    const img = preview.querySelector('img');
    if (img) img.style.objectPosition = item.focus + '% ' + item.focus + '%';
  };
}
function pocketFace(p) {
  const uses = state.records.filter((r) => r.paidFrom === keyOf('pocket', p.id));
  const cover = validMedia(p.cover) ? p.cover : '';
  const focus = Number.isInteger(p.focus) ? p.focus : 50;
  const background = cover
    ? `<img src="${cover}" alt="" draggable="false" style="object-position:${focus}% ${focus}%">`
    : purseArt();
  return `<div class="money-pouch${cover ? ' with-cover' : ''}" style="${colorStyle(p.color)}">
    ${background}<div class="pouch-title">${pictogram(p.icon)}<strong>${escape(p.name || '我的小荷包')}</strong></div>
    <div class="pouch-caption">荷包余额</div><b class="pouch-balance">${yuan(p.allocated)}</b>
    <div class="pouch-sub">累计支出 ${yuan(sum(uses))}　·　${uses.length} 笔</div></div>`;
}
function openPocket(p, scope = 'home') {
  const draftP = {
    id: id(),
    name: '',
    color: savedFunds(state).length % pocketDyes.length,
    icon: '约会',
    allocated: 0,
    cover: '',
    focus: 50,
    ...p,
  };
  const colorBtns = pocketDyes
    .map(
      ([name], i) =>
        `<button type="button" data-dye-pocket="${i}" aria-label="${name}" style="${colorStyle(i)}">${svg('check')}</button>`
    )
    .join('');
  const glyphs = pocketMotifs
    .map((n) => `<button type="button" data-motif="${n}">${pictogram(n)}${n}</button>`)
    .join('');
  openForm(
    p ? '编辑小荷包' : '新建小荷包',
    `<div id="pouch-preview"></div>
    ${cardCoverFields()}
    <label>荷包名称<input name="name" maxlength="24" value="${escape(draftP.name)}" placeholder="例如 周末约会、朋友聚餐" required></label>
    <div class="dye-options">${colorBtns}</div><div class="motifs">${glyphs}</div>
    <small>小荷包不设目标金额，可以随时存钱或记支出。</small>${p ? removeButton('pocket', p) : ''}`,
    p ? '保存修改' : '创建小荷包',
    (fields) => {
      draftP.name = fields.name.trim();
      if (!draftP.name) throw Error('请填写荷包名称');
      commit((next) => {
        next.pockets ||= [];
        const dest = next.pockets.find((item) => item.id === draftP.id);
        if (dest)
          Object.assign(dest, {
            name: draftP.name,
            color: draftP.color,
            icon: draftP.icon,
            cover: draftP.cover,
            focus: draftP.focus,
          });
        else next.pockets.push(draftP);
      });
      const key = keyOf('pocket', draftP.id);
      if (!p) {
        if (scope === 'entry') draft.jarKey = key;
        else {
          activeKey = key;
          manageKind = 'pocket';
          mode = 'deposit';
          pileOffset = 0;
        }
      }
      return p ? '小荷包已更新' : '已创建「' + draftP.name + '」';
    },
    'pocket'
  );
  const name = form.elements.name,
    preview = $('#pouch-preview');
  function paint() {
    draftP.name = name.value.trim();
    preview.innerHTML = pocketFace(draftP);
    form.querySelector('.dye-options').hidden = !!draftP.cover;
    form
      .querySelectorAll('[data-motif]')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.motif === draftP.icon)));
    form
      .querySelectorAll('[data-dye-pocket]')
      .forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.dyePocket === draftP.color)));
  }
  bindCardCover(draftP, preview, paint);
  name.oninput = () => {
    preview.querySelector('.pouch-title strong').textContent = name.value.trim() || '我的小荷包';
  };
  form.querySelectorAll('[data-dye-pocket]').forEach(
    (b) =>
      (b.onclick = () => {
        draftP.color = +b.dataset.dyePocket;
        paint();
      })
  );
  form.querySelectorAll('[data-motif]').forEach(
    (b) =>
      (b.onclick = () => {
        draftP.icon = b.dataset.motif;
        paint();
      })
  );
  paint();
}
function removeButton(kind, g) {
  return `<button type="button" class="remove-fund" data-action="delete-fund" data-id="${escape(keyOf(kind, g.id))}">删除${kindName(kind)}</button>`;
}
function fundBar(key, type, scope = 'home') {
  const kind = groupOf(key),
    obj = account(key);
  const tabs = ['goal', 'pocket', 'free']
    .map(
      (k) =>
        `<button type="button" data-action="fund-group" data-scope="${scope}" data-value="${k}" aria-pressed="${kind === k}">${k === 'free' ? '自由余额' : kindName(k)}</button>`
    )
    .join('');
  const progress = kind === 'goal' && obj?.target ? Math.min(100, (obj.allocated / obj.target) * 100) : null;
  const amount = fundBalance(key);
  return `<div class="fund-bar" data-destination="${escape(key)}"><div class="fund-cap">
    <div class="fund-toggle" aria-label="${type === 'deposit' ? '存入去向' : '取出来源'}">${tabs}</div>
    ${scope === 'home' ? action('memo', memo ? '已填备注' : '备注', 'small') : ''}</div>
    <button type="button" class="fund-choose" data-scope="${scope}" data-action="pick-fund">
    ${fundGlyph(kind, obj)}<div><strong>${escape(fundName(key))}</strong>${svg('down')}</div>
    <span class="fund-value"><b>${yuan(amount)}</b>${progress != null ? `<small> / ${yuan(obj.target)}</small>` : ''}</span>
    ${progress != null ? `<span class="fund-progress"><i style="width:${progress}%"></i></span>` : ''}
    </button></div>`;
}
function showDestinations(scope, kind) {
  const isEntry = scope === 'entry';
  const type = isEntry ? (draft.category === '取出' ? 'withdrawal' : 'deposit') : mode;
  const key = isEntry ? draft.jarKey : activeKey;
  let selectedType = kind || groupOf(key);
  function picker() {
    const groups = ['goal', 'pocket', 'free'];
    const rows = selectedType === 'free' ? [null] : choicesFor(selectedType, type);
    const tabs = groups
      .map(
        (k) =>
          `<button type="button" data-picker="${k}" aria-pressed="${k === selectedType}">${kindName(k)}</button>`
      )
      .join('');
    const options = rows
      .map((item) => {
        const value = item ? keyOf(selectedType, item.id) : 'free';
        const detail = item?.target
          ? '还差 ' + yuan(Math.max(0, item.target - item.allocated))
          : selectedType === 'pocket'
            ? '可随时支用'
            : '不分配给目标或小荷包';
        return `<button type="button" data-pick-key="${escape(value)}" aria-pressed="${value === key}">
        ${fundGlyph(selectedType, item)}<div><strong>${escape(fundName(value))}</strong><small>${detail}</small></div><b>${yuan(fundBalance(value))}</b>${svg('check')}</button>`;
      })
      .join('');
    const empty = selectedType === 'pocket' ? '还没有小荷包，建一个试试。' : '暂时没有可选的目标。';
    openForm(
      type === 'deposit' ? '存到哪里' : '从哪里取出',
      `<div class="fund-toggle pick-tabs">${tabs}</div>
    <div class="fund-options">${options || `<p class="empty">${empty}</p>`}</div>
    ${selectedType !== 'free' ? `<button class="btn create-fund" type="button">${svg('plus')} 新建${kindName(selectedType)}</button>` : ''}`,
      null,
      null,
      'dest'
    );
    form.querySelectorAll('[data-picker]').forEach(
      (b) =>
        (b.onclick = () => {
          selectedType = b.dataset.picker;
          picker();
        })
    );
    form.querySelectorAll('[data-pick-key]').forEach(
      (b) =>
        (b.onclick = () => {
          dialog.close();
          chooseDestination(b.dataset.pickKey, scope);
        })
    );
    const add = form.querySelector('.create-fund');
    if (add) add.onclick = () => (selectedType === 'goal' ? editGoal(null, scope) : openPocket(null, scope));
  }
  picker();
}
function switchGroup(scope, kind) {
  const type = scope === 'entry' ? (draft.category === '取出' ? 'withdrawal' : 'deposit') : mode;
  const current = scope === 'entry' ? draft.jarKey : activeKey;
  if (groupOf(current) === kind && kind !== 'free') return showDestinations(scope, kind);
  const key = kind === 'free' ? 'free' : firstKey(kind, type);
  if (!key) return showDestinations(scope, kind);
  chooseDestination(key, scope);
}
function pocketLedger(p) {
  const key = keyOf('pocket', p.id);
  const rows = [
    ...state.moves.filter((m) => m.fundKey === key && !m.reversed && m.type !== 'reverse'),
    ...state.records.filter((r) => r.paidFrom === key),
  ].sort((a, b) => b.date.localeCompare(a.date) || recordTime(b).localeCompare(recordTime(a)));
  openForm(
    '荷包明细',
    `${pocketFace(p)}<div class="pouch-actions">
    ${rowAction('pocket-in', '从自由余额转入', p.id)}${rowAction('pocket-out', '取回到自由余额', p.id)}</div>
    <div class="lines">${
      rows
        .map((r) => {
          const incoming = ['deposit', 'allocate'].includes(r.type);
          const label =
            r.type === 'expense'
              ? rowTitle(r)
              : { allocate: '余额转入', reclaim: '转回余额', deposit: '存入', withdrawal: '取出' }[r.type];
          return `<div class="p-line"><span>${escape(label)}<small>${r.date} ${escape(recordTime(r))} ${escape(r.note || '')}</small></span><b class="${incoming ? 'saved-red' : 'taken-green'}">${incoming ? '+' : '−'}${yuan(r.amount)}</b></div>`;
        })
        .join('') || '<p class="empty">还没有收支记录</p>'
    }</div>`,
    null,
    null,
    'pocket'
  );
}
function wrapper(kind, g, content) {
  const key = keyOf(kind, g.id);
  return `<article class="goal swipe-wrap" data-fund-id="${escape(key)}">
    <button type="button" class="swipe-delete" data-action="delete-fund" data-id="${escape(key)}" tabindex="-1" aria-label="删除${escape(g.name)}">
    <svg viewBox="0 0 24 24" class="ico" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 6h18m-12 0V3h6v3M5 6l1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14M10 10v7m4-7v7"/></svg>删除</button>
    <div class="swipe-face">${content}</div></article>`;
}
function goalRows() {
  if (!state.goals.length) return '<p class="empty">建一个目标，攒够后就能庆祝啦。</p>';
  return state.goals
    .map((g) => {
      const done = reached(g);
      return wrapper(
        'goal',
        g,
        `${goalFace(g)}
      <div class="goal-actions">${rowAction('goal-edit', svg('pen') + '编辑', g.id)}
      ${g.allocated ? rowAction('reclaim', '取回', g.id) : ''}
      ${done && !g.completed ? rowAction('complete', '完成', g.id) : ''}
      ${done ? '' : rowAction('allocate', '分配', g.id) + rowAction('save-here', '去攒钱', keyOf('goal', g.id))}</div>`
      );
    })
    .join('');
}
function pocketRows() {
  if (!savedFunds(state).length)
    return `<div class="no-pockets" style="${colorStyle(0)}">${purseArt()}<h3>给日常小计划留一笔钱</h3><p>约会、聚餐、旅行都可以单独攒。<br>不设上限，存多少就有多少。</p>${action('pocket-add', '新建小荷包', 'primary')}</div>`;
  return savedFunds(state)
    .map((p) =>
      wrapper(
        'pocket',
        p,
        `<button class="pouch-link" type="button" data-action="pocket-ledger" data-id="${escape(p.id)}">${pocketFace(p)}<span class="pouch-history">明细 ${svg('right')}</span></button>
    <div class="goal-actions">${rowAction('pocket-edit', svg('pen') + '编辑', p.id)}${rowAction('pocket-in', '转入', p.id)}${rowAction('pocket-spend', '记支出', p.id)}${rowAction('save-here', '去攒钱', keyOf('pocket', p.id))}</div>`
      )
    )
    .join('');
}
function manageFunds() {
  const pouch = manageKind === 'pocket';
  return `<section class="card funds-panel"><div class="manage-head">
    <div class="fund-toggle">${['goal', 'pocket'].map((kind) => `<button type="button" data-action="manage-kind" data-value="${kind}" aria-pressed="${manageKind === kind}">${kindName(kind)}</button>`).join('')}</div>
    ${action(pouch ? 'pocket-add' : 'goal-add', svg('plus') + ' 新建', 'small')}</div>
    ${groupList(manageKind).length ? '<div class="swipe-tip">左滑卡片可删除</div>' : ''}
    ${pouch ? pocketRows() : goalRows()}</section>`;
}
function fundStats() {
  return `<div class="hero-stats fund-stats"><div><small>自由余额</small><strong>${yuan(freeSum())}</strong></div><div><small>目标</small><strong>${yuan(kindAmount('goal'))}</strong></div><div><small>小荷包</small><strong>${yuan(kindAmount('pocket'))}</strong></div></div>`;
}
function fundPage() {
  return (
    header('目标与小荷包', '', action('moves', svg('receipt') + ' 流水', 'small')) +
    `<div class="stack">
    <section class="card hero funds-overview"><div class="hero-label">全部储蓄</div><div class="balance">${yuan(total())}</div>${fundStats()}</section>
    ${manageFunds()}</div>`
  );
}
function registerSwipe() {
  let touch = null;
  let lastDragged = null;
  function setOpen(card, open) {
    card.classList.toggle('opened', open);
    const f = card.querySelector('.swipe-face');
    f.style.removeProperty('transform');
    f.classList.remove('finger');
    card.querySelector('.swipe-delete').tabIndex = open ? 0 : -1;
  }
  function shut(except) {
    for (const open of main.querySelectorAll('.swipe-wrap.opened')) if (open !== except) setOpen(open, false);
  }
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      const card = e.target.closest('.swipe-wrap');
      lastDragged = null;
      shut(card);
      if (!card || !e.target.closest('.swipe-face')) return;
      const face = card.querySelector('.swipe-face'),
        open = card.classList.contains('opened');
      touch = { card, face, open, x: e.clientX, y: e.clientY, track: false, dx: 0, id: e.pointerId };
    },
    true
  );
  document.addEventListener('pointermove', (e) => {
    if (!touch || touch.id !== e.pointerId) return;
    const dx = e.clientX - touch.x,
      dy = e.clientY - touch.y;
    if (!touch.track) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return;
      if (Math.abs(dx) <= Math.abs(dy) * 1.18) {
        touch = null;
        return;
      }
      touch.track = true;
      touch.face.classList.add('finger');
      touch.face.setPointerCapture(e.pointerId);
    }
    touch.dx = dx;
    touch.face.style.transform = `translateX(${Math.max(-84, Math.min(0, dx - (touch.open ? 84 : 0)))}px)`;
  });
  function end(e) {
    if (!touch || touch.id !== e.pointerId) return;
    const { open, dx, track, card } = touch;
    touch = null;
    if (track) {
      setOpen(card, e.type === 'pointercancel' ? open : open ? dx < 25 : dx < -30);
      lastDragged = card;
    }
  }
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', end);
  document.addEventListener(
    'click',
    (e) => {
      const card = e.target.closest('.swipe-wrap');
      if (!card) return;
      if (e.detail && card === lastDragged) {
        lastDragged = null;
        e.stopImmediatePropagation();
        e.preventDefault();
        return;
      }
      if (card.classList.contains('opened') && !e.target.closest('.swipe-delete')) {
        setOpen(card, false);
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    },
    true
  );
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') shut();
  });
}
registerSwipe();

function editGoal(selected, scope = 'home') {
  const g = {
    id: id(),
    name: '',
    allocated: 0,
    target: 0,
    icon: '自动',
    cover: '',
    focus: 50,
    completed: false,
    ...selected,
  };
  if (!Object.hasOwn(goalIcons, g.icon)) g.icon = '电脑';
  const buttons = Object.entries(goalIcons)
    .map(
      ([label, key]) =>
        `<button type="button" data-glyph="${label}" aria-pressed="${label === g.icon}">${smallObject(key)}${label}</button>`
    )
    .join('');
  openForm(
    selected ? '编辑目标' : '新建目标',
    `<div id="goal-preview"></div>
    ${cardCoverFields()}
    <label>目标名称<input name="name" value="${escape(g.name)}" maxlength="32" placeholder="例如 夏日旅行" required></label>
    <label>目标金额（元）${moneyField('amount', asInput(g.target), !selected || !!selected.target)}</label>
    <div class="glyph-label">图标</div><div class="glyphs">${buttons}</div>${selected ? removeButton('goal', selected) : ''}`,
    '保存目标',
    (data) => {
      const name = data.name.trim();
      if (!name) throw Error('请输入目标名称');
      const target = data.amount.trim() ? parseMoney(data.amount) : 0;
      commit((next) => {
        const goal = next.goals.find((item) => item.id === g.id);
        const props = { name, target, icon: g.icon, cover: g.cover, focus: g.focus };
        if (goal)
          Object.assign(goal, props, { completed: goal.completed && target > 0 && goal.allocated >= target });
        else next.goals.push({ ...g, ...props });
      });
      if (
        selected &&
        target &&
        selected.allocated >= target &&
        (!selected.target || selected.allocated < selected.target)
      )
        pendingPrize = g.id;
      if (!selected) {
        if (scope === 'entry') draft.jarKey = keyOf('goal', g.id);
        else {
          activeKey = keyOf('goal', g.id);
          mode = 'deposit';
          manageKind = 'goal';
          pileOffset = 0;
        }
      }
      return '目标已保存';
    },
    'goal'
  );
  const preview = $('#goal-preview');
  function update() {
    g.name = form.elements.name.value.trim();
    try {
      g.target = parseMoney(form.elements.amount.value);
    } catch {
      g.target = 0;
    }
    preview.innerHTML = goalFace({ ...g, completed: g.completed && g.target > 0 && g.allocated >= g.target });
  }
  for (const btn of form.querySelectorAll('[data-glyph]'))
    btn.onclick = () => {
      g.icon = btn.dataset.glyph;
      for (const el of form.querySelectorAll('[data-glyph]')) el.setAttribute('aria-pressed', el === btn);
      update();
    };
  form.elements.name.oninput = form.elements.amount.oninput = update;
  form.elements.amount.placeholder = '可选，填写后显示进度';
  bindCardCover(g, preview, update);
  update();
}
