// The starter remembers the dock across reloads and offers a way back through the palette.
import { launch, reporter, viewOpened } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  page.on('pageerror', error => said(false, error.message));
  const left = page.locator('[data-group="left"]');
  const width = async () => (await left.boundingBox()).width;
  const inspector = page.locator('[aria-label="Close Inspector"]');
  const ready = async () => {
    await left.waitFor();
    await viewOpened(page);
  };
  const reload = async () => {
    await page.reload();
    await ready();
  };
  await page.goto(address + '/starter/');
  await ready();
  const start = await width();
  await inspector.click();
  await page.locator('[data-split="s-left"] > .mg-edge').press('Shift+ArrowRight');
  const wider = await width();
  await reload();
  said(wider > start && await width() === wider && !await inspector.count(), 'Inspector stays closed and the wider Outliner stays as wide after reload');

  await page.keyboard.press('Control+k');
  await page.fill('.mg-palette input', 'Reset the layout');
  await page.locator('.mg-palette [role="option"]').first().waitFor({ timeout: 3000 });
  await page.keyboard.press('Enter');
  await inspector.waitFor();
  said(await width() === start, 'Reset the layout restores both panels');
  await reload();
  said(await width() === start && await inspector.count() === 1, 'the reset survives reload');

  await inspector.click();
  await page.evaluate(() => {
    const key = 'moonglass-starter-layout';
    localStorage.setItem(key, localStorage.getItem(key).replaceAll('inspector', 'retired'));
  });
  await reload();
  said(await inspector.count() === 1, 'a retired panel restores the starting layout');
  for (const broken of ['{', '{"root":{},"closed":[],"next":1}']) {
    await page.evaluate(value => localStorage.setItem('moonglass-starter-layout', value), broken);
    await reload();
    said(await inspector.count() === 1 && await width() === start, 'a broken layout starts fresh');
  }
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('refused'); } }));
  await reload();
  await inspector.click();
  said(!await inspector.count(), 'the dock works with storage refused');
} finally {
  await browser.close();
}
process.exit(end('starter'));
