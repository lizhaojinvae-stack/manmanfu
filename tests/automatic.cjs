const { run } = require('./browser.cjs');
run(async ({ p, assert, tap, data, wait, snap }) => {
  const nav = (name) => tap('#nav [data-value="' + name + '"]');
  const act = (name) => tap('[data-action="' + name + '"]');
  const key = (key) => tap('[data-entry=key][data-value="' + key + '"]');
  const records = async () => JSON.parse(await data()).records.filter((r) => r.autoSource);
  await nav('mine');
  assert.equal(
    await p.locator('[data-action=automatic]').count(),
    0,
    'web does not request Android permissions'
  );
  const before = JSON.parse(await data());
  await p.addInitScript(() => {
    const config = { enabled: false, granted: false, connected: false, sources: 3, pending: [] };
    window.mock = config;
    window.PaymentInbox = {
      snapshot: () => JSON.stringify(config),
      settings: () => {
        config.granted = true;
        config.connected = true;
        window.syncPayments();
      },
      configure: (enabled, sources) => {
        Object.assign(config, { enabled, sources });
        return true;
      },
      checkNotification: () => {
        config.check = 'passed';
        window.syncPayments();
      },
      inspectActive: () => {
        config.scan = 'skipped';
        config.wx = { at: Date.now(), reason: 'amount' };
        window.syncPayments();
      },
      acknowledge: (id) => {
        if (config.noAck) return false;
        const i = config.pending.findIndex((x) => x.id === id);
        if (i < 0) return false;
        config.pending.splice(0, i + 1);
        return true;
      },
    };
  });
  await p.reload();
  await nav('mine');
  await act('automatic');
  assert.match(await p.locator('.auto-banner').innerText(), /通知使用权/);
  await tap('.auto-access');
  await tap('[data-option-auto=main]');
  await act('auto-check');
  assert.match(await p.locator('.auto-diagnostics').innerText(), /自检通过/);
  await act('auto-inspect');
  assert.match(await p.locator('[data-option-auto="1"]').innerText(), /未找到明确金额/);
  assert.equal((await records()).length, 0);
  await tap('[data-option-auto="2"]');
  await tap('[data-option-auto="1"]');
  assert.deepEqual(await p.evaluate(() => [mock.enabled, mock.sources]), [true, 1]);
  await tap('[data-option-auto="2"]');
  const pay = {
    id: '99a20c8b-b947-42a8-8c23-c2fcea22a653',
    amount: 2850,
    merchant: '巷口咖啡',
    source: 1,
    at: Date.now(),
  };
  await p.evaluate((item) => {
    mock.noAck = true;
    mock.pending.push(item);
    syncPayments();
  }, pay);
  assert.equal((await records()).length, 1);
  await p.evaluate(() => {
    mock.noAck = false;
    syncPayments();
  });
  assert.equal(await p.evaluate(() => mock.pending.length), 0);
  assert.equal((await records()).length, 1);
  assert.equal((await records())[0].category, '吃喝');
  await p.evaluate((item) => {
    mock.pending.push({ ...item, id: crypto.randomUUID(), source: 2, amount: 301, merchant: '城市地铁' });
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
      throw Error('quota');
    };
    syncPayments();
    Storage.prototype.setItem = original;
  }, pay);
  assert.equal(await p.evaluate(() => mock.pending.length), 1);
  assert.equal((await records()).length, 1);
  await act('auto-retry');
  const rows = await records();
  assert.deepEqual(
    rows.map((r) => [r.category, r.method, r.amount]),
    [
      ['吃喝', '微信', 2850],
      ['交通', '支付宝', 301],
    ]
  );
  assert.deepEqual(JSON.parse(await data()).notes, before.notes);
  assert.deepEqual(JSON.parse(await data()).goals, before.goals);
  await p.evaluate(() => validateBackup(JSON.parse(localStorage.getItem(storeKey))));
  await snap('automatic');
  await tap('[data-automatic-id]');
  await act('record-edit');
  for (const k of ['清空', '5', '完成']) await key(k);
  assert.equal((await records())[1].amount, 500);
  assert.equal(await p.locator('.auto-mark').count(), 2);
  await p.reload();
  await nav('ledger');
  await tap('.bill:has(.auto-mark) .bill-open');
  await act('record-delete');
  await tap('#dialog [type=submit]');
  await wait(60);
  assert.equal((await records()).length, 1);
  assert.deepEqual(JSON.parse(await data()).notes, before.notes);
  console.log('PASS opt-in, sources, retry, replay, categories, storage, editing, deletion and backups');
});
