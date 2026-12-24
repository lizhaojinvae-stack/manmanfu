import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
mkdirSync('test-results', { recursive: true });
for (const name of ['automatic', 'wallets', 'receipts', 'count', 'gestures', 'sound', 'gestures-cpu']) {
  console.log('\n▶ ' + name);
  const file = name.replace('-cpu', '');
  const test = spawnSync(process.execPath, ['tests/' + file + '.cjs'], {
    stdio: 'inherit',
    env: { ...process.env, CPU: name.endsWith('-cpu') ? '1' : '' },
  });
  if (test.error) throw test.error;
  if (test.status !== 0) process.exit(test.status || 1);
}
