const { run } = require('./browser.cjs');
run(async ({ p, wait, snap, errors, tap, ct, drag, data, sum, assert }) => {
  const observe = async () =>
    p.evaluate(() => {
      window.hits = [];
      const play = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.buffer)
          hits.push([
            this.buffer.sampleRate,
            this.buffer.length + '-' + this.buffer.getChannelData(0).slice(1650, 1664).join(','),
          ]);
        return play.apply(this, args);
      };
    });
  await observe();
  const launch = async () => {
    await tap('[data-action=count]');
    await wait(220);
    await tap('[data-fund-index="0"]');
    await wait(330);
  };
  const measure = () => p.evaluate(() => window.hits.slice());
  const press = async (n) => tap('[data-tone="' + n + '"]');
  await launch();
  await drag(0.83, 0.63, 0.3, 0.64);
  await wait(235);
  await ct('tones');
  await wait(245);
  await press(2);
  await snap('tones', 1280);
  assert.equal((await measure()).length, 4);
  await tap('#countPicker [data-close]');
  await wait(110);
  assert.equal(await p.locator('[data-ct=tones]').innerText(), '选音效');
  await ct('tones');
  await wait(240);
  await press(6);
  await wait(130);
  await tap('[data-use-tone]');
  await wait(1200);
  assert.equal((await measure()).length, 5);
  assert.equal(await sum(), '¥100.00');
  assert.equal(await p.locator('[data-ct=tones]').innerText(), '音效 06');
  await snap('choice');
  await p.reload();
  await wait(340);
  await observe();
  await launch();
  assert.equal(await p.locator('[data-ct=tones]').innerText(), '音效 06');
  for (let i = 0; i < 16; i++) await drag(i % 2 ? 0.22 : 0.8, 0.6, i % 2 ? 0.78 : 0.21, 0.58);
  const h = await measure();
  assert.equal(h.length, 16);
  assert.ok(h.every((item) => item[0] === 32000));
  assert.equal(new Set(h.slice(0, 15).map((x) => x[1])).size, 15);
  assert.notEqual(h[14][1], h[15][1]);
  await p.setViewportSize({ width: 640, height: 320 });
  await wait(240);
  await ct('tones');
  await snap('landtones');
  await press(4);
  await tap('[data-use-tone]');
  await snap('landchoice');
  await ct('sound');
  const total = (await measure()).length;
  await drag(0.81, 0.65, 0.33, 0.7);
  assert.equal((await measure()).length, total);
  await ct('sound');
  assert.deepEqual(errors, []);
  console.log('PASS');
});
