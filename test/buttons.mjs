// A button is drawn by the kit, never by the browser (moonglass-157): every `mg-button` in every view of the demo, the
// starter and every template, with `mg-control` or not, quiet, ghost or plain, has the look's corners and a line or none
// of the kit's, never the browser's grey ground and its own rounded box; a quiet one is bare until pointed at, its words in
// the dim ink, and pointed at has the ground of a line pointed at. So a part added later is in it by itself.
//
//   node test/buttons.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, viewOpened } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const browser = await launch();

/** Each kit button in sight drawn by the browser: its corners or its ground not the kit's. */
const browsers = (page) =>
  page.evaluate(() => {
    // The browser's own look of a button, read from one with no class of the kit's.
    const plain = document.createElement('button');
    document.body.append(plain);
    const own = getComputedStyle(plain);
    const theirs = { ground: own.backgroundColor, line: `${own.borderTopStyle} ${own.borderTopColor}`, round: own.borderTopLeftRadius };
    plain.remove();
    const probe = document.createElement('div');
    document.body.append(probe);
    const corners = new Set(['--mg-radius-small', '--mg-radius', '--mg-radius-pill', '--mg-radius-round'].map((name) => ((probe.style.borderRadius = `var(${name})`), getComputedStyle(probe).borderTopLeftRadius)));
    probe.remove();
    const found = [];
    for (const one of document.querySelectorAll('.mg-button')) {
      if (!one.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || one.getBoundingClientRect().width < 2) continue;
      const style = getComputedStyle(one);
      const ground = style.backgroundColor === theirs.ground && theirs.ground !== 'rgba(0, 0, 0, 0)';
      const line = `${style.borderTopStyle} ${style.borderTopColor}` === theirs.line && style.borderTopWidth !== '0px';
      const round = style.borderTopLeftRadius === theirs.round && !corners.has(style.borderTopLeftRadius);
      if (ground || line || round) found.push(`${one.className} "${(one.textContent || one.getAttribute('aria-label') || '').trim().slice(0, 24)}"${ground ? ' its ground' : ''}${line ? ' its line' : ''}${round ? ` its corners ${style.borderTopLeftRadius}` : ''}`);
    }
    return found;
  });

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const found = new Map();
  const look = async (where) => {
    for (const one of await browsers(page)) if (!found.has(one)) found.set(one, where);
  };
  await page.goto(`${address}/?still&tier=full`);
  await page.waitForFunction(() => window.moonglassDemo?.app);
  const views = await page.evaluate(() => window.moonglassDemo.app.views.list().map((one) => one.id));
  for (const id of views) {
    await page.evaluate((id) => window.moonglassDemo.app.openView(id), id);
    await viewOpened(page);
    await look(id);
  }
  for (const path of ['/starter/', '/templates/', ...['video-editor', 'image-editor', 'spreadsheet', 'content-editor', 'simulation', 'messaging', 'messaging&options=%7B%22first%22%3Afalse%2C%22pace%22%3A0%7D'].map((id) => `/templates/?t=${id}&keep=0`)]) {
    await page.goto(`${address}${path}`);
    await page.waitForFunction(() => document.body.innerText.trim().length > 10);
    await viewOpened(page);
    await look(path);
  }
  const all = [...found].map(([one, where]) => `${where}: ${one}`);
  said(views.length > 100 && all.length === 0, `every kit button in ${views.length} views, the starter and the templates is drawn by the kit${all.length ? `: ${all.length} are the browser's\n         ${all.join('\n         ')}` : ''}`);

  // A quiet button: bare at rest, the dim ink, the ground of a line pointed at.
  await page.goto(`${address}/?still&tier=full`);
  await page.waitForFunction(() => window.moonglassDemo?.app);
  await page.evaluate(() => window.moonglassDemo.app.openView('framed-colours'));
  const quiet = page.locator('.mg-button.quiet.demo-colours-tool');
  await quiet.waitFor();
  await viewOpened(page, { letGo: true });
  const drawn = () => quiet.evaluate((one) => { const style = getComputedStyle(one); return { ground: style.backgroundColor, line: style.borderTopColor, ink: style.color }; });
  const rest = await drawn();
  const ink = await page.evaluate(() => { const probe = document.createElement('span'); probe.style.color = 'var(--mg-dim)'; document.body.append(probe); const ink = getComputedStyle(probe).color; probe.remove(); return ink; });
  await quiet.hover();
  await page.waitForFunction((one) => getComputedStyle(one).backgroundColor !== 'rgba(0, 0, 0, 0)', await quiet.elementHandle());
  const pointed = await drawn();
  said(rest.ground === 'rgba(0, 0, 0, 0)' && rest.line === 'rgba(0, 0, 0, 0)' && rest.ink === ink && pointed.ground !== rest.ground && pointed.ink !== ink, `a quiet button is bare at rest in the dim ink, and pointed at has a ground and the words' ink (${JSON.stringify({ rest, pointed })})`);
  said(errors.length === 0, `no errors on the pages${errors.length ? `: ${errors.join('; ')}` : ''}`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('buttons'));
