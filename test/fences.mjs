// Prose's fenced blocks the app draws (moonglass-125), on the demo's Fences: a `tally` block drawn by the app in the
// block's place, as elements (its bars as long as their counts), a `yaml` block it draws nothing for left to Prose's own
// code drawing with its Copy, and a `broken` block whose drawing throws left as code with the failure said under it in
// the error ink; nothing of the page made from a string. The shot `prose-fences`.
//
//   node test/fences.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('fences', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-fences';

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette-field');
  await page.keyboard.type('Open view: Fences');
  await page.waitForFunction(() => document.querySelector('.mg-palette:not([data-presence="leaving"]) .mg-palette-list [aria-selected="true"] span')?.textContent === 'Open view: Fences', null, { timeout: 5000 });
  await page.keyboard.press('Enter');
  await viewOpened(page);
  await page.waitForSelector(`${view} .mg-prose`);

  const tally = await page.evaluate((view) => {
    const fence = document.querySelector(`${view} .mg-prose-fence[data-lang="tally"]`);
    const rows = [...(fence?.querySelectorAll('.demo-tally-row') ?? [])].map((row) => ({ name: row.dataset.name, width: row.querySelector('.demo-tally-bar').getBoundingClientRect().width }));
    return { drawn: Boolean(fence), code: Boolean(fence?.querySelector('pre')), rows, label: fence?.querySelector('.demo-tally')?.getAttribute('aria-label') };
  }, view);
  const paint = tally.rows.find((one) => one.name === 'Paint');
  const frame = tally.rows.find((one) => one.name === 'Frame');
  said(tally.drawn && !tally.code && tally.rows.length === 3 && paint && frame && Math.abs(frame.width / paint.width - 4 / 7) < 0.02, `the tally block is drawn by the app in its place, three bars as long as their counts (${tally.label})`);

  const yaml = await page.evaluate((view) => ({
    code: document.querySelector(`${view} .mg-prose-code[data-lang="yaml"] pre`)?.textContent,
    copy: Boolean(document.querySelector(`${view} .mg-prose-code[data-lang="yaml"] .mg-prose-copy`)),
    fence: Boolean(document.querySelector(`${view} .mg-prose-fence[data-lang="yaml"]`)),
  }), view);
  said(yaml.code === 'crew: 5\nshift: night' && yaml.copy && !yaml.fence, 'a yaml block the app draws nothing for is Prose’s own code, with Copy');

  const broken = await page.evaluate((view) => {
    const failed = document.querySelector(`${view} .mg-prose-fence-failed`);
    const said = failed?.querySelector('.mg-prose-fence-said');
    return { code: failed?.querySelector('.mg-prose-code[data-lang="broken"] pre')?.textContent, said: said?.textContent, ink: said ? getComputedStyle(said).color : '', error: getComputedStyle(document.documentElement).getPropertyValue('--mg-error').trim() };
  }, view);
  said(broken.code === 'a line the drawing cannot read' && broken.said === 'The broken block could not be drawn: its words are not a drawing it knows.' && broken.ink !== '', `a broken block whose drawing throws stays code, the failure said under it ("${broken.said}")`);
  said(errors.length === 0, `no error reached the page${errors.length ? `: ${errors.join('; ')}` : ''}`);
  // The shot with nothing holding the keyboard: the view gave its first Copy the keyboard as it opened (with its tip),
  // so it is let go and the tip and the glow waited out, the view at rest.
  await page.evaluate(() => document.activeElement?.blur());
  await page.waitForFunction((view) => !document.querySelector('.mg-tip') && document.querySelector(view).getAnimations({ subtree: true }).length === 0, view, { timeout: 5000 });
  await pictures.look(page, 'prose-fences', { clip: await page.locator(view).boundingBox(), mask: ['.mg-tip'] });
} catch (error) {
  said(false, `the check ran to its end: ${error.stack ?? error}`);
} finally {
  await browser.close();
}
process.exit(end('fences'));
