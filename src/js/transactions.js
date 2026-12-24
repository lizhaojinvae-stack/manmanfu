const transactionNames = {
  deposit: '存入',
  withdrawal: '取出',
  allocate: '分配目标',
  reclaim: '从目标取回',
  reverse: '撤销',
};
const isSavings = (entry) => entry.type === 'deposit' || entry.type === 'withdrawal';
const announce = (message) => {
  $('#toast').className = /^存入 ¥/.test(message)
    ? 'saved-red'
    : /^取出 ¥/.test(message)
      ? 'taken-green'
      : '';
  $('#toast').textContent = message;
  $('#toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('#toast').hidden = true), 3800);
};
function commit(update) {
  const candidate = JSON.parse(JSON.stringify(state));
  update(candidate);

  if (usableStorage) {
    try {
      localStorage.setItem(storeKey, JSON.stringify(candidate));
    } catch {
      throw Error('保存失败，请保留当前账本并检查浏览器存储空间');
    }
  }
  state = candidate;
}
function parseMoney(value) {
  const match = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(String(value).trim());
  if (!match) throw Error('请输入有效金额，最多两位小数');
  const amount = Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0'));
  if (amount <= 0) throw Error('金额须大于零');
  return amount;
}
const asInput = (cents) => (cents ? String(cents / 100) : '');
const moneyField = (name = 'amount', value = '', required = true) =>
  `<input name="${name}" data-money inputmode="decimal" maxlength="11" value="${escape(value)}" ${required ? 'required' : ''} placeholder="0.00">`;
const options = (values, selected) =>
  values.map((value) => `<option${value === selected ? ' selected' : ''}>${escape(value)}</option>`).join('');
const textInput = (name, value = '', placeholder = '', max = 60) =>
  `<input name="${name}" value="${escape(value)}" placeholder="${escape(placeholder)}" maxlength="${max}">`;
const action = (name, label, extra = '', attrs = '') =>
  `<button type="button" class="btn ${extra}" data-action="${name}" ${attrs}>${label}</button>`;
const rowAction = (name, label, target) =>
  `<button type="button" class="plain" data-action="${name}" data-id="${escape(target)}">${label}</button>`;
const labelDay = (key) => key.slice(5).replace('-', '/');
function move(data, type, amount, note, extras = {}) {
  data.moves.push({
    id: id(),
    type,
    amount,
    note,
    date: dateKey(),
    time: new Date().toISOString(),
    ...extras,
  });
}
