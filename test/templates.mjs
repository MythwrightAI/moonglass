// The editor templates' check, in a headless Chromium (helpers in src/check/browser.mjs). For each template: it
// opens with no error, every command has keys or is palette-only, its main interactions work by key and by pointer,
// the menus open and close, a panel hides and shows by its key, the layout reads back and is put back, and it is fine
// at the flat tier. With --shots it writes each at 1440×900 into docs/shots/ (look at them, and commit them).
//
//   node test/templates.mjs [address] [--shots]     the address defaults to http://127.0.0.1:7791 (./serve first)

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { framesAsked, launch, reporter, unreachable } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const shooting = process.argv.includes('--shots');
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'shots');
const browser = await launch();
const { said, end } = reporter();

async function open(id) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/templates/?t=${id}&keep=0`);
  await page.waitForSelector('.tpl');
  await page.waitForTimeout(500);
  return { page, errors };
}

/** What every template is held to: no error, keys for every command, menus, a panel's key, the layout, flat. */
async function common(page, errors, id, panel) {
  const missing = await unreachable(page);
  said(missing.length === 0, `${id}: every command has keys or is palette-only${missing.length ? `: ${missing.join(', ')}` : ''}`);
  await page.click('.tpl-menu-name:has-text("Edit")');
  await page.waitForTimeout(250);
  const items = await page.locator('.tpl-menu-list [role^="menuitem"]').count();
  await page.keyboard.press('ArrowDown');
  const focused = await page.evaluate(() => document.activeElement?.classList.contains('tpl-menu-item'));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const gone = await page.locator('.tpl-menu-list').count();
  said(items > 2 && focused && gone === 0, `${id}: the Edit menu lists its commands (${items}), the arrows move in it and Esc closes it`);

  const handle = 'window.moonglassTemplate';
  const shown = () => page.evaluate((view) => Boolean(document.querySelector(`[data-view="${view}"]`)), panel.id);
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press(`Alt+${panel.key}`);
  await page.waitForTimeout(250);
  const hidden = !(await shown());
  const layout = await page.evaluate(`JSON.stringify(${handle}.layout())`);
  await page.keyboard.press(`Alt+${panel.key}`);
  await page.waitForTimeout(250);
  said(hidden && (await shown()), `${id}: Alt+${panel.key} hides ${panel.id} and shows it again`);
  await page.evaluate(`${handle}.apply(${JSON.stringify(layout)})`);
  await page.waitForTimeout(250);
  const back = await page.evaluate(`JSON.stringify(${handle}.layout())`);
  said(!(await shown()) && back === layout, `${id}: a layout read with layout() is put back with apply() as it was`);
  const refused = await page.evaluate(`(() => { try { ${handle}.apply({ template: 'other', dock: {} }); return ''; } catch (error) { return error.message; } })()`);
  said(/template "other"/.test(refused), `${id}: a layout of another template is refused with a sentence ("${refused}")`);
  await page.evaluate(`${handle}.reset()`);

  await page.keyboard.press('Alt+t');
  await page.waitForTimeout(200);
  const tier = await page.evaluate(() => document.documentElement.dataset.tier);
  said(tier === 'flat', `${id}: Alt+T moves the look from reduced to flat (${tier})`);
  await page.waitForTimeout(300);
  if (shooting) {
    // The word Alt+T says is let go before the shot.
    await page.waitForSelector('.tpl-said', { state: 'detached', timeout: 5000 }).catch(() => {});
    await page.screenshot({ path: join(out, `template-${panel.shot}-flat.png`) });
  }
  await page.keyboard.press('Alt+t');
  await page.keyboard.press('Alt+t');
  await page.keyboard.press('?');
  await page.waitForTimeout(250);
  const sheet = await page.locator('.mg-sheet-group h3').count();
  await page.keyboard.press('Escape');
  said(sheet >= 2, `${id}: ? opens the shortcuts sheet (${sheet} groups)`);
  await page.mouse.move(2, 890);
  await page.waitForTimeout(600);
  const still = await framesAsked(page, 1200);
  said(still.asked === 0, `${id}: at rest it asks for no frame (${still.asked} in 1.2 s)`);
  said(errors.length === 0, `${id}: the page threw nothing${errors.length ? `: ${errors.join(' | ')}` : ''}`);
}

const clipCount = (page) => page.locator('.vt-clip').count();
const box = (page, selector) => page.locator(selector).first().boundingBox();

async function video() {
  const { page, errors } = await open('video-editor');
  if (shooting) await page.screenshot({ path: join(out, 'template-video-editor.png') });
  const clips = await clipCount(page);
  const harbour = await box(page, '.vt-clip:has-text("Harbour wide")');
  await page.mouse.click(harbour.x + harbour.width / 2, harbour.y + harbour.height / 2);
  await page.waitForTimeout(200);
  const named = await page.locator('[data-view="inspector"] .mg-prop-text input, [data-view="inspector"] input').first().inputValue().catch(() => '');
  said(named === 'Harbour wide', `video: a click on a clip selects it, and the inspector shows it ("${named}")`);
  await page.keyboard.press('s');
  await page.waitForTimeout(200);
  const split = await clipCount(page);
  said(split === clips + 1, `video: S splits the selected clip at the playhead (${clips} clips, then ${split})`);
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  said((await clipCount(page)) === clips, 'video: Ctrl+Z undoes the split');

  // A drag moves a clip; a drag on its edge trims it; free mode never lays one over another.
  const bars = await box(page, '.vt-clip:has-text("Bars and tone")');
  await page.mouse.move(bars.x + bars.width / 2, bars.y + bars.height / 2);
  await page.mouse.down();
  await page.mouse.move(bars.x + bars.width / 2 - 40, bars.y + bars.height / 2, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  const shifted = await box(page, '.vt-clip:has-text("Bars and tone")');
  said(Math.abs(shifted.x - bars.x + 40) < 12, `video: a clip follows a drag (${Math.round(shifted.x - bars.x)} px)`);
  const moved = await box(page, '.vt-clip:has-text("Surf close")');
  await page.mouse.move(moved.x + moved.width - 2, moved.y + moved.height / 2);
  await page.mouse.down();
  await page.mouse.move(moved.x + moved.width - 60, moved.y + moved.height / 2, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  const trimmed = await box(page, '.vt-clip:has-text("Surf close")');
  said(trimmed.width < moved.width - 40 && Math.abs(trimmed.x - moved.x) < 2, `video: a drag on a clip's end trims it (${Math.round(moved.width)} px, then ${Math.round(trimmed.width)})`);
  const surf = await box(page, '.vt-clip:has-text("Surf close")');
  await page.mouse.move(surf.x + surf.width / 2, surf.y + surf.height / 2);
  await page.mouse.down();
  await page.mouse.move(surf.x - 200, surf.y + surf.height / 2, { steps: 6 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await page.waitForTimeout(200);
  const kept = await box(page, '.vt-clip:has-text("Surf close")');
  said(Math.abs(kept.x - surf.x) < 1, 'video: Esc calls a drag off and the clip goes back');

  // Ripple: deleting closes the gap.
  await page.keyboard.press('r');
  await page.waitForTimeout(150);
  const ripple = await page.locator('.vt-foot [role="radio"][aria-checked="true"]').textContent();
  const aurora = await box(page, '.vt-clip:has-text("Aurora drift")');
  await page.mouse.click(harbour.x + harbour.width / 2, harbour.y + harbour.height / 2);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(200);
  const after = await box(page, '.vt-clip:has-text("Aurora drift")');
  said(ripple === 'Ripple' && after.x < aurora.x - 100, `video: R turns ripple on, and a delete closes the gap (Aurora drift moves ${Math.round(after.x - aurora.x)} px)`);
  await page.keyboard.press('Control+z');
  await page.keyboard.press('r');

  // Zoom with the standard keys, in the timeline.
  const before = await page.locator('.vt-zoom').textContent();
  const area = await box(page, '.vt-area');
  await page.mouse.click(area.x + 600, area.y + area.height - 6);
  await page.keyboard.press('=');
  await page.waitForTimeout(150);
  const zoomed = await page.locator('.vt-zoom').textContent();
  said(parseInt(zoomed) > parseInt(before), `video: = zooms the timeline in (${before}, then ${zoomed})`);
  await page.keyboard.press('0');
  await page.waitForTimeout(150);

  // Playback: Space plays, the timecode moves, Space stops.
  const tc = await page.locator('[data-timecode]').textContent();
  await page.keyboard.press('Space');
  await page.waitForTimeout(700);
  await page.keyboard.press('Space');
  const played = await page.locator('[data-timecode]').textContent();
  said(played !== tc, `video: Space plays and stops (${tc}, then ${played})`);

  // The media library: Enter puts the chosen item on the timeline at the playhead.
  const count = await clipCount(page);
  await page.click('.vm-tile:has-text("Leader")');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  said((await clipCount(page)) === count + 1, 'video: Enter on a media tile puts it on the timeline');
  await common(page, errors, 'video', { id: 'meters', key: 6, shot: 'video-editor' });
  await page.close();
}

async function image() {
  const { page, errors } = await open('image-editor');
  if (shooting) await page.screenshot({ path: join(out, 'template-image-editor.png') });
  const host = await box(page, '.ic-host');
  const pixel = (x, y) => page.evaluate(([x, y]) => [...document.querySelector('.ic-canvas').getContext('2d').getImageData(x, y, 1, 1).data].slice(0, 3), [x, y]);
  // Paint a stroke with the brush.
  const at = { x: Math.round(host.width * 0.3), y: Math.round(host.height * 0.25) };
  const was = await pixel(at.x + 30, at.y);
  await page.mouse.move(host.x + at.x, host.y + at.y);
  await page.mouse.down();
  await page.mouse.move(host.x + at.x + 60, host.y + at.y, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(250);
  const painted = await pixel(at.x + 30, at.y);
  said(painted.join() !== was.join(), `image: the brush paints on the canvas (${was} became ${painted})`);
  await page.click('[role="tab"]:has-text("History")');
  await page.waitForTimeout(150);
  const steps = await page.locator('.ih-step').allTextContents();
  said(steps.at(-1) === 'Brush', `image: the stroke is a step in History (${steps.join(', ')})`);
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(250);
  said((await pixel(at.x + 30, at.y)).join() === was.join(), 'image: Ctrl+Z takes the stroke away');

  // An adjustment changes the picture.
  const centre = await pixel(Math.round(host.width / 2), Math.round(host.height / 2));
  const slider = page.locator('[data-view="adjustments"] input[type="range"]').first();
  await slider.focus();
  for (let i = 0; i < 12; i += 1) await slider.press('ArrowRight');
  await page.waitForTimeout(300);
  const brighter = await pixel(Math.round(host.width / 2), Math.round(host.height / 2));
  said(brighter[0] + brighter[1] + brighter[2] > centre[0] + centre[1] + centre[2] + 20, `image: Exposure brightens the picture (${centre} became ${brighter})`);
  await page.keyboard.press('Alt+r');

  // Layers: select the one below, move it up, hide it.
  await page.click('[role="tab"]:has-text("Layers")');
  await page.click('.il-row:has-text("Harbour")');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+]');
  await page.waitForTimeout(150);
  const order = await page.locator('.il-row .il-name').allTextContents();
  said(order.indexOf('Harbour') < order.indexOf('Lighthouse'), `image: Ctrl+] moves the layer up (${order.join(', ')})`);
  await page.click('.il-row:has-text("Harbour") .il-eye');
  await page.waitForTimeout(150);
  said((await page.locator('.il-row:has-text("Harbour") .il-eye').getAttribute('aria-pressed')) === 'false', 'image: the eye hides a layer');

  // Tools by their letters; the canvas zooms with the standard keys.
  await page.keyboard.press('v');
  const tool = await page.locator('.mg-tool[aria-pressed="true"]').getAttribute('aria-label');
  said(tool === 'Move', `image: V chooses the Move tool (${tool})`);
  const zoom = await page.locator('[data-zoom]').textContent();
  await page.keyboard.press('h');
  await page.mouse.click(host.x + host.width / 2, host.y + host.height / 2);
  await page.keyboard.press('=');
  await page.waitForTimeout(150);
  const nearer = await page.locator('[data-zoom]').textContent();
  said(parseInt(nearer) > parseInt(zoom), `image: = zooms the canvas in (${zoom}, then ${nearer})`);
  await common(page, errors, 'image', { id: 'history', key: 5, shot: 'image-editor' });
  await page.close();
}

async function sheet() {
  const { page, errors } = await open('spreadsheet');
  if (shooting) await page.screenshot({ path: join(out, 'template-spreadsheet.png') });
  const go = async (name) => {
    await page.fill('.sg-name', name);
    await page.press('.sg-name', 'Enter');
  };
  const cellText = (col, row) =>
    page.evaluate(([col, row]) => {
      const grid = document.querySelector('.sg-cells');
      const want = `translate(${col}px, ${row}px)`;
      return [...grid.querySelectorAll('.sg-cell')].find((one) => one.style.transform === want)?.textContent ?? null;
    }, [col, row]);
  await go('B15');
  await page.keyboard.type('=SUM(B2:B7)');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  const sum = await cellText(116, 14 * 24);
  said(sum === '73800', `sheet: a formula typed into a cell is evaluated (B15 = ${sum})`);
  await go('C15');
  await page.keyboard.type('=1/0');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  said((await cellText(212, 14 * 24)) === '#DIV/0!', 'sheet: a division by zero shows #DIV/0!');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(150);
  said((await cellText(116, 14 * 24)) === null, 'sheet: Ctrl+Z undoes what was typed');

  // Copy a formula and paste it lower: its references move with it.
  await go('F2');
  await page.keyboard.press('Control+c');
  await go('F20');
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(150);
  const formula = await page.inputValue('.sg-formula');
  said(formula === '=SUM(B20:E20)', `sheet: a pasted formula's references move with it (${formula})`);
  await page.keyboard.press('Control+z');

  // The keys: Ctrl+Down to the edge of the data, Shift to select, the sum of the selection, bold.
  await go('B2');
  await page.keyboard.press('Shift+Control+ArrowDown');
  await page.keyboard.press('Control+ArrowDown');
  const name = await page.inputValue('.sg-name');
  said(name === 'B7', `sheet: Ctrl+Down goes to the edge of the data (${name})`);
  await go('B2');
  for (let i = 0; i < 5; i += 1) await page.keyboard.press('Shift+ArrowDown');
  const total = await page.locator('.sg-sum').textContent();
  said(/Sum 73,800/.test(total), `sheet: Shift and the arrows select a range, and its sum shows (${total})`);
  await page.keyboard.press('Control+b');
  await page.waitForTimeout(100);
  const weight = await page.evaluate(() => getComputedStyle([...document.querySelectorAll('.sg-cell')].find((one) => one.textContent === '$12,400')).fontWeight);
  said(weight === '700', `sheet: Ctrl+B sets the selection in bold (${weight})`);

  // What is typed into the cell name box survives a render before Enter (here a resize, as a sheet's tab chosen or the
  // selection told would): it once put the selection's name back over what was typed, and Enter went to the old place.
  await page.click('.sg-name');
  await page.fill('.sg-name', 'D5');
  await page.setViewportSize({ width: 1400, height: 880 });
  await page.waitForFunction(() => document.querySelector('.sg-scroll')?.getBoundingClientRect().width < 1400, null, { timeout: 3000 }).catch(() => {});
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const kept = await page.inputValue('.sg-name');
  await page.press('.sg-name', 'Enter');
  const went = await page.inputValue('.sg-name');
  said(kept === 'D5' && went === 'D5', `sheet: what is typed into the cell name box survives a render before Enter (${kept}, then ${went})`);
  await page.setViewportSize({ width: 1440, height: 900 });

  // A thousand rows, and the page holds only those in sight.
  await go('M1');
  await page.keyboard.press('Control+ArrowDown');
  await page.waitForTimeout(250);
  const rows = await page.locator('.sg-rowname').count();
  const last = await page.locator('.sg-rowname').last().textContent();
  said(rows < 80 && last === '1000', `sheet: of 1,000 rows the page holds ${rows}, and Ctrl+Down reaches the last (${last})`);

  // Another sheet's value read by a formula: change it there, and the first sheet follows.
  await go('I2');
  const target = await page.inputValue('.sg-formula');
  await page.click('.sg-tab:has-text("Assumptions")');
  await go('B2');
  await page.keyboard.type('10%');
  await page.keyboard.press('Enter');
  await page.click('.sg-tab:has-text("Budget")');
  await page.waitForTimeout(150);
  const i2 = await cellText(116 + 96 * 7, 24);
  said(target.includes('Assumptions!') && i2 === '$60,907', `sheet: a formula reads another sheet, and follows it when it changes (I2 = ${i2})`);
  await common(page, errors, 'sheet', { id: 'chart', key: 3, shot: 'spreadsheet' });
  await page.close();
}

/**
 * The video preview hidden, squeezed to nothing or to a pixel or two while it plays (as a timeline kept at its width
 * squeezes it in a small window): no page error. Every look, the countdown's among them, is played through by
 * stepping the playhead edit by edit across the whole sequence.
 */
async function squeezedPreview() {
  const { page, errors } = await open('video-editor');
  await page.evaluate(() => document.activeElement?.blur());
  const sizes = [
    ['hidden', 'display: none'],
    ['nothing tall', 'height: 0px; min-height: 0px; flex: 0 0 0px'],
    ['nothing wide', 'width: 0px; min-width: 0px; flex: 0 0 0px'],
    ['a few pixels', 'height: 17px; min-height: 0px; flex: 0 0 17px'],
    ['one pixel', 'height: 1px; width: 1px; min-height: 0px; min-width: 0px; flex: 0 0 1px'],
  ];
  for (const [name, style] of sizes) {
    await page.evaluate((style) => (document.querySelector('.vp-frame').style.cssText = style), style);
    // Through the sequence edit by edit (Down), playing a little at each, so each clip's look is drawn at that size.
    await page.keyboard.press('Home');
    for (let i = 0; i < 16; i += 1) {
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Space');
      await page.waitForTimeout(120);
      await page.keyboard.press('Space');
    }
    said(errors.length === 0, `video: the preview ${name} while it plays draws without an error${errors.length ? `: ${errors[0]}` : ''}`);
    errors.length = 0;
  }
  // A window too small for the preview beside the timeline.
  await page.evaluate(() => (document.querySelector('.vp-frame').style.cssText = ''));
  await page.setViewportSize({ width: 320, height: 240 });
  await page.keyboard.press('Space');
  await page.waitForTimeout(800);
  await page.keyboard.press('Space');
  said(errors.length === 0, `video: in a window too small for the preview it draws without an error${errors.length ? `: ${errors[0]}` : ''}`);
  await page.close();
}

try {
  const gallery = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  await gallery.goto(`${address}/templates/`);
  const cards = await gallery.locator('[data-template-card] svg').count();
  said(cards === 3, `the templates' page shows each template with a thumbnail drawn from its layout (${cards})`);
  if (shooting) await gallery.screenshot({ path: join(out, 'templates-gallery.png') });
  await gallery.close();
  await video();
  await squeezedPreview();
  await image();
  await sheet();
} finally {
  await browser.close();
}
process.exit(end('templates'));
