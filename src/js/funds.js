// notes holds only unassigned cash. Each named balance owns its own denominations.
const blankNotes = () => splitNotes(0);
const savedFunds = (data) => data.pockets || [];
const groupList = (kind, data = state) =>
  kind === 'goal' ? data.goals : kind === 'pocket' ? savedFunds(data) : [];
const kindName = (kind) => (kind === 'goal' ? '目标' : kind === 'pocket' ? '小荷包' : '自由余额');
const keyOf = (kind, id) => (kind === 'free' ? 'free' : kind + ':' + id);
const groupOf = (key) => key.split(':')[0];
function account(key, data = state) {
  if (key === 'free') return null;
  const kind = groupOf(key);
  return groupList(kind, data).find((g) => keyOf(kind, g.id) === key);
}
const reached = (g) => g.completed || !!(g.target && g.allocated >= g.target);
const choicesFor = (kind, actionType) =>
  groupList(kind).filter((g) => kind !== 'goal' || actionType === 'withdrawal' || !reached(g));
function firstKey(kind, actionType = 'deposit') {
  const first = choicesFor(kind, actionType)[0];
  return first ? keyOf(kind, first.id) : '';
}
const defaultKey = (actionType = 'deposit') =>
  actionType === 'deposit' ? firstKey('goal') || 'free' : 'free';
const kindAmount = (kind) => groupList(kind).reduce((n, item) => n + item.allocated, 0);
const freeSum = (data = state) => notesSum(data.notes);
const total = (data = state) =>
  freeSum(data) + [...data.goals, ...savedFunds(data)].reduce((n, g) => n + g.allocated, 0);
let activeKey = defaultKey(),
  manageKind = 'goal';
function fundNotes(key, data = state) {
  if (key === 'free') return data.notes;
  const obj = account(key, data);
  if (!obj) throw Error('这个账户已删除，请重新选择');
  return obj.notes || splitNotes(obj.allocated);
}
function writeFund(key, data, notes) {
  const amount = notesSum(notes);
  if (!Number.isSafeInteger(amount) || notes.some((n) => !Number.isSafeInteger(n) || n < 0))
    throw Error('请检查金额');
  if (key === 'free') {
    data.notes = notes;
    return;
  }
  const obj = account(key, data);
  if (!obj) throw Error('账户已删除，请重新选择');
  obj.allocated = amount;
  obj.notes = notes;
  if (groupOf(key) === 'goal' && amount < obj.target) obj.completed = false;
}
function fundBalance(key, data = state) {
  return key === 'free' ? freeSum(data) : account(key, data)?.allocated || 0;
}
function fundName(key, data = state) {
  return key === 'free' ? '自由余额' : account(key, data)?.name || '已删除';
}
function changeBalance(key, delta, data) {
  if (!delta) return;
  const old = fundBalance(key, data);
  if (old + delta < 0) throw Error('「' + fundName(key, data) + '」余额不足，可用 ' + yuan(old));
  const add = splitNotes(Math.abs(delta));
  const notes = fundNotes(key, data).map((n, i) => n + (delta > 0 ? add[i] : -add[i]));
  writeFund(key, data, notes.some((n) => n < 0) ? splitNotes(old + delta) : notes);
}
function syncDestination() {
  const g = account(activeKey);
  if (activeKey !== 'free' && (!g || (mode === 'deposit' && groupOf(activeKey) === 'goal' && reached(g)))) {
    activeKey = groupOf(activeKey) === 'pocket' ? firstKey('pocket') || defaultKey(mode) : defaultKey(mode);
    pileOffset = 0;
  }
}
function chooseDestination(key, scope) {
  if (scope === 'entry') {
    draft.jarKey = key;
    drawEntry('keep');
    return;
  }
  activeKey = key;
  if (key !== 'free') manageKind = groupOf(key);
  pileOffset = 0;
  if (page !== 'savings') page = 'savings';
  render();
}
function fundMeta(key, data = state) {
  return key === 'free' ? {} : { fundKey: key, fundName: fundName(key, data) };
}
function fundContext(row) {
  return row.fundName ? kindName(groupOf(row.fundKey)) + ' · ' + row.fundName : '';
}
function movement(type, amount, note, denomination, quantity = 1, extras = {}, key = activeKey) {
  const obj = account(key);
  const into = type === 'deposit';
  if (into && groupOf(key) === 'goal' && obj && reached(obj)) throw Error('此目标已达成，请切换其他目标');
  commit((data) => {
    const before = fundNotes(key, data);
    const available = notesSum(before);
    if (!into && amount > available) throw Error('「' + fundName(key) + '」可取出 ' + yuan(available));
    if (denomination === undefined) changeBalance(key, into ? amount : -amount, data);
    else {
      const notes = before.slice();
      notes[denomination] += into ? quantity : -quantity;
      if (notes[denomination] < 0) throw Error('该面额数量不足，可用「输入金额」取出');
      writeFund(key, data, notes);
    }
    move(data, type, amount, note, {
      ...extras,
      ...fundMeta(key, data),
      noteIndex: denomination,
      before: before.slice(),
    });
  });
  if (
    into &&
    groupOf(key) === 'goal' &&
    obj?.target &&
    obj.allocated < obj.target &&
    obj.allocated + amount >= obj.target
  )
    pendingPrize = obj.id;
}
function availableUndo() {
  for (let i = state.moves.length - 1; i >= 0; i--) {
    const m = state.moves[i];
    if (m.reversed || m.type === 'reverse') continue;
    if (!isSavings(m) || !m.before) return;
    const key = m.fundKey || 'free';
    if (key !== 'free' && !account(key)) return;
    if (fundBalance(key) !== notesSum(m.before) + (m.type === 'deposit' ? m.amount : -m.amount)) return;
    return m;
  }
}
function undo() {
  const last = availableUndo();
  if (!last) throw Error('暂无可撤销的存取记录');
  const key = last.fundKey || 'free';
  commit((data) => {
    data.moves.find((e) => e.id === last.id).reversed = true;
    writeFund(key, data, last.before.slice());
    move(data, 'reverse', last.amount, '已撤销' + transactionNames[last.type], fundMeta(key, data));
  });
  if (page === 'savings') {
    activeKey = key;
    syncDestination();
  }
  return '已撤销' + transactionNames[last.type] + ' ' + yuan(last.amount);
}
function transfer(key, type) {
  const reclaim = type === 'reclaim',
    kind = groupOf(key),
    g = account(key);
  const limit = reclaim ? g.allocated : freeSum();
  const remaining = kind === 'goal' ? Math.max(0, g.target - g.allocated) : 0;
  const quick = reclaim ? limit : remaining ? Math.min(remaining, limit) : limit;
  const title = reclaim ? '取回到自由余额' : kind === 'goal' ? '分配给目标' : '从自由余额转入';
  openForm(
    title,
    `<div class="transfer-info"><strong>${escape(g.name)}</strong><small>${reclaim ? '可取回' : '自由余额'} ${yuan(limit)}</small></div>
    <label>金额（元）${moneyField()}</label>
    ${quick ? action('fill-goal', reclaim ? '全部取回' : remaining && remaining <= limit ? '补足目标' : '全部转入', 'small', `data-value="${quick}"`) : ''}`,
    reclaim ? '确认取回' : kind === 'goal' ? '确认分配' : '确认转入',
    (data) => {
      const amount = parseMoney(data.amount);
      if (amount > limit) throw Error('可用金额只有 ' + yuan(limit));
      commit((next) => {
        const delta = reclaim ? -amount : amount;
        changeBalance('free', -delta, next);
        changeBalance(key, delta, next);
        move(next, type, amount, '', fundMeta(key, next));
      });
      if (!reclaim && remaining && amount >= remaining) pendingPrize = g.id;
      return (reclaim ? '已取回 ' : '已转入 ') + yuan(amount);
    }
  );
}
function deleteFund(key) {
  const g = account(key),
    kind = groupOf(key);
  if (!g) return;
  const hint = g.allocated ? '余额 ' + yuan(g.allocated) + ' 将退回自由余额，全部储蓄不变。' : '';
  confirmAction(
    '删除' + kindName(kind) + '？',
    '删除「' + g.name + '」后无法恢复。' + hint + '已记流水会保留。',
    '确认删除',
    () => {
      commit((next) => {
        const list = groupList(kind, next);
        const i = list.findIndex((item) => item.id === g.id);
        if (i < 0) throw Error('这张卡片已删除');
        if (g.allocated) {
          const amounts = fundNotes(key, next);
          writeFund(
            'free',
            next,
            next.notes.map((n, j) => n + amounts[j])
          );
          move(next, 'reclaim', g.allocated, '删除后退回', fundMeta(key, next));
        }
        list.splice(i, 1);
      });
      syncDestination();
      return '已删除' + kindName(kind) + (g.allocated ? '，已退回 ' + yuan(g.allocated) : '');
    }
  );
  form.querySelector('[type=submit]').classList.add('remove-confirm');
}
function validateFunds(data, check, counts, amountOK) {
  if (data.pockets === undefined) data.pockets = [];
  check(Array.isArray(data.pockets));
  for (const list of [data.goals, data.pockets]) {
    const ids = new Set();
    for (const g of list) {
      check(g && typeof g.id === 'string' && /^[\w-]+$/.test(g.id) && !ids.has(g.id));
      ids.add(g.id);
      check(typeof g.name === 'string' && !!g.name.trim() && amountOK(g.allocated));
      check(g.notes === undefined || (counts(g.notes) && notesSum(g.notes) === g.allocated));
    }
  }
  check(
    data.pockets.every(
      (p) =>
        pocketMotifs.includes(p.icon) &&
        Number.isInteger(p.color) &&
        p.color >= 0 &&
        p.color < pocketDyes.length
    )
  );
  check(amountOK(total(data)));
  for (const m of data.moves) {
    check(
      m.fundKey === undefined ||
        (typeof m.fundKey === 'string' &&
          /^(goal|pocket):[\w-]+$/.test(m.fundKey) &&
          typeof m.fundName === 'string')
    );
  }
  for (const r of data.records)
    check(
      !r.paidFrom ||
        (r.type === 'expense' && typeof r.paidFrom === 'string' && /^pocket:[\w-]+$/.test(r.paidFrom))
    );
}

const undoTarget = availableUndo;
