// The chosen one's mark glides (decision 0047), on the demo: the dock's tab strip (the tab showing's surface), Help
// and settings' section list (the chosen section's surface and bar) and the Orders' view tabs (the underline). Each is
// one mark, put in place at once as it is first drawn, moving (its own move read: 180 ms, from the one to the next) as the next is chosen, at rest on
// the chosen one after, and at once with calm motion. In the sections the keyboard is drawn on the mark and glides
// with it by ↓, at once with reduced motion, a plain ring at flat (decision 0162).
//
//   node test/glides.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());

  /**
   * Where a row's mark is against its chosen one, now and as it moves: the chosen one is asked for by `choose`, and the
   * mark read each frame for 400 ms. Whether it was part of the way between the two, and whether it rests on the chosen.
   */
  const glide = (row, mark, choose, axis = 'box') =>
    page.evaluate(
      async ({ row, mark, choose, axis }) => {
        const list = document.querySelector(row);
        const marked = list.querySelector(mark);
        const chosen = () => list.querySelector(':scope > [aria-selected="true"]');
        const edge = (box) => (axis === 'y' ? box.top : box.left);
        const from = edge(marked.getBoundingClientRect());
        const atFirst = Math.abs(from - edge(chosen().getBoundingClientRect())) < 1;
        const idle = marked.getAnimations().length === 0;
        if (choose === 'next') {
          const all = [...list.querySelectorAll(':scope > [role="tab"]')];
          all[all.indexOf(chosen()) + 1].click();
        } else document.querySelector(choose).click();
        // The glide is read from the move itself (its time, and from where to where), not from frames a busy page may
        // draw few of as the view it shows is drawn.
        await new Promise((done) => requestAnimationFrame(done));
        const to = edge(chosen().getBoundingClientRect());
        const going = marked.getAnimations()[0];
        const keys = going?.effect?.getKeyframes() ?? [];
        const timing = going?.effect?.getTiming();
        const between = Boolean(going) && timing?.duration === 180 && keys.length === 2 && keys[0].transform !== keys[1].transform && Math.abs(to - from) > 2;
        await going?.finished.catch(() => {});
        const seen = [going?.playState];
        const box = marked.getBoundingClientRect();
        const target = chosen().getBoundingClientRect();
        const rests = axis === 'x' ? Math.abs(box.left - target.left) < 1 && Math.abs(box.width - target.width) < 1 && Math.abs(box.bottom - target.bottom) < 1 : axis === 'y' ? Math.abs(box.top - target.top) < 1 : Math.abs(box.left - target.left) < 1 && Math.abs(box.top - target.top) < 1 && Math.abs(box.width - target.width) < 1;
        return { atFirst, idle, between, rests, frames: seen.length, distance: Math.round(Math.abs(to - from)) };
      },
      { row, mark, choose, axis },
    );

  // The dock's tab strip: the tab showing's surface glides to the next.
  const tabs = await glide('[data-group="main"] .mg-tabs', '.mg-tab-mark', 'next');
  said(tabs.atFirst && tabs.idle && tabs.between && tabs.rests, `the tab strip's surface is in place at once, glides (${tabs.distance} px in 180 ms) and rests on the tab shown`);

  // Help and settings: the chosen section's surface and bar glide down.
  await page.keyboard.press('F1');
  await page.waitForSelector('.mg-dialog .mg-section-mark');
  await page.waitForTimeout(300);
  const sections = await glide('.mg-dialog-sections', '.mg-section-mark', 'next', 'y');
  said(sections.atFirst && sections.idle && sections.between && sections.rests, `the dialog's chosen section is marked at once as it opens, and its bar glides down (${sections.distance} px in 180 ms), resting on the section chosen (at once: ${sections.atFirst}, still before: ${sections.idle}, glided: ${sections.between}, rests: ${sections.rests})`);
  // By the keys (moonglass-116): the arrow moves the choice and the keyboard, and the keyboard is drawn on the mark, so
  // it glides with it; the section with the keyboard draws no ring or glow of its own.
  await page.focus('.mg-dialog-sections > [aria-selected="true"]');
  const keyed = await page.evaluate(async () => {
    const list = document.querySelector('.mg-dialog-sections');
    const mark = list.querySelector('.mg-section-mark');
    const chosen = () => list.querySelector(':scope > [aria-selected="true"]');
    const from = mark.getBoundingClientRect().top;
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    const tops = [];
    let going = null;
    for (let frame = 0; frame < 30 && (!going || going.playState === 'running'); frame += 1) {
      await new Promise((done) => requestAnimationFrame(done));
      going ??= mark.getAnimations()[0] ?? null;
      tops.push(Math.round(mark.getBoundingClientRect().top));
    }
    const to = chosen().getBoundingClientRect().top;
    // Read from the move itself (decision 0050): a busy page draws few frames of 180 ms.
    const keys = going?.effect?.getKeyframes() ?? [];
    const moved = keys.length === 2 && keys[0].transform !== keys[1].transform && Math.abs(to - from) > 2;
    const held = document.activeElement;
    const own = getComputedStyle(held);
    const after = getComputedStyle(mark, '::after');
    return {
      between: moved || tops.some((top) => top > Math.min(from, to) + 1 && top < Math.max(from, to) - 1),
      timed: going?.effect?.getTiming().duration ?? 0,
      rests: Math.abs(mark.getBoundingClientRect().top - to) < 1,
      focused: held === chosen(),
      ownRing: own.outlineColor,
      ownGlow: own.boxShadow,
      markGlow: after.boxShadow,
      markRing: `${after.outlineStyle} ${after.outlineColor}`,
      tops: tops.join(','),
    };
  });
  said(
    keyed.between && keyed.timed === 180 && keyed.rests && keyed.focused && keyed.ownRing === 'rgba(0, 0, 0, 0)' && keyed.ownGlow === 'none' && /inset/.test(keyed.markGlow) && /^solid rgba\(0, 0, 0, 0\)/.test(keyed.markRing),
    `↓ moves the choice and the keyboard; the mark glides between the two (${keyed.tops}), the keyboard drawn as a glow on it (${keyed.markGlow.slice(0, 48)}…) and none on the section (${keyed.ownRing}, ${keyed.ownGlow})`,
  );

  // With reduced motion the mark is on the next section in the next frame, the keyboard with it.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const still = await page.evaluate(async () => {
    const list = document.querySelector('.mg-dialog-sections');
    const mark = list.querySelector('.mg-section-mark');
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    return Math.abs(mark.getBoundingClientRect().top - list.querySelector(':scope > [aria-selected="true"]').getBoundingClientRect().top);
  });
  said(still < 1, `with reduced motion the mark is on the section chosen by ↑ in the next frame (${still.toFixed(1)} px off)`);
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  // At the flat tier the keyboard is a plain ring on the mark, still there.
  await page.evaluate(() => (document.documentElement.dataset.tier = 'flat'));
  const flat = await page.evaluate(() => {
    const after = getComputedStyle(document.querySelector('.mg-dialog-sections .mg-section-mark'), '::after');
    return `${after.outlineStyle} ${after.outlineWidth} ${after.outlineColor}`;
  });
  await page.evaluate(() => (document.documentElement.dataset.tier = 'full'));
  said(/^solid 2px rgb\(/.test(flat), `at the flat tier the keyboard is a plain ring on the mark (${flat})`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // The Orders' view tabs: the underline glides across.
  await page.keyboard.press('Alt+8');
  await page.waitForSelector('.mg-views-mark');
  await page.waitForTimeout(200);
  const views = await glide('.mg-view:not([hidden]) .mg-views-tabs', '.mg-views-mark', 'next', 'x');
  said(views.atFirst && views.idle && views.between && views.rests, `the view tabs' underline glides across (${views.distance} px in 180 ms) and rests along the foot of the view chosen`);

  // With calm motion it is there at once.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(100);
  const calm = await page.evaluate(async () => {
    const list = document.querySelector('[data-group="main"] .mg-tabs');
    const all = [...list.querySelectorAll(':scope > [role="tab"]')];
    all[0].click();
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    return Math.abs(list.querySelector('.mg-tab-mark').getBoundingClientRect().left - all[0].getBoundingClientRect().left);
  });
  said(calm < 1, `with calm motion the mark is on the tab chosen at once (${calm.toFixed(1)} px off two frames later)`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} finally {
  await browser.close();
}
process.exit(end('glides'));
