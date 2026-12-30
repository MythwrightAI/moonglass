// ./serve, then node test/signs.mjs [address]. Measure painted signs, including
// hover-only controls, against their button boxes. Keep both axes under 1 CSS px.
import { launch, reporter, viewOpened } from '../src/check/browser.mjs';
import { readPng } from '../src/check/png.mjs';
import { signs, restore, offsets, picturesReady, changed } from './signink.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const browser = await launch();
const found = new Map();
const missing = new Set();
const error = row => Math.max(Math.abs(row.dx), Math.abs(row.dy));
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', reducedMotion: 'reduce' });
  const shot = async () => readPng(await page.screenshot({ animations: 'disabled', caret: 'hide' }));
  async function measure(where) {
    await page.evaluate(() => document.fonts.ready.then(() => true));
    // A page in a frame loads after the view it is in, and what is under it moves: what moved meanwhile is measured again.
    for (let turn = 0; ; turn += 1) {
      try {
        await page.evaluate(picturesReady);
        const boxes = await page.evaluate(signs);
        if (!boxes.length) return [];
        const before = await shot();
        await page.evaluate(() => document.documentElement.setAttribute('data-check-hidden', ''));
        const after = await shot();
        await page.evaluate(restore);
        const current = await page.evaluate(signs);
        const again = await shot();
        const moved = boxes.find((box, i) =>
          JSON.stringify(box) !== JSON.stringify(current[i]) || changed(box, before, again)) ?? current[boxes.length];
        if (!moved) return offsets(boxes, before, after);
        if (turn === 9) throw Error(where + ' did not settle in 10 turns: ' + moved.kind + ' ' + moved.name);
      } finally {
        await page.evaluate(restore);
      }
    }
  }
  async function check(where) {
    const rows = await measure(where);
    if (process.env.SIGN_LOG) for (const row of rows) console.log(JSON.stringify({ where, ...row }));
    for (const row of rows) {
      const key = row.kind + ' ' + row.name;
      if (row.missing) {
        missing.add(where + ' ' + key);
        continue;
      }
      if (!found.has(key) || error(row) > error(found.get(key))) found.set(key, { ...row, where });
    }
    return rows;
  }
  await page.goto(address + '/?still&tier=flat');
  // Opening each view scrolls its tab into sight. Finish that scroll before sampling either frame.
  await page.addStyleTag({ content: '.mg-tabs { scroll-behavior: auto !important; }' });
  await page.waitForFunction(() => window.moonglassDemo?.app);
  await page.evaluate(() => window.moonglassDemo.app.run('theme.grid-iron'));
  const views = await page.evaluate(() => window.moonglassDemo.app.views.list().map(view => view.id));
  const isAdd = row => row.kind.split(' ').includes('mg-tabsblock-add') && !row.missing;
  let tab;
  for (const id of ['tabs-block', ...views.filter(id => id !== 'tabs-block')]) {
    await page.evaluate(id => window.moonglassDemo.app.openView(id), id);
    await viewOpened(page);
    if (id === 'tabs-block') {
      await page.locator('.mg-tabsblock-add').first().hover();
      tab = (await check(id)).find(isAdd);
      const shift = await page.addStyleTag({ content: '.mg-tabsblock-add { box-sizing: border-box !important; padding-right: 14px !important; }' });
      const shifted = (await measure(id)).find(isAdd);
      if (process.env.SIGN_LOG) console.log(JSON.stringify({ where: "deliberate shift", ...shifted }));
      await shift.evaluate(el => el.remove());
      said(tab && shifted && Math.abs(shifted.dx - tab.dx + 7) < 1, 'detects a deliberate 7 px left shift of the tab +');
      await page.mouse.move(0, 0);
    } else await check(id);
  }
  said(tab && error(tab) < 1, 'tab + on hover, x and y offsets in px ' + (tab ? [tab.dx, tab.dy].join(', ') : 'unmeasured'));
  for (const path of ['/starter/', '/bubbles/', '/flowers/', '/templates/',
    ...['video-editor', 'image-editor', 'spreadsheet', 'content-editor', 'simulation', 'messaging', 'messaging&options=%7B%22first%22%3Afalse%2C%22pace%22%3A0%7D'].map(id => '/templates/?t=' + id + '&keep=0')]) {
    await page.goto(address + path);
    await page.waitForFunction(() => document.body.innerText.trim().length > 10);
    await viewOpened(page);
    await check(path);
  }
  const failures = [...found].filter(([, row]) => error(row) >= 1);
  for (const [key, row] of failures) console.log(row.where, key, row.dx, row.dy);
  for (const key of missing) console.log('No ink measured', key);
  said(!missing.size, missing.size + ' controls without measurable ink');
  said(views.length > 100 && found.size > 0 && !failures.length,
    failures.length + ' off centre among ' + found.size + ' sign buttons by class and label across ' + views.length + ' views and the standalone pages');
} finally {
  await browser.close();
}
process.exit(end('signs'));
