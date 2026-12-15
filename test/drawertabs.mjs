// The Running page in grid iron, its gear's Settings and details beside it as Mythwright's drawer beside a running page
// (gap 182): the peek's head saying no title though the peek is named by it, a drawer's row of tabs at the top of what it
// shows as `DrawerTabs` draws them: 30 px tall, 6 px in and together, the one shown at 600 in the words' ink over the
// accent's 2 px line, the rest dim, each as wide chosen as not, a count " (3)" in the faint ink, nothing behind one
// pointed at; a press and Enter choosing, Esc. The shot `drawer-tabs`, the peek alone.
//
//   node test/drawertabs.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('drawertabs', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-running';
const peek = '.mg-peek:not([hidden])';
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
  await palette('Open view: Running page');
  await viewOpened(page);
  await page.waitForSelector(`${view} .demo-running-gear`);
  await page.click(`${view} .demo-running-gear`);
  await page.waitForSelector(`${peek} .mg-viewtabs[data-look="drawer"]`);
  await page.waitForFunction((peek) => document.querySelector(peek)?.getAttribute('data-presence') !== 'entering', peek, { timeout: 3000 }).catch(() => {});

  const head = await page.evaluate((peek) => {
    const root = document.querySelector(peek);
    const title = root.querySelector('.mg-peek-title');
    return { name: root.getAttribute('aria-label'), words: title.textContent, untitled: title.dataset.untitled, height: root.querySelector('.mg-peek-head').getBoundingClientRect().height, width: root.getBoundingClientRect().width };
  }, peek);
  said(head.words === '' && head.untitled === 'true', `the peek's head says no title ("${head.words}")`);
  said(head.name === 'Side peek: Settings and details', `the peek still named by it (${head.name})`);
  said(near(head.width, 400), `the peek 400 px wide as its opening said (${head.width})`);

  const read = () =>
    page.evaluate((peek) => {
      const root = document.querySelector(peek);
      const probe = document.createElement('span');
      root.append(probe);
      const ink = (name) => ((probe.style.color = `var(${name})`), getComputedStyle(probe).color);
      const inks = { text: ink('--mg-text'), dim: ink('--mg-dim'), faint: ink('--mg-faint'), accent: ink('--mg-accent') };
      probe.remove();
      const body = root.querySelector('.mg-peek-body').getBoundingClientRect();
      const list = root.querySelector('.mg-viewtabs[data-look="drawer"]');
      const tabs = [...list.querySelectorAll('.mg-viewtab')];
      const mark = list.querySelector('.mg-viewtabs-mark');
      const m = mark.getBoundingClientRect();
      const pane = root.querySelector('.demo-running-list, .demo-running-peek > p').getBoundingClientRect();
      return {
        inks,
        bodyTop: body.top,
        bodyLeft: body.left,
        list: list.getBoundingClientRect().toJSON(),
        pane: pane.top,
        tabs: tabs.map((one) => {
          const b = one.getBoundingClientRect();
          const s = getComputedStyle(one);
          const count = one.querySelector('.mg-viewtab-count');
          return { id: one.dataset.tab, text: one.textContent, top: b.top, left: b.left, right: b.right, width: b.width, height: b.height, pad: s.padding, size: s.fontSize, weight: s.fontWeight, colour: s.color, chosen: one.getAttribute('aria-selected') === 'true', count: count ? [count.textContent, getComputedStyle(count).color] : null };
        }),
        mark: { left: m.left, width: m.width, bottom: m.bottom, height: m.height, colour: getComputedStyle(mark).backgroundColor, shown: getComputedStyle(mark).display !== 'none' },
      };
    }, peek);

  const first = await read();
  const [settings, details, comments] = first.tabs;
  said(first.tabs.every((one) => near(one.height, 30) && one.pad === '0px 6px' && one.size === '13px'), `tabs 30 px tall, ${settings.pad} in, at ${settings.size} (${first.tabs.map((one) => one.height).join(', ')})`);
  said(near(details.left, settings.right) && near(comments.left, details.right), 'the tabs together, nothing between them');
  said(settings.chosen && settings.weight === '600' && settings.colour === first.inks.text, `the one shown at ${settings.weight} in the words' ink`);
  said(details.weight === '400' && details.colour === first.inks.dim, `the rest at ${details.weight} in the dim ink`);
  said(first.mark.shown && near(first.mark.height, 2) && near(first.mark.left, settings.left) && near(first.mark.width, settings.width) && near(first.mark.bottom, settings.top + settings.height) && first.mark.colour === first.inks.accent, `the accent's 2 px line under the one shown (${first.mark.width} px at its foot)`);
  said(comments.text === 'Comments (3)' && comments.count?.[0] === ' (3)' && comments.count?.[1] === first.inks.faint, `a count after its name, "${comments.count?.[0]}" in the faint ink`);
  said(near(settings.top - first.bodyTop, 14) && near(settings.left - first.bodyLeft, 14), `the row 14 px into the peek's body (${settings.top - first.bodyTop}, ${settings.left - first.bodyLeft})`);
  said(near(first.pane - (settings.top + settings.height), 8), `what it shows 8 px under the tabs (${first.pane - (settings.top + settings.height)})`);

  await page.mouse.move(10, 990);
  const box = await page.locator(peek).boundingBox();
  await pictures.look(page, 'drawer-tabs', { clip: { x: Math.floor(box.x), y: Math.floor(box.y), width: Math.ceil(box.width), height: 220 } });

  await page.hover(`${peek} .mg-viewtab[data-tab="details"]`);
  const pointed = await page.evaluate((peek) => {
    const tab = document.querySelector(`${peek} .mg-viewtab[data-tab="details"]`);
    return { ground: getComputedStyle(tab, '::before').backgroundColor, colour: getComputedStyle(tab).color };
  }, peek);
  said(pointed.ground === 'rgba(0, 0, 0, 0)' && pointed.colour === first.inks.text, `a tab pointed at draws nothing behind it, its words brightening (${pointed.ground})`);

  await page.click(`${peek} .mg-viewtab[data-tab="details"]`);
  await page.waitForSelector(`${peek} .demo-running-peek[data-pane="details"]`);
  // The line glides to it after the frame is drawn.
  await page
    .waitForFunction((peek) => {
      const tab = document.querySelector(`${peek} .mg-viewtab[data-tab="details"]`).getBoundingClientRect();
      return Math.abs(document.querySelector(`${peek} .mg-viewtabs-mark`).getBoundingClientRect().left - tab.left) <= 0.5;
    }, peek, { timeout: 3000 })
    .catch(() => {});
  const second = await read();
  said(near(second.tabs[0].width, settings.width) && near(second.tabs[1].width, details.width) && second.tabs[1].weight === '600', `each tab as wide chosen as not (Settings ${settings.width} and ${second.tabs[0].width}, Details ${details.width} and ${second.tabs[1].width})`);
  said(second.mark.shown && near(second.mark.left, second.tabs[1].left), 'a press shows Details, the line under it');

  await page.focus(`${peek} .mg-viewtab[data-tab="settings"]`);
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${peek} .demo-running-peek[data-pane="settings"]`, { timeout: 3000 }).catch(() => {});
  said((await page.locator(`${peek} .demo-running-peek[data-pane="settings"]`).count()) === 1, 'Enter on Settings shows it again');

  await page.focus(peek);
  await page.keyboard.press('Escape');
  await page.waitForSelector(peek, { state: 'detached', timeout: 3000 }).catch(() => {});
  said((await page.locator(peek).count()) === 0, 'Esc puts the peek away');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('drawertabs'));
