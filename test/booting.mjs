// The demo's loading screen (gap 147), as Mythwright's client's: in the page before any script runs, over everything on
// the page's ground with the mark 36 px in the faint ink, unseen for the first 400 ms then come; its three lines under
// the mark one at a time; once the first view is drawn whole, a fade of at most 300 ms that takes no press, then gone
// with its sheet; with no `?booting`, nothing of it at all. The shot `booting-screen`.
//
//   node test/booting.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('booting', said);
const browser = await launch();
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?booting=hold&tier=full`, { waitUntil: 'commit' });
  await page.waitForSelector('#mg-booting', { state: 'attached' });
  const first = await page.evaluate(() => Number(getComputedStyle(document.getElementById('mg-booting')).opacity));
  said(first < 0.05, `unseen as the page begins (${first})`);
  await page.waitForFunction(() => Number(getComputedStyle(document.getElementById('mg-booting')).opacity) > 0.99, null, { timeout: 5000 });
  await waitForBadge(page, '.line-badge');
  const shown = await page.evaluate(() => {
    const screen = document.getElementById('mg-booting');
    const s = getComputedStyle(screen);
    const mark = screen.querySelector('svg').getBoundingClientRect();
    const probe = document.createElement('span');
    document.body.append(probe);
    const ink = (name) => ((probe.style.color = `var(${name})`), getComputedStyle(probe).color);
    const inks = { faint: ink('--mg-faint'), bg: ink('--mg-bg') };
    probe.remove();
    const spans = [...screen.querySelectorAll('.mg-booting-lines > span')];
    return {
      box: screen.getBoundingClientRect().toJSON(),
      position: s.position,
      z: s.zIndex,
      ground: s.backgroundColor,
      colour: s.color,
      inks,
      mark: { width: mark.width, height: mark.height, centre: mark.left + mark.width / 2, middle: mark.top + mark.height / 2 },
      lines: spans.map((one) => Number(getComputedStyle(one).opacity)),
      top: document.elementFromPoint(600, 400) === screen || screen.contains(document.elementFromPoint(600, 400)),
    };
  });
  said(shown.position === 'fixed' && shown.box.width === 1200 && shown.box.height === 800 && shown.z === '80' && shown.top, `over everything (${shown.box.width} by ${shown.box.height}, z ${shown.z}), taking the presses`);
  said(shown.ground === shown.inks.bg && shown.colour === shown.inks.faint, `on the page's ground (${shown.ground}) in the faint ink`);
  said(near(shown.mark.width, 36) && near(shown.mark.height, 36) && near(shown.mark.centre, 600, 1), `the mark ${shown.mark.width} px at the middle`);
  said(shown.lines.filter((one) => one > 0.5).length === 1, `its lines one at a time (${shown.lines.map((one) => one.toFixed(2)).join(', ')})`);
  await pictures.look(page, 'booting-screen', { clip: { x: 450, y: 300, width: 300, height: 200 }, mask: ['.mg-booting-lines'] });

  const t0 = await page.evaluate(() => (window.moonglassDemo.booted(), performance.now()));
  const going = await page.evaluate(() => [getComputedStyle(document.getElementById('mg-booting') ?? document.body).pointerEvents, document.getElementById('mg-booting')?.classList.contains('mg-booting-going')]);
  said(going[0] === 'none' && going[1], 'going, it takes no press');
  await page.waitForSelector('#mg-booting', { state: 'detached', timeout: 3000 });
  const took = (await page.evaluate(() => performance.now())) - t0;
  said(took < 1000 && (await page.locator('#mg-booting-lines-sheet').count()) === 0, `gone with its sheet after a fade (${Math.round(took)} ms)`);

  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  said((await page.locator('#mg-booting, #mg-booting-lines-sheet').count()) === 0, 'with no ?booting, nothing of it');
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('booting'));
