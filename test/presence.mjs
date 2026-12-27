// The presence check of the built demo, in a headless Chromium (helpers in src/check/browser.mjs): what appears goes
// through entering to shown, and what is dismissed (by Esc, a click outside, its button pressed again, Close) goes
// through leaving, still in the page, before it is taken out; each kind plays its own animation at full, a fade at
// reduced, and nothing moves at flat or with reduced motion asked of the system.
//
//   node test/presence.mjs [address]     the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const KINDS = ['pop', 'fade', 'scale', 'slide-left', 'slide-right', 'slide-up', 'slide-down'];
const ENTER = 180;
const LEAVE = 130;
const browser = await launch();
const { said, end } = reporter();

/** Starts noting each phase the first element matching `selector` goes through ('gone' when there is none). */
const watch = (page, selector) =>
  page.evaluate((selector) => {
    const began = performance.now();
    const seen = [];
    const note = () => {
      const found = document.querySelector(selector);
      const phase = found ? (found.dataset.presence ?? 'present') : 'gone';
      const kind = found ? ([...found.classList].find((one) => one.startsWith('mg-presence-')) ?? '') : '';
      const animation = found ? getComputedStyle(found).animationName : '';
      if (seen.at(-1)?.phase !== phase) seen.push({ phase, kind, animation, at: performance.now() - began });
    };
    note();
    window.__presence?.disconnect();
    window.__presence = new MutationObserver(note);
    window.__presence.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-presence', 'class'] });
    window.__seen = seen;
  }, selector);

/** Waits until the watched element settles in `phase`, and hands back the phases it went through. */
async function settled(page, phase) {
  await page.waitForFunction((phase) => window.__seen.at(-1)?.phase === phase, phase, { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(60);
  return page.evaluate(() => window.__seen);
}

const phases = (seen) => seen.map((one) => one.phase).join(' → ');
const lasted = (seen, phase) => {
  const at = seen.findIndex((one) => one.phase === phase);
  return at >= 0 && seen[at + 1] ? seen[at + 1].at - seen[at].at : null;
};

/** Holds an opening to gone → entering → shown, the entering lasting about `ms`, and a closing likewise. */
function heldMoving(seen, opening, ms, name) {
  const from = opening ? 'gone' : 'shown';
  const through = opening ? 'entering' : 'leaving';
  const to = opening ? 'shown' : 'gone';
  const took = lasted(seen, through);
  said(phases(seen) === `${from} → ${through} → ${to}` && took !== null && took >= ms * 0.8, `${name}: ${phases(seen)}, ${through} for ${took?.toFixed(0)} ms (about ${ms})`);
}

function heldInstant(seen, opening, name) {
  const want = opening ? 'gone → shown' : 'shown → gone';
  said(phases(seen) === want, `${name} at once: ${phases(seen)}`);
}

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  page.on('pageerror', (error) => said(false, `the page threw: ${error.message}`));
  await page.goto(address);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('.mg-segments');
  const tier = (one) => page.click(`.mg-segments button:has-text("${one}")`);
  await tier('full');
  await page.keyboard.press('p'); // the line paused: a quiet page, so the timings are the presence's own
  await page.keyboard.press('Alt+m');
  await page.waitForSelector('.motion-toggle');

  // Each kind at full: its own animation in, and out by its button pressed again.
  for (const kind of KINDS) {
    const sample = `[data-sample="${kind}"]`;
    await watch(page, sample);
    await page.click(`[data-kind="${kind}"]`);
    const opened = await settled(page, 'shown');
    heldMoving(opened, true, ENTER, `${kind} appears`);
    said(opened[1]?.kind === `mg-presence-${kind}` && opened[1]?.animation === `mg-presence-${kind}-in`, `${kind} enters as ${opened[1]?.kind}, playing ${opened[1]?.animation}`);
    said(opened[2]?.animation === 'none', `${kind} shown plays nothing (${opened[2]?.animation})`);
    await watch(page, sample);
    await page.click(`[data-kind="${kind}"]`);
    const closed = await settled(page, 'gone');
    heldMoving(closed, false, LEAVE, `${kind} leaves as its button is pressed again`);
    said(closed[1]?.animation === `mg-presence-${kind}-out`, `${kind} leaves playing ${closed[1]?.animation}`);
  }

  // A dialog and a drawer: dismissed by Esc, a click outside and Close, each leaving before it is taken out, and the
  // keyboard given back to what opened it.
  for (const [name, selector, dismissals] of [
    ['the dialog', '.motion-dialog', ['Escape', 'outside', 'Close']],
    ['the drawer', '.motion-drawer', ['Escape', 'outside']],
  ]) {
    for (const how of dismissals) {
      await watch(page, selector);
      await page.click(`[data-open="${name === 'the dialog' ? 'dialog' : 'drawer'}"]`);
      heldMoving(await settled(page, 'shown'), true, ENTER, `${name} appears`);
      await watch(page, selector);
      if (how === 'Escape') await page.keyboard.press('Escape');
      else if (how === 'outside') await page.mouse.click(8, 400);
      else await page.click(`${selector} button:has-text("${how}")`);
      heldMoving(await settled(page, 'gone'), false, LEAVE, `${name} leaves on ${how === 'outside' ? 'a click outside' : how}`);
      const back = await page.evaluate(() => document.activeElement?.dataset.open ?? document.activeElement?.tagName);
      said(back === (name === 'the dialog' ? 'dialog' : 'drawer'), `${name}: the keyboard is given back to its opener (${back})`);
    }
  }

  // The kit's own: the palette (Esc, a click outside), the shortcuts sheet, the list of all tabs.
  for (const how of ['Escape', 'outside']) {
    await page.focus('[data-kind="fade"]');
    await watch(page, '.mg-palette');
    await page.keyboard.press('Control+k');
    heldMoving(await settled(page, 'shown'), true, ENTER, 'the palette appears');
    await watch(page, '.mg-palette');
    if (how === 'Escape') await page.keyboard.press('Escape');
    else await page.mouse.click(8, 8);
    heldMoving(await settled(page, 'gone'), false, LEAVE, `the palette leaves on ${how === 'outside' ? 'a click outside' : how}`);
    const back = await page.evaluate(() => document.activeElement?.dataset.kind);
    said(back === 'fade', `the palette gives the keyboard back as it leaves on ${how === 'outside' ? 'a click outside' : how} (${back})`);
  }
  await page.focus('[data-kind="fade"]');
  await watch(page, '.mg-sheet');
  await page.keyboard.press('?');
  heldMoving(await settled(page, 'shown'), true, ENTER, 'the shortcuts sheet appears');
  await watch(page, '.mg-sheet');
  await page.mouse.click(8, 8);
  heldMoving(await settled(page, 'gone'), false, LEAVE, 'the shortcuts sheet leaves on a click outside');
  const all = page.locator('[data-group="main"] .mg-tabs-all-button, .mg-tabs-all-button').first();
  if (await all.count()) {
    await watch(page, '.mg-tabs-menu');
    await all.click();
    heldMoving(await settled(page, 'shown'), true, ENTER, 'the list of all tabs appears');
    await watch(page, '.mg-tabs-menu');
    await page.keyboard.press('Escape');
    heldMoving(await settled(page, 'gone'), false, LEAVE, 'the list of all tabs leaves on Escape');
  } else said(false, 'the list of all tabs has a button to open it');

  // Reduced: every kind is a shorter fade.
  await tier('reduced');
  await watch(page, '[data-sample="pop"]');
  await page.click('[data-kind="pop"]');
  const faded = await settled(page, 'shown');
  heldMoving(faded, true, Math.round(ENTER * 0.75), 'at reduced, pop appears');
  said(faded[1]?.kind === 'mg-presence-fade', `at reduced, pop enters as a fade (${faded[1]?.kind})`);
  await watch(page, '[data-sample="pop"]');
  await page.click('[data-kind="pop"]');
  heldMoving(await settled(page, 'gone'), false, Math.round(LEAVE * 0.75), 'at reduced, pop leaves');

  // Flat: nothing moves.
  await tier('flat');
  await watch(page, '[data-sample="slide-left"]');
  await page.click('[data-kind="slide-left"]');
  heldInstant(await settled(page, 'shown'), true, 'at flat, slide-left appears');
  await watch(page, '[data-sample="slide-left"]');
  await page.click('[data-kind="slide-left"]');
  heldInstant(await settled(page, 'gone'), false, 'at flat, slide-left leaves');

  // Reduced motion asked of the system, at full: everything appears and leaves at once.
  await tier('full');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => document.documentElement.dataset.motion === 'calm');
  for (const kind of ['pop', 'slide-up']) {
    await watch(page, `[data-sample="${kind}"]`);
    await page.click(`[data-kind="${kind}"]`);
    heldInstant(await settled(page, 'shown'), true, `with reduced motion, ${kind} appears`);
    await watch(page, `[data-sample="${kind}"]`);
    await page.click(`[data-kind="${kind}"]`);
    heldInstant(await settled(page, 'gone'), false, `with reduced motion, ${kind} leaves`);
  }
  await page.click('[data-open="dialog"]');
  await watch(page, '.motion-dialog');
  await page.keyboard.press('Escape');
  heldInstant(await settled(page, 'gone'), false, 'with reduced motion, the dialog leaves on Escape');
  await page.focus('[data-kind="fade"]');
  await watch(page, '.mg-palette');
  await page.keyboard.press('Control+k');
  heldInstant(await settled(page, 'shown'), true, 'with reduced motion, the palette appears');
  await watch(page, '.mg-palette');
  await page.keyboard.press('Escape');
  heldInstant(await settled(page, 'gone'), false, 'with reduced motion, the palette leaves');
} finally {
  await browser.close();
}
process.exit(end('presence check'));
