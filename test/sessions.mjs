// The demo’s Sessions in grid iron, in a wide panel and a narrow one.
import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('sessions', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .mg-sessions';

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: 'dark', reducedMotion: 'reduce' });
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
  await palette('Open view: Sessions');
  await viewOpened(page);
  page.setDefaultTimeout(4000);
  const panel = page.locator(view);
  const click = name => panel.getByText(name, { exact: true }).first().click();
  const search = panel.getByRole('searchbox');
  const options = panel.getByRole('option');
  await options.first().waitFor();
  said(await options.count() === 3 && (await options.first().innerText()).includes('Running'), 'only local sessions, with running state');
  await search.fill('Friday');
  said(await options.count() === 1, 'search starts here');
  await click('Everywhere');
  await options.nth(1).waitFor();
  said((await options.allInnerTexts()).every((line, i) => line.includes(['Workshop', 'Dispatch'][i])), 'both results say their app');
  await search.fill(' ');
  said(await options.count() === 0, 'a blank search never lists all sessions');
  await search.fill('Friday');
  await options.nth(1).waitFor();
  await search.press('Tab');
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await panel.getByText('From Dispatch').waitFor();
  await click('This app');
  said(await panel.getByText('From Dispatch').isVisible() && await options.count() === 1, 'the open session keeps its origin after leaving Everywhere');
  await click('Everywhere');
  await options.nth(1).waitFor();
  await page.mouse.move(1590, 990);
  await page.evaluate(() => document.activeElement?.blur());
  const b = await panel.boundingBox();
  await pictures.look(page, 'session-list', { clip: { x: Math.floor(b.x), y: Math.floor(b.y), width: Math.floor(b.width), height: 350 } });
  await click('Rename');
  const title = panel.getByLabel('Session title');
  await title.fill('Friday stops');
  await title.press('Enter');
  await options.getByText('Friday stops').waitFor();
  await click('Put away');
  await panel.getByText('Choose a session or start a new one.').waitFor();
  said(await options.count() === 1, 'rename and put away affect the right app with overlapping ids');
  await panel.evaluate(node => { node.style.width = '390px'; });
  const opener = panel.getByRole('button', { name: 'Sessions', exact: true });
  await opener.click();
  await search.waitFor();
  await page.mouse.move(1590, 990);
  await pictures.look(page, "session-drawer", { clip: { x: Math.floor(b.x), y: Math.floor(b.y), width: 390, height: 420 } });
  await page.keyboard.press('Escape');
  await search.waitFor({ state: 'hidden' });
  said(await opener.evaluate(node => node === document.activeElement), 'Escape returns to the narrow panel opener');
  await opener.press('Enter');
  await click('New');
  await panel.getByText('New session').waitFor();
  said(await search.isHidden(), 'New closes the drawer over the chat');
  await opener.click();
  await click('Stock check');
  await search.waitFor({ state: 'hidden' });
  said(await panel.getByText('Stock check').isVisible(), 'opening a session puts the list away');
  // Hold the app's replies and deliver them out of order.
  await page.evaluate(() => {
    const { preact, kit } = window.moonglassParts;
    const host = document.createElement('div');
    host.id = 'sessions-test';
    host.style.cssText = 'position:fixed;inset:0;z-index:1000';
    document.body.append(host);
    const rows = Array.from({ length: 500 }, (_, i) => ({
      appId: 'here', app: 'Here', id: String(i), title: 'Chat ' + i, answers: 'Ada', lastUsed: 'Today', running: false,
    }));
    const source = { appId: 'here', rows };
    const pending = new Map();
    const everywhere = words => new Promise(resolve => pending.set(words, resolve));
    window.reply = words => pending.get(words)([{ ...rows[0], appId: 'away', app: 'Away', title: words }]);
    window.allow = allowed => preact.render(preact.h(kit.SessionList, {
      source: allowed ? { ...source, everywhere } : source, current: null,
      onNew() {}, onOpen() {}, onRename() {}, onPutAway() {},
    }, 'Chat'), host);
    window.allow(true);
  });
  const host = page.locator('#sessions-test');
  const find = host.getByRole('searchbox');
  const list = host.getByRole('listbox');
  await list.press('End');
  await host.getByText('Chat 499', { exact: true }).waitFor();
  said(await host.getByRole('option').count() < 50, 'End reaches the last of 500 sessions with only a window drawn');
  await host.getByText('Everywhere').click();
  await find.fill('old');
  await find.fill('latest');
  await page.evaluate(() => window.reply('latest'));
  await host.getByText('latest').waitFor();
  await page.evaluate(() => window.reply('old'));
  said(await host.getByText('latest').isVisible(), 'a late reply cannot replace the latest results');
  await find.fill('pending');
  await page.evaluate(() => { window.allow(false); window.reply('pending'); });
  await host.getByText('Chat 0', { exact: true }).waitFor();
  said(await host.getByText('Everywhere').count() === 0 && await host.getByText('Away').count() === 0,
    'without the search callback only local rows remain, even after a reply');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('sessions'));
