// Motion has one source an app can say (decision 0048): `app.setMotion('system' | 'on' | 'off')`. With the system asking
// for reduced motion (emulated here), the demo's menu drawer and the tab strip's mark: `system` follows it (at once),
// `on` moves anyway (the system's wish not taken in), `off` is at once whatever the system says; and the root's
// `data-motion` says the same for the style sheet.
//
//   node test/motion.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());

  /** How the menu drawer comes in (its first phase), how the tab mark moves, and what the root says, under `choice`. */
  const under = async (choice) => {
    await page.evaluate((choice) => window.moonglassDemo.app.setMotion(choice), choice);
    await page.waitForTimeout(50);
    // Read a moment after it is asked for: coming in lasts 180 ms; at once, it is shown already.
    await page.keyboard.press('Alt+g');
    await page.waitForSelector('.mg-drawer');
    const phase = await page.evaluate(() => document.querySelector('.mg-drawer').getAttribute('data-presence'));
    // Waited for as it names it (decision 0050): shown, once its 180 ms are up, however late the page's timers come.
    await page.waitForFunction(() => document.querySelector('.mg-drawer')?.getAttribute('data-presence') === 'shown', null, { timeout: 5000 }).catch(() => {});
    const after = await page.evaluate(() => document.querySelector('.mg-drawer').getAttribute('data-presence'));
    await page.evaluate(() => window.moonglassDemo.app.drawers.hide('menu'));
    await page.waitForFunction(() => !document.querySelector('.mg-drawer'), null, { timeout: 3000 });
    const glides = await page.evaluate(async () => {
      const list = document.querySelector('[data-group="main"] .mg-tabs');
      const tabs = [...list.querySelectorAll(':scope > [role="tab"]')];
      const chosen = tabs.findIndex((one) => one.getAttribute('aria-selected') === 'true');
      tabs[(chosen + 1) % tabs.length].click();
      // Read as the click's render makes it, not a frame on: under load a frame can come after the whole glide has run.
      const mark = list.querySelector('.mg-tab-mark');
      for (let i = 0; i < 20 && !mark.getAnimations().length; i += 1) await new Promise((done) => setTimeout(done, 0));
      return mark.getAnimations().length > 0;
    });
    await page.waitForTimeout(300);
    return { phase, after, glides, root: await page.evaluate(() => document.documentElement.dataset.motion) };
  };

  const system = await under('system');
  said(system.phase === 'shown' && !system.glides && system.root === 'calm', `app 'system' follows the system's reduced motion: the drawer at once (${system.phase}), the mark at once, the root calm`);
  const on = await under('on');
  said(on.phase === 'entering' && on.after === 'shown' && on.glides && on.root === 'eased', `app 'on' moves though the system asks for less: the drawer comes in (${on.phase}, then ${on.after}), the mark glides, the root eased (${on.root})`);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const off = await under('off');
  said(off.phase === 'shown' && !off.glides && off.root === 'calm', `app 'off' is at once though the system asks for nothing: the drawer (${off.phase}), the mark, the root calm`);
  const back = await under('system');
  said(back.phase === 'entering' && back.glides && back.root === 'eased', `app 'system' again follows the system, now asking for nothing: it moves (${back.phase})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} finally {
  await browser.close();
}
process.exit(end('motion'));
