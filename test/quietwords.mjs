// The Quiet words in grid iron, each as Mythwright says it: who is typing as a line of its own (gap 206), 16 px tall
// whether or not anybody types, the words at 11.5 px in the dim ink after three dots that swell in turn (still where
// less motion is asked for); a log with nothing in it said as a page says it is empty (gap 207), bold at 14 px on 20.3
// in the sans, centred; the look's settings as a section's lines (gaps 209 and 216), each name in small capitals at
// 11.5 px on 16.675 and 600 in the faint ink, 64 px wide beside its choices, 24 px tall in a 30 px row, chosen by a
// press and by the arrows. Its shot `quiet-words`.
//
//   node test/quietwords.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('quietwords', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-smallparts';
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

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
  await palette('Open view: Quiet words');
  await viewOpened(page);
  await page.waitForSelector(`${view} [data-part="typing"] .mg-typing[data-typing]`);
  // The view gives the keyboard to what it holds a frame or so after it opens: let that come, then let it go.
  await page.waitForFunction(() => document.querySelector('.mg-view:not([hidden])')?.contains(document.activeElement), null, { timeout: 1000 }).catch(() => {});
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.evaluate(() => document.activeElement?.blur());

  const measure = () =>
    page.evaluate((view) => {
      const ink = (value) => {
        const probe = document.createElement('span');
        probe.style.color = value;
        document.body.append(probe);
        const said = getComputedStyle(probe).color;
        probe.remove();
        return said;
      };
      const of = (one) => {
        const b = one.getBoundingClientRect();
        const s = getComputedStyle(one);
        return { top: b.top, left: b.left, width: b.width, height: b.height, size: s.fontSize, line: s.lineHeight, weight: s.fontWeight, colour: s.color, upper: s.textTransform, family: s.fontFamily, align: s.textAlign };
      };
      const typing = document.querySelector(`${view} [data-part="typing"] .mg-typing`);
      const dots = [...typing.querySelectorAll('.mg-typing-dots i')];
      const empty = document.querySelector(`${view} [data-part="log"] .mg-log-empty`);
      const lines = document.querySelector(`${view} [data-part="log"] .mg-log-lines`);
      const rows = [...document.querySelectorAll(`${view} [data-part="looks"] .mg-look-row`)];
      return {
        dim: ink('var(--mg-dim)'),
        faint: ink('var(--mg-faint)'),
        sans: (() => {
          const probe = document.createElement('span');
          probe.style.fontFamily = 'var(--mg-font)';
          document.body.append(probe);
          const said = getComputedStyle(probe).fontFamily;
          probe.remove();
          return said;
        })(),
        typing: { ...of(typing), text: typing.textContent, dots: dots.length, moving: dots.map((one) => getComputedStyle(one).animationName) },
        empty: { ...of(empty), text: empty.textContent, pad: getComputedStyle(empty).paddingTop },
        lines: of(lines),
        rows: rows.map((row) => ({ label: of(row.querySelector('.mg-look-label')), choices: of(row.querySelector('.mg-segmented')), choice: of(row.querySelector('.mg-segmented button')) })),
      };
    }, view);

  const at = await measure();
  const t = at.typing;
  said(t.size === '11.5px' && t.line === '16px' && near(t.height, 16) && t.text === 'Quarry Hand is typing…', `who is typing at ${t.size} on ${t.line}, the line ${t.height} px tall ("${t.text}")`);
  said(t.colour === at.dim && t.dots === 3 && t.moving.every((one) => one === 'none'), `in the dim ink after ${t.dots} dots, still where less motion is asked for (${t.moving.join(', ')})`);
  const e = at.empty;
  said(e.size === '14px' && e.line === '20.3px' && e.weight === '700' && e.family === at.sans && e.align === 'center' && e.text === 'Nothing was written', `a log with nothing in it says "${e.text}" bold (${e.weight}) at ${e.size} on ${e.line} in the sans, centred`);
  said(e.pad === '48px' && near(e.top - at.lines.top, 1 + 10, 1), `its words ${e.pad} down from the top of the log's room`);
  const r = at.rows;
  said(r.length === 5 && r.every((one) => one.label.size === '11.5px' && one.label.line === '16.675px' && one.label.weight === '600' && one.label.upper === 'uppercase' && one.label.colour === at.faint), `the look's ${r.length} names in small capitals at ${r[0].label.size} on ${r[0].label.line}, ${r[0].label.weight}, in the faint ink`);
  said(r.every((one) => near(one.label.width, 64) && one.choices.left > one.label.left + 64 && near(one.choices.top + one.choices.height / 2, one.label.top + one.label.height / 2, 1)), `each ${r[0].label.width} px wide beside its choices`);
  said(r.every((one) => near(one.choice.height, 24) && near(one.choices.height, 30)), `the choices ${r[0].choice.height} px tall in a ${r[0].choices.height} px row`);

  const b = await page.locator(view).boundingBox();
  await page.mouse.move(1590, 990);
  await pictures.look(page, 'quiet-words', { clip: { x: Math.floor(b.x), y: Math.floor(b.y), width: Math.min(800, Math.ceil(b.width)), height: 520 } });

  // Nobody typing: the line keeps its room, so the message under it does not move.
  const under = async () => page.evaluate((view) => document.querySelectorAll(`${view} .demo-quiet-message`)[1].getBoundingClientRect().top, view);
  const before = await under();
  await page.click(`${view} [data-part="typing"] button:text-is("Stop writing")`);
  await page.waitForSelector(`${view} [data-part="typing"] .mg-typing:not([data-typing])`);
  const quiet = await measure();
  const after = await under();
  said(near(quiet.typing.height, 16) && quiet.typing.text === '' && quiet.typing.dots === 0 && near(after, before, 0.01), `with nobody typing the line is still ${quiet.typing.height} px and empty, the message under it where it was`);

  // A choice by a press, and another by the arrows.
  const light = `${view} [data-part="looks"] .mg-look-row >> nth=0`;
  await page.click(`${light} >> button:text-is("Light")`);
  await page.waitForFunction((view) => document.querySelector(`${view} [data-part="looks"] .mg-look-row [aria-checked="true"]`)?.textContent === 'Light', view, { timeout: 5000 }).catch(() => {});
  const pressed = await page.evaluate((view) => document.querySelector(`${view} [data-part="looks"] .mg-look-row [aria-checked="true"]`)?.textContent, view);
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction((view) => document.querySelector(`${view} [data-part="looks"] .mg-look-row [aria-checked="true"]`)?.textContent === 'Follow the system', view, { timeout: 5000 });
  said(pressed === 'Light', `a choice taken by a press (${pressed}), the next by the arrows (Follow the system)`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('quietwords'));
