const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url'),
  path = require('node:path'),
  assert = require('node:assert/strict');
async function run(test) {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
    args: [process.env.CPU ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
    headless: true,
  });
  const errors = [];
  try {
    const p = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 393, height: 840 },
      deviceScaleFactor: 2,
    });
    p.setDefaultTimeout(7000);
    p.on('pageerror', (err) => {
      console.error(err.message.slice(0, 280));
      errors.push(err.message);
    });
    p.on('console', (msg) => {
      if (msg.type() === 'error') console.log(msg.text().slice(0, 160));
    });
    const wait = (ms) => p.waitForTimeout(ms),
      snap = async (name, time = 230) => {
        await wait(time);
        await p.screenshot({
          path: 'test-results/' + (process.env.CPU ? 'cpu-' : '') + name + '.png',
          scale: 'css',
        });
      };
    const tap = async (sel) => p.locator(sel).first().tap(),
      ct = (k) => tap('[data-ct="' + k + '"]');
    const stage = '#countView canvas',
      drag = async (x, y, u, v, up = true) => {
        let b = await p.locator(stage).boundingBox();
        await p.mouse.move(b.x + x * b.width, b.y + y * b.height);
        await p.mouse.down();
        await p.mouse.move(b.x + u * b.width, b.y + v * b.height, { steps: 6 });
        if (up) await p.mouse.up();
      };
    const data = () => p.evaluate(() => localStorage.getItem('saving-journal.v1'));
    const sum = () => p.locator('.ct-amount').innerText();

    await p.goto(pathToFileURL(path.resolve('dist/index.html')).href);
    await wait(270);
    await test({ p, wait, snap, errors, tap, ct, drag, stage, data, sum, assert });
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
module.exports = {
  run: (test) =>
    run(test).catch((error) => {
      console.error(error);
      process.exitCode = 1;
    }),
};
