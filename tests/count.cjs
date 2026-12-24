const { run } = require('./browser.cjs');
run(async ({ p, wait, snap, errors, tap, ct, drag, data, sum, assert }) => {
  const choose = async (name) => {
    await p.locator('.ct-row').filter({ hasText: name }).tap();
    await wait(205);
  };
  const proof = () => p.evaluate(() => window.flicks.length),
    verify = async (amount, n) => {
      await wait(50);
      assert.equal(await sum(), '¥' + amount);
      assert.equal(await proof(), n);
    };
  await p.evaluate(() => {
    const data = [
      ['约会基金', [2, 1, 1, 1, 1, 1, 1, 1, 1]],
      ['零钱罐', [0, 0, 0, 0, 0, 0, 3, 3, 1]],
      ['空钱包', splitNotes(0)],
    ];
    state.pockets = data.map(([name, notes], i) => ({
      name,
      notes,
      id: 'p' + i,
      icon: '约会',
      color: 0,
      dye: 0,
      allocated: notesSum(notes),
    }));
    localStorage.setItem(storeKey, JSON.stringify(state));
    render();
    window.flicks = [];
    const fn = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer?.sampleRate === 22050)
        window.flicks.push([this.buffer.length, Math.max(...this.buffer.getChannelData(0))]);
      return fn.apply(this, args);
    };
  });
  const before = await data();
  await tap('[data-action=count]');
  await snap('select');
  assert.equal(await p.locator('.ct-row').filter({ hasText: '空钱包' }).count(), 0);
  await choose('约会基金');
  await snap('intro');
  await verify('0.00', 0);
  await drag(0.8, 0.51, 0.67, 0.49);
  await wait(195);
  await verify('0.00', 0);
  await drag(0.3, 0.53, 0.9, 0.45);
  await verify('0.00', 0);
  await drag(0.83, 0.67, 0.35, 0.69, false);
  await snap('roll');
  await verify('0.00', 0);
  await p.mouse.up();
  await wait(230);
  await verify('100.00', 1);
  await ct('tall');
  await verify('100.00', 1);
  await snap('vert');
  await drag(0.66, 0.24, 0.74, 0.52, false);
  await snap('turn');
  await p.mouse.up();
  await wait(230);
  await verify('200.00', 2);
  await ct('undo');
  await verify('100.00', 2);
  await ct('sound');
  await drag(0.5, 0.29, 0.55, 0.7);
  await verify('200.00', 2);
  await ct('sound');
  await ct('wide');
  await ct('hand');
  await drag(0.8, 0.51, 0.63, 0.51);
  await verify('200.00', 2);
  await drag(0.22, 0.51, 0.71, 0.53);
  await verify('250.00', 3);
  await ct('choose');
  await wait(210);
  await choose('约会基金');
  await verify('250.00', 3);
  await p.setViewportSize({ width: 740, height: 360 });
  await snap('side');
  await verify('250.00', 3);
  await drag(0.23, 0.53, 0.69, 0.52);
  await verify('270.00', 4);
  await ct('hand');
  await ct('tall');
  await drag(0.55, 0.18, 0.6, 0.61);
  await verify('280.00', 5);
  await p.setViewportSize({ width: 320, height: 568 });
  await snap('compact');
  await drag(0.68, 0.14, 0.65, 0.71);
  await verify('285.00', 6);
  await p.setViewportSize({ width: 393, height: 840 });
  await wait(250);
  await ct('wide');
  await drag(0.84, 0.5, 0.31, 0.57);
  await snap('finish', 850);
  await verify('286.61', 7);
  const sounds = await p.evaluate(() => window.flicks);
  assert.equal(new Set(sounds.map((a) => a[0])).size, 4);
  assert.ok(sounds.every((a) => a[1] > 0.04));
  console.log('Verified 7 gestures, amounts to the fen and 4 recorded audio clips');
  assert.equal(await data(), before);
  await ct('again');
  await verify('0.00', 7);
  await ct('choose');
  await wait(215);
  await choose('零钱罐');
  await snap('only', 590);
  await verify('1.81', 7);
  assert.equal(await p.locator('[data-ct=again]').isVisible(), false);
  await tap('.ct-last [data-ct=exit]');
  await wait(100);
  assert.equal(await data(), before);
  await p.setViewportSize({ width: 375, height: 744 });
  await snap('compact-home');
  await p.evaluate(() => {
    state = blank();
    activeKey = 'free';
    render();
  });
  await tap('[data-action=count]');
  await snap('zero');
  assert.equal(await p.locator('.ct-row').count(), 0);
  await tap('.ct-blank button');
  assert.deepEqual(errors, []);
  console.log('PASS');
});
