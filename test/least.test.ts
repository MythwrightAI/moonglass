// No words under 12 px as an app comes (decision 0184): every size under it, in any sheet, goes by the least.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const sheets = (at: string): string[] => readdirSync(at).flatMap((one) => (statSync(join(at, one)).isDirectory() ? sheets(join(at, one)) : one.endsWith('.css') ? [join(at, one)] : []));

test('a size of words under 12 px is drawn at that or at the least there is, the larger', () => {
  const under = [...sheets(join(ROOT, 'src/styles')), ...sheets(join(ROOT, 'src/templates'))].flatMap((path) =>
    [...readFileSync(path, 'utf8').matchAll(/^\s*font(?:-size)?: ([^;]+);/gm)]
      .filter(([, said]) => /(?<![\d.])(?:[1-9]|1[01])(?:\.\d+)?px|(?<![\d.])0?\.\d+r?em/.test(said!.split('/')[0]!) && !said!.includes('--mg-least'))
      .map(([whole]) => `${path.slice(ROOT.length + 1)}: ${whole!.trim()}`),
  );
  assert.deepEqual(under, []);
});
