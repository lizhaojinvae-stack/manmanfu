const { run } = require('./browser.cjs');
run(async ({ p: page, snap, assert, errors, wait }) => {
  const act = (k) => '[data-action="' + k + '"]',
    en = (k) => '[data-entry="' + k + '"]',
    val = (k, v) => '[data-' + k + '][data-value="' + v + '"]';
  const nav = async (v) => page.locator('#nav [data-value="' + v + '"]').tap(),
    tap = async (s) => page.locator(s).first().tap();
  const screen = snap;
  const key = async (k) => tap(val('entry', k));
  const type = async (str) => {
    for (const k of str) await key(k);
  };
  const body = () => page.locator('body').innerText();
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('saving-journal.v1')));
  const submit = () => tap('#dialog [type=submit]');

  await page.evaluate(() => {
    commit((d) => {
      d.records = [];
      d.moves = [];
      for (let i = 0; i < 44; i++)
        d.records.push({
          id: 'test-' + i,
          date: periodInfo(i < 41 ? 0 : -1).start,
          time: new Date().toISOString(),
          type: i % 2 ? 'expense' : 'income',
          category: i % 2 ? '吃喝' : '兼职',
          note: '消费凭据 ' + i,
          amount: 100 * (i + 1),
          method: '微信',
          clock: '11:' + String(i).padStart(2, '0'),
        });
    });
  });
  const read = () =>
    page.evaluate(() => ({
      ids: receiptWindow.rows.map((r) => r.id),
      stats: receiptWindow.stats,
      text: receiptWindow.text,
      scope: receiptWindow.scope,
      pages: receiptWindow.pages,
    }));
  const ctl = (k) => '[data-list-key="' + k + '"]',
    press = (k) => tap(ctl(k)),
    close = () => tap('#dialog [data-action=close]');
  const check = (i) => tap('[data-check-row="test-' + i + '"]');
  await nav('ledger');
  await screen('ledger-new');
  await tap('.bill-open');
  await screen('single-dialog');
  await tap(act('single-print'));
  let ticket = await read();
  assert.deepEqual(ticket.ids, ['test-40']);
  assert.equal(ticket.scope, '单笔');
  assert.equal(ticket.stats.income, 4100);
  assert.equal(ticket.stats.expense, 0);
  await close();
  await tap(act('batch-print'));
  assert(await page.isDisabled('#print-selected'));
  await check(40);
  await press('forward');
  await check(29);
  await press('prev');
  await check(41);
  await press('next');
  assert.equal(await page.getAttribute('[data-check-row="test-40"]', 'aria-checked'), 'true');
  await screen('multi-pick');
  await press('picked');
  await screen('multi-picked');
  await tap('#print-selected');
  ticket = await read();
  assert.deepEqual(ticket.ids, ['test-40', 'test-29', 'test-41']);
  assert.equal(ticket.stats.income, 4100);
  assert.equal(ticket.stats.expense, 7200);
  assert(ticket.text.includes('慢慢富 · 所选账单小票'));
  assert(!ticket.text.includes('消费凭据 22'));
  await wait(2200);
  await screen('multi-receipt');
  await close();
  await tap(act('batch-print'));
  await press('page');
  await press('forward');
  await press('page');
  await press('back');
  await press('page');
  assert.match(await page.innerText('.print-total'), /已选 10 笔/);
  await press('clear');
  assert(await page.isDisabled('#print-selected'));
  await close();
  await tap(act('batch-print'));
  await press('range');
  assert.match(await page.innerText('.print-total'), /已选 41 笔/);
  await press('all');
  await press('range');
  assert.match(await page.innerText('.print-total'), /已选 44 笔/);
  await tap('#print-selected');
  assert.equal((await read()).ids.length, 44);
  await close();
  await tap('[data-ledger=receipt]');
  ticket = await read();
  assert.equal(ticket.ids.length, 41);
  assert.equal(ticket.scope, '当日');
  await close();
  await tap(act('receipt'));
  ticket = await read();
  assert.equal(ticket.ids.length, 41);
  assert.equal(ticket.scope, '本期');
  assert.equal(ticket.pages, 2);
  await tap('#after-slip');
  await close();
  assert.deepEqual(errors, []);
  console.log('PASS single, multi, 2 periods, select/clear page, daily & monthly long receipt');
});
