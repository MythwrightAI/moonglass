import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const sheets = (folder: string) => readdirSync(join(root, folder)).filter((name) => name.endsWith('.css')).map((name) => `${folder}/${name}`);

test('every look says its error ink, dark and light (decision 0066)', () => {
  assert.match(read('src/styles/moonglass.css'), /--mg-error: #[0-9a-f]{6};/);
  for (const look of ['glow', 'neutral', 'calm']) assert.match(read(`src/styles/looks/${look}.css`), /--mg-error: #[0-9a-f]{6};/, look);
  const mythwright = read('src/styles/looks/mythwright.css');
  for (const theme of ['grid-iron', 'rose-pine', 'tokyo-midnight']) {
    for (const light of ['', '[data-light]']) {
      const at = mythwright.indexOf(`:root[data-theme='${theme}']${light} {`);
      assert.match(mythwright.slice(at, mythwright.indexOf('}', at)), /--mg-error: #[0-9a-f]{6};/, `${theme}${light}`);
    }
  }
});

test("a refusal, a problem or an error is drawn in the error ink, never a red of a stylesheet's own", () => {
  const own: string[] = [];
  for (const path of [...sheets('src/styles'), ...sheets('demo')]) {
    read(path).split('\n').forEach((line, i) => {
      if (/#ff8a8a|#ff6b6b|--mg-bad\b/i.test(line) && !/--mg-(error|tint-red): #/.test(line)) own.push(`${path}:${i + 1}: ${line.trim()}`);
    });
  }
  assert.deepEqual(own, []);
  for (const [path, rule] of [['src/styles/fields.css', '.mg-field-problem'], ['src/styles/menu.css', '.mg-toast.is-error'], ['src/styles/inbox.css', '.mg-inbox-refused'], ['src/styles/table.css', '.mg-row-failed .mg-row-said']] as const) {
    const css = read(path);
    const at = css.indexOf(`${rule} {`);
    assert.ok(at >= 0, rule);
    assert.match(css.slice(at, css.indexOf('}', at)), /var\(--mg-error\)/, rule);
  }
});
