// An outline kept by the app (decision 0053), on the demo's Steps (Alt+Y): its open branches are the app's, which
// folds Initial setup once on Approve and from then on keeps what the person opens and shuts; no tools, Pinned or
// Recents; each line with its own mark, count and state; a dot on a folded group holding the step now, and none on one
// open or one not holding it. The Pages keep the outline's own (outline.mjs).
//
//   node test/steps.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('steps', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+y');
  await page.waitForSelector('.demo-steps .mg-outline-line');
  const steps = '.demo-steps .mg-outline';
  /** Each line as `name mark count state dot current`. */
  const lines = () =>
    page.evaluate((steps) =>
      [...document.querySelectorAll(`${steps} .mg-outline-line`)].map((one) =>
        [one.querySelector('.mg-outline-name').textContent, one.querySelector('.mg-outline-mark')?.textContent ?? '-', one.querySelector('.mg-outline-count')?.textContent ?? '-', one.dataset.state ?? '-', one.dataset.holdsCurrent ? 'dot' : '-', one.getAttribute('aria-current') ? 'current' : '-'].join(' '),
      ),
    steps);
  const press = (name) => page.locator(`.demo-steps-buttons button:has-text("${name}")`).click();

  const first = await lines();
  const parts = await page.evaluate((steps) => ['.mg-outline-tools', '.mg-outline-section'].map((one) => document.querySelectorAll(`${steps} ${one}`).length), steps);
  said(parts.join(',') === '0,0', `no tools, Pinned or Recents where the app leaves them out (${parts.join(', ')})`);
  said(
    first.join(' | ') === 'Initial setup - 1/3 - - - | Stack ✓ - done - - | Windows 2 - now - current | Look 3 - later - - | Build setup - 0/3 - - - | Board 4 - later - - | Team 5 - later - - | Graph 6 - later - -',
    `each line its own mark, count and state, the step now current (${first.join(' | ')})`,
  );

  // Approve folds Initial setup once, the app's choice; holding the step now, it shows a dot.
  await press('Approve');
  await page.waitForFunction((steps) => document.querySelectorAll(`${steps} .mg-outline-line`).length === 5, steps);
  const folded = await lines();
  said(folded[0] === 'Initial setup - 1/3 - dot -' && !folded.some((one) => one.startsWith('Windows')), `Approve folds Initial setup, and its dot says the step now is inside (${folded[0]})`);

  // The person opens it again by the keys; the app keeps that through the next step.
  await page.locator(`${steps} .mg-outline-line[data-line="setup"] .mg-outline-name`).click();
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction((steps) => document.querySelectorAll(`${steps} .mg-outline-line`).length === 8, steps).catch(() => {});
  const reopened = (await lines()).length;
  await press('Next step');
  await press('Next step');
  const kept = await lines();
  said(reopened === 8 && kept.length === 8 && kept[0] === 'Initial setup - 3/3 - - -', `opened again by the person, it stays open as the steps go on (${kept[0]})`);

  // Build setup shut by the keys: the step now is inside it, so it has the dot; the open one has none.
  await page.locator(`${steps} .mg-outline-line[data-line="build"] .mg-outline-name`).click();
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction((steps) => document.querySelectorAll(`${steps} .mg-outline-line`).length === 5, steps);
  const shut = await lines();
  said(shut.at(-1) === 'Build setup - 0/3 - dot -' && shut[0] === 'Initial setup - 3/3 - - -', `shut by ←, a group holding the step now has the dot, and the other none (${shut.at(-1)})`);
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction((steps) => document.querySelectorAll(`${steps} .mg-outline-line`).length === 8, steps);
  await page.mouse.move(700, 500);
  await pictures.look(page, 'steps-outline', { clip: await page.locator('.demo-steps').boundingBox() });

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('steps'));
