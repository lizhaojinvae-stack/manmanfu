'use strict';
const $ = (selector) => document.querySelector(selector);
const main = $('#main');
const dialog = $('#dialog');
const form = $('#form');
const keys = [10000, 5000, 2000, 1000, 500, 100, 50, 10, 1];
const visibleKeys = keys;
const coinDenominations = {
  1: { label: '1分', metal: 'silver' },
  50: { label: '5角', metal: 'silver' },
  10: { label: '1角', metal: 'silver' },
};
/* CURRENCY_START */
const faceImages = ASSET_FACES;
const faceThumbnails = ASSET_THUMBS;
// A single decoded URL per face keeps long daily lists and cash stacks lightweight.
for (const sources of [faceImages, faceThumbnails]) {
  for (const [key, url] of Object.entries(sources)) {
    const bytes = Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0));
    sources[key] = URL.createObjectURL(new Blob([bytes], { type: url.slice(5, url.indexOf(';')) }));
  }
}
/* CURRENCY_END */
const storeKey = 'saving-journal.v1';

const methods = ['微信', '支付宝', '银行卡', '现金', '只记账'];
const symbols = { 靶心: '◎', 旅行: '✦', 购物: '◇', 设备: '▣', 备用金: '◈' };
const icons = {
  wallet: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M15 10h6v5h-6a2.5 2.5 0 0 1 0-5Z"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>',
  book: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 4v16m3-11h5m-5 4h5"/>',
  plus: '<path d="M12 5v14m-7-7h14"/>',
  left: '<path d="m14 7-5 5 5 5"/>',
  right: '<path d="m10 7 5 5-5 5"/>',
};
const svg = (name) =>
  `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;

const escape = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]
  );
const yuan = (cents) =>
  '¥' +
  (cents / 100).toLocaleString('zh-CN', {
    minimumFractionDigits: cents % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  });
const dateKey = (date = new Date()) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
const fromKey = (key) => new Date(key + 'T12:00:00');
const addDay = (date, delta) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta, 12);
const validDate = (key) =>
  /^\d{4}-\d{2}-\d{2}$/.test(key) && !Number.isNaN(+fromKey(key)) && dateKey(fromKey(key)) === key;
const id = () =>
  globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
const sum = (items) => items.reduce((total, item) => total + item.amount, 0);
const notesSum = (notes) => keys.reduce((total, key, index) => total + key * notes[index], 0);

const splitNotes = (amount) =>
  keys.map((key) => {
    const quantity = Math.floor(amount / key);
    amount -= quantity * key;
    return quantity;
  });
const sampleDate = (days) => dateKey(addDay(new Date(), -days));
const blank = () => ({
  version: 1,
  demo: false,
  notes: splitNotes(0),
  goals: [],
  pockets: [],
  moves: [],
  records: [],
  startDay: 1,
  budgets: {},
  custom: {},
  subs: {},
  order: {},
  categoryIcons: {},
});
function demo() {
  const time = new Date().toISOString();
  return {
    ...blank(),
    demo: true,
    notes: [40, 6, 5, 4, 3, 5, 1, 0, 0],
    goals: [
      { id: 'travel', name: '夏日旅行', icon: '旅行', target: 600000, allocated: 180000, completed: false },
      { id: 'reserve', name: '备用金', icon: '备用金', target: 1200000, allocated: 50000, completed: false },
    ],
    moves: [
      { id: 'first', type: 'deposit', amount: 600000, date: sampleDate(5), time, note: '第一笔储蓄' },
      { id: 'trip', type: 'allocate', amount: 180000, date: sampleDate(4), time, note: '夏日旅行' },
      { id: 'reserve-move', type: 'allocate', amount: 50000, date: sampleDate(4), time, note: '备用金' },
      {
        id: 'cash',
        type: 'deposit',
        amount: 76050,
        date: sampleDate(1),
        time,
        note: '周末存下的一笔',
        before: splitNotes(370000),
      },
    ],
    records: [
      {
        id: 'r1',
        clock: '09:10',
        type: 'income',
        amount: 650000,
        date: sampleDate(2),
        category: '工资',
        method: '银行卡',
        note: '本月工资',
      },
      {
        id: 'r2',
        clock: '12:17',
        type: 'expense',
        amount: 4280,
        date: sampleDate(2),
        category: '餐饮',
        method: '微信',
        note: '工作日午餐',
      },
      {
        id: 'r3',
        clock: '13:59',
        type: 'expense',
        amount: 18800,
        date: sampleDate(1),
        category: '购物',
        method: '支付宝',
        note: '日常用品',
      },
      {
        id: 'r4',
        clock: new Date(
          Math.max(
            +new Date().setHours(0, 0, 0, 0),
            Math.min(Date.now() - 3600000, +new Date().setHours(8, 46, 0, 0))
          )
        )
          .toTimeString()
          .slice(0, 5),
        type: 'expense',
        amount: 5650,
        date: sampleDate(0),
        category: '交通',
        method: '微信',
        note: '交通出行',
      },
    ],
  };
}
let usableStorage = true;
let state;
try {
  const saved = localStorage.getItem(storeKey);
  state = saved ? JSON.parse(saved) : demo();
  if (
    state?.version !== 1 ||
    !Array.isArray(state.notes) ||
    state.notes.length !== keys.length ||
    !Array.isArray(state.goals) ||
    !Array.isArray(state.moves) ||
    !Array.isArray(state.records)
  )
    throw Error('无法读取账本');

  if (!saved) localStorage.setItem(storeKey, JSON.stringify(state));
} catch {
  usableStorage = false;
  state = blank();
}
let page = 'savings';
let mode = 'deposit';
let multiplier = 1;
let piled = true;
let pileOffset = 0;
let memo = '';
let soundContext;
let soundEnabled = true;
try {
  soundEnabled = localStorage.getItem(storeKey + '.sound') !== 'off';
} catch {
  /* Session preference. */
}
let offset = 0;
let pickedDay = '';
let receiptWindow;
let toastTimer;
state.pockets ||= [];
