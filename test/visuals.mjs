// The Visuals page (moonglass-109 to 111 and 114, gaps 290 to 292 and 295): a visual of the older tongue played from
// here by FramedPlayer, play, pause and a seek told it in its tongue and its time heard back, framed from its HTML under
// the content policy the app gave; a mockup's page let send its form and open a dialog, still of no origin; and a
// visual's sketch, its plan's sentences as a skeleton and then what is written so far in a frame that runs no script.
// Heard though the page listens late, said hello again until it answers. The shot `visual-sketch`.
//
//   node test/visuals.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('visuals', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-visuals';

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const dialogs = [];
  page.on('dialog', (dialog) => (dialogs.push(dialog.message()), dialog.accept()));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette-field');
  await page.keyboard.type('Open view: Visuals');
  await page.waitForFunction(() => document.querySelector('.mg-palette:not([data-presence="leaving"]) .mg-palette-list [aria-selected="true"] span')?.textContent === 'Open view: Visuals', null, { timeout: 5000 });
  await page.keyboard.press('Enter');
  await viewOpened(page);
  await page.waitForSelector(`${view} [data-part="older"] iframe`);
  const older = `${view} [data-part="older"]`;

  // The older tongue: heard, its bar under it, and asked in its own words.
  const bar = await page.waitForSelector(`${older} .mg-framed-player[data-played] .mg-transport`, { timeout: 5000 }).then(() => true, () => false);
  said(bar, 'a visual of the older tongue is heard, and its transport bar drawn under it');
  const inFrame = async (selector) => {
    const handle = await page.$(`${older} iframe`);
    const frame = await handle.contentFrame();
    return frame.locator(selector).textContent();
  };
  await page.click(`${older} .mg-transport [aria-label^="Play"]`);
  let playing = false;
  for (const ending = Date.now() + 3000; Date.now() < ending && !playing; await page.waitForTimeout(50)) playing = (await inFrame('#said')).startsWith('Playing');
  const asPlaying = await page.locator(`${older} .mg-transport [aria-label^="Pause"]`).count();
  await page.click(`${older} .mg-transport [aria-label^="Pause"]`);
  let paused = false;
  for (const ending = Date.now() + 3000; Date.now() < ending && !paused; await page.waitForTimeout(50)) paused = (await inFrame('#said')).startsWith('Paused');
  said(playing && asPlaying === 1 && paused, `Play and Pause are told it as { visual: 'play' } and 'pause', the bar following what it says back (${await inFrame('#said')})`);
  const policy = await page.locator(`${older} iframe`).getAttribute('srcdoc');
  said(policy.includes('http://127.0.0.1:9/lib/') && (await page.locator(`${older} iframe`).getAttribute('sandbox')) === 'allow-scripts', 'framed from its HTML under the policy the app gave, the library it names let in, scripts alone');

  // The mockup: its form sent and its dialog opened, of no origin still.
  const mockup = await (await page.$(`${view} [data-part="mockup"] iframe`)).contentFrame();
  const sandbox = await page.locator(`${view} [data-part="mockup"] iframe`).getAttribute('sandbox');
  await mockup.click('#form button');
  let sent = false;
  for (const ending = Date.now() + 3000; Date.now() < ending && !sent; await page.waitForTimeout(50)) sent = (await mockup.locator('#said').textContent()) === 'Sent';
  await mockup.click('#ask');
  let asked = false;
  for (const ending = Date.now() + 3000; Date.now() < ending && !asked; await page.waitForTimeout(50)) asked = dialogs.includes('Sure?');
  const origin = await mockup.evaluate(() => window.origin);
  said(sandbox === 'allow-scripts allow-forms allow-modals' && sent && asked && origin === 'null', `a mockup let send its form and open a dialog (${sandbox}), of no origin still (${origin})`);

  // The sketch: the plan's sentences, then what is written, with no script run.
  const lines = await page.locator(`${view} [data-part="sketch"] .mg-sketch-skeleton li`).allTextContents();
  const box = await page.locator(`${view} [data-part="sketch"] .mg-sketch`).boundingBox();
  const edge = await page.locator(`${view} [data-part="sketch"] .mg-sketch`).evaluate((one) => getComputedStyle(one).borderTopStyle);
  said(lines.length === 3 && lines[0] === 'Cars come in at the left.' && Math.abs(box.width / box.height - 4 / 3) < 0.02 && edge === 'dashed', `a sketch: the plan's sentences a box each (${lines.length}), 4 by 3 (${box.width.toFixed(1)} by ${box.height.toFixed(1)}) in a dashed edge`);
  await page.mouse.move(1270, 890);
  await page.locator(`${view} [data-part="sketch"] .mg-sketch`).scrollIntoViewIfNeeded();
  const shot = await page.locator(`${view} [data-part="sketch"] .mg-sketch`).boundingBox();
  await pictures.look(page, 'visual-sketch', { clip: { x: Math.floor(shot.x) - 4, y: Math.floor(shot.y) - 4, width: Math.ceil(shot.width) + 8, height: Math.ceil(shot.height) + 8 } });
  await page.click(`${view} [data-part="sketch"] button`);
  await page.waitForSelector(`${view} [data-part="sketch"] .mg-sketch-frame`);
  const sketchSandbox = await page.locator(`${view} [data-part="sketch"] .mg-sketch-frame`).getAttribute('sandbox');
  const written = await (await page.$(`${view} [data-part="sketch"] .mg-sketch-frame`)).contentFrame();
  await written.waitForSelector('h3');
  const ran = (await written.locator('#ran').count()) > 0;
  said(sketchSandbox === '' && !ran, `what is written so far drawn in a frame that runs no script (sandbox "${sketchSandbox}", ran: ${ran})`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);

  // Heard though the page's listeners come late (moonglass-176): every listener of messages added 300 ms after it is asked
  // for, as an effect run after paint on a loaded machine, after the frame has said its state and answered the first hello.
  const late = await browser.newPage({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark' });
  try {
    await late.goto(`${address}/?still&tier=full`);
    await waitForBadge(late, '.line-badge');
    await late.evaluate(() => {
      const add = window.addEventListener.bind(window);
      window.addEventListener = (kind, ...rest) => (kind === 'message' ? setTimeout(() => add(kind, ...rest), 300) : add(kind, ...rest));
    });
    await late.evaluate(() => window.moonglassDemo.app.openView('visuals'));
    await late.waitForSelector(`${view} [data-part="older"] iframe`);
    const lateBar = await late.waitForSelector(`${view} [data-part="older"] .mg-framed-player[data-played] .mg-transport`, { timeout: 8000 }).then(() => true, () => false);
    said(lateBar, 'a visual is heard though the page listens only after the frame has loaded and spoken: it is said hello again until it answers');
  } finally {
    await late.close();
  }
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('visuals'));
