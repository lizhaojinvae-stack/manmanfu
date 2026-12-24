import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import assert from 'node:assert/strict';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const read = (file) => fs.readFileSync('src/' + file, 'utf8');
const manifest = (file) => JSON.parse(read(file + '.json'));
const binary = (path) => fs.readFileSync('src/assets/' + path);
const order = manifest('order');
const images = manifest('assets/images');
const audio = manifest('assets/sounds');
const assets = { SYMBOLS: manifest('assets/symbols') };

for (const [key, files] of Object.entries(images)) {
  assets[key] = {};
  for (const [name, path] of Object.entries(files)) {
    const type = path.endsWith('.svg') ? 'svg+xml' : path.split('.').pop();
    assets[key][name] = 'data:image/' + type + ';base64,' + binary(path).toString('base64');
  }
}

// The player expects raw interleaved 16-bit little-endian PCM. Skip metadata chunks.
function sample(path, rate = 22050, channels = 1) {
  const b = binary(path);
  const tag = (p) => b.toString('ascii', p, p + 4);
  assert(tag(0) === 'RIFF' && tag(8) === 'WAVE', path);
  let fmt = false;
  for (let p = 12; p + 8 <= b.length; ) {
    const n = b.readUInt32LE(p + 4),
      data = p + 8;
    assert(data + n <= b.length, path);
    if (tag(p) === 'fmt ') {
      assert(
        n >= 16 &&
          b.readUInt16LE(data) === 1 &&
          b.readUInt16LE(data + 2) === channels &&
          b.readUInt32LE(data + 4) === rate &&
          b.readUInt16LE(data + 14) === 16,
        'Unexpected PCM format in ' + path
      );
      fmt = true;
    }
    if (tag(p) === 'data') {
      assert(fmt && n > 0 && n % (2 * channels) === 0, path);
      return b.toString('base64', data, data + n);
    }
    p = data + n + (n % 2);
  }
  throw Error('Missing PCM data in ' + path);
}
assets.SOUNDS = {};
for (const [name, files] of Object.entries(audio.SOUNDS)) {
  assets.SOUNDS[name] = files.map((f) => (name === 'coin' ? sample(f, 44100, 2) : sample(f)));
}
assets.ORIGINAL = audio.ORIGINAL.map((f) => sample(f));
const bank = audio.RECORDINGS;
assets.RECORDINGS = { ...bank, samples: bank.samples.map((f) => sample(f, bank.rate)) };
for (const group of bank.groups)
  assert(
    group.every((i) => assets.RECORDINGS.samples[i]),
    'Unknown clip index'
  );

const bundle = order.scripts
  .map((name) => read('js/' + name + '.js'))
  .join('\n')
  .replace(/\bASSET_(\w+)\b/g, (_, key) => {
    assert(Object.hasOwn(assets, key), 'Unknown asset ' + key);
    return JSON.stringify(assets[key]).replaceAll('<', '\\u003c');
  });
new vm.Script(bundle, { filename: 'manmanfu.js' });
const parts = {
  APP_STYLES: order.styles.map((name) => read('styles/' + name + '.css')).join('\n'),
  COUNT_STYLES: read('styles/counter.css'),
  APP_SCRIPT: bundle,
};
let page = read('index.html');
for (const [key, content] of Object.entries(parts)) {
  const slot = '/* ' + key + ' */';
  assert.equal(page.split(slot).length, 2, slot);
  page = page.replace(slot, () => content);
}
const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'));
assert(
  fs.readFileSync('android/AndroidManifest.xml', 'utf8').includes('android:versionName="' + version + '"'),
  'Android version differs from package.json'
);
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', page);
console.log('慢慢富 v' + version + ' → dist/index.html');
