// What is wrong marked on lines of code (moonglass-165), on the demo's Recipe: each problem's line has its number marked and
// the letters it is about, to the pixel under them; its sentence is under the code, and a press on it, or F8, puts the
// keyboard on those letters. Mended as it is typed, it goes.
//
//   node test/codeproblems.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { build } from 'esbuild';
import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('codeproblems', said);
const browser = await launch();
const CODE = '[data-view="recipe"] .mg-code';

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('recipe'));
  await page.waitForSelector(`${CODE} .mg-code-problem`);
  await viewOpened(page, { letGo: true });
  const state = () =>
    page.evaluate((code) => {
      const root = document.querySelector(code);
      const lines = [...root.querySelectorAll('.mg-code-line[data-problem]')].map((one) => `${one.querySelector('.mg-code-num').textContent.trim()}:${one.dataset.problem}`);
      return { lines: lines.join(), says: [...root.querySelectorAll('.mg-code-problem')].map((one) => one.innerText.replace(/\s+/g, ' ').trim()), invalid: root.querySelector('textarea').getAttribute('aria-invalid'), told: document.getElementById(root.querySelector('textarea').getAttribute('aria-describedby') ?? '')?.children.length ?? 0 };
    }, CODE);
  const chosen = () => page.evaluate((code) => { const area = document.querySelector(`${code} textarea`); return document.activeElement === area ? area.value.slice(area.selectionStart, area.selectionEnd) : null; }, CODE);

  const first = await state();
  said(first.lines === '6:warn,7:error,8:error,9:error' && first.says.length === 4 && first.invalid === 'true' && first.told === 4 && first.says[1] === 'Line 7 There is no paint called “blu”: blue, white, red, clear.', `each line that is wrong is marked, and said under the code (${first.lines}; "${first.says[1]}")`);

  // The mark is under the very letters: those of line 7 from the sixth.
  const measure = (code) => {
    const line = [...document.querySelectorAll(`${code} .mg-code-line`)].find((one) => one.querySelector('.mg-code-num').textContent.trim() === '7');
    const mark = line.querySelector('.mg-code-under').getBoundingClientRect();
    const text = document.createTreeWalker(line.querySelector('.mg-code-text'), NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let at = 0;
    for (let node = text.nextNode(); node; node = text.nextNode()) {
      if (at <= 5 && 5 < at + node.length) range.setStart(node, 5 - at);
      if (at < 8 && 8 <= at + node.length) range.setEnd(node, 8 - at);
      at += node.length;
    }
    const letters = range.getBoundingClientRect();
    return [mark.left - letters.left, mark.right - letters.right];
  };
  const aligned = async (code, name) => {
    const [left, right] = await page.evaluate(measure, code);
    said(Math.abs(left) < 1 && Math.abs(right) < 1, `${name} underline matches both ends of “blu” (left ${left.toFixed(2)} px, right ${right.toFixed(2)} px)`);
  };
  await aligned(CODE, 'Recipe');
  await page.mouse.move(1400, 880);
  await pictures.look(page, 'code-problems', { clip: await page.locator(CODE).boundingBox() });

  await page.click(`${CODE} .mg-code-problem:has-text("260")`);
  const pressed = await chosen();
  await page.keyboard.press('F8');
  const next = await chosen();
  await page.keyboard.press('F8');
  const round = await chosen();
  await page.keyboard.press('Shift+F8');
  const back = await chosen();
  said(pressed === '260' && next === 'wait' && round === '12' && back === 'wait', `a press goes to the letters, and F8 from one to the next, round and back (${[pressed, next, round, back].join(', ')})`);

  await page.click(`${CODE} .mg-code-problem:has-text("blu")`);
  await page.keyboard.type('white');
  await page.waitForFunction((code) => document.querySelectorAll(`${code} .mg-code-problem`).length === 3, CODE, { timeout: 5000 });
  const mended = await state();
  said(mended.lines === '6:warn,8:error,9:error', `mended as it is typed, its mark and its sentence go (${mended.lines})`);
  // Give CodeView real files across both gutter changes, keeping the same letters on line 7.
  const fixtures = await build({
    bundle: true, write: false,
    stdin: { resolveDir: process.cwd(), contents: `
      import { h, render } from 'preact';
      import { CodeView } from './src/preact/code.tsx';
      for (const look of ['box', 'page']) {
        for (const count of [9, 10, 100]) {
          const host = document.body.appendChild(document.createElement('div'));
          host.id = look + count;
          host.style.cssText = 'position:fixed; top:0; width:400px; height:320px';
          const text = Array(count).fill('coat blue').with(6, 'coat blu').join('\\n');
          render(h(CodeView, { look, text, label: host.id, find: false,
            problems: [{ line: 7, from: 6, to: 9, says: 'Unknown paint.' }] }), host);
        }
      }
    ` },
  });
  await page.addScriptTag({ content: fixtures.outputFiles[0].text });
  for (const look of ['box', 'page']) {
    for (const count of [9, 10, 100]) await aligned(`#${look}${count}`, `${look}, ${count} lines`);
  }
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('codeproblems'));
