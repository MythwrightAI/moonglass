// The tier key's browser check, in several copies at once (a fault that shows now and then is a fault: crowd it). In
// each copy, a fresh demo in a headless Chromium (WebGL2 here, so auto is reduced):
//
// - every tier the root says is recorded from the page's first script, with when;
// - before the line's graphics are known, auto never says full (it once did, for half a second, and then dropped to
//   reduced by itself: a `t` pressed in that half second seemed to be undone);
// - `t` pressed at once, while the graphics are still opening, and again once they are known, sets full, and full holds
//   for two seconds.
//
//   node test/tiers.mjs [address] [--copies N]   the address defaults to http://127.0.0.1:7791 (./serve first); 6 copies

import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';

const args = process.argv.slice(2);
const address = args.find((one) => !one.startsWith('--') && !/^\d+$/.test(one)) ?? 'http://127.0.0.1:7791';
const copies = Number(args[args.indexOf('--copies') + 1]) || 6;
const { said, end } = reporter();

/** Every tier the root says, from the first script, with the milliseconds since the page began. */
function record() {
  window.__tiers = [];
  let last = null;
  // The root is not there yet as this runs: its first tier (the page's own markup) is noted as it is parsed in.
  const note = () => {
    const tier = document.documentElement?.dataset.tier;
    if (tier === undefined || tier === last) return;
    last = tier;
    window.__tiers.push([Math.round(performance.now()), tier]);
  };
  new MutationObserver(note).observe(document, { attributes: true, childList: true, subtree: true, attributeFilter: ['data-tier'] });
}

/** The root's tier every 50 ms for `ms` after `t` is pressed. */
async function heldAfterT(page, ms = 2000) {
  await page.keyboard.press('t');
  return page.evaluate(
    (ms) =>
      new Promise((done) => {
        const seen = [];
        const began = performance.now();
        const look = () => {
          seen.push(document.documentElement.dataset.tier);
          if (performance.now() - began < ms) setTimeout(look, 50);
          else done(seen);
        };
        look();
      }),
    ms,
  );
}

async function copy(n) {
  const browser = await launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
    page.on('pageerror', (error) => said(false, `copy ${n}: the page threw: ${error.message}`));
    await page.addInitScript(record);
    await page.goto(address);
    await page.evaluate(() => localStorage.clear());

    // `t` at once, while the line's graphics are opening.
    await page.reload();
    await page.waitForSelector('.mg-rail');
    const early = await page.evaluate(() => window.__tiers.map(([, tier]) => tier));
    const seen = await heldAfterT(page);
    const path = await waitForBadge(page, '.line-badge');
    said(!early.includes('full'), `copy ${n}: before the graphics are known, auto does not say full (${[...new Set(early)].join(', ') || 'nothing yet'})`);
    said(seen.every((one) => one === 'full'), `copy ${n}: t pressed while the graphics open sets full, and it holds 2 s (${[...new Set(seen)].join(', ')}; ${path})`);

    // `t` once the graphics are known.
    await page.reload();
    await waitForBadge(page, '.line-badge');
    const settled = await heldAfterT(page);
    const writes = await page.evaluate(() => window.__tiers);
    said(settled.every((one) => one === 'full'), `copy ${n}: t pressed once the graphics are known sets full, and it holds 2 s (${[...new Set(settled)].join(', ')})`);
    if (!settled.every((one) => one === 'full') || !seen.every((one) => one === 'full')) console.log(`copy ${n}: the root's tiers, ms since the page began: ${writes.map(([at, tier]) => `${at} ${tier}`).join(' · ')}`);
  } catch (error) {
    said(false, `copy ${n}: ${error.message.split('\n')[0]}`);
  } finally {
    await browser.close();
  }
}

await Promise.all(Array.from({ length: copies }, (_, i) => copy(i + 1)));
process.exit(end('tiers'));
