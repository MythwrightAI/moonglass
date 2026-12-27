// Run after ./serve with node test/pointers.mjs [address].
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const browser = await launch();

async function check(page, name) {
  // Grid cells select data. Check the buttons and links inside them as controls.
  const controls = page.locator([
    'button', 'a[href]', 'summary', 'select', 'label[for]', '.mg-board-card', 'input:is([type=button],[type=submit],[type=reset],[type=image],[type=checkbox],[type=radio])',
    ...'button link tab treeitem switch checkbox radio option menuitem menuitemradio menuitemcheckbox'.split(' ').map((role) => `[role="${role}"]`),
  ].map((selector) => `${selector}:visible:not(:disabled,[aria-disabled=true],[aria-busy=true])`).join(','));
  const missing = [];
  const items = await controls.all();
  for (const control of items) {
    await control.hover({ force: true });
    const problem = await control.evaluate((one) => {
      // A label or icon inside the control can override its cursor.
      const hit = one.querySelector(':hover:not(:has(:hover))');
      const style = getComputedStyle(hit ?? one);
      const label = one.getAttribute('aria-label') || one.textContent.trim().slice(0, 40) || one.title || one.id || one.outerHTML.slice(0, 80);
      if (style.cursor !== 'pointer') return `${one.localName}.${one.classList[0]} "${label}" (${style.cursor})`;
    });
    if (problem) missing.push(problem);
  }
  said(items.length > 0 && !missing.length, `${name} shows the hand on ${items.length} controls${missing.length ? '\n  ' + missing.join('\n  ') : ''}`);
}

async function drag(page, selector, held) {
  const item = page.locator(selector).first();
  await item.hover();
  const { x, y, width, height } = await item.boundingBox();
  await page.mouse.down();
  await page.mouse.move(x + width / 2 + 12, y + height / 2);
  await page.waitForSelector(held, { state: 'attached' });
  const cursor = await page.evaluate(() => getComputedStyle(document.querySelector(':hover:not(:has(:hover))')).cursor);
  said(cursor === 'grabbing', `Carrying ${selector} shows the closed hand (${cursor})`);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await page.waitForSelector(held, { state: 'detached' });
}

try {
  for (const [name, path] of [['demo', '/?still'], ['starter', '/starter/']]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
    await page.goto(address + path);
    await page.waitForSelector('.mg-rail');
    if (name === 'demo') await waitForBadge(page, '.line-badge');
    await check(page, name);
    if (name === 'demo') {
      await drag(page, '.mg-tab', '.mg-tab-held');
      await page.keyboard.press('Alt+s');
      await page.waitForSelector('.mg-outline-line');
      await viewOpened(page);
      await check(page, 'demo with Pages open');
      await drag(page, '.mg-outline-line', '.mg-outline-dragged');
    }
    await page.close();
  }
} finally {
  await browser.close();
}
process.exitCode = end('Pointers');
