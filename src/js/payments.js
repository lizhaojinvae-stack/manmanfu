function selectPayment(d) {
  const list = d.type === 'expense' ? savedFunds(state) : [];
  const extra = list.map((p, i) => '小荷包 ' + (i + 1) + ' · ' + p.name + '　' + yuan(p.allocated));
  const labels = d.type === 'jar' ? ['台面', ...methods] : [...methods, ...extra];
  const index = list.findIndex((p) => keyOf('pocket', p.id) === d.paidFrom);
  return choiceSheet(
    '选择账户',
    labels,
    extra[index] || d.method,
    (method) => {
      const p = list[extra.indexOf(method)];
      d.paidFrom = p ? keyOf('pocket', p.id) : undefined;
      d.method = p ? '小荷包 · ' + p.name : method;
    },
    {
      glyph: (v) => (extra.includes(v) ? pictogram(list[extra.indexOf(v)].icon) : svg('wallet')),
      help: list.length ? '使用小荷包记支出，会同步扣减对应余额。' : '',
    }
  );
}
function reconcilePayment(data, old, row) {
  // A retired pocket has already paid out to free cash. Its historic expenses
  // can still be removed or adjusted without resurrecting it.
  const key = old?.paidFrom;
  const source = key && (account(key, data) ? key : 'free');
  if (source) changeBalance(source, old.amount, data);
  if (row?.paidFrom) {
    if (source === 'free' && key === row.paidFrom) changeBalance('free', -row.amount, data);
    else changeBalance(row.paidFrom, -row.amount, data);
  }
}
function deleteRecordPrompt(id) {
  const old = state.records.find((r) => r.id === id);
  if (!old) return;
  const hint = old.paidFrom
    ? '这笔 ' +
      yuan(old.amount) +
      ' 将退回「' +
      (account(old.paidFrom) ? fundName(old.paidFrom) : '自由余额') +
      '」。'
    : '删除后会重新计算所属账期的收支统计。';
  confirmAction('删除这笔记录？', hint, '确认删除', () => {
    commit((data) => {
      const index = data.records.findIndex((r) => r.id === id);
      if (index < 0) throw Error('这笔记录已删除');
      reconcilePayment(data, data.records[index], null);
      data.records.splice(index, 1);
    });
    return '已删除记录';
  });
}
