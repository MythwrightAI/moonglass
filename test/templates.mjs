// The editor templates' check, in a headless Chromium (helpers in src/check/browser.mjs). For each template: it
// opens with no error, every command has keys or is palette-only, its main interactions work by key and by pointer,
// the menus open and close, a panel hides and shows by its key, the layout reads back and is put back, and it is fine
// at the flat tier. Each shot is held to its baseline in docs/shots/baseline/ (decision 0024); --shots also writes the
// plain shots into docs/shots/ (look at them, and commit them), --accept keeps new baselines once looked at.
//
//   node test/templates.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { framesAsked, launch, reporter, unreachable } from '../src/check/browser.mjs';
import { baselines } from '../src/check/baseline.mjs';
import { ownPage } from './ownpage.mjs';
import { stayed } from './staying.mjs';

const address = await ownPage();
const browser = await launch();
const { said, end } = reporter();
// Each shot held to its baseline (decision 0024), the word a command says left out.
const pictures = baselines('templates', said);
// The templates' canvases are drawn the same each time at rest (the picture, the preview, the timeline): they are
// kept in the comparison; the meters, which move only while playing, too.
const look = (page, name, ask = {}) => pictures.look(page, name, { canvases: false, ...ask, mask: ['.tpl-said', ...(ask.mask ?? [])] });

async function open(id, options) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/templates/?t=${id}&keep=0${options ? `&options=${encodeURIComponent(JSON.stringify(options))}` : ''}`);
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
  // The word Alt+T says is let go before the shot.
  await page.waitForSelector('.tpl-said', { state: 'detached', timeout: 5000 }).catch(() => {});
  await look(page, `template-${panel.shot}-flat`);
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
/**
 * The room of the image editor's canvas no panel covers (decision 0164) on the page, where the canvas lies under the
 * whole dock, and where that room starts in the canvas (`ox`, `oy`); the canvas itself where the panels lie beside it.
 */
const canvasRoom = (page) =>
  page.evaluate(() => {
    const host = document.querySelector('.ic-host');
    const r = host.getBoundingClientRect();
    const body = host.closest('.mg-body').getBoundingClientRect();
    const [x, y, width, height] = (host.closest('.mg-body[data-room]')?.dataset.room ?? `${r.left - body.left} ${r.top - body.top} ${r.width} ${r.height}`).split(' ').map(Number);
    const ox = x + body.left - r.left;
    const oy = y + body.top - r.top;
    // The status line stands at the room's foot, over the canvas.
    const foot = host.closest('.mg-body[data-room]') ? document.querySelector('.ic-status').offsetHeight : 0;
    return { x: r.left + ox, y: r.top + oy, width, height: height - foot, ox, oy };
  });

async function video() {
  const { page, errors } = await open('video-editor');
  await look(page, 'template-video-editor');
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
  const area = await box(page, '.mg-timeline-area');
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
  // The playhead back at the start, where it is the same each time (played above, it stops wherever the clock left it).
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Home');
  await page.waitForTimeout(150);
  await common(page, errors, 'video', { id: 'meters', key: 6, shot: 'video-editor' });
  await page.close();
}

/** The Effects panel's effects and transitions: a transition given to a clip changes the frame, and the options choose them. */
async function videoEffects() {
  const { page, errors } = await open('video-editor');
  const harbour = await box(page, '.vt-clip:has-text("Harbour wide")');
  const ruler = await box(page, '.mg-timeline-ruler');
  // The playhead a few frames into the clip, where a transition is under way.
  await page.mouse.click(harbour.x + 5, ruler.y + ruler.height / 2);
  await page.mouse.click(harbour.x + harbour.width / 2, harbour.y + harbour.height / 2);
  await page.click('[role="tab"]:has-text("Effects")');
  await page.waitForTimeout(250);
  const effects = await page.locator('[data-list="effects"] b').allTextContents();
  const transitions = await page.locator('[data-list="transitions"] b').allTextContents();
  said(effects.join() === 'Black and white,Warm grade,Cool grade,Gaussian blur,Vignette' && transitions.join() === 'Cross dissolve,Dip to black,Wipe', `video: the Effects panel lists the effects and transitions chosen by default (${effects.length} and ${transitions.join(', ')})`);
  const frame = () => page.evaluate(() => {
    const canvas = document.querySelector('[data-view="preview"] canvas');
    return [...canvas.getContext('2d').getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data].slice(0, 3).join();
  });
  const plain = await frame();
  await page.click('[data-list="transitions"] .ve-item:has-text("Dip to black")');
  await page.waitForTimeout(250);
  const dipped = await frame();
  const marked = await page.locator('.vt-clip:has-text("Harbour wide") .vt-in').count();
  const inspector = (await page.locator('[data-view="inspector"]').textContent()) ?? '';
  await look(page, 'template-video-editor-effects');
  said(dipped !== plain && marked === 1 && inspector.includes('Dip to black'), `video: a transition given to a clip changes its first moments (${plain} became ${dipped}), is marked on the clip and named in the inspector`);
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  said((await page.locator('.vt-in').count()) === 0 && (await frame()) === plain, 'video: Ctrl+Z takes the transition off');
  said(errors.length === 0, `video: the effects threw nothing${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();

  const chosen = await open('video-editor', { effects: ['sepia', 'punch', 'glow'], transitions: [] });
  await chosen.page.click('[role="tab"]:has-text("Effects")');
  await chosen.page.waitForTimeout(200);
  const listed = await chosen.page.locator('[data-list="effects"] b').allTextContents();
  const none = await chosen.page.locator('[data-list="transitions"]').count();
  said(listed.join() === 'Sepia,Punch' && none === 0, `video: the effects and transitions options are what the panel lists (${listed.join(', ')}; no transitions)`);
  await chosen.page.close();
}

async function image() {
  const { page, errors } = await open('image-editor');
  await look(page, 'template-image-editor');
  const host = await canvasRoom(page);
  const pixel = (x, y) => page.evaluate(([x, y]) => [...document.querySelector('.ic-canvas').getContext('2d').getImageData(x, y, 1, 1).data].slice(0, 3), [x + host.ox, y + host.oy]);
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
  // The slider still has the keyboard: the editor's own keys are heard all the same (moonglass-186).
  const exposure = () => slider.inputValue();
  const moved = await exposure();
  await page.keyboard.press('Control+z');
  await page.waitForFunction(([x, y, was]) => [...document.querySelector('.ic-canvas').getContext('2d').getImageData(x, y, 1, 1).data].slice(0, 3).join() !== was, [Math.round(host.width / 2) + host.ox, Math.round(host.height / 2) + host.oy, brighter.join()], { timeout: 5000 }).catch(() => {});
  const undone = await exposure();
  await page.keyboard.press('Alt+r');
  // The slider is back at once and the picture in the frame after: both are waited for, or the colour is read too soon.
  await page.waitForFunction(([x, y, centre]) => Number(document.querySelector('[data-view="adjustments"] input[type="range"]').value) === 0 && [...document.querySelector('.ic-canvas').getContext('2d').getImageData(x, y, 1, 1).data].slice(0, 3).join() === centre, [Math.round(host.width / 2) + host.ox, Math.round(host.height / 2) + host.oy, centre.join()], { timeout: 5000 }).catch(() => {});
  const [reset, again] = [await exposure(), await pixel(Math.round(host.width / 2), Math.round(host.height / 2))];
  said(Number(moved) > 0 && Number(undone) < Number(moved) && Number(reset) === 0 && again.join() === centre.join(), `image: with the slider just moved holding the keyboard, Ctrl+Z undoes it (${moved}, then ${undone}) and Alt+R puts the adjustments back (${reset}) and the picture with them (${brighter}, then ${again}; ${centre} at first)`);

  // A double click on a slider away from its middle: the press moves it there, and the double click puts it and the picture
  // back, each a step (moonglass-190).
  const track = await slider.boundingBox();
  const steady = await page.locator('.ih-step').count();
  await page.mouse.move(track.x + track.width * 0.8, track.y + track.height / 2);
  await page.mouse.down();
  const pressed = await exposure();
  await page.mouse.up();
  await page.mouse.down({ clickCount: 2 });
  await page.mouse.up({ clickCount: 2 });
  await page.waitForFunction(([x, y, centre]) => Number(document.querySelector('[data-view="adjustments"] input[type="range"]').value) === 0 && [...document.querySelector('.ic-canvas').getContext('2d').getImageData(x, y, 1, 1).data].slice(0, 3).join() === centre, [Math.round(host.width / 2) + host.ox, Math.round(host.height / 2) + host.oy, centre.join()], { timeout: 5000 }).catch(() => {});
  const [doubled, seen] = [await exposure(), await pixel(Math.round(host.width / 2), Math.round(host.height / 2))];
  const kept = (await page.locator('.ih-step').allTextContents()).slice(steady);
  said(Number(pressed) > 0 && Number(doubled) === 0 && seen.join() === centre.join() && kept.join() === 'Exposure,Exposure', `image: a double click on a slider puts it back (${pressed}, then ${doubled}) and the picture with it (${seen}; ${centre} at first), as a step (${kept.join(', ')})`);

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

/** Each of the image editor's tools by its key and the pointer: what it does to the picture, and its step in History. */
async function imageTools() {
  const { page, errors } = await open('image-editor');
  const host = await canvasRoom(page);
  const pixel = (fx, fy) => page.evaluate(([x, y]) => [...document.querySelector('.ic-canvas').getContext('2d').getImageData(x, y, 1, 1).data].slice(0, 3).join(), [Math.round(host.ox + host.width * fx), Math.round(host.oy + host.height * fy)]);
  const at = (fx, fy) => [host.x + host.width * fx, host.y + host.height * fy];
  const tool = () => page.locator('.mg-tool[aria-pressed="true"]').getAttribute('aria-label');
  const key = async (one) => {
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press(one);
    await page.waitForTimeout(120);
  };
  const drag = async (points) => {
    await page.mouse.move(...at(...points[0]));
    await page.mouse.down();
    for (const one of points.slice(1)) await page.mouse.move(...at(...one), { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(200);
  };
  const steps = async () => {
    await page.click('[role="tab"]:has-text("History")');
    await page.waitForTimeout(120);
    const all = await page.locator('.ih-step').allTextContents();
    await page.click('[role="tab"]:has-text("Layers")');
    await page.evaluate(() => document.activeElement?.blur());
    return all;
  };
  const hint = () => page.locator('.io-hint').first().textContent();

  // The Sky, the layer at the bottom, is chosen with Alt+[ twice, so a clear shows.
  await key('Alt+BracketLeft');
  await key('Alt+BracketLeft');
  const active = await page.locator('.il-row[aria-selected="true"] .il-name').first().textContent();

  await key('l');
  const lassoTool = await tool();
  const [inside, outside] = [await pixel(0.32, 0.3), await pixel(0.12, 0.3)];
  await drag([[0.25, 0.22], [0.4, 0.2], [0.42, 0.38], [0.26, 0.4], [0.25, 0.23]]);
  await key('Delete');
  const lassoed = [await pixel(0.32, 0.3), await pixel(0.12, 0.3)];
  said(lassoTool === 'Lasso' && lassoed[0] !== inside && lassoed[1] === outside && (await steps()).at(-1) === 'Clear', `image: L chooses the Lasso (${lassoTool}); a shape dragged on ${active || 'the layer'} and Delete clears inside it and nothing outside`);
  await key('Control+z');
  await key('Escape');

  await key('w');
  const wandTool = await tool();
  const tolerance = await page.locator('.io-range b').first().textContent();
  await key('}');
  const wider = await page.locator('.io-range b').first().textContent();
  const [sky, water] = [await pixel(0.3, 0.1), await pixel(0.3, 0.88)];
  await page.mouse.click(...at(0.3, 0.1));
  await page.waitForTimeout(250);
  await key('Delete');
  const wanded = [await pixel(0.3, 0.1), await pixel(0.3, 0.88)];
  said(wandTool === 'Magic wand' && Number(wider) === Number(tolerance) + 8 && wanded[0] !== sky && wanded[1] === water && (await steps()).at(-1) === 'Clear', `image: W chooses the Magic wand (${wandTool}), } widens its tolerance (${tolerance} to ${wider}), and a click selects the like colours, the sky and not the water`);
  await key('Control+z');
  await key('Escape');

  await key('c');
  const cropTool = await tool();
  const whole = await hint();
  await page.mouse.move(host.x + 4, host.y + 4);
  await page.mouse.down();
  await page.mouse.move(...at(0.5, 0.5), { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(150);
  const set = await hint();
  await key('Escape');
  const cancelled = await hint();
  said(cropTool === 'Crop' && set !== whole && cancelled === whole, `image: C chooses Crop (${cropTool}); a box dragged sets it (${set.split(' px')[0]}) and Esc puts it back (${cancelled.split(' px')[0]})`);
  await page.mouse.move(host.x + 4, host.y + 4);
  await page.mouse.down();
  await page.mouse.move(...at(0.5, 0.5), { steps: 6 });
  await page.mouse.up();
  const size = () => page.locator('[data-size]').textContent();
  const zoomed = async () => parseInt(await page.locator('[data-zoom]').textContent());
  const [sizeWas, zoomWas, boxSet] = [await size(), await zoomed(), (await hint()).split(' px')[0]];
  // Enter with the keyboard on a slider just used, as one is left on the way to a crop (moonglass-186).
  await page.locator('[data-view="adjustments"] input[type="range"]').first().focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction((was) => document.querySelector('[data-size]').textContent !== was, sizeWas, { timeout: 5000 }).catch(() => {});
  const [sizeNow, zoomNow, toolNow] = [await size(), await zoomed(), await tool()];
  const cropped = await steps();
  said(cropped.at(-1) === 'Crop', `image: Enter applies the crop though a slider has the keyboard, one step in History (${cropped.slice(-2).join(', ')})`);
  said(sizeNow === `${boxSet} px` && zoomNow > zoomWas && toolNow === 'Magic wand', `image: the crop is seen at once, as large as fits (${zoomWas}%, then ${zoomNow}%), its size said (${sizeWas}, then ${sizeNow}), and the tool before it is back (${toolNow})`);
  await key('Control+z');
  const [sizeBack, zoomBack] = [await size(), await zoomed()];
  await key('Control+Shift+z');
  said(sizeBack === sizeWas && zoomBack === zoomWas && (await size()) === sizeNow, `image: Ctrl+Z shows the whole picture again, fitted (${sizeBack}, ${zoomBack}%), and Ctrl+Shift+Z the crop (${await size()})`);
  await key('b');
  await key('Alt+Shift+c');
  said((await steps()).at(-1) === 'Uncrop' && (await size()) === sizeWas && (await zoomed()) === zoomWas, 'image: Alt+Shift+C takes the crop away, one step, the whole picture fitted');

  await key('u');
  const shapeTool = await tool();
  const blank = await pixel(0.5, 0.3);
  await drag([[0.44, 0.24], [0.56, 0.36]]);
  said(shapeTool === 'Shapes' && (await pixel(0.5, 0.3)) !== blank && (await steps()).at(-1) === 'Rectangle', `image: U chooses Shapes (${shapeTool}) and a drag draws a rectangle, one step`);
  await page.click('.io-shapes [role="radio"]:has-text("ellipse")');
  await key('u');
  // On the sky, as the words after it are: the water and the hills are a layer over the one drawn on, and would hide both.
  const bare = await pixel(0.15, 0.47);
  await drag([[0.1, 0.42], [0.2, 0.52]]);
  said((await pixel(0.15, 0.47)) !== bare && (await steps()).at(-1) === 'Ellipse', 'image: the shape chosen in the options bar is the one drawn (an ellipse)');

  await key('t');
  const textTool = await tool();
  await page.mouse.click(...at(0.58, 0.17));
  await page.waitForTimeout(150);
  const editing = await page.evaluate(() => document.activeElement?.classList.contains('ic-text'));
  await page.keyboard.type('Harbour light');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const layers = await page.locator('.il-row .il-name').allTextContents();
  said(textTool === 'Text' && editing && layers.includes('Harbour light') && (await steps()).at(-1) === 'Text', `image: T chooses Text (${textTool}); a click places it, typing writes it and Enter makes it a layer (${layers.join(', ')})`);

  await key('Alt+BracketLeft');
  await key('Alt+BracketLeft');
  await key('Alt+BracketLeft');
  await key('e');
  const eraserTool = await tool();
  const before = await pixel(0.15, 0.15);
  await drag([[0.1, 0.15], [0.2, 0.15]]);
  said(eraserTool === 'Eraser' && (await pixel(0.15, 0.15)) !== before && (await steps()).at(-1) === 'Eraser', `image: E chooses the Eraser (${eraserTool}) and a stroke rubs out the layer, one step`);

  await key('i');
  const dropperTool = await tool();
  await page.mouse.click(...at(0.75, 0.62));
  await page.waitForTimeout(150);
  const picked = (await page.locator('.tpl-said').textContent().catch(() => '')) ?? '';
  await key('b');
  const colour = await page.locator('input[aria-label="Any colour"]').inputValue();
  said(dropperTool === 'Eyedropper' && picked.includes(colour) && (await tool()) === 'Brush', `image: I chooses the Eyedropper (${dropperTool}); a click picks the colour the brush then paints in (${colour}), and B the Brush`);
  await key('l');
  await drag([[0.3, 0.3], [0.45, 0.25], [0.5, 0.45], [0.33, 0.5], [0.3, 0.31]]);
  await look(page, 'template-image-editor-tools');
  said(errors.length === 0, `image: the tools threw nothing${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

/** The image editor as an agent chose it: some tools, some adjustments, some panels. */
async function imageChosen() {
  const { page, errors } = await open('image-editor', { tools: ['move', 'lasso', 'crop', 'text'], adjustments: ['brightness', 'levels', 'curves'], panels: ['canvas', 'layers'] });
  const rail = await page.locator('.mg-tool').evaluateAll((all) => all.map((one) => one.getAttribute('aria-label')));
  said(rail.join() === 'Move,Lasso,Crop,Text', `image: the tools option is the rail, in its order (${rail.join(', ')})`);
  const shown = await page.evaluate(() => ['canvas', 'layers', 'adjustments', 'history', 'properties'].filter((id) => document.querySelector(`[data-view="${id}"]`)));
  said(shown.join() === 'canvas,layers', `image: the panels option drops the panels left out (${shown.join(', ')})`);
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('w');
  await page.waitForTimeout(120);
  const still = await page.locator('.mg-tool[aria-pressed="true"]').getAttribute('aria-label');
  said(still !== 'Magic wand', `image: a tool left out has no key (W leaves ${still})`);
  await page.click('.tpl-menu-name:has-text("Window")');
  await page.click('.tpl-menu-list [role^="menuitem"]:has-text("Adjustments")');
  await page.waitForTimeout(250);
  const sliders = await page.locator('[data-view="adjustments"] .mg-slider .mg-label').allTextContents();
  said(sliders.join() === 'Brightness,Levels: black,Levels: white,Curve: midtones', `image: the adjustments option is the sliders, only those (${sliders.join(', ')})`);
  await look(page, 'template-image-editor-chosen');
  said(errors.length === 0, `image: chosen so, it threw nothing${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

async function sheet() {
  const { page, errors } = await open('spreadsheet');
  await look(page, 'template-spreadsheet');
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
/** The content editor: items chosen by the keys, a field written and refused, the preview as drafted and as live, the
 *  changes asked, approved by the stand-in and published, a new banner, undo, an item removed. */
async function content() {
  const { page, errors } = await open('content-editor');
  await look(page, 'template-content-editor');
  const listed = await page.evaluate(() => [...document.querySelectorAll('[data-content-items] .ce-item')].map((one) => one.dataset.item).join(','));
  const heads = await page.evaluate(() => [...document.querySelectorAll('.ce-items-head')].map((one) => one.textContent).join(','));
  const focused = await page.evaluate(() => document.activeElement?.hasAttribute('data-content-items'));
  said(listed === 'banner-1,message-1,switch-1,switch-2' && heads === 'Banners,Messages,Switches' && focused, `content: the items listed by kind (${heads}), the list holding the keyboard`);
  const chosen = () => page.evaluate(() => document.querySelector('.ce-item[aria-selected="true"]')?.dataset.item);
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => document.querySelector('.ce-item[aria-selected="true"]')?.dataset.item === 'message-1');
  const title = await page.inputValue('[data-content-fields] [data-field="title"] input');
  said(title === 'Deliveries are late in the north', `content: ↓ chooses the next item, its fields shown ("${title}")`);

  // Written in its fields: a title, turned on, a time refused.
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement?.closest('[data-field="title"]'));
  await page.keyboard.press('Control+a');
  await page.keyboard.type('Deliveries are a day late');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.ce-item[data-item="message-1"] .ce-item-mark[data-mark="changed"]');
  await page.selectOption('[data-content-fields] [data-field="on"] select', 'On');
  await page.waitForSelector('.ce-page .ce-message[data-preview-item="message-1"][data-changed]');
  await page.fill('[data-content-fields] [data-field="from"] input', 'tomorrow');
  await page.press('[data-content-fields] [data-field="from"] input', 'Enter');
  await page.waitForSelector('[data-content-fields] .mg-inspect-wrong:text-is("From is a day and an hour, as 2026-12-14 18:00.")');
  await page.press('[data-content-fields] [data-field="from"] input', 'Escape');
  const fields = await page.evaluate(() => [...document.querySelectorAll('.ce-change[data-change="message-1"] .ce-change-name')].map((one) => one.textContent).join(','));
  said(fields === 'title,on', `content: a title written and the message turned on show on the page as drafted, marked, and as one change (${fields}); a time that is not one is refused in a sentence`);

  // Asked, approved by the stand-in, published.
  const publish = '.ce-review .mg-button.primary';
  const before = await page.isDisabled(publish);
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+Shift+a');
  await page.waitForSelector('.ce-changes-head .mg-badge:text-is("Asked to be approved")');
  const still = await page.isDisabled(publish);
  await page.click('.ce-review [data-stand-in]:text-is("Approve as Rowan")');
  await page.waitForSelector('.ce-changes-head .mg-badge:text-is("Approved")');
  await page.click(publish);
  await page.waitForFunction(() => document.querySelector('.ce-changes-head > span')?.textContent === 'Nothing changed');
  const history = await page.locator('.ce-published li').count();
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('p');
  await page.waitForSelector('[data-content-preview][data-showing="live"] .ce-message[data-preview-item="message-1"]');
  await page.keyboard.press('p');
  said(before && still && history === 1, 'content: Publish waits until the changes are asked for and approved (by the stand-in), then makes them live; p shows the page as live');

  // A new banner by its key; a title required; undo; an edit after approval asks again.
  await page.keyboard.press('b');
  await page.waitForSelector('.ce-item[data-item="banner-2"][aria-selected="true"]');
  await page.waitForFunction(() => document.activeElement?.closest('[data-content-fields]'));
  await page.fill('[data-content-fields] [data-field="title"] input', 'Closed on the 25th');
  await page.press('[data-content-fields] [data-field="title"] input', 'Enter');
  await page.waitForFunction(() => document.querySelector('.ce-item[data-item="banner-2"] .ce-item-title')?.textContent === 'Closed on the 25th');
  await page.fill('[data-content-fields] [data-field="title"] input', '');
  await page.press('[data-content-fields] [data-field="title"] input', 'Enter');
  await page.waitForSelector('[data-content-fields] .mg-inspect-wrong:text-is("Title must say something.")');
  await page.press('[data-content-fields] [data-field="title"] input', 'Escape');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+z');
  await page.waitForFunction(() => document.querySelector('.ce-item[data-item="banner-2"] .ce-item-title')?.textContent === 'Untitled banner');
  await page.keyboard.press('Control+Shift+z');
  await page.waitForFunction(() => document.querySelector('.ce-item[data-item="banner-2"] .ce-item-title')?.textContent === 'Closed on the 25th');
  said(true, 'content: B makes a banner with its fields given the keyboard; an empty title is refused; Ctrl+Z and Ctrl+Shift+Z take the title back and again');
  await page.keyboard.press('Control+Shift+a');
  await page.waitForSelector('.ce-changes-head .mg-badge:text-is("Asked to be approved")');
  await page.keyboard.press('Control+g');
  await page.waitForFunction(() => document.activeElement?.hasAttribute('data-content-items'));
  await page.keyboard.press('Home');
  await page.waitForFunction(() => document.querySelector('.ce-item[aria-selected="true"]')?.dataset.item === 'banner-1');
  await page.keyboard.press('Delete');
  await page.waitForSelector('.ce-change[data-change="banner-1"][data-how="removed"]');
  const stage = await page.locator('.ce-changes-head .mg-badge').textContent();
  said(stage === 'Being written' && (await chosen()) !== 'banner-1', `content: a change made after the changes were asked takes them back to being written (${stage}); Home and Delete remove the first item`);
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+Shift+Backspace');
  await page.waitForFunction(() => document.querySelector('.ce-changes-head > span')?.textContent === 'Nothing changed');
  said(true, 'content: Ctrl+Shift+Backspace lets every change go');
  await common(page, errors, 'content', { id: 'changes', key: 4, shot: 'content-editor' });
  await page.close();
}

/** The content editor with options: its kinds, audiences and no approval asked for. */
async function contentChosen() {
  const { page, errors } = await open('content-editor', { kinds: ['switch'], audiences: ['Staff'], approval: false, items: [{ id: 'switch-9', kind: 'switch', values: { title: 'Night shift', on: false, audience: 'Staff' } }] });
  const insert = await page.evaluate(() => window.moonglassTemplate.app.commands.list().filter((one) => one.id.startsWith('content.new.')).map((one) => one.id).join(','));
  await page.selectOption('[data-content-fields] [data-field="on"] select', 'On');
  await page.waitForSelector('.ce-review .mg-button.primary:not([disabled])');
  const asks = await page.locator('.ce-review button:text-is("Ask for approval")').count();
  await page.click('.ce-review .mg-button.primary');
  await page.waitForFunction(() => document.querySelector('.ce-changes-head > span')?.textContent === 'Nothing changed');
  said(insert === 'content.new.switch' && asks === 0 && errors.length === 0, `content: with only switches, no approval asked for, an item given, a change is published at once (${insert})`);
  await page.close();
}

/** The spreadsheet's fills and chart kinds as the options chose them, a fill set from the Format panel. */
async function sheetChosen() {
  const { page, errors } = await open('spreadsheet', { fills: [{ name: 'brand', colour: 'rgb(255, 215, 106)' }], charts: ['line'] });
  const fills = await page.locator('[data-view="format"] select[aria-label="Fill"] option').allTextContents();
  await page.selectOption('[data-view="format"] select[aria-label="Fill"]', 'brand');
  await page.waitForTimeout(200);
  const filled = await page.evaluate(() => [...document.querySelectorAll('[data-sheet-grid] [style*="background"]')].some((one) => getComputedStyle(one).backgroundColor === 'rgb(255, 215, 106)'));
  said(fills.join() === 'none,brand' && filled, `sheet: the fills option is the Format panel's fills, and one fills the cell (${fills.join(', ')})`);
  const kinds = await page.locator('[data-view="chart"] [role="radiogroup"]').count();
  said(kinds === 0, 'sheet: with one chart kind chosen, the chart offers no other');
  said(errors.length === 0, `sheet: chosen so, it threw nothing${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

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

/**
 * The line at the foot stays long enough to be read (moonglass-442): 18 words are there at 5 s and gone by 7, a short line
 * at 3 s, and one said over a long one takes its place at once and has its own time from then.
 */
async function saidAtTheFoot() {
  const LONG = 'Send the finished drawings to the workshop this evening';
  const { page, errors } = await open('video-editor', { commands: [{ name: LONG }, { name: 'Print' }] });
  const line = (name) => `${name}: a label in this prototype; it does nothing yet.`;
  const say = async (name) => {
    const seen = stayed(page, '.tpl-said', line(name));
    await page.evaluate((id) => void window.moonglassTemplate.app.run(id), `label.${name.toLowerCase().replaceAll(' ', '-')}`);
    return seen;
  };
  const long = await say(LONG);
  said(long.left >= 5000 && long.gone !== null && long.gone <= 7000, `the line at the foot of a template with 18 words is there at 5 s and gone by 7 (leaving after ${long.left} ms, gone after ${long.gone})`);
  const short = await say('Print');
  said(short.left >= 3000 && short.gone !== null && short.gone <= 5000, `a short one is there at 3 s and gone by 5 (leaving after ${short.left} ms, gone after ${short.gone})`);
  const under = say(LONG);
  await page.waitForFunction((words) => document.querySelector('.tpl-said')?.textContent.trim() === words, line(LONG));
  await page.waitForTimeout(1000);
  const over = await say('Print');
  const covered = await under;
  said(covered.gone !== null && covered.gone < 3000 && over.left >= 3000 && over.gone !== null && over.gone <= 5000, `one said over a long one takes its place at once (after ${covered.gone} ms) and is there for its own time (leaving after ${over.left} ms, gone after ${over.gone})`);
  said(errors.length === 0, `the lines at the foot threw nothing${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

try {
  const gallery = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  await gallery.goto(`${address}/templates/`);
  // Each thumbnail an image of the layout's picture, never markup in the page (AGENTS.md, Security); drawn once loaded.
  await gallery.waitForFunction(() => [...document.querySelectorAll('[data-template-card] img')].every((one) => one.complete && one.naturalWidth > 0), null, { timeout: 5000 }).catch(() => {});
  const cards = await gallery.evaluate(() => [...document.querySelectorAll('[data-template-card] img')].filter((one) => one.src.startsWith('data:image/svg+xml') && one.naturalWidth === 240).length);
  const markup = await gallery.locator('[data-template-card] svg').count();
  said(cards === 6 && markup === 0, `the templates' page shows each template with a thumbnail drawn from its layout, as an image (${cards}, ${markup} as markup)`);
  await look(gallery, 'templates-gallery');
  await gallery.close();
  await video();
  await squeezedPreview();
  await videoEffects();
  await image();
  await imageTools();
  await imageChosen();
  await sheet();
  await sheetChosen();
  await content();
  await contentChosen();
  await saidAtTheFoot();
} finally {
  await browser.close();
}
process.exit(end('templates'));
