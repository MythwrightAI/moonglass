// A graph (decision 0032), on the demo's supply graph (Alt+L): laid out in the app's frames and then still, asking for
// no frame at rest; the arrows choosing a thing and going along its links, F framing it, a click choosing what is under
// it, Esc letting go, Enter opening; kinds turned off and words searched for; zoomed by the keys every surface has and
// still again after. Its shot, laid out the same each time, is held to a baseline.
//
//   node test/graph.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { framesAsked, launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('graph', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+l');
  await page.waitForSelector('.mg-graph-canvas');
  await page.waitForTimeout(800);
  const surface = page.locator('.mg-graph-surface');
  const chosen = async () => /^Supply: (.+?), \d+ linked$/.exec((await surface.getAttribute('aria-label')) ?? '')?.[1] ?? null;
  const count = () => page.locator('.mg-graph-count').textContent();
  const toast = () => page.evaluate(() => [...document.querySelectorAll('.mg-toast-text')].map((one) => one.textContent).at(-1) ?? null);
  const linked = (a, b) => page.evaluate(([a, b]) => {
    const graph = window.moonglassDemo.graph;
    const id = (label) => graph.nodes().find((one) => one.label === label)?.id;
    return graph.links().some((one) => (one.from === id(a) && one.to === id(b)) || (one.from === id(b) && one.to === id(a)));
  }, [a, b]);

  // Laid out and drawn, then still.
  const inked = await page.evaluate(() => {
    const canvas = document.querySelector('.mg-graph-canvas');
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let n = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) n += 1;
    return n;
  });
  said(inked > 2000 && (await count()) === '66 of 66', `the graph is laid out and drawn (${inked} pixels inked, ${await count()} shown)`);
  const rest = await framesAsked(page, 1500);
  said(rest.asked === 0, `once laid out, the graph asks for no frame (${rest.asked} in 1.5 s)`);

  // The arrows: the first chooses the thing nearest the middle, the next goes along one of its links.
  await surface.focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(100);
  const first = await chosen();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(100);
  const second = await chosen();
  said(first && second && first !== second && (await linked(first, second)), `the arrows choose a thing, then go along its links (${first} to ${second})`);

  // F frames it; a click on the middle chooses what is there; Esc lets go; a click chooses it again.
  await page.keyboard.press('f');
  await page.waitForTimeout(150);
  const box = await surface.boundingBox();
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  const letGo = await chosen();
  await page.mouse.click(middle.x, middle.y);
  await page.waitForTimeout(150);
  said(letGo === null && (await chosen()) === second, `F frames the chosen thing, Esc lets it go, a click on it chooses it again (${await chosen()})`);

  // A press that pans is no click: what it ends over is not chosen.
  await page.mouse.move(middle.x + 200, middle.y + 120);
  await page.mouse.down();
  await page.mouse.move(middle.x - 40, middle.y - 30, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(150);
  said((await chosen()) === second, `a drag pans and chooses nothing (${await chosen()} still chosen)`);

  // Enter opens it.
  await surface.focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  said(((await toast()) ?? '').startsWith(`${second}: a `), `Enter opens the chosen thing (${await toast()})`);

  // Kinds turned off, and words searched for.
  await page.locator('.mg-graph-kind', { hasText: 'car' }).click();
  await page.waitForTimeout(100);
  const noCars = await count();
  const pressed = await page.locator('.mg-graph-kind', { hasText: 'car' }).getAttribute('aria-pressed');
  await page.locator('.mg-graph-kind', { hasText: 'car' }).click();
  await page.locator('.mg-graph-search').fill('tyre');
  await page.waitForTimeout(100);
  const tyres = await count();
  await page.locator('.mg-graph-search').fill('');
  said(noCars === '36 of 66' && pressed === 'false' && tyres === '2 of 66' && (await count()) === '66 of 66', `a kind turned off hides its things (${noCars}); words find theirs (${tyres})`);

  // Zoomed by the keys every surface has, then still again.
  const ink = () => page.evaluate(() => document.querySelector('.mg-graph-canvas').toDataURL());
  await surface.focus();
  const unzoomed = await ink();
  await page.keyboard.press('=');
  await page.waitForTimeout(300);
  const zoomed = await ink();
  const after = await framesAsked(page, 1200);
  said(zoomed !== unzoomed && after.asked === 0, `= zooms in and draws it, then still again (${after.asked} frames in 1.2 s)`);

  // The shot: fitted again, one thing chosen and its links lit.
  await page.keyboard.press('0');
  await page.mouse.move(4, 400);
  await page.waitForTimeout(300);
  await pictures.look(page, 'graph-chosen', { canvases: false, mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // A look changed is drawn again in its own ink; the three looks round, back to the first. After the shot, since a
  // look's change glides.
  const before = await page.evaluate(() => document.documentElement.dataset.theme);
  const drawn = await ink();
  await page.keyboard.press('l');
  await page.waitForTimeout(300);
  const turned = await page.evaluate(() => document.documentElement.dataset.theme);
  const redrawn = await ink();
  await page.keyboard.press('l');
  await page.keyboard.press('l');
  said(turned !== before && redrawn !== drawn && (await page.evaluate(() => document.documentElement.dataset.theme)) === before, `a look changed draws the graph again in its ink (${before} to ${turned})`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} finally {
  await browser.close();
}
process.exit(end('graph'));
