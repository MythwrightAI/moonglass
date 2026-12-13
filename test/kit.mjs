// The parts lifted from ArgoFab (decision 0023), on the demo: the tooltip (after a rest, beside its thing, inside the
// window, never a native title), the gliding Segmented (one mark gliding to the chosen choice, by keys too, at once with
// calm motion), dialogs (F1, the keyboard taken in and kept in, the sections by ↑ ↓, Esc and the scrim, the keyboard
// given back) and the slide stage (a crossfade and drift, a far jump as one move, rapid keys retargeting). The glass
// composer is test/composer.mjs's.
//
//   node test/kit.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first);
//   its shots are held to docs/shots/baseline/ (decision 0024)

import { launch, reporter } from '../src/check/browser.mjs';
import { baselines } from '../src/check/baseline.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('kit', said);
// What moves by itself in the still demo, left out of its pictures besides the canvases: the frame-cost sparkline.
const DEMO_MOVING = ['.mg-topbar .mg-spark'];
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await page.waitForSelector('.mg-rail-button');
  await page.waitForTimeout(500);

  // The tooltip: nothing before the rest, then the label and the key beside the rail button; Esc puts it away.
  const rail = page.locator('.mg-rail-button[aria-label="Commands"]');
  const box = await rail.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(200);
  const early = await page.locator('.mg-tip').count();
  await page.waitForTimeout(500);
  const tip = await page.evaluate(() => {
    const one = document.querySelector('.mg-tip');
    return one ? { text: one.querySelector('span')?.textContent, key: one.querySelector('kbd')?.textContent ?? '', side: one.dataset.side, box: one.getBoundingClientRect().toJSON() } : null;
  });
  said(early === 0 && tip?.text === 'Commands' && tip.key !== '' && tip.side === 'right' && tip.box.left > box.x + box.width, `a tip shows after a rest, beside a rail button, its key as a chip (${tip ? `${tip.text} ${tip.key}, ${tip.side}` : 'none'}; ${early} before 400 ms)`);
  await pictures.look(page, 'kit-tooltip', { clip: { x: 0, y: Math.max(0, box.y - 60), width: 420, height: 160 } });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  said((await page.locator('.mg-tip').count()) === 0, 'Esc puts the tip away');
  const titles = await page.evaluate(() => document.querySelectorAll('.mg-rail [title], .mg-tool[title], .mg-tab[title], .mg-transport [title], .mg-composer [title], .mg-pill[title]').length);
  said(titles === 0, `the kit's own parts carry no native title (${titles})`);
  const pill = page.locator('.mg-pill[data-tip]').last();
  const pillBox = await pill.boundingBox();
  await page.mouse.move(pillBox.x + pillBox.width - 2, pillBox.y + pillBox.height / 2);
  await page.waitForTimeout(700);
  const edge = await page.evaluate(() => document.querySelector('.mg-tip')?.getBoundingClientRect().toJSON() ?? null);
  said(edge && edge.right <= 1440 - 7 && edge.left >= 7, `a tip by the window's edge is kept inside it (${edge ? Math.round(edge.right) : 'none'} of 1440)`);
  await page.mouse.move(700, 500);

  // A dialog: F1 opens Help and settings with the keyboard in it; ↓ moves along its sections; Tab stays inside.
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('F1');
  await page.waitForTimeout(400);
  const opened = await page.evaluate(() => ({ open: Boolean(document.querySelector('.mg-dialog[aria-label="Help and settings"]')), inside: Boolean(document.activeElement?.closest('.mg-dialog')), on: document.activeElement?.textContent }));
  said(opened.open && opened.inside && opened.on === 'Settings', `F1 opens Help and settings with the keyboard on its first section (${opened.on})`);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(150);
  const second = await page.evaluate(() => ({ chosen: document.querySelector('.mg-dialog-section[aria-selected="true"]')?.textContent, focused: document.activeElement?.textContent, title: document.querySelector('.mg-dialog-section-title')?.textContent }));
  said(second.chosen === 'Keyboard shortcuts' && second.focused === 'Keyboard shortcuts' && second.title === 'Keyboard shortcuts', `↓ goes to the next section and shows it (${second.chosen})`);
  let stayed = true;
  for (let i = 0; i < 30; i += 1) {
    await page.keyboard.press('Tab');
    stayed &&= await page.evaluate(() => Boolean(document.activeElement?.closest('.mg-dialog')));
  }
  said(stayed, 'Tab goes round inside the dialog, never out of it');

  // The gliding Segmented, in Settings: the mark glides to the choice clicked, and follows ← → as well.
  await page.click('.mg-dialog-section:has-text("Settings")');
  await page.waitForTimeout(200);
  const glide = await page.evaluate(async () => {
    const row = document.querySelector('.mg-dialog .mg-segmented');
    const mark = row.querySelector('.mg-segmented-mark');
    const x = () => new DOMMatrixReadOnly(getComputedStyle(mark).transform).m41;
    const from = x();
    row.querySelector('[role="radio"]:nth-of-type(3)').click();
    await new Promise((done) => setTimeout(done, 110));
    const during = x();
    await new Promise((done) => setTimeout(done, 400));
    const to = x();
    const chosen = row.querySelector('[aria-checked="true"]');
    const under = chosen.getBoundingClientRect().left - row.getBoundingClientRect().left - row.clientLeft;
    return { from, during, to, under, width: mark.getBoundingClientRect().width, chosenWidth: chosen.getBoundingClientRect().width };
  });
  said(glide.during > glide.from + 1 && glide.during < glide.to - 1 && Math.abs(glide.to - glide.under) < 1 && Math.abs(glide.width - glide.chosenWidth) < 1, `the Segmented's mark glides to the choice clicked (${Math.round(glide.from)}, ${Math.round(glide.during)} on the way, ${Math.round(glide.to)})`);
  await page.focus('.mg-dialog .mg-segmented [aria-checked="true"]');
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(450);
  const keyed = await page.evaluate(() => {
    const row = document.querySelector('.mg-dialog .mg-segmented');
    const chosen = row.querySelector('[aria-checked="true"]');
    const mark = row.querySelector('.mg-segmented-mark');
    return { chosen: chosen.textContent, at: Math.abs(mark.getBoundingClientRect().left - chosen.getBoundingClientRect().left) < 1 };
  });
  said(keyed.chosen === 'Neutral' && keyed.at, `← chooses the one before, and the mark follows (${keyed.chosen})`);
  // Reduced motion, as the system says it (the demo sets the root's motion itself as its look changes).
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const calm = await page.evaluate(async () => {
    const row = document.querySelector('.mg-dialog .mg-segmented');
    row.querySelector('[role="radio"]').click();
    await new Promise((done) => setTimeout(done, 40));
    const chosen = row.querySelector('[aria-checked="true"]');
    return Math.abs(row.querySelector('.mg-segmented-mark').getBoundingClientRect().left - chosen.getBoundingClientRect().left);
  });
  said(calm < 1, `with reduced motion the mark is there at once (${calm.toFixed(1)} px off after 40 ms)`);
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  // The slide stage, in Tour: a crossfade and drift; a far jump as one move; rapid keys retarget.
  await page.click('.mg-dialog-section:has-text("Tour")');
  await page.waitForTimeout(200);
  await page.focus('.mg-dialog .mg-stage');
  const looks = () => page.evaluate(() => [...document.querySelectorAll('.mg-dialog .mg-stage-slide')].map((one) => Number(getComputedStyle(one).opacity)));
  await page.keyboard.press('ArrowRight');
  // Sampled along the way, so a frame the machine is slow to draw is not taken for no crossfade.
  let crossing = null;
  for (let i = 0; i < 14 && !crossing; i += 1) {
    const now = await looks();
    if (now[0] > 0.02 && now[0] < 0.98 && now[1] > 0.02 && now[1] < 0.98) crossing = now;
    else await page.waitForTimeout(40);
  }
  await page.waitForTimeout(700);
  const crossed = await looks();
  said(crossing && crossed[1] === 1 && crossed[0] === 0, `→ crossfades to the next slide (${crossing ? crossing.map((v) => v.toFixed(2)).join(', ') : 'never both partly shown'} on the way)`);
  await pictures.look(page, 'kit-dialog', { mask: DEMO_MOVING });
  await page.keyboard.press('Home');
  await page.waitForTimeout(700);
  await page.keyboard.press('End');
  let between = 0;
  for (let i = 0; i < 8; i += 1) {
    const now = await looks();
    between = Math.max(between, now[1], now[2]);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(300);
  said(between < 0.02 && (await looks())[3] === 1, `End is one move: the slides between are never shown (at most ${between.toFixed(2)})`);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(80);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(800);
  const settled = await looks();
  said(settled.join() === '0,0,1,0', `rapid keys retarget, and it rests on the last asked (${settled.join(', ')})`);

  // Esc closes it, and the keyboard goes back where it was; the rail's ? opens it and the scrim closes it.
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  said((await page.locator('.mg-dialog').count()) === 0, 'Esc closes the dialog');
  await page.click('.mg-rail-button[aria-label="Help and settings"]');
  await page.waitForTimeout(400);
  const byRail = await page.locator('.mg-dialog').count();
  await page.mouse.click(30, 840);
  await page.waitForTimeout(400);
  const back = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  said(byRail === 1 && (await page.locator('.mg-dialog').count()) === 0 && back === 'Help and settings', `the rail's button opens it, a click on the scrim closes it, and the keyboard goes back to the button (${back})`);
  said(errors.length === 0, `the page threw nothing${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
} finally {
  await browser.close();
}
process.exit(end('kit'));
