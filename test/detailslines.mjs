// A text of many lines among a thing's details (moonglass-244), drawn in grid iron: none, one line and ten, each in a box as tall as
// its words and none of them cut, its name level with the first line; growing as a line is written, and at no moment shorter than
// it was; Enter a new line and nothing told, Ctrl+Enter and leaving it telling the app, the lines and the room before them kept;
// Esc putting back what it said; a refusal in a sentence with the words kept; one only read. The shots `details-lines` and
// `details-lines-light`.
//
//   node test/detailslines.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('detailslines', said);
const browser = await launch();
const box = '#check-lines';
const field = (id) => `${box} .mg-inspect-field[data-field="${id}"]`;
const near = (a, b, by = 0.6) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => {
    document.activeElement?.blur();
    document.documentElement.dataset.theme = 'grid-iron';
    const { preact, jsx, hooks, kit } = window.moonglassParts;
    const box = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'check-lines' }));
    box.style.cssText = 'position:fixed;left:100px;top:60px;width:440px;height:640px;z-index:60;box-sizing:border-box;padding:20px;background:var(--mg-panel-solid)';
    window.linesTold = [];
    const Details = () => {
      const [now, set] = hooks.useState({ name: 'Line keeper', none: '', one: 'Keeps the line running.', ten: Array.from({ length: 10 }, (_, at) => `${at + 1}. ${at === 3 ? 'Say at once what waits on paint, and for how long it has waited by then, to whoever leads the shift.' : `Look at station ${at + 1}.`}`).join('\n'), read: 'press:read\n  stations: all\nshop:read' });
      const write = (id, value) => {
        window.linesTold.push([id, value]);
        if (value.includes('forbidden')) return 'An agent may not be told that.';
        set({ ...now, [id]: value });
        return null;
      };
      return jsx.jsx(kit.Inspector, { look: 'details', onChange: write, parts: [{ title: 'Fields', fields: [
        { id: 'name', label: 'Name', value: now.name }, { id: 'none', label: 'Notes', value: now.none, kind: 'lines' }, { id: 'one', label: 'For', value: now.one, kind: 'lines' },
        { id: 'ten', label: 'Instructions', value: now.ten, kind: 'lines' }, { id: 'read', label: 'May read', value: now.read, kind: 'lines', fixed: true },
      ] }] });
    };
    preact.render(jsx.jsx(Details, {}), box);
  });
  await page.waitForSelector(`${field('ten')} textarea`);
  const laid = (id) => page.evaluate((field) => {
    const row = document.querySelector(field);
    const area = row.querySelector('textarea');
    const of = (element) => { const range = document.createRange(); range.selectNodeContents(element); return range.getClientRects()[0]; };
    const name = of(row.querySelector('.mg-inspect-label'));
    const line = parseFloat(getComputedStyle(area).lineHeight);
    const b = area.getBoundingClientRect();
    return { tall: b.height, line, whole: area.scrollHeight <= area.clientHeight + 1, level: b.top + 3 + line / 2 - (name.top + name.height / 2), wide: b.width, value: area.value };
  }, field(id));
  const [none, one, ten] = [await laid('none'), await laid('one'), await laid('ten')];
  const rows = (of) => Math.round((of.tall - 6) / of.line);
  said(near(none.tall, 25.6) && near(one.tall, 25.6) && rows(ten) >= 11 && [none, one, ten].every((each) => each.whole), `none, one line and ten stand whole, each as tall as its words (${none.tall.toFixed(1)}, ${one.tall.toFixed(1)} and ${ten.tall.toFixed(1)} px)`);
  said([none, one, ten].every((each) => Math.abs(each.level) <= 1.5), `its name is level with its first line (${[none, one, ten].map((each) => each.level.toFixed(1)).join(', ')} px off)`);
  await page.mouse.move(1190, 790);
  const shot = async (name) => pictures.look(page, name, { clip: await page.locator(box).boundingBox() });
  await shot('details-lines');
  await page.evaluate(() => document.documentElement.setAttribute('data-light', ''));
  await shot('details-lines-light');
  await page.evaluate(() => document.documentElement.removeAttribute('data-light'));

  // Written in: its height at every moment of it, as a watcher of the box is told.
  await page.evaluate((field) => {
    const area = document.querySelector(`${field} textarea`);
    window.linesTall = [];
    new ResizeObserver(() => window.linesTall.push(area.getBoundingClientRect().height)).observe(area);
  }, field('one'));
  await page.click(`${field('one')} textarea`);
  await page.keyboard.press('Control+End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('  - asks first');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  const grown = await laid('one');
  const quiet = await page.evaluate(() => window.linesTold.length);
  const talls = await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(window.linesTall)))));
  said(rows(grown) === 4 && grown.whole && quiet === 0 && talls.every((each, at) => !at || each >= talls[at - 1] - 0.1), `Enter begins a line and tells nothing, and it grows by the line, at no moment shorter (${talls.map((each) => Math.round(each)).join(', ')})`);
  await page.keyboard.press('Control+Enter');
  await page.waitForFunction(() => window.linesTold.length === 1, null, { timeout: 3000 }).catch(() => {});
  await page.keyboard.type('and waits');
  await page.click(`${field('name')} input`);
  await page.waitForFunction(() => window.linesTold.length === 2, null, { timeout: 3000 }).catch(() => {});
  const told = await page.evaluate(() => JSON.stringify(window.linesTold));
  said(told === JSON.stringify([['one', 'Keeps the line running.\n  - asks first'], ['one', 'Keeps the line running.\n  - asks first\n\nand waits']]), `Ctrl+Enter writes it, and leaving it does, its lines and the room before them kept (${told})`);
  await page.click(`${field('none')} textarea`);
  await page.keyboard.type('a word');
  await page.keyboard.press('Escape');
  const back = (await laid('none')).value;
  await page.keyboard.type('what is forbidden');
  await page.keyboard.press('Control+Enter');
  await page.waitForSelector(`${field('none')} .mg-inspect-wrong`, { timeout: 3000 }).catch(() => {});
  const no = await page.locator(`${field('none')} .mg-inspect-wrong`).textContent().catch(() => null);
  const kept = (await laid('none')).value;
  await page.keyboard.press('Escape');
  const cleared = await page.locator(`${field('none')} .mg-inspect-wrong`).count();
  said(back === '' && no === 'An agent may not be told that.' && kept === 'what is forbidden' && cleared === 0, `Esc puts back what it said, and a refusal is said under it with the words kept (${no})`);
  const reads = await page.evaluate((field) => { const one = document.querySelector(`${field} .mg-inspect-said`); return { lines: Math.round(one.getBoundingClientRect().height / parseFloat(getComputedStyle(one).lineHeight)), boxes: document.querySelectorAll(`${field} textarea`).length }; }, field('read'));
  said(reads.lines === 3 && reads.boxes === 0, `one only read has its lines and no box (${reads.lines})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('detailslines'));
