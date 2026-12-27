// Dense timeline geometry through wheel reversals. Run after ./serve with node test/timelinezoom.mjs.
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';
const address = await ownPage();
const browser = await launch();
const MACHINE = '[data-timeline="machine"]';
const { said, end } = reporter();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('timelines'));
  await page.waitForSelector('[data-timeline="day"] [data-clip="a"]');
  await viewOpened(page, { letGo: true });
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.locator(`${MACHINE} .mg-timeline-area`).focus();
  await page.keyboard.press('0');
  await frame();
  const result = await page.evaluate(async machine => {
    const area = document.querySelector(machine + ' .mg-timeline-area');
    const spans = () => [...area.querySelectorAll('[data-clip]')];
    const fit = new Map(spans().map(el => [el.dataset.clip, el.getBoundingClientRect().x]));
    let writes = 0, labels = 0, error = 0, level = 0;
    const observer = new MutationObserver(records => writes += records.length);
    observer.observe(area, { subtree: true, attributes: true, attributeFilter: ['style'] });
    for (const step of [1, -1, 1, 1, 1, 1, 1, 1, -1, 1, -1, -1, -1, -1, -1, -1]) {
      level += step;
      area.dispatchEvent(new WheelEvent('wheel', { deltaY: -120 * step, ctrlKey: true, clientX: 700, bubbles: true, cancelable: true }));
      await new Promise(done => requestAnimationFrame(() => setTimeout(done, 0)));
      const left = area.getBoundingClientRect().left;
      const present = new Set();
      const x = id => 700 + (fit.get(id) - 700) * Math.exp(level * .264);
      for (const el of spans()) {
        const id = el.dataset.clip;
        present.add(id);
        const box = el.getBoundingClientRect();
        error = Math.max(error, Math.abs(box.x - x(id)));
        const next = id.replace(/\d+$/, n => String(Number(n) + 1));
        if (fit.has(next)) error = Math.max(error, Math.abs(box.width - Math.max(2, x(next) - x(id))));
        const label = el.querySelector('.mg-timeline-says');
        if (label) {
          labels++;
          if (Math.abs(label.getBoundingClientRect().width - label.offsetWidth) > .51) throw Error('Label stretched');
        }
      }
      for (const id of fit.keys()) {
        const next = id.replace(/\d+$/, n => String(Number(n) + 1));
        if (fit.has(next) && x(next) > left + .1 && x(id) < left + area.clientWidth - .1 && !present.has(id)) throw Error('Missing ' + id);
      }
    }
    observer.disconnect();
    return { writes, labels, error, final: spans().length };
  }, MACHINE);
  said(result.writes < 2160, 'fewer retained style writes across reversals than spans in one fit ' + JSON.stringify(result));
  said(result.labels && result.error < .2 && result.final === 2160 && !errors.length, 'labels, edges, anchor and final fit');
} finally {
  await browser.close();
}
process.exit(end("timeline zoom"));
