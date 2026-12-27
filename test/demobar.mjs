// Open at each width, then narrow and widen the same window. Check hit targets before Tab can scroll anything.
import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const browser = await launch();
const size = width => ({ width, height: 760 });
try {
  for (const look of ['dark', 'light']) {
    const page = await browser.newPage();
    await page.addInitScript(look => localStorage.setItem('moonglass.look.appearance', look), look);
    for (const [i, width] of [400, 700, 1000, 1440, 1000, 700, 400, 1440].entries()) {
      await page.setViewportSize(size(width));
      if (i < 4) {
        await page.goto(address + '/?still&tier=full');
        await waitForBadge(page, '.line-badge');
      }
      const bar = page.locator('.mg-topbar');
      const result = await bar.evaluate(async bar => {
        await document.fonts.ready;
        // The playback observer fits on the frame after the bar changes size.
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))));
        const controls = [...bar.querySelectorAll('button,input')].filter(el => el.checkVisibility({ visibilityProperty: true }));
        const positions = [];
        const hit = controls.map(el => {
          const { left, right, top, height } = el.getBoundingClientRect();
          positions.push(`${el.ariaLabel || el.textContent || el.type} ${Math.round(left)}–${Math.round(right)}`);
          return left >= 0 && right <= innerWidth && el.contains(document.elementFromPoint((left + right) / 2, top + height / 2));
        });
        return {
          light: document.documentElement.hasAttribute('data-light'), width: document.documentElement.scrollWidth,
          fits: bar.scrollWidth <= bar.clientWidth && hit.every(Boolean), positions,
          required: controls.filter(el => el.matches('.mg-tool,.mg-tbtn-play,.mg-search')).length,
          full: bar.querySelectorAll('.mg-pill').length === 4 && ['.mg-brand', '.mg-pill', '.mg-search kbd', '.mg-speeds'].every(s => bar.querySelector(s)?.checkVisibility({ visibilityProperty: true })),
        };
      });
      said(result.light === (look === 'light') && result.width === width && result.fits && result.required === 5 && (width !== 1440 || result.full),
        `${look} ${i < 4 ? 'opened' : 'resized'} ${width}, page ${result.width}, ${result.positions.join(', ')}`);
      if (i < 4 && [400, 1440].includes(width)) {
        const { y, height } = await bar.boundingBox();
        await page.screenshot({ path: `test/out/bar-${look}-${width}.png`, clip: { x: 0, y, width, height } });
      }
      if (width === 400) {
        await bar.locator('.mg-tool').first().focus();
        await page.keyboard.press('Shift+Tab');
        const seen = new Set();
        for (let step = 0; step < result.positions.length; step++) {
          await page.keyboard.press('Tab');
          const name = await page.evaluate(() => document.activeElement.matches('.mg-tool,.mg-tbtn-play,.mg-search') && document.activeElement.ariaLabel);
          if (name) seen.add(name);
          if (seen.size === 5) break;
        }
        said(seen.size === 5, `Tab reaches ${[...seen].join(', ')}`);
        await page.evaluate(() => document.activeElement.blur());
      }
    }
    // Leave just enough room for the default key. A hidden key must return when it gets shorter.
    const spare = await page.locator('.mg-topbar-end').evaluate(end => end.getBoundingClientRect().left - end.previousElementSibling.getBoundingClientRect().right);
    await page.setViewportSize(size(Math.ceil(1440 - spare + 20)));
    const key = page.locator('.mg-search kbd');
    await key.waitFor();
    await page.evaluate(() => window.moonglassDemo.app.setOwnKeys([
      ...['mod+k', 'mod+shift+p'].map(keys => ({ keys, context: 'anywhere', command: null })),
      { keys: 'mod+alt+shift+e', context: 'anywhere', command: 'palette.open' },
    ]));
    await page.waitForSelector('.mg-topbar[data-fit="words"]');
    said(await key.textContent() === 'Ctrl Alt Shift E' && !await key.isVisible(), 'a longer key folds away');
    await page.evaluate(() => window.moonglassDemo.app.setOwnKeys([]));
    await key.waitFor();
    said(await key.textContent() === 'Ctrl K', 'the shorter key returns');
    await page.close();
  }
} finally {
  await browser.close();
}
process.exit(end('demo bar'));
