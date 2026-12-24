Object.assign(icons, {
  audio: '<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 7 0 0 1 16 0"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  tag: '<path d="M3 4h9l9 9-8 8-10-10z"/><circle cx="8" cy="9" r="1"/>',
  pen: '<path d="M3 21l1-5L17 3l4 4L8 20zM14 6l4 4"/>',
  image:
    '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M4 18l5-4 3 2 4-5 5 6"/>',
  receipt: '<path d="M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6m-6 4h6m-6 4h3"/>',
  backspace: '<path d="M9 5h13v14H9l-7-7zM12 9l6 6m0-6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  files: '<path d="M7 20V4m-4 4 4-4 4 4m6-4v16m-4-4 4 4 4-4"/>',
});
const categoryNames = {
  expense: [
    '吃喝',
    '买菜',
    '交通',
    '购物',
    '日用',
    '住房',
    '娱乐',
    '人情',
    '宝宝',
    '快递网购',
    '加油充电',
    '其他',
    '外卖',
  ],
  income: ['工资', '奖金', '红包', '兼职', '退款', '报销', '利息', '礼金', '其他'],
  jar: ['存入', '取出'],
};
const iconData = ASSET_ICONS;
const vectorGroups = {
  交通出行: [
    '交通',
    '停车',
    '加油',
    '充电',
    '打车',
    '地铁',
    '公交',
    '单车',
    '火车',
    '飞机',
    '过路费',
    '维修',
    '汽车',
    '洗车',
    '船票',
  ],
  餐饮美食: [
    '吃喝',
    '买菜',
    '早餐',
    '午饭',
    '晚饭',
    '咖啡',
    '奶茶',
    '饮料',
    '水果',
    '甜点',
    '零食',
    '外卖',
    '夜宵',
    '酒水',
    '冰淇淋',
  ],
  日常购物: [
    '购物',
    '日用',
    '超市',
    '服饰',
    '快递',
    '网购',
    '数码',
    '耳机',
    '手表',
    '眼镜',
    '珠宝',
    '美妆',
    '理发',
    '鲜花',
    '礼品',
  ],
  居家生活: [
    '住房',
    '房租',
    '物业',
    '水费',
    '电费',
    '燃气',
    '宽带',
    '话费',
    '家具',
    '家电',
    '装修',
    '清洁',
    '宠物',
    '宝宝',
    '家人',
  ],
  休闲文教: [
    '娱乐',
    '旅行',
    '酒店',
    '景点',
    '拍照',
    '音乐',
    '游戏',
    '电影',
    '演出',
    '书籍',
    '文具',
    '教育',
    '培训',
    '订阅',
    '露营',
  ],
  健康运动: [
    '医疗',
    '药品',
    '门诊',
    '护理',
    '保险',
    '体检',
    '健身',
    '运动',
    '理疗',
    '游泳',
    '足球',
    '瑜伽',
    '登山',
    '跑步',
    '睡眠',
  ],
  人情往来: [
    '人情',
    '红包',
    '约会',
    '生日',
    '聚会',
    '结婚',
    '请客',
    '公益',
    '社交',
    '礼金',
    '庆祝',
    '育儿',
    '孝敬',
    '借出',
    '还款',
  ],
  收入财务: [
    '工资',
    '奖金',
    '兼职',
    '退款',
    '报销',
    '利息',
    '理财',
    '存钱',
    '现金',
    '银行',
    '信用卡',
    '转账',
    '税费',
    '零钱',
    '其他',
  ],
};
const quickExpenses = ['奶茶', '午饭', '早餐', '咖啡', '晚饭'];
const iconNames = Object.values(vectorGroups).flat();
const synonyms = {
  餐饮: '吃喝',
  居住: '住房',
  加油充电: '加油',
  快递网购: '快递',
  油费: '加油',
  汽油: '加油',
  车位: '停车',
  泊车: '停车',
  的士: '打车',
  滴滴: '打车',
  出租车: '打车',
  高速: '过路费',
  过路: '过路费',
  骑车: '单车',
  自行车: '单车',
  高铁: '火车',
  机票: '飞机',
  饭店: '吃喝',
  外出就餐: '吃喝',
  零花: '零钱',
  旅游: '旅行',
  药房: '药品',
  看病: '医疗',
  工资卡: '工资',
  手机费: '话费',
  买衣: '服饰',
  书本: '书籍',
  话费充值: '话费',
};
const validGlyph = (name) => typeof name === 'string' && iconNames.includes(name);
function suggested(name = '') {
  if (validGlyph(name)) return name;
  if (Object.hasOwn(synonyms, name)) return synonyms[name];
  return (
    [...Object.keys(synonyms), ...iconNames]
      .map((key) => [key, name.indexOf(key)])
      .filter(([, i]) => i >= 0)
      .sort((a, b) => a[1] - b[1] || b[0].length - a[0].length)
      .map(([key]) => synonyms[key] || key)[0] || '其他'
  );
}
const glyphKey = (type, cat, sub = '') => JSON.stringify([type, cat, sub]);
function rowGlyph(type, cat, sub = '') {
  const settings = state.categoryIcons || {};
  const assigned = settings[glyphKey(type, cat, sub)];
  if (validGlyph(assigned)) return assigned;
  if (sub) {
    const match = suggested(sub);
    if (match !== '其他') return match;
    return rowGlyph(type, cat);
  }
  return suggested(cat);
}
const thumbnails = new Map();
function miniURL(name) {
  if (!Object.hasOwn(iconData, name)) name = '其他';
  if (!thumbnails.has(name)) {
    const [type, data] = iconData[name].split(',');
    const bytes = Uint8Array.from(atob(data), (b) => b.charCodeAt(0));
    thumbnails.set(name, URL.createObjectURL(new Blob([bytes], { type: type.slice(5, -7) })));
  }
  return thumbnails.get(name);
}
function pictogram(key) {
  const image = miniURL(key);
  const soft = iconData[key]?.startsWith('data:image/webp');
  return `<svg class="pictogram${soft ? ' soft' : ''}" data-symbol="${escape(key)}" viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="33" cy="59" rx="22" ry="3.1" fill="#543c23" opacity=".14"/><image href="${image}" width="64" height="61" preserveAspectRatio="xMidYMid meet"/></svg>`;
}
function smallObject(key) {
  const symbol = {
    wallet: '🐷',
    book: '📒',
    user: '👤',
    target: '🎯',
    magic: '🪄',
    plane: '飞机',
    car: '汽车',
    phone: '网购',
    home: '住房',
    laptop: '数码',
    camera: '拍照',
    bag: '超市',
    headphones: '耳机',
    shield: '保险',
    gift: '人情',
  }[key];
  return symbol ? pictogram(symbol) : svg(key);
}
function tile(name, type = 'expense', symbol) {
  if (type === 'jar')
    return `<span class="tile jar-symbol" aria-hidden="true">${pictogram(name === '存入' ? '🐷' : '现金')}</span>`;
  const key = validGlyph(symbol) ? symbol : rowGlyph(type, name);
  return `<span class="tile custom-tile" aria-hidden="true">${pictogram(key)}</span>`;
}

function validateCategories(data, check) {
  const map = data.categoryIcons;
  if (map != null)
    check(typeof map === 'object' && !Array.isArray(map) && Object.values(map).every(validGlyph));
  check(data.records.every((row) => row.savedGlyph == null || validGlyph(row.savedGlyph)));
}
function chooseGlyph({ sub = false, editing = '' } = {}) {
  const d = draft,
    type = d.type,
    parent = sub ? d.category : '';
  const oldKey = glyphKey(type, parent || editing, sub ? editing : '');
  let picked = editing ? state.categoryIcons?.[oldKey] || suggested(editing) : '';
  let group = Object.keys(vectorGroups)[0];
  if (picked) group = Object.keys(vectorGroups).find((k) => vectorGroups[k].includes(picked)) || group;
  const tabs = Object.keys(vectorGroups)
    .map((g) => `<button type="button" data-group="${g}">${g}</button>`)
    .join('');
  const title = editing ? '修改图标' : sub ? '添加子类' : '添加类别';
  openForm(
    title,
    `<div class="category-name"><span id="active-icon"></span>
    ${editing ? `<strong>${escape(editing)}</strong>` : `<input aria-label="名称" name="name" maxlength="8" autocomplete="off" placeholder="${sub ? '子类' : '类别'}名称，如停车费" required>`}
    </div>
    <div class="icon-label"><strong>选择图标</strong><button type="button" id="auto-icon"></button></div>
    <div class="icon-groups">${tabs}</div>
    <div class="icon-tray"></div>`,
    editing ? '保存图标' : '添加',
    (data) => {
      const name = editing || data.name.trim();
      if (!name) throw Error('请填写名称');
      const existing = sub
        ? [...(state.subs?.[subKey()] || []), ...(parent === '吃喝' ? quickExpenses : [])]
        : categoriesFor(type);
      if (!editing && existing.includes(name)) throw Error('名称已存在');
      const key = glyphKey(type, parent || name, sub ? name : '');
      commit((next) => {
        if (!editing) {
          const set = sub ? (next.subs ??= {}) : (next.custom ??= {});
          (set[sub ? subKey() : type] ??= []).unshift(name);
        }
        (next.categoryIcons ??= {})[key] = picked || suggested(name);
      });
      if (!editing) {
        if (sub) d.sub = name;
        else {
          d.category = name;
          d.sub = '';
          d.expanded = false;
        }
      }
      if (page === 'ledger') render();
    },
    'glyph'
  );
  const input = form.elements.name;
  const selected = () => picked || suggested(editing || input?.value.trim());
  function paint() {
    const key = selected();
    $('#active-icon').innerHTML = tile('', type, key);
    $('#auto-icon').textContent = picked ? '恢复自动匹配' : '自动匹配 · ' + key;
    for (const el of form.querySelectorAll('[data-glyph-name]'))
      el.setAttribute('aria-pressed', el.dataset.glyphName === key);
  }
  function showGroup() {
    for (const tab of form.querySelectorAll('[data-group]'))
      tab.setAttribute('aria-pressed', tab.dataset.group === group);
    $('.icon-tray').innerHTML = vectorGroups[group]
      .map(
        (key) =>
          `<button type="button" data-glyph-name="${key}">${pictogram(key)}<span>${key}</span></button>`
      )
      .join('');
    for (const btn of form.querySelectorAll('[data-glyph-name]'))
      btn.onclick = () => {
        picked = btn.dataset.glyphName;
        paint();
      };
    paint();
  }
  function sync() {
    const key = selected();
    if (key !== '其他' || picked) {
      group = Object.keys(vectorGroups).find((g) => vectorGroups[g].includes(key)) || group;
      showGroup();
    } else paint();
  }
  $('#auto-icon').onclick = () => {
    picked = '';
    sync();
  };
  for (const btn of form.querySelectorAll('[data-group]'))
    btn.onclick = () => {
      group = btn.dataset.group;
      showGroup();
    };
  if (input)
    input.oninput = () => {
      if (!picked) sync();
    };
  showGroup();
  if (editing) sync();
}
function manageCategories(sub = false) {
  const d = draft,
    type = d.type,
    parent = sub ? d.category : '';
  const custom = sub
    ? state.subs?.[subKey()] || []
    : (state.custom?.[type] || []).filter((name) => !categoryNames[type].includes(name));
  const names = sub ? custom : categoriesFor(type);
  const title = sub ? '管理子类' : type === 'expense' ? '管理支出类别' : '管理入账类别';
  const rows = names
    .map(
      (n, i) => `<div class="manage-row">
    ${tile(n, type, rowGlyph(type, parent || n, sub ? n : ''))}<strong>${escape(n)}</strong>
    ${!sub ? `<button type="button" data-pin="${i}" ${i === 0 ? 'disabled' : ''}>${i === 0 ? '首位' : '置顶'}</button>` : ''}
    ${custom.includes(n) ? `<button type="button" data-change-icon="${i}">图标</button><button type="button" class="danger" data-remove="${i}">删除</button>` : ''}
    </div>`
    )
    .join('');
  openForm(
    title,
    `<button type="button" class="btn primary" id="add-more">${svg('plus')}添加${sub ? '子类' : '类别'}</button><div class="managed">${rows}</div>`,
    null,
    null,
    'manager'
  );
  $('#add-more').onclick = () => chooseGlyph({ sub });
  for (const btn of form.querySelectorAll('[data-pin]'))
    btn.onclick = () => {
      const first = names[+btn.dataset.pin];
      try {
        commit((next) => {
          (next.order ??= {})[type] = [first, ...names.filter((n) => n !== first)];
        });
        d.expanded = false;
        dialog.close();
        drawEntry('top');
      } catch (e) {
        $('#form-error').textContent = e.message;
      }
    };
  for (const btn of form.querySelectorAll('[data-change-icon]'))
    btn.onclick = () => chooseGlyph({ sub, editing: names[+btn.dataset.changeIcon] });
  for (const btn of form.querySelectorAll('[data-remove]'))
    btn.onclick = () => {
      const name = names[+btn.dataset.remove];
      if (!custom.includes(name)) return;
      const cat = parent || name;
      const matches = (row) => row.type === type && row.category === cat && (!sub || row.sub === name);
      const count = state.records.filter(matches).length;
      openForm(
        '删除' + (sub ? '子类' : '类别'),
        `<div class="remove-note"><strong>删除「${escape(name)}」？</strong>
      <p>${!sub && state.subs?.[type + '|' + cat]?.length ? '下属子类也会一并移除。' : ''}${count ? '已记录的 ' + count + ' 笔收支会保留原来的名称、图标和金额。' : '删除后将从可选列表中移除。'}</p></div>`,
        '确认删除',
        () => {
          commit((next) => {
            for (const row of next.records.filter(matches)) row.savedGlyph ??= rowGlyph(type, cat, row.sub);
            const drop = (s) => {
              if (next.categoryIcons) delete next.categoryIcons[glyphKey(type, cat, s)];
            };
            const path = type + '|' + cat;
            if (sub) {
              next.subs[path] = next.subs[path].filter((n) => n !== name);
              drop(name);
            } else {
              next.custom[type] = next.custom[type].filter((n) => n !== name);
              if (next.order?.[type]) next.order[type] = next.order[type].filter((n) => n !== name);
              for (const item of next.subs?.[path] || []) drop(item);
              if (next.subs) delete next.subs[path];
              drop('');
            }
          });
          if (!d.id && d.category === cat && (!sub || d.sub === name)) {
            d.sub = '';
            if (!sub) d.category = '';
          }
          if (page === 'ledger') render();
        },
        'remove'
      );
    };
}
