// The box a card is described in, on the demo's Reading in grid iron, as the classic client draws it (moonglass-210): nine tools and
// ¶ in one row 360 px wide with Source at its end, none under "…"; 27 px from one to the next, a rule 16 px tall in the strong
// line between runs; the classic's names; no Underline and no to-do list. Narrower, the tools stand closer before any goes.
// Bold by a press. The shot `details-box`.
//
//   node test/detailsbox.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('detailsbox', said);
const browser = await launch();
const part = '.mg-view:not([hidden]) .demo-reading-details';
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  const palette = async (name) => {
    await page.keyboard.press('Control+k');
    await page.waitForSelector('.mg-palette-field');
    await page.keyboard.type(name);
    await page.waitForFunction((name) => document.querySelector('.mg-palette:not([data-presence="leaving"]) .mg-palette-list [aria-selected="true"] span')?.textContent === name, name, { timeout: 5000 });
    await page.keyboard.press('Enter');
    await page.waitForSelector('.mg-palette:not([data-presence="leaving"])', { state: 'detached', timeout: 5000 });
  };
  await palette('Look: grid-iron');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'grid-iron');
  await palette('Open view: Reading');
  await viewOpened(page, { letGo: true });
  await page.waitForSelector(`${part} .mg-composer-tools`);
  await page.locator(part).scrollIntoViewIfNeeded();

  const row = () => page.evaluate((part) => {
    const bar = document.querySelector(`${part} .mg-composer-tools`);
    const all = [...bar.querySelectorAll(':scope > .mg-composer-tool, :scope > .mg-composer-tools-rule')];
    const probe = document.createElement('span');
    probe.style.color = 'var(--mg-line-strong)';
    bar.append(probe);
    const strong = getComputedStyle(probe).color;
    probe.remove();
    const middle = (one) => { const b = one.getBoundingClientRect(); return b.left + b.width / 2; };
    const tool = (name) => bar.querySelector(`[data-tool="${name}"]`);
    const rule = bar.querySelector('.mg-composer-tools-rule');
    return {
      order: all.map((one) => one.dataset.tool ?? '|').join(' '),
      names: all.filter((one) => one.dataset.tool).map((one) => one.getAttribute('aria-label')).join(', '),
      // Narrow, either may be under "…" with the rest.
      step: tool('numbers') && tool('link') ? middle(tool('numbers')) - middle(tool('link')) : null,
      rule: rule && [rule.getBoundingClientRect().height, getComputedStyle(rule).backgroundColor === strong],
      drawn: ['link', 'numbers', 'bullets', 'quote', 'code', 'codeblock'].every((one) => tool(one)?.querySelector('svg.mg-composer-mark')),
      more: bar.querySelectorAll('.mg-composer-more').length,
      snug: bar.dataset.snug !== undefined,
      inside: all.at(-1).getBoundingClientRect().right <= bar.getBoundingClientRect().right + 0.5,
    };
  }, part);
  const usual = await row();
  said(usual.order === 'bold italic lines | link numbers bullets | quote code codeblock' && usual.more === 0 && !usual.snug && usual.inside, `the nine in one row, none under "…" (${usual.order})`);
  said(usual.names === 'Bold, Italic, Kind of line, Link, Numbered list, Bulleted list, Quotation, Code, Block of code', `by the classic's names (${usual.names})`);
  said(near(usual.step, 27) && near(usual.rule[0], 16) && usual.rule[1] && usual.drawn, `${usual.step} px from one to the next, rules ${usual.rule[0]} px tall in the strong line, the classic's drawings`);
  const box = await page.locator(part).boundingBox();
  await page.mouse.move(1590, 990);
  await pictures.look(page, 'details-box', { clip: { x: Math.floor(box.x) - 4, y: Math.floor(box.y) - 4, width: Math.ceil(box.width) + 8, height: Math.ceil(box.height) + 8 } });

  const wide = async (px) => {
    await page.evaluate(([part, px]) => (document.querySelector(part).style.width = `${px}px`), [part, px]);
    // Laid out again by the row's own watch, which a frame after the width tells.
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))));
    return row();
  };
  const closer = await wide(330);
  said(closer.snug && closer.more === 0 && closer.inside, `at 330 px the tools stand closer, none gone (${closer.step} px apart)`);
  const thin = await wide(260);
  said(thin.snug && thin.more === 1 && thin.inside, `at 260 px the least used go under "…" (${thin.order})`);
  const again = await wide(360);
  said(!again.snug && again.more === 0, 'and wide again it is as it was');

  await page.evaluate((part) => document.querySelector(`${part} textarea`).setSelectionRange(4, 8), part);
  await page.click(`${part} [data-tool="bold"]`);
  said((await page.locator(`${part} textarea`).inputValue()).startsWith('The **arch** needs'), 'Bold marks the words chosen');

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('detailsbox'));
